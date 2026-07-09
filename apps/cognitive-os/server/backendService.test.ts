import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot, type CognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  buildChannelIdeaCandidate,
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildIdeaResearchDossier,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildWorkOrderLearningEntries,
  runProjectManagementConnectorJob,
  transitionProductionWorkOrder,
} from '../src/domain/selectors';
import { buildResearchPlaybookExecutionPlan } from '../src/domain/researchPlaybooks';
import { buildChannelWorkflowDraftSave } from '../src/domain/channelWorkflowDrafts';
import { buildMockExternalScannerResultPacket } from '../src/domain/channelInsights';
import { materializeChannelWorkArtifactsForTemplate } from '../src/domain/channelWorkArtifacts';
import {
  createActionApprovalOutboxItem,
  createGovernanceApprovalOutboxItem,
  createKnowledgeCallbackReviewOutboxItem,
  createResearchPlaybookTaskAgentRunOutboxItem,
  transitionWorkflowOutboxItem,
} from '../src/domain/workflowOutbox';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from '../src/domain/workflowOutbox';
import type {
  ActionItem,
  AgentRuntimeResearchArtifact,
  AgentRuntimeRun,
  AuditEvent,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelHuddleNote,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelThread,
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
  CognitiveDiff,
  KnowledgeInteractionRecord,
  Opportunity,
  ProjectManagementConnectorJob,
  ProjectInitiationPackage,
  Signal,
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
} from '../src/domain/types';
import { createCognitiveOsBackendService } from './backendService';
import {
  createKnowledgeCallbackSignature,
  knowledgeCallbackSignatureHeader,
  knowledgeCallbackTimestampHeader,
} from './knowledgeCallbackSecurity';
import { createRawWebhookSignature } from './rawWebhookSecurity';
import { buildEnvSecretResolver } from './secretResolver';
import {
  SnapshotResourceRepository,
  type CognitiveOsResourceRepository,
  type ResourceRowByTable,
  type ResourceTableName,
} from './resourceRepository';
import { MemoryResourceDatabaseAdapter } from './resourceDatabaseAdapter';
import { MemoryWorkspaceStore } from './workspaceStore';

const openedServers: Array<{ close: () => Promise<void> }> = [];

const startProjectEndpoint = async () => {
  const received: unknown[] = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];

    request.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    request.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      received.push(body);
      response.statusCode = 200;
      response.setHeader('content-type', 'application/json');
      response.end(
        JSON.stringify({
          externalProjectId: 'remote-project-from-backend',
          externalItemIds: body.items.map((item: { externalKey: string }, index: number) => ({
            externalKey: item.externalKey,
            externalId: `remote-item-${index + 1}`,
          })),
        }),
      );
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();

  if (!address || typeof address === 'string') {
    throw new Error('Test server did not open a TCP port');
  }

  const close = () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  openedServers.push({ close });

  return {
    endpointUrl: `http://127.0.0.1:${address.port}/projects`,
    received,
  };
};

const startPlaneEndpoint = async () => {
  const received: Array<{ body: unknown; url?: string }> = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];

    request.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    request.on('end', () => {
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      received.push({ body, url: request.url });
      response.statusCode = 201;
      response.setHeader('content-type', 'application/json');

      if (request.url === '/api/v1/workspaces/acme/projects/') {
        response.end(JSON.stringify({ id: 'plane-project-from-backend' }));
        return;
      }

      if (request.url === '/api/v1/workspaces/acme/projects/plane-project-from-backend/work-items/') {
        response.end(JSON.stringify({ id: `plane-item-${received.length}` }));
        return;
      }

      if (request.url === '/api/v1/workspaces/acme/projects/plane-project-from-backend/pages/') {
        response.end(JSON.stringify({ id: `plane-page-${received.length}` }));
        return;
      }

      response.statusCode = 404;
      response.end(JSON.stringify({ error: `Unexpected path ${request.url}` }));
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();

  if (!address || typeof address === 'string') {
    throw new Error('Test server did not open a TCP port');
  }

  const close = () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  openedServers.push({ close });

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    received,
  };
};

const jsonRequest = (path: string, body?: unknown, init: RequestInit = {}) =>
  new Request(`http://localhost${path}`, {
    ...init,
    method: init.method ?? (body ? 'POST' : 'GET'),
    headers: {
      'content-type': 'application/json',
      ...init.headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });

const readJson = async <T>(response: Response): Promise<T> => response.json() as Promise<T>;

const buildChannelCommandFixtures = (snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z')) => {
  const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
  const workspace = buildChannelWorkspace(
    channel,
    snapshot.channelMembers,
    snapshot.channelMessages,
    snapshot.topics,
    snapshot.cognitiveDiffs,
    snapshot.actions,
  );
  const summary = buildChannelSummarySnapshot(workspace, snapshot.ideas, snapshot.knowledgeCandidates);
  const packet = buildChannelKnowledgePacket(workspace, summary, snapshot.ideas, snapshot.knowledgeCandidates);

  return {
    channel,
    packet,
    candidate: buildChannelIdeaCandidate(workspace, summary, packet),
    snapshot,
  };
};

afterEach(async () => {
  await Promise.all(openedServers.splice(0).map((server) => server.close()));
});

describe('cognitive os backend service', () => {
  it('adds CORS headers so the Vite frontend can call the backend from another port', async () => {
    const service = createCognitiveOsBackendService();

    const options = await service.handle(
      new Request('http://localhost/api/health', {
        method: 'OPTIONS',
      }),
    );
    const health = await service.handle(jsonRequest('/api/health'));

    expect(options.status).toBe(204);
    expect(options.headers.get('access-control-allow-origin')).toBe('*');
    expect(options.headers.get('access-control-allow-methods')).toContain('PUT');
    expect(options.headers.get('access-control-allow-headers')).toContain('x-cognitive-os-actor');
    expect(options.headers.get('access-control-allow-headers')).toContain('x-cognitive-os-service-account-id');
    expect(options.headers.get('access-control-allow-headers')).toContain('x-cognitive-os-verified-jwt-claims');
    expect(health.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('serves health, snapshot persistence, and backend resource catalog', async () => {
    const store = new MemoryWorkspaceStore({
      now: () => '2026-05-21T12:00:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store });

    const health = await service.handle(jsonRequest('/api/health'));
    const initial = await service.handle(jsonRequest('/api/workspaces/ws-1/snapshot'));
    const initialSnapshot = await readJson<ReturnType<typeof createInitialCognitiveOsSnapshot>>(initial);
    const saved = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-1/snapshot',
        {
          ...initialSnapshot,
          projectStatuses: {
            'idea-roi': 'approved',
          },
        },
        { method: 'PUT' },
      ),
    );
    const catalog = await service.handle(jsonRequest('/api/workspaces/ws-1/backend-resources'));

    expect(health.status).toBe(200);
    expect(await readJson<{
      status: string;
      resourceRepository: { mode: string };
      productionMigrations: Array<{ id: string; description: string }>;
    }>(health)).toMatchObject({
      status: 'ok',
      resourceRepository: { mode: 'snapshot' },
      productionMigrations: [
        { id: '001_resource_rows' },
        { id: '002_operational_tables' },
        { id: '003_rbac_and_credentials' },
        { id: '004_runtime_fact_tables' },
        { id: '005_outbox_claim_indexes' },
        { id: '006_tenant_workspace_rls_policies' },
        { id: '007_project_status_polling_runs' },
        { id: '008_role_binding_status' },
        { id: '009_connector_job_claim_indexes' },
        { id: '010_connector_worker_runs' },
        { id: '011_workflow_outbox_worker_run_operational_counts' },
        { id: '012_connector_worker_run_operational_counts' },
        { id: '013_connector_remediation_records' },
        { id: '014_enterprise_query_indexes' },
        { id: '015_assistant_conversations' },
      ],
    });
    expect(saved.status).toBe(200);
    expect((await readJson<ReturnType<typeof createInitialCognitiveOsSnapshot>>(saved)).projectStatuses).toEqual({
      'idea-roi': 'approved',
    });
    expect((await readJson<Array<{ collectionName: string }>>(catalog)).map((resource) => resource.collectionName)).toContain(
      'workflow_outbox_items',
    );
  });

  it('serves deployment readiness checks without leaking connector secrets', async () => {
    const store = new MemoryWorkspaceStore({
      now: () => '2026-05-21T12:00:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-readiness-admin',
            principalId: 'user-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: { id: 'ws-1', type: 'workspace' },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-1',
          },
        ],
      },
      genericConnector: {
        endpointUrl: 'https://pm.example.test/handoff',
        authToken: 'generic-secret-token',
      },
      jiraConnector: {
        apiToken: 'jira-secret-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.test',
        projectKey: 'ACME',
      },
      knowledgeIntegration: {
        auth: {
          roles: ['viewer'],
          userId: 'knowledge-query-service',
        },
        baseUrl: 'https://knowledge.example.test',
      },
      planeConnector: {
        apiKey: 'plane-secret-key',
        baseUrl: 'https://plane.example.test',
        workspaceSlug: 'acme',
      },
      resourceRepository: new SnapshotResourceRepository(store),
    });

    const readiness = await service.handle(jsonRequest('/api/readiness'));
    const body = await readJson<{
      ok: boolean;
      service: string;
      checks: Array<{ name: string; status: string; detail?: Record<string, unknown> }>;
    }>(readiness);
    const serialized = JSON.stringify(body);

    expect(readiness.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      service: 'cognitive-os-backend',
      checks: expect.arrayContaining([
        expect.objectContaining({ name: 'workspace_store', status: 'ready' }),
        expect.objectContaining({ name: 'resource_repository', status: 'configured' }),
        expect.objectContaining({ name: 'enterprise_rbac', status: 'configured' }),
        expect.objectContaining({ name: 'generic_project_management_connector', status: 'configured' }),
        expect.objectContaining({ name: 'jira_project_management_connector', status: 'configured' }),
        expect.objectContaining({ name: 'knowledge_integration_api', status: 'configured' }),
        expect.objectContaining({ name: 'plane_project_management_connector', status: 'configured' }),
      ]),
    });
    expect(serialized).not.toContain('generic-secret-token');
    expect(serialized).not.toContain('jira-secret-token');
    expect(serialized).not.toContain('plane-secret-key');
  });

  it('treats Jira Cloud OAuth cloudId configuration as readiness-ready without baseUrl', async () => {
    const service = createCognitiveOsBackendService({
      jiraConnector: {
        authMode: 'oauth_app',
        bearerToken: 'oauth-secret-token',
        cloudId: 'cloud-123',
        deploymentKind: 'cloud',
        projectKey: 'COPS',
      },
    });

    const readiness = await service.handle(jsonRequest('/api/readiness'));
    const body = await readJson<{
      checks: Array<{ name: string; status: string; detail?: Record<string, unknown> }>;
    }>(readiness);

    expect(body.checks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          detail: expect.objectContaining({
            authMode: 'oauth_app',
            cloudIdConfigured: true,
            deploymentKind: 'cloud',
          }),
          name: 'jira_project_management_connector',
          status: 'configured',
        }),
      ]),
    );
    expect(JSON.stringify(body)).not.toContain('oauth-secret-token');
  });

  it('guards backend resource catalog as an audit endpoint in enterprise mode', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-resource-catalog-channel-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-resource-catalog-rbac',
          },
          {
            id: 'rb-resource-catalog-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-resource-catalog-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-resource-catalog-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-resource-catalog-rbac': createInitialCognitiveOsSnapshot('2026-05-25T20:25:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:25:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-resource-catalog-rbac/backend-resources', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-resource-catalog-rbac/backend-resources', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
      }),
    );
    const catalog = await readJson<Array<{ collectionName: string }>>(allowed);

    expect(denied.status).toBe(403);
    expect(allowed.status).toBe(200);
    expect(catalog.map((resource) => resource.collectionName)).toContain('audit_events');
  });

  it('enforces enterprise RBAC on compatibility snapshot reads and writes', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-snapshot-channel-member',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-snapshot-rbac',
          },
          {
            id: 'rb-snapshot-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-snapshot-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-snapshot-rbac',
          },
          {
            id: 'rb-snapshot-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-snapshot-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-snapshot-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-snapshot-rbac': createInitialCognitiveOsSnapshot('2026-05-25T17:00:00.000Z'),
        },
      }),
      now: () => '2026-05-25T17:10:00.000Z',
    });

    const deniedRead = await service.handle(
      jsonRequest('/api/workspaces/ws-snapshot-rbac/snapshot', undefined, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedRead = await service.handle(
      jsonRequest('/api/workspaces/ws-snapshot-rbac/snapshot', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const deniedWrite = await service.handle(
      jsonRequest('/api/workspaces/ws-snapshot-rbac/snapshot', {
        projectStatuses: {
          'idea-roi': 'approved',
        },
      }, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
        method: 'PATCH',
      }),
    );
    const allowedWrite = await service.handle(
      jsonRequest('/api/workspaces/ws-snapshot-rbac/snapshot', {
        projectStatuses: {
          'idea-roi': 'approved',
        },
      }, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
        method: 'PATCH',
      }),
    );
    const deniedReadPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedRead);
    const deniedWritePayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedWrite);
    const allowedReadPayload = await readJson<ReturnType<typeof createInitialCognitiveOsSnapshot>>(allowedRead);
    const allowedWritePayload = await readJson<ReturnType<typeof createInitialCognitiveOsSnapshot>>(allowedWrite);

    expect(deniedRead.status).toBe(403);
    expect(deniedReadPayload.authorizationDecision.reason).toBe(
      'No role binding permits audit.read on audit:snapshot:ws-snapshot-rbac.',
    );
    expect(allowedRead.status).toBe(200);
    expect(allowedReadPayload.schemaVersion).toBeDefined();
    expect(deniedWrite.status).toBe(403);
    expect(deniedWritePayload.authorizationDecision.reason).toBe(
      'No role binding permits operations.manage on operations:snapshot:ws-snapshot-rbac.',
    );
    expect(allowedWrite.status).toBe(200);
    expect(allowedWritePayload.projectStatuses['idea-roi']).toBe('approved');
  });

  it('serves Prometheus metrics for workspace worker operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T12:06:00.000Z',
    });
    const queuedOutbox = {
      id: 'outbox-project-handoff-metrics',
      attempts: 0,
      createdAt: '2026-05-25T12:00:00.000Z',
      idempotencyKey: 'project-handoff:pip-idea-roi:jira',
      kind: 'project_handoff' as const,
      maxAttempts: 3,
      payload: {},
      sourceId: 'pip-idea-roi',
      sourceType: 'ProjectInitiationPackage' as const,
      status: 'queued' as const,
      summary: '推送 Jira 立项包',
      targetSystem: 'project-management-system' as const,
      updatedAt: '2026-05-25T12:00:00.000Z',
    };
    const deadLetterOutbox = {
      ...queuedOutbox,
      id: 'outbox-agent-run-dead',
      deadLetteredAt: '2026-05-25T12:03:00.000Z',
      idempotencyKey: 'agent-run:idea-roi',
      kind: 'agent_run' as const,
      sourceId: 'idea-roi',
      sourceType: 'ActionItem' as const,
      status: 'dead_letter' as const,
      summary: 'AI 调研执行',
      targetSystem: 'agent-runtime' as const,
    };
    const agentHubOutbox = {
      ...queuedOutbox,
      id: 'outbox-agent-run-agenthub-metrics',
      idempotencyKey: 'agenthub-execution:ws-metrics:channel-sales:github:pr-123:high',
      kind: 'agent_run' as const,
      sourceId: 'idea-roi',
      sourceType: 'ActionItem' as const,
      status: 'queued' as const,
      summary: 'AgentHub execution queued',
      targetSystem: 'agenthub' as const,
    };
    await resourceRepository.seedWorkspace('ws-metrics', {
      ...snapshot,
      agentRuntimeRuns: [
        {
          id: 'agent-run-agenthub-hitl-metrics',
          actor: 'AgentHub',
          approvalStatus: 'pending' as const,
          channelId: 'channel-sales',
          inputRefs: ['agenthub-execution:exec-agenthub-hitl-metrics'],
          outputRefs: ['message-agenthub-hitl-metrics'],
          riskLevel: 'L1' as const,
          startedAt: '2026-05-25T12:01:00.000Z',
          status: 'blocked' as const,
          taskKind: 'discussion_intervention' as const,
        },
      ],
      auditEvents: [
        {
          id: 'audit-permission-denied',
          action: 'enterprise.permission_denied',
          actor: 'svc-scanner',
          targetId: 'scanner-result',
          targetType: 'enterprise_permission',
          summary: 'scanner service denied',
          createdAt: '2026-05-25T12:02:00.000Z',
        },
        {
          id: 'audit-jira-status-polling-pip-idea-roi',
          action: 'project_management.status_polling_run',
          actor: 'svc-jira-poller',
          targetId: 'jira-status-polling:pip-idea-roi',
          targetType: 'connector',
          summary: 'Jira polling checked project status updates.',
          createdAt: '2026-05-25T12:03:00.000Z',
          metadata: {
            failedCount: 1,
            projectPackageId: 'pip-idea-roi',
          },
        },
        {
          id: 'audit-agenthub-hitl-metrics',
          action: 'agent.human_input_submitted',
          actor: 'member-sales-owner',
          targetId: 'exec-agenthub-hitl-metrics',
          targetType: 'AgentInvocation',
          summary: 'member-sales-owner approved AgentHub HITL.',
          createdAt: '2026-05-25T12:04:00.000Z',
          sourceRefs: ['agenthub-execution:exec-agenthub-hitl-metrics'],
        },
        {
          id: 'audit-ontology-callback-metrics',
          action: 'knowledge.callback_received',
          actor: 'OntoCore',
          targetId: 'callback-ontology-metrics',
          targetType: 'KnowledgeInteractionRecord',
          summary: 'OntoCore callback received.',
          createdAt: '2026-05-25T12:05:00.000Z',
          metadata: {
            callbackKind: 'ontologyChangeTaskCreated',
          },
          sourceRefs: ['knowledge-callback:callback-ontology-metrics'],
        },
        {
          id: 'audit-slack-fanout-metrics',
          action: 'knowledge.callback_fanout_succeeded',
          actor: 'SignalHub',
          targetId: 'callback-ontology-metrics',
          targetType: 'KnowledgeInteractionRecord',
          summary: 'Slack fan-out succeeded.',
          createdAt: '2026-05-25T12:05:10.000Z',
          metadata: {
            fanoutTarget: 'slack',
          },
          sourceRefs: ['knowledge-callback:callback-ontology-metrics'],
        },
        {
          id: 'audit-jira-fanout-metrics',
          action: 'knowledge.callback_fanout_failed',
          actor: 'SignalHub',
          targetId: 'callback-ontology-metrics',
          targetType: 'KnowledgeInteractionRecord',
          summary: 'Jira fan-out failed.',
          createdAt: '2026-05-25T12:05:20.000Z',
          metadata: {
            fanoutTarget: 'jira',
          },
          sourceRefs: ['knowledge-callback:callback-ontology-metrics'],
        },
      ],
      workflowOutboxItems: [queuedOutbox, deadLetterOutbox, agentHubOutbox],
      workflowOutboxWorkerRuns: [
        {
          id: 'worker-run-stale',
          auditTrail: [],
          blockedCount: 0,
          completedAt: '2026-05-25T11:40:00.000Z',
          failedCount: 0,
          heartbeatAt: '2026-05-25T11:40:00.000Z',
          itemResults: [],
          leaseExpiresAt: '2026-05-25T11:45:00.000Z',
          processedCount: 0,
          queueDepthAtEnd: 2,
          queueDepthAtStart: 3,
          startedAt: '2026-05-25T11:40:00.000Z',
          status: 'idle',
          succeededCount: 0,
          triggeredBy: 'outbox-worker-a',
          workerId: 'outbox-worker-a',
        },
      ],
    });
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-metrics-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-metrics',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-metrics',
          },
        ],
      },
      resourceRepository,
      now: () => '2026-05-25T12:06:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-metrics/metrics', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-metrics/metrics', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const metrics = await response.text();

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits audit.read on audit:metrics:ws-metrics.',
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/plain');
    expect(metrics).toContain('cognitive_os_workflow_outbox_items{tenant_id="tenant-acme",workspace_id="ws-metrics",status="queued"} 2');
    expect(metrics).toContain('cognitive_os_workflow_outbox_items{tenant_id="tenant-acme",workspace_id="ws-metrics",status="dead_letter"} 1');
    expect(metrics).toContain('cognitive_os_worker_stale_count{tenant_id="tenant-acme",workspace_id="ws-metrics"} 1');
    expect(metrics).toContain('cognitive_os_project_status_polling_runs{tenant_id="tenant-acme",workspace_id="ws-metrics"} 1');
    expect(metrics).toContain('cognitive_os_project_status_polling_failures{tenant_id="tenant-acme",workspace_id="ws-metrics"} 1');
    expect(metrics).toContain(
      'cognitive_os_nexaos_agenthub_operations{tenant_id="tenant-acme",workspace_id="ws-metrics",status="queued"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_agenthub_operations{tenant_id="tenant-acme",workspace_id="ws-metrics",status="hitl_pending"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_ontocore_operations{tenant_id="tenant-acme",workspace_id="ws-metrics",kind="callbacks_received"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_ontocore_fanout{tenant_id="tenant-acme",workspace_id="ws-metrics",target="slack",status="succeeded"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_ontocore_fanout{tenant_id="tenant-acme",workspace_id="ws-metrics",target="jira",status="failed"} 1',
    );
    expect(metrics).toContain('cognitive_os_authorization_denied_total{tenant_id="tenant-acme",workspace_id="ws-metrics"} 2');
  });

  it('serves worker health probe summaries with enterprise audit.read enforcement', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T12:06:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-worker-health', {
      ...snapshot,
      agentRuntimeRuns: [
        {
          id: 'agent-run-agenthub-health-hitl',
          actor: 'AgentHub',
          approvalStatus: 'pending',
          channelId: 'channel-sales',
          inputRefs: ['agenthub-execution:exec-agenthub-health-hitl'],
          outputRefs: ['message-agenthub-health-hitl'],
          riskLevel: 'L1',
          startedAt: '2026-05-25T12:01:00.000Z',
          status: 'blocked',
          taskKind: 'discussion_intervention',
        },
      ],
      auditEvents: [
        {
          id: 'audit-ontology-callback-health',
          action: 'knowledge.callback_received',
          actor: 'OntoCore',
          targetId: 'callback-ontology-health',
          targetType: 'KnowledgeInteractionRecord',
          summary: 'OntoCore callback received.',
          createdAt: '2026-05-25T12:02:00.000Z',
          metadata: {
            callbackKind: 'ontologyChangeTaskCreated',
          },
          sourceRefs: ['knowledge-callback:callback-ontology-health'],
        },
        {
          id: 'audit-jira-fanout-health',
          action: 'knowledge.callback_fanout_failed',
          actor: 'SignalHub',
          targetId: 'callback-ontology-health',
          targetType: 'KnowledgeInteractionRecord',
          summary: 'Jira fan-out failed.',
          createdAt: '2026-05-25T12:02:10.000Z',
          metadata: {
            fanoutTarget: 'jira',
          },
          sourceRefs: ['knowledge-callback:callback-ontology-health'],
        },
      ],
      workflowOutboxItems: [
        {
          id: 'outbox-project-handoff-health',
          attempts: 2,
          createdAt: '2026-05-25T12:00:00.000Z',
          deadLetteredAt: '2026-05-25T12:03:00.000Z',
          idempotencyKey: 'project-handoff:pip-idea-roi:jira',
          kind: 'project_handoff',
          maxAttempts: 3,
          payload: {},
          sourceId: 'pip-idea-roi',
          sourceType: 'ProjectInitiationPackage',
          status: 'dead_letter',
          summary: '推送 Jira 立项包',
          targetSystem: 'project-management-system',
          updatedAt: '2026-05-25T12:03:00.000Z',
        },
        {
          id: 'outbox-agent-run-agenthub-health-dead',
          attempts: 3,
          createdAt: '2026-05-25T12:00:00.000Z',
          deadLetteredAt: '2026-05-25T12:03:00.000Z',
          idempotencyKey: 'agenthub-execution:ws-worker-health:channel-sales:github:pr-401:high',
          kind: 'agent_run',
          maxAttempts: 3,
          payload: {},
          sourceId: 'idea-roi',
          sourceType: 'ActionItem',
          status: 'dead_letter',
          summary: 'AgentHub execution dead-lettered',
          targetSystem: 'agenthub',
          updatedAt: '2026-05-25T12:03:00.000Z',
        },
      ],
      workflowOutboxWorkerRuns: [
        {
          id: 'worker-run-health',
          auditTrail: [],
          blockedCount: 0,
          claimedCount: 1,
          completedAt: '2026-05-25T11:40:00.000Z',
          deadLetterCount: 1,
          failedCount: 1,
          heartbeatAt: '2026-05-25T11:40:00.000Z',
          itemResults: [],
          leaseExpiresAt: '2026-05-25T11:45:00.000Z',
          processedCount: 1,
          queueDepthAtEnd: 1,
          queueDepthAtStart: 1,
          retryScheduledCount: 0,
          startedAt: '2026-05-25T11:40:00.000Z',
          status: 'completed_with_errors',
          succeededCount: 0,
          triggeredBy: 'outbox-worker-a',
          workerId: 'outbox-worker-a',
        },
      ],
    });
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-worker-health-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-worker-health',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-worker-health',
          },
        ],
      },
      resourceRepository,
      now: () => '2026-05-25T12:06:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-worker-health/worker-health', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-worker-health/worker-health', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const health = await readJson<{
      ok: boolean;
      status: string;
      workspaceId: string;
      components: {
        workflowOutbox: {
          status: string;
          deadLetterCount: number;
          failedRunCount: number;
        };
        nexaosIntegration: {
          status: string;
          agentHubDeadLetter: number;
          hitlPending: number;
          callbacksReceived: number;
          jiraFanoutFailed: number;
          operatorActionCount: number;
        };
      };
      summary: {
        deadLetterCount: number;
      };
    }>(response);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits audit.read on audit:worker-health:ws-worker-health.',
    );
    expect(response.status).toBe(200);
    expect(health).toMatchObject({
      ok: false,
      status: 'unhealthy',
      workspaceId: 'ws-worker-health',
      components: {
        workflowOutbox: {
          deadLetterCount: 2,
          failedRunCount: 1,
          status: 'unhealthy',
        },
        nexaosIntegration: {
          agentHubDeadLetter: 1,
          callbacksReceived: 1,
          hitlPending: 1,
          jiraFanoutFailed: 1,
          operatorActionCount: 3,
          status: 'unhealthy',
        },
      },
      summary: {
        deadLetterCount: 2,
      },
    });
  });

  it('requires audit.read for worker and innovation operations endpoints', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-ops-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-ops-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-ops-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-ops-rbac': createInitialCognitiveOsSnapshot('2026-05-25T12:10:00.000Z'),
        },
      }),
      now: () => '2026-05-25T12:10:00.000Z',
    });
    const deniedWorkerOperations = await service.handle(
      jsonRequest('/api/workspaces/ws-ops-rbac/worker-operations', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const allowedWorkerOperations = await service.handle(
      jsonRequest('/api/workspaces/ws-ops-rbac/worker-operations', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
      }),
    );
    const deniedInnovationOperations = await service.handle(
      jsonRequest('/api/workspaces/ws-ops-rbac/operations/innovation', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const allowedInnovationOperations = await service.handle(
      jsonRequest('/api/workspaces/ws-ops-rbac/operations/innovation', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
      }),
    );
    const workerDeniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedWorkerOperations,
    );
    const innovationDeniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedInnovationOperations,
    );

    expect(deniedWorkerOperations.status).toBe(403);
    expect(workerDeniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits audit.read on audit:worker-operations:ws-ops-rbac.',
    );
    expect(allowedWorkerOperations.status).toBe(200);
    expect(await readJson<{ overview: unknown }>(allowedWorkerOperations)).toHaveProperty('overview');
    expect(deniedInnovationOperations.status).toBe(403);
    expect(innovationDeniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits audit.read on audit:operations:innovation:ws-ops-rbac.',
    );
    expect(allowedInnovationOperations.status).toBe(200);
    expect(await readJson<{ summary: unknown }>(allowedInnovationOperations)).toHaveProperty('summary');
  });

  it('guards raw operational outbox and backend worker endpoints with enterprise RBAC', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-raw-ops-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-raw-ops-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-raw-ops-rbac',
          },
          {
            id: 'rb-raw-ops-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-raw-ops-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-raw-ops-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-raw-ops-rbac': createInitialCognitiveOsSnapshot('2026-05-25T18:00:00.000Z'),
        },
      }),
      now: () => '2026-05-25T18:10:00.000Z',
    });

    const deniedOutbox = await service.handle(
      jsonRequest('/api/workflow-outbox?workspaceId=ws-raw-ops-rbac', undefined, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedOutbox = await service.handle(
      jsonRequest('/api/workflow-outbox?workspaceId=ws-raw-ops-rbac', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const deniedWorkerRuns = await service.handle(
      jsonRequest('/api/workflow-outbox/worker-runs?workspaceId=ws-raw-ops-rbac', undefined, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedWorkerCycles = await service.handle(
      jsonRequest('/api/backend-worker/cycles?workspaceId=ws-raw-ops-rbac', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const deniedOutboxRun = await service.handle(
      jsonRequest('/api/workflow-outbox/run-batch', {
        triggeredBy: 'audit-reader',
        workspaceId: 'ws-raw-ops-rbac',
      }, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const allowedOutboxRun = await service.handle(
      jsonRequest('/api/workflow-outbox/run-batch', {
        triggeredBy: 'spoofed-ops-runner',
        workspaceId: 'ws-raw-ops-rbac',
      }, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedWorkerCycleRun = await service.handle(
      jsonRequest('/api/backend-worker/run-cycle', {
        triggeredBy: 'audit-reader',
        workspaceIds: ['ws-raw-ops-rbac'],
      }, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const allowedWorkerCycleRun = await service.handle(
      jsonRequest('/api/backend-worker/run-cycle', {
        triggeredBy: 'spoofed-ops-runner',
        workspaceIds: ['ws-raw-ops-rbac'],
      }, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedOutboxPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedOutbox);
    const deniedWorkerRunsPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedWorkerRuns);
    const deniedOutboxRunPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedOutboxRun);
    const deniedWorkerCyclePayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedWorkerCycleRun,
    );
    const allowedOutboxRunPayload = await readJson<{ run: { triggeredBy: string } }>(allowedOutboxRun);
    const allowedWorkerCyclePayload = await readJson<{ triggeredBy: string; workspaceResults: unknown }>(
      allowedWorkerCycleRun,
    );

    expect(deniedOutbox.status).toBe(403);
    expect(deniedOutboxPayload.authorizationDecision.reason).toBe(
      'No role binding permits audit.read on audit:workflow-outbox:ws-raw-ops-rbac.',
    );
    expect(allowedOutbox.status).toBe(200);
    expect(await readJson<unknown[]>(allowedOutbox)).toBeInstanceOf(Array);
    expect(deniedWorkerRuns.status).toBe(403);
    expect(deniedWorkerRunsPayload.authorizationDecision.reason).toBe(
      'No role binding permits audit.read on audit:workflow-outbox-worker-runs:ws-raw-ops-rbac.',
    );
    expect(allowedWorkerCycles.status).toBe(200);
    expect(await readJson<unknown[]>(allowedWorkerCycles)).toBeInstanceOf(Array);
    expect(deniedOutboxRun.status).toBe(403);
    expect(deniedOutboxRunPayload.authorizationDecision.reason).toBe(
      'No role binding permits operations.manage on operations:workflow-outbox:ws-raw-ops-rbac.',
    );
    expect(allowedOutboxRun.status).toBe(200);
    expect(allowedOutboxRunPayload.run.triggeredBy).toBe('workspace-admin');
    expect(deniedWorkerCycleRun.status).toBe(403);
    expect(deniedWorkerCyclePayload.authorizationDecision.reason).toBe(
      'No role binding permits operations.manage on operations:backend-worker:ws-raw-ops-rbac.',
    );
    expect(allowedWorkerCycleRun.status).toBe(200);
    expect(allowedWorkerCyclePayload.triggeredBy).toBe('workspace-admin');
    expect(allowedWorkerCyclePayload).toHaveProperty('workspaceResults');
  });

  it('serves resource-specific backend endpoints without requiring a full snapshot fetch', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resources': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
    });
    const service = createCognitiveOsBackendService({ store });

    const channels = await service.handle(jsonRequest('/api/workspaces/ws-resources/channels'));
    const channelMessages = await service.handle(
      jsonRequest('/api/workspaces/ws-resources/channels/channel-sales/messages'),
    );
    const ideas = await service.handle(jsonRequest('/api/workspaces/ws-resources/channels/channel-sales/ideas'));
    const projectPackages = await service.handle(
      jsonRequest('/api/workspaces/ws-resources/channels/channel-sales/project-packages'),
    );
    const workerOperations = await service.handle(jsonRequest('/api/workspaces/ws-resources/worker-operations'));

    expect((await readJson<Array<{ id: string }>>(channels)).map((channel) => channel.id)).toContain('channel-sales');
    expect((await readJson<Array<{ channelId: string }>>(channelMessages)).every(
      (message) => message.channelId === 'channel-sales',
    )).toBe(true);
    expect((await readJson<Array<{ sourceChannelId: string }>>(ideas)).every(
      (idea) => idea.sourceChannelId === 'channel-sales',
    )).toBe(true);
    expect((await readJson<Array<{ packageId: string }>>(projectPackages)).map((item) => item.packageId)).toContain(
      'pip-idea-roi',
    );
    expect(await readJson<{ workflowOutboxItems: unknown[]; connectorJobs: unknown[] }>(workerOperations)).toMatchObject(
      {
        workflowOutboxItems: [],
        connectorJobs: [],
      },
    );
  });

  it('uses an injected resource repository port for normalized resource operations', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-port': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:12:00.000Z',
    });
    const baseRepository = new SnapshotResourceRepository(store, {
      now: () => '2026-05-21T12:12:00.000Z',
    });
    const calls: string[] = [];
    const recordingRepository: CognitiveOsResourceRepository = {
      buildDailyPartitionKey: () => baseRepository.buildDailyPartitionKey(),
      get: async <TableName extends ResourceTableName>(
        workspaceId: string,
        tableName: TableName,
        resourceId: string,
      ) => {
        calls.push(`get:${tableName}`);
        return baseRepository.get(workspaceId, tableName, resourceId);
      },
      list: async <TableName extends ResourceTableName>(workspaceId: string, tableName: TableName) => {
        calls.push(`list:${tableName}`);
        return baseRepository.list(workspaceId, tableName);
      },
      delete: async <TableName extends ResourceTableName>(
        workspaceId: string,
        tableName: TableName,
        resourceId: string,
      ) => {
        calls.push(`delete:${tableName}`);
        return baseRepository.delete(workspaceId, tableName, resourceId);
      },
      loadDatabase: async (workspaceId: string) => {
        calls.push('loadDatabase');
        return baseRepository.loadDatabase(workspaceId);
      },
      upsert: async <TableName extends ResourceTableName>(
        workspaceId: string,
        tableName: TableName,
        row: ResourceRowByTable[TableName],
      ) => {
        calls.push(`upsert:${tableName}`);
        return baseRepository.upsert(workspaceId, tableName, row);
      },
    };
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-05-21T12:12:00.000Z',
      resourceRepository: recordingRepository,
    });

    await service.handle(jsonRequest('/api/workspaces/ws-resource-port/channels'));
    await service.handle(
      jsonRequest('/api/workspaces/ws-resource-port/resource-mutations/run-batch', {
        id: 'resource-batch-port-test',
        idempotencyKey: 'resource-batch:port-test',
        operation: '测试资源仓储端口',
        startedAt: '2026-05-21T12:12:00.000Z',
        steps: [
          {
            id: 'patch-channel-summary',
            operation: 'patch',
            tableName: 'channels',
            resourceId: 'channel-sales',
            patch: {
              summary: '资源路由已通过注入仓储执行。',
            },
          },
        ],
      }),
    );

    expect(calls).toContain('list:channels');
    expect(calls).toContain('upsert:channels');
    expect(calls).toContain('upsert:backend_resource_mutation_receipts');
  });

  it('serves normalized resource routes from the memory resource database adapter', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:13:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-memory-resource-db', snapshot);
    const service = createCognitiveOsBackendService({
      store: new MemoryWorkspaceStore(),
      now: () => '2026-05-21T12:13:00.000Z',
      resourceRepository,
    });

    const channelsResponse = await service.handle(jsonRequest('/api/workspaces/ws-memory-resource-db/channels'));
    const mutationResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-memory-resource-db/resource-mutations/run-batch', {
        id: 'resource-batch-memory-db',
        idempotencyKey: 'resource-batch:memory-db',
        operation: 'Memory DB 资源写入',
        startedAt: '2026-05-21T12:13:00.000Z',
        steps: [
          {
            id: 'patch-channel-summary',
            operation: 'patch',
            tableName: 'channels',
            resourceId: 'channel-sales',
            patch: {
              summary: 'MemoryResourceDatabaseAdapter 已经承接后端资源写入。',
            },
          },
        ],
      }),
    );
    const channel = await resourceRepository.get('ws-memory-resource-db', 'channels', 'channel-sales');
    const receipts = await resourceRepository.list('ws-memory-resource-db', 'backend_resource_mutation_receipts');

    expect((await readJson<Array<{ id: string }>>(channelsResponse)).map((item) => item.id)).toContain(
      'channel-sales',
    );
    expect(mutationResponse.status).toBe(200);
    expect(channel).toMatchObject({
      id: 'channel-sales',
      summary: 'MemoryResourceDatabaseAdapter 已经承接后端资源写入。',
    });
    expect(receipts[0]).toMatchObject({
      id: 'resource-batch-memory-db',
      status: 'succeeded',
    });
  });

  it('writes native resources through normalized resource endpoints and rejects generated read models', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-write': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:07:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:07:00.000Z' });

    const patched = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-resource-write/resources/channels/channel-sales',
        {
          summary: '服务端资源 API 已可持久化频道摘要。',
        },
        { method: 'PATCH' },
      ),
    );
    const blocked = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-resource-write/resources/project_handoff_payloads/handoff-pipeline-pip-idea-roi',
        {
          status: 'sent',
        },
        { method: 'PATCH' },
      ),
    );
    const deleted = await service.handle(
      jsonRequest('/api/workspaces/ws-resource-write/resources/channel_members/member-product', undefined, {
        method: 'DELETE',
      }),
    );
    const patchedPayload = await readJson<{ resource: { id: string; summary: string } }>(patched);
    const blockedPayload = await readJson<{ error: string }>(blocked);
    const deletedPayload = await readJson<{ resource: { id: string } }>(deleted);
    const reloaded = await store.getSnapshot('ws-resource-write');

    expect(patched.status).toBe(200);
    expect(patchedPayload.resource).toMatchObject({
      id: 'channel-sales',
      summary: '服务端资源 API 已可持久化频道摘要。',
    });
    expect(reloaded.channels.find((channel) => channel.id === 'channel-sales')).toMatchObject({
      summary: '服务端资源 API 已可持久化频道摘要。',
    });
    expect(deleted.status).toBe(200);
    expect(deletedPayload.resource.id).toBe('member-product');
    expect(reloaded.channelMembers.some((member) => member.id === 'member-product')).toBe(false);
    expect(blocked.status).toBe(409);
    expect(blockedPayload.error).toContain('read-only');
  });

  it('enforces enterprise RBAC before writing normalized resource rows when configured', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-resource-rbac',
          },
          {
            id: 'rb-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-resource-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-resource-rbac': createInitialCognitiveOsSnapshot('2026-05-25T17:12:00.000Z'),
        },
      }),
      now: () => '2026-05-25T17:12:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-resource-rbac/resources/channels/channel-sales',
        {
          summary: '普通成员不应绕过频道管理权限直接改频道。',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-member',
          },
          method: 'PATCH',
        },
      ),
    );
    const allowed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-resource-rbac/resources/channels/channel-sales',
        {
          summary: '频道管理员可以通过资源接口维护频道。',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-channel-admin',
          },
          method: 'PATCH',
        },
      ),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ resource: { summary: string } }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-sales.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.resource.summary).toBe('频道管理员可以通过资源接口维护频道。');
  });

  it('applies enterprise RBAC to channel suite normalized resource rows', async () => {
    const baseSnapshot = createInitialCognitiveOsSnapshot('2026-05-25T17:18:00.000Z');
    const salesWorkArtifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-25T17:18:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'idea_validation',
    });
    const ownedWorkArtifacts = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-owned-owner',
      channelId: 'channel-owned',
      now: '2026-05-25T17:18:00.000Z',
      sourceRefs: ['idea:idea-owned'],
      templateKind: 'idea_validation',
    });
    const salesListItem = {
      id: 'list-item-sales-experiment',
      listId: 'list-channel-sales-experiment_tracker',
      channelId: 'channel-sales',
      title: 'Sales experiment',
      fieldValues: {
        hypothesis: 'Sales teams need ROI proof.',
        metric: 'approval rate',
        owner: 'member-sales-owner',
        status: 'planned',
      },
      sourceRefs: ['idea:idea-roi'],
      linkedSignalIds: [],
      linkedIdeaIds: ['idea-roi'],
      createdBy: 'member-sales-owner',
      createdAt: '2026-05-25T17:18:00.000Z',
      updatedAt: '2026-05-25T17:18:00.000Z',
      status: 'open' as const,
      order: 1,
    };
    const ownedListItem = {
      ...salesListItem,
      id: 'list-item-owned-experiment',
      listId: 'list-channel-owned-experiment_tracker',
      channelId: 'channel-owned',
      title: 'Owned experiment',
      sourceRefs: ['idea:idea-owned'],
      linkedIdeaIds: ['idea-owned'],
      createdBy: 'member-owned-owner',
    };
    const snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> = {
      ...baseSnapshot,
      channelSections: [
        {
          id: 'section-sales',
          workspaceId: 'ws-channel-suite-resource-rbac',
          title: 'Sales focus',
          kind: 'channel_collection',
          channelIds: ['channel-sales'],
          collapsedByUserIds: [],
          order: 0,
        },
        {
          id: 'section-owned',
          workspaceId: 'ws-channel-suite-resource-rbac',
          title: 'Owned focus',
          kind: 'channel_collection',
          channelIds: ['channel-owned'],
          collapsedByUserIds: [],
          order: 1,
        },
        {
          id: 'section-shared',
          workspaceId: 'ws-channel-suite-resource-rbac',
          title: 'Shared focus',
          kind: 'channel_collection',
          channelIds: ['channel-sales', 'channel-owned'],
          collapsedByUserIds: [],
          order: 2,
        },
      ],
      channelThreads: [
        {
          id: 'thread-sales',
          channelId: 'channel-sales',
          rootMessageId: 'message-sales-1',
          title: 'Sales thread',
          participantIds: ['member-sales-owner'],
          followerIds: ['member-sales-owner'],
          replyCount: 0,
          unreadByUserIds: [],
          status: 'active',
          linkedSignalIds: [],
          linkedIdeaIds: [],
          createdAt: '2026-05-25T17:18:00.000Z',
          updatedAt: '2026-05-25T17:18:00.000Z',
        },
        {
          id: 'thread-owned',
          channelId: 'channel-owned',
          rootMessageId: 'message-owned-1',
          title: 'Owned thread',
          participantIds: ['member-owned-owner'],
          followerIds: ['member-owned-owner'],
          replyCount: 0,
          unreadByUserIds: [],
          status: 'active',
          linkedSignalIds: [],
          linkedIdeaIds: [],
          createdAt: '2026-05-25T17:18:00.000Z',
          updatedAt: '2026-05-25T17:18:00.000Z',
        },
      ],
      channelDiscussions: [
        {
          id: 'discussion-sales',
          parentChannelId: 'channel-sales',
          sourceRefs: ['message:message-sales-1'],
          title: 'Sales discussion',
          topic: 'Sales evidence',
          sensitivity: 'internal',
          participantIds: ['member-sales-owner'],
          status: 'open',
          outcome: 'none',
          linkedSignalIds: [],
          linkedOpportunityIds: [],
          linkedIdeaIds: [],
          createdBy: 'member-sales-owner',
          createdAt: '2026-05-25T17:18:00.000Z',
        },
        {
          id: 'discussion-owned',
          parentChannelId: 'channel-owned',
          sourceRefs: ['message:message-owned-1'],
          title: 'Owned discussion',
          topic: 'Owned evidence',
          sensitivity: 'internal',
          participantIds: ['member-owned-owner'],
          status: 'open',
          outcome: 'none',
          linkedSignalIds: [],
          linkedOpportunityIds: [],
          linkedIdeaIds: [],
          createdBy: 'member-owned-owner',
          createdAt: '2026-05-25T17:18:00.000Z',
        },
      ],
      channelPinnedItems: [
        {
          id: 'pin-sales',
          channelId: 'channel-sales',
          sourceRef: 'message:message-sales-1',
          label: 'Sales pin',
          kind: 'message',
          pinnedBy: 'member-sales-owner',
          pinnedAt: '2026-05-25T17:18:00.000Z',
        },
        {
          id: 'pin-owned',
          channelId: 'channel-owned',
          sourceRef: 'message:message-owned-1',
          label: 'Owned pin',
          kind: 'message',
          pinnedBy: 'member-owned-owner',
          pinnedAt: '2026-05-25T17:18:00.000Z',
        },
      ],
      channelCanvases: [...salesWorkArtifacts.canvases, ...ownedWorkArtifacts.canvases],
      channelCanvasBlocks: [...salesWorkArtifacts.canvasBlocks, ...ownedWorkArtifacts.canvasBlocks],
      channelLists: [...salesWorkArtifacts.lists, ...ownedWorkArtifacts.lists],
      channelListItems: [salesListItem, ownedListItem],
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-suite-resource-reader',
            principalId: 'sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-suite-resource-rbac',
          },
          {
            id: 'rb-suite-resource-admin',
            principalId: 'sales-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-suite-resource-rbac',
          },
          {
            id: 'rb-suite-resource-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-channel-suite-resource-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-suite-resource-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-suite-resource-rbac': snapshot,
        },
      }),
      now: () => '2026-05-25T17:18:00.000Z',
    });

    const readerHeaders = { 'x-cognitive-os-actor': 'sales-member' };
    const outsiderHeaders = { 'x-cognitive-os-actor': 'outsider' };
    const adminHeaders = { 'x-cognitive-os-actor': 'sales-admin' };
    const workspaceAdminHeaders = { 'x-cognitive-os-actor': 'workspace-admin' };
    const [
      sections,
      threads,
      discussions,
      pins,
      canvases,
      canvasBlocks,
      lists,
      listItems,
      outsiderPins,
      outsiderCanvases,
      outsiderCanvasBlocks,
      outsiderLists,
      outsiderListItems,
    ] = await Promise.all([
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_sections', undefined, {
          headers: readerHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_threads', undefined, {
          headers: readerHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_discussions', undefined, {
          headers: readerHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_pinned_items', undefined, {
          headers: readerHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvases', undefined, {
          headers: readerHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvas_blocks', undefined, {
          headers: readerHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_lists', undefined, {
          headers: readerHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_list_items', undefined, {
          headers: readerHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_pinned_items', undefined, {
          headers: outsiderHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvases', undefined, {
          headers: outsiderHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvas_blocks', undefined, {
          headers: outsiderHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_lists', undefined, {
          headers: outsiderHeaders,
        }),
      ),
      service.handle(
        jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_list_items', undefined, {
          headers: outsiderHeaders,
        }),
      ),
    ]);
    const deniedOwnedThread = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_threads/thread-owned', undefined, {
        headers: readerHeaders,
      }),
    );
    const deniedThreadPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_threads/thread-sales',
        {
          title: 'Outsider update',
        },
        {
          headers: outsiderHeaders,
          method: 'PATCH',
        },
      ),
    );
    const deniedSectionPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_sections/section-sales',
        {
          title: 'Member update',
        },
        {
          headers: readerHeaders,
          method: 'PATCH',
        },
      ),
    );
    const allowedSectionPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_sections/section-sales',
        {
          title: 'Admin update',
        },
        {
          headers: adminHeaders,
          method: 'PATCH',
        },
      ),
    );
    const deniedSharedSectionPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_sections/section-shared',
        {
          title: 'Sales admin cannot manage every linked channel',
        },
        {
          headers: adminHeaders,
          method: 'PATCH',
        },
      ),
    );
    const deniedSectionExpansionPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_sections/section-sales',
        {
          channelIds: ['channel-sales', 'channel-owned'],
        },
        {
          headers: adminHeaders,
          method: 'PATCH',
        },
      ),
    );
    const deniedOwnedCanvas = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvases/canvas-channel-owned-idea_validation',
        undefined,
        {
          headers: readerHeaders,
        },
      ),
    );
    const deniedOwnedCanvasBlock = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvas_blocks/canvas-block-canvas-channel-owned-idea_validation-1',
        undefined,
        {
          headers: readerHeaders,
        },
      ),
    );
    const deniedOwnedList = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_lists/list-channel-owned-experiment_tracker',
        undefined,
        {
          headers: readerHeaders,
        },
      ),
    );
    const deniedOwnedListItem = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_list_items/list-item-owned-experiment',
        undefined,
        {
          headers: readerHeaders,
        },
      ),
    );
    const deniedCanvasPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvases/canvas-channel-sales-idea_validation',
        {
          title: 'Member update',
        },
        {
          headers: readerHeaders,
          method: 'PATCH',
        },
      ),
    );
    const allowedCanvasPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvases/canvas-channel-sales-idea_validation',
        {
          title: 'Admin canvas update',
        },
        {
          headers: adminHeaders,
          method: 'PATCH',
        },
      ),
    );
    const deniedCanvasBlockPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvas_blocks/canvas-block-canvas-channel-sales-idea_validation-1',
        {
          title: 'Outsider block update',
        },
        {
          headers: outsiderHeaders,
          method: 'PATCH',
        },
      ),
    );
    const allowedCanvasBlockPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_canvas_blocks/canvas-block-canvas-channel-sales-idea_validation-1',
        {
          title: 'Member block update',
        },
        {
          headers: readerHeaders,
          method: 'PATCH',
        },
      ),
    );
    const deniedListPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_lists/list-channel-sales-experiment_tracker',
        {
          title: 'Member list update',
        },
        {
          headers: readerHeaders,
          method: 'PATCH',
        },
      ),
    );
    const allowedListItemPatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_list_items/list-item-sales-experiment',
        {
          title: 'Member item update',
        },
        {
          headers: readerHeaders,
          method: 'PATCH',
        },
      ),
    );
    const deniedSharedSectionDelete = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_sections/section-shared', undefined, {
        headers: adminHeaders,
        method: 'DELETE',
      }),
    );
    const allowedSharedSectionDelete = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite-resource-rbac/resources/channel_sections/section-shared', undefined, {
        headers: workspaceAdminHeaders,
        method: 'DELETE',
      }),
    );
    const sectionsPayload = await readJson<Array<{ channelIds: string[]; id: string }>>(sections);
    const threadsPayload = await readJson<Array<{ channelId: string; id: string }>>(threads);
    const discussionsPayload = await readJson<Array<{ id: string; parentChannelId: string }>>(discussions);
    const pinsPayload = await readJson<Array<{ channelId: string; id: string }>>(pins);
    const canvasesPayload = await readJson<Array<{ channelId: string; id: string }>>(canvases);
    const canvasBlocksPayload = await readJson<Array<{ channelId: string; id: string }>>(canvasBlocks);
    const listsPayload = await readJson<Array<{ channelId: string; id: string }>>(lists);
    const listItemsPayload = await readJson<Array<{ channelId: string; id: string }>>(listItems);
    const outsiderPinsPayload = await readJson<Array<{ id: string }>>(outsiderPins);
    const outsiderCanvasesPayload = await readJson<Array<{ id: string }>>(outsiderCanvases);
    const outsiderCanvasBlocksPayload = await readJson<Array<{ id: string }>>(outsiderCanvasBlocks);
    const outsiderListsPayload = await readJson<Array<{ id: string }>>(outsiderLists);
    const outsiderListItemsPayload = await readJson<Array<{ id: string }>>(outsiderListItems);
    const deniedOwnedThreadPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedOwnedThread,
    );
    const deniedOwnedCanvasPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedOwnedCanvas,
    );
    const deniedOwnedCanvasBlockPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedOwnedCanvasBlock,
    );
    const deniedOwnedListPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedOwnedList,
    );
    const deniedOwnedListItemPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedOwnedListItem,
    );
    const deniedThreadPatchPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedThreadPatch,
    );
    const deniedCanvasPatchPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedCanvasPatch,
    );
    const deniedCanvasBlockPatchPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedCanvasBlockPatch,
    );
    const deniedListPatchPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedListPatch,
    );
    const deniedSectionPatchPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedSectionPatch,
    );
    const deniedSharedSectionPatchPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedSharedSectionPatch,
    );
    const deniedSectionExpansionPatchPayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedSectionExpansionPatch,
    );
    const deniedSharedSectionDeletePayload = await readJson<{ authorizationDecision: { reason: string } }>(
      deniedSharedSectionDelete,
    );
    const allowedSectionPayload = await readJson<{ resource: { title: string } }>(allowedSectionPatch);
    const allowedCanvasPayload = await readJson<{ resource: { title: string } }>(allowedCanvasPatch);
    const allowedCanvasBlockPayload = await readJson<{ resource: { title: string } }>(allowedCanvasBlockPatch);
    const allowedListItemPayload = await readJson<{ resource: { title: string } }>(allowedListItemPatch);
    const allowedSharedSectionDeletePayload = await readJson<{ resource: { id: string } }>(
      allowedSharedSectionDelete,
    );

    expect(sections.status).toBe(200);
    expect(sectionsPayload.map((section) => section.id)).toEqual(['section-sales', 'section-shared']);
    expect(threads.status).toBe(200);
    expect(threadsPayload.map((thread) => thread.id)).toEqual(['thread-sales']);
    expect(discussions.status).toBe(200);
    expect(discussionsPayload.map((discussion) => discussion.id)).toEqual(['discussion-sales']);
    expect(pins.status).toBe(200);
    expect(pinsPayload.map((pin) => pin.id)).toEqual(['pin-sales']);
    expect(canvases.status).toBe(200);
    expect(canvasesPayload.map((canvas) => canvas.id)).toEqual(['canvas-channel-sales-idea_validation']);
    expect(canvasBlocks.status).toBe(200);
    expect(canvasBlocksPayload.map((block) => block.id)).toEqual([
      'canvas-block-canvas-channel-sales-idea_validation-1',
      'canvas-block-canvas-channel-sales-idea_validation-2',
    ]);
    expect(lists.status).toBe(200);
    expect(listsPayload.map((list) => list.id)).toEqual([
      'list-channel-sales-experiment_tracker',
      'list-channel-sales-decision_tracker',
    ]);
    expect(listItems.status).toBe(200);
    expect(listItemsPayload.map((item) => item.id)).toEqual(['list-item-sales-experiment']);
    expect(outsiderPins.status).toBe(200);
    expect(outsiderPinsPayload).toEqual([]);
    expect(outsiderCanvases.status).toBe(200);
    expect(outsiderCanvasesPayload).toEqual([]);
    expect(outsiderCanvasBlocks.status).toBe(200);
    expect(outsiderCanvasBlocksPayload).toEqual([]);
    expect(outsiderLists.status).toBe(200);
    expect(outsiderListsPayload).toEqual([]);
    expect(outsiderListItems.status).toBe(200);
    expect(outsiderListItemsPayload).toEqual([]);
    expect(deniedOwnedThread.status).toBe(403);
    expect(deniedOwnedThreadPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.read on channel:channel-owned.',
    );
    expect(deniedOwnedCanvas.status).toBe(403);
    expect(deniedOwnedCanvasPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.read on channel:channel-owned.',
    );
    expect(deniedOwnedCanvasBlock.status).toBe(403);
    expect(deniedOwnedCanvasBlockPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.read on channel:channel-owned.',
    );
    expect(deniedOwnedList.status).toBe(403);
    expect(deniedOwnedListPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.read on channel:channel-owned.',
    );
    expect(deniedOwnedListItem.status).toBe(403);
    expect(deniedOwnedListItemPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.read on channel:channel-owned.',
    );
    expect(deniedThreadPatch.status).toBe(403);
    expect(deniedThreadPatchPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.write on channel:channel-sales.',
    );
    expect(deniedCanvasPatch.status).toBe(403);
    expect(deniedCanvasPatchPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-sales.',
    );
    expect(allowedCanvasPatch.status).toBe(200);
    expect(allowedCanvasPayload.resource.title).toBe('Admin canvas update');
    expect(deniedCanvasBlockPatch.status).toBe(403);
    expect(deniedCanvasBlockPatchPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.write on channel:channel-sales.',
    );
    expect(allowedCanvasBlockPatch.status).toBe(200);
    expect(allowedCanvasBlockPayload.resource.title).toBe('Member block update');
    expect(deniedListPatch.status).toBe(403);
    expect(deniedListPatchPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-sales.',
    );
    expect(allowedListItemPatch.status).toBe(200);
    expect(allowedListItemPayload.resource.title).toBe('Member item update');
    expect(deniedSectionPatch.status).toBe(403);
    expect(deniedSectionPatchPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-sales.',
    );
    expect(allowedSectionPatch.status).toBe(200);
    expect(allowedSectionPayload.resource.title).toBe('Admin update');
    expect(deniedSharedSectionPatch.status).toBe(403);
    expect(deniedSharedSectionPatchPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-owned.',
    );
    expect(deniedSectionExpansionPatch.status).toBe(403);
    expect(deniedSectionExpansionPatchPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-owned.',
    );
    expect(deniedSharedSectionDelete.status).toBe(403);
    expect(deniedSharedSectionDeletePayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-owned.',
    );
    expect(allowedSharedSectionDelete.status).toBe(200);
    expect(allowedSharedSectionDeletePayload.resource.id).toBe('section-shared');
  });

  it('accepts upstream verified JWT claims as the enterprise actor for resource writes', async () => {
    const claims = Buffer.from(
      JSON.stringify({
        actor_type: 'user',
        sub: 'user-channel-admin',
        tenant_id: 'tenant-acme',
        workspace_id: 'ws-resource-jwt',
      }),
      'utf8',
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-admin-jwt',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-resource-jwt',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-resource-jwt': createInitialCognitiveOsSnapshot('2026-05-25T19:20:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:20:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-resource-jwt/resources/channels/channel-sales',
        {
          summary: 'OIDC claims can authorize channel administration.',
        },
        {
          headers: {
            'x-cognitive-os-verified-jwt-claims': claims,
          },
          method: 'PATCH',
        },
      ),
    );
    const payload = await readJson<{ resource: { summary: string } }>(response);

    expect(response.status).toBe(200);
    expect(payload.resource.summary).toBe('OIDC claims can authorize channel administration.');
  });

  it('rejects upstream verified JWT claims when tenant or workspace claims do not match the target scope', async () => {
    const tenantMismatchClaims = Buffer.from(
      JSON.stringify({
        actor_type: 'user',
        sub: 'user-admin',
        tenant_id: 'tenant-other',
        workspace_id: 'ws-resource-claims-scope',
      }),
      'utf8',
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
    const workspaceMismatchClaims = Buffer.from(
      JSON.stringify({
        actor_type: 'user',
        sub: 'user-admin',
        tenant_id: 'tenant-acme',
        workspace_id: 'ws-other',
      }),
      'utf8',
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-tenant-owner-claims',
            principalId: 'user-admin',
            principalType: 'user',
            role: 'tenant_owner',
            scope: {
              id: 'tenant-acme',
              type: 'tenant',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-resource-claims-scope',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-resource-claims-scope': createInitialCognitiveOsSnapshot('2026-05-25T19:22:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:22:00.000Z',
    });

    const tenantMismatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-resource-claims-scope/resources/channels/channel-sales',
        {
          summary: 'should not be written',
        },
        {
          headers: {
            'x-cognitive-os-verified-jwt-claims': tenantMismatchClaims,
          },
          method: 'PATCH',
        },
      ),
    );
    const workspaceMismatch = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-resource-claims-scope/resources/channels/channel-sales',
        {
          summary: 'should not be written',
        },
        {
          headers: {
            'x-cognitive-os-verified-jwt-claims': workspaceMismatchClaims,
          },
          method: 'PATCH',
        },
      ),
    );
    const tenantPayload = await readJson<{ authorizationDecision: { reason: string } }>(tenantMismatch);
    const workspacePayload = await readJson<{ authorizationDecision: { reason: string } }>(workspaceMismatch);

    expect(tenantMismatch.status).toBe(403);
    expect(tenantPayload.authorizationDecision.reason).toBe(
      'Identity tenant tenant-other is outside configured tenant tenant-acme.',
    );
    expect(workspaceMismatch.status).toBe(403);
    expect(workspacePayload.authorizationDecision.reason).toBe(
      'Identity workspace ws-other is outside target workspace ws-resource-claims-scope.',
    );
  });

  it('rejects malformed enterprise identity headers before authorization', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-bad-identity': createInitialCognitiveOsSnapshot('2026-05-25T19:25:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:25:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-bad-identity/resources/channels/channel-sales',
        {
          summary: 'should not be written',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-1',
            'x-cognitive-os-actor-type': 'robot',
          },
          method: 'PATCH',
        },
      ),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(400);
    expect(payload.error).toBe('Unsupported enterprise actor type robot.');
  });

  it('enforces source channel context for idea resource writes', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-idea-write-scope',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-idea-write-scope': createInitialCognitiveOsSnapshot('2026-05-25T20:20:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:20:00.000Z',
    });
    const headers = {
      'x-cognitive-os-actor': 'user-channel-admin',
    };

    const allowed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-idea-write-scope/resources/ideas/idea-roi',
        {
          owner: '增长产品负责人',
        },
        {
          headers,
          method: 'PATCH',
        },
      ),
    );
    const denied = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-idea-write-scope/resources/ideas/idea-channel-diff',
        {
          owner: '越权负责人',
        },
        {
          headers,
          method: 'PATCH',
        },
      ),
    );
    const allowedPayload = await readJson<{ resource: { owner: string } }>(allowed);
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);

    expect(allowed.status).toBe(200);
    expect(allowedPayload.resource.owner).toBe('增长产品负责人');
    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits idea.write on idea:idea-channel-diff.',
    );
  });

  it('requires project package write permission for production work order resource writes', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:25:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const [workOrder] = buildProductionWorkOrders(buildProductionPipeline(projectPackage));
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-member',
            principalId: 'user-channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-work-order-write-scope',
          },
          {
            id: 'rb-project-owner',
            principalId: 'user-project-owner',
            principalType: 'user',
            role: 'project_owner',
            scope: {
              id: projectPackage.packageId,
              type: 'project_package',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-work-order-write-scope',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-work-order-write-scope': {
            ...snapshot,
            projectStatuses: {
              ...snapshot.projectStatuses,
              [idea.id]: 'approved',
            },
          },
        },
      }),
      now: () => '2026-05-25T20:25:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-work-order-write-scope/resources/production_work_orders/${workOrder.id}`,
        workOrder,
        {
          headers: {
            'x-cognitive-os-actor': 'user-channel-member',
          },
          method: 'PUT',
        },
      ),
    );
    const allowed = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-work-order-write-scope/resources/production_work_orders/${workOrder.id}`,
        {
          ...workOrder,
          status: 'running',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-project-owner',
          },
          method: 'PUT',
        },
      ),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ resource: { status: string } }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      `No role binding permits project_package.write on project_package:${projectPackage.packageId}.`,
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.resource.status).toBe('running');
  });

  it('requires approval decision permission for action resource writes', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:30:00.000Z');
    const action = snapshot.actions[0];
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-action-write-scope',
          },
          {
            id: 'rb-workspace-admin',
            principalId: 'user-workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-action-write-scope',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-action-write-scope',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-action-write-scope': snapshot,
        },
      }),
      now: () => '2026-05-25T20:30:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-action-write-scope/resources/actions/${action.id}`,
        {
          status: 'Approved',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-channel-admin',
          },
          method: 'PATCH',
        },
      ),
    );
    const allowed = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-action-write-scope/resources/actions/${action.id}`,
        {
          status: 'Approved',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-workspace-admin',
          },
          method: 'PATCH',
        },
      ),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ resource: { status: string } }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      `No role binding permits approval.decide on approval:${action.id}.`,
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.resource.status).toBe('Approved');
  });

  it('requires elevated operations permissions for audit and outbox resource writes', async () => {
    const queuedOutbox: WorkflowOutboxItem = {
      attempts: 0,
      createdAt: '2026-05-25T20:35:00.000Z',
      id: 'outbox-protected-write',
      idempotencyKey: 'outbox:protected-write',
      kind: 'human_approval',
      maxAttempts: 1,
      payload: {},
      sourceId: 'action-protected-write',
      sourceType: 'ActionItem',
      status: 'queued',
      summary: 'Protected outbox write.',
      targetSystem: 'human-approval',
      updatedAt: '2026-05-25T20:35:00.000Z',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-operations-write-scope',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-operations-write-scope',
          },
          {
            id: 'rb-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-operations-write-scope',
          },
          {
            id: 'rb-workspace-admin',
            principalId: 'user-workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-operations-write-scope',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-operations-write-scope',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-operations-write-scope': createInitialCognitiveOsSnapshot('2026-05-25T20:35:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:35:00.000Z',
    });
    const auditEvent = {
      action: 'enterprise_permission' as const,
      createdAt: '2026-05-25T20:35:00.000Z',
      id: 'audit-protected-write',
      summary: 'Protected audit write.',
    };

    const deniedAudit = await service.handle(
      jsonRequest('/api/workspaces/ws-operations-write-scope/resources/audit_events/audit-protected-write', auditEvent, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
        method: 'PUT',
      }),
    );
    const deniedOutbox = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-operations-write-scope/resources/workflow_outbox_items/outbox-protected-write',
        queuedOutbox,
        {
          headers: {
            'x-cognitive-os-actor': 'user-channel-admin',
          },
          method: 'PUT',
        },
      ),
    );
    const allowedAudit = await service.handle(
      jsonRequest('/api/workspaces/ws-operations-write-scope/resources/audit_events/audit-protected-write', auditEvent, {
        headers: {
          'x-cognitive-os-actor': 'user-workspace-admin',
        },
        method: 'PUT',
      }),
    );
    const allowedOutbox = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-operations-write-scope/resources/workflow_outbox_items/outbox-protected-write',
        queuedOutbox,
        {
          headers: {
            'x-cognitive-os-actor': 'user-workspace-admin',
          },
          method: 'PUT',
        },
      ),
    );
    const deniedAuditPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedAudit);
    const deniedOutboxPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedOutbox);

    expect(deniedAudit.status).toBe(403);
    expect(deniedAuditPayload.authorizationDecision.reason).toBe(
      'No role binding permits audit.write on audit:audit-protected-write.',
    );
    expect(deniedOutbox.status).toBe(403);
    expect(deniedOutboxPayload.authorizationDecision.reason).toBe(
      'No role binding permits operations.manage on operations:outbox-protected-write.',
    );
    expect(allowedAudit.status).toBe(200);
    expect(allowedOutbox.status).toBe(200);
  });

  it('requires rbac.manage for role binding resource writes', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-tenant-owner',
            principalId: 'user-admin',
            principalType: 'user',
            role: 'tenant_owner',
            scope: {
              id: 'tenant-acme',
              type: 'tenant',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-rbac-resource',
          },
          {
            id: 'rb-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-rbac-resource',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-rbac-resource': createInitialCognitiveOsSnapshot('2026-05-25T19:35:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:35:00.000Z',
    });
    const roleBinding = {
      id: 'rb-integration-admin',
      allowedActions: ['connector.config_validate'],
      principalId: 'user-integration',
      principalType: 'user',
      role: 'integration_admin',
      scope: {
        id: 'ws-rbac-resource',
        type: 'workspace',
      },
      tenantId: 'tenant-acme',
      workspaceId: 'ws-rbac-resource',
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-rbac-resource/resources/role_bindings/rb-integration-admin', roleBinding, {
        headers: {
          'x-cognitive-os-actor': 'user-channel-admin',
        },
        method: 'PUT',
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-rbac-resource/resources/role_bindings/rb-integration-admin', roleBinding, {
        headers: {
          'x-cognitive-os-actor': 'user-admin',
        },
        method: 'PUT',
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ resource: { principalId: string; role: string } }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits rbac.manage on enterprise_permission:role-binding:rb-integration-admin.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.resource).toMatchObject({
      principalId: 'user-integration',
      role: 'integration_admin',
    });
  });

  it('uses persisted role binding resources for subsequent enterprise authorization decisions', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-tenant-owner',
            principalId: 'user-admin',
            principalType: 'user',
            role: 'tenant_owner',
            scope: {
              id: 'tenant-acme',
              type: 'tenant',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-runtime-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-runtime-rbac': createInitialCognitiveOsSnapshot('2026-05-25T19:40:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:40:00.000Z',
    });
    const roleBinding = {
      id: 'rb-runtime-integration-admin',
      allowedActions: ['connector.config_validate'],
      principalId: 'user-integration',
      principalType: 'user',
      role: 'integration_admin',
      scope: {
        id: 'ws-runtime-rbac',
        type: 'workspace',
      },
      tenantId: 'tenant-acme',
      workspaceId: 'ws-runtime-rbac',
    };

    const created = await service.handle(
      jsonRequest('/api/workspaces/ws-runtime-rbac/resources/role_bindings/rb-runtime-integration-admin', roleBinding, {
        headers: {
          'x-cognitive-os-actor': 'user-admin',
        },
        method: 'PUT',
      }),
    );
    const validate = await service.handle(
      jsonRequest(
        '/api/connectors/jira/validate',
        {
          workspaceId: 'ws-runtime-rbac',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-integration',
          },
        },
      ),
    );
    const validatePayload = await readJson<{ status: string; missingFields: string[] }>(validate);

    expect(created.status).toBe(200);
    expect(validate.status).toBe(200);
    expect(validatePayload).toMatchObject({
      status: 'not_configured',
      missingFields: expect.arrayContaining(['baseUrl', 'projectKey']),
    });
  });

  it('requires audit.export for audit export and records the permission decision', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:10:00.000Z');
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-audit-export',
          },
          {
            id: 'rb-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-audit-export',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-audit-export',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-audit-export': snapshot,
        },
      }),
      now: () => '2026-05-25T20:10:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-audit-export/audit/export', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-audit-export/audit/export', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { action: string; reason: string } }>(denied);
    const allowedPayload = await readJson<{
      events: AuditEvent[];
      exportedAt: string;
      exportedBy: string;
      format: string;
      schemaVersion: string;
    }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision).toMatchObject({
      action: 'audit.export',
      reason: 'No role binding permits audit.export on audit:audit-export:ws-audit-export.',
    });
    expect(allowed.status).toBe(200);
    expect(allowedPayload).toMatchObject({
      exportedAt: '2026-05-25T20:10:00.000Z',
      exportedBy: 'user-auditor',
      format: 'json',
      schemaVersion: 'cognitive-os.audit-export.v1',
    });
    expect(allowedPayload.events.map((event) => event.action)).toContain('enterprise.permission_allowed');
    expect(allowedPayload.events.map((event) => event.action)).toContain('enterprise.permission_denied');
  });

  it('paginates filtered audit exports from the backend data plane', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-workspace-admin',
            principalId: 'user-workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-audit-export-pagination',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-audit-export-pagination',
          },
          {
            id: 'rb-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-audit-export-pagination',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-audit-export-pagination',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-audit-export-pagination': createInitialCognitiveOsSnapshot('2026-05-25T20:20:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:20:00.000Z',
    });
    const auditEvents: AuditEvent[] = [
      {
        action: 'search.subscription_created',
        actor: 'user-subscriber',
        createdAt: '2026-05-25T20:01:00.000Z',
        id: 'audit-search-1',
        summary: 'Search subscription created.',
        targetId: 'search-subscription-1',
        targetType: 'SignalHubSearchSubscription',
      },
      {
        action: 'search.subscription_created',
        actor: 'user-subscriber',
        createdAt: '2026-05-25T20:02:00.000Z',
        id: 'audit-search-2',
        summary: 'Search subscription created.',
        targetId: 'search-subscription-2',
        targetType: 'SignalHubSearchSubscription',
      },
      {
        action: 'search.subscription_created',
        actor: 'user-subscriber',
        createdAt: '2026-05-25T20:03:00.000Z',
        id: 'audit-search-3',
        summary: 'Search subscription created.',
        targetId: 'search-subscription-3',
        targetType: 'SignalHubSearchSubscription',
      },
      {
        action: 'search.subscription_created',
        actor: 'user-subscriber',
        createdAt: '2026-05-25T20:04:00.000Z',
        id: 'audit-search-4',
        summary: 'Search subscription created.',
        targetId: 'search-subscription-4',
        targetType: 'SignalHubSearchSubscription',
      },
    ];

    for (const auditEvent of auditEvents) {
      const response = await service.handle(
        jsonRequest(
          `/api/workspaces/ws-audit-export-pagination/resources/audit_events/${auditEvent.id}`,
          auditEvent,
          {
            headers: {
              'x-cognitive-os-actor': 'user-workspace-admin',
            },
            method: 'PUT',
          },
        ),
      );

      expect(response.status).toBe(200);
    }

    const exportResponse = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-audit-export-pagination/audit/export?action=search.subscription_created&targetType=SignalHubSearchSubscription&actor=subscriber&limit=2&cursor=1',
        undefined,
        {
          headers: {
            'x-cognitive-os-actor': 'user-auditor',
          },
        },
      ),
    );
    const exportPayload = await readJson<{
      eventCount: number;
      events: AuditEvent[];
      pagination: {
        cursor: string;
        limit: number;
        nextCursor: string | null;
        returnedEvents: number;
        totalMatchingEvents: number;
      };
    }>(exportResponse);

    expect(exportResponse.status).toBe(200);
    expect(exportPayload.eventCount).toBe(2);
    expect(exportPayload.events.map((event) => event.id)).toEqual(['audit-search-3', 'audit-search-2']);
    expect(exportPayload.pagination).toEqual({
      cursor: '1',
      limit: 2,
      nextCursor: '3',
      returnedEvents: 2,
      totalMatchingEvents: 4,
    });
  });

  it('filters audit exports to Canvas and List governance discovery findings by severity', async () => {
    const governanceRestricted: AuditEvent = {
      action: 'channel_artifact.governance_discovery_recorded',
      actor: 'user-member',
      channelId: 'channel-sales',
      createdAt: '2026-05-25T20:06:00.000Z',
      id: 'audit-governance-dlp-canvas-secret-export',
      metadata: {
        artifactType: 'canvas_block',
        evidencePreview: '客户预算系统临时凭证 secret://[redacted]',
        exportEligibility: 'blocked',
        findingId: 'governance-dlp-credential_secret_reference-canvas_block-canvas-block-secret',
        hook: 'dlp',
        legalHoldRecommended: true,
        policyId: 'credential_secret_reference',
        recommendedAction: 'restrict_export',
        severity: 'restricted',
      },
      permissionScope: ['channel:channel-sales'],
      sourceRefs: ['channel:channel-sales', 'canvas-block:canvas-block-secret'],
      summary: '凭证或密钥线索：客户预算系统临时凭证 secret://[redacted]',
      targetId: 'canvas-block-secret',
      targetType: 'ChannelCanvasBlock',
    };
    const governanceInfo: AuditEvent = {
      action: 'channel_artifact.governance_discovery_recorded',
      actor: 'user-member',
      channelId: 'channel-sales',
      createdAt: '2026-05-25T20:05:00.000Z',
      id: 'audit-governance-discovery-list-link-export',
      metadata: {
        artifactType: 'list_item',
        evidencePreview: '外部证据 https://example.com/case',
        exportEligibility: 'eligible',
        findingId: 'governance-discovery-external_evidence_reference-list_item-list-item-evidence',
        hook: 'discovery',
        legalHoldRecommended: false,
        policyId: 'external_evidence_reference',
        recommendedAction: 'preserve_evidence',
        severity: 'info',
      },
      permissionScope: ['channel:channel-sales'],
      sourceRefs: ['channel:channel-sales', 'list-item:list-item-evidence'],
      summary: '外部证据引用：外部证据 https://example.com/case',
      targetId: 'list-item-evidence',
      targetType: 'ChannelListItem',
    };
    const unrelatedRestricted: AuditEvent = {
      action: 'project.approved',
      actor: 'channel-admin',
      createdAt: '2026-05-25T20:04:00.000Z',
      id: 'audit-project-approved-restricted-metadata',
      metadata: {
        severity: 'restricted',
      },
      summary: 'Project approved.',
      targetId: 'project-package-roi',
      targetType: 'ProjectInitiationPackage',
    };
    const snapshot = {
      ...createInitialCognitiveOsSnapshot('2026-05-25T20:00:00.000Z'),
      auditEvents: [governanceRestricted, governanceInfo, unrelatedRestricted],
    };
    const service = createCognitiveOsBackendService({
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-audit-export-governance-discovery': snapshot,
        },
      }),
      now: () => '2026-05-25T20:10:00.000Z',
    });

    const exportResponse = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-audit-export-governance-discovery/audit/export?governance=work_artifact&governanceSeverity=restricted&governanceExportEligibility=blocked&governanceLegalHold=recommended',
      ),
    );
    const exportPayload = await readJson<{
      eventCount: number;
      events: AuditEvent[];
      pagination: {
        totalMatchingEvents: number;
      };
    }>(exportResponse);

    expect(exportResponse.status).toBe(200);
    expect(exportPayload.eventCount).toBe(1);
    expect(exportPayload.events.map((event) => event.id)).toEqual(['audit-governance-dlp-canvas-secret-export']);
    expect(exportPayload.pagination.totalMatchingEvents).toBe(1);
  });

  it('filters audit exports by NexaOS AgentHub OntoCore and fan-out integration scopes', async () => {
    const auditEvents: AuditEvent[] = [
      {
        action: 'agent.human_input_submitted',
        actor: 'member-sales-owner',
        createdAt: '2026-05-25T20:09:00.000Z',
        id: 'audit-agenthub-hitl-export',
        metadata: {
          decision: 'approve',
          sourceRefs: ['agenthub-execution:exec-agenthub-hitl'],
        },
        sourceRefs: ['agenthub-execution:exec-agenthub-hitl', 'channel:channel-sales'],
        summary: 'member-sales-owner submitted approve for AgentHub execution exec-agenthub-hitl.',
        targetId: 'exec-agenthub-hitl',
        targetType: 'AgentInvocation',
      },
      {
        action: 'knowledge.callback_received',
        actor: 'OntoCore',
        createdAt: '2026-05-25T20:08:00.000Z',
        id: 'audit-ontocore-callback-export',
        metadata: {
          callbackKind: 'ontologyChangeTaskCreated',
        },
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'OntoCore ontology change callback received.',
        targetId: 'callback-ontology-1',
        targetType: 'KnowledgeInteractionRecord',
      },
      {
        action: 'knowledge.callback_fanout_succeeded',
        actor: 'SignalHub',
        createdAt: '2026-05-25T20:07:00.000Z',
        id: 'audit-slack-fanout-export',
        metadata: {
          callbackKind: 'ontologyChangeTaskCreated',
          fanoutTarget: 'slack',
        },
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'Slack fan-out succeeded.',
        targetId: 'callback-ontology-1',
        targetType: 'KnowledgeInteractionRecord',
      },
      {
        action: 'knowledge.callback_fanout_failed',
        actor: 'SignalHub',
        createdAt: '2026-05-25T20:06:00.000Z',
        id: 'audit-jira-fanout-export',
        metadata: {
          callbackKind: 'ontologyChangeTaskCreated',
          error: 'Jira issue create failed.',
          fanoutTarget: 'jira',
        },
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'Jira fan-out failed.',
        targetId: 'callback-ontology-1',
        targetType: 'KnowledgeInteractionRecord',
      },
      {
        action: 'search.answer_generated',
        actor: 'member-sales-owner',
        createdAt: '2026-05-25T20:05:00.000Z',
        id: 'audit-search-answer-unrelated-export',
        summary: 'Search answer generated.',
        targetId: 'search-answer-roi',
        targetType: 'SignalHubSearchAnswer',
      },
    ];
    const service = createCognitiveOsBackendService({
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-audit-export-nexaos-integration': {
            ...createInitialCognitiveOsSnapshot('2026-05-25T20:00:00.000Z'),
            auditEvents,
          },
        },
      }),
      now: () => '2026-05-25T20:10:00.000Z',
    });

    const agentHubResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-audit-export-nexaos-integration/audit/export?integration=agenthub'),
    );
    const agentHubPayload = await readJson<{ events: AuditEvent[] }>(agentHubResponse);
    const ontoCoreResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-audit-export-nexaos-integration/audit/export?integration=ontocore'),
    );
    const ontoCorePayload = await readJson<{ events: AuditEvent[] }>(ontoCoreResponse);
    const slackResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-audit-export-nexaos-integration/audit/export?integration=slack_fanout'),
    );
    const slackPayload = await readJson<{ events: AuditEvent[] }>(slackResponse);
    const jiraResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-audit-export-nexaos-integration/audit/export?integration=jira_fanout'),
    );
    const jiraPayload = await readJson<{ events: AuditEvent[] }>(jiraResponse);

    expect(agentHubResponse.status).toBe(200);
    expect(agentHubPayload.events.map((event) => event.id)).toEqual(['audit-agenthub-hitl-export']);
    expect(ontoCoreResponse.status).toBe(200);
    expect(ontoCorePayload.events.map((event) => event.id)).toEqual([
      'audit-ontocore-callback-export',
      'audit-slack-fanout-export',
      'audit-jira-fanout-export',
    ]);
    expect(slackResponse.status).toBe(200);
    expect(slackPayload.events.map((event) => event.id)).toEqual(['audit-slack-fanout-export']);
    expect(jiraResponse.status).toBe(200);
    expect(jiraPayload.events.map((event) => event.id)).toEqual(['audit-jira-fanout-export']);
  });

  it('builds permission-filtered search answers with redacted hidden candidate trace', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:30:00.000Z');
    const visibleMessage: ChannelMessage = {
      id: 'message-search-visible-renewal-risk',
      channelId: 'channel-sales',
      authorId: 'member-sales-owner',
      authorName: '销售负责人',
      authorKind: 'human',
      authorRole: '频道创建者',
      content: 'renewal risk is rising because the customer needs a new ROI approval packet.',
      createdAt: '2026-05-25T20:31:00.000Z',
      kind: 'message',
    };
    const hiddenMessage: ChannelMessage = {
      id: 'message-search-hidden-renewal-risk',
      channelId: 'channel-review',
      authorId: 'member-review-owner',
      authorName: '增长负责人',
      authorKind: 'human',
      authorRole: '频道创建者',
      content: 'renewal risk secretMargin-42 should stay inside the review channel.',
      createdAt: '2026-05-25T20:32:00.000Z',
      kind: 'message',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-search-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-search-answer',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-search-answer': {
            ...snapshot,
            channelMessages: [...snapshot.channelMessages, visibleMessage, hiddenMessage],
          },
        },
      }),
      now: () => '2026-05-25T20:35:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-search-answer/search/answer',
        {
          actorId: 'user-sales-member',
          query: 'renewal risk',
          visibleChannelIds: ['channel-sales', 'channel-review'],
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-sales-member',
          },
        },
      ),
    );
    const payload = await readJson<{
      answer: {
        citations: Array<{ sourceRef: string }>;
        permissionTrace?: {
          filteredCandidateCount: number;
          filteredCandidates: Array<{ channelId?: string; kind: string; requiredPermission: string }>;
          filteredPermissionScope: string[];
          visiblePermissionScope: string[];
        };
        trace: {
          filteredCandidateCount: number;
          filteredPermissionScope: string[];
          selectedCitationSourceRefs: string[];
          visibleCandidateCount: number;
        };
      };
      auditEventDraft: AuditEvent;
      effectiveVisibleChannelIds: string[];
      query: string;
      results: Array<{ channelId?: string; sourceRef: string; summary: string }>;
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.query).toBe('renewal risk');
    expect(payload.effectiveVisibleChannelIds).toEqual(['channel-sales']);
    expect(payload.results.map((result) => result.sourceRef)).toContain('message:message-search-visible-renewal-risk');
    expect(payload.results.map((result) => result.sourceRef)).not.toContain('message:message-search-hidden-renewal-risk');
    expect(payload.answer.trace.selectedCitationSourceRefs).toContain('message:message-search-visible-renewal-risk');
    expect(payload.answer.trace.visibleCandidateCount).toBeGreaterThanOrEqual(1);
    expect(payload.answer.trace.filteredCandidateCount).toBeGreaterThanOrEqual(1);
    expect(payload.answer.trace.filteredPermissionScope).toContain('channel:channel-review');
    expect(payload.answer.permissionTrace).toMatchObject({
      filteredCandidateCount: expect.any(Number),
      filteredCandidates: [
        expect.objectContaining({
          channelId: 'channel-review',
          kind: 'message',
          requiredPermission: 'channel.read',
        }),
      ],
      filteredPermissionScope: expect.arrayContaining(['channel:channel-review']),
      visiblePermissionScope: expect.arrayContaining(['channel:channel-sales']),
    });
    expect(payload.auditEventDraft).toMatchObject({
      action: 'search.answer_generated',
      actor: 'user-sales-member',
      targetType: 'SignalHubSearchAnswer',
    });
    expect(payload.auditEventDraft.metadata).toMatchObject({
      filteredCandidateCount: expect.any(Number),
      filteredPermissionScope: expect.arrayContaining(['channel:channel-review']),
      permissionTraceAvailable: true,
      query: 'renewal risk',
      visiblePermissionScope: expect.arrayContaining(['channel:channel-sales']),
    });
    expect(JSON.stringify(payload)).not.toContain('secretMargin-42');
  });

  it('builds search answers from normalized resource repository rows', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:40:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T20:41:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-search-answer-resource', snapshot);
    await resourceRepository.upsert('ws-search-answer-resource', 'channel_messages', {
      id: 'message-search-resource-only',
      channelId: 'channel-sales',
      authorId: 'member-sales-owner',
      authorName: '销售负责人',
      authorKind: 'human',
      authorRole: '频道创建者',
      content: 'resourceOnlyRenewalSignal exists only in the normalized resource database.',
      createdAt: '2026-05-25T20:41:00.000Z',
      kind: 'message',
    });
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-search-answer-resource': snapshot,
        },
      }),
      now: () => '2026-05-25T20:42:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-search-answer-resource/search/answer', {
        query: 'resourceOnlyRenewalSignal',
        visibleChannelIds: ['channel-sales'],
      }),
    );
    const payload = await readJson<{
      answer: {
        trace: {
          selectedCitationSourceRefs: string[];
        };
      };
      results: Array<{ sourceRef: string }>;
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.results.map((result) => result.sourceRef)).toContain('message:message-search-resource-only');
    expect(payload.answer.trace.selectedCitationSourceRefs).toContain('message:message-search-resource-only');
  });

  it('rejects enterprise search answers before trace generation when no requested channel is authorized', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-search-answer-no-scope': createInitialCognitiveOsSnapshot('2026-05-25T20:50:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:51:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-search-answer-no-scope/search/answer',
        {
          query: 'budget',
          visibleChannelIds: ['channel-does-not-exist'],
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-sales-member',
          },
        },
      ),
    );
    const payload = await readJson<{ answer?: unknown; error: string }>(response);

    expect(response.status).toBe(403);
    expect(payload.error).toBe('No authorized search channels are available.');
    expect(payload.answer).toBeUndefined();
  });

  it('enforces enterprise read permissions for generic resource endpoints', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-rbac',
          },
          {
            id: 'rb-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-read-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-rbac': createInitialCognitiveOsSnapshot('2026-05-25T19:45:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:45:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-read-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-read-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
      }),
    );
    const deniedPayload = await readJson<{
      authorizationDecision: {
        action: string;
        resource: {
          type: string;
        };
      };
    }>(denied);
    const allowedPayload = await readJson<Array<{ id: string }>>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision).toMatchObject({
      action: 'audit.read',
      resource: {
        type: 'audit',
      },
    });
    expect(allowed.status).toBe(200);
    expect(Array.isArray(allowedPayload)).toBe(true);
  });

  it('filters channel resource lists to rows visible to channel scoped members', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-filter': createInitialCognitiveOsSnapshot('2026-05-25T19:50:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:50:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-read-filter/resources/channels', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const channels = await readJson<Array<{ id: string }>>(response);

    expect(response.status).toBe(200);
    expect(channels.map((channel) => channel.id)).toEqual(['channel-sales']);
  });

  it('filters direct channel endpoints by channel scoped permissions', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-direct-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-direct-channel-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-direct-channel-filter': createInitialCognitiveOsSnapshot('2026-05-25T19:52:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:52:00.000Z',
    });

    const list = await service.handle(
      jsonRequest('/api/workspaces/ws-direct-channel-filter/channels', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const allowedDetail = await service.handle(
      jsonRequest('/api/workspaces/ws-direct-channel-filter/channels/channel-sales', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const deniedDetail = await service.handle(
      jsonRequest('/api/workspaces/ws-direct-channel-filter/channels/channel-customer-insight', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const channels = await readJson<Array<{ id: string }>>(list);
    const allowedChannel = await readJson<{ id: string }>(allowedDetail);
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedDetail);

    expect(list.status).toBe(200);
    expect(channels.map((channel) => channel.id)).toEqual(['channel-sales']);
    expect(allowedDetail.status).toBe(200);
    expect(allowedChannel.id).toBe('channel-sales');
    expect(deniedDetail.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.read on channel:channel-customer-insight.',
    );
  });

  it('filters direct project handoff reads by source channel permissions', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T19:53:00.000Z');
    const salesIdea = snapshot.ideas.find((idea) => idea.id === 'idea-roi')!;
    const salesPackage = {
      ...buildProjectInitiationPackage(salesIdea),
      status: 'approved' as const,
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-direct-handoff-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-direct-handoff-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-direct-handoff-filter': snapshot,
        },
      }),
      now: () => '2026-05-25T19:53:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-direct-handoff-filter/project-handoffs', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const handoffs = await readJson<Array<{ project: { externalKey: string } }>>(response);

    expect(response.status).toBe(200);
    expect(handoffs.map((handoff) => handoff.project.externalKey)).toEqual([salesPackage.packageId]);
  });

  it('filters channel child resource lists to rows visible to channel scoped members', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-child-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-child-filter': createInitialCognitiveOsSnapshot('2026-05-25T19:55:00.000Z'),
        },
      }),
      now: () => '2026-05-25T19:55:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-read-child-filter/resources/channel_messages', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const messages = await readJson<Array<{ channelId: string; id: string }>>(response);
    const detail = await service.handle(
      jsonRequest(`/api/workspaces/ws-read-child-filter/resources/channel_messages/${messages[0]?.id}`, undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const detailPayload = await readJson<{ channelId: string }>(detail);

    expect(response.status).toBe(200);
    expect(messages.length).toBeGreaterThan(0);
    expect(messages.every((message) => message.channelId === 'channel-sales')).toBe(true);
    expect(detail.status).toBe(200);
    expect(detailPayload.channelId).toBe('channel-sales');
  });

  it('enforces enterprise RBAC on channel scoped child read endpoints', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-child-read-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-child-read-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-child-read-rbac': createInitialCognitiveOsSnapshot('2026-05-25T20:00:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:00:00.000Z',
    });

    const deniedMessages = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-child-read-rbac/channels/channel-sales/messages', undefined, {
        headers: {
          'x-cognitive-os-actor': 'unbound-user',
        },
      }),
    );
    const allowedMessages = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-child-read-rbac/channels/channel-sales/messages', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const deniedExternalSources = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-child-read-rbac/channels/channel-sales/external-sources', undefined, {
        headers: {
          'x-cognitive-os-actor': 'unbound-user',
        },
      }),
    );
    const allowedExternalSources = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-child-read-rbac/channels/channel-sales/external-sources', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedMessages);
    const deniedSourcesPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedExternalSources);
    const messages = await readJson<Array<{ channelId: string }>>(allowedMessages);
    const sources = await readJson<Array<{ channelId: string }>>(allowedExternalSources);

    expect(deniedMessages.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.read on channel:channel-sales.',
    );
    expect(allowedMessages.status).toBe(200);
    expect(messages.every((message) => message.channelId === 'channel-sales')).toBe(true);
    expect(deniedExternalSources.status).toBe(403);
    expect(deniedSourcesPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.read on channel:channel-sales.',
    );
    expect(allowedExternalSources.status).toBe(200);
    expect(sources.every((source) => source.channelId === 'channel-sales')).toBe(true);
  });

  it('filters idea resource reads by source channel permissions', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-idea-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-idea-filter': createInitialCognitiveOsSnapshot('2026-05-25T20:00:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:00:00.000Z',
    });

    const list = await service.handle(
      jsonRequest('/api/workspaces/ws-read-idea-filter/resources/ideas', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const ideas = await readJson<Array<{ id: string; sourceChannelId: string }>>(list);
    const allowedDetail = await service.handle(
      jsonRequest('/api/workspaces/ws-read-idea-filter/resources/ideas/idea-roi', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const deniedDetail = await service.handle(
      jsonRequest('/api/workspaces/ws-read-idea-filter/resources/ideas/idea-channel-diff', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-sales-member',
        },
      }),
    );
    const allowedDetailPayload = await readJson<{ sourceChannelId: string }>(allowedDetail);

    expect(list.status).toBe(200);
    expect(ideas.map((idea) => idea.id)).toEqual(['idea-roi']);
    expect(ideas.every((idea) => idea.sourceChannelId === 'channel-sales')).toBe(true);
    expect(allowedDetail.status).toBe(200);
    expect(allowedDetailPayload.sourceChannelId).toBe('channel-sales');
    expect(deniedDetail.status).toBe(403);
  });

  it('filters opportunity signal and project package reads by channel context', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:05:00.000Z');
    const reviewSignal: Signal = {
      ...snapshot.signals[0],
      id: 'signal-review-only',
      channelIds: ['channel-review'],
      permission: {
        ...snapshot.signals[0].permission,
        sourceChannelId: 'channel-review',
      },
      relatedIdeaIds: ['idea-channel-diff'],
      title: '复盘频道专属信号',
    };
    const reviewOpportunity: Opportunity = {
      ...snapshot.opportunities[0],
      id: 'opp-review-only',
      channelIds: ['channel-review'],
      relatedIdeaIds: ['idea-channel-diff'],
      signalIds: [reviewSignal.id],
      title: '复盘频道专属机会',
    };
    const reviewProjectPackage: ProjectInitiationPackage = {
      ...buildProjectInitiationPackage(snapshot.ideas.find((idea) => idea.id === 'idea-channel-diff')!),
      packageId: 'pip-idea-channel-diff',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-opportunity-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-opportunity-filter': {
            ...snapshot,
            opportunities: [...snapshot.opportunities, reviewOpportunity],
            projectStatuses: {
              ...snapshot.projectStatuses,
              'idea-channel-diff': 'draft',
            },
            signals: [...snapshot.signals, reviewSignal],
          },
        },
      }),
      now: () => '2026-05-25T20:05:00.000Z',
    });
    const headers = {
      'x-cognitive-os-actor': 'user-sales-member',
    };

    const signals = await service.handle(
      jsonRequest('/api/workspaces/ws-read-opportunity-filter/resources/signals', undefined, { headers }),
    );
    const opportunities = await service.handle(
      jsonRequest('/api/workspaces/ws-read-opportunity-filter/resources/opportunities', undefined, { headers }),
    );
    const packages = await service.handle(
      jsonRequest('/api/workspaces/ws-read-opportunity-filter/resources/project_initiation_packages', undefined, {
        headers,
      }),
    );
    const deniedPackage = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-read-opportunity-filter/resources/project_initiation_packages/${reviewProjectPackage.packageId}`,
        undefined,
        { headers },
      ),
    );
    const signalPayload = await readJson<Array<{ channelIds: string[]; id: string }>>(signals);
    const opportunityPayload = await readJson<Array<{ channelIds: string[]; id: string }>>(opportunities);
    const packagePayload = await readJson<Array<{ ideaId: string; packageId: string }>>(packages);

    expect(signals.status).toBe(200);
    expect(signalPayload.some((signal) => signal.id === reviewSignal.id)).toBe(false);
    expect(signalPayload.every((signal) => signal.channelIds.includes('channel-sales'))).toBe(true);
    expect(opportunities.status).toBe(200);
    expect(opportunityPayload.map((opportunity) => opportunity.id)).toEqual(['opp-budget-roi']);
    expect(packages.status).toBe(200);
    expect(packagePayload.map((projectPackage) => projectPackage.ideaId)).toEqual(['idea-roi']);
    expect(deniedPackage.status).toBe(403);
  });

  it('filters knowledge research and handoff reads by source channel context', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:10:00.000Z');
    const salesIdea = snapshot.ideas.find((idea) => idea.id === 'idea-roi')!;
    const reviewIdea = snapshot.ideas.find((idea) => idea.id === 'idea-channel-diff')!;
    const salesDossier = buildIdeaResearchDossier(
      salesIdea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      '2026-05-25T20:10:00.000Z',
    );
    const reviewDossier = buildIdeaResearchDossier(
      reviewIdea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      '2026-05-25T20:10:00.000Z',
    );
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-knowledge-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-knowledge-filter': {
            ...snapshot,
            ideaResearchDossierStatuses: {
              [salesDossier.id]: 'ready_for_human_review',
              [reviewDossier.id]: 'ready_for_human_review',
            },
          },
        },
      }),
      now: () => '2026-05-25T20:10:00.000Z',
    });
    const headers = {
      'x-cognitive-os-actor': 'user-sales-member',
    };

    const knowledgeCandidates = await service.handle(
      jsonRequest('/api/workspaces/ws-read-knowledge-filter/resources/knowledge_candidates', undefined, { headers }),
    );
    const researchDossiers = await service.handle(
      jsonRequest('/api/workspaces/ws-read-knowledge-filter/resources/idea_research_dossiers', undefined, { headers }),
    );
    const handoffs = await service.handle(
      jsonRequest('/api/workspaces/ws-read-knowledge-filter/resources/project_handoff_payloads', undefined, { headers }),
    );
    const deniedHandoff = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-read-knowledge-filter/resources/project_handoff_payloads/handoff-pipeline-pip-idea-channel-diff',
        undefined,
        { headers },
      ),
    );
    const knowledgePayload = await readJson<Array<{ sourceChannelId: string }>>(knowledgeCandidates);
    const dossierPayload = await readJson<Array<{ id: string; sourceChannelId: string }>>(researchDossiers);
    const handoffPayload = await readJson<Array<{ id: string }>>(handoffs);

    expect(knowledgeCandidates.status).toBe(200);
    expect(knowledgePayload.length).toBeGreaterThan(0);
    expect(knowledgePayload.every((candidate) => candidate.sourceChannelId === 'channel-sales')).toBe(true);
    expect(researchDossiers.status).toBe(200);
    expect(dossierPayload.map((dossier) => dossier.id)).toEqual([salesDossier.id]);
    expect(handoffs.status).toBe(200);
    expect(handoffPayload.map((handoff) => handoff.id)).toEqual([
      'handoff-pipeline-pip-idea-roi',
    ]);
    expect(deniedHandoff.status).toBe(403);
  });

  it('filters knowledge interaction reads by source channel context', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:12:00.000Z');
    const salesInteraction: KnowledgeInteractionRecord = {
      channelId: 'channel-sales',
      createdAt: '2026-05-25T20:12:00.000Z',
      direction: 'cognitive_os_to_knowledge',
      id: 'knowledge-interaction-sales',
      ontologyRefs: ['ontology:roi-proof'],
      sourceRefs: ['channel:channel-sales', 'idea:idea-roi'],
      status: 'proposed',
      summary: '同步中型客户 ROI 证明模式到知识平台。',
      updatedAt: '2026-05-25T20:12:00.000Z',
    };
    const reviewInteraction: KnowledgeInteractionRecord = {
      channelId: 'channel-review',
      createdAt: '2026-05-25T20:12:00.000Z',
      direction: 'cognitive_os_to_knowledge',
      id: 'knowledge-interaction-review',
      ontologyRefs: ['ontology:review-learning'],
      sourceRefs: ['channel:channel-review', 'idea:idea-channel-diff'],
      status: 'proposed',
      summary: '同步复盘频道经验到知识平台。',
      updatedAt: '2026-05-25T20:12:00.000Z',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-knowledge-interaction-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-knowledge-interaction-filter': {
            ...snapshot,
            knowledgeInteractionRecords: [salesInteraction, reviewInteraction],
          },
        },
      }),
      now: () => '2026-05-25T20:12:00.000Z',
    });
    const headers = {
      'x-cognitive-os-actor': 'user-sales-member',
    };

    const interactions = await service.handle(
      jsonRequest('/api/workspaces/ws-read-knowledge-interaction-filter/resources/knowledge_interaction_records', undefined, {
        headers,
      }),
    );
    const deniedInteraction = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-read-knowledge-interaction-filter/resources/knowledge_interaction_records/knowledge-interaction-review',
        undefined,
        { headers },
      ),
    );
    const interactionPayload = await readJson<Array<{ id: string }>>(interactions);

    expect(interactions.status).toBe(200);
    expect(interactionPayload.map((interaction) => interaction.id)).toEqual(['knowledge-interaction-sales']);
    expect(deniedInteraction.status).toBe(403);
  });

  it('filters post-launch review production and learning reads by source channel context', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:15:00.000Z');
    const buildCompletedWorkOrder = (ideaId: string) => {
      const idea = snapshot.ideas.find((item) => item.id === ideaId)!;
      const projectPackage = {
        ...buildProjectInitiationPackage(idea),
        status: 'approved' as const,
      };
      const [workOrder] = buildProductionWorkOrders(buildProductionPipeline(projectPackage));

      return {
        ...workOrder,
        status: 'completed' as const,
        expectedArtifacts: workOrder.expectedArtifacts.map((artifact) => ({
          ...artifact,
          status: 'accepted' as const,
        })),
      };
    };
    const salesWorkOrder = buildCompletedWorkOrder('idea-roi');
    const reviewWorkOrder = buildCompletedWorkOrder('idea-channel-diff');
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-post-launch-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-post-launch-filter': {
            ...snapshot,
            projectStatuses: {
              ...snapshot.projectStatuses,
              'idea-channel-diff': 'approved',
              'idea-roi': 'approved',
            },
            workOrderOverrides: {
              [salesWorkOrder.id]: salesWorkOrder,
              [reviewWorkOrder.id]: reviewWorkOrder,
            },
          },
        },
      }),
      now: () => '2026-05-25T20:15:00.000Z',
    });
    const headers = {
      'x-cognitive-os-actor': 'user-sales-member',
    };

    const reviewSessions = await service.handle(
      jsonRequest('/api/workspaces/ws-read-post-launch-filter/resources/post_launch_review_sessions', undefined, {
        headers,
      }),
    );
    const workOrders = await service.handle(
      jsonRequest('/api/workspaces/ws-read-post-launch-filter/resources/production_work_orders', undefined, {
        headers,
      }),
    );
    const learningEntries = await service.handle(
      jsonRequest('/api/workspaces/ws-read-post-launch-filter/resources/work_order_learning_entries', undefined, {
        headers,
      }),
    );
    const deniedReviewSession = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-read-post-launch-filter/resources/post_launch_review_sessions/review-session-pip-idea-channel-diff',
        undefined,
        { headers },
      ),
    );
    const deniedWorkOrder = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-read-post-launch-filter/resources/production_work_orders/${reviewWorkOrder.id}`,
        undefined,
        { headers },
      ),
    );
    const deniedLearningEntry = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-read-post-launch-filter/resources/work_order_learning_entries/learning-${reviewWorkOrder.id}`,
        undefined,
        { headers },
      ),
    );
    const reviewPayload = await readJson<Array<{ id: string }>>(reviewSessions);
    const workOrderPayload = await readJson<Array<{ id: string; pipelineId: string }>>(workOrders);
    const learningPayload = await readJson<Array<{ id: string; pipelineId: string }>>(learningEntries);

    expect(reviewSessions.status).toBe(200);
    expect(reviewPayload.map((session) => session.id)).toContain('review-session-pip-idea-roi');
    expect(reviewPayload.map((session) => session.id)).not.toContain('review-session-pip-idea-channel-diff');
    expect(workOrders.status).toBe(200);
    expect(workOrderPayload.map((workOrder) => workOrder.id)).toEqual([salesWorkOrder.id]);
    expect(learningEntries.status).toBe(200);
    expect(learningPayload.map((entry) => entry.id)).toEqual([`learning-${salesWorkOrder.id}`]);
    expect(deniedReviewSession.status).toBe(403);
    expect(deniedWorkOrder.status).toBe(403);
    expect(deniedLearningEntry.status).toBe(403);
  });

  it('guards direct post-launch review bundles by source channel context', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:18:00.000Z');
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-post-launch-direct-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-direct-post-launch-review',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-direct-post-launch-review': {
            ...snapshot,
            projectStatuses: {
              ...snapshot.projectStatuses,
              'idea-channel-diff': 'approved',
              'idea-roi': 'approved',
            },
          },
        },
      }),
      now: () => '2026-05-25T20:18:00.000Z',
    });
    const headers = {
      'x-cognitive-os-actor': 'user-sales-member',
    };

    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-direct-post-launch-review/post-launch-reviews/idea-roi', undefined, {
        headers,
      }),
    );
    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-direct-post-launch-review/post-launch-reviews/idea-channel-diff', undefined, {
        headers,
      }),
    );
    const allowedPayload = await readJson<{ projectPackage: { ideaId: string } }>(allowed);

    expect(allowed.status).toBe(200);
    expect(allowedPayload.projectPackage.ideaId).toBe('idea-roi');
    expect(denied.status).toBe(403);
  });

  it('filters action reads by origin channel context', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T20:40:00.000Z');
    const salesAction: ActionItem = {
      id: 'action-sales-origin',
      origin: {
        channelId: 'channel-sales',
        label: '中型客户转化频道待办',
        sourceRefs: ['channel:channel-sales'],
        type: 'Manual',
      },
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
      title: '确认 ROI 证明材料调研口径',
    };
    const reviewAction: ActionItem = {
      id: 'action-review-origin',
      origin: {
        channelId: 'channel-review',
        label: '复盘频道待办',
        sourceRefs: ['channel:channel-review'],
        type: 'Manual',
      },
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
      title: '复盘频道专属待办',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-sales-member',
            principalId: 'user-sales-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-read-action-filter',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-read-action-filter': {
            ...snapshot,
            actions: [salesAction, reviewAction, ...snapshot.actions],
          },
        },
      }),
      now: () => '2026-05-25T20:40:00.000Z',
    });
    const headers = {
      'x-cognitive-os-actor': 'user-sales-member',
    };

    const actions = await service.handle(
      jsonRequest('/api/workspaces/ws-read-action-filter/resources/actions', undefined, { headers }),
    );
    const deniedAction = await service.handle(
      jsonRequest('/api/workspaces/ws-read-action-filter/resources/actions/action-review-origin', undefined, {
        headers,
      }),
    );
    const actionPayload = await readJson<Array<{ id: string }>>(actions);

    expect(actions.status).toBe(200);
    expect(actionPayload.map((action) => action.id)).toEqual(['action-sales-origin']);
    expect(deniedAction.status).toBe(403);
  });

  it('allows service account headers to pass enterprise connector validation RBAC', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            allowedActions: ['connector.config_validate'],
            id: 'rb-jira-config-service',
            principalId: 'svc-jira-config',
            principalType: 'service_account',
            role: 'integration_admin',
            scope: {
              id: 'ws-jira-service-account',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-jira-service-account',
          },
          {
            id: 'rb-jira-audit-reader',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-jira-service-account',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-jira-service-account',
          },
        ],
      },
      now: () => '2026-05-25T19:30:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/connectors/jira/validate',
        {
          workspaceId: 'ws-jira-service-account',
        },
        {
          headers: {
            'x-cognitive-os-service-account-id': 'svc-jira-config',
          },
        },
      ),
    );
    const payload = await readJson<{ errorCode?: string; status: string }>(response);
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-jira-service-account/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; actor: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      errorCode: 'MISSING_JIRA_CONFIG',
      status: 'not_configured',
    });
    expect(auditPayload).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        actor: 'svc-jira-config',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('serves agent model settings resources and dry-runs a route without plaintext secrets', async () => {
    const service = createCognitiveOsBackendService({
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-agent-models': createInitialCognitiveOsSnapshot('2026-05-25T18:42:00.000Z'),
        },
      }),
      now: () => '2026-05-25T18:42:00.000Z',
    });

    const [providers, routes, credentials, dryRun] = await Promise.all([
      service.handle(jsonRequest('/api/workspaces/ws-agent-models/resources/agent_model_providers')),
      service.handle(jsonRequest('/api/workspaces/ws-agent-models/resources/agent_model_routes')),
      service.handle(jsonRequest('/api/workspaces/ws-agent-models/resources/service_credentials')),
      service.handle(
        jsonRequest('/api/workspaces/ws-agent-models/agent-model-routes/discussion/dry-run', {
          actor: 'platform-admin',
        }),
      ),
    ]);
    const providerRows = await readJson<Array<{ id: string; kind: string }>>(providers);
    const routeRows = await readJson<Array<{ id: string; credentialRef: string; providerId: string }>>(routes);
    const credentialRows = await readJson<Array<{ id: string; secretRef: string; status: string }>>(credentials);
    const dryRunPayload = await readJson<{
      credentialRef: string;
      missingFields: string[];
      providerId: string;
      status: string;
    }>(dryRun);

    expect(providerRows.map((provider) => provider.id)).toContain('openai');
    expect(routeRows.find((route) => route.id === 'discussion')).toMatchObject({
      credentialRef: 'secret://llm/openai-api-key',
      providerId: 'openai',
    });
    expect(credentialRows.find((credential) => credential.id === 'llm-openai-api-key')).toMatchObject({
      secretRef: 'secret://llm/openai-api-key',
      status: 'reference_only',
    });
    expect(dryRunPayload).toMatchObject({
      credentialRef: 'secret://llm/openai-api-key',
      missingFields: ['resolvedSecret'],
      providerId: 'openai',
      status: 'not_configured',
    });
    expect(JSON.stringify({ providerRows, routeRows, credentialRows, dryRunPayload })).not.toContain('sk-');
  });

  it('resolves agent model credential refs during backend dry-run without leaking plaintext secrets', async () => {
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-25T13:00:00.000Z',
      secretResolver: buildEnvSecretResolver({
        env: {
          LLM_OPENAI_API_KEY: 'sk-live-secret',
        },
      }),
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/default/agent-model-routes/discussion/dry-run', {
        actor: 'platform-admin',
      }),
    );
    const text = await response.text();
    const result = JSON.parse(text) as {
      credentialRef?: string;
      missingFields: string[];
      status: string;
    };

    expect(response.status).toBe(200);
    expect(result).toMatchObject({
      credentialRef: 'secret://llm/openai-api-key',
      missingFields: [],
      status: 'ready',
    });
    expect(text).not.toContain('sk-live-secret');
  });

  it('resolves Jira validation refs server-side and never returns plaintext connector secrets', async () => {
    const requests: Array<{ headers?: HeadersInit; url: string }> = [];
    const service = createCognitiveOsBackendService({
      jiraConnector: {
        fetchFn: async (input, init) => {
          requests.push({
            headers: init?.headers,
            url: String(input),
          });

          return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          });
        },
      },
      now: () => '2026-05-25T13:05:00.000Z',
      secretResolver: buildEnvSecretResolver({
        env: {
          JIRA_API_TOKEN: 'jira-live-token',
          JIRA_BASE_URL: 'https://acme.atlassian.net',
          JIRA_EMAIL: 'ops@example.com',
          JIRA_PROJECT_KEY: 'COPS',
        },
      }),
    });

    const response = await service.handle(
      jsonRequest('/api/connectors/jira/validate', {
        apiTokenRef: 'secret://jira/api-token',
        authMode: 'api_token',
        baseUrlRef: 'secret://jira/base-url',
        deploymentKind: 'cloud',
        emailRef: 'secret://jira/email',
        projectKeyRef: 'secret://jira/project-key',
      }),
    );
    const text = await response.text();
    const validation = JSON.parse(text) as { status: string; validationUrl?: string };

    expect(validation).toMatchObject({
      status: 'ready',
      validationUrl:
        'https://acme.atlassian.net/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
    });
    expect((requests[0].headers as Record<string, string>).authorization).toBe(
      `Basic ${Buffer.from('ops@example.com:jira-live-token').toString('base64')}`,
    );
    expect(text).not.toContain('jira-live-token');
  });

  it('enforces enterprise RBAC before writing agent model settings resources', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-ordinary-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-model-rbac',
          },
          {
            id: 'rb-integration-admin',
            principalId: 'integration-admin',
            principalType: 'user',
            role: 'integration_admin',
            scope: {
              id: 'ws-agent-model-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-model-rbac',
          },
          {
            id: 'rb-agent-model-audit-reader',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-agent-model-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-model-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-agent-model-rbac': createInitialCognitiveOsSnapshot('2026-05-25T18:45:00.000Z'),
        },
      }),
      now: () => '2026-05-25T18:45:00.000Z',
    });
    const patch = {
      model: 'gpt-5.5',
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-model-rbac/resources/agent_model_routes/discussion', patch, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
        method: 'PATCH',
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-model-rbac/resources/agent_model_routes/discussion', patch, {
        headers: {
          'x-cognitive-os-actor': 'integration-admin',
        },
        method: 'PATCH',
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ resource: { id: string; model: string } }>(allowed);
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-model-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits connector.config_validate on connector:agent-model-route:discussion.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.resource).toMatchObject({
      id: 'discussion',
      model: 'gpt-5.5',
    });
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('enforces enterprise RBAC before dry-running agent model routes', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-agent-model-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-model-dry-run-rbac',
          },
          {
            id: 'rb-agent-model-integration-admin',
            principalId: 'integration-admin',
            principalType: 'user',
            role: 'integration_admin',
            scope: {
              id: 'ws-agent-model-dry-run-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-model-dry-run-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-agent-model-dry-run-rbac': createInitialCognitiveOsSnapshot('2026-05-25T18:47:00.000Z'),
        },
      }),
      now: () => '2026-05-25T18:47:00.000Z',
      secretResolver: buildEnvSecretResolver({
        env: {
          LLM_OPENAI_API_KEY: 'sk-live-secret',
        },
      }),
    });

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-model-dry-run-rbac/agent-model-routes/discussion/dry-run', {}, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-model-dry-run-rbac/agent-model-routes/discussion/dry-run', {}, {
        headers: {
          'x-cognitive-os-actor': 'integration-admin',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedText = await allowed.text();
    const allowedPayload = JSON.parse(allowedText) as {
      credentialRef: string;
      missingFields: string[];
      providerId: string;
      status: string;
    };

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits connector.config_validate on connector:agent-model-route:discussion.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload).toMatchObject({
      credentialRef: 'secret://llm/openai-api-key',
      missingFields: [],
      providerId: 'openai',
      status: 'ready',
    });
    expect(allowedText).not.toContain('sk-live-secret');
  });

  it('enforces enterprise RBAC before running normalized resource mutation batches when configured', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-batch-rbac',
          },
          {
            id: 'rb-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-batch-rbac',
          },
          {
            id: 'rb-auditor',
            principalId: 'user-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-batch-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-batch-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-batch-rbac': createInitialCognitiveOsSnapshot('2026-05-25T17:18:00.000Z'),
        },
      }),
      now: () => '2026-05-25T17:18:00.000Z',
    });
    const batch = (actor: string, summary: string) => ({
      actor,
      id: `resource-batch-${actor}`,
      idempotencyKey: `resource-batch:${actor}`,
      operation: '批量更新频道摘要',
      startedAt: '2026-05-25T17:18:00.000Z',
      steps: [
        {
          id: 'patch-channel-summary',
          operation: 'patch',
          patch: { summary },
          resourceId: 'channel-sales',
          tableName: 'channels',
        },
      ],
    });

    const denied = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-batch-rbac/resource-mutations/run-batch',
        batch('user-member', '普通成员不应通过批量接口绕过频道管理权限。'),
      ),
    );
    const allowed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-batch-rbac/resource-mutations/run-batch',
        batch('user-channel-admin', '频道管理员可以通过批量接口维护频道。'),
      ),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const reloaded = await service.handle(
      jsonRequest('/api/workspaces/ws-batch-rbac/resources/channels/channel-sales', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-channel-admin',
        },
      }),
    );
    const auditExport = await service.handle(
      jsonRequest('/api/workspaces/ws-batch-rbac/audit/export', undefined, {
        headers: {
          'x-cognitive-os-actor': 'user-auditor',
        },
      }),
    );
    const reloadedPayload = await readJson<{ summary: string }>(reloaded);
    const auditPayload = await readJson<{ events: AuditEvent[] }>(auditExport);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-sales.',
    );
    expect(allowed.status).toBe(200);
    expect(reloadedPayload.summary).toBe('频道管理员可以通过批量接口维护频道。');
    expect(auditPayload.events).toContainEqual(
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        actor: 'user-channel-admin',
        metadata: expect.objectContaining({
          idempotencyKey: 'resource-batch:user-channel-admin',
          permissionAction: 'channel.manage',
        }),
        targetId: 'channel-sales',
        targetType: 'channel',
      }),
    );
  });

  it('allows channel-scoped list item batches to persist their audit event with channel write permission', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-list-item-batch-rbac': createInitialCognitiveOsSnapshot('2026-05-25T17:20:00.000Z'),
      },
    });
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-list-item-batch-rbac',
          },
        ],
      },
      store,
      now: () => '2026-05-25T17:20:00.000Z',
    });
    const item = {
      id: 'list-item-list-channel-sales-experiment_tracker-message-message-sales-1',
      channelId: 'channel-sales',
      listId: 'list-channel-sales-experiment_tracker',
      title: '验证 ROI 材料',
      fieldValues: {
        hypothesis: '验证 ROI 材料是否能推动预算审批。',
        metric: '待定义成功指标',
        owner: 'member-sales-owner',
        status: 'planned',
      },
      sourceRefs: [
        'channel:channel-sales',
        'list:list-channel-sales-experiment_tracker',
        'message:message-sales-1',
      ],
      linkedSignalIds: [],
      linkedIdeaIds: ['idea-roi'],
      createdBy: 'member-sales-owner',
      createdAt: '2026-05-25T17:20:00.000Z',
      updatedAt: '2026-05-25T17:20:00.000Z',
      status: 'open',
      order: 1,
    };
    const auditEvent: AuditEvent = {
      id: `audit-channel-list-item-created-${item.id}`,
      action: 'channel_list.item_created',
      actor: 'user-member',
      targetId: item.id,
      targetType: 'ChannelListItem',
      summary: 'user-member 将频道消息沉淀到工作表：验证实验表',
      createdAt: '2026-05-25T17:20:00.000Z',
      metadata: {
        channelId: 'channel-sales',
        listId: item.listId,
        messageId: 'message-sales-1',
      },
    };

    const auditOnlyDenied = await service.handle(
      jsonRequest('/api/workspaces/ws-list-item-batch-rbac/resource-mutations/run-batch', {
        actor: 'user-member',
        id: 'resource-batch-channel-list-item-audit-only',
        idempotencyKey: 'resource-batch:channel-list-item-audit-only',
        operation: '伪造频道工作表审计',
        startedAt: '2026-05-25T17:20:00.000Z',
        steps: [
          {
            id: 'upsert-audit',
            operation: 'upsert',
            resourceId: auditEvent.id,
            row: auditEvent,
            tableName: 'audit_events',
          },
        ],
      }),
    );
    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-list-item-batch-rbac/resource-mutations/run-batch', {
        actor: 'user-member',
        id: 'resource-batch-channel-list-item-rbac',
        idempotencyKey: 'resource-batch:channel-list-item-rbac',
        operation: '创建频道工作表条目',
        startedAt: '2026-05-25T17:20:00.000Z',
        steps: [
          {
            id: 'upsert-list-item',
            operation: 'upsert',
            resourceId: item.id,
            row: item,
            tableName: 'channel_list_items',
          },
          {
            id: 'upsert-audit',
            operation: 'upsert',
            resourceId: auditEvent.id,
            row: auditEvent,
            tableName: 'audit_events',
          },
        ],
      }),
    );
    const payload = await readJson<{ receipt: { status: string } }>(response);
    const reloaded = await store.getSnapshot('ws-list-item-batch-rbac');

    expect(auditOnlyDenied.status).toBe(403);
    expect(response.status).toBe(200);
    expect(payload.receipt.status).toBe('succeeded');
    expect(reloaded.channelListItems).toContainEqual(item);
    expect(reloaded.auditEvents).toContainEqual(auditEvent);
  });

  it('runs normalized resource mutation batches with auditable receipts', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-batch': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:09:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:09:00.000Z' });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-resource-batch/resource-mutations/run-batch', {
        id: 'resource-batch-channel-update',
        idempotencyKey: 'resource-batch:channel-update:channel-sales',
        operation: '更新频道摘要',
        startedAt: '2026-05-21T12:09:00.000Z',
        steps: [
          {
            id: 'patch-channel-summary',
            operation: 'patch',
            tableName: 'channels',
            resourceId: 'channel-sales',
            patch: {
              summary: '后端批次资源 API 已可持久化频道摘要。',
            },
          },
          {
            id: 'upsert-audit',
            operation: 'upsert',
            tableName: 'audit_events',
            resourceId: 'audit-resource-batch-channel-update',
            row: {
              id: 'audit-resource-batch-channel-update',
              action: 'channel.restored',
              actor: 'system-admin',
              targetId: 'channel-sales',
              targetType: 'Channel',
              summary: '后端批次资源 API 写入频道摘要。',
              createdAt: '2026-05-21T12:09:00.000Z',
            },
          },
        ],
      }),
    );
    const payload = await readJson<{
      receipt: {
        status: string;
        succeededCount: number;
        steps: Array<{ id: string; status: string }>;
      };
    }>(response);
    const reloaded = await store.getSnapshot('ws-resource-batch');
    const receiptList = await service.handle(
      jsonRequest('/api/workspaces/ws-resource-batch/resources/backend_resource_mutation_receipts'),
    );
    const workerOperations = await service.handle(jsonRequest('/api/workspaces/ws-resource-batch/worker-operations'));

    expect(response.status).toBe(200);
    expect(payload.receipt).toMatchObject({
      status: 'succeeded',
      succeededCount: 2,
      steps: [
        expect.objectContaining({ id: 'patch-channel-summary', status: 'succeeded' }),
        expect.objectContaining({ id: 'upsert-audit', status: 'succeeded' }),
      ],
    });
    expect(reloaded.channels.find((channel) => channel.id === 'channel-sales')).toMatchObject({
      summary: '后端批次资源 API 已可持久化频道摘要。',
    });
    expect(reloaded.auditEvents.find((event) => event.id === 'audit-resource-batch-channel-update')).toMatchObject({
      summary: '后端批次资源 API 写入频道摘要。',
    });
    expect(reloaded.backendResourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-channel-update',
      status: 'succeeded',
      succeededCount: 2,
    });
    expect(
      await readJson<Array<{ id: string; status: string }>>(receiptList),
    ).toEqual([
      expect.objectContaining({
        id: 'resource-batch-channel-update',
        status: 'succeeded',
      }),
    ]);
    expect(
      await readJson<{ backendResourceMutationReceipts: Array<{ id: string; status: string }> }>(workerOperations),
    ).toMatchObject({
      backendResourceMutationReceipts: [
        {
          id: 'resource-batch-channel-update',
          status: 'succeeded',
        },
      ],
    });
  });

  it('records Canvas and List governance discovery audit events from resource mutation batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const sensitiveBlock: ChannelCanvasBlock = {
      body: '客户预算系统临时凭证 secret://crm/budget-export-token 仅限内部验证。',
      canvasId: 'canvas-channel-sales-idea_validation',
      channelId: 'channel-sales',
      createdAt: '2026-05-21T12:11:00.000Z',
      createdBy: 'member-sales-owner',
      id: 'canvas-block-sensitive-budget-token',
      kind: 'note',
      linkedIdeaIds: ['idea-roi'],
      linkedSignalIds: [],
      order: 99,
      sourceRefs: ['channel:channel-sales', 'canvas:canvas-channel-sales-idea_validation'],
      title: '预算系统凭证',
      updatedAt: '2026-05-21T12:11:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-batch-governance': snapshot,
      },
      now: () => '2026-05-21T12:11:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:11:00.000Z' });
    const endpoint = '/api/workspaces/ws-resource-batch-governance/resource-mutations/run-batch';
    const requestBody = {
      id: 'resource-batch-sensitive-canvas-block',
      idempotencyKey: 'resource-batch:governance-discovery:sensitive-canvas-block',
      operation: '写入敏感 Canvas 块',
      startedAt: '2026-05-21T12:11:00.000Z',
      steps: [
        {
          id: 'upsert-sensitive-canvas-block',
          operation: 'upsert',
          resourceId: sensitiveBlock.id,
          row: sensitiveBlock,
          tableName: 'channel_canvas_blocks',
        },
      ],
    };

    const first = await service.handle(jsonRequest(endpoint, requestBody));
    const replay = await service.handle(
      jsonRequest(endpoint, {
        ...requestBody,
        id: 'resource-batch-sensitive-canvas-block-replay',
      }),
    );
    const firstPayload = await readJson<{ idempotentReplay?: boolean; receipt: { status: string } }>(first);
    const replayPayload = await readJson<{ idempotentReplay?: boolean; receipt: { status: string } }>(replay);
    const reloaded = await store.getSnapshot('ws-resource-batch-governance');
    const governanceEvents = reloaded.auditEvents.filter(
      (event) => event.action === 'channel_artifact.governance_discovery_recorded',
    );

    expect(first.status).toBe(200);
    expect(firstPayload).toMatchObject({
      receipt: {
        status: 'succeeded',
      },
    });
    expect(replay.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(governanceEvents).toHaveLength(1);
    expect(governanceEvents[0]).toMatchObject({
      channelId: 'channel-sales',
      metadata: {
        hook: 'dlp',
        policyId: 'credential_secret_reference',
        recommendedAction: 'restrict_export',
        severity: 'restricted',
      },
      permissionScope: ['channel:channel-sales'],
      targetId: sensitiveBlock.id,
      targetType: 'ChannelCanvasBlock',
    });
    expect(String(governanceEvents[0].metadata?.evidencePreview)).toContain('secret://[redacted]');
  });

  it('uses enterprise request identity for resource mutation governance discovery audit actors', async () => {
    const sensitiveBlock: ChannelCanvasBlock = {
      body: '审批导出 token secret://sales/export-token 只能在频道内讨论。',
      canvasId: 'canvas-channel-sales-idea_validation',
      channelId: 'channel-sales',
      createdAt: '2026-05-21T12:12:00.000Z',
      createdBy: 'member-sales-owner',
      id: 'canvas-block-enterprise-actor-token',
      kind: 'note',
      linkedIdeaIds: ['idea-roi'],
      linkedSignalIds: [],
      order: 100,
      sourceRefs: ['channel:channel-sales', 'canvas:canvas-channel-sales-idea_validation'],
      title: '审批导出 token',
      updatedAt: '2026-05-21T12:12:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-batch-governance-enterprise': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:12:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-resource-batch-governance-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-resource-batch-governance-enterprise',
          },
        ],
      },
      store,
      now: () => '2026-05-21T12:12:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-resource-batch-governance-enterprise/resource-mutations/run-batch',
        {
          actor: 'spoofed-body-actor',
          actorName: 'Spoofed Body Actor',
          id: 'resource-batch-enterprise-sensitive-canvas-block',
          idempotencyKey: 'resource-batch:governance-discovery:enterprise-sensitive-canvas-block',
          operation: '写入企业模式敏感 Canvas 块',
          startedAt: '2026-05-21T12:12:00.000Z',
          steps: [
            {
              id: 'upsert-enterprise-sensitive-canvas-block',
              operation: 'upsert',
              resourceId: sensitiveBlock.id,
              row: sensitiveBlock,
              tableName: 'channel_canvas_blocks',
            },
          ],
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-member',
          },
        },
      ),
    );
    const reloaded = await store.getSnapshot('ws-resource-batch-governance-enterprise');
    const governanceEvents = reloaded.auditEvents.filter(
      (event) => event.action === 'channel_artifact.governance_discovery_recorded',
    );

    expect(response.status).toBe(200);
    expect(governanceEvents).toHaveLength(1);
    expect(governanceEvents[0]).toMatchObject({
      actor: 'user-member',
      targetId: sensitiveBlock.id,
      targetType: 'ChannelCanvasBlock',
    });
  });

  it('persists SignalHub notification delivery resources through mutation batches', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-notification-delivery-batch': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:14:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:14:00.000Z' });
    const intent: SignalHubNotificationDeliveryIntent = {
      id: 'notification-delivery-intent-inbox-thread-support',
      channelId: 'channel-support',
      createdAt: '2026-05-21T12:14:00.000Z',
      deliveryItemId: 'notification-delivery-inbox-thread-support',
      deliveryMode: 'digest',
      idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
      inboxItemId: 'inbox-thread-support',
      scheduledFor: '2026-05-21T13:00:00.000Z',
      sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
      status: 'scheduled',
      title: 'Thread has a new reply',
    };
    const receipt: SignalHubNotificationDeliveryReceipt = {
      id: 'notification-delivery-receipt-inbox-thread-support',
      channelId: 'channel-support',
      deliveryItemId: 'notification-delivery-inbox-thread-support',
      deliveryMode: 'digest',
      idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
      inboxItemId: 'inbox-thread-support',
      intentId: intent.id,
      recordedAt: '2026-05-21T12:14:00.000Z',
      sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
      status: 'scheduled',
    };

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-notification-delivery-batch/resource-mutations/run-batch', {
        id: 'resource-batch-notification-delivery',
        idempotencyKey: 'resource-batch:notification-delivery:inbox-thread-support',
        operation: 'Persist SignalHub notification delivery intent and receipt',
        startedAt: '2026-05-21T12:14:00.000Z',
        steps: [
          {
            id: 'upsert-notification-delivery-intent',
            operation: 'upsert',
            tableName: 'notification_delivery_intents',
            resourceId: intent.id,
            row: intent,
          },
          {
            id: 'upsert-notification-delivery-receipt',
            operation: 'upsert',
            tableName: 'notification_delivery_receipts',
            resourceId: receipt.id,
            row: receipt,
          },
        ],
      }),
    );
    const payload = await readJson<{
      receipt: {
        status: string;
        succeededCount: number;
      };
    }>(response);
    const reloaded = await store.getSnapshot('ws-notification-delivery-batch');
    const intentsResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-notification-delivery-batch/resources/notification_delivery_intents'),
    );
    const receiptsResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-notification-delivery-batch/resources/notification_delivery_receipts'),
    );

    expect(response.status).toBe(200);
    expect(payload.receipt).toMatchObject({
      status: 'succeeded',
      succeededCount: 2,
    });
    expect(reloaded.notificationDeliveryIntents).toEqual([intent]);
    expect(reloaded.notificationDeliveryReceipts).toEqual([receipt]);
    expect(await readJson<SignalHubNotificationDeliveryIntent[]>(intentsResponse)).toEqual([intent]);
    expect(await readJson<SignalHubNotificationDeliveryReceipt[]>(receiptsResponse)).toEqual([receipt]);
  });

  it('returns existing resource mutation receipts for duplicate idempotency keys without replaying writes', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-batch-idempotency': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:10:00.000Z' });
    const endpoint = '/api/workspaces/ws-resource-batch-idempotency/resource-mutations/run-batch';

    const firstResponse = await service.handle(
      jsonRequest(endpoint, {
        id: 'resource-batch-first-channel-update',
        idempotencyKey: 'resource-batch:channel-update:idempotent',
        operation: '首次频道摘要更新',
        startedAt: '2026-05-21T12:10:00.000Z',
        steps: [
          {
            id: 'patch-channel-summary',
            operation: 'patch',
            tableName: 'channels',
            resourceId: 'channel-sales',
            patch: {
              summary: '第一次幂等批次写入的摘要。',
            },
          },
        ],
      }),
    );
    const replayResponse = await service.handle(
      jsonRequest(endpoint, {
        id: 'resource-batch-second-channel-update',
        idempotencyKey: 'resource-batch:channel-update:idempotent',
        operation: '重复频道摘要更新',
        startedAt: '2026-05-21T12:10:30.000Z',
        steps: [
          {
            id: 'patch-channel-summary',
            operation: 'patch',
            tableName: 'channels',
            resourceId: 'channel-sales',
            patch: {
              summary: '这段重复提交不应该覆盖第一次写入。',
            },
          },
        ],
      }),
    );
    const firstPayload = await readJson<{
      receipt: { id: string; idempotencyKey: string; operation: string; status: string };
      idempotentReplay?: boolean;
    }>(firstResponse);
    const replayPayload = await readJson<{
      receipt: { id: string; idempotencyKey: string; operation: string; status: string };
      idempotentReplay?: boolean;
    }>(replayResponse);
    const reloaded = await store.getSnapshot('ws-resource-batch-idempotency');

    expect(firstResponse.status).toBe(200);
    expect(firstPayload.idempotentReplay).toBeUndefined();
    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.receipt).toMatchObject({
      id: 'resource-batch-first-channel-update',
      idempotencyKey: 'resource-batch:channel-update:idempotent',
      operation: '首次频道摘要更新',
      status: 'succeeded',
      replayCount: 1,
      lastReplayedAt: '2026-05-21T12:10:00.000Z',
      lastReplayBatchId: 'resource-batch-second-channel-update',
      replayedBatchIds: ['resource-batch-second-channel-update'],
    });
    expect(reloaded.channels.find((channel) => channel.id === 'channel-sales')).toMatchObject({
      summary: '第一次幂等批次写入的摘要。',
    });
    expect(reloaded.backendResourceMutationReceipts).toHaveLength(1);
    expect(reloaded.backendResourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-first-channel-update',
      idempotencyKey: 'resource-batch:channel-update:idempotent',
      replayCount: 1,
      lastReplayBatchId: 'resource-batch-second-channel-update',
    });
  });

  it('returns partial receipts when backend resource mutation batches fail', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-batch-failed': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:11:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:11:00.000Z' });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-resource-batch-failed/resource-mutations/run-batch', {
        id: 'resource-batch-partial',
        idempotencyKey: 'resource-batch:partial:channel-sales',
        operation: '测试部分失败',
        startedAt: '2026-05-21T12:11:00.000Z',
        steps: [
          {
            id: 'patch-channel-summary',
            operation: 'patch',
            tableName: 'channels',
            resourceId: 'channel-sales',
            patch: {
              summary: '这个步骤已写入，但后续只读资源会失败。',
            },
          },
          {
            id: 'write-generated-handoff',
            operation: 'upsert',
            tableName: 'project_handoff_payloads',
            resourceId: 'handoff-pipeline-pip-idea-roi',
            row: {
              id: 'handoff-pipeline-pip-idea-roi',
              title: '这个只读交接载荷应失败。',
            },
          },
          {
            id: 'upsert-audit',
            operation: 'upsert',
            tableName: 'audit_events',
            resourceId: 'audit-should-be-skipped',
            row: {
              id: 'audit-should-be-skipped',
              action: 'channel.restored',
              actor: 'system-admin',
              targetId: 'channel-sales',
              targetType: 'Channel',
              summary: '这个审计事件应被跳过。',
              createdAt: '2026-05-21T12:11:00.000Z',
            },
          },
        ],
      }),
    );
    const payload = await readJson<{
      error: string;
      receipt: {
        status: string;
        succeededCount: number;
        failedCount: number;
        skippedCount: number;
        steps: Array<{ id: string; status: string; errorMessage?: string }>;
      };
    }>(response);
    const reloaded = await store.getSnapshot('ws-resource-batch-failed');
    const receiptList = await service.handle(
      jsonRequest('/api/workspaces/ws-resource-batch-failed/resources/backend_resource_mutation_receipts'),
    );

    expect(response.status).toBe(409);
    expect(payload.error).toContain('后端资源批次写入失败');
    expect(payload.receipt).toMatchObject({
      status: 'partial',
      succeededCount: 1,
      failedCount: 1,
      skippedCount: 1,
      steps: [
        expect.objectContaining({ id: 'patch-channel-summary', status: 'succeeded' }),
        expect.objectContaining({
          id: 'write-generated-handoff',
          status: 'failed',
          errorMessage: expect.stringContaining('read-only'),
        }),
        expect.objectContaining({ id: 'upsert-audit', status: 'skipped' }),
      ],
    });
    expect(reloaded.channels.find((channel) => channel.id === 'channel-sales')).toMatchObject({
      summary: '这个步骤已写入，但后续只读资源会失败。',
    });
    expect(reloaded.auditEvents.some((event) => event.id === 'audit-should-be-skipped')).toBe(false);
    expect(reloaded.backendResourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-partial',
      status: 'partial',
      failedCount: 1,
      skippedCount: 1,
    });
    expect(await readJson<Array<{ id: string; status: string }>>(receiptList)).toEqual([
      expect.objectContaining({
        id: 'resource-batch-partial',
        status: 'partial',
      }),
    ]);
  });

  it('invites and resolves channel members through backend invitation endpoints', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-invitations': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:08:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:08:00.000Z' });

    const invited = await service.handle(
      jsonRequest('/api/workspaces/ws-invitations/channels/channel-sales/invitations', {
        actorId: 'member-sales-owner',
        memberName: '运营负责人',
        role: '运营协同',
      }),
    );
    const invitedPayload = await readJson<{
      auditEvent: { action: string };
      member: { id: string; invitationStatus: string; role: string };
      message: { content: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(invited);
    const accepted = await service.handle(
      jsonRequest(`/api/workspaces/ws-invitations/channels/channel-sales/invitations/${invitedPayload.member.id}/decision`, {
        actorId: invitedPayload.member.id,
        decision: 'accept',
      }),
    );
    const acceptedPayload = await readJson<{
      auditEvent: { action: string };
      member: { invitationStatus: string; joinedAt: string; presence: string };
      message: { content: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(accepted);

    expect(invited.status).toBe(200);
    expect(invitedPayload.member).toMatchObject({
      invitationStatus: 'pending',
      role: '运营协同',
    });
    expect(invitedPayload.message.content).toBe('销售负责人 邀请了 运营负责人 以“运营协同”身份加入频道，等待本人确认。');
    expect(invitedPayload.auditEvent.action).toBe('channel.member_invited');
    expect(accepted.status).toBe(200);
    expect(acceptedPayload.member).toMatchObject({
      invitationStatus: 'accepted',
      joinedAt: '2026-05-21T12:08:00.000Z',
      presence: 'online',
    });
    expect(acceptedPayload.message.content).toBe('运营负责人 接受了 B2C 频道邀请。');
    expect(acceptedPayload.snapshot.channelMembers.find((member) => member.id === invitedPayload.member.id)).toMatchObject({
      invitationStatus: 'accepted',
    });
  });

  it('runs published member-joined Workflow Builder triggers after invitation acceptance', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T09:00:00.000Z');
    let currentTime = '2026-06-13T09:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-member-joined-workflow-event': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-member-joined-workflow-event/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: '欢迎新成员：{{event.member_name}} / {{event.member_role}}',
              variables: ['event.member_name', 'event.member_role'],
            },
            id: 'step-send-member-joined-alert',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['成员加入频道', '向频道发送消息'],
        trigger: '成员加入频道',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-13T09:10:00.000Z';
    const invited = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-member-joined-workflow-event/channels/channel-sales/invitations', {
        actorId: 'member-sales-owner',
        memberName: '运营负责人',
        role: '运营协同',
      }),
    );
    const invitedPayload = await readJson<{ member: { id: string } }>(invited);

    currentTime = '2026-06-13T09:12:00.000Z';
    const accepted = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-member-joined-workflow-event/channels/channel-sales/invitations/${invitedPayload.member.id}/decision`,
        {
          actorId: invitedPayload.member.id,
          decision: 'accept',
        },
      ),
    );
    const acceptedPayload = await readJson<{
      member: { id: string; invitationStatus: string };
      workflowEvent?: {
        createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
        runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      };
    }>(accepted);
    const persisted = await store.getSnapshot('ws-channel-member-joined-workflow-event');

    expect(accepted.status).toBe(200);
    expect(acceptedPayload.member).toMatchObject({
      id: invitedPayload.member.id,
      invitationStatus: 'accepted',
    });
    expect(acceptedPayload.workflowEvent?.runs).toHaveLength(1);
    expect(acceptedPayload.workflowEvent?.createdMessages).toHaveLength(1);
    expect(acceptedPayload.workflowEvent?.runs[0]).toMatchObject({
      actorId: invitedPayload.member.id,
      draftId: draftPayload.draft.id,
      status: 'complete',
      trigger: '成员加入频道',
    });
    expect(acceptedPayload.workflowEvent?.runs[0].sourceRefs).toEqual(
      expect.arrayContaining([
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-event:${draftPayload.draft.id}:member:${invitedPayload.member.id}:joined`,
        `channel-member:${invitedPayload.member.id}`,
      ]),
    );
    expect(acceptedPayload.workflowEvent?.runs[0].inputVariables).toMatchObject({
      'event.member_name': '运营负责人',
      'event.member_role': '运营协同',
    });
    expect(acceptedPayload.workflowEvent?.createdMessages[0]).toMatchObject({
      authorName: '运营负责人',
      content: '欢迎新成员：运营负责人 / 运营协同',
    });
    expect(persisted.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
  });

  it('persists channel messages through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:08:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-message-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-21T12:08:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-message-resource/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '预算委员会开始追问 ROI 证明链路，我们需要把这个场景沉淀成机会线索。',
        sourceRefs: ['huddle-note:huddle-note-channel-sales-1', 'channel:channel-sales'],
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string };
      message: { authorId: string; content: string; id: string; kind: string; sourceRefs?: string[] };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceMessages = await resourceRepository.list('ws-channel-message-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-message-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-channel-message-resource',
      'backend_resource_mutation_receipts',
    );

    expect(response.status).toBe(200);
    expect(payload.message).toMatchObject({
      authorId: 'member-sales-owner',
      content: '预算委员会开始追问 ROI 证明链路，我们需要把这个场景沉淀成机会线索。',
      kind: 'message',
      sourceRefs: ['huddle-note:huddle-note-channel-sales-1', 'channel:channel-sales'],
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel.message_sent',
      targetId: payload.message.id,
      targetType: 'ChannelMessage',
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-message-${payload.message.id}`,
      status: 'succeeded',
    });
    expect(resourceMessages.find((message) => message.id === payload.message.id)).toMatchObject({
      content: payload.message.content,
      sourceRefs: ['huddle-note:huddle-note-channel-sales-1', 'channel:channel-sales'],
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.message_sent');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-channel-message-${payload.message.id}`,
      status: 'succeeded',
    });
    expect(payload.snapshot.channelMessages.find((message) => message.id === payload.message.id)).toMatchObject({
      content: payload.message.content,
    });
  });

  it('runs published message-posted Workflow Builder triggers after channel message creation', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T14:00:00.000Z');
    let currentTime = '2026-06-12T14:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-message-workflow-event': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-message-workflow-event/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: '收到新消息：{{channel_name}} / {{event.message_author_name}} / {{event.message_text}}',
              variables: ['channel_name', 'event.message_author_name', 'event.message_text'],
            },
            id: 'step-send-new-message-alert',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '向频道发送消息'],
        trigger: '消息发布',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-12T14:10:00.000Z';
    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-message-workflow-event/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '预算委员会需要新的 ROI 证明链路。',
      }),
    );
    const payload = await readJson<{
      message: ChannelMessage;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowEvent?: {
        createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
        idempotentReplay?: boolean;
        runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      };
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-message-workflow-event');

    expect(response.status).toBe(200);
    expect(payload.workflowEvent?.runs).toHaveLength(1);
    expect(payload.workflowEvent?.createdMessages).toHaveLength(1);
    expect(payload.workflowEvent?.runs[0]).toMatchObject({
      actorId: 'member-sales-owner',
      draftId: draftPayload.draft.id,
      status: 'complete',
      trigger: '消息发布',
    });
    expect(payload.workflowEvent?.runs[0].inputVariables).toMatchObject({
      'event.message_author_name': '销售负责人',
      'event.message_text': '预算委员会需要新的 ROI 证明链路。',
    });
    expect(payload.workflowEvent?.runs[0].sourceRefs).toEqual(
      expect.arrayContaining([
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-event:${draftPayload.draft.id}:message:${payload.message.id}:created`,
        `channel-message:${payload.message.id}`,
      ]),
    );
    expect(payload.workflowEvent?.createdMessages[0]).toMatchObject({
      authorName: '销售负责人',
      content: '收到新消息：B2C / 销售负责人 / 预算委员会需要新的 ROI 证明链路。',
    });
    expect(payload.snapshot.channelWorkflowRuns[0]).toEqual(payload.workflowEvent?.runs[0]);
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.workflowEvent?.runs[0]);

    const replayResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-message-workflow-event/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '预算委员会需要新的 ROI 证明链路。',
      }),
    );
    const replayPayload = await readJson<{
      workflowEvent?: {
        idempotentReplay?: boolean;
        runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      };
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-message-workflow-event');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.workflowEvent?.idempotentReplay).toBe(true);
    expect(replayPayload.workflowEvent?.runs).toEqual(payload.workflowEvent?.runs);
    expect(persistedAfterReplay.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
  });

  it('persists quoted channel message replies through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const quotedMessage = snapshot.channelMessages.find((message) => message.channelId === 'channel-sales')!;
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:09:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-message-reply-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-21T12:09:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-message-reply-resource/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '这条我接一下：先把审批转述场景拆成验证实验。',
        replyToMessageId: quotedMessage.id,
      }),
    );
    const payload = await readJson<{
      auditEvent: { summary: string };
      message: {
        replyToAuthorName?: string;
        replyToContentPreview?: string;
        replyToMessageId?: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceMessages = await resourceRepository.list('ws-channel-message-reply-resource', 'channel_messages');

    expect(response.status).toBe(200);
    expect(payload.message).toMatchObject({
      replyToAuthorName: quotedMessage.authorName,
      replyToContentPreview: quotedMessage.content,
      replyToMessageId: quotedMessage.id,
    });
    expect(payload.auditEvent.summary).toContain(`引用 ${quotedMessage.authorName} 的消息`);
    expect(resourceMessages.find((message) => message.id === payload.snapshot.channelMessages[0].id)).toMatchObject({
      replyToMessageId: quotedMessage.id,
    });
  });

  it('persists shared posts through the backend channel message boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:11:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-shared-post-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-21T12:11:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-shared-post-resource/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '这篇文章里的审批场景可以作为本频道 Daily Diff 的外部证据。',
        sharedPost: {
          title: '预算审批场景案例',
          url: 'https://example.com/budget-case',
        },
      }),
    );
    const payload = await readJson<{
      auditEvent: { summary: string };
      message: ChannelMessage;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceMessages = await resourceRepository.list('ws-channel-shared-post-resource', 'channel_messages');

    expect(response.status).toBe(200);
    expect(payload.message).toMatchObject({
      kind: 'shared_post',
      sharedPost: {
        title: '预算审批场景案例',
        url: 'https://example.com/budget-case',
      },
    });
    expect(payload.auditEvent.summary).toContain('分享帖子「预算审批场景案例」');
    expect(resourceMessages.find((message) => message.id === payload.message.id)).toMatchObject({
      sharedPost: {
        title: '预算审批场景案例',
      },
    });
  });

  it('persists channel message reactions through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const targetMessage = snapshot.channelMessages.find((message) => message.channelId === 'channel-sales')!;
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:12:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-message-reaction-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-21T12:12:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-message-reaction-resource/channels/channel-sales/messages/${targetMessage.id}/reactions`,
        {
          actorId: 'member-sales-owner',
          label: '庆祝',
          reactionKey: '🎉',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string };
      message: ChannelMessage;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceMessages = await resourceRepository.list(
      'ws-channel-message-reaction-resource',
      'channel_messages',
    );
    const resourceAuditEvents = await resourceRepository.list(
      'ws-channel-message-reaction-resource',
      'audit_events',
    );

    expect(response.status).toBe(200);
    expect(payload.message.id).toBe(targetMessage.id);
    expect(payload.message.reactionSummary?.find((reaction) => reaction.key === '🎉')).toMatchObject({
      label: '庆祝',
      userIds: ['member-sales-owner'],
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel.message_reaction_added',
      targetId: targetMessage.id,
      targetType: 'ChannelMessage',
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-message-reaction-${targetMessage.id}`,
      status: 'succeeded',
    });
    expect(resourceMessages.find((message) => message.id === targetMessage.id)?.reactionSummary).toContainEqual({
      key: '🎉',
      label: '庆祝',
      userIds: ['member-sales-owner'],
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.message_reaction_added');
    expect(payload.snapshot.channelMessages.find((message) => message.id === targetMessage.id)?.reactionSummary).toContainEqual({
      key: '🎉',
      label: '庆祝',
      userIds: ['member-sales-owner'],
    });
  });

  it('runs published reaction Workflow Builder triggers only when a channel reaction is added', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T15:00:00.000Z');
    const targetMessage = snapshot.channelMessages.find((message) => message.channelId === 'channel-sales')!;
    let currentTime = '2026-06-12T15:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-reaction-workflow-event': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-reaction-workflow-event/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: '收到表情回应：{{event.reactor_name}} / {{event.reaction_label}} / {{event.message_text}}',
              variables: ['event.reactor_name', 'event.reaction_label', 'event.message_text'],
            },
            id: 'step-send-reaction-alert',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选表情回应', '向频道发送消息'],
        trigger: '当有人使用表情回应',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-12T15:10:00.000Z';
    const addedResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-reaction-workflow-event/channels/channel-sales/messages/${targetMessage.id}/reactions`,
        {
          actorId: 'member-sales-owner',
          label: '庆祝',
          reactionKey: '🎉',
        },
      ),
    );
    const addedPayload = await readJson<{
      message: ChannelMessage;
      workflowEvent?: {
        createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
        runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      };
    }>(addedResponse);

    expect(addedResponse.status).toBe(200);
    expect(addedPayload.workflowEvent?.runs).toHaveLength(1);
    expect(addedPayload.workflowEvent?.createdMessages).toHaveLength(1);
    expect(addedPayload.workflowEvent?.runs[0].sourceRefs).toEqual(
      expect.arrayContaining([
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-event:${draftPayload.draft.id}:reaction:${targetMessage.id}:🎉:member-sales-owner:added`,
        `channel-message:${targetMessage.id}`,
        'channel-reaction:🎉',
      ]),
    );
    expect(addedPayload.workflowEvent?.runs[0].inputVariables).toMatchObject({
      'event.message_text': targetMessage.content,
      'event.reaction_label': '庆祝',
      'event.reactor_name': '销售负责人',
    });
    expect(addedPayload.workflowEvent?.createdMessages[0]).toMatchObject({
      authorName: '销售负责人',
      content: `收到表情回应：销售负责人 / 庆祝 / ${targetMessage.content}`,
    });

    currentTime = '2026-06-12T15:11:00.000Z';
    const removedResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-reaction-workflow-event/channels/channel-sales/messages/${targetMessage.id}/reactions`,
        {
          actorId: 'member-sales-owner',
          label: '庆祝',
          reactionKey: '🎉',
        },
      ),
    );
    const removedPayload = await readJson<{
      workflowEvent?: {
        runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      };
    }>(removedResponse);
    const persistedAfterRemoval = await store.getSnapshot('ws-channel-reaction-workflow-event');

    expect(removedResponse.status).toBe(200);
    expect(removedPayload.workflowEvent).toBeUndefined();
    expect(persistedAfterRemoval.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
  });

  it('persists channel message user flags through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const targetMessage = snapshot.channelMessages.find((message) => message.channelId === 'channel-sales')!;
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:13:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-message-user-flag-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-21T12:13:00.000Z',
    });

    const savedResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-message-user-flag-resource/channels/channel-sales/messages/${targetMessage.id}/user-flags`,
        {
          actorId: 'member-sales-owner',
          flag: 'saved',
        },
      ),
    );
    const savedPayload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string };
      message: ChannelMessage;
      receipt?: { id: string; status: string };
    }>(savedResponse);
    const laterResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-message-user-flag-resource/channels/channel-sales/messages/${targetMessage.id}/user-flags`,
        {
          actorId: 'member-sales-owner',
          flag: 'later',
        },
      ),
    );
    const laterPayload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string };
      message: ChannelMessage;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(laterResponse);
    const resourceMessages = await resourceRepository.list(
      'ws-channel-message-user-flag-resource',
      'channel_messages',
    );
    const resourceAuditEvents = await resourceRepository.list(
      'ws-channel-message-user-flag-resource',
      'audit_events',
    );

    expect(savedResponse.status).toBe(200);
    expect(savedPayload.message.savedByUserIds).toEqual(['member-sales-owner']);
    expect(savedPayload.auditEvent).toMatchObject({
      action: 'channel.message_saved',
      targetId: targetMessage.id,
      targetType: 'ChannelMessage',
    });
    expect(savedPayload.receipt).toMatchObject({
      id: `resource-batch-channel-message-user-flag-${targetMessage.id}`,
      status: 'succeeded',
    });
    expect(laterResponse.status).toBe(200);
    expect(laterPayload.message).toMatchObject({
      laterByUserIds: ['member-sales-owner'],
      savedByUserIds: ['member-sales-owner'],
    });
    expect(laterPayload.auditEvent).toMatchObject({
      action: 'channel.message_later_marked',
      targetId: targetMessage.id,
      targetType: 'ChannelMessage',
    });
    expect(resourceMessages.find((message) => message.id === targetMessage.id)).toMatchObject({
      laterByUserIds: ['member-sales-owner'],
      savedByUserIds: ['member-sales-owner'],
    });
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['channel.message_saved', 'channel.message_later_marked']),
    );
    expect(laterPayload.snapshot.channelMessages.find((message) => message.id === targetMessage.id)).toMatchObject({
      laterByUserIds: ['member-sales-owner'],
      savedByUserIds: ['member-sales-owner'],
    });
  });

  it('persists edited channel messages through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const targetMessage = snapshot.channelMessages.find(
      (message) => message.channelId === 'channel-sales' && message.authorId === 'member-sales-owner',
    )!;
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:14:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-message-edit-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-21T12:14:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-message-edit-resource/channels/channel-sales/messages/${targetMessage.id}`,
        {
          actorId: 'member-sales-owner',
          content: '最近三个中型客户不是卡在价格，而是需要 ROI 证明链和预算委员会复述材料。',
        },
        { method: 'PATCH' },
      ),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string };
      message: ChannelMessage;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceMessages = await resourceRepository.list('ws-channel-message-edit-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-message-edit-resource', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.message).toMatchObject({
      content: '最近三个中型客户不是卡在价格，而是需要 ROI 证明链和预算委员会复述材料。',
      editedAt: '2026-05-21T12:14:00.000Z',
      editedById: 'member-sales-owner',
      id: targetMessage.id,
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel.message_edited',
      targetId: targetMessage.id,
      targetType: 'ChannelMessage',
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-message-edit-${targetMessage.id}`,
      status: 'succeeded',
    });
    expect(resourceMessages.find((message) => message.id === targetMessage.id)).toMatchObject({
      content: payload.message.content,
      editedById: 'member-sales-owner',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.message_edited');
    expect(payload.snapshot.channelMessages.find((message) => message.id === targetMessage.id)).toMatchObject({
      content: payload.message.content,
      editedAt: '2026-05-21T12:14:00.000Z',
    });
  });

  it('persists deleted channel messages through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const targetMessage = snapshot.channelMessages.find(
      (message) => message.channelId === 'channel-sales' && message.authorId === 'member-sales-owner',
    )!;
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:15:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-message-delete-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-21T12:15:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-message-delete-resource/channels/channel-sales/messages/${targetMessage.id}`,
        {
          actorId: 'member-sales-owner',
        },
        { method: 'DELETE' },
      ),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string };
      deletedMessageId: string;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceMessages = await resourceRepository.list('ws-channel-message-delete-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-message-delete-resource', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.deletedMessageId).toBe(targetMessage.id);
    expect(payload.auditEvent).toMatchObject({
      action: 'channel.message_deleted',
      targetId: targetMessage.id,
      targetType: 'ChannelMessage',
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-message-delete-${targetMessage.id}`,
      status: 'succeeded',
    });
    expect(resourceMessages.some((message) => message.id === targetMessage.id)).toBe(false);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.message_deleted');
    expect(payload.snapshot.channelMessages.some((message) => message.id === targetMessage.id)).toBe(false);
  });

  it('enforces enterprise RBAC before channel write and management endpoints', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-entry-member',
            principalId: 'member-product',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-entry-rbac',
          },
          {
            id: 'rb-channel-entry-admin',
            principalId: 'member-sales-owner',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-entry-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-entry-rbac': createInitialCognitiveOsSnapshot('2026-05-25T15:00:00.000Z'),
        },
      }),
      now: () => '2026-05-25T15:20:00.000Z',
    });

    const deniedMessage = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-entry-rbac/channels/channel-sales/messages', {
        actorId: 'member-product',
        content: '未授权身份不应能写入频道讨论。',
      }, {
        headers: {
          'x-cognitive-os-actor': 'unbound-user',
        },
      }),
    );
    const allowedMessage = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-entry-rbac/channels/channel-sales/messages', {
        actorId: 'member-product',
        content: '普通频道成员可以继续参与 IM 讨论。',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-product',
        },
      }),
    );
    const allowedDailyDiff = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-entry-rbac/channels/channel-sales/daily-diffs', {
        actorId: 'member-product',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-product',
        },
      }),
    );
    const deniedInvitation = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-entry-rbac/channels/channel-sales/invitations', {
        actorId: 'member-product',
        memberName: '增长分析师',
        role: '增长分析',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-product',
        },
      }),
    );
    const allowedInvitation = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-entry-rbac/channels/channel-sales/invitations', {
        actorId: 'member-sales-owner',
        memberName: '增长分析师',
        role: '增长分析',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-sales-owner',
        },
      }),
    );
    const deniedAiRole = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-entry-rbac/channels/channel-sales/ai-roles', {
        actorId: 'member-product',
        aiName: 'AI 增长研究员',
        role: '增长研究',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-product',
        },
      }),
    );
    const allowedAiRole = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-entry-rbac/channels/channel-sales/ai-roles', {
        actorId: 'member-sales-owner',
        aiName: 'AI 增长研究员',
        role: '增长研究',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-sales-owner',
        },
      }),
    );
    const deniedMessagePayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedMessage);
    const deniedInvitationPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedInvitation);
    const deniedAiRolePayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedAiRole);
    const allowedMessagePayload = await readJson<{ auditEvent: { action: string } }>(allowedMessage);
    const allowedDailyDiffPayload = await readJson<{ auditEvent: { action: string } }>(allowedDailyDiff);
    const allowedInvitationPayload = await readJson<{ auditEvent: { action: string } }>(allowedInvitation);
    const allowedAiRolePayload = await readJson<{ auditEvent: { action: string } }>(allowedAiRole);

    expect(deniedMessage.status).toBe(403);
    expect(deniedMessagePayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.write on channel:channel-sales.',
    );
    expect(allowedMessage.status).toBe(200);
    expect(allowedMessagePayload.auditEvent.action).toBe('channel.message_sent');
    expect(allowedDailyDiff.status).toBe(200);
    expect(allowedDailyDiffPayload.auditEvent.action).toBe('cognitive_diff.created');
    expect(deniedInvitation.status).toBe(403);
    expect(deniedInvitationPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.invite on channel:channel-sales.',
    );
    expect(allowedInvitation.status).toBe(200);
    expect(allowedInvitationPayload.auditEvent.action).toBe('channel.member_invited');
    expect(deniedAiRole.status).toBe(403);
    expect(deniedAiRolePayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-sales.',
    );
    expect(allowedAiRole.status).toBe(200);
    expect(allowedAiRolePayload.auditEvent.action).toBe('channel.ai_role_added');
  });

  it('uses request identity for channel participant governance in enterprise mode', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-participant-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-channel-participant-governance',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-participant-governance',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-participant-governance': createInitialCognitiveOsSnapshot('2026-05-25T15:30:00.000Z'),
        },
      }),
      now: () => '2026-05-25T15:30:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-participant-governance/channels/channel-sales/invitations',
        {
          actorId: 'member-sales-owner',
          memberName: '增长分析师',
          role: '增长分析',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'workspace-admin',
          },
        },
      ),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(403);
    expect(payload.error).toBe('频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。');
  });

  it('creates daily cognitive diffs through the backend resource boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T16:00:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-daily-diff-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-21T16:00:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-daily-diff-resource/channels/channel-sales/daily-diffs', {
        actorId: 'member-sales-owner',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string };
      diff: { channelId: string; evidenceCount: number; id: string; suggestedAction: string; type: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceDiffs = await resourceRepository.list('ws-daily-diff-resource', 'cognitive_diffs');
    const resourceAuditEvents = await resourceRepository.list('ws-daily-diff-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-daily-diff-resource',
      'backend_resource_mutation_receipts',
    );

    expect(response.status).toBe(200);
    expect(payload.diff).toMatchObject({
      channelId: 'channel-sales',
      id: 'diff-channel-sales-2026-05-21',
      type: 'Shifted',
    });
    expect(payload.diff.evidenceCount).toBeGreaterThan(0);
    expect(payload.diff.suggestedAction).toContain('频道管理员');
    expect(payload.auditEvent).toMatchObject({
      action: 'cognitive_diff.created',
      targetId: payload.diff.id,
      targetType: 'CognitiveDiff',
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-daily-cognitive-diff-${payload.diff.id}`,
      status: 'succeeded',
    });
    expect(resourceDiffs.find((diff) => diff.id === payload.diff.id)).toMatchObject({
      channelId: 'channel-sales',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('cognitive_diff.created');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-daily-cognitive-diff-${payload.diff.id}`,
      status: 'succeeded',
    });
    expect(payload.snapshot.cognitiveDiffs.find((diff) => diff.id === payload.diff.id)).toMatchObject({
      channelId: 'channel-sales',
    });
  });

  it('persists direct channel invitations through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-invitation-resource': snapshot,
      },
      now: () => '2026-05-21T12:08:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:08:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-invitation-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:08:00.000Z',
    });

    const invited = await service.handle(
      jsonRequest('/api/workspaces/ws-invitation-resource/channels/channel-sales/invitations', {
        actorId: 'member-sales-owner',
        memberName: '运营负责人',
        role: '运营协同',
      }),
    );
    const invitedPayload = await readJson<{
      auditEvent: { action: string };
      member: { id: string; invitationStatus: string; role: string };
      message: { id: string; content: string };
      receipt?: { id: string; status: string };
    }>(invited);
    const resourceChannels = await resourceRepository.list('ws-invitation-resource', 'channels');
    const resourceMembers = await resourceRepository.list('ws-invitation-resource', 'channel_members');
    const resourceMessages = await resourceRepository.list('ws-invitation-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-invitation-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-invitation-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-invitation-resource');

    expect(invited.status).toBe(200);
    expect(invitedPayload.member).toMatchObject({
      invitationStatus: 'pending',
      role: '运营协同',
    });
    expect(invitedPayload.message.content).toBe('销售负责人 邀请了 运营负责人 以“运营协同”身份加入频道，等待本人确认。');
    expect(invitedPayload.auditEvent.action).toBe('channel.member_invited');
    expect(invitedPayload.receipt).toMatchObject({
      id: `resource-batch-channel-invitation-${invitedPayload.member.id}`,
      status: 'succeeded',
    });
    expect(resourceChannels.find((item) => item.id === channel.id)?.members).toBe(channel.members + 1);
    expect(resourceMembers.some((member) => member.id === invitedPayload.member.id)).toBe(true);
    expect(resourceMessages.some((message) => message.id === invitedPayload.message.id)).toBe(true);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.member_invited');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-channel-invitation-${invitedPayload.member.id}`,
      status: 'succeeded',
    });
    expect(legacySnapshot.channelMembers.some((member) => member.id === invitedPayload.member.id)).toBe(false);
    expect(legacySnapshot.channels.find((item) => item.id === channel.id)?.members).toBe(channel.members);
  });

  it('persists channel AI role additions through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-ai-role-resource': snapshot,
      },
      now: () => '2026-05-21T12:08:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:08:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-ai-role-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:08:00.000Z',
    });

    const added = await service.handle(
      jsonRequest('/api/workspaces/ws-ai-role-resource/channels/channel-sales/ai-roles', {
        actorId: 'member-sales-owner',
        aiMode: '主持',
        aiName: '增长策略 Agent',
        role: '增长实验主持',
      }),
    );
    const addedPayload = await readJson<{
      auditEvent: { action: string };
      member: { aiMode: string; id: string; kind: string; name: string; role: string };
      message: { id: string; content: string };
      receipt?: { id: string; status: string; steps: Array<{ operation: string; tableName: string }> };
    }>(added);
    const resourceChannels = await resourceRepository.list('ws-ai-role-resource', 'channels');
    const resourceMembers = await resourceRepository.list('ws-ai-role-resource', 'channel_members');
    const resourceMessages = await resourceRepository.list('ws-ai-role-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-ai-role-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-ai-role-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-ai-role-resource');

    expect(added.status).toBe(200);
    expect(addedPayload.member).toMatchObject({
      aiMode: '主持',
      kind: 'ai',
      name: '增长策略 Agent',
      role: '增长实验主持',
    });
    expect(addedPayload.message.content).toBe('销售负责人 添加了 增长策略 Agent，角色为增长实验主持，默认以主持模式参与。');
    expect(addedPayload.auditEvent.action).toBe('channel.ai_role_added');
    expect(addedPayload.receipt).toMatchObject({
      id: `resource-batch-channel-ai-role-${addedPayload.member.id}`,
      status: 'succeeded',
    });
    expect(addedPayload.receipt?.steps.map((step) => `${step.operation}:${step.tableName}`)).toEqual([
      'upsert:channels',
      'upsert:channel_members',
      'upsert:channel_messages',
      'upsert:audit_events',
    ]);
    expect(resourceChannels.find((item) => item.id === channel.id)?.members).toBe(channel.members + 1);
    expect(resourceMembers.find((member) => member.id === addedPayload.member.id)).toMatchObject({
      aiMode: '主持',
      kind: 'ai',
      role: '增长实验主持',
    });
    expect(resourceMessages.some((message) => message.id === addedPayload.message.id)).toBe(true);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.ai_role_added');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-channel-ai-role-${addedPayload.member.id}`,
      status: 'succeeded',
    });
    expect(legacySnapshot.channelMembers.some((member) => member.id === addedPayload.member.id)).toBe(false);
    expect(legacySnapshot.channels.find((item) => item.id === channel.id)?.members).toBe(channel.members);
  });

  it('persists channel invitation decisions through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-invitation-decision-resource': snapshot,
      },
      now: () => '2026-05-21T12:08:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:08:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-invitation-decision-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:08:00.000Z',
    });

    const invited = await service.handle(
      jsonRequest('/api/workspaces/ws-invitation-decision-resource/channels/channel-sales/invitations', {
        actorId: 'member-sales-owner',
        memberName: '运营负责人',
        role: '运营协同',
      }),
    );
    const invitedPayload = await readJson<{ member: { id: string } }>(invited);
    const accepted = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-invitation-decision-resource/channels/channel-sales/invitations/${invitedPayload.member.id}/decision`,
        {
          actorId: invitedPayload.member.id,
          decision: 'accept',
        },
      ),
    );
    const acceptedPayload = await readJson<{
      auditEvent: { action: string };
      member: { id: string; invitationStatus: string; joinedAt: string; presence: string };
      message: { id: string; content: string };
      receipt?: { id: string; status: string };
    }>(accepted);
    const resourceMembers = await resourceRepository.list('ws-invitation-decision-resource', 'channel_members');
    const resourceMessages = await resourceRepository.list('ws-invitation-decision-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-invitation-decision-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-invitation-decision-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-invitation-decision-resource');

    expect(accepted.status).toBe(200);
    expect(acceptedPayload.member).toMatchObject({
      id: invitedPayload.member.id,
      invitationStatus: 'accepted',
      joinedAt: '2026-05-21T12:08:00.000Z',
      presence: 'online',
    });
    expect(acceptedPayload.message.content).toBe('运营负责人 接受了 B2C 频道邀请。');
    expect(acceptedPayload.auditEvent.action).toBe('channel.member_invitation_accepted');
    expect(acceptedPayload.receipt).toMatchObject({
      id: `resource-batch-channel-invitation-decision-${invitedPayload.member.id}-accept`,
      status: 'succeeded',
    });
    expect(resourceMembers.find((member) => member.id === invitedPayload.member.id)).toMatchObject({
      invitationStatus: 'accepted',
    });
    expect(resourceMessages.some((message) => message.id === acceptedPayload.message.id)).toBe(true);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.member_invitation_accepted');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-channel-invitation-decision-${invitedPayload.member.id}-accept`,
      status: 'succeeded',
    });
    expect(legacySnapshot.channelMembers.some((member) => member.id === invitedPayload.member.id)).toBe(false);
  });

  it('requires request identity to match invitation decision actor in enterprise mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T15:45:00.000Z');
    const pendingMember: ChannelMember = {
      id: 'member-growth-pending',
      channelId: 'channel-sales',
      name: '增长分析师',
      kind: 'human',
      role: '增长分析',
      presence: 'offline',
      invitationStatus: 'pending',
      invitedAt: '2026-05-25T15:40:00.000Z',
      invitedBy: 'member-sales-owner',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-invitation-decision-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-invitation-decision-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-invitation-decision-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-invitation-decision-rbac': {
            ...snapshot,
            channelMembers: [pendingMember, ...snapshot.channelMembers],
          },
        },
      }),
      now: () => '2026-05-25T15:45:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-invitation-decision-rbac/channels/channel-sales/invitations/${pendingMember.id}/decision`,
        {
          actorId: pendingMember.id,
          decision: 'accept',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'workspace-admin',
          },
        },
      ),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(403);
    expect(payload.error).toBe('Enterprise invitation decisions must be made by the request actor.');
  });

  it('persists channel member role updates through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const originalMember = snapshot.channelMembers.find((member) => member.id === 'member-product');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-member-role-resource': snapshot,
      },
      now: () => '2026-05-21T12:09:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:09:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-member-role-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:09:00.000Z',
    });

    const roleUpdated = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-member-role-resource/channels/channel-sales/members/member-product',
        {
          actorId: 'member-sales-owner',
          role: '运营协同负责人',
        },
        { method: 'PATCH' },
      ),
    );
    const roleUpdatedPayload = await readJson<{
      auditEvent: { action: string };
      member: { id: string; role: string };
      message: { id: string; content: string };
      receipt?: { id: string; status: string };
    }>(roleUpdated);
    const resourceMembers = await resourceRepository.list('ws-member-role-resource', 'channel_members');
    const resourceMessages = await resourceRepository.list('ws-member-role-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-member-role-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-member-role-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-member-role-resource');

    expect(roleUpdated.status).toBe(200);
    expect(roleUpdatedPayload.member).toMatchObject({
      id: 'member-product',
      role: '运营协同负责人',
    });
    expect(roleUpdatedPayload.message.content).toBe('销售负责人 将 产品经理 的频道角色调整为“运营协同负责人”。');
    expect(roleUpdatedPayload.auditEvent.action).toBe('channel.member_role_updated');
    expect(roleUpdatedPayload.receipt).toMatchObject({
      id: 'resource-batch-channel-member-role-member-product-2026-05-21T12-09-00-000Z',
      status: 'succeeded',
    });
    expect(resourceMembers.find((member) => member.id === 'member-product')).toMatchObject({
      role: '运营协同负责人',
    });
    expect(resourceMessages.some((message) => message.id === roleUpdatedPayload.message.id)).toBe(true);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.member_role_updated');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-channel-member-role-member-product-2026-05-21T12-09-00-000Z',
      status: 'succeeded',
    });
    expect(legacySnapshot.channelMembers.find((member) => member.id === 'member-product')).toMatchObject({
      role: originalMember?.role,
    });
  });

  it('persists channel member removals through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-member-removal-resource': snapshot,
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-member-removal-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const removed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-member-removal-resource/channels/channel-sales/members/member-product',
        {
          actorId: 'member-sales-owner',
        },
        { method: 'DELETE' },
      ),
    );
    const removedPayload = await readJson<{
      auditEvent: { action: string };
      member: { id: string };
      message: { id: string; content: string };
      receipt?: { id: string; status: string; steps: Array<{ operation: string; tableName: string }> };
    }>(removed);
    const resourceChannel = await resourceRepository.get('ws-member-removal-resource', 'channels', 'channel-sales');
    const resourceMembers = await resourceRepository.list('ws-member-removal-resource', 'channel_members');
    const resourceMessages = await resourceRepository.list('ws-member-removal-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-member-removal-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-member-removal-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-member-removal-resource');

    expect(removed.status).toBe(200);
    expect(removedPayload.member.id).toBe('member-product');
    expect(removedPayload.message.content).toBe('销售负责人 将 产品经理 移出了 B2C 频道。');
    expect(removedPayload.auditEvent.action).toBe('channel.member_removed');
    expect(removedPayload.receipt).toMatchObject({
      id: 'resource-batch-channel-member-removal-member-product-2026-05-21T12-10-00-000Z',
      status: 'succeeded',
    });
    expect(removedPayload.receipt?.steps.map((step) => `${step.operation}:${step.tableName}`)).toContain(
      'delete:channel_members',
    );
    expect(resourceChannel?.members).toBe(channel.members - 1);
    expect(resourceMembers.some((member) => member.id === 'member-product')).toBe(false);
    expect(resourceMessages.some((message) => message.id === removedPayload.message.id)).toBe(true);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.member_removed');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-channel-member-removal-member-product-2026-05-21T12-10-00-000Z',
      status: 'succeeded',
    });
    expect(legacySnapshot.channelMembers.some((member) => member.id === 'member-product')).toBe(true);
    expect(legacySnapshot.channels.find((item) => item.id === 'channel-sales')?.members).toBe(channel.members);
  });

  it('enforces enterprise RBAC before channel member management endpoints', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-member-management-member',
            principalId: 'member-product',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-member-management-rbac',
          },
          {
            id: 'rb-member-management-admin',
            principalId: 'member-sales-owner',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-member-management-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-member-management-rbac': createInitialCognitiveOsSnapshot('2026-05-25T16:00:00.000Z'),
        },
      }),
      now: () => '2026-05-25T16:20:00.000Z',
    });

    const deniedPatch = await service.handle(
      jsonRequest('/api/workspaces/ws-member-management-rbac/channels/channel-sales/members/member-cs', {
        actorId: 'member-product',
        role: '客户增长协同',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-product',
        },
        method: 'PATCH',
      }),
    );
    const allowedPatch = await service.handle(
      jsonRequest('/api/workspaces/ws-member-management-rbac/channels/channel-sales/members/member-cs', {
        actorId: 'member-sales-owner',
        role: '客户增长协同',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-sales-owner',
        },
        method: 'PATCH',
      }),
    );
    const deniedDelete = await service.handle(
      jsonRequest('/api/workspaces/ws-member-management-rbac/channels/channel-sales/members/member-cs', {
        actorId: 'member-product',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-product',
        },
        method: 'DELETE',
      }),
    );
    const allowedDelete = await service.handle(
      jsonRequest('/api/workspaces/ws-member-management-rbac/channels/channel-sales/members/member-cs', {
        actorId: 'member-sales-owner',
      }, {
        headers: {
          'x-cognitive-os-actor': 'member-sales-owner',
        },
        method: 'DELETE',
      }),
    );
    const deniedPatchPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedPatch);
    const deniedDeletePayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedDelete);
    const allowedPatchPayload = await readJson<{ auditEvent: { action: string } }>(allowedPatch);
    const allowedDeletePayload = await readJson<{ auditEvent: { action: string } }>(allowedDelete);

    expect(deniedPatch.status).toBe(403);
    expect(deniedPatchPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-sales.',
    );
    expect(allowedPatch.status).toBe(200);
    expect(allowedPatchPayload.auditEvent.action).toBe('channel.member_role_updated');
    expect(deniedDelete.status).toBe(403);
    expect(deniedDeletePayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.manage on channel:channel-sales.',
    );
    expect(allowedDelete.status).toBe(200);
    expect(allowedDeletePayload.auditEvent.action).toBe('channel.member_removed');
  });

  it('revokes invitations, updates member roles, and removes channel members through backend endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-member-admin': snapshot,
      },
      now: () => '2026-05-21T12:09:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:09:00.000Z' });

    const invited = await service.handle(
      jsonRequest('/api/workspaces/ws-member-admin/channels/channel-sales/invitations', {
        actorId: 'member-sales-owner',
        memberName: '运营负责人',
        role: '运营协同',
      }),
    );
    const invitedPayload = await readJson<{ member: { id: string } }>(invited);
    const revoked = await service.handle(
      jsonRequest(`/api/workspaces/ws-member-admin/channels/channel-sales/invitations/${invitedPayload.member.id}/decision`, {
        actorId: 'member-sales-owner',
        decision: 'revoke',
      }),
    );
    const roleUpdated = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-member-admin/channels/channel-sales/members/member-product',
        {
          actorId: 'member-sales-owner',
          role: '运营协同负责人',
        },
        { method: 'PATCH' },
      ),
    );
    const aiRoleUpdated = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-member-admin/channels/channel-sales/members/member-ai-expert',
        {
          actorId: 'member-sales-owner',
          aiMode: '响应',
          role: '行业洞察',
        },
        { method: 'PATCH' },
      ),
    );
    const removed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-member-admin/channels/channel-sales/members/member-product',
        {
          actorId: 'member-sales-owner',
        },
        { method: 'DELETE' },
      ),
    );
    const revokedPayload = await readJson<{ member: { invitationStatus: string }; auditEvent: { action: string } }>(
      revoked,
    );
    const roleUpdatedPayload = await readJson<{ member: { role: string }; auditEvent: { action: string } }>(
      roleUpdated,
    );
    const aiRoleUpdatedPayload = await readJson<{
      member: { aiMode: string; role: string };
      auditEvent: { action: string };
    }>(aiRoleUpdated);
    const removedPayload = await readJson<{ member: { id: string }; auditEvent: { action: string } }>(removed);
    const reloaded = await store.getSnapshot('ws-member-admin');

    expect(revoked.status).toBe(200);
    expect(revokedPayload).toMatchObject({
      member: {
        invitationStatus: 'expired',
      },
      auditEvent: {
        action: 'channel.member_invitation_revoked',
      },
    });
    expect(roleUpdated.status).toBe(200);
    expect(roleUpdatedPayload).toMatchObject({
      member: {
        role: '运营协同负责人',
      },
      auditEvent: {
        action: 'channel.member_role_updated',
      },
    });
    expect(aiRoleUpdated.status).toBe(200);
    expect(aiRoleUpdatedPayload).toMatchObject({
      member: {
        aiMode: '响应',
        role: '行业洞察',
      },
      auditEvent: {
        action: 'channel.ai_role_updated',
      },
    });
    expect(removed.status).toBe(200);
    expect(removedPayload.auditEvent.action).toBe('channel.member_removed');
    expect(reloaded.channelMembers.some((member) => member.id === 'member-product')).toBe(false);
    expect(reloaded.channels.find((channel) => channel.id === 'channel-sales')?.members).toBe(
      snapshot.channels.find((channel) => channel.id === 'channel-sales')!.members,
    );
  });

  it('returns unified governance decisions when non-admins try to invite or manage channel members', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-member-governance': snapshot,
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:10:00.000Z' });

    const invited = await service.handle(
      jsonRequest('/api/workspaces/ws-member-governance/channels/channel-sales/invitations', {
        actorId: 'member-product',
        memberName: '运营负责人',
        role: '运营协同',
      }),
    );
    const managed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-member-governance/channels/channel-sales/members/member-cs',
        {
          actorId: 'member-product',
          role: '运营协同负责人',
        },
        { method: 'PATCH' },
      ),
    );
    const invitePayload = await readJson<{
      outboxItem: { kind: string; sourceType: string; payload: Record<string, unknown> };
      governanceDecision: { allowed: boolean; operation: string; requiredRole: string };
    }>(invited);
    const managePayload = await readJson<{
      governanceDecision: { allowed: boolean; operation: string; requiredRole: string };
    }>(managed);
    const reloaded = await store.getSnapshot('ws-member-governance');

    expect(invited.status).toBe(403);
    expect(invitePayload.governanceDecision).toMatchObject({
      allowed: false,
      operation: 'channel_member_invite',
      requiredRole: 'channel_admin',
    });
    expect(invitePayload.outboxItem).toMatchObject({
      kind: 'human_approval',
      sourceType: 'GovernanceDecision',
      payload: {
        requestedActionLabel: '邀请运营负责人加入频道',
        operation: 'channel_member_invite',
      },
    });
    expect(managed.status).toBe(403);
    expect(managePayload.governanceDecision).toMatchObject({
      allowed: false,
      operation: 'channel_member_manage',
      requiredRole: 'channel_admin',
    });
    expect(reloaded.channelMembers.find((member) => member.id === 'member-cs')?.role).toBe('客户场景专家');
    expect(reloaded.channelMembers.some((member) => member.name === '运营负责人')).toBe(false);
    expect(reloaded.workflowOutboxItems).toHaveLength(2);
    expect(reloaded.workflowOutboxItems.map((item) => item.sourceType)).toEqual([
      'GovernanceDecision',
      'GovernanceDecision',
    ]);
  });

  it('persists governance approval requests through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-governance-request-resource': snapshot,
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-governance-request-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const invited = await service.handle(
      jsonRequest('/api/workspaces/ws-governance-request-resource/channels/channel-sales/invitations', {
        actorId: 'member-product',
        memberName: '运营负责人',
        role: '运营协同',
      }),
    );
    const invitePayload = await readJson<{
      governanceDecision: { allowed: boolean; operation: string };
      outboxItem: { id: string; kind: string; sourceType: string };
      receipt?: { id: string; status: string };
    }>(invited);
    const resourceOutboxItems = await resourceRepository.list(
      'ws-governance-request-resource',
      'workflow_outbox_items',
    );
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-governance-request-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-governance-request-resource');

    expect(invited.status).toBe(403);
    expect(invitePayload.governanceDecision).toMatchObject({
      allowed: false,
      operation: 'channel_member_invite',
    });
    expect(invitePayload.outboxItem).toMatchObject({
      id: 'outbox-human_approval-governance-channel_member_invite-channel-sales-channel-sales',
      kind: 'human_approval',
      sourceType: 'GovernanceDecision',
    });
    expect(invitePayload.receipt).toMatchObject({
      id: 'resource-batch-governance-approval-request-outbox-human_approval-governance-channel_member_invite-channel-sales-channel-sales',
      status: 'succeeded',
    });
    expect(resourceOutboxItems.map((item) => item.id)).toContain(invitePayload.outboxItem.id);
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-governance-approval-request-outbox-human_approval-governance-channel_member_invite-channel-sales-channel-sales',
      status: 'succeeded',
    });
    expect(legacySnapshot.workflowOutboxItems).toHaveLength(0);
  });

  it('lets channel admins decide queued governance approval requests', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-member-approval': snapshot,
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:10:00.000Z' });

    const blockedInvitation = await service.handle(
      jsonRequest('/api/workspaces/ws-member-approval/channels/channel-sales/invitations', {
        actorId: 'member-product',
        memberName: '运营负责人',
        role: '运营协同',
      }),
    );
    const blockedPayload = await readJson<{
      outboxItem: { id: string };
    }>(blockedInvitation);
    const approved = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-member-approval/governance-approvals/${encodeURIComponent(
          blockedPayload.outboxItem.id,
        )}/decision`,
        {
          actorId: 'member-sales-owner',
          decision: 'approve',
        },
      ),
    );
    const approvedPayload = await readJson<{
      auditEvents: Array<{ action: string }>;
      outboxItem: { status: string; payload: Record<string, unknown> };
    }>(approved);
    const reloaded = await store.getSnapshot('ws-member-approval');

    expect(approved.status).toBe(200);
    expect(approvedPayload.outboxItem).toMatchObject({
      status: 'succeeded',
      payload: {
        approvalDecision: 'approved',
        reviewedBy: '销售负责人',
      },
    });
    expect(approvedPayload.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'channel.member_invited',
    ]);
    expect(reloaded.channelMembers.some((member) => member.name === '运营负责人')).toBe(true);
    expect(reloaded.workflowOutboxItems[0]).toMatchObject({
      status: 'succeeded',
      payload: {
        approvalDecision: 'approved',
      },
    });
  });

  it('persists governance approval decisions through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberName: '运营负责人',
          role: '运营协同',
        },
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-21T12:01:00.000Z',
    );
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-governance-resource': snapshot,
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-governance-resource', snapshot);
    await resourceRepository.upsert('ws-governance-resource', 'workflow_outbox_items', approvalItem);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-governance-resource/governance-approvals/${encodeURIComponent(approvalItem.id)}/decision`,
        {
          actorId: 'member-sales-owner',
          decision: 'approve',
        },
      ),
    );
    const payload = await readJson<{
      auditEvents: Array<{ action: string }>;
      message?: { id: string };
      outboxItem: { id: string; status: string; payload: Record<string, unknown> };
      receipt?: { id: string; status: string };
    }>(response);
    const resourceMembers = await resourceRepository.list('ws-governance-resource', 'channel_members');
    const resourceMessages = await resourceRepository.list('ws-governance-resource', 'channel_messages');
    const resourceOutboxItems = await resourceRepository.list('ws-governance-resource', 'workflow_outbox_items');
    const resourceAuditEvents = await resourceRepository.list('ws-governance-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-governance-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-governance-resource');

    expect(response.status).toBe(200);
    expect(payload.outboxItem).toMatchObject({
      id: approvalItem.id,
      status: 'succeeded',
      payload: {
        approvalDecision: 'approved',
        reviewedBy: '销售负责人',
      },
    });
    expect(payload.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_approved',
      'channel.member_invited',
    ]);
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-governance-approval-${approvalItem.id}`,
      status: 'succeeded',
    });
    expect(resourceMembers.some((member) => member.name === '运营负责人')).toBe(true);
    expect(resourceMessages.some((message) => message.id === payload.message?.id)).toBe(true);
    expect(resourceOutboxItems.find((item) => item.id === approvalItem.id)).toMatchObject({
      status: 'succeeded',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('governance.approval_approved');
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel.member_invited');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-governance-approval-${approvalItem.id}`,
      status: 'succeeded',
    });
    expect(legacySnapshot.channelMembers.some((member) => member.name === '运营负责人')).toBe(false);
    expect(legacySnapshot.workflowOutboxItems).toEqual([]);
  });

  it('persists approval release of blocked research agent runs through resource mutation batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = {
      ...buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0],
      priority: 'P1' as const,
      requiresHumanApproval: true,
      riskLevel: 'L2' as const,
    };
    const action: ActionItem = {
      id: `action-${task.id}`,
      origin: {
        channelId: idea.sourceChannelId,
        dossierId: dossier.id,
        ideaId: idea.id,
        label: `Playbook 调研 · ${idea.title}`,
        playbookId: task.playbookId,
        researchTaskId: task.id,
        skillId: task.skillId,
        sourceRefs: task.inputRefs,
        type: 'ResearchPlaybookTask',
      },
      priority: task.priority,
      riskLevel: task.riskLevel,
      status: 'NeedsHuman',
      title: `执行调研任务：${task.title}`,
    };
    const approvalItem = createActionApprovalOutboxItem(
      action,
      'AI 风险审查员',
      'approve',
      '2026-05-21T12:01:00.000Z',
      { channelId: 'channel-sales' },
    );
    const blockedAgentRun = transitionWorkflowOutboxItem(
      createResearchPlaybookTaskAgentRunOutboxItem(action, task, '2026-05-21T12:01:00.000Z'),
      'block',
      '2026-05-21T12:01:00.000Z',
      '等待人工审批后放行 Agent 调研任务',
      'manual_block',
    );
    const resourceSnapshot = {
      ...snapshot,
      actions: [action, ...snapshot.actions],
      workflowOutboxItems: [approvalItem, blockedAgentRun],
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-research-approval-release-resource': snapshot,
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-research-approval-release-resource', resourceSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-research-approval-release-resource/governance-approvals/${encodeURIComponent(
          approvalItem.id,
        )}/decision`,
        {
          actorId: 'member-sales-owner',
          decision: 'approve',
        },
      ),
    );
    const payload = await readJson<{
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceOutboxItems = await resourceRepository.list(
      'ws-research-approval-release-resource',
      'workflow_outbox_items',
    );
    const resourceActions = await resourceRepository.list('ws-research-approval-release-resource', 'actions');
    const releasedAgentRun = resourceOutboxItems.find((item) => item.id === blockedAgentRun.id);
    const snapshotAgentRun = payload.snapshot.workflowOutboxItems.find((item) => item.id === blockedAgentRun.id);

    expect(response.status).toBe(200);
    expect(snapshotAgentRun?.status).toBe('queued');
    expect(snapshotAgentRun?.blockedReason).toBeUndefined();
    expect(resourceActions.find((item) => item.id === action.id)).toMatchObject({
      status: 'Approved',
    });
    expect(releasedAgentRun?.status).toBe('queued');
    expect(releasedAgentRun?.blockedReason).toBeUndefined();
    expect(releasedAgentRun?.lastErrorMessage).toBeUndefined();
  });

  it('enforces enterprise RBAC before deciding governance approvals', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberName: '运营负责人',
          role: '运营协同',
        },
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-25T12:01:00.000Z',
    );
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-approval-channel-admin',
            principalId: 'channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-governance-rbac',
          },
          {
            id: 'rb-approval-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-governance-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-governance-rbac',
          },
          {
            id: 'rb-approval-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-governance-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-governance-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-governance-rbac': {
            ...snapshot,
            workflowOutboxItems: [approvalItem],
          },
        },
      }),
      now: () => '2026-05-25T12:10:00.000Z',
    });
    const path = `/api/workspaces/ws-governance-rbac/governance-approvals/${encodeURIComponent(
      approvalItem.id,
    )}/decision`;
    const body = {
      actorId: 'member-sales-owner',
      decision: 'approve',
    };

    const denied = await service.handle(
      jsonRequest(path, body, {
        headers: {
          'x-cognitive-os-actor': 'channel-admin',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest(path, body, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ outboxItem: { status: string } }>(allowed);
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-governance-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      `No role binding permits approval.decide on approval:${approvalItem.id}.`,
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.outboxItem.status).toBe('succeeded');
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('uses request identity as the enterprise governance approval reviewer', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:20:00.000Z');
    const approvalItem = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestPayload: {
          memberName: '运营负责人',
          role: '运营协同',
        },
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-25T12:21:00.000Z',
    );
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-governance-reviewer-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-governance-reviewer-identity',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-governance-reviewer-identity',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-governance-reviewer-identity': {
            ...snapshot,
            workflowOutboxItems: [approvalItem],
          },
        },
      }),
      now: () => '2026-05-25T12:25:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-governance-reviewer-identity/governance-approvals/${encodeURIComponent(
          approvalItem.id,
        )}/decision`,
        {
          actorId: 'member-sales-owner',
          decision: 'approve',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'workspace-admin',
          },
        },
      ),
    );
    const payload = await readJson<{ auditEvents: Array<{ actor: string }> }>(response);

    expect(response.status).toBe(200);
    expect(payload.auditEvents[0].actor).toBe('workspace-admin');
  });

  it('persists action approval decisions through governance approval resource batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const action: ActionItem = {
      id: 'action-diff-channel-sales-backend-reject',
      priority: 'P1',
      riskLevel: 'L2',
      status: 'NeedsHuman',
      title: '确认 Daily Diff：预算委员会阻塞信号显著升温',
    };
    const approvalItem = createActionApprovalOutboxItem(
      action,
      '销售负责人',
      'approve',
      '2026-05-21T12:01:00.000Z',
      { channelId: 'channel-sales' },
    );
    const seededSnapshot = {
      ...snapshot,
      actions: [action],
      workflowOutboxItems: [approvalItem],
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-action-approval-resource': seededSnapshot,
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-action-approval-resource', seededSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-action-approval-resource/governance-approvals/${encodeURIComponent(approvalItem.id)}/decision`,
        {
          actorId: 'member-sales-owner',
          decision: 'reject',
          rejectionReason: '证据仍集中在单一客户群，暂不升级跨部门专项。',
        },
      ),
    );
    const payload = await readJson<{
      auditEvents: Array<{ action: string; summary: string }>;
      outboxItem: { id: string; status: string; payload: Record<string, unknown> };
      receipt?: { id: string; status: string };
    }>(response);
    const resourceActions = await resourceRepository.list('ws-action-approval-resource', 'actions');
    const resourceOutboxItems = await resourceRepository.list(
      'ws-action-approval-resource',
      'workflow_outbox_items',
    );
    const resourceAuditEvents = await resourceRepository.list('ws-action-approval-resource', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.outboxItem).toMatchObject({
      id: approvalItem.id,
      status: 'succeeded',
      payload: {
        approvalDecision: 'rejected',
        rejectionReason: '证据仍集中在单一客户群，暂不升级跨部门专项。',
        reviewedBy: '销售负责人',
      },
    });
    expect(payload.auditEvents.map((event) => event.action)).toEqual([
      'governance.approval_rejected',
      'action.rejected',
    ]);
    expect(payload.auditEvents[1]?.summary).toContain('证据仍集中在单一客户群');
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-governance-approval-${approvalItem.id}`,
      status: 'succeeded',
    });
    expect(resourceActions.find((item) => item.id === action.id)).toMatchObject({
      status: 'Rejected',
    });
    expect(resourceOutboxItems.find((item) => item.id === approvalItem.id)).toMatchObject({
      status: 'succeeded',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['governance.approval_rejected', 'action.rejected']),
    );
  });

  it('persists knowledge callback approval decisions through resource mutation batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const interactionRecord: KnowledgeInteractionRecord = {
      id: 'knowledge-interaction-callback-conflict-budget-approval',
      direction: 'knowledge_to_cognitive_os',
      status: 'received',
      summary: '知识库发现预算委员会定义与当前 ROI 证明材料冲突。',
      channelId: 'channel-sales',
      opportunityId: 'opp-budget-roi',
      knowledgeBaseRef: 'knowledge-budget-approval',
      ontologyRefs: ['ontology:budget-approval'],
      sourceRefs: ['opportunity:opp-budget-roi'],
      createdAt: '2026-05-21T12:01:00.000Z',
      updatedAt: '2026-05-21T12:01:00.000Z',
    };
    const signal: Signal = {
      id: 'signal-knowledge-callback-callback-conflict-budget-approval',
      title: interactionRecord.summary,
      summary: interactionRecord.summary,
      signalType: 'risk',
      sourceRef: {
        type: 'knowledge_callback',
        id: 'callback-conflict-budget-approval',
      },
      channelIds: ['channel-sales'],
      evidenceRefs: interactionRecord.sourceRefs,
      ontologyRefs: interactionRecord.ontologyRefs,
      confidence: 0.86,
      heat: 0.82,
      status: 'new',
      recommendedAction: 'request_human_review',
      sensitivity: 'internal',
      permission: {
        visibility: 'channel_members',
        sourceChannelId: 'channel-sales',
        requiresSourceChannelAdminConfirmation: true,
        requiresTargetChannelAdminConfirmation: true,
      },
      tags: ['ontologyConflictDetected'],
      relatedIdeaIds: [],
      createdAt: interactionRecord.createdAt,
      updatedAt: interactionRecord.updatedAt,
    };
    const approvalItem = createKnowledgeCallbackReviewOutboxItem(
      interactionRecord,
      signal,
      '2026-05-21T12:01:00.000Z',
    );
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-knowledge-approval-resource': {
          ...snapshot,
          knowledgeInteractionRecords: [interactionRecord],
          signals: [signal],
        },
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-knowledge-approval-resource', {
      ...snapshot,
      knowledgeInteractionRecords: [interactionRecord],
      signals: [signal],
    });
    await resourceRepository.upsert('ws-knowledge-approval-resource', 'workflow_outbox_items', approvalItem);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-knowledge-approval-resource/governance-approvals/${encodeURIComponent(
          approvalItem.id,
        )}/decision`,
        {
          actorId: 'member-sales-owner',
          decision: 'approve',
        },
      ),
    );
    const payload = await readJson<{
      auditEvents: Array<{ action: string; targetType: string }>;
      outboxItem: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceInteractions = await resourceRepository.list(
      'ws-knowledge-approval-resource',
      'knowledge_interaction_records',
    );
    const resourceOutboxItems = await resourceRepository.list(
      'ws-knowledge-approval-resource',
      'workflow_outbox_items',
    );
    const resourceSignals = await resourceRepository.list('ws-knowledge-approval-resource', 'signals');

    expect(response.status).toBe(200);
    expect(payload.snapshot.knowledgeInteractionRecords[0]).toMatchObject({
      id: interactionRecord.id,
      status: 'approved',
    });
    expect(payload.auditEvents[0]).toMatchObject({
      action: 'governance.approval_approved',
      targetType: 'KnowledgeInteractionRecord',
    });
    expect(resourceInteractions.find((record) => record.id === interactionRecord.id)).toMatchObject({
      status: 'approved',
    });
    expect(resourceOutboxItems.find((item) => item.id === approvalItem.id)).toMatchObject({
      status: 'succeeded',
    });
    expect(resourceSignals.find((item) => item.id === signal.id)).toMatchObject({
      status: 'triaged',
    });
  });

  it('runs a workflow outbox batch and persists worker runs in the workspace snapshot', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-1': {
          ...snapshot,
          workflowOutboxItems: [
            createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T12:01:00.000Z'),
          ],
        },
      },
      now: () => '2026-05-21T12:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store });

    const response = await service.handle(
      jsonRequest('/api/workflow-outbox/run-batch', {
        workspaceId: 'ws-1',
      }),
    );
    const payload = await readJson<{
      run: { processedCount: number; succeededCount: number };
      summary: { succeeded: number };
    }>(response);
    const reloaded = await store.getSnapshot('ws-1');

    expect(response.status).toBe(200);
    expect(payload.run).toMatchObject({
      processedCount: 1,
      succeededCount: 1,
    });
    expect(payload.summary.succeeded).toBe(1);
    expect(reloaded.workflowOutboxItems[0].status).toBe('succeeded');
    expect(reloaded.workflowOutboxWorkerRuns).toHaveLength(1);
  });

  it('runs workflow outbox batches through the resource repository when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const queued = createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T12:01:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-outbox-resource-batch': snapshot,
      },
      now: () => '2026-05-21T12:05:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:05:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-outbox-resource-batch', snapshot);
    await resourceRepository.upsert('ws-outbox-resource-batch', 'workflow_outbox_items', queued);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workflow-outbox/run-batch', {
        triggeredBy: 'manual-resource-outbox-worker',
        workspaceId: 'ws-outbox-resource-batch',
      }),
    );
    const payload = await readJson<{
      receipt?: { id: string; status: string };
      run: { id: string; processedCount: number; succeededCount: number };
    }>(response);
    const resourceOutboxItems = await resourceRepository.list('ws-outbox-resource-batch', 'workflow_outbox_items');
    const resourceWorkerRuns = await resourceRepository.list('ws-outbox-resource-batch', 'workflow_outbox_worker_runs');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-outbox-resource-batch',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-outbox-resource-batch');

    expect(response.status).toBe(200);
    expect(payload.run).toMatchObject({
      processedCount: 1,
      succeededCount: 1,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-workflow-outbox-${payload.run.id}-ws-outbox-resource-batch`,
      status: 'succeeded',
    });
    expect(resourceOutboxItems.find((item) => item.id === queued.id)).toMatchObject({
      status: 'succeeded',
      completedAt: '2026-05-21T12:05:00.000Z',
    });
    expect(resourceWorkerRuns[0]).toMatchObject({
      id: payload.run.id,
      triggeredBy: 'manual-resource-outbox-worker',
    });
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-workflow-outbox-${payload.run.id}-ws-outbox-resource-batch`,
      status: 'succeeded',
    });
    expect(legacySnapshot.workflowOutboxItems).toEqual([]);
    expect(legacySnapshot.workflowOutboxWorkerRuns).toEqual([]);
  });

  it('replays a dead-letter workflow outbox item through the operations endpoint and records audit', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const deadLetterItem: WorkflowOutboxItem = {
      id: 'outbox-dead-letter-replay',
      kind: 'project_handoff',
      sourceId: 'pkg-replay',
      sourceType: 'ProjectInitiationPackage',
      targetSystem: 'project-management-system',
      status: 'dead_letter',
      summary: '推送 Jira 立项包失败',
      payload: {
        projectPackageId: 'pkg-replay',
      },
      idempotencyKey: 'project_handoff:pkg-replay',
      attempts: 3,
      maxAttempts: 3,
      createdAt: '2026-05-21T12:00:00.000Z',
      updatedAt: '2026-05-21T12:04:00.000Z',
      deadLetteredAt: '2026-05-21T12:04:00.000Z',
      lastErrorMessage: 'Jira 403',
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 403',
      },
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-outbox-replay', snapshot);
    await resourceRepository.upsert('ws-outbox-replay', 'workflow_outbox_items', deadLetterItem);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-outbox-replay-admin',
            principalId: 'ops-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-outbox-replay',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-outbox-replay',
          },
        ],
      },
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-outbox-replay': snapshot,
        },
      }),
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workflow-outbox/outbox-dead-letter-replay/retry', {
        reason: 'Jira 权限已修复',
        workspaceId: 'ws-outbox-replay',
      }, {
        headers: {
          'x-cognitive-os-actor': 'ops-admin',
        },
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      item: WorkflowOutboxItem;
    }>(response);
    const outboxRows = await resourceRepository.list('ws-outbox-replay', 'workflow_outbox_items');
    const auditRows = await resourceRepository.list('ws-outbox-replay', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.item).toMatchObject({
      attempts: 0,
      id: 'outbox-dead-letter-replay',
      previousStatus: 'dead_letter',
      replayCount: 1,
      replayedAt: '2026-05-21T12:10:00.000Z',
      replayedBy: 'ops-admin',
      replayReason: 'Jira 权限已修复',
      status: 'queued',
    });
    expect(payload.item.deadLetteredAt).toBeUndefined();
    expect(payload.item.blockedReason).toBeUndefined();
    expect(payload.auditEvent).toMatchObject({
      action: 'workflow_outbox.item_replayed',
      actor: 'ops-admin',
      targetId: 'outbox-dead-letter-replay',
      targetType: 'operations',
    });
    expect(outboxRows.find((item) => item.id === 'outbox-dead-letter-replay')).toMatchObject({
      status: 'queued',
      replayedBy: 'ops-admin',
    });
    expect(auditRows.find((event) => event.id === payload.auditEvent.id)).toMatchObject({
      action: 'workflow_outbox.item_replayed',
      actor: 'ops-admin',
    });
  });

  it('replays a failed Channel Workflow external receipt and restores the run to waiting state', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const failedExternalReceipt: WorkflowOutboxItem = {
      id: 'workflow-external-receipt-replay',
      attempts: 1,
      blockedReason: {
        code: 'external_dependency',
        message: 'OntoCore rejected payload shape',
        operatorAction: 'Fix payload mapping and replay the external receipt.',
      },
      completedAt: '2026-06-11T10:12:00.000Z',
      createdAt: '2026-06-11T10:09:00.000Z',
      idempotencyKey: 'route:ontocore:replay',
      kind: 'external_action',
      lastErrorMessage: 'OntoCore rejected payload shape',
      maxAttempts: 3,
      payload: {
        channelId: 'channel-sales',
        operation: 'submit_action_intent',
        routeId: 'route-ontocore-action',
        workflowDraftId: 'draft-channel-workflow-replay',
        workflowStepLabel: '提交 OntoCore 动作意图',
        workflowRunId: 'run-channel-workflow-replay',
      },
      sourceId: 'run-channel-workflow-replay',
      sourceType: 'ChannelWorkflowRun',
      status: 'failed',
      summary: 'Workflow Agent 外部动作意图等待 ontocore 回执。',
      targetSystem: 'ontocore',
      updatedAt: '2026-06-11T10:12:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-external-replay': {
          ...snapshot,
          channelWorkflowRuns: [
            {
              actorId: 'member-sales-owner',
              channelId: 'channel-sales',
              completedAt: '2026-06-11T10:12:00.000Z',
              draftId: 'draft-channel-workflow-replay',
              failureReason: 'OntoCore rejected payload shape',
              id: 'run-channel-workflow-replay',
              retryAvailable: false,
              retryCount: 0,
              sourceRefs: ['channel:channel-sales', 'channel-workflow-run:run-channel-workflow-replay'],
              startedAt: '2026-06-11T10:06:00.000Z',
              status: 'workflow_error',
              stepResults: [
                {
                  completedAt: '2026-06-11T10:07:00.000Z',
                  status: 'complete',
                  step: '调用 Agent：市场分析 Agent',
                },
                {
                  completedAt: '2026-06-11T10:09:00.000Z',
                  status: 'complete',
                  step: '路由 Agent 输出',
                },
                {
                  error: 'OntoCore rejected payload shape',
                  status: 'workflow_error',
                  step: '提交 OntoCore 动作意图',
                },
              ],
              title: '外部动作回执重放',
              trigger: '从链接启动',
            },
          ],
          workflowOutboxItems: [failedExternalReceipt],
        },
      },
      now: () => '2026-06-11T10:20:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-11T10:20:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workflow-outbox/workflow-external-receipt-replay/retry', {
        reason: 'OntoCore payload mapping fixed',
        workspaceId: 'ws-channel-workflow-external-replay',
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      item: WorkflowOutboxItem;
      workflowRun?: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-external-replay');

    expect(response.status).toBe(200);
    expect(payload.item).toMatchObject({
      id: 'workflow-external-receipt-replay',
      previousStatus: 'failed',
      replayCount: 1,
      replayReason: 'OntoCore payload mapping fixed',
      status: 'queued',
    });
    expect(payload.workflowRun?.completedAt).toBeUndefined();
    expect(payload.workflowRun?.failureReason).toBeUndefined();
    expect(payload.workflowRun).toMatchObject({
      id: 'run-channel-workflow-replay',
      status: 'in_progress',
      stepResults: [
        expect.objectContaining({ status: 'complete', step: '调用 Agent：市场分析 Agent' }),
        expect.objectContaining({ status: 'complete', step: '路由 Agent 输出' }),
        expect.objectContaining({ status: 'waiting_external_receipt', step: '提交 OntoCore 动作意图' }),
      ],
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      restoredWorkflowRunId: 'run-channel-workflow-replay',
      restoredWorkflowRunStatus: 'in_progress',
    });
    expect(persisted.workflowOutboxItems[0]).toEqual(payload.item);
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.workflowRun);
  });

  it('replays a dead-letter connector job through the operations endpoint and records audit', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const deadLetterJob: ProjectManagementConnectorJob = {
      id: 'connector-job-jira-dead-letter',
      requestId: 'connector-request-jira-replay',
      adapterPayloadId: 'handoff-payload-jira-replay',
      targetSystem: 'jira',
      status: 'dead_letter',
      attempt: 3,
      maxAttempts: 3,
      idempotencyKey: 'jira:handoff-payload-jira-replay',
      queuedAt: '2026-05-21T12:00:00.000Z',
      updatedAt: '2026-05-21T12:05:00.000Z',
      deadLetteredAt: '2026-05-21T12:05:00.000Z',
      retryable: false,
      lastErrorCode: 'JIRA_FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失 assignee',
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 字段映射缺失 assignee',
      },
      receipt: {
        id: 'receipt-jira-dead-letter',
        adapterPayloadId: 'handoff-payload-jira-replay',
        attempt: 3,
        errorCode: 'JIRA_FIELD_MAPPING_INVALID',
        errorMessage: 'Jira 字段映射缺失 assignee',
        externalDocumentIds: [],
        externalItemIds: [],
        idempotencyKey: 'jira:handoff-payload-jira-replay',
        requestId: 'connector-request-jira-replay',
        status: 'failed',
        submittedAt: '2026-05-21T12:05:00.000Z',
        targetSystem: 'jira',
      },
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:15:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-connector-replay', snapshot);
    await resourceRepository.upsert('ws-connector-replay', 'connector_jobs', deadLetterJob);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-connector-replay-admin',
            principalId: 'ops-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-connector-replay',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-connector-replay',
          },
        ],
      },
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-connector-replay': snapshot,
        },
      }),
      now: () => '2026-05-21T12:15:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/connector-jobs/connector-job-jira-dead-letter/retry', {
        reason: 'Jira 字段映射已修复',
        workspaceId: 'ws-connector-replay',
      }, {
        headers: {
          'x-cognitive-os-actor': 'ops-admin',
        },
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      job: ProjectManagementConnectorJob;
    }>(response);
    const connectorJobs = await resourceRepository.list('ws-connector-replay', 'connector_jobs');
    const auditRows = await resourceRepository.list('ws-connector-replay', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.job).toMatchObject({
      attempt: 1,
      id: 'connector-job-jira-dead-letter',
      previousStatus: 'dead_letter',
      replayCount: 1,
      replayedAt: '2026-05-21T12:15:00.000Z',
      replayedBy: 'ops-admin',
      replayReason: 'Jira 字段映射已修复',
      retryable: false,
      status: 'queued',
    });
    expect(payload.job.deadLetteredAt).toBeUndefined();
    expect(payload.job.blockedReason).toBeUndefined();
    expect(payload.job.lastErrorCode).toBeUndefined();
    expect(payload.job.receipt).toMatchObject({
      id: 'receipt-jira-dead-letter',
      status: 'failed',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'connector.job_replayed',
      actor: 'ops-admin',
      targetId: 'connector-job-jira-dead-letter',
      targetType: 'ProjectManagementConnectorJob',
    });
    expect(connectorJobs.find((job) => job.id === 'connector-job-jira-dead-letter')).toMatchObject({
      status: 'queued',
      replayedBy: 'ops-admin',
    });
    expect(auditRows.find((event) => event.id === payload.auditEvent.id)).toMatchObject({
      action: 'connector.job_replayed',
      actor: 'ops-admin',
    });
  });

  it('records connector remediation and replays the job through the workspace command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const deadLetterJob: ProjectManagementConnectorJob = {
      id: 'connector-job-jira-remediation',
      requestId: 'connector-request-jira-remediation',
      adapterPayloadId: 'handoff-payload-jira-remediation',
      targetSystem: 'jira',
      status: 'dead_letter',
      attempt: 3,
      maxAttempts: 3,
      idempotencyKey: 'jira:handoff-payload-jira-remediation',
      queuedAt: '2026-05-21T12:00:00.000Z',
      updatedAt: '2026-05-21T12:05:00.000Z',
      deadLetteredAt: '2026-05-21T12:05:00.000Z',
      retryable: false,
      lastErrorCode: 'JIRA_FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失 assignee',
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 字段映射缺失 assignee',
      },
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-connector-remediation', snapshot);
    await resourceRepository.upsert('ws-connector-remediation', 'connector_jobs', deadLetterJob);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-connector-remediation-admin',
            principalId: 'ops-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-connector-remediation',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-connector-remediation',
          },
        ],
      },
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-connector-remediation': snapshot,
        },
      }),
      now: () => '2026-05-21T12:20:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-connector-remediation/connector-jobs/connector-job-jira-remediation/remediation',
        {
          mode: 'resolve_and_replay',
          reason: 'Jira 字段映射已修复',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'ops-admin',
          },
        },
      ),
    );
    const payload = await readJson<{
      auditEvents: AuditEvent[];
      job: ProjectManagementConnectorJob;
      record: { id: string; jobId: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const remediationRows = await resourceRepository.list(
      'ws-connector-remediation',
      'connector_remediation_records',
    );
    const connectorJobs = await resourceRepository.list('ws-connector-remediation', 'connector_jobs');
    const auditRows = await resourceRepository.list('ws-connector-remediation', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.record).toMatchObject({
      jobId: 'connector-job-jira-remediation',
      status: 'replayed',
    });
    expect(payload.job).toMatchObject({
      previousStatus: 'dead_letter',
      replayedBy: 'ops-admin',
      replayReason: 'Jira 字段映射已修复',
      status: 'queued',
    });
    expect(payload.auditEvents.map((event) => event.action)).toEqual([
      'connector.remediation_resolved',
      'connector.remediation_replayed',
      'connector.job_replayed',
    ]);
    expect(remediationRows).toHaveLength(1);
    expect(remediationRows[0]).toMatchObject({
      id: payload.record.id,
      status: 'replayed',
      targetSystem: 'jira',
    });
    expect(connectorJobs.find((job) => job.id === 'connector-job-jira-remediation')).toMatchObject({
      status: 'queued',
      replayedBy: 'ops-admin',
    });
    expect(auditRows.map((event) => event.action)).toEqual(
      expect.arrayContaining([
        'connector.remediation_resolved',
        'connector.remediation_replayed',
        'connector.job_replayed',
      ]),
    );
    expect(payload.snapshot.connectorRemediationRecords).toHaveLength(1);
  });

  it('resolves connector remediation through the workspace command endpoint without replaying the job', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const deadLetterJob: ProjectManagementConnectorJob = {
      id: 'connector-job-jira-reconcile-only',
      requestId: 'connector-request-jira-reconcile-only',
      adapterPayloadId: 'handoff-payload-jira-reconcile-only',
      targetSystem: 'jira',
      status: 'dead_letter',
      attempt: 3,
      maxAttempts: 3,
      idempotencyKey: 'jira:handoff-payload-jira-reconcile-only',
      queuedAt: '2026-05-21T12:00:00.000Z',
      updatedAt: '2026-05-21T12:05:00.000Z',
      deadLetteredAt: '2026-05-21T12:05:00.000Z',
      retryable: false,
      lastErrorCode: 'JIRA_IDEMPOTENCY_CONFLICT',
      lastErrorMessage: 'Jira issue 已存在，需要人工核对 receipt',
      blockedReason: {
        code: 'idempotency_conflict',
        message: 'Jira issue 已存在，需要人工核对 receipt',
      },
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:25:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-connector-remediation-resolve', snapshot);
    await resourceRepository.upsert('ws-connector-remediation-resolve', 'connector_jobs', deadLetterJob);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-connector-remediation-resolve-admin',
            principalId: 'ops-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-connector-remediation-resolve',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-connector-remediation-resolve',
          },
        ],
      },
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-connector-remediation-resolve': snapshot,
        },
      }),
      now: () => '2026-05-21T12:25:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-connector-remediation-resolve/connector-jobs/connector-job-jira-reconcile-only/remediation',
        {
          mode: 'resolve',
          reason: '已在 Jira 侧人工核对 issue，无需重放',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'ops-admin',
          },
        },
      ),
    );
    const payload = await readJson<{
      auditEvents: AuditEvent[];
      job?: ProjectManagementConnectorJob;
      record: { id: string; jobId: string; status: string; replayTriggered?: boolean };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const remediationRows = await resourceRepository.list(
      'ws-connector-remediation-resolve',
      'connector_remediation_records',
    );
    const connectorJobs = await resourceRepository.list('ws-connector-remediation-resolve', 'connector_jobs');

    expect(response.status).toBe(200);
    expect(payload.record).toMatchObject({
      jobId: 'connector-job-jira-reconcile-only',
      replayTriggered: false,
      status: 'resolved',
    });
    expect(payload.job).toBeUndefined();
    expect(payload.auditEvents.map((event) => event.action)).toEqual(['connector.remediation_resolved']);
    expect(remediationRows).toHaveLength(1);
    expect(connectorJobs.find((job) => job.id === 'connector-job-jira-reconcile-only')).toMatchObject({
      status: 'dead_letter',
    });
  });

  it('runs the backend worker cycle across selected workspaces', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-worker-a': {
          ...snapshot,
          workflowOutboxItems: [
            createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T12:01:00.000Z'),
          ],
        },
        'ws-worker-b': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:05:00.000Z' });

    const response = await service.handle(
      jsonRequest('/api/backend-worker/run-cycle', {
        triggeredBy: 'ops-scheduler',
        workspaceIds: ['ws-worker-a', 'ws-worker-b'],
      }),
    );
    const payload = await readJson<{
      triggeredBy: string;
      workspaceCount: number;
      outboxProcessedCount: number;
      workspaceResults: Array<{ workspaceId: string; outboxProcessedCount: number }>;
    }>(response);
    const reloaded = await store.getSnapshot('ws-worker-a');

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      triggeredBy: 'ops-scheduler',
      workspaceCount: 2,
      outboxProcessedCount: 1,
    });
    expect(payload.workspaceResults).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          workspaceId: 'ws-worker-a',
          outboxProcessedCount: 1,
        }),
        expect.objectContaining({
          workspaceId: 'ws-worker-b',
          outboxProcessedCount: 0,
        }),
      ]),
    );
    expect(reloaded.workflowOutboxItems[0]).toMatchObject({
      status: 'succeeded',
    });
    expect(reloaded.workflowOutboxWorkerRuns[0]).toMatchObject({
      triggeredBy: 'ops-scheduler',
    });
  });

  it('lists backend worker cycle history for a workspace', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-worker-history': {
          ...snapshot,
          backendWorkerCycles: [
            {
              id: 'backend-worker-cycle-history',
              triggeredBy: 'ops-scheduler',
              startedAt: '2026-05-21T12:05:00.000Z',
              completedAt: '2026-05-21T12:05:00.000Z',
              workspaceCount: 1,
              outboxProcessedCount: 2,
              connectorProcessedCount: 1,
              connectorSucceededCount: 1,
              connectorFailedCount: 0,
              workspaceResults: [
                {
                  workspaceId: 'ws-worker-history',
                  outboxProcessedCount: 2,
                  connectorProcessedCount: 1,
                  connectorSucceededCount: 1,
                  connectorFailedCount: 0,
                },
              ],
            },
          ],
        },
      },
    });
    const service = createCognitiveOsBackendService({ store });

    const response = await service.handle(jsonRequest('/api/backend-worker/cycles?workspaceId=ws-worker-history'));
    const payload = await readJson<Array<{ id: string; outboxProcessedCount: number }>>(response);

    expect(response.status).toBe(200);
    expect(payload).toEqual([
      expect.objectContaining({
        id: 'backend-worker-cycle-history',
        outboxProcessedCount: 2,
      }),
    ]);
  });

  it('rejects invalid backend worker workspace scopes', async () => {
    const service = createCognitiveOsBackendService();

    const response = await service.handle(
      jsonRequest('/api/backend-worker/run-cycle', {
        workspaceIds: 'ws-worker-a',
      }),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(400);
    expect(payload.error).toContain('workspaceIds');
  });

  it('runs a queued generic connector job through the real HTTP adapter and persists the receipt', async () => {
    const endpoint = await startProjectEndpoint();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'generic'));
    const job = buildProjectManagementConnectorJob(request);
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-1': {
          ...snapshot,
          connectorJobs: {
            'idea-roi:generic': job,
          },
          connectorRequests: {
            'idea-roi:generic': request,
          },
        },
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      genericConnector: {
        endpointUrl: endpoint.endpointUrl,
        authToken: 'backend-token',
      },
    });

    const response = await service.handle(
      jsonRequest(`/api/connector-jobs/${job.id}/run`, {
        workspaceId: 'ws-1',
      }),
    );
    const payload = await readJson<{
      job: { status: string; receipt?: { externalProjectId?: string } };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const reloaded = await store.getSnapshot('ws-1');

    expect(response.status).toBe(200);
    expect(endpoint.received).toHaveLength(1);
    expect(payload.job).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'remote-project-from-backend',
      },
    });
    expect(reloaded.connectorJobs['idea-roi:generic']).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'remote-project-from-backend',
      },
    });
    expect(payload.snapshot.handoffStatuses['idea-roi:generic']).toBe('sent');
    expect(payload.snapshot.ideas.find((item) => item.id === 'idea-roi')).toMatchObject({
      status: 'In Production',
    });
    expect(reloaded.ideas.find((item) => item.id === 'idea-roi')).toMatchObject({
      status: 'In Production',
    });
    expect(reloaded.auditEvents[0]).toMatchObject({
      action: 'connector.job_succeeded',
      targetId: job.id,
    });
  });

  it('persists connector job run results through resource mutation batches when configured', async () => {
    const endpoint = await startProjectEndpoint();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'generic'));
    const job = buildProjectManagementConnectorJob(request);
    const workspaceSnapshot = {
      ...snapshot,
      connectorJobs: {
        'idea-roi:generic': job,
      },
      connectorRequests: {
        'idea-roi:generic': request,
      },
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-connector-resource': workspaceSnapshot,
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-connector-resource', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      genericConnector: {
        endpointUrl: endpoint.endpointUrl,
        authToken: 'backend-token',
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(`/api/connector-jobs/${job.id}/run`, {
        workspaceId: 'ws-connector-resource',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; id: string; targetId: string };
      job: { id: string; status: string; receipt?: { externalProjectId?: string } };
      resourceReceipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceConnectorJobs = await resourceRepository.list('ws-connector-resource', 'connector_jobs');
    const resourceIdeas = await resourceRepository.list('ws-connector-resource', 'ideas');
    const resourceAuditEvents = await resourceRepository.list('ws-connector-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-connector-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-connector-resource');

    expect(response.status).toBe(200);
    expect(payload.job).toMatchObject({
      id: job.id,
      status: 'succeeded',
      receipt: {
        externalProjectId: 'remote-project-from-backend',
      },
    });
    expect(payload.snapshot.handoffStatuses['idea-roi:generic']).toBe('sent');
    expect(payload.snapshot.ideas.find((item) => item.id === idea.id)).toMatchObject({
      status: 'In Production',
    });
    expect(payload.resourceReceipt).toMatchObject({
      id: `resource-batch-connector-job-run-${job.id}`,
      status: 'succeeded',
    });
    expect(resourceConnectorJobs.find((item) => item.id === job.id)).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'remote-project-from-backend',
      },
    });
    expect(resourceIdeas.find((item) => item.id === idea.id)).toMatchObject({
      status: 'In Production',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('connector.job_succeeded');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-connector-job-run-${job.id}`,
      status: 'succeeded',
    });
    expect(legacySnapshot.connectorJobs['idea-roi:generic']).toMatchObject({
      status: 'queued',
    });
    expect(legacySnapshot.ideas.find((item) => item.id === idea.id)?.status).toBe(idea.status);
    expect(legacySnapshot.auditEvents.some((event) => event.id === payload.auditEvent.id)).toBe(false);
  });

  it('receives project management status callbacks and persists production progress', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const job = buildProjectManagementConnectorJob(request);
    const workspaceSnapshot = {
      ...snapshot,
      connectorJobs: {
        'idea-roi:plane': job,
      },
      connectorRequests: {
        'idea-roi:plane': request,
      },
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-project-status-callback': workspaceSnapshot,
      },
      now: () => '2026-05-24T09:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T09:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-project-status-callback', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-24T09:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-project-status-callback/commands/project-management-status-callback', {
        actor: 'plane-webhook',
        callback: {
          id: 'pm-status-idea-roi-1',
          targetSystem: 'plane',
          projectPackageId: projectPackage.packageId,
          externalProjectId: 'plane-project-roi',
          status: 'needs_review',
          summary: 'Plane 已完成上线任务，进入复盘。',
          occurredAt: '2026-05-24T09:10:00.000Z',
          externalItemStatuses: [
            {
              externalKey: workOrders[0].taskId,
              externalId: 'plane-item-1',
              status: 'done',
            },
          ],
          externalDocumentIds: [
            {
              externalKey: handoff.documents[0].externalKey,
              externalId: 'plane-page-1',
            },
          ],
        },
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      idempotentReplay?: boolean;
      receipt: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceConnectorJobs = await resourceRepository.list('ws-project-status-callback', 'connector_jobs');
    const resourceWorkOrders = await resourceRepository.list('ws-project-status-callback', 'production_work_orders');
    const resourceIdeas = await resourceRepository.list('ws-project-status-callback', 'ideas');
    const resourceAuditEvents = await resourceRepository.list('ws-project-status-callback', 'audit_events');
    const workerOperations = await service.handle(
      jsonRequest('/api/workspaces/ws-project-status-callback/worker-operations'),
    );
    const workerOperationsPayload = await readJson<{
      auditEvents: Array<{ action: string }>;
      productionWorkOrders: Array<{ id: string; status: string }>;
    }>(workerOperations);

    expect(response.status).toBe(200);
    expect(payload.idempotentReplay).toBeUndefined();
    expect(payload.auditEvent).toMatchObject({
      action: 'project_management.status_callback_received',
      targetId: job.id,
    });
    expect(payload.snapshot.connectorJobs['idea-roi:plane']).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'plane-project-roi',
      },
    });
    expect(payload.snapshot.workOrderOverrides[workOrders[0].id]).toMatchObject({
      status: 'completed',
    });
    expect(payload.snapshot.handoffStatuses['idea-roi:plane']).toBe('sent');
    expect(resourceConnectorJobs.find((item) => item.id === job.id)).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'plane-project-roi',
      },
    });
    expect(resourceWorkOrders.find((item) => item.id === workOrders[0].id)).toMatchObject({
      status: 'completed',
    });
    expect(resourceIdeas.find((item) => item.id === idea.id)).toMatchObject({
      status: 'In Production',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain(
      'project_management.status_callback_received',
    );
    expect(workerOperationsPayload.auditEvents.map((event) => event.action)).toContain(
      'project_management.status_callback_received',
    );
    expect(workerOperationsPayload.productionWorkOrders.find((item) => item.id === workOrders[0].id)).toMatchObject({
      status: 'completed',
    });
  });

  it('receives Jira issue webhook relay payloads and persists production progress', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'jira'));
    const job = buildProjectManagementConnectorJob(request);
    const workspaceSnapshot = {
      ...snapshot,
      connectorJobs: {
        'idea-roi:jira': job,
      },
      connectorRequests: {
        'idea-roi:jira': request,
      },
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T09:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-jira-webhook-relay', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-24T09:20:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-jira-webhook-relay/connectors/jira/webhooks/issues', {
        actor: 'jira-webhook-relay',
        externalProjectId: 'COPS-1',
        payload: {
          issue: {
            fields: {
              customfield_12000: workOrders[0].taskId,
              status: {
                statusCategory: {
                  name: 'Done',
                },
              },
              updated: '2026-05-24T09:19:30.000Z',
            },
            key: 'COPS-5',
          },
          timestamp: Date.parse('2026-05-24T09:20:00.000Z'),
          webhookEvent: 'jira:issue_updated',
        },
        projectPackageId: projectPackage.packageId,
        sourceIdField: 'customfield_12000',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; actor: string };
      callback: { id: string; targetSystem: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.callback).toMatchObject({
      id: 'jira-status-COPS-5-2026-05-24T09-19-30-000Z',
      targetSystem: 'jira',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'project_management.status_callback_received',
      actor: 'jira-webhook-relay',
    });
    expect(Object.values(payload.snapshot.connectorJobs).find((item) => item.id === job.id)).toMatchObject({
      receipt: {
        externalItemIds: [
          {
            externalId: 'COPS-5',
            externalKey: workOrders[0].taskId,
          },
        ],
      },
      status: 'succeeded',
    });
    expect(payload.snapshot.workOrderOverrides[workOrders[0].id]).toMatchObject({
      status: 'completed',
    });
  });

  it('requires the configured Jira webhook secret for Jira issue webhook relay payloads', async () => {
    const timestamp = '2026-05-24T09:20:00.000Z';
    const body = JSON.stringify({
      externalProjectId: 'COPS-1',
      payload: {
        issue: {
          fields: {
            status: {
              statusCategory: {
                name: 'Done',
              },
            },
            updated: '2026-05-24T09:19:30.000Z',
          },
          key: 'COPS-5',
        },
      },
      projectPackageId: 'pip-idea-roi',
    });
    const service = createCognitiveOsBackendService({
      jiraConnector: {
        webhookSecret: 'jira-webhook-secret',
      },
      now: () => timestamp,
    });

    const rejected = await service.handle(
      new Request('http://localhost/api/workspaces/ws-jira-signed/connectors/jira/webhooks/issues', {
        body,
        headers: {
          'content-type': 'application/json',
          [knowledgeCallbackSignatureHeader]: 'v1=invalid',
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        method: 'POST',
      }),
    );
    const accepted = await service.handle(
      new Request('http://localhost/api/workspaces/ws-jira-signed/connectors/jira/webhooks/issues', {
        body,
        headers: {
          'content-type': 'application/json',
          [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
            body,
            secret: 'jira-webhook-secret',
            timestamp,
          }),
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        method: 'POST',
      }),
    );
    const rejectedPayload = await readJson<{ errorCode: string }>(rejected);

    expect(rejected.status).toBe(401);
    expect(rejectedPayload.errorCode).toBe('SIGNATURE_INVALID');
    expect(accepted.status).toBe(200);
  });

  it('receives GitHub merge webhooks, verifies signatures, and triggers AgentHub executions', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T09:30:00.000Z');
    const requests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-github-trigger': snapshot,
      },
      now: () => '2026-06-18T09:30:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-06-18T09:30:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-github-trigger', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ executionId: 'exec-agenthub-123' }), {
            headers: { 'content-type': 'application/json' },
            status: 201,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      githubWebhookSecret: 'github-secret',
      now: () => '2026-06-18T09:30:00.000Z',
      resourceRepository,
      store,
    });
    const body = JSON.stringify({
      channelId: 'channel-sales',
      workspaceId: 'ws-github-trigger',
      payload: {
        action: 'closed',
        pull_request: {
          merged: true,
          number: 123,
          title: 'ROI evidence chain uplift',
        },
        repository: {
          full_name: 'acme/signalhub',
        },
      },
    });

    const response = await service.handle(
      new Request('http://localhost/api/webhooks/github', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-github-delivery': 'delivery-123',
          'x-github-event': 'pull_request',
          'x-hub-signature-256': createRawWebhookSignature({
            body,
            prefix: 'sha256=',
            secret: 'github-secret',
          }),
        },
        body,
      }),
    );
    const payload = await readJson<{
      agentRun: { inputRefs: string[]; status: string };
      mode: string;
      outboxItem: { id: string; idempotencyKey: string; status: string; targetSystem: string };
      receipt: { status: string };
      trigger: { certaintyLevel: string; sourceEvent: { type: string } };
    }>(response);
    const runs = await resourceRepository.list('ws-github-trigger', 'agent_runtime_runs');
    const outboxItems = await resourceRepository.list('ws-github-trigger', 'workflow_outbox_items');

    expect(response.status).toBe(200);
    expect(payload.mode).toBe('agenthub');
    expect(payload.trigger).toMatchObject({
      certaintyLevel: 'high',
      sourceEvent: {
        type: 'code_merged',
      },
    });
    expect(requests).toEqual([
      expect.objectContaining({
        body: expect.objectContaining({
          channelId: 'channel-sales',
          input: expect.objectContaining({
            certaintyLevel: 'high',
            sourceEvent: expect.objectContaining({
              sourceSystem: 'github',
              type: 'code_merged',
            }),
          }),
        }),
        headers: expect.any(Headers),
        url: 'https://agenthub.example.com/api/executions',
      }),
    ]);
    expect(requests[0]?.headers.get('authorization')).toBe('Bearer agenthub-jwt');
    expect(requests[0]?.headers.get('idempotency-key')).toBe(
      'agenthub-execution:ws-github-trigger:channel-sales:github:pr-123:high',
    );
    expect(payload.outboxItem).toMatchObject({
      idempotencyKey: 'agenthub-execution:ws-github-trigger:channel-sales:github:pr-123:high',
      status: 'succeeded',
      targetSystem: 'agenthub',
    });
    expect(runs[0]).toMatchObject({
      status: 'queued',
      channelId: 'channel-sales',
    });
    expect(runs[0]?.inputRefs).toEqual(expect.arrayContaining(['agenthub-execution:exec-agenthub-123']));
    expect(outboxItems[0]).toMatchObject({
      id: payload.outboxItem.id,
      status: 'succeeded',
      targetSystem: 'agenthub',
    });
  });

  it('triggers AgentHub executions from fixed channel agent slash messages', async () => {
    const now = '2026-06-20T10:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot(now);
    const requests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-message-trigger': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-message-trigger', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ executionId: 'exec-agenthub-message-trigger' }), {
            headers: { 'content-type': 'application/json' },
            status: 201,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agenthub-message-trigger/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '/agent 请根据这个线程总结预算委员会需要的 ROI 证据缺口。',
      }),
    );
    const payload = await readJson<{
      agentHubTrigger?: { executionId?: string; mode?: string };
      message: { id: string };
    }>(response);
    const runs = await resourceRepository.list('ws-agenthub-message-trigger', 'agent_runtime_runs');
    const outboxItems = await resourceRepository.list('ws-agenthub-message-trigger', 'workflow_outbox_items');

    expect(response.status).toBe(200);
    expect(payload.agentHubTrigger).toMatchObject({
      executionId: 'exec-agenthub-message-trigger',
      mode: 'agenthub',
    });
    expect(requests).toEqual([
      expect.objectContaining({
        body: expect.objectContaining({
          agentId: 'agenthub-agent-default-channel-sales',
          channelId: 'channel-sales',
          requesterId: 'member-sales-owner',
          workspaceId: 'ws-agenthub-message-trigger',
          input: expect.objectContaining({
            message: '请根据这个线程总结预算委员会需要的 ROI 证据缺口。',
            scopeContext: expect.objectContaining({
              channelId: 'channel-sales',
              rootMessageId: payload.message.id,
              source: 'signalhub.slash_command',
              workspaceId: 'ws-agenthub-message-trigger',
            }),
            sourceEvent: expect.objectContaining({
              sourceId: payload.message.id,
              sourceSystem: 'signalhub',
              type: 'conversation_insight',
            }),
          }),
        }),
        headers: expect.any(Headers),
        url: 'https://agenthub.example.com/api/executions',
      }),
    ]);
    expect((requests[0]?.body as { input?: { history?: Array<{ content: string }> } }).input?.history).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ content: '/agent 请根据这个线程总结预算委员会需要的 ROI 证据缺口。' }),
      ]),
    );
    expect(requests[0]?.headers.get('idempotency-key')).toBe(
      `agenthub-execution:ws-agenthub-message-trigger:channel-sales:signalhub:${payload.message.id}:medium`,
    );
    expect(runs[0]).toMatchObject({
      channelId: 'channel-sales',
      inputRefs: expect.arrayContaining([
        'agenthub-execution:exec-agenthub-message-trigger',
        `channel-message:${payload.message.id}`,
      ]),
      requestedBy: 'member-sales-owner',
      status: 'queued',
    });
    expect(outboxItems[0]).toMatchObject({
      idempotencyKey: `agenthub-execution:ws-agenthub-message-trigger:channel-sales:signalhub:${payload.message.id}:medium`,
      status: 'succeeded',
      targetSystem: 'agenthub',
    });
  });

  it('uses the channel managed agent binding for AgentHub message triggers', async () => {
    const now = '2026-06-20T10:02:00.000Z';
    const snapshot: CognitiveOsSnapshot = {
      ...createInitialCognitiveOsSnapshot(now),
      managedAgents: [
        {
          id: 'agent-channel-sales-roi',
          mode: '协作',
          name: 'AI 专家同事',
          responsibility: '在销售增长频道分析预算委员会 ROI 证据缺口。',
          scope: 'channel:channel-sales',
          source: 'external',
          status: 'active',
          templateName: '专家同事',
        },
      ],
    };
    const requests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-bound-agent-trigger': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-bound-agent-trigger', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ executionId: 'exec-agenthub-bound-agent' }), {
            headers: { 'content-type': 'application/json' },
            status: 201,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agenthub-bound-agent-trigger/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '/agent 帮我分析这个频道的 ROI 证据链缺口。',
      }),
    );
    const payload = await readJson<{
      agentHubTrigger?: { executionId?: string; mode?: string };
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.agentHubTrigger).toMatchObject({
      executionId: 'exec-agenthub-bound-agent',
      mode: 'agenthub',
    });
    expect(requests[0]?.body).toMatchObject({
      agentId: 'agent-channel-sales-roi',
      input: expect.objectContaining({
        message: '帮我分析这个频道的 ROI 证据链缺口。',
      }),
    });
  });

  it('triggers AgentHub executions from selected message shortcuts', async () => {
    const now = '2026-06-20T10:03:00.000Z';
    const baseSnapshot = createInitialCognitiveOsSnapshot(now);
    const selectedMessage = baseSnapshot.channelMessages.find((message) => message.id === 'message-sales-1');
    expect(selectedMessage).toBeDefined();
    const snapshot: CognitiveOsSnapshot = {
      ...baseSnapshot,
      channelMessages: baseSnapshot.channelMessages.map((message) =>
        message.id === 'message-sales-1'
          ? {
              ...message,
              attachments: [
                {
                  createdAt: now,
                  id: 'attachment-message-sales-1-roi-notes',
                  kind: 'file',
                  mimeType: 'application/pdf',
                  name: 'roi-approval-notes.pdf',
                  size: 18742,
                  sourceRefs: ['channel-message:message-sales-1'],
                  uploaderId: 'member-sales-owner',
                  uploaderName: '销售负责人',
                  url: 'https://signalhub.example.com/files/roi-approval-notes.pdf',
                },
              ],
            }
          : message,
      ),
    };
    const requests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-message-shortcut': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-message-shortcut', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ executionId: 'exec-agenthub-message-shortcut' }), {
            headers: { 'content-type': 'application/json' },
            status: 201,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-agenthub-message-shortcut/channels/channel-sales/messages/message-sales-1/agenthub-executions',
        {
          actorId: 'member-sales-owner',
          prompt: '请基于这条消息给出预算委员会下一步证据补强建议。',
        },
      ),
    );
    const payload = await readJson<{
      agentHubTrigger?: { executionId?: string; mode?: string };
    }>(response);
    const runs = await resourceRepository.list('ws-agenthub-message-shortcut', 'agent_runtime_runs');

    expect(response.status).toBe(200);
    expect(payload.agentHubTrigger).toMatchObject({
      executionId: 'exec-agenthub-message-shortcut',
      mode: 'agenthub',
    });
    expect(requests).toEqual([
      expect.objectContaining({
        body: expect.objectContaining({
          agentId: 'agenthub-agent-default-channel-sales',
          channelId: 'channel-sales',
          requesterId: 'member-sales-owner',
          workspaceId: 'ws-agenthub-message-shortcut',
          input: expect.objectContaining({
            attachments: [
              {
                name: 'roi-approval-notes.pdf',
                url: 'https://signalhub.example.com/files/roi-approval-notes.pdf',
              },
            ],
            injectedContext: expect.arrayContaining([
              expect.objectContaining({
                content: selectedMessage?.content,
                metadata: expect.objectContaining({
                  attachmentIds: ['attachment-message-sales-1-roi-notes'],
                  authorId: 'member-sales-owner',
                  channelId: 'channel-sales',
                  messageId: 'message-sales-1',
                }),
                source: 'signalhub_assets',
                sourceId: 'channel-message:message-sales-1',
                sourceRef: 'channel-message:message-sales-1',
                title: 'Selected channel message',
                type: 'message',
              }),
            ]),
            message: '请基于这条消息给出预算委员会下一步证据补强建议。',
            scopeContext: expect.objectContaining({
              channelId: 'channel-sales',
              rootMessageId: 'message-sales-1',
              selectedMessageId: 'message-sales-1',
              source: 'signalhub.message_shortcut',
              workspaceId: 'ws-agenthub-message-shortcut',
            }),
            sourceEvent: expect.objectContaining({
              sourceId: expect.stringMatching(
                /^message-shortcut:message-sales-1:member-sales-owner:[a-f0-9]{16}$/,
              ),
              sourceSystem: 'signalhub',
              type: 'conversation_insight',
            }),
          }),
        }),
        headers: expect.any(Headers),
        url: 'https://agenthub.example.com/api/executions',
      }),
    ]);
    expect(requests[0]?.headers.get('idempotency-key')).toMatch(
      /^agenthub-execution:ws-agenthub-message-shortcut:channel-sales:signalhub:message-shortcut:message-sales-1:member-sales-owner:[a-f0-9]{16}:medium$/,
    );
    expect(runs[0]).toMatchObject({
      channelId: 'channel-sales',
      inputRefs: expect.arrayContaining([
        'agenthub-execution:exec-agenthub-message-shortcut',
        'channel-message:message-sales-1',
      ]),
      requestedBy: 'member-sales-owner',
      status: 'queued',
    });
  });

  it('triggers AgentHub executions from fixed channel agent mentions', async () => {
    const now = '2026-06-20T10:05:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot(now);
    const requests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-mention-trigger': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-mention-trigger', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ executionId: 'exec-agenthub-mention-trigger' }), {
            headers: { 'content-type': 'application/json' },
            status: 201,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agenthub-mention-trigger/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '@Agent 请把预算委员会材料缺口压缩成三条行动。',
      }),
    );
    const payload = await readJson<{
      agentHubTrigger?: { executionId?: string; mode?: string };
      message: { id: string };
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.agentHubTrigger).toMatchObject({
      executionId: 'exec-agenthub-mention-trigger',
      mode: 'agenthub',
    });
    expect(requests[0]?.body).toMatchObject({
      requesterId: 'member-sales-owner',
      input: expect.objectContaining({
        message: '请把预算委员会材料缺口压缩成三条行动。',
        scopeContext: expect.objectContaining({
          rootMessageId: payload.message.id,
          source: 'signalhub.app_mention',
        }),
      }),
    });
  });

  it('persists retryable AgentHub outbound failures without completing the local run', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T09:30:00.000Z');
    const requests: Array<{ headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-github-agenthub-retry': snapshot,
      },
      now: () => '2026-06-18T09:30:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-06-18T09:30:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-github-agenthub-retry', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ error: 'temporarily unavailable' }), {
            headers: { 'content-type': 'application/json' },
            status: 503,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      now: () => '2026-06-18T09:30:00.000Z',
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/webhooks/github', {
        channelId: 'channel-sales',
        workspaceId: 'ws-github-agenthub-retry',
        payload: {
          action: 'closed',
          pull_request: {
            merged: true,
            number: 503,
            title: 'Retry AgentHub execution',
          },
          repository: {
            full_name: 'acme/signalhub',
          },
        },
      }, {
        headers: {
          'x-github-delivery': 'delivery-503',
          'x-github-event': 'pull_request',
        },
      }),
    );
    const payload = await readJson<{
      agentRun: { error?: string; inputRefs: string[]; status: string };
      outboxItem: { attempts: number; nextAttemptAt?: string; status: string };
      retryable: boolean;
    }>(response);
    const runs = await resourceRepository.list('ws-github-agenthub-retry', 'agent_runtime_runs');
    const outboxItems = await resourceRepository.list('ws-github-agenthub-retry', 'workflow_outbox_items');

    expect(response.status).toBe(502);
    expect(payload.retryable).toBe(true);
    expect(payload.agentRun).toMatchObject({
      error: 'AgentHub execution request failed with HTTP 503.',
      status: 'queued',
    });
    expect(payload.agentRun.inputRefs).toEqual(expect.arrayContaining(['agenthub-http-status:503', 'agenthub-retryable:true']));
    expect(payload.outboxItem).toMatchObject({
      attempts: 1,
      nextAttemptAt: '2026-06-18T09:35:00.000Z',
      status: 'failed',
    });
    expect(requests).toHaveLength(1);
    expect(requests[0]?.headers.get('idempotency-key')).toBe(
      'agenthub-execution:ws-github-agenthub-retry:channel-sales:github:pr-503:high',
    );
    expect(runs[0]).toMatchObject(payload.agentRun);
    expect(outboxItems[0]).toMatchObject(payload.outboxItem);
  });

  it('dead-letters permanent AgentHub outbound authorization failures', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T09:30:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-github-agenthub-dead-letter': snapshot,
      },
      now: () => '2026-06-18T09:30:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-06-18T09:30:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-github-agenthub-dead-letter', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async () =>
          new Response(JSON.stringify({ error: 'unauthorized' }), {
            headers: { 'content-type': 'application/json' },
            status: 401,
          }),
        serviceJwt: 'expired-agenthub-jwt',
      },
      now: () => '2026-06-18T09:30:00.000Z',
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/webhooks/github', {
        channelId: 'channel-sales',
        workspaceId: 'ws-github-agenthub-dead-letter',
        payload: {
          action: 'closed',
          pull_request: {
            merged: true,
            number: 401,
            title: 'Dead-letter AgentHub execution',
          },
          repository: {
            full_name: 'acme/signalhub',
          },
        },
      }, {
        headers: {
          'x-github-delivery': 'delivery-401',
          'x-github-event': 'pull_request',
        },
      }),
    );
    const payload = await readJson<{
      agentRun: { completedAt?: string; error?: string; status: string };
      outboxItem: { attempts: number; blockedReason?: { code: string }; deadLetteredAt?: string; status: string };
      retryable: boolean;
    }>(response);
    const runs = await resourceRepository.list('ws-github-agenthub-dead-letter', 'agent_runtime_runs');
    const outboxItems = await resourceRepository.list('ws-github-agenthub-dead-letter', 'workflow_outbox_items');

    expect(response.status).toBe(502);
    expect(payload.retryable).toBe(false);
    expect(payload.agentRun).toMatchObject({
      completedAt: '2026-06-18T09:30:00.000Z',
      error: 'AgentHub execution request failed with HTTP 401.',
      status: 'failed',
    });
    expect(payload.outboxItem).toMatchObject({
      attempts: 1,
      blockedReason: { code: 'max_attempts_exceeded' },
      deadLetteredAt: '2026-06-18T09:30:00.000Z',
      status: 'dead_letter',
    });
    expect(runs[0]).toMatchObject(payload.agentRun);
    expect(outboxItems[0]).toMatchObject(payload.outboxItem);
  });

  it('receives AgentHub execution webhooks and routes completed output back into the channel', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T09:40:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-webhook': snapshot,
      },
      now: () => '2026-06-18T09:40:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-06-18T09:40:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-agenthub-webhook', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        webhookSecret: 'agenthub-secret',
      },
      now: () => '2026-06-18T09:40:00.000Z',
      resourceRepository,
      store,
    });
    const body = JSON.stringify({
      data: {
        agentId: 'agent-roi',
        channelId: 'channel-sales',
        executionId: 'exec-agenthub-456',
        orgId: 'ws-agenthub-webhook',
        output: {
          citations: ['github:pull_request:123'],
          text: '请把 ROI 证据链补齐到预算审批文档，并补一条反证样本。',
        },
        status: 'completed',
      },
      event: 'execution.status_changed',
      id: 'evt-agenthub-456',
      timestamp: '2026-06-18T09:40:00.000Z',
    });

    const response = await service.handle(
      new Request('http://localhost/api/webhooks/agenthub', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-agenthub-signature': createRawWebhookSignature({
            body,
            prefix: 'v1=',
            secret: 'agenthub-secret',
          }),
        },
        body,
      }),
    );
    const payload = await readJson<{
      receipt: { status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      status: string;
    }>(response);
    const messages = await resourceRepository.list('ws-agenthub-webhook', 'channel_messages');
    const runs = await resourceRepository.list('ws-agenthub-webhook', 'agent_runtime_runs');

    expect(response.status).toBe(200);
    expect(payload.status).toBe('completed');
    expect(messages.find((message) => message.id === 'message-agenthub-evt-agenthub-456')).toMatchObject({
      channelId: 'channel-sales',
      content: expect.stringContaining('ROI 证据链'),
    });
    expect(runs.find((run) => run.id === 'agent-run-agenthub-exec-agenthub-456')).toMatchObject({
      status: 'succeeded',
      channelId: 'channel-sales',
    });
  });

  it('receives AgentHub paused webhooks and exposes a human confirmation channel action', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T09:45:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-paused': snapshot,
      },
      now: () => '2026-06-18T09:45:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-06-18T09:45:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-agenthub-paused', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        webhookSecret: 'agenthub-secret',
      },
      now: () => '2026-06-18T09:45:00.000Z',
      resourceRepository,
      store,
    });
    const body = JSON.stringify({
      data: {
        agentId: 'agent-roi',
        channelId: 'channel-sales',
        executionId: 'exec-agenthub-789',
        orgId: 'ws-agenthub-paused',
        output: {
          citations: ['jira:issue:ROI-42'],
          text: '需要销售负责人确认是否把 ROI 证据链写入预算审批文档。',
        },
        status: 'paused_for_human',
      },
      event: 'execution.status_changed',
      id: 'evt-agenthub-paused',
      timestamp: '2026-06-18T09:45:00.000Z',
    });

    const response = await service.handle(
      new Request('http://localhost/api/webhooks/agenthub', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-agenthub-signature': createRawWebhookSignature({
            body,
            prefix: 'v1=',
            secret: 'agenthub-secret',
          }),
        },
        body,
      }),
    );
    const messages = await resourceRepository.list('ws-agenthub-paused', 'channel_messages');
    const runs = await resourceRepository.list('ws-agenthub-paused', 'agent_runtime_runs');

    expect(response.status).toBe(200);
    expect(messages.find((message) => message.id === 'message-agenthub-evt-agenthub-paused')).toMatchObject({
      channelId: 'channel-sales',
      content: expect.stringContaining('等待人工确认'),
      workflowActions: [
        {
          description: 'AgentHub 执行已暂停，需要在 AgentHub 或对应治理流中完成人工确认。',
          kind: 'human_input',
          label: '人工确认',
          statusLabel: '等待人工确认',
          value: 'exec-agenthub-789',
          variant: 'primary',
        },
      ],
    });
    expect(runs.find((run) => run.id === 'agent-run-agenthub-exec-agenthub-789')).toMatchObject({
      approvalStatus: 'pending',
      channelId: 'channel-sales',
      status: 'blocked',
    });
  });

  it('receives AgentHub reply webhooks and renders them as threaded message cards', async () => {
    const now = '2026-06-20T09:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot(now);
    const rootMessage = snapshot.channelMessages.find((message) => message.channelId === 'channel-sales');
    if (!rootMessage) {
      throw new Error('Expected a channel-sales root message fixture.');
    }
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-replied': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-replied', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        webhookSecret: 'agenthub-secret',
      },
      now: () => now,
      resourceRepository,
      store,
    });
    const body = JSON.stringify({
      data: {
        actions: [
          {
            description: '把 AgentHub 回复写入频道文档。',
            id: 'write-canvas-block',
            kind: 'workflow_action',
            label: '写入文档',
            value: 'signalhub:write_canvas_block',
            variant: 'secondary',
          },
        ],
        agentId: 'agent-roi',
        channelId: 'channel-sales',
        citations: [
          {
            excerpt: '预算委员会需要一页可转述 ROI 材料。',
            sourceRef: `channel-message:${rootMessage.id}`,
            title: '预算材料消息',
          },
          {
            title: '外部研究',
            url: 'https://agenthub.example.com/citations/roi',
          },
        ],
        executionId: 'exec-agenthub-reply',
        orgId: 'ws-agenthub-replied',
        rootMessageId: rootMessage.id,
        status: 'completed',
        text: '预算委员会材料缺口主要是可复述 ROI 证据和反证处理。',
        threadId: 'thread-sales-roi',
      },
      event: 'execution.replied',
      id: 'evt-agenthub-replied',
      idempotencyKey: 'evt-agenthub-replied',
      timestamp: now,
    });

    const response = await service.handle(
      new Request('http://localhost/api/webhooks/agenthub', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-agenthub-signature': createRawWebhookSignature({
            body,
            prefix: 'v1=',
            secret: 'agenthub-secret',
          }),
        },
        body,
      }),
    );
    const payload = await readJson<{
      event: string;
      receipt: { status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const messages = await resourceRepository.list('ws-agenthub-replied', 'channel_messages');
    const runs = await resourceRepository.list('ws-agenthub-replied', 'agent_runtime_runs');
    const replyMessage = messages.find((message) => message.id === 'message-agenthub-evt-agenthub-replied');

    expect(response.status).toBe(200);
    expect(payload.event).toBe('execution.replied');
    expect(replyMessage).toMatchObject({
      authorKind: 'ai',
      channelId: 'channel-sales',
      content: expect.stringContaining('预算委员会材料缺口'),
      kind: 'ai_insight',
      replyToMessageId: rootMessage.id,
      sourceRefs: expect.arrayContaining([
        'agenthub:event:evt-agenthub-replied',
        'agenthub:execution:exec-agenthub-reply',
        `channel-message:${rootMessage.id}`,
        'https://agenthub.example.com/citations/roi',
      ]),
      workflowActions: [
        {
          description: '把 AgentHub 回复写入频道文档。',
          kind: 'workflow_action',
          label: '写入文档',
          value: 'signalhub:write_canvas_block',
          variant: 'secondary',
        },
      ],
    });
    expect(runs.find((run) => run.id === 'agent-run-agenthub-exec-agenthub-reply')).toMatchObject({
      channelId: 'channel-sales',
      outputRefs: [replyMessage?.id],
      outputSummary: '预算委员会材料缺口主要是可复述 ROI 证据和反证处理。',
      status: 'succeeded',
    });
  });

  it('triggers AgentHub follow-up executions from replies under AgentHub cards', async () => {
    const now = '2026-06-20T10:10:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot(now);
    const rootMessage = snapshot.channelMessages.find((message) => message.channelId === 'channel-sales');
    if (!rootMessage) {
      throw new Error('Expected a channel-sales root message fixture.');
    }
    const requests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-followup': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-followup', snapshot);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ executionId: 'exec-agenthub-followup-next' }), {
            headers: { 'content-type': 'application/json' },
            status: 201,
          });
        },
        serviceJwt: 'agenthub-jwt',
        webhookSecret: 'agenthub-secret',
      },
      now: () => now,
      resourceRepository,
      store,
    });
    const webhookBody = JSON.stringify({
      data: {
        agentId: 'agent-roi',
        channelId: 'channel-sales',
        citations: [
          {
            sourceRef: `channel-message:${rootMessage.id}`,
            title: '预算材料消息',
          },
        ],
        executionId: 'exec-agenthub-followup-root',
        orgId: 'ws-agenthub-followup',
        rootMessageId: rootMessage.id,
        status: 'completed',
        text: '预算委员会材料缺口主要是可复述 ROI 证据和反证处理。',
        threadId: 'thread-sales-roi',
      },
      event: 'execution.replied',
      id: 'evt-agenthub-followup-root',
      timestamp: now,
    });
    const webhookResponse = await service.handle(
      new Request('http://localhost/api/webhooks/agenthub', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-agenthub-signature': createRawWebhookSignature({
            body: webhookBody,
            prefix: 'v1=',
            secret: 'agenthub-secret',
          }),
        },
        body: webhookBody,
      }),
    );
    const cardMessages = await resourceRepository.list('ws-agenthub-followup', 'channel_messages');
    const agentHubCard = cardMessages.find((message) => message.id === 'message-agenthub-evt-agenthub-followup-root');
    if (!agentHubCard) {
      throw new Error('Expected AgentHub reply card message.');
    }

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agenthub-followup/channels/channel-sales/messages', {
        actorId: 'member-sales-owner',
        content: '请把上面的结论压缩成三条可执行行动。',
        replyToMessageId: agentHubCard.id,
      }),
    );
    const payload = await readJson<{
      agentHubTrigger?: { executionId?: string; mode?: string };
      message: { id: string };
    }>(response);
    const requestBody = requests[0]?.body as {
      input?: {
        history?: Array<{ content: string; role?: string }>;
        injectedContext?: Array<{ sourceRef?: string; type?: string }>;
        message?: string;
        scopeContext?: Record<string, string>;
      };
    };

    expect(webhookResponse.status).toBe(200);
    expect(response.status).toBe(200);
    expect(payload.agentHubTrigger).toMatchObject({
      executionId: 'exec-agenthub-followup-next',
      mode: 'agenthub',
    });
    expect(requests[0]).toEqual(expect.objectContaining({
      headers: expect.any(Headers),
      url: 'https://agenthub.example.com/api/executions',
    }));
    expect(requestBody.input).toMatchObject({
      message: '请把上面的结论压缩成三条可执行行动。',
      scopeContext: expect.objectContaining({
        channelId: 'channel-sales',
        parentMessageId: agentHubCard.id,
        previousExecutionId: 'exec-agenthub-followup-root',
        rootMessageId: rootMessage.id,
        source: 'signalhub.thread_followup',
        workspaceId: 'ws-agenthub-followup',
      }),
    });
    expect(requestBody.input?.history).toEqual(expect.arrayContaining([
      expect.objectContaining({
        content: expect.stringContaining('预算委员会材料缺口'),
        role: 'assistant',
      }),
    ]));
    expect(requestBody.input?.history).not.toEqual(expect.arrayContaining([
      expect.objectContaining({ content: '请把上面的结论压缩成三条可执行行动。' }),
    ]));
    expect(requestBody.input?.injectedContext).toEqual(expect.arrayContaining([
      expect.objectContaining({
        sourceRef: 'agenthub-execution:exec-agenthub-followup-root',
        type: 'agent_execution',
      }),
    ]));
    expect(requests[0]?.headers.get('idempotency-key')).toBe(
      `agenthub-execution:ws-agenthub-followup:channel-sales:signalhub:${payload.message.id}:medium`,
    );
  });

  it('passes AgentHub HITL approvals back without completing the local run', async () => {
    const now = '2026-06-18T09:48:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot(now);
    const run: AgentRuntimeRun = {
      id: 'agent-run-agenthub-hitl',
      actor: 'agent-roi',
      approvalStatus: 'pending',
      channelId: 'channel-sales',
      inputRefs: ['agenthub-execution:exec-agenthub-hitl'],
      outputRefs: ['message-agenthub-paused-hitl'],
      outputSummary: '需要销售负责人确认是否把 ROI 证据链写入预算审批文档。',
      requestedBy: 'agenthub',
      riskLevel: 'L2',
      startedAt: now,
      status: 'blocked',
      taskKind: 'discussion_intervention',
    };
    const requests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-hitl': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-hitl', snapshot);
    await resourceRepository.upsert('ws-agenthub-hitl', 'agent_runtime_runs', run);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ accepted: true, status: 'queued' }), {
            headers: { 'content-type': 'application/json' },
            status: 202,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agenthub-hitl/agenthub/executions/exec-agenthub-hitl/human-input', {
        actorId: 'member-sales-owner',
        comment: '确认写入预算审批文档。',
        decision: 'approve',
      }),
    );
    const payload = await readJson<{
      agentHubReceipt: { responseStatus: number };
      agentRun: AgentRuntimeRun;
      auditEvent: AuditEvent;
      idempotentReplay?: boolean;
      receipt: { idempotencyKey: string; status: string };
    }>(response);
    const runs = await resourceRepository.list('ws-agenthub-hitl', 'agent_runtime_runs');
    const auditEvents = await resourceRepository.list('ws-agenthub-hitl', 'audit_events');

    expect(response.status).toBe(200);
    expect(requests).toEqual([
      expect.objectContaining({
        body: expect.objectContaining({
          actorId: 'member-sales-owner',
          comment: '确认写入预算审批文档。',
          decision: 'approve',
        }),
        url: 'https://agenthub.example.com/api/executions/exec-agenthub-hitl/human-input',
      }),
    ]);
    expect(requests[0]?.headers.get('authorization')).toBe('Bearer agenthub-jwt');
    expect(requests[0]?.headers.get('idempotency-key')).toBe(
      'agenthub-hitl:ws-agenthub-hitl:exec-agenthub-hitl:member-sales-owner:approve',
    );
    expect(payload.agentHubReceipt).toMatchObject({ responseStatus: 202 });
    expect(payload.agentRun).toMatchObject({
      approvalStatus: 'approved',
      channelId: 'channel-sales',
      status: 'blocked',
    });
    expect(runs.find((candidate) => candidate.id === run.id)).toMatchObject({
      approvalStatus: 'approved',
      inputRefs: expect.arrayContaining(['agenthub-hitl-passback:approve']),
      status: 'blocked',
    });
    expect(auditEvents.find((event) => event.id === payload.auditEvent.id)).toMatchObject({
      action: 'agent.human_input_submitted',
      actor: 'member-sales-owner',
      targetId: 'exec-agenthub-hitl',
    });
    expect(payload.receipt).toMatchObject({
      idempotencyKey: 'resource-batch:agenthub-hitl:ws-agenthub-hitl:exec-agenthub-hitl:member-sales-owner:approve',
      status: 'succeeded',
    });
  });

  it('replays duplicate AgentHub HITL approvals without calling AgentHub again', async () => {
    const now = '2026-06-18T09:49:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot(now);
    const run: AgentRuntimeRun = {
      id: 'agent-run-agenthub-hitl-replay',
      actor: 'agent-roi',
      approvalStatus: 'pending',
      channelId: 'channel-sales',
      inputRefs: ['agenthub-execution:exec-agenthub-hitl-replay'],
      outputRefs: [],
      requestedBy: 'agenthub',
      riskLevel: 'L2',
      startedAt: now,
      status: 'blocked',
      taskKind: 'discussion_intervention',
    };
    const requests: unknown[] = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-hitl-replay': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-hitl-replay', snapshot);
    await resourceRepository.upsert('ws-agenthub-hitl-replay', 'agent_runtime_runs', run);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input) => {
          requests.push(input);

          return new Response(JSON.stringify({ accepted: true }), {
            headers: { 'content-type': 'application/json' },
            status: 202,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
    });
    const requestBody = {
      actorId: 'member-sales-owner',
      comment: '确认继续。',
      decision: 'approve',
    };

    const first = await service.handle(
      jsonRequest('/api/workspaces/ws-agenthub-hitl-replay/agenthub/executions/exec-agenthub-hitl-replay/human-input', requestBody),
    );
    const second = await service.handle(
      jsonRequest('/api/workspaces/ws-agenthub-hitl-replay/agenthub/executions/exec-agenthub-hitl-replay/human-input', requestBody),
    );
    const secondPayload = await readJson<{ idempotentReplay?: boolean; receipt: { replayCount?: number } }>(second);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(requests).toHaveLength(1);
    expect(secondPayload.idempotentReplay).toBe(true);
    expect(secondPayload.receipt.replayCount).toBe(1);
  });

  it('rejects AgentHub HITL decisions from actors outside the run channel', async () => {
    const now = '2026-06-18T09:49:30.000Z';
    const snapshot = createInitialCognitiveOsSnapshot(now);
    const run: AgentRuntimeRun = {
      id: 'agent-run-agenthub-hitl-denied',
      actor: 'agent-roi',
      approvalStatus: 'pending',
      channelId: 'channel-sales',
      inputRefs: ['agenthub-execution:exec-agenthub-hitl-denied'],
      outputRefs: [],
      requestedBy: 'agenthub',
      riskLevel: 'L2',
      startedAt: now,
      status: 'blocked',
      taskKind: 'discussion_intervention',
    };
    const requests: unknown[] = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-hitl-denied': snapshot,
      },
      now: () => now,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await resourceRepository.seedWorkspace('ws-agenthub-hitl-denied', snapshot);
    await resourceRepository.upsert('ws-agenthub-hitl-denied', 'agent_runtime_runs', run);
    const service = createCognitiveOsBackendService({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input) => {
          requests.push(input);

          return new Response(JSON.stringify({ accepted: true }), {
            headers: { 'content-type': 'application/json' },
            status: 202,
          });
        },
        serviceJwt: 'agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agenthub-hitl-denied/agenthub/executions/exec-agenthub-hitl-denied/human-input', {
        actorId: 'member-not-in-sales',
        decision: 'approve',
      }),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(403);
    expect(payload.error).toBe('Only channel members can submit AgentHub HITL decisions.');
    expect(requests).toHaveLength(0);
  });

  it('receives Jira webhooks and falls back to the local agent facade when AgentHub is not configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T09:50:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-jira-trigger': snapshot,
      },
      now: () => '2026-06-18T09:50:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-06-18T09:50:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-jira-trigger', snapshot);
    const service = createCognitiveOsBackendService({
      jiraConnector: {
        webhookSecret: 'jira-secret',
      },
      now: () => '2026-06-18T09:50:00.000Z',
      resourceRepository,
      store,
    });
    const body = JSON.stringify({
      channelId: 'channel-sales',
      workspaceId: 'ws-jira-trigger',
      payload: {
        issue: {
          fields: {
            issuetype: {
              name: 'Story',
            },
            summary: '预算审批链路补齐 ROI 证据要求',
          },
          key: 'ROI-42',
        },
        webhookEvent: 'jira:issue_created',
      },
    });

    const response = await service.handle(
      new Request('http://localhost/api/webhooks/jira', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-jira-signature': createRawWebhookSignature({
            body,
            secret: 'jira-secret',
          }),
        },
        body,
      }),
    );
    const payload = await readJson<{
      createdMessages?: Array<{ channelId: string }>;
      mode: string;
    }>(response);
    const runs = await resourceRepository.list('ws-jira-trigger', 'agent_runtime_runs');

    expect(response.status).toBe(200);
    expect(payload.mode).toBe('local_fallback');
    expect(payload.createdMessages?.[0]).toMatchObject({
      channelId: 'channel-sales',
    });
    expect(runs[0]).toMatchObject({
      status: 'succeeded',
      channelId: 'channel-sales',
    });
    expect(runs[0]?.inputRefs).toEqual(expect.arrayContaining(['certainty:medium', 'jira:issue:ROI-42']));
  });

  it('records Jira status polling runs as connector sync audit events', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T10:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T10:30:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-jira-polling-run', snapshot);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            allowedActions: ['connector.sync_callback'],
            id: 'rb-jira-polling-service',
            principalId: 'svc-jira-poller',
            principalType: 'service_account',
            role: 'external_service',
            scope: {
              id: 'ws-jira-polling-run',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-jira-polling-run',
          },
        ],
      },
      projectManagementCallbackSharedSecret: 'pm-secret',
      resourceRepository,
      now: () => '2026-05-25T10:30:00.000Z',
    });
    const body = JSON.stringify({
      actor: 'spoofed-user',
      callbackCount: 1,
      externalProjectId: 'COPS-1',
      failedCount: 0,
      lastSyncAt: '2026-05-25T09:00:00.000Z',
      nextSyncAt: '2026-05-25T10:20:00.000Z',
      projectPackageId: 'pip-idea-roi',
      succeededCount: 1,
    });
    const timestamp = '2026-05-25T10:30:00.000Z';

    const response = await service.handle(
      new Request('http://localhost/api/workspaces/ws-jira-polling-run/connectors/jira/status-polling-runs', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-cognitive-os-service-account-id': 'svc-jira-poller',
          [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
            body,
            secret: 'pm-secret',
            timestamp,
          }),
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        body,
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; actor: string; metadata: Record<string, unknown>; targetId: string };
    }>(response);
    const resourceAuditEvents = await resourceRepository.list('ws-jira-polling-run', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.auditEvent).toMatchObject({
      action: 'project_management.status_polling_run',
      actor: 'svc-jira-poller',
      targetId: 'jira-status-polling:pip-idea-roi',
      metadata: {
        callbackCount: 1,
        failedCount: 0,
        lastSyncAt: '2026-05-25T09:00:00.000Z',
        nextSyncAt: '2026-05-25T10:20:00.000Z',
        projectPackageId: 'pip-idea-roi',
        succeededCount: 1,
      },
    });
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['enterprise.permission_allowed', 'project_management.status_polling_run']),
    );
  });

  it('enforces enterprise service-account RBAC for project management status callbacks', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const job = buildProjectManagementConnectorJob(request);
    const callback = {
      id: 'pm-status-rbac-idea-roi-1',
      targetSystem: 'plane' as const,
      projectPackageId: projectPackage.packageId,
      externalProjectId: 'plane-project-roi',
      status: 'needs_review' as const,
      summary: 'Plane 已完成上线任务，进入复盘。',
      occurredAt: '2026-05-24T09:10:00.000Z',
      externalItemStatuses: [],
      externalDocumentIds: [],
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            allowedActions: ['connector.sync_callback'],
            id: 'rb-plane-service',
            principalId: 'svc-plane',
            principalType: 'service_account',
            role: 'external_service',
            scope: {
              id: 'ws-project-status-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-project-status-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-project-status-rbac': {
            ...snapshot,
            connectorJobs: {
              'idea-roi:plane': job,
            },
            connectorRequests: {
              'idea-roi:plane': request,
            },
            projectStatuses: {
              ...snapshot.projectStatuses,
              [idea.id]: 'approved',
            },
          },
        },
      }),
      now: () => '2026-05-24T09:10:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-project-status-rbac/commands/project-management-status-callback', {
        actor: 'user-not-plane-service',
        actorType: 'user',
        callback,
      }),
    );
    const allowed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-project-status-rbac/commands/project-management-status-callback',
        {
          actor: 'spoofed-plane-actor',
          callback,
        },
        {
          headers: {
            'x-cognitive-os-service-account-id': 'svc-plane',
          },
        },
      ),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{
      auditEvent: { actor: string };
      snapshot: { connectorJobs: Record<string, { status: string }> };
    }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits connector.sync_callback on connector:plane.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.auditEvent.actor).toBe('svc-plane');
    expect(allowedPayload.snapshot.connectorJobs['idea-roi:plane']).toMatchObject({
      status: 'succeeded',
    });
  });

  it('returns a computed worker operations overview for project status callback SLA', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const request = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(buildProjectHandoffPayload(projectPackage, pipeline), 'plane'),
    );
    const acceptedJob = {
      ...runProjectManagementConnectorJob(
        buildProjectManagementConnectorJob(request),
        request,
        'connector-worker',
      ).item,
      updatedAt: '2026-05-22T08:00:00.000Z',
    };
    const validationAction: ActionItem = {
      id: 'action-experiment-validation-dossier-idea-roi-1',
      origin: {
        channelId: idea.sourceChannelId,
        dossierId: 'validation-dossier-idea-roi',
        experimentId: 'experiment-validation-dossier-idea-roi-1',
        ideaId: idea.id,
        label: `验证实验 · ${idea.title}`,
        sourceRefs: ['idea:idea-roi', 'validation-experiment:experiment-validation-dossier-idea-roi-1'],
        type: 'ValidationExperiment',
      },
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
      title: '运行验证实验：验证假设：销售能稳定记录审批结果',
    };
    const queuedOutbox: WorkflowOutboxItem = {
      id: 'outbox-project-handoff-worker-telemetry',
      attempts: 1,
      createdAt: '2026-05-24T08:50:00.000Z',
      idempotencyKey: 'project-handoff:idea-roi',
      kind: 'project_handoff',
      maxAttempts: 3,
      payload: {},
      sourceId: projectPackage.packageId,
      sourceType: 'ProjectInitiationPackage',
      status: 'queued',
      summary: '推送 Jira 立项包',
      targetSystem: 'project-management-system',
      updatedAt: '2026-05-24T08:50:00.000Z',
    };
    const deadLetterOutbox: WorkflowOutboxItem = {
      ...queuedOutbox,
      id: 'outbox-knowledge-sync-dead-letter',
      deadLetteredAt: '2026-05-24T09:00:00.000Z',
      idempotencyKey: 'knowledge-sync:idea-roi',
      kind: 'knowledge_sync',
      lastErrorMessage: '知识平台回调签名错误',
      sourceType: 'KnowledgeInteractionRecord',
      status: 'dead_letter',
      summary: '同步知识交互记录',
      targetSystem: 'external-knowledge-base',
    };
    const staleWorkerRun: WorkflowOutboxWorkerRun = {
      id: 'worker-run-stale',
      auditTrail: [],
      blockedCount: 0,
      completedAt: '2026-05-24T08:55:00.000Z',
      failedCount: 0,
      heartbeatAt: '2026-05-24T08:55:00.000Z',
      itemResults: [],
      leaseExpiresAt: '2026-05-24T09:00:00.000Z',
      processedCount: 0,
      queueDepthAtEnd: 2,
      queueDepthAtStart: 3,
      startedAt: '2026-05-24T08:55:00.000Z',
      status: 'idle',
      succeededCount: 0,
      triggeredBy: 'manual-resource-outbox-worker',
      workerId: 'outbox-worker-a',
    };
    const connectorRemediationRecord = {
      actor: 'ops-admin',
      adapterPayloadId: acceptedJob.adapterPayloadId,
      auditEventIds: ['audit-connector-remediation-started-worker-overview'],
      createdAt: '2026-05-24T09:05:00.000Z',
      errorClassLabel: '外部暂态',
      errorCode: 'PLANE_503',
      id: 'connector-remediation-worker-overview',
      jobId: acceptedJob.id,
      reason: 'Plane 暂态错误，等待运营处理',
      remediationDetail: '观察外部项目系统健康度，保留 receipt 并重试 connector job。',
      remediationKind: 'retry_external' as const,
      remediationLabel: '重试外部系统',
      status: 'started' as const,
      targetSystem: 'plane' as const,
      updatedAt: '2026-05-24T09:05:00.000Z',
    };
    const workflowRun: ChannelWorkflowRun = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      draftId: 'workflow-draft-operator-escalation',
      id: 'workflow-run-operator-waiting-receipt',
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', 'workflow-draft:workflow-draft-operator-escalation'],
      startedAt: '2026-05-24T09:04:00.000Z',
      status: 'in_progress',
      stepResults: [
        {
          status: 'waiting_external_receipt',
          step: 'Create Jira issue',
        },
      ],
      title: 'Renewal risk escalation',
      trigger: 'Emoji reaction',
    };
    const workspaceSnapshot = {
      ...snapshot,
      actions: [validationAction, ...snapshot.actions],
      channelWorkflowRuns: [workflowRun],
      connectorRemediationRecords: [connectorRemediationRecord],
      connectorJobs: {
        'idea-roi:plane': acceptedJob,
      },
      connectorRequests: {
        'idea-roi:plane': request,
      },
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
      workflowOutboxItems: [queuedOutbox, deadLetterOutbox],
      workflowOutboxWorkerRuns: [staleWorkerRun],
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T09:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-worker-operations-overview', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-worker-operations-overview': workspaceSnapshot,
        },
      }),
      now: () => '2026-05-24T09:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-worker-operations-overview/worker-operations'),
    );
    const payload = await readJson<{
      overview?: {
        failureSignals: Array<{ id: string; source: string }>;
        health: string;
        projectStatusSummary: {
          callbackOverdue: number;
          syncedProjects: number;
          waitingForCallback: number;
        };
        validationExperimentSummary: {
          suggested: number;
          total: number;
        };
        connectorRemediationSummary: {
          total: number;
          unresolvedCount: number;
        };
        workflowWorkerDeployment: {
          deadLetterCount: number;
          latestHeartbeatAt?: string;
          latestWorkerId?: string;
          queueDepth: number;
          staleWorkerCount: number;
        };
        workflowRunSummary: {
          operatorAttentionCount: number;
          total: number;
          waitingExternalReceipt: number;
        };
      };
    }>(response);

    expect(payload.overview).toMatchObject({
      health: 'critical',
      projectStatusSummary: {
        callbackOverdue: 1,
        syncedProjects: 1,
        waitingForCallback: 1,
      },
      validationExperimentSummary: {
        suggested: 1,
        total: 1,
      },
      connectorRemediationSummary: {
        total: 1,
        unresolvedCount: 1,
      },
      workflowWorkerDeployment: {
        deadLetterCount: 1,
        latestHeartbeatAt: '2026-05-24T08:55:00.000Z',
        latestWorkerId: 'outbox-worker-a',
        queueDepth: 2,
        staleWorkerCount: 1,
      },
      workflowRunSummary: {
        operatorAttentionCount: 1,
        total: 1,
        waitingExternalReceipt: 1,
      },
    });
    expect(payload.overview?.failureSignals).toEqual(expect.arrayContaining([
      expect.objectContaining({
        id: `project-status-overdue-${acceptedJob.id}`,
        source: 'project_status',
      }),
      expect.objectContaining({
        id: 'outbox-knowledge-sync-dead-letter',
        source: 'workflow_outbox',
      }),
    ]));
  });

  it('requires valid signatures for project management status callbacks when configured', async () => {
    const body = JSON.stringify({
      actor: 'plane-webhook',
      callback: {
        id: 'pm-status-signed-1',
        targetSystem: 'plane',
        projectPackageId: 'pip-idea-roi',
        externalProjectId: 'plane-project-roi',
        status: 'needs_review',
        occurredAt: '2026-05-24T09:10:00.000Z',
      },
    });
    const timestamp = '2026-05-24T09:10:00.000Z';
    const service = createCognitiveOsBackendService({
      projectManagementCallbackSharedSecret: 'project-secret',
      now: () => timestamp,
    });

    const rejected = await service.handle(
      new Request('http://localhost/api/workspaces/ws-project-signed/commands/project-management-status-callback', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [knowledgeCallbackSignatureHeader]: 'v1=invalid',
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        body,
      }),
    );
    const accepted = await service.handle(
      new Request('http://localhost/api/workspaces/ws-project-signed/commands/project-management-status-callback', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
            body,
            secret: 'project-secret',
            timestamp,
          }),
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        body,
      }),
    );
    const rejectedPayload = await readJson<{ errorCode: string }>(rejected);

    expect(rejected.status).toBe(401);
    expect(rejectedPayload.errorCode).toBe('SIGNATURE_INVALID');
    expect(accepted.status).toBe(200);
  });

  it('accepts signed top-level project management callback fixtures with unix-second timestamps', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'jira'));
    const job = buildProjectManagementConnectorJob(request);
    const workspaceSnapshot = {
      ...snapshot,
      connectorJobs: {
        'idea-roi:jira': job,
      },
      connectorRequests: {
        'idea-roi:jira': request,
      },
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-project-signed-fixture': workspaceSnapshot,
      },
      now: () => '2026-05-25T12:01:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T12:01:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-project-signed-fixture', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      projectManagementCallbackSharedSecret: 'project-secret',
      resourceRepository,
      store,
      now: () => '2026-05-25T12:01:00.000Z',
    });
    const callback = {
      id: 'jira-status-pip-idea-roi-2026-05-25',
      targetSystem: 'jira',
      projectPackageId: projectPackage.packageId,
      externalProjectId: 'COPS-1024',
      status: 'needs_review',
      summary: 'Jira issues are done and the project is ready for post-launch review.',
      occurredAt: '2026-05-25T12:00:00.000Z',
      externalItemStatuses: [
        {
          externalKey: workOrders[0].taskId,
          externalId: 'COPS-1025',
          status: 'done',
        },
        {
          externalKey: workOrders[1].taskId,
          externalId: 'COPS-1026',
          status: 'in_progress',
        },
      ],
      externalDocumentIds: [
        {
          externalKey: handoff.documents[0].externalKey,
          externalId: 'COPS-1024#description',
        },
      ],
    };
    const body = JSON.stringify(callback);
    const timestamp = `${Math.floor(Date.parse('2026-05-25T12:01:00.000Z') / 1000)}`;

    const response = await service.handle(
      new Request('http://localhost/api/workspaces/ws-project-signed-fixture/commands/project-management-status-callback', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
            body,
            secret: 'project-secret',
            timestamp,
          }),
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        body,
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; actor: string; targetId: string };
      callback: { id: string; targetSystem: string };
      receipt: { status: string };
    }>(response);
    const resourceConnectorJobs = await resourceRepository.list('ws-project-signed-fixture', 'connector_jobs');
    const resourceWorkOrders = await resourceRepository.list('ws-project-signed-fixture', 'production_work_orders');
    const resourceAuditEvents = await resourceRepository.list('ws-project-signed-fixture', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.callback).toMatchObject({
      id: 'jira-status-pip-idea-roi-2026-05-25',
      targetSystem: 'jira',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'project_management.status_callback_received',
      actor: 'jira-webhook',
      targetId: job.id,
    });
    expect(payload.receipt.status).toBe('succeeded');
    expect(resourceConnectorJobs.find((item) => item.id === job.id)).toMatchObject({
      status: 'succeeded',
    });
    expect(resourceWorkOrders.find((item) => item.id === workOrders[0].id)).toMatchObject({
      status: 'completed',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('project_management.status_callback_received');
  });

  it('replays duplicate project management status callbacks idempotently', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const job = buildProjectManagementConnectorJob(request);
    const workspaceSnapshot = {
      ...snapshot,
      connectorJobs: {
        'idea-roi:plane': job,
      },
      connectorRequests: {
        'idea-roi:plane': request,
      },
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T09:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-project-status-replay', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-24T09:10:00.000Z',
    });
    const requestBody = {
      actor: 'plane-webhook',
      callback: {
        id: 'pm-status-replay-1',
        targetSystem: 'plane',
        projectPackageId: projectPackage.packageId,
        externalProjectId: 'plane-project-roi',
        status: 'needs_review',
        occurredAt: '2026-05-24T09:10:00.000Z',
      },
    };

    const first = await service.handle(
      jsonRequest('/api/workspaces/ws-project-status-replay/commands/project-management-status-callback', requestBody),
    );
    const second = await service.handle(
      jsonRequest('/api/workspaces/ws-project-status-replay/commands/project-management-status-callback', requestBody),
    );
    const firstPayload = await readJson<{ idempotentReplay?: boolean }>(first);
    const secondPayload = await readJson<{ idempotentReplay?: boolean }>(second);
    const receipts = await resourceRepository.list(
      'ws-project-status-replay',
      'backend_resource_mutation_receipts',
    );

    expect(firstPayload.idempotentReplay).toBeUndefined();
    expect(secondPayload.idempotentReplay).toBe(true);
    expect(receipts[0]).toMatchObject({
      idempotencyKey: 'resource-batch:project-management-status:ws-project-status-replay:pm-status-replay-1',
      replayCount: 1,
    });
  });

  it('builds post-launch review bundles from resourceized project status callbacks', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const job = buildProjectManagementConnectorJob(request);
    const workspaceSnapshot = {
      ...snapshot,
      connectorJobs: {
        'idea-roi:plane': job,
      },
      connectorRequests: {
        'idea-roi:plane': request,
      },
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-project-review-resource': workspaceSnapshot,
      },
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter();
    await resourceRepository.seedWorkspace('ws-project-review-resource', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-24T09:10:00.000Z',
    });

    await service.handle(
      jsonRequest('/api/workspaces/ws-project-review-resource/commands/project-management-status-callback', {
        actor: 'plane-webhook',
        callback: {
          id: 'pm-status-review-1',
          targetSystem: 'plane',
          projectPackageId: projectPackage.packageId,
          externalProjectId: 'plane-project-roi',
          status: 'needs_review',
          occurredAt: '2026-05-24T09:10:00.000Z',
          externalItemStatuses: workOrders.map((workOrder, index) => ({
            externalKey: workOrder.taskId,
            externalId: `plane-item-${index + 1}`,
            status: 'done',
          })),
          externalDocumentIds: handoff.documents.map((document, index) => ({
            externalKey: document.externalKey,
            externalId: `plane-page-${index + 1}`,
          })),
        },
      }),
    );
    const reviewResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-project-review-resource/post-launch-reviews/idea-roi?targetSystem=plane'),
    );
    const review = await readJson<{
      analysis: { status: string; overallAchievementRate: number };
      productionStatus: {
        documentCompletionRate: number;
        externalProjectId?: string;
        status: string;
        taskCompletionRate: number;
      };
    }>(reviewResponse);

    expect(reviewResponse.status).toBe(200);
    expect(review.productionStatus).toMatchObject({
      documentCompletionRate: 100,
      externalProjectId: 'plane-project-roi',
      status: 'measuring',
      taskCompletionRate: 100,
    });
    expect(review.analysis.status).toBe('ready_for_review');
    expect(review.analysis.overallAchievementRate).toBeGreaterThan(0);
  });

  it('runs a queued Plane connector job through the real Plane adapter and persists the receipt', async () => {
    const endpoint = await startPlaneEndpoint();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const job = buildProjectManagementConnectorJob(request);
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-plane': {
          ...snapshot,
          connectorJobs: {
            'idea-roi:plane': job,
          },
          connectorRequests: {
            'idea-roi:plane': request,
          },
        },
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      planeConnector: {
        baseUrl: endpoint.baseUrl,
        workspaceSlug: 'acme',
        apiKey: 'plane-token',
      },
    });

    const response = await service.handle(
      jsonRequest(`/api/connector-jobs/${job.id}/run`, {
        workspaceId: 'ws-plane',
      }),
    );
    const payload = await readJson<{
      job: { status: string; receipt?: { externalProjectId?: string } };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const reloaded = await store.getSnapshot('ws-plane');

    expect(response.status).toBe(200);
    expect(endpoint.received.map((item) => item.url)).toContain('/api/v1/workspaces/acme/projects/');
    expect(payload.job).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'plane-project-from-backend',
      },
    });
    expect(payload.snapshot.handoffStatuses['idea-roi:plane']).toBe('sent');
    expect(reloaded.connectorJobs['idea-roi:plane']).toMatchObject({
      status: 'succeeded',
    });
  });

  it('runs a queued Jira connector job through the real Jira adapter and persists the receipt', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'jira'));
    const job = buildProjectManagementConnectorJob(request);
    const calls: Array<{ url: string; body?: unknown }> = [];
    let createdIndex = 0;
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-jira': {
          ...snapshot,
          connectorJobs: {
            'idea-roi:jira': job,
          },
          connectorRequests: {
            'idea-roi:jira': request,
          },
        },
      },
      now: () => '2026-05-25T12:10:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      jiraConnector: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fetchFn: async (input, init) => {
          const url = String(input);
          calls.push({
            url,
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
          });

          if (url.includes('/createmeta')) {
            return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          }

          createdIndex += 1;

          return new Response(JSON.stringify({ id: `jira-${createdIndex}`, key: `COPS-${createdIndex}` }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          });
        },
        projectKey: 'COPS',
      },
    });

    const response = await service.handle(
      jsonRequest(`/api/connector-jobs/${job.id}/run`, {
        workspaceId: 'ws-jira',
      }),
    );
    const payload = await readJson<{
      job: { status: string; receipt?: { externalProjectId?: string } };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const reloaded = await store.getSnapshot('ws-jira');

    expect(response.status).toBe(200);
    expect(calls.map((call) => call.url)).toContain(
      'https://acme.atlassian.net/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
    );
    expect(payload.job).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'COPS-1',
      },
    });
    expect(payload.snapshot.handoffStatuses['idea-roi:jira']).toBe('sent');
    expect(reloaded.connectorJobs['idea-roi:jira']).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'COPS-1',
      },
    });
  });

  it('resumes a failed Jira connector job from its partial receipt', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:20:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'jira'));
    const job = buildProjectManagementConnectorJob(request);
    const existingItem = request.body.items[0];
    const partialReceipt = {
      adapterPayloadId: request.adapterPayloadId,
      attempt: 1,
      externalDocumentIds: request.body.documents.map((document) => ({
        externalId: `COPS-1:description:${document.externalKey}`,
        externalKey: document.externalKey,
      })),
      externalItemIds: [
        {
          externalId: 'COPS-2',
          externalKey: existingItem.externalKey,
        },
      ],
      externalProjectId: 'COPS-1',
      id: `receipt-${request.id}`,
      idempotencyKey: request.idempotencyKey,
      requestId: request.id,
      status: 'failed' as const,
      submittedAt: '2026-05-25T12:21:00.000Z',
      targetSystem: 'jira' as const,
    };
    const calls: Array<{ body?: { fields?: { summary?: string } }; url: string }> = [];
    let createdIndex = 20;
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-jira-resume': {
          ...snapshot,
          connectorJobs: {
            'idea-roi:jira': {
              ...job,
              attempt: 2,
              receipt: partialReceipt,
              retryable: true,
              status: 'failed',
            },
          },
          connectorRequests: {
            'idea-roi:jira': request,
          },
        },
      },
      now: () => '2026-05-25T12:22:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      jiraConnector: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fetchFn: async (input, init) => {
          calls.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            url: String(input),
          });

          if (String(input).includes('/createmeta')) {
            return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            });
          }

          createdIndex += 1;

          return new Response(JSON.stringify({ id: `jira-${createdIndex}`, key: `COPS-${createdIndex}` }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          });
        },
        projectKey: 'COPS',
      },
    });

    const response = await service.handle(
      jsonRequest(`/api/connector-jobs/${job.id}/run`, {
        workspaceId: 'ws-jira-resume',
      }),
    );
    const payload = await readJson<{
      job: {
        receipt?: {
          externalItemIds: Array<{ externalId: string; externalKey: string }>;
          externalProjectId?: string;
        };
        status: string;
      };
    }>(response);
    const issueCreateCalls = calls.filter((call) => call.url.endsWith('/issue'));

    expect(response.status).toBe(200);
    expect(payload.job.status).toBe('succeeded');
    expect(payload.job.receipt).toMatchObject({
      externalItemIds: expect.arrayContaining([
        {
          externalId: 'COPS-2',
          externalKey: existingItem.externalKey,
        },
      ]),
      externalProjectId: 'COPS-1',
    });
    expect(issueCreateCalls).toHaveLength(request.body.items.length - 1);
    expect(issueCreateCalls.map((call) => call.body?.fields?.summary)).not.toContain(existingItem.title);
  });

  it('enforces enterprise RBAC before running connector jobs when configured', async () => {
    const endpoint = await startProjectEndpoint();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'generic'));
    const job = buildProjectManagementConnectorJob(request);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-admin',
            tenantId: 'tenant-acme',
            workspaceId: 'ws-rbac',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              type: 'channel',
              id: 'channel-sales',
            },
          },
          {
            id: 'rb-integration-admin',
            tenantId: 'tenant-acme',
            workspaceId: 'ws-rbac',
            principalId: 'user-integration-admin',
            principalType: 'user',
            role: 'integration_admin',
            scope: {
              type: 'workspace',
              id: 'ws-rbac',
            },
          },
        ],
      },
      genericConnector: {
        endpointUrl: endpoint.endpointUrl,
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-rbac': {
            ...snapshot,
            connectorJobs: {
              'idea-roi:generic': job,
            },
            connectorRequests: {
              'idea-roi:generic': request,
            },
          },
        },
      }),
    });

    const denied = await service.handle(
      jsonRequest(`/api/connector-jobs/${job.id}/run`, {
        actor: 'user-channel-admin',
        workspaceId: 'ws-rbac',
      }),
    );
    const allowed = await service.handle(
      jsonRequest(`/api/connector-jobs/${job.id}/run`, {
        actor: 'user-integration-admin',
        workspaceId: 'ws-rbac',
      }),
    );
    const deniedPayload = await readJson<{
      authorizationDecision: { allowed: boolean; reason: string };
      auditEvent: { action: string; targetType: string };
    }>(denied);
    const allowedPayload = await readJson<{ job: { status: string } }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision).toMatchObject({
      allowed: false,
      reason: 'No role binding permits connector.run on connector:generic.',
    });
    expect(deniedPayload.auditEvent).toMatchObject({
      action: 'enterprise.permission_denied',
      targetType: 'connector',
    });
    expect(allowed.status).toBe(200);
    expect(allowedPayload.job.status).toBe('succeeded');
  });

  it('uses the request identity instead of body actor when authorizing connector job runs', async () => {
    const endpoint = await startProjectEndpoint();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:20:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'generic'));
    const job = buildProjectManagementConnectorJob(request);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-connector-run-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-connector-run-identity',
          },
          {
            id: 'rb-connector-run-integration-admin',
            principalId: 'user-integration-admin',
            principalType: 'user',
            role: 'integration_admin',
            scope: {
              id: 'ws-connector-run-identity',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-connector-run-identity',
          },
        ],
      },
      genericConnector: {
        endpointUrl: endpoint.endpointUrl,
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-connector-run-identity': {
            ...snapshot,
            connectorJobs: {
              'idea-roi:generic': job,
            },
            connectorRequests: {
              'idea-roi:generic': request,
            },
          },
        },
      }),
    });

    const spoofed = await service.handle(
      jsonRequest(
        `/api/connector-jobs/${job.id}/run`,
        {
          actor: 'user-integration-admin',
          workspaceId: 'ws-connector-run-identity',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-channel-admin',
          },
        },
      ),
    );
    const allowed = await service.handle(
      jsonRequest(
        `/api/connector-jobs/${job.id}/run`,
        {
          actor: 'user-channel-admin',
          workspaceId: 'ws-connector-run-identity',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'user-integration-admin',
          },
        },
      ),
    );
    const allowedPayload = await readJson<{
      auditEvent: { actor: string };
      job: { receipt: { requestedBy?: string }; status: string };
      receipt: { requestedBy?: string };
    }>(allowed);

    expect(spoofed.status).toBe(403);
    expect(allowed.status).toBe(200);
    expect(allowedPayload.auditEvent.actor).toBe('user-integration-admin');
    expect(allowedPayload.job.status).toBe('succeeded');
    expect(allowedPayload.job.receipt.requestedBy).toBe('user-integration-admin');
    expect(allowedPayload.receipt.requestedBy).toBe('user-integration-admin');
    expect(endpoint.received).toHaveLength(1);
  });

  it('records request identity on direct connector run receipts', async () => {
    const endpoint = await startProjectEndpoint();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:40:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const request = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(buildProjectHandoffPayload(projectPackage, pipeline), 'generic'),
    );
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            allowedActions: ['connector.run'],
            id: 'rb-direct-connector-service',
            principalId: 'svc-generic-connector',
            principalType: 'service_account',
            role: 'integration_admin',
            scope: {
              id: 'ws-direct-connector-identity',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-direct-connector-identity',
          },
        ],
      },
      genericConnector: {
        endpointUrl: endpoint.endpointUrl,
      },
    });

    const response = await service.handle(
      jsonRequest(
        '/api/connectors/generic/projects',
        {
          ...request,
          actor: 'spoofed-connector-runner',
          workspaceId: 'ws-direct-connector-identity',
        },
        {
          headers: {
            'x-cognitive-os-service-account-id': 'svc-generic-connector',
          },
        },
      ),
    );
    const payload = await readJson<{ requestedBy: string; serviceAccountId: string; status: string }>(response);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      requestedBy: 'svc-generic-connector',
      serviceAccountId: 'svc-generic-connector',
      status: 'accepted',
    });
  });

  it('validates Plane connector configuration through the backend boundary', async () => {
    const requests: Array<{ url?: string; method?: string }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      requests.push({
        url: String(input),
        method: init?.method ?? 'GET',
      });

      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    const service = createCognitiveOsBackendService({
      planeConnector: {
        apiKey: 'plane-token',
        baseUrl: 'https://api.plane.so',
        fetchFn,
        workspaceSlug: 'acme',
      },
      now: () => '2026-05-21T12:10:00.000Z',
    });

    const response = await service.handle(jsonRequest('/api/connectors/plane/validate', {}));
    const payload = await readJson<{ status: string; validationUrl: string }>(response);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      status: 'ready',
      validationUrl: 'https://api.plane.so/api/v1/workspaces/acme/projects/',
    });
    expect(requests).toEqual([
      {
        method: 'GET',
        url: 'https://api.plane.so/api/v1/workspaces/acme/projects/',
      },
    ]);
  });

  it('validates Jira connector configuration through the backend boundary', async () => {
    const requests: Array<{ url?: string; method?: string }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      requests.push({
        url: String(input),
        method: init?.method ?? 'GET',
      });

      return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    const service = createCognitiveOsBackendService({
      jiraConnector: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fetchFn,
        projectKey: 'COPS',
      },
      now: () => '2026-05-25T12:10:00.000Z',
    });

    const response = await service.handle(jsonRequest('/api/connectors/jira/validate', {}));
    const payload = await readJson<{ status: string; validationUrl: string }>(response);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      status: 'ready',
      validationUrl:
        'https://acme.atlassian.net/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
    });
    expect(requests).toEqual([
      {
        method: 'GET',
        url: 'https://acme.atlassian.net/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
      },
    ]);
  });

  it('enforces enterprise RBAC before validating connector configuration when configured', async () => {
    const requests: Array<{ url?: string; method?: string }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      requests.push({
        url: String(input),
        method: init?.method ?? 'GET',
      });

      return new Response(JSON.stringify({ projects: [{ key: 'COPS' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-admin',
            principalId: 'user-channel-admin',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-jira-rbac',
          },
          {
            id: 'rb-integration-admin',
            principalId: 'user-integration-admin',
            principalType: 'user',
            role: 'integration_admin',
            scope: {
              id: 'ws-jira-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-jira-rbac',
          },
        ],
      },
      jiraConnector: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fetchFn,
        projectKey: 'COPS',
      },
      now: () => '2026-05-25T12:10:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/connectors/jira/validate', {
        actor: 'user-channel-admin',
        workspaceId: 'ws-jira-rbac',
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/connectors/jira/validate', {
        actor: 'user-integration-admin',
        workspaceId: 'ws-jira-rbac',
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ status: string }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits connector.config_validate on connector:jira.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.status).toBe('ready');
    expect(requests).toHaveLength(1);
  });

  it('accepts external scanner webhook results idempotently and updates source health metadata', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');

    expect(source).toBeDefined();

    const packet = buildMockExternalScannerResultPacket(source!, '2026-05-21T14:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scanner': {
          ...snapshot,
          externalInformationScanRuns: [],
        },
      },
      now: () => '2026-05-21T14:01:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T14:01:00.000Z' });

    const first = await service.handle(
      jsonRequest('/api/external-scanner/webhooks/results', {
        workspaceId: 'ws-scanner',
        packet,
      }),
    );
    const duplicate = await service.handle(
      jsonRequest('/api/external-scanner/webhooks/results', {
        workspaceId: 'ws-scanner',
        packet,
      }),
    );
    const firstPayload = await readJson<{
      idempotent: boolean;
      scanRun: { idempotencyKey?: string; receivedAt?: string; signalCount: number };
    }>(first);
    const duplicatePayload = await readJson<{ idempotent: boolean }>(duplicate);
    const reloaded = await store.getSnapshot('ws-scanner');

    expect(first.status).toBe(200);
    expect(firstPayload).toMatchObject({
      idempotent: false,
      scanRun: {
        idempotencyKey: packet.idempotencyKey,
        receivedAt: '2026-05-21T14:01:00.000Z',
        signalCount: packet.signals.length,
      },
    });
    expect(duplicate.status).toBe(200);
    expect(duplicatePayload.idempotent).toBe(true);
    expect(reloaded.externalInformationScanRuns).toHaveLength(1);
    expect(reloaded.externalInformationSources.find((item) => item.id === source!.id)).toMatchObject({
      lastScannedAt: packet.fetchedAt,
    });
  });

  it('persists external scanner webhook results through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');

    expect(source).toBeDefined();

    const packet = buildMockExternalScannerResultPacket(source!, '2026-05-21T14:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scanner-resource': {
          ...snapshot,
          externalInformationScanRuns: [],
        },
      },
      now: () => '2026-05-21T14:01:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T14:01:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-scanner-resource', {
      ...snapshot,
      externalInformationScanRuns: [],
    });
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T14:01:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/external-scanner/webhooks/results', {
        workspaceId: 'ws-scanner-resource',
        packet,
      }),
    );
    const payload = await readJson<{
      idempotent: boolean;
      receipt?: { id: string; status: string };
      scanRun: { id: string; idempotencyKey?: string; receivedAt?: string };
    }>(response);
    const resourceSource = await resourceRepository.get(
      'ws-scanner-resource',
      'external_information_sources',
      source!.id,
    );
    const resourceScanRuns = await resourceRepository.list(
      'ws-scanner-resource',
      'external_information_scan_runs',
    );
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-scanner-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-scanner-resource');

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      idempotent: false,
      scanRun: {
        id: 'scan-source-budget-report-2026-05-21T14-00-00-000Z',
        idempotencyKey: packet.idempotencyKey,
        receivedAt: '2026-05-21T14:01:00.000Z',
      },
    });
    expect(payload.receipt).toMatchObject({
      id: 'resource-batch-external-scanner-result-scan-source-budget-report-2026-05-21T14-00-00-000Z',
      status: 'succeeded',
    });
    expect(resourceSource).toMatchObject({
      id: source!.id,
      lastScannedAt: packet.fetchedAt,
    });
    expect(resourceScanRuns.map((run) => run.id)).toContain(payload.scanRun.id);
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-external-scanner-result-scan-source-budget-report-2026-05-21T14-00-00-000Z',
      status: 'succeeded',
    });
    expect(legacySnapshot.externalInformationScanRuns).toHaveLength(0);
    expect(legacySnapshot.externalInformationSources.find((item) => item.id === source!.id)?.lastScannedAt).toBe(
      source!.lastScannedAt,
    );
  });

  it('accepts external scanner result packet v2 through the same webhook boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');

    expect(source).toBeDefined();

    const packet = {
      schemaVersion: 'external-scanner.result.v2',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-scanner-v2',
      externalRunId: 'scanner-run-source-budget-report-v2',
      sourceId: source!.id,
      channelId: source!.channelId,
      status: 'succeeded',
      fetchedAt: '2026-05-25T14:00:00.000Z',
      idempotencyKey: 'external-scan-result-v2:source-budget-report:2026-05-25',
      sourcePolicy: {
        gate: 'approved',
        reason: '信息源符合授权、robots、许可和风险策略。',
      },
      legalBasis: 'rss',
      robotsStatus: 'not_applicable',
      contentLicense: 'open',
      dedupeHashes: ['sha256:v2'],
      digest: {
        title: '预算审批摘要',
        summary: '预算审批材料变化。',
        keyChanges: ['ROI 证明更重要'],
        candidateIdeas: ['ROI 证明助手'],
      },
      riskFlags: [],
      rawContentRefs: ['s3://scanner/raw/source-budget-report/v2'],
      signals: [
        {
          id: 'signal-source-budget-report-v2',
          sourceId: source!.id,
          channelId: source!.channelId,
          title: 'ROI 证明变化',
          summary: '预算审批材料更强调 ROI 证明。',
          url: 'https://example.com/budget-report#roi',
          publishedAt: '2026-05-25T14:00:00.000Z',
          confidence: 0.86,
          tags: ['ROI 证明'],
          candidateIdeaTitle: 'ROI 证明助手',
        },
      ],
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scanner-v2': {
          ...snapshot,
          externalInformationScanRuns: [],
        },
      },
      now: () => '2026-05-25T14:01:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-25T14:01:00.000Z' });

    const response = await service.handle(
      jsonRequest('/api/external-scanner/webhooks/results', {
        workspaceId: 'ws-scanner-v2',
        packet,
      }),
    );
    const payload = await readJson<{
      scanRun: { externalRunId?: string; idempotencyKey?: string; signalCount: number };
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.scanRun).toMatchObject({
      externalRunId: 'scanner-run-source-budget-report-v2',
      idempotencyKey: 'external-scan-result-v2:source-budget-report:2026-05-25',
      signalCount: 1,
    });
  });

  it('enforces enterprise service-account RBAC for external scanner result ingestion', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const source = snapshot.externalInformationSources.find((item) => item.id === 'source-budget-report');
    const packet = buildMockExternalScannerResultPacket(source!, '2026-05-25T14:00:00.000Z');
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            allowedActions: ['scanner.result_ingest'],
            id: 'rb-scanner-service',
            principalId: 'svc-scanner',
            principalType: 'service_account',
            role: 'external_service',
            scope: {
              id: 'ws-scanner-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-scanner-rbac',
          },
          {
            id: 'rb-scanner-audit-reader',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-scanner-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-scanner-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-scanner-rbac': {
            ...snapshot,
            externalInformationScanRuns: [],
          },
        },
      }),
      now: () => '2026-05-25T14:01:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/external-scanner/webhooks/results', {
        actor: 'user-not-scanner',
        actorType: 'user',
        workspaceId: 'ws-scanner-rbac',
        packet,
      }),
    );
    const allowed = await service.handle(
      jsonRequest(
        '/api/external-scanner/webhooks/results',
        {
          actor: 'spoofed-scanner-actor',
          workspaceId: 'ws-scanner-rbac',
          packet,
        },
        {
          headers: {
            'x-cognitive-os-service-account-id': 'svc-scanner',
          },
        },
      ),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { allowed: boolean; reason: string } }>(denied);
    const allowedPayload = await readJson<{ scanRun: { receivedBy: string; signalCount: number } }>(allowed);
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-scanner-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision).toMatchObject({
      allowed: false,
      reason: 'No role binding permits scanner.result_ingest on scanner_run:scanner-run-source-budget-report-2026-05-25T14-00-00-000Z.',
    });
    expect(allowed.status).toBe(200);
    expect(allowedPayload.scanRun.signalCount).toBe(packet.signals.length);
    expect(allowedPayload.scanRun.receivedBy).toBe('svc-scanner');
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('applies high-risk action decisions through a backend command endpoint with idempotent outbox enqueueing', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-commands': snapshot,
      },
      now: () => '2026-05-21T12:30:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store });

    const first = await service.handle(
      jsonRequest('/api/workspaces/ws-commands/commands/action-decision', {
        actionId: 'action-3',
        decision: 'approve',
        actor: 'channel-admin',
      }),
    );
    const second = await service.handle(
      jsonRequest('/api/workspaces/ws-commands/commands/action-decision', {
        actionId: 'action-3',
        decision: 'approve',
        actor: 'channel-admin',
      }),
    );
    const firstPayload = await readJson<{
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      outboxItems: Array<{ idempotencyKey: string }>;
    }>(first);
    const secondPayload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(second);

    expect(first.status).toBe(200);
    expect(firstPayload.snapshot.actions.find((item) => item.id === 'action-3')).toMatchObject({
      status: 'Approved',
    });
    expect(firstPayload.snapshot.workflowOutboxItems).toHaveLength(1);
    expect(firstPayload.snapshot.workflowOutboxItems[0]).toMatchObject({
      kind: 'human_approval',
      idempotencyKey: 'human_approval:action-3:approve',
    });
    expect(firstPayload.outboxItems).toHaveLength(1);
    expect(firstPayload.snapshot.auditEvents[0]).toMatchObject({
      action: 'action.approved',
      targetId: 'action-3',
    });
    expect(secondPayload.snapshot.workflowOutboxItems).toHaveLength(1);
  });

  it('persists high-risk action decisions through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-action-decision-resource': snapshot,
      },
      now: () => '2026-05-21T12:30:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:30:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-action-decision-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:30:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-action-decision-resource/commands/action-decision', {
        actionId: 'action-3',
        channelId: 'channel-sales',
        decision: 'approve',
        actor: 'channel-admin',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      outboxItems: Array<{ id: string; idempotencyKey: string }>;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceActions = await resourceRepository.list('ws-action-decision-resource', 'actions');
    const resourceOutboxItems = await resourceRepository.list('ws-action-decision-resource', 'workflow_outbox_items');
    const resourceAuditEvents = await resourceRepository.list('ws-action-decision-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-action-decision-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-action-decision-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.actions.find((item) => item.id === 'action-3')).toMatchObject({
      status: 'Approved',
    });
    expect(payload.outboxItems).toEqual([
      expect.objectContaining({
        id: 'outbox-human_approval-action-3',
        idempotencyKey: 'human_approval:action-3:approve',
        payload: expect.objectContaining({
          channelId: 'channel-sales',
        }),
      }),
    ]);
    expect(payload.auditEvent).toMatchObject({
      action: 'action.approved',
      targetId: 'action-3',
    });
    expect(payload.receipt).toMatchObject({
      id: 'resource-batch-action-decision-action-3-approve',
      status: 'succeeded',
    });
    expect(resourceActions.find((item) => item.id === 'action-3')).toMatchObject({
      status: 'Approved',
    });
    expect(resourceOutboxItems.map((item) => item.id)).toContain('outbox-human_approval-action-3');
    expect(resourceAuditEvents.map((event) => event.action)).toContain('action.approved');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-action-decision-action-3-approve',
      status: 'succeeded',
    });
    expect(legacySnapshot.actions.find((item) => item.id === 'action-3')).toMatchObject({
      status: 'NeedsHuman',
    });
    expect(legacySnapshot.workflowOutboxItems).toHaveLength(0);
  });

  it('persists approved Daily Diff action to Idea promotion through resource mutation batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const diff: CognitiveDiff = {
      id: 'diff-channel-sales-backend-idea-2026-05-24',
      channelId: 'channel-sales',
      confidence: 0.92,
      evidenceCount: 11,
      suggestedAction: '围绕预算委员会阻塞发起专项 Idea 论证。',
      title: '预算委员会阻塞信号显著升温',
      type: 'Rising',
    };
    const action: ActionItem = {
      id: `action-${diff.id}`,
      priority: 'P1',
      riskLevel: 'L2',
      status: 'Approved',
      title: `确认 Daily Diff：${diff.title}`,
    };
    const seededSnapshot = {
      ...snapshot,
      actions: [action],
      cognitiveDiffs: [diff],
      ideas: snapshot.ideas.filter((idea) => idea.id !== `idea-${diff.id}`),
      knowledgeCandidates: [],
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-action-idea-resource': seededSnapshot,
      },
      now: () => '2026-05-21T12:30:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:30:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-action-idea-resource', seededSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:30:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-action-idea-resource/commands/approved-action-idea-promotion', {
        actionId: action.id,
        actor: '销售负责人',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceActions = await resourceRepository.list('ws-action-idea-resource', 'actions');
    const resourceIdeas = await resourceRepository.list('ws-action-idea-resource', 'ideas');
    const resourceKnowledgeCandidates = await resourceRepository.list(
      'ws-action-idea-resource',
      'knowledge_candidates',
    );
    const resourceAuditEvents = await resourceRepository.list('ws-action-idea-resource', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.snapshot.actions.find((item) => item.id === action.id)).toMatchObject({
      status: 'Completed',
    });
    expect(payload.snapshot.ideas.find((idea) => idea.id === `idea-${diff.id}`)).toMatchObject({
      sourceChannelId: 'channel-sales',
      status: 'Raw Idea',
      title: diff.title,
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'cognitive_diff.idea_created',
      targetId: `idea-${diff.id}`,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-action-idea-promotion-${action.id}`,
      status: 'succeeded',
    });
    expect(resourceActions.find((item) => item.id === action.id)).toMatchObject({
      status: 'Completed',
    });
    expect(resourceIdeas.find((idea) => idea.id === `idea-${diff.id}`)).toMatchObject({
      title: diff.title,
    });
    expect(resourceKnowledgeCandidates.find((item) => item.id === `kc-idea-${diff.id}`)).toMatchObject({
      type: 'IdeaRecord',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('cognitive_diff.idea_created');
  });

  it('persists validation experiment action queueing through resource mutation batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const seededSnapshot = {
      ...snapshot,
      actions: snapshot.actions.filter((action) => action.id !== 'action-experiment-validation-dossier-idea-roi-1'),
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-validation-experiment-action-resource': seededSnapshot,
      },
      now: () => '2026-05-24T08:30:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T08:30:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-validation-experiment-action-resource', seededSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-24T08:30:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-validation-experiment-action-resource/commands/validation-experiment-action-queue', {
        actor: '销售负责人',
        ideaId: idea.id,
        card: {
          dossierId: 'validation-dossier-idea-roi',
          hypothesisId: 'hyp-idea-roi-asm-2',
          id: 'experiment-validation-dossier-idea-roi-1',
          method: '围绕“预算审批阶段推进率”设计小范围试点。',
          status: 'proposed',
          successMetric: '预算审批阶段推进率',
          title: '验证假设：销售能稳定记录审批结果',
        },
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceActions = await resourceRepository.list('ws-validation-experiment-action-resource', 'actions');
    const resourceAuditEvents = await resourceRepository.list(
      'ws-validation-experiment-action-resource',
      'audit_events',
    );
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-validation-experiment-action-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-validation-experiment-action-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.actions.find((item) => item.id === 'action-experiment-validation-dossier-idea-roi-1')).toMatchObject({
      origin: expect.objectContaining({
        ideaId: idea.id,
        sourceRefs: expect.arrayContaining(['idea:idea-roi', 'validation-dossier:validation-dossier-idea-roi']),
        type: 'ValidationExperiment',
      }),
      status: 'Suggested',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'validation_experiment.action_queued',
      targetId: 'action-experiment-validation-dossier-idea-roi-1',
    });
    expect(payload.receipt).toMatchObject({
      id: 'resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1',
      status: 'succeeded',
    });
    expect(resourceActions.find((item) => item.id === 'action-experiment-validation-dossier-idea-roi-1')).toMatchObject({
      origin: expect.objectContaining({
        ideaId: idea.id,
        type: 'ValidationExperiment',
      }),
      status: 'Suggested',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('validation_experiment.action_queued');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1',
      status: 'succeeded',
    });
    expect(legacySnapshot.actions.find((item) => item.id === 'action-experiment-validation-dossier-idea-roi-1')).toBeUndefined();
  });

  it('replays validation experiment action queueing idempotently without duplicate writes', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const seededSnapshot = {
      ...snapshot,
      actions: snapshot.actions.filter((action) => action.id !== 'action-experiment-validation-dossier-idea-roi-1'),
    };
    let currentNow = '2026-05-24T08:30:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-validation-experiment-action-replay': seededSnapshot,
      },
      now: () => currentNow,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => currentNow,
    });
    await resourceRepository.seedWorkspace('ws-validation-experiment-action-replay', seededSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => currentNow,
    });
    const endpoint =
      '/api/workspaces/ws-validation-experiment-action-replay/commands/validation-experiment-action-queue';
    const body = {
      actor: '销售负责人',
      ideaId: idea.id,
      card: {
        dossierId: 'validation-dossier-idea-roi',
        hypothesisId: 'hyp-idea-roi-asm-2',
        id: 'experiment-validation-dossier-idea-roi-1',
        method: '围绕“预算审批阶段推进率”设计小范围试点。',
        status: 'proposed',
        successMetric: '预算审批阶段推进率',
        title: '验证假设：销售能稳定记录审批结果',
      },
    };

    const firstResponse = await service.handle(jsonRequest(endpoint, body));
    currentNow = '2026-05-24T08:31:00.000Z';
    const replayResponse = await service.handle(jsonRequest(endpoint, body));
    const firstPayload = await readJson<{
      idempotentReplay?: boolean;
      receipt?: { id: string; replayCount?: number; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(firstResponse);
    const replayPayload = await readJson<{
      idempotentReplay?: boolean;
      receipt?: { id: string; lastReplayBatchId?: string; replayCount?: number; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(replayResponse);
    const resourceActions = await resourceRepository.list('ws-validation-experiment-action-replay', 'actions');
    const resourceAuditEvents = await resourceRepository.list(
      'ws-validation-experiment-action-replay',
      'audit_events',
    );
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-validation-experiment-action-replay',
      'backend_resource_mutation_receipts',
    );

    expect(firstResponse.status).toBe(200);
    expect(replayResponse.status).toBe(200);
    expect(firstPayload.idempotentReplay).toBe(false);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.snapshot.actions.filter((item) => item.id === 'action-experiment-validation-dossier-idea-roi-1')).toHaveLength(1);
    expect(replayPayload.receipt).toMatchObject({
      id: 'resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1',
      replayCount: 1,
      status: 'succeeded',
    });
    expect(replayPayload.receipt?.lastReplayBatchId).toContain(
      'resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1-replay-2026-05-24T08-31-00-000Z',
    );
    expect(resourceActions.filter((item) => item.id === 'action-experiment-validation-dossier-idea-roi-1')).toHaveLength(1);
    expect(resourceAuditEvents.filter((event) => event.action === 'validation_experiment.action_queued')).toHaveLength(1);
    expect(resourceMutationReceipts).toHaveLength(1);
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1',
      replayCount: 1,
    });
  });

  it('persists research playbook task queueing through resource mutation batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-research-playbook-task-resource': snapshot,
      },
      now: () => '2026-05-24T08:40:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T08:40:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-research-playbook-task-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-24T08:40:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-research-playbook-task-resource/commands/research-playbook-task-action-queue', {
        actor: 'AI 研究员',
        ideaId: idea.id,
        task,
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      outboxItems: Array<{ id: string; kind: string; sourceId: string; sourceType: string }>;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceActions = await resourceRepository.list('ws-research-playbook-task-resource', 'actions');
    const resourceOutboxItems = await resourceRepository.list(
      'ws-research-playbook-task-resource',
      'workflow_outbox_items',
    );
    const resourceAuditEvents = await resourceRepository.list(
      'ws-research-playbook-task-resource',
      'audit_events',
    );
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-research-playbook-task-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-research-playbook-task-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.actions.find((item) => item.id === `action-${task.id}`)).toMatchObject({
      origin: expect.objectContaining({
        ideaId: idea.id,
        playbookId: 'business-feasibility-deep-dive',
        researchTaskId: task.id,
        skillId: task.skillId,
        sourceRefs: expect.arrayContaining([
          `idea:${idea.id}`,
          `idea-research-dossier:${dossier.id}`,
          'research-playbook:business-feasibility-deep-dive',
        ]),
        type: 'ResearchPlaybookTask',
      }),
      status: 'Suggested',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'research_playbook_task.action_queued',
      targetId: `action-${task.id}`,
    });
    expect(payload.snapshot.workflowOutboxItems.find((item) => item.sourceId === `action-${task.id}`)).toMatchObject({
      kind: 'agent_run',
      sourceType: 'ActionItem',
      targetSystem: 'agent-runtime',
      payload: expect.objectContaining({
        ideaId: idea.id,
        researchTaskId: task.id,
        skillId: task.skillId,
      }),
    });
    expect(payload.outboxItems).toHaveLength(1);
    expect(payload.outboxItems[0]).toMatchObject({
      kind: 'agent_run',
      sourceId: `action-${task.id}`,
      sourceType: 'ActionItem',
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-research-playbook-task-action-${task.id}`,
      status: 'succeeded',
    });
    expect(resourceActions.find((item) => item.id === `action-${task.id}`)).toMatchObject({
      origin: expect.objectContaining({
        ideaId: idea.id,
        type: 'ResearchPlaybookTask',
      }),
      status: 'Suggested',
    });
    expect(resourceOutboxItems.find((item) => item.sourceId === `action-${task.id}`)).toMatchObject({
      kind: 'agent_run',
      sourceType: 'ActionItem',
      payload: expect.objectContaining({
        researchTaskId: task.id,
      }),
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('research_playbook_task.action_queued');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-research-playbook-task-action-${task.id}`,
      status: 'succeeded',
    });
    expect(legacySnapshot.actions.find((item) => item.id === `action-${task.id}`)).toBeUndefined();
  });

  it('enforces enterprise RBAC before action promotion and research task queue commands', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const diff: CognitiveDiff = {
      id: 'diff-channel-sales-rbac-idea-2026-05-25',
      channelId: 'channel-sales',
      confidence: 0.9,
      evidenceCount: 9,
      suggestedAction: '围绕预算委员会阻塞发起专项 Idea 论证。',
      title: '预算委员会阻塞信号显著升温',
      type: 'Rising',
    };
    const promotionAction: ActionItem = {
      id: `action-${diff.id}`,
      priority: 'P1',
      riskLevel: 'L2',
      status: 'Approved',
      title: `确认 Daily Diff：${diff.title}`,
    };
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0];
    const validationCard = {
      dossierId: 'validation-dossier-idea-roi',
      hypothesisId: 'hyp-idea-roi-asm-2',
      id: 'experiment-validation-dossier-idea-roi-rbac',
      method: '围绕“预算审批阶段推进率”设计小范围试点。',
      status: 'proposed',
      successMetric: '预算审批阶段推进率',
      title: '验证假设：销售能稳定记录审批结果',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-action-member',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-action-lifecycle-rbac',
          },
          {
            id: 'rb-action-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-action-lifecycle-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-action-lifecycle-rbac',
          },
          {
            id: 'rb-action-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-action-lifecycle-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-action-lifecycle-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-action-lifecycle-rbac': {
            ...snapshot,
            actions: [promotionAction, ...snapshot.actions],
            cognitiveDiffs: [diff, ...snapshot.cognitiveDiffs],
          },
        },
      }),
      now: () => '2026-05-25T12:30:00.000Z',
    });

    const deniedDecision = await service.handle(
      jsonRequest('/api/workspaces/ws-action-lifecycle-rbac/commands/action-decision', {
        actionId: 'action-3',
        actor: 'channel-admin',
        channelId: 'channel-sales',
        decision: 'approve',
      }, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const deniedPromotion = await service.handle(
      jsonRequest('/api/workspaces/ws-action-lifecycle-rbac/commands/approved-action-idea-promotion', {
        actionId: promotionAction.id,
        actor: '销售负责人',
      }, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const deniedValidation = await service.handle(
      jsonRequest('/api/workspaces/ws-action-lifecycle-rbac/commands/validation-experiment-action-queue', {
        actor: '销售负责人',
        card: validationCard,
        ideaId: idea.id,
      }, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const deniedResearch = await service.handle(
      jsonRequest('/api/workspaces/ws-action-lifecycle-rbac/commands/research-playbook-task-action-queue', {
        actor: 'AI 研究员',
        ideaId: idea.id,
        task,
      }, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedDecision = await service.handle(
      jsonRequest('/api/workspaces/ws-action-lifecycle-rbac/commands/action-decision', {
        actionId: 'action-3',
        actor: 'channel-admin',
        channelId: 'channel-sales',
        decision: 'approve',
      }, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const allowedPromotion = await service.handle(
      jsonRequest('/api/workspaces/ws-action-lifecycle-rbac/commands/approved-action-idea-promotion', {
        actionId: promotionAction.id,
        actor: '销售负责人',
      }, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const allowedValidation = await service.handle(
      jsonRequest('/api/workspaces/ws-action-lifecycle-rbac/commands/validation-experiment-action-queue', {
        actor: '销售负责人',
        card: validationCard,
        ideaId: idea.id,
      }, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const allowedResearch = await service.handle(
      jsonRequest('/api/workspaces/ws-action-lifecycle-rbac/commands/research-playbook-task-action-queue', {
        actor: 'AI 研究员',
        ideaId: idea.id,
        task,
      }, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedDecisionPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedDecision);
    const deniedPromotionPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedPromotion);
    const deniedValidationPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedValidation);
    const deniedResearchPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedResearch);
    const allowedDecisionPayload = await readJson<{ auditEvent: { action: string } }>(allowedDecision);
    const allowedPromotionPayload = await readJson<{ auditEvent: { action: string } }>(allowedPromotion);
    const allowedValidationPayload = await readJson<{ auditEvent: { action: string } }>(allowedValidation);
    const allowedResearchPayload = await readJson<{ auditEvent: { action: string } }>(allowedResearch);

    expect(deniedDecision.status).toBe(403);
    expect(deniedDecisionPayload.authorizationDecision.reason).toBe(
      'No role binding permits approval.decide on approval:action-3.',
    );
    expect(deniedPromotion.status).toBe(403);
    expect(deniedPromotionPayload.authorizationDecision.reason).toBe(
      'No role binding permits idea.promote on channel:channel-sales.',
    );
    expect(deniedValidation.status).toBe(403);
    expect(deniedValidationPayload.authorizationDecision.reason).toBe(
      `No role binding permits idea.write on idea:${idea.id}.`,
    );
    expect(deniedResearch.status).toBe(403);
    expect(deniedResearchPayload.authorizationDecision.reason).toBe(
      `No role binding permits idea.write on idea:${idea.id}.`,
    );
    expect(allowedDecision.status).toBe(200);
    expect(allowedDecisionPayload.auditEvent.action).toBe('action.approved');
    expect(allowedPromotion.status).toBe(200);
    expect(allowedPromotionPayload.auditEvent.action).toBe('cognitive_diff.idea_created');
    expect(allowedValidation.status).toBe(200);
    expect(allowedValidationPayload.auditEvent.action).toBe('validation_experiment.action_queued');
    expect(allowedResearch.status).toBe(200);
    expect(allowedResearchPayload.auditEvent.action).toBe('research_playbook_task.action_queued');
  });

  it('uses request identity as the enterprise action decision actor', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:45:00.000Z');
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-action-decision-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-action-decision-identity',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-action-decision-identity',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-action-decision-identity': snapshot,
        },
      }),
      now: () => '2026-05-25T12:45:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-action-decision-identity/commands/action-decision',
        {
          actionId: 'action-3',
          actor: 'channel-admin',
          channelId: 'channel-sales',
          decision: 'approve',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'workspace-admin',
          },
        },
      ),
    );
    const payload = await readJson<{ auditEvent: { actor: string } }>(response);

    expect(response.status).toBe(200);
    expect(payload.auditEvent.actor).toBe('workspace-admin');
  });

  it('replays research playbook task queueing idempotently without duplicate writes', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi')!;
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0];
    let currentNow = '2026-05-24T08:40:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-research-playbook-task-replay': snapshot,
      },
      now: () => currentNow,
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => currentNow,
    });
    await resourceRepository.seedWorkspace('ws-research-playbook-task-replay', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => currentNow,
    });
    const endpoint = '/api/workspaces/ws-research-playbook-task-replay/commands/research-playbook-task-action-queue';
    const body = {
      actor: 'AI 研究员',
      ideaId: idea.id,
      task,
    };

    const firstResponse = await service.handle(jsonRequest(endpoint, body));
    currentNow = '2026-05-24T08:41:00.000Z';
    const replayResponse = await service.handle(jsonRequest(endpoint, body));
    const firstPayload = await readJson<{
      idempotentReplay?: boolean;
      receipt?: { id: string; replayCount?: number; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(firstResponse);
    const replayPayload = await readJson<{
      idempotentReplay?: boolean;
      outboxItems: Array<{ sourceId: string }>;
      receipt?: { id: string; lastReplayBatchId?: string; replayCount?: number; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(replayResponse);
    const resourceActions = await resourceRepository.list('ws-research-playbook-task-replay', 'actions');
    const resourceAuditEvents = await resourceRepository.list('ws-research-playbook-task-replay', 'audit_events');
    const resourceOutboxItems = await resourceRepository.list(
      'ws-research-playbook-task-replay',
      'workflow_outbox_items',
    );
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-research-playbook-task-replay',
      'backend_resource_mutation_receipts',
    );

    expect(firstResponse.status).toBe(200);
    expect(replayResponse.status).toBe(200);
    expect(firstPayload.idempotentReplay).toBe(false);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.snapshot.actions.filter((item) => item.id === `action-${task.id}`)).toHaveLength(1);
    expect(replayPayload.outboxItems).toHaveLength(1);
    expect(replayPayload.outboxItems[0]).toMatchObject({
      sourceId: `action-${task.id}`,
    });
    expect(replayPayload.receipt).toMatchObject({
      id: `resource-batch-research-playbook-task-action-${task.id}`,
      replayCount: 1,
      status: 'succeeded',
    });
    expect(replayPayload.receipt?.lastReplayBatchId).toContain(
      `resource-batch-research-playbook-task-action-${task.id}-replay-2026-05-24T08-41-00-000Z`,
    );
    expect(resourceActions.filter((item) => item.id === `action-${task.id}`)).toHaveLength(1);
    expect(resourceOutboxItems.filter((item) => item.sourceId === `action-${task.id}`)).toHaveLength(1);
    expect(resourceAuditEvents.filter((event) => event.action === 'research_playbook_task.action_queued')).toHaveLength(1);
    expect(resourceMutationReceipts).toHaveLength(1);
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-research-playbook-task-action-${task.id}`,
      replayCount: 1,
    });
  });

  it('persists Idea owner assignment through resource mutation batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = {
      ...snapshot.ideas.find((item) => item.id === 'idea-roi')!,
      ownerName: undefined,
      status: 'Raw Idea' as const,
    };
    const seededSnapshot = {
      ...snapshot,
      ideas: [idea, ...snapshot.ideas.filter((item) => item.id !== idea.id)],
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-idea-owner-resource': seededSnapshot,
      },
      now: () => '2026-05-21T12:35:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:35:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-idea-owner-resource', seededSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:35:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-idea-owner-resource/commands/idea-owner-assignment', {
        ideaId: idea.id,
        ownerMemberId: 'member-product',
        actor: '销售负责人',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceIdeas = await resourceRepository.list('ws-idea-owner-resource', 'ideas');
    const resourceAuditEvents = await resourceRepository.list('ws-idea-owner-resource', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.snapshot.ideas.find((item) => item.id === idea.id)).toMatchObject({
      ownerName: '产品经理',
      status: 'Researching',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'idea.owner_assigned',
      targetId: idea.id,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-idea-owner-assignment-${idea.id}-member-product`,
      status: 'succeeded',
    });
    expect(resourceIdeas.find((item) => item.id === idea.id)).toMatchObject({
      ownerName: '产品经理',
      status: 'Researching',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('idea.owner_assigned');
  });

  it('enforces enterprise RBAC before assigning an Idea owner', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const idea = {
      ...snapshot.ideas.find((item) => item.id === 'idea-roi')!,
      ownerName: undefined,
      status: 'Raw Idea' as const,
    };
    const seededSnapshot = {
      ...snapshot,
      ideas: [idea, ...snapshot.ideas.filter((item) => item.id !== idea.id)],
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-owner-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-idea-owner-rbac',
          },
          {
            id: 'rb-owner-channel-admin',
            principalId: 'sales-owner',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-idea-owner-rbac',
          },
          {
            id: 'rb-owner-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-idea-owner-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-idea-owner-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-idea-owner-rbac': seededSnapshot,
        },
      }),
      now: () => '2026-05-25T12:35:00.000Z',
    });
    const body = {
      actor: '销售负责人',
      ideaId: idea.id,
      ownerMemberId: 'member-product',
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-idea-owner-rbac/commands/idea-owner-assignment', body, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-idea-owner-rbac/commands/idea-owner-assignment', body, {
        headers: {
          'x-cognitive-os-actor': 'sales-owner',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(
      allowed,
    );
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-idea-owner-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits idea.assign_owner on idea:idea-roi.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.snapshot.ideas.find((item) => item.id === idea.id)).toMatchObject({
      ownerName: '产品经理',
      status: 'Researching',
    });
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('uses request identity for Idea owner assignment governance in enterprise mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:50:00.000Z');
    const idea = {
      ...snapshot.ideas.find((item) => item.id === 'idea-roi')!,
      ownerName: undefined,
      status: 'Raw Idea' as const,
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-owner-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-idea-owner-governance',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-idea-owner-governance',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-idea-owner-governance': {
            ...snapshot,
            ideas: [idea, ...snapshot.ideas.filter((item) => item.id !== idea.id)],
          },
        },
      }),
      now: () => '2026-05-25T12:50:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-idea-owner-governance/commands/idea-owner-assignment',
        {
          actor: '销售负责人',
          ideaId: idea.id,
          ownerMemberId: 'member-product',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'workspace-admin',
          },
        },
      ),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(403);
    expect(payload.error).toBe('频道级知识、Idea 推荐和 Owner 指派必须由本频道管理员确认。');
  });

  it('enforces admin approval for high-risk actions and channel recommendation reviews', async () => {
    const { channel, candidate, snapshot } = buildChannelCommandFixtures(
      createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
    );
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-governance-denied': snapshot,
      },
      now: () => '2026-05-21T12:35:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store });

    const actionResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-governance-denied/commands/action-decision', {
        actionId: 'action-3',
        decision: 'approve',
        actor: '产品经理',
      }),
    );
    const ideaResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-governance-denied/commands/channel-idea-candidate-review', {
        channelId: channel.id,
        decision: 'accept',
        actor: '产品经理',
      }),
    );
    const ownerResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-governance-denied/commands/idea-owner-assignment', {
        ideaId: 'idea-roi',
        ownerMemberId: 'member-product',
        actor: '产品经理',
      }),
    );
    const actionPayload = await readJson<{ governanceDecision: { allowed: boolean; requiredRole: string } }>(
      actionResponse,
    );
    const ideaPayload = await readJson<{ governanceDecision: { allowed: boolean; requiredRole: string } }>(
      ideaResponse,
    );
    const ownerPayload = await readJson<{ governanceDecision: { allowed: boolean; requiredRole: string } }>(
      ownerResponse,
    );
    const reloaded = await store.getSnapshot('ws-governance-denied');

    expect(actionResponse.status).toBe(403);
    expect(actionPayload.governanceDecision).toMatchObject({
      allowed: false,
      requiredRole: 'approval_operator',
    });
    expect(ideaResponse.status).toBe(403);
    expect(ideaPayload.governanceDecision).toMatchObject({
      allowed: false,
      requiredRole: 'channel_admin',
    });
    expect(ownerResponse.status).toBe(403);
    expect(ownerPayload.governanceDecision).toMatchObject({
      allowed: false,
      requiredRole: 'channel_admin',
    });
    expect(reloaded.actions.find((item) => item.id === 'action-3')).toMatchObject({
      status: 'NeedsHuman',
    });
    expect(reloaded.workflowOutboxItems).toHaveLength(0);
    expect(reloaded.channelIdeaCandidateStatuses[candidate.id]).toBeUndefined();
  });

  it('submits and approves project packages through backend command endpoints', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-project': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:40:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store });

    const submitted = await service.handle(
      jsonRequest('/api/workspaces/ws-project/commands/project-submit', {
        ideaId: 'idea-roi',
        actor: 'project-owner',
      }),
    );
    const approved = await service.handle(
      jsonRequest('/api/workspaces/ws-project/commands/project-approve', {
        ideaId: 'idea-roi',
        actor: 'project-admin',
        targetSystem: 'generic',
      }),
    );
    const submittedPayload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(
      submitted,
    );
    const approvedPayload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(approved);

    expect(submitted.status).toBe(200);
    expect(submittedPayload.snapshot.projectStatuses['idea-roi']).toBe('pending_approval');
    expect(submittedPayload.snapshot.ideas.find((item) => item.id === 'idea-roi')).toMatchObject({
      status: 'Project Draft Created',
    });
    expect(approved.status).toBe(200);
    expect(approvedPayload.snapshot.projectStatuses['idea-roi']).toBe('approved');
    expect(approvedPayload.snapshot.ideas.find((item) => item.id === 'idea-roi')).toMatchObject({
      status: 'Approved Project',
    });
    expect(approvedPayload.snapshot.workflowOutboxItems[0]).toMatchObject({
      kind: 'project_handoff',
      idempotencyKey: 'project_handoff:pip-idea-roi:generic',
    });
    expect(approvedPayload.snapshot.auditEvents[0]).toMatchObject({
      action: 'project.approved',
      targetId: 'pip-idea-roi',
    });
  });

  it('requires project admin or channel admin approval token for project approval', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-project-token': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:40:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T12:40:00.000Z' });

    await service.handle(
      jsonRequest('/api/workspaces/ws-project-token/commands/project-submit', {
        ideaId: 'idea-roi',
        actor: 'project-owner',
      }),
    );
    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-project-token/commands/project-approve', {
        ideaId: 'idea-roi',
        actor: 'member-product',
        targetSystem: 'generic',
      }),
    );
    const tokenResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-project-token/approvals/admin-token', {
        channelId: 'channel-sales',
        operation: 'project_approve',
        userId: 'member-sales-owner',
      }),
    );
    const tokenPayload = await readJson<{ token: string }>(tokenResponse);
    const approved = await service.handle(
      jsonRequest('/api/workspaces/ws-project-token/commands/project-approve', {
        approvalToken: tokenPayload.token,
        ideaId: 'idea-roi',
        actor: 'member-sales-owner',
        targetSystem: 'generic',
      }),
    );
    const approvedPayload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(approved);

    expect(denied.status).toBe(403);
    expect(tokenResponse.status).toBe(200);
    expect(approved.status).toBe(200);
    expect(approvedPayload.snapshot.projectStatuses['idea-roi']).toBe('approved');
  });

  it('enforces enterprise RBAC before project submission and approval commands', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = buildProjectInitiationPackage(idea);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-project-command-member',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: idea.sourceChannelId,
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-project-command-rbac',
          },
          {
            id: 'rb-project-command-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-project-command-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-project-command-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-project-command-rbac': snapshot,
        },
      }),
      now: () => '2026-05-25T14:15:00.000Z',
    });
    const submitBody = {
      actor: 'project-owner',
      ideaId: idea.id,
    };
    const approveBody = {
      actor: 'project-admin',
      ideaId: idea.id,
      targetSystem: 'generic',
    };

    const deniedSubmit = await service.handle(
      jsonRequest('/api/workspaces/ws-project-command-rbac/commands/project-submit', submitBody, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedSubmit = await service.handle(
      jsonRequest('/api/workspaces/ws-project-command-rbac/commands/project-submit', submitBody, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedApprove = await service.handle(
      jsonRequest('/api/workspaces/ws-project-command-rbac/commands/project-approve', approveBody, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedApprove = await service.handle(
      jsonRequest('/api/workspaces/ws-project-command-rbac/commands/project-approve', approveBody, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedSubmitPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedSubmit);
    const deniedApprovePayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedApprove);
    const allowedSubmitPayload = await readJson<{ auditEvent: { action: string } }>(allowedSubmit);
    const allowedApprovePayload = await readJson<{ auditEvent: { action: string } }>(allowedApprove);

    expect(deniedSubmit.status).toBe(403);
    expect(deniedSubmitPayload.authorizationDecision.reason).toBe(
      `No role binding permits project_package.write on project_package:${projectPackage.packageId}.`,
    );
    expect(deniedApprove.status).toBe(403);
    expect(deniedApprovePayload.authorizationDecision.reason).toBe(
      `No role binding permits project_package.approve on project_package:${projectPackage.packageId}.`,
    );
    expect(allowedSubmit.status).toBe(200);
    expect(allowedSubmitPayload.auditEvent.action).toBe('project.submitted_for_approval');
    expect(allowedApprove.status).toBe(200);
    expect(allowedApprovePayload.auditEvent.action).toBe('project.approved');
  });

  it('uses request identity as the enterprise project approval actor', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:30:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-project-approve-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-project-approve-identity',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-project-approve-identity',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-project-approve-identity': snapshot,
        },
      }),
      now: () => '2026-05-25T14:30:00.000Z',
    });
    const requestOptions = {
      headers: {
        'x-cognitive-os-actor': 'workspace-admin',
      },
    };

    await service.handle(
      jsonRequest(
        '/api/workspaces/ws-project-approve-identity/commands/project-submit',
        {
          actor: 'project-owner',
          ideaId: idea.id,
        },
        requestOptions,
      ),
    );
    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-project-approve-identity/commands/project-approve',
        {
          actor: 'project-admin',
          ideaId: idea.id,
          targetSystem: 'generic',
        },
        requestOptions,
      ),
    );
    const payload = await readJson<{ auditEvent: { actor: string } }>(response);

    expect(response.status).toBe(200);
    expect(payload.auditEvent.actor).toBe('workspace-admin');
  });

  it('persists project submission and approval through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const packageId = `pip-${idea.id}`;
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-project-resource': snapshot,
      },
      now: () => '2026-05-21T12:45:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:45:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-project-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:45:00.000Z',
    });

    const submitted = await service.handle(
      jsonRequest('/api/workspaces/ws-project-resource/commands/project-submit', {
        ideaId: idea.id,
        actor: 'project-owner',
      }),
    );
    const submittedPayload = await readJson<{
      auditEvent: { action: string; id: string; targetId: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(submitted);
    const approved = await service.handle(
      jsonRequest('/api/workspaces/ws-project-resource/commands/project-approve', {
        ideaId: idea.id,
        actor: 'project-admin',
        targetSystem: 'generic',
      }),
    );
    const approvedPayload = await readJson<{
      auditEvent: { action: string; id: string; targetId: string };
      outboxItems: Array<{ id: string; kind: string; sourceId: string }>;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(approved);
    const resourceIdeas = await resourceRepository.list('ws-project-resource', 'ideas');
    const resourceProjectPackages = await resourceRepository.list(
      'ws-project-resource',
      'project_initiation_packages',
    );
    const resourceOutboxItems = await resourceRepository.list('ws-project-resource', 'workflow_outbox_items');
    const resourceAuditEvents = await resourceRepository.list('ws-project-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-project-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-project-resource');

    expect(submitted.status).toBe(200);
    expect(submittedPayload.snapshot.projectStatuses[idea.id]).toBe('pending_approval');
    expect(submittedPayload.receipt).toMatchObject({
      id: `resource-batch-project-submit-${packageId}`,
      status: 'succeeded',
    });
    expect(approved.status).toBe(200);
    expect(approvedPayload.snapshot.projectStatuses[idea.id]).toBe('approved');
    expect(approvedPayload.outboxItems[0]).toMatchObject({
      kind: 'project_handoff',
      sourceId: packageId,
    });
    expect(approvedPayload.receipt).toMatchObject({
      id: `resource-batch-project-approve-${packageId}-generic`,
      status: 'succeeded',
    });
    expect(resourceProjectPackages.find((item) => item.packageId === packageId)).toMatchObject({
      status: 'approved',
    });
    expect(resourceIdeas.find((item) => item.id === idea.id)).toMatchObject({
      status: 'Approved Project',
    });
    expect(resourceOutboxItems.find((item) => item.id === approvedPayload.outboxItems[0].id)).toMatchObject({
      kind: 'project_handoff',
      sourceId: packageId,
    });
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['project.submitted_for_approval', 'project.approved']),
    );
    expect(resourceMutationReceipts.map((receipt) => receipt.id)).toEqual(
      expect.arrayContaining([
        `resource-batch-project-submit-${packageId}`,
        `resource-batch-project-approve-${packageId}-generic`,
      ]),
    );
    expect(legacySnapshot.projectStatuses[idea.id]).toBeUndefined();
    expect(legacySnapshot.ideas.find((item) => item.id === idea.id)?.status).toBe(idea.status);
    expect(legacySnapshot.workflowOutboxItems.find((item) => item.id === approvedPayload.outboxItems[0].id)).toBeUndefined();
    expect(legacySnapshot.auditEvents.some((event) => event.id === approvedPayload.auditEvent.id)).toBe(false);
  });

  it('starts production work orders through a backend command endpoint and queues agent execution', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const readyWorkOrder = buildProductionWorkOrders(buildProductionPipeline(projectPackage)).find(
      (item) => item.status === 'ready',
    );

    expect(readyWorkOrder).toBeDefined();

    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-work-orders': {
          ...snapshot,
          projectStatuses: {
            [idea.id]: 'approved',
          },
        },
      },
      now: () => '2026-05-21T12:50:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-work-orders/commands/work-order-transition', {
        ideaId: idea.id,
        workOrderId: readyWorkOrder!.id,
        transition: 'start',
        actor: 'ai-worker',
      }),
    );
    const payload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(response);

    expect(response.status).toBe(200);
    expect(payload.snapshot.workOrderOverrides[readyWorkOrder!.id]).toMatchObject({
      status: 'running',
    });
    expect(payload.snapshot.workflowOutboxItems[0]).toMatchObject({
      kind: 'agent_run',
      sourceId: readyWorkOrder!.id,
      targetSystem: 'agent-runtime',
    });
    expect(payload.snapshot.auditEvents[0]).toMatchObject({
      action: 'work_order.started',
      targetId: readyWorkOrder!.id,
    });
  });

  it('persists production work order transitions through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const readyWorkOrder = buildProductionWorkOrders(buildProductionPipeline(projectPackage)).find(
      (item) => item.status === 'ready',
    );

    expect(readyWorkOrder).toBeDefined();

    const workspaceSnapshot = {
      ...snapshot,
      projectStatuses: {
        [idea.id]: 'approved' as const,
      },
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-work-order-resource': workspaceSnapshot,
      },
      now: () => '2026-05-21T12:50:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T12:50:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-work-order-resource', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T12:50:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-work-order-resource/commands/work-order-transition', {
        ideaId: idea.id,
        workOrderId: readyWorkOrder!.id,
        transition: 'start',
        actor: 'ai-worker',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; id: string; targetId: string };
      outboxItems: Array<{ id: string; kind: string; sourceId: string; targetSystem: string }>;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceWorkOrders = await resourceRepository.list('ws-work-order-resource', 'production_work_orders');
    const resourceOutboxItems = await resourceRepository.list('ws-work-order-resource', 'workflow_outbox_items');
    const resourceAuditEvents = await resourceRepository.list('ws-work-order-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-work-order-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-work-order-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.workOrderOverrides[readyWorkOrder!.id]).toMatchObject({
      status: 'running',
    });
    expect(payload.outboxItems[0]).toMatchObject({
      kind: 'agent_run',
      sourceId: readyWorkOrder!.id,
      targetSystem: 'agent-runtime',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'work_order.started',
      targetId: readyWorkOrder!.id,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-work-order-transition-${readyWorkOrder!.id}-start`,
      status: 'succeeded',
    });
    expect(resourceWorkOrders.find((item) => item.id === readyWorkOrder!.id)).toMatchObject({
      status: 'running',
    });
    expect(resourceOutboxItems.find((item) => item.id === payload.outboxItems[0].id)).toMatchObject({
      kind: 'agent_run',
      sourceId: readyWorkOrder!.id,
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('work_order.started');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-work-order-transition-${readyWorkOrder!.id}-start`,
      status: 'succeeded',
    });
    expect(legacySnapshot.workOrderOverrides[readyWorkOrder!.id]).toBeUndefined();
    expect(legacySnapshot.workflowOutboxItems.find((item) => item.id === payload.outboxItems[0].id)).toBeUndefined();
    expect(legacySnapshot.auditEvents.some((event) => event.id === payload.auditEvent.id)).toBe(false);
  });

  it('reviews channel knowledge packets and idea candidates through backend command endpoints', async () => {
    const { channel, candidate, packet, snapshot } = buildChannelCommandFixtures();
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel': snapshot,
      },
      now: () => '2026-05-21T13:00:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store });

    const knowledgeResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel/commands/channel-knowledge-packet-review', {
        channelId: channel.id,
        decision: 'approve',
        actor: '销售负责人',
      }),
    );
    const ideaResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel/commands/channel-idea-candidate-review', {
        channelId: channel.id,
        decision: 'accept',
        actor: '销售负责人',
      }),
    );
    const knowledgePayload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(
      knowledgeResponse,
    );
    const ideaPayload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(ideaResponse);

    expect(knowledgeResponse.status).toBe(200);
    expect(knowledgePayload.snapshot.channelKnowledgePacketStatuses[packet.id]).toBe('approved_for_sync');
    expect(knowledgePayload.snapshot.workflowOutboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceId: packet.id,
    });
    expect(ideaResponse.status).toBe(200);
    expect(ideaPayload.snapshot.channelIdeaCandidateStatuses[candidate.id]).toBe('accepted_for_research');
    expect(ideaPayload.snapshot.ideas.find((item) => item.id === candidate.idea.id)).toMatchObject({
      status: 'Researching',
    });
    expect(ideaPayload.snapshot.knowledgeCandidates.find((item) => item.id === `kc-${candidate.idea.id}`)).toBeDefined();
  });

  it('creates channel threads, discussions, and pinned items through backend command endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-suite': snapshot,
      },
      now: () => '2026-05-25T14:00:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T14:00:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-suite', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-25T14:00:00.000Z',
    });

    const threadResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite/channels/channel-sales/threads', {
        actorId: 'member-sales-owner',
        rootMessageId: 'message-sales-1',
      }),
    );
    const discussionResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite/channels/channel-sales/discussions', {
        actorId: 'member-sales-owner',
        participantIds: ['member-ai-expert'],
        sourceRefs: ['thread:thread-message-sales-1'],
        title: '预算委员会 ROI 证明',
        topic: '梳理 champion 向预算委员会转述价值的证据缺口',
        sensitivity: 'internal',
      }),
    );
    const pinResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite/channels/channel-sales/pins', {
        actorId: 'member-sales-owner',
        sourceRef: 'message:message-sales-1',
        label: '预算委员会阻塞证据',
        kind: 'message',
      }),
    );
    const firstCollidingPinResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite/channels/channel-sales/pins', {
        actorId: 'member-sales-owner',
        sourceRef: 'message:a-b',
        label: '第一条同名段 Pin',
        kind: 'message',
      }),
    );
    const secondCollidingPinResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite/channels/channel-sales/pins', {
        actorId: 'member-sales-owner',
        sourceRef: 'message/a:b',
        label: '第二条同名段 Pin',
        kind: 'message',
      }),
    );
    const threadPayload = await readJson<{
      auditEvent: { action: string };
      receipt?: { status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      thread: ChannelThread;
    }>(threadResponse);
    const discussionPayload = await readJson<{
      auditEvent: { action: string };
      discussion: ChannelDiscussion;
      receipt?: { status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(discussionResponse);
    const pinPayload = await readJson<{
      auditEvent: { action: string };
      pinnedItem: ChannelPinnedItem;
      receipt?: { status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(pinResponse);
    const firstCollidingPinPayload = await readJson<{
      pinnedItem: ChannelPinnedItem;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(firstCollidingPinResponse);
    const secondCollidingPinPayload = await readJson<{
      pinnedItem: ChannelPinnedItem;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(secondCollidingPinResponse);
    const resourceThreads = await resourceRepository.list('ws-channel-suite', 'channel_threads');
    const resourceDiscussions = await resourceRepository.list('ws-channel-suite', 'channel_discussions');
    const resourcePinnedItems = await resourceRepository.list('ws-channel-suite', 'channel_pinned_items');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-suite', 'audit_events');

    expect(threadResponse.status).toBe(200);
    expect(threadPayload.thread).toMatchObject({
      channelId: 'channel-sales',
      rootMessageId: 'message-sales-1',
    });
    expect(threadPayload.snapshot.channelThreads.find((thread) => thread.id === threadPayload.thread.id)).toEqual(
      threadPayload.thread,
    );
    expect(threadPayload.auditEvent.action).toBe('channel.thread_created');
    expect(threadPayload.receipt).toMatchObject({ status: 'succeeded' });
    expect(discussionResponse.status).toBe(200);
    expect(discussionPayload.discussion).toMatchObject({
      parentChannelId: 'channel-sales',
      title: '预算委员会 ROI 证明',
      topic: '梳理 champion 向预算委员会转述价值的证据缺口',
    });
    expect(discussionPayload.snapshot.channelDiscussions.find((item) => item.id === discussionPayload.discussion.id)).toEqual(
      discussionPayload.discussion,
    );
    expect(discussionPayload.auditEvent.action).toBe('channel.discussion_created');
    expect(pinResponse.status).toBe(200);
    expect(pinPayload.pinnedItem).toMatchObject({
      channelId: 'channel-sales',
      sourceRef: 'message:message-sales-1',
      label: '预算委员会阻塞证据',
      kind: 'message',
    });
    expect(pinPayload.snapshot.channelPinnedItems.find((item) => item.id === pinPayload.pinnedItem.id)).toEqual(
      pinPayload.pinnedItem,
    );
    expect(pinPayload.auditEvent.action).toBe('channel.item_pinned');
    expect(firstCollidingPinResponse.status).toBe(200);
    expect(secondCollidingPinResponse.status).toBe(200);
    expect(firstCollidingPinPayload.pinnedItem.id).not.toBe(secondCollidingPinPayload.pinnedItem.id);
    expect(resourcePinnedItems.find((item) => item.sourceRef === 'message:a-b')).toEqual(
      firstCollidingPinPayload.pinnedItem,
    );
    expect(resourcePinnedItems.find((item) => item.sourceRef === 'message/a:b')).toEqual(
      secondCollidingPinPayload.pinnedItem,
    );
    expect(secondCollidingPinPayload.snapshot.channelPinnedItems).toEqual(
      expect.arrayContaining([firstCollidingPinPayload.pinnedItem, secondCollidingPinPayload.pinnedItem]),
    );
    expect(resourceThreads).toContainEqual(threadPayload.thread);
    expect(resourceDiscussions).toContainEqual(discussionPayload.discussion);
    expect(resourcePinnedItems).toContainEqual(pinPayload.pinnedItem);
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['channel.thread_created', 'channel.discussion_created', 'channel.item_pinned']),
    );
  });

  it('persists channel thread follow and read state through backend command endpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:10:00.000Z');
    const rootMessage = snapshot.channelMessages.find((message) => message.id === 'message-sales-1')!;
    const thread: ChannelThread = {
      id: `thread-${rootMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: rootMessage.id,
      title: rootMessage.content.slice(0, 48),
      participantIds: [rootMessage.authorId],
      followerIds: [],
      replyCount: 1,
      unreadByUserIds: ['member-sales-owner'],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-25T14:05:00.000Z',
      updatedAt: '2026-05-25T14:05:00.000Z',
    };
    const workspaceSnapshot = {
      ...snapshot,
      channelThreads: [thread],
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T14:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-thread-state', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-thread-state': workspaceSnapshot,
        },
      }),
      now: () => '2026-05-25T14:10:00.000Z',
    });

    const followResponse = await service.handle(
      jsonRequest(`/api/workspaces/ws-channel-thread-state/channels/channel-sales/threads/${thread.id}/follow`, {
        actorId: 'member-sales-owner',
      }),
    );
    const followPayload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      thread: ChannelThread;
    }>(followResponse);
    const readResponse = await service.handle(
      jsonRequest(`/api/workspaces/ws-channel-thread-state/channels/channel-sales/threads/${thread.id}/read`, {
        actorId: 'member-sales-owner',
      }),
    );
    const readPayload = await readJson<{
      auditEvent: { action: string; id: string; targetId: string; targetType: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      thread: ChannelThread;
    }>(readResponse);
    const readReceiptEventsResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-thread-state/channels/channel-sales/read-receipts/events?since=2026-05-25T14:09:00.000Z&limit=20`,
      ),
    );
    const readReceiptEventsPayload = await readJson<{
      events: Array<{
        actorId: string;
        actorName: string;
        auditEventId: string;
        channelId: string;
        readAt: string;
        sourceRefs: string[];
        threadId: string;
      }>;
    }>(readReceiptEventsResponse);
    const resourceThreads = await resourceRepository.list('ws-channel-thread-state', 'channel_threads');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-thread-state', 'audit_events');

    expect(followResponse.status).toBe(200);
    expect(followPayload.thread.followerIds).toContain('member-sales-owner');
    expect(followPayload.auditEvent).toMatchObject({
      action: 'channel.thread_followed',
      targetId: thread.id,
      targetType: 'ChannelThread',
    });
    expect(followPayload.receipt).toMatchObject({
      id: `resource-batch-channel-thread-follow-${thread.id}`,
      status: 'succeeded',
    });
    expect(readResponse.status).toBe(200);
    expect(readPayload.thread.unreadByUserIds).not.toContain('member-sales-owner');
    expect(readPayload.thread.readReceiptsByUserId?.['member-sales-owner']).toEqual({
      actorId: 'member-sales-owner',
      readAt: '2026-05-25T14:10:00.000Z',
      threadId: thread.id,
    });
    expect(readPayload.auditEvent).toMatchObject({
      action: 'channel.thread_read',
      targetId: thread.id,
      targetType: 'ChannelThread',
    });
    expect(readPayload.receipt).toMatchObject({
      id: `resource-batch-channel-thread-read-${thread.id}`,
      status: 'succeeded',
    });
    expect(readReceiptEventsResponse.status).toBe(200);
    expect(readReceiptEventsPayload.events[0]).toMatchObject({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      auditEventId: readPayload.auditEvent.id,
      channelId: 'channel-sales',
      readAt: '2026-05-25T14:10:00.000Z',
      sourceRefs: [`channel:channel-sales`, `channel-thread:${thread.id}`, 'channel-member:member-sales-owner'],
      threadId: thread.id,
    });
    expect(resourceThreads.find((item) => item.id === thread.id)).toMatchObject({
      followerIds: ['member-sales-owner'],
      readReceiptsByUserId: {
        'member-sales-owner': {
          actorId: 'member-sales-owner',
          readAt: '2026-05-25T14:10:00.000Z',
          threadId: thread.id,
        },
      },
      unreadByUserIds: [],
    });
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['channel.thread_followed', 'channel.thread_read']),
    );
    expect(readPayload.snapshot.channelThreads.find((item) => item.id === thread.id)).toMatchObject({
      followerIds: ['member-sales-owner'],
      readReceiptsByUserId: {
        'member-sales-owner': {
          actorId: 'member-sales-owner',
          readAt: '2026-05-25T14:10:00.000Z',
          threadId: thread.id,
        },
      },
      unreadByUserIds: [],
    });
  });

  it('persists channel notification preferences with audit evidence', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T11:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-notification-preference': snapshot,
      },
      now: () => '2026-06-14T11:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T11:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-notification-preference/channels/channel-sales/notification-preference', {
        actorId: 'member-sales-owner',
        notificationLevel: 'mentions',
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      preference: {
        channelId: string;
        notificationLevel: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-notification-preference');

    expect(response.status).toBe(200);
    expect(payload.preference).toMatchObject({
      channelId: 'channel-sales',
      notificationLevel: 'mentions',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel.notification_preference_updated',
      targetId: 'channel-sales',
      targetType: 'UserChannelPreference',
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      actorId: 'member-sales-owner',
      notificationLevel: 'mentions',
      sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
    });
    expect(payload.snapshot.userChannelPreferences['channel-sales'].notificationLevel).toBe('mentions');
    expect(persisted.userChannelPreferences['channel-sales'].notificationLevel).toBe('mentions');
    expect(persisted.auditEvents.map((event) => event.action)).toContain('channel.notification_preference_updated');
  });

  it('persists channel notification keywords with preference audit evidence', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-notification-keywords': snapshot,
      },
      now: () => '2026-06-14T12:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T12:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-notification-keywords/channels/channel-sales/notification-preference', {
        actorId: 'member-sales-owner',
        notificationKeywords: [' ROI ', '预算委员会', 'ROI', ''],
        notificationLevel: 'mentions',
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      preference: {
        channelId: string;
        notificationKeywords?: string[];
        notificationLevel: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-notification-keywords');

    expect(response.status).toBe(200);
    expect(payload.preference).toMatchObject({
      channelId: 'channel-sales',
      notificationKeywords: ['ROI', '预算委员会'],
      notificationLevel: 'mentions',
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      notificationKeywords: ['ROI', '预算委员会'],
      notificationLevel: 'mentions',
    });
    expect(payload.snapshot.userChannelPreferences['channel-sales'].notificationKeywords).toEqual(['ROI', '预算委员会']);
    expect(persisted.userChannelPreferences['channel-sales'].notificationKeywords).toEqual(['ROI', '预算委员会']);
  });

  it('creates channel list items from messages through a list command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T15:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T15:00:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-list-command', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-list-command': snapshot,
        },
      }),
      now: () => '2026-05-25T15:00:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-list-command/channels/channel-sales/lists/list-channel-sales-experiment_tracker/items/from-message',
        {
          actorId: 'member-sales-owner',
          messageId: 'message-sales-1',
        },
      ),
    );
    const replayResponse = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-list-command/channels/channel-sales/lists/list-channel-sales-experiment_tracker/items/from-message',
        {
          actorId: 'member-sales-owner',
          messageId: 'message-sales-1',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent?: { action: string };
      idempotentReplay?: boolean;
      item: { channelId: string; id: string; listId: string; sourceRefs: string[] };
      receipt?: { status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const replayPayload = await readJson<{
      idempotentReplay?: boolean;
      item: { id: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(replayResponse);
    const resourceItems = await resourceRepository.list('ws-channel-list-command', 'channel_list_items');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-list-command', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.item).toMatchObject({
      channelId: 'channel-sales',
      listId: 'list-channel-sales-experiment_tracker',
    });
    expect(payload.item.sourceRefs).toEqual(
      expect.arrayContaining([
        'channel:channel-sales',
        'list:list-channel-sales-experiment_tracker',
        'message:message-sales-1',
      ]),
    );
    expect(payload.snapshot.channelListItems.find((item) => item.id === payload.item.id)).toEqual(payload.item);
    expect(payload.auditEvent?.action).toBe('channel_list.item_created');
    expect(payload.receipt).toMatchObject({ status: 'succeeded' });
    expect(replayResponse.status).toBe(200);
    expect(replayPayload.item.id).toBe(payload.item.id);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.snapshot.channelListItems.filter((item) => item.id === payload.item.id)).toHaveLength(1);
    expect(resourceItems.filter((item) => item.id === payload.item.id)).toHaveLength(1);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel_list.item_created');
  });

  it('runs published List item updated Workflow Builder triggers after channel list item updates', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T10:00:00.000Z');
    let currentTime = '2026-06-13T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-list-item-updated-workflow-event': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const createItemResponse = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-list-item-updated-workflow-event/channels/channel-sales/lists/list-channel-sales-experiment_tracker/items/from-message',
        {
          actorId: 'member-sales-owner',
          messageId: 'message-sales-1',
        },
      ),
    );
    const createItemPayload = await readJson<{ item: ChannelListItem }>(createItemResponse);
    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-list-item-updated-workflow-event/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: 'List 项已更新：{{event.list_item_title}} / {{event.status}} / {{event.changed_field_ids}}',
              variables: ['event.list_item_title', 'event.status', 'event.changed_field_ids'],
            },
            id: 'step-send-list-item-updated-alert',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['List 项更新', '向频道发送消息'],
        trigger: 'List 项更新',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-13T10:10:00.000Z';
    const updateResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-list-item-updated-workflow-event/channels/channel-sales/lists/list-channel-sales-experiment_tracker/items/${createItemPayload.item.id}`,
        {
          actorId: 'member-sales-owner',
          fieldValues: {
            metric: 'ROI 证明覆盖率',
          },
          status: 'in_progress',
          title: '预算 ROI 证明链路实验',
        },
        {
          headers: {
            'idempotency-key': 'list-item-update-roi-proof',
          },
          method: 'PATCH',
        },
      ),
    );
    const updatePayload = await readJson<{
      auditEvent: { action: string };
      item: ChannelListItem;
      workflowEvent?: {
        createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
        runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      };
    }>(updateResponse);

    expect(updateResponse.status).toBe(200);
    expect(updatePayload.item).toMatchObject({
      id: createItemPayload.item.id,
      status: 'in_progress',
      title: '预算 ROI 证明链路实验',
    });
    expect(updatePayload.item.fieldValues.metric).toBe('ROI 证明覆盖率');
    expect(updatePayload.auditEvent.action).toBe('channel_list.item_updated');
    expect(updatePayload.workflowEvent?.runs).toHaveLength(1);
    expect(updatePayload.workflowEvent?.createdMessages).toHaveLength(1);
    expect(updatePayload.workflowEvent?.runs[0].sourceRefs).toEqual(
      expect.arrayContaining([
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-event:${draftPayload.draft.id}:list-item:${createItemPayload.item.id}:updated:list-item-update-roi-proof`,
        `channel-list-item:${createItemPayload.item.id}`,
      ]),
    );
    expect(updatePayload.workflowEvent?.runs[0].inputVariables).toMatchObject({
      'event.changed_field_ids': 'metric',
      'event.list_item_title': '预算 ROI 证明链路实验',
      'event.status': 'in_progress',
    });
    expect(updatePayload.workflowEvent?.createdMessages[0]).toMatchObject({
      authorName: '销售负责人',
      content: 'List 项已更新：预算 ROI 证明链路实验 / in_progress / metric',
    });

    currentTime = '2026-06-13T10:11:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-list-item-updated-workflow-event/channels/channel-sales/lists/list-channel-sales-experiment_tracker/items/${createItemPayload.item.id}`,
        {
          actorId: 'member-sales-owner',
          fieldValues: {
            metric: 'ROI 证明覆盖率',
          },
          status: 'in_progress',
          title: '预算 ROI 证明链路实验',
        },
        {
          headers: {
            'idempotency-key': 'list-item-update-roi-proof',
          },
          method: 'PATCH',
        },
      ),
    );
    const replayPayload = await readJson<{
      idempotentReplay?: boolean;
      workflowEvent?: {
        idempotentReplay?: boolean;
        runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      };
    }>(replayResponse);
    const persisted = await store.getSnapshot('ws-channel-list-item-updated-workflow-event');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.workflowEvent?.idempotentReplay).toBe(true);
    expect(replayPayload.workflowEvent?.runs).toEqual(updatePayload.workflowEvent?.runs);
    expect(persisted.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
  });

  it('persists channel huddle notes through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T16:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T16:00:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-huddle-note-resource', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-huddle-note-resource': snapshot,
        },
      }),
      now: () => '2026-05-25T16:00:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-huddle-note-resource/channels/channel-sales/huddle-notes', {
        actorId: 'member-sales-owner',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; metadata?: { sourceRefs?: string[] }; targetId: string; targetType: string };
      note: ChannelHuddleNote;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceNotes = await resourceRepository.list('ws-channel-huddle-note-resource', 'channel_huddle_notes');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-huddle-note-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-channel-huddle-note-resource',
      'backend_resource_mutation_receipts',
    );

    expect(response.status).toBe(200);
    expect(payload.note).toMatchObject({
      channelId: 'channel-sales',
      createdBy: 'member-sales-owner',
      status: 'ready',
      title: '客户 ROI 对齐会',
    });
    expect(payload.note.summary).toContain('AI 总结');
    expect(payload.note.actionRecommendations).toEqual(['补充 ROI 决策人反对证据，并标注负责人和截止时间。']);
    expect(payload.note.opportunityLeads).toEqual([]);
    expect(payload.note.sourceRefs).toContain('channel:channel-sales');
    expect(payload.note.sourceRefs.some((sourceRef) => sourceRef.startsWith('message:message-sales-'))).toBe(true);
    expect(payload.auditEvent).toMatchObject({
      action: 'huddle.notes_created',
      targetId: payload.note.id,
      targetType: 'ChannelHuddleNote',
    });
    expect(payload.auditEvent.metadata?.sourceRefs).toEqual(expect.arrayContaining(payload.note.sourceRefs));
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-huddle-note-${payload.note.id}`,
      status: 'succeeded',
    });
    expect(resourceNotes).toContainEqual(payload.note);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('huddle.notes_created');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-channel-huddle-note-${payload.note.id}`,
      status: 'succeeded',
    });
    expect(payload.snapshot.channelHuddleNotes.find((note) => note.id === payload.note.id)).toEqual(payload.note);
  });

  it('persists Workflow Builder drafts through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-draft': snapshot,
      },
      now: () => '2026-06-11T10:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-11T10:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-draft/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        steps: ['筛选频道消息', '在表单中收集信息', '写入审批队列'],
        trigger: 'Webhook 传入',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; metadata?: { sourceRefs?: string[] }; targetId: string; targetType: string };
      draft: { channelId: string; id: string; sourceRefs: string[]; status: string; steps: string[]; trigger: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-draft');

    expect(response.status).toBe(200);
    expect(payload.draft).toMatchObject({
      channelId: 'channel-sales',
      status: 'draft',
      steps: ['筛选频道消息', '在表单中收集信息', '写入审批队列'],
      trigger: 'Webhook 传入',
    });
    expect(payload.draft.sourceRefs).toEqual(['channel:channel-sales', 'channel-member:member-sales-owner']);
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.draft_saved',
      targetId: payload.draft.id,
      targetType: 'ChannelWorkflowDraft',
    });
    expect(payload.auditEvent.metadata?.sourceRefs).toEqual(payload.draft.sourceRefs);
    expect(payload.snapshot.channelWorkflowDrafts.find((draft) => draft.id === payload.draft.id)).toEqual(payload.draft);
    expect(persisted.channelWorkflowDrafts.find((draft) => draft.id === payload.draft.id)).toEqual(payload.draft);
  });

  it('queues public workflow publish requests for super admin approval through the backend boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-public-workflow-scope-approval': snapshot,
      },
      now: () => '2026-06-14T09:25:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T09:25:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-public-workflow-scope-approval/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        scope: {
          channelIds: ['channel-sales', 'channel-review'],
          kind: 'public',
        },
        status: 'published',
        steps: ['汇总多个频道消息', '向频道发送消息'],
        title: '跨频道风险同步',
        trigger: '消息发布',
      }),
    );
    const payload = await readJson<{
      auditEvent: { metadata?: { publishReview?: string; requiredApproverRole?: string; workflowScopeKind?: string } };
      draft: {
        approval?: { requiredApproverRole?: string; status?: string };
        id: string;
        scope?: { channelIds: string[]; kind: string; requiredApproverRole?: string };
        status: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-public-workflow-scope-approval');
    const approvalItem = persisted.workflowOutboxItems.find(
      (item) => item.kind === 'human_approval' && item.sourceType === 'ChannelWorkflowDraft',
    );

    expect(response.status).toBe(200);
    expect(payload.draft.status).toBe('draft');
    expect(payload.draft.scope).toMatchObject({
      channelIds: ['channel-sales', 'channel-review'],
      kind: 'public',
      requiredApproverRole: 'super_admin',
    });
    expect(payload.draft.approval).toMatchObject({
      requiredApproverRole: 'super_admin',
      status: 'pending',
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      publishReview: 'pending',
      requiredApproverRole: 'super_admin',
      workflowScopeKind: 'public',
    });
    expect(approvalItem).toMatchObject({
      kind: 'human_approval',
      sourceId: payload.draft.id,
      sourceType: 'ChannelWorkflowDraft',
      status: 'queued',
      targetSystem: 'human-approval',
    });
    expect(approvalItem?.payload).toMatchObject({
      channelIds: ['channel-sales', 'channel-review'],
      operation: 'channel_workflow_publish',
      requiredRole: 'super_admin',
      targetId: payload.draft.id,
      targetType: 'ChannelWorkflowDraft',
      workflowScopeKind: 'public',
    });
    expect(payload.snapshot.workflowOutboxItems.find((item) => item.id === approvalItem?.id)).toEqual(approvalItem);
  });

  it('allows personal workflow drafts to read channels the actor can access without public approval', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-personal-workflow-read-scope': snapshot,
      },
      now: () => '2026-06-14T09:40:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T09:40:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-personal-workflow-read-scope/channels/channel-personal-member-sales-owner/workflow-drafts',
        {
          actorId: 'member-personal-sales-owner',
          scope: {
            kind: 'personal',
            readChannelIds: ['channel-sales'],
          },
          status: 'published',
          steps: ['读取 B2C 最新消息', '向个人频道发送消息'],
          title: '我的 B2C 消息摘要',
          trigger: '消息发布',
        },
      ),
    );
    const payload = await readJson<{
      draft: {
        approval?: { status?: string };
        scope?: { kind: string; readChannelIds?: string[]; requiredApproverRole?: string };
        status: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-personal-workflow-read-scope');

    expect(response.status).toBe(200);
    expect(payload.draft.status).toBe('published');
    expect(payload.draft.scope).toMatchObject({
      kind: 'personal',
      readChannelIds: ['channel-sales'],
      requiredApproverRole: 'self',
    });
    expect(payload.draft.approval).toMatchObject({ status: 'not_required' });
    expect(persisted.workflowOutboxItems.some((item) => item.sourceType === 'ChannelWorkflowDraft')).toBe(false);
  });

  it('rejects personal workflow drafts that try to read inaccessible channels', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-personal-workflow-read-denied': snapshot,
      },
      now: () => '2026-06-14T09:45:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T09:45:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-personal-workflow-read-denied/channels/channel-personal-member-sales-owner/workflow-drafts',
        {
          actorId: 'member-personal-sales-owner',
          scope: {
            kind: 'personal',
            readChannelIds: ['channel-review'],
          },
          status: 'published',
          steps: ['读取增长专项消息', '向个人频道发送消息'],
          title: '我的增长专项摘要',
          trigger: '消息发布',
        },
      ),
    );
    const payload = await readJson<{ error: string; unauthorizedChannelIds: string[] }>(response);
    const persisted = await store.getSnapshot('ws-personal-workflow-read-denied');

    expect(response.status).toBe(403);
    expect(payload).toEqual({
      error: 'Personal workflow read scope contains channels the actor cannot access.',
      unauthorizedChannelIds: ['channel-review'],
    });
    expect(persisted.channelWorkflowDrafts).toEqual(snapshot.channelWorkflowDrafts);
  });

  it('preserves workflow generation source refs when saving generated drafts through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-generated-draft': snapshot,
      },
      now: () => '2026-06-14T09:16:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T09:16:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-generated-draft/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-ui-001'],
        steps: ['筛选频道消息', '向频道发送消息'],
        title: '每日销售风险摘要',
        trigger: '按时间表',
      }),
    );
    const payload = await readJson<{
      auditEvent: { metadata?: { sourceRefs?: string[] } };
      draft: { id: string; sourceRefs: string[] };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-generated-draft');

    expect(response.status).toBe(200);
    expect(payload.draft.sourceRefs).toEqual([
      'channel:channel-sales',
      'channel-member:member-sales-owner',
      'workflow-generation:model-run-ui-001',
    ]);
    expect(payload.auditEvent.metadata?.sourceRefs).toEqual(payload.draft.sourceRefs);
    expect(payload.snapshot.channelWorkflowDrafts.find((draft) => draft.id === payload.draft.id)?.sourceRefs).toEqual(
      payload.draft.sourceRefs,
    );
    expect(persisted.channelWorkflowDrafts.find((draft) => draft.id === payload.draft.id)?.sourceRefs).toEqual(
      payload.draft.sourceRefs,
    );
  });

  it('rejects publishing generated workflow drafts with validation errors', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:30:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-generated-workflow-publish-validation': snapshot,
      },
      now: () => '2026-06-14T09:35:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T09:35:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-generated-workflow-publish-validation/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-invalid-publish'],
        status: 'published',
        stepDetails: [
          {
            config: {
              externalAction: {
                operation: 'jira.issue.create',
                payloadSchemaRef: 'jira.issue.create.v1',
                receiptSchemaRef: 'jira.issue.receipt.v1',
                targetSystem: 'jira',
              },
              humanCheckpointRequired: true,
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-invalid-publish'],
            },
            id: 'step-generated-jira-action',
            label: '提交 Jira 建单意图',
            type: 'external_action_request',
          },
        ],
        steps: ['识别客户风险', '提交 Jira 建单意图'],
        title: '无审批 Jira 建单',
        trigger: '消息发布',
      }),
    );
    const payload = await readJson<{
      error: string;
      reliabilityRecord: {
        kind: string;
        sourceRefs: string[];
        status: string;
        workflowDraftId?: string;
      };
      remediation: {
        failureReason: string;
        remediationAction: string;
        workflowDraftId: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      validationIssues: Array<{ code: string; severity: string }>;
    }>(response);
    const persisted = await store.getSnapshot('ws-generated-workflow-publish-validation');

    expect(response.status).toBe(422);
    expect(payload.error).toContain('validation errors');
    expect(payload.validationIssues).toContainEqual(
      expect.objectContaining({
        code: 'missing_required_checkpoint',
        severity: 'error',
      }),
    );
    expect(payload.reliabilityRecord).toMatchObject({
      kind: 'generation_validation',
      status: 'failed',
    });
    expect(payload.reliabilityRecord.sourceRefs).toEqual(
      expect.arrayContaining(['channel:channel-sales', 'workflow-generation:model-run-invalid-publish']),
    );
    expect(payload.remediation).toMatchObject({
      remediationAction: 'edit_draft',
      workflowDraftId: payload.reliabilityRecord.workflowDraftId,
    });
    expect(payload.remediation.failureReason).toContain('missing_required_checkpoint');
    expect(payload.snapshot.channelWorkflowDrafts).toHaveLength(snapshot.channelWorkflowDrafts.length);
    expect(payload.snapshot.workflowReliabilityRecords).toContainEqual(payload.reliabilityRecord);
    expect(persisted.channelWorkflowDrafts).toHaveLength(snapshot.channelWorkflowDrafts.length);
    expect(persisted.workflowReliabilityRecords).toContainEqual(payload.reliabilityRecord);
  });

  it('generates a validated Workflow Builder generation draft candidate without saving a draft', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-workflow-generation': snapshot,
      },
      now: () => '2026-06-14T09:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T09:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-workflow-generation/channels/channel-sales/workflow-generations', {
        actorId: 'member-sales-owner',
        prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
        sourceRefs: ['channel:channel-sales'],
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      candidate: {
        riskSummary: { highestRiskLevel: string; requiresHumanReview: boolean };
        sourceRefs: string[];
        steps: string[];
        title: string;
        trigger: string;
        validationIssues: Array<{ code: string; severity: string }>;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-workflow-generation');

    expect(response.status).toBe(200);
    expect(payload.candidate).toMatchObject({
      riskSummary: {
        highestRiskLevel: 'L0',
        requiresHumanReview: false,
      },
      sourceRefs: ['channel:channel-sales', 'workflow-generation:workflow-generation-2026-06-14T09-05-00-000Z'],
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日销售风险摘要',
      trigger: '按时间表',
      validationIssues: [],
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.generation_candidate_created',
      targetType: 'ChannelWorkflowGenerationCandidate',
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
      sourceRefs: payload.candidate.sourceRefs,
      validationIssueCodes: [],
    });
    expect(payload.snapshot.channelWorkflowDrafts).toHaveLength(snapshot.channelWorkflowDrafts.length);
    expect(persisted.channelWorkflowDrafts).toHaveLength(snapshot.channelWorkflowDrafts.length);
  });

  it('replays Workflow Builder generation requests by idempotency key', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-workflow-generation-replay': snapshot,
      },
      now: () => '2026-06-14T10:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T10:05:00.000Z',
    });
    const requestBody = {
      actorId: 'member-sales-owner',
      prompt: '收到客户风险消息后生成 Jira 草稿并等待负责人确认。',
      sourceRefs: ['channel:channel-sales'],
    };

    const first = await service.handle(
      jsonRequest('/api/workspaces/ws-workflow-generation-replay/channels/channel-sales/workflow-generations', requestBody, {
        headers: { 'idempotency-key': 'workflow-generation-risk-001' },
      }),
    );
    const second = await service.handle(
      jsonRequest('/api/workspaces/ws-workflow-generation-replay/channels/channel-sales/workflow-generations', requestBody, {
        headers: { 'idempotency-key': 'workflow-generation-risk-001' },
      }),
    );
    const firstPayload = await readJson<{ auditEvent: AuditEvent; candidate: { id: string } }>(first);
    const secondPayload = await readJson<{
      auditEvent: AuditEvent;
      candidate: { id: string; riskSummary: { hasExternalActions: boolean; requiresHumanReview: boolean } };
      idempotentReplay?: boolean;
    }>(second);
    const persisted = await store.getSnapshot('ws-workflow-generation-replay');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(secondPayload.idempotentReplay).toBe(true);
    expect(secondPayload.candidate).toMatchObject({
      id: firstPayload.candidate.id,
      riskSummary: {
        hasExternalActions: true,
        requiresHumanReview: true,
      },
    });
    expect(secondPayload.auditEvent.id).toBe(firstPayload.auditEvent.id);
    expect(
      persisted.auditEvents.filter((event) => event.action === 'channel_workflow.generation_candidate_created'),
    ).toHaveLength(1);
  });

  it('does not execute generated workflow drafts with validation errors', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:00:00.000Z');
    const invalidGeneratedDraft: ChannelWorkflowDraft = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-14T10:01:00.000Z',
      id: 'workflow-draft-generated-invalid-jira',
      sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-invalid-jira'],
      status: 'published',
      stepDetails: [
        {
          config: {
            externalAction: {
              operation: 'jira.issue.create',
              payloadSchemaRef: 'jira.issue.create.v1',
              receiptSchemaRef: 'jira.issue.receipt.v1',
              targetSystem: 'jira',
            },
            humanCheckpointRequired: true,
            riskLevel: 'L3',
            sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-invalid-jira'],
          },
          id: 'step-generated-jira-action',
          label: '提交 Jira 建单意图',
          type: 'external_action_request',
        },
      ],
      steps: ['识别客户风险', '提交 Jira 建单意图'],
      title: '无审批 Jira 建单',
      trigger: '消息发布',
      updatedAt: '2026-06-14T10:01:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-generated-workflow-validation-gate': {
          ...snapshot,
          channelWorkflowDrafts: [invalidGeneratedDraft],
        },
      },
      now: () => '2026-06-14T10:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T10:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-generated-workflow-validation-gate/channels/channel-sales/workflow-drafts/${invalidGeneratedDraft.id}/runs`,
        {
          actorId: 'member-sales-owner',
        },
      ),
    );
    const payload = await readJson<{
      error: string;
      reliabilityRecord: {
        idempotencyKey: string;
        kind: string;
        status: string;
        workflowDraftId?: string;
      };
      remediation: {
        failureReason: string;
        remediationAction: string;
        workflowDraftId: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      validationIssues: Array<{ code: string; severity: string }>;
    }>(response);
    const persisted = await store.getSnapshot('ws-generated-workflow-validation-gate');

    expect(response.status).toBe(422);
    expect(payload.error).toContain('validation errors');
    expect(payload.validationIssues).toContainEqual(
      expect.objectContaining({
        code: 'missing_required_checkpoint',
        severity: 'error',
      }),
    );
    expect(payload.reliabilityRecord).toMatchObject({
      idempotencyKey: `workflow-generation-validation:ws-generated-workflow-validation-gate:${invalidGeneratedDraft.id}`,
      kind: 'generation_validation',
      status: 'failed',
      workflowDraftId: invalidGeneratedDraft.id,
    });
    expect(payload.remediation).toMatchObject({
      remediationAction: 'edit_draft',
      workflowDraftId: invalidGeneratedDraft.id,
    });
    expect(payload.remediation.failureReason).toContain('missing_required_checkpoint');
    expect(payload.snapshot.channelWorkflowRuns).toHaveLength(0);
    expect(payload.snapshot.workflowReliabilityRecords).toContainEqual(payload.reliabilityRecord);
    expect(persisted.channelWorkflowRuns).toHaveLength(0);
    expect(persisted.workflowReliabilityRecords).toContainEqual(payload.reliabilityRecord);
  });

  it('records scheduler catch-up windows without duplicate scheduled runs', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T11:00:00.000Z');
    let currentTime = '2026-06-14T11:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-scheduler-catch-up-reliability': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });
    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-scheduler-catch-up-reliability/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        schedule: {
          frequency: 'daily',
          interval: 1,
          startAt: '2026-06-14T11:10:00.000Z',
          timezone: 'Asia/Shanghai',
        },
        status: 'published',
        steps: ['筛选频道消息', '写入审批队列'],
        trigger: '按时间表',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-14T11:10:00.000Z';
    const firstResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-scheduler-catch-up-reliability/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        catchUpFrom: '2026-06-14T11:00:00.000Z',
        catchUpTo: '2026-06-14T11:10:00.000Z',
        scheduledAt: '2026-06-14T11:10:00.000Z',
      }),
    );
    const firstPayload = await readJson<{
      reliabilityRecord: { idempotencyKey: string; kind: string; status: string; workflowDraftId?: string };
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(firstResponse);

    currentTime = '2026-06-14T11:11:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-scheduler-catch-up-reliability/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        catchUpFrom: '2026-06-14T11:00:00.000Z',
        catchUpTo: '2026-06-14T11:10:00.000Z',
        scheduledAt: '2026-06-14T11:10:00.000Z',
      }),
    );
    const replayPayload = await readJson<{
      idempotentReplay?: boolean;
      reliabilityRecord: { idempotencyKey: string; kind: string; status: string; workflowDraftId?: string };
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(replayResponse);
    const persisted = await store.getSnapshot('ws-scheduler-catch-up-reliability');

    expect(firstResponse.status).toBe(200);
    expect(firstPayload.runs).toHaveLength(1);
    expect(firstPayload.reliabilityRecord).toMatchObject({
      idempotencyKey: 'workflow-scheduled-tick:ws-scheduler-catch-up-reliability:2026-06-14T11:10:00.000Z',
      kind: 'scheduled_tick',
      status: 'recorded',
      workflowDraftId: draftPayload.draft.id,
    });
    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.runs).toEqual(firstPayload.runs);
    expect(replayPayload.reliabilityRecord).toMatchObject({
      idempotencyKey: firstPayload.reliabilityRecord.idempotencyKey,
      kind: 'scheduled_tick',
      status: 'replayed',
      workflowDraftId: draftPayload.draft.id,
    });
    expect(persisted.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
    expect(
      persisted.workflowReliabilityRecords.filter(
        (record) => record.idempotencyKey === firstPayload.reliabilityRecord.idempotencyKey,
      ),
    ).toHaveLength(1);
  });

  it('moves failed workflow outbox items to dead letter after retry exhaustion', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T12:00:00.000Z');
    const queuedOutboxItem: WorkflowOutboxItem = {
      attempts: 2,
      createdAt: '2026-06-14T12:01:00.000Z',
      id: 'workflow-outbox-dead-letter-generated-action',
      idempotencyKey: 'external-action:generated-action',
      kind: 'external_action',
      maxAttempts: 3,
      payload: {
        channelId: 'channel-sales',
        workflowDraftId: 'workflow-draft-generated-action',
        workflowRunId: 'workflow-run-generated-action',
      },
      sourceId: 'workflow-run-generated-action',
      sourceType: 'ChannelWorkflowRun',
      status: 'queued',
      summary: 'Generated workflow external action should dead-letter after exhaustion.',
      targetSystem: 'external-action',
      updatedAt: '2026-06-14T12:01:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-workflow-outbox-dead-letter-reliability': {
          ...snapshot,
          workflowOutboxItems: [queuedOutboxItem],
        },
      },
      now: () => '2026-06-14T12:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T12:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workflow-outbox/run-batch', {
        defaultOutcome: 'fail',
        workspaceId: 'ws-workflow-outbox-dead-letter-reliability',
      }),
    );
    const payload = await readJson<{
      reliabilityRecords: Array<{ idempotencyKey: string; kind: string; status: string; workflowRunId?: string }>;
      summary: { deadLetter: number };
    }>(response);
    const persisted = await store.getSnapshot('ws-workflow-outbox-dead-letter-reliability');

    expect(response.status).toBe(200);
    expect(payload.summary.deadLetter).toBe(1);
    expect(payload.reliabilityRecords).toContainEqual(
      expect.objectContaining({
        idempotencyKey: `workflow-outbox-dead-letter:ws-workflow-outbox-dead-letter-reliability:${queuedOutboxItem.id}`,
        kind: 'dead_letter',
        status: 'dead_lettered',
        workflowRunId: 'workflow-run-generated-action',
      }),
    );
    expect(persisted.workflowOutboxItems[0]).toMatchObject({
      attempts: 3,
      deadLetteredAt: '2026-06-14T12:05:00.000Z',
      status: 'dead_letter',
    });
    expect(persisted.workflowReliabilityRecords).toEqual(expect.arrayContaining(payload.reliabilityRecords));
  });

  it('replays accepted external receipts without duplicate generated messages', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T13:00:00.000Z');
    let currentTime = '2026-06-14T13:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-external-receipts-replay-reliability': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });
    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-external-receipts-replay-reliability/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              externalAction: {
                operation: 'jira.issue.create',
                payloadSchemaRef: 'jira.issue.create.v1',
                receiptSchemaRef: 'external-action-receipt.v1',
                targetSystem: 'connector',
              },
              humanCheckpointRequired: false,
              riskLevel: 'L2',
              sourceRefs: ['channel:channel-sales'],
            },
            id: 'step-external-action',
            label: '提交外部动作',
            type: 'external_action_request',
          },
          {
            config: {
              message: '外部回执：{{external.status}}',
              sourceRefs: ['channel:channel-sales'],
              variables: ['external.status'],
            },
            id: 'step-receipt-message',
            label: '通知频道结果',
            type: 'send_message',
          },
        ],
        steps: ['提交外部动作', '通知频道结果'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-external-receipts-replay-reliability/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
        },
      ),
    );
    const runPayload = await readJson<{
      externalReceipts: WorkflowOutboxItem[];
      run: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(runResponse);

    currentTime = '2026-06-14T13:06:00.000Z';
    const receiptResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-external-receipts-replay-reliability/channels/channel-sales/workflow-runs/${runPayload.run.id}/external-receipts/${encodeURIComponent(
          runPayload.externalReceipts[0].id,
        )}`,
        {
          actorId: 'ontocore-service',
          externalRecordId: 'external-action-123',
          resultSummary: 'OntoCore accepted the generated action.',
          status: 'accepted',
        },
      ),
    );
    const receiptPayload = await readJson<{
      createdMessages: ChannelMessage[];
      outboxItem: WorkflowOutboxItem;
      reliabilityRecord: { idempotencyKey: string; kind: string; status: string; workflowRunId?: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(receiptResponse);

    currentTime = '2026-06-14T13:07:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-external-receipts-replay-reliability/channels/channel-sales/workflow-runs/${runPayload.run.id}/external-receipts/${encodeURIComponent(
          runPayload.externalReceipts[0].id,
        )}`,
        {
          actorId: 'ontocore-service',
          externalRecordId: 'external-action-123',
          resultSummary: 'OntoCore accepted the generated action.',
          status: 'accepted',
        },
      ),
    );
    const replayPayload = await readJson<{
      createdMessages: ChannelMessage[];
      idempotentReplay?: boolean;
      reliabilityRecord: { idempotencyKey: string; kind: string; status: string; workflowRunId?: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(replayResponse);
    const persisted = await store.getSnapshot('ws-external-receipts-replay-reliability');

    expect(receiptResponse.status).toBe(200);
    expect(receiptPayload.createdMessages).toHaveLength(1);
    expect(receiptPayload.reliabilityRecord).toMatchObject({
      kind: 'receipt_replay',
      status: 'recorded',
      workflowRunId: runPayload.run.id,
    });
    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.createdMessages).toEqual(receiptPayload.createdMessages);
    expect(replayPayload.reliabilityRecord).toMatchObject({
      idempotencyKey: receiptPayload.reliabilityRecord.idempotencyKey,
      kind: 'receipt_replay',
      status: 'replayed',
      workflowRunId: runPayload.run.id,
    });
    expect(persisted.channelMessages.filter((message) => message.id === receiptPayload.createdMessages[0].id)).toHaveLength(1);
    expect(
      persisted.workflowReliabilityRecords.filter(
        (record) => record.idempotencyKey === receiptPayload.reliabilityRecord.idempotencyKey,
      ),
    ).toHaveLength(1);
  });

  it('persists Workflow Builder publish review status through the backend draft boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-publish-review': snapshot,
      },
      now: () => '2026-06-11T10:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-11T10:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-publish-review/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        steps: ['筛选频道消息', '向频道发送消息'],
        trigger: '从链接启动',
      }),
    );
    const payload = await readJson<{
      auditEvent: { metadata?: { publishReview?: string; requiredApproverRole?: string; status?: string }; summary: string };
      draft: { approval?: { requiredApproverRole?: string; status?: string }; id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-publish-review');

    expect(response.status).toBe(200);
    expect(payload.draft.status).toBe('published');
    expect(payload.draft.approval).toMatchObject({
      requiredApproverRole: 'channel_admin',
      status: 'approved',
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      publishReview: 'approved',
      requiredApproverRole: 'channel_admin',
      status: 'published',
    });
    expect(payload.auditEvent.summary).toContain('发布审核');
    expect(payload.snapshot.channelWorkflowDrafts.find((draft) => draft.id === payload.draft.id)?.status).toBe(
      'published',
    );
    expect(persisted.channelWorkflowDrafts.find((draft) => draft.id === payload.draft.id)?.status).toBe('published');
  });

  it('persists Workflow Builder disabled status through the backend draft boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-disabled-status': snapshot,
      },
      now: () => '2026-06-14T09:10:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T09:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-disabled-status/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'disabled',
        steps: ['筛选频道消息', '向频道发送消息'],
        title: '每日销售摘要',
        trigger: '按时间表',
      }),
    );
    const payload = await readJson<{
      auditEvent: { metadata?: { status?: string }; summary: string };
      draft: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-disabled-status');

    expect(response.status).toBe(200);
    expect(payload.draft.status).toBe('disabled');
    expect(payload.auditEvent.metadata).toMatchObject({
      status: 'disabled',
    });
    expect(payload.auditEvent.summary).toContain('禁用 每日销售摘要');
    expect(payload.snapshot.channelWorkflowDrafts.find((draft) => draft.id === payload.draft.id)?.status).toBe(
      'disabled',
    );
    expect(persisted.channelWorkflowDrafts.find((draft) => draft.id === payload.draft.id)?.status).toBe('disabled');
  });

  it('rejects backend workflow disable requests from non-manager channel members', async () => {
    const baseSnapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel = baseSnapshot.channels.find((item) => item.id === 'channel-sales') ?? baseSnapshot.channels[0];
    const owner =
      baseSnapshot.channelMembers.find((member) => member.id === 'member-sales-owner') ??
      baseSnapshot.channelMembers[0];
    const existingDraft = buildChannelWorkflowDraftSave({
      actor: owner,
      channel,
      existingDrafts: [],
      now: '2026-06-14T09:05:00.000Z',
      scope: { kind: 'channel' },
      status: 'published',
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日销售摘要',
      trigger: '按时间表',
    }).draft;
    const snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> = {
      ...baseSnapshot,
      channelWorkflowDrafts: [existingDraft, ...baseSnapshot.channelWorkflowDrafts],
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-disable-manager-denied': snapshot,
      },
      now: () => '2026-06-14T09:12:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-14T09:12:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-disable-manager-denied/channels/channel-sales/workflow-drafts', {
        actorId: 'member-cs',
        status: 'disabled',
        steps: ['筛选频道消息', '向频道发送消息'],
        title: '每日销售摘要',
        trigger: '按时间表',
      }),
    );
    const payload = await readJson<{ error: string; requiredRole?: string }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-disable-manager-denied');

    expect(response.status).toBe(403);
    expect(payload).toMatchObject({
      error: '只能由创建者或频道管理员管理此工作流。',
      requiredRole: '创建者或频道管理员',
    });
    expect(persisted.channelWorkflowDrafts.find((draft) => draft.id === existingDraft.id)).toMatchObject({
      actorId: 'member-sales-owner',
      status: 'published',
    });
    expect(persisted.auditEvents.some((event) => event.actor === '客户成功' && event.targetId === existingDraft.id)).toBe(
      false,
    );
  });

  it('persists multiple named Workflow Builder drafts with the same trigger in one channel', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T13:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-named-drafts': snapshot,
      },
      now: () => '2026-06-13T13:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-13T13:05:00.000Z',
    });

    const dailyInsightResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-named-drafts/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        steps: ['从链接启动', '向频道发送消息'],
        title: '每日洞察发布',
        trigger: '从链接启动',
      }),
    );
    const opportunityIntakeResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-named-drafts/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        steps: ['从链接启动', '写入审批队列'],
        title: '机会接收',
        trigger: '从链接启动',
      }),
    );
    const dailyInsightPayload = await readJson<{
      draft: { id: string; title: string; trigger: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(dailyInsightResponse);
    const opportunityIntakePayload = await readJson<{
      draft: { id: string; title: string; trigger: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(opportunityIntakeResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-named-drafts');

    expect(dailyInsightResponse.status).toBe(200);
    expect(opportunityIntakeResponse.status).toBe(200);
    expect(dailyInsightPayload.draft).toMatchObject({
      title: '每日洞察发布',
      trigger: '从链接启动',
    });
    expect(opportunityIntakePayload.draft).toMatchObject({
      title: '机会接收',
      trigger: '从链接启动',
    });
    expect(dailyInsightPayload.draft.id).not.toBe(opportunityIntakePayload.draft.id);
    expect(opportunityIntakePayload.snapshot.channelWorkflowDrafts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: dailyInsightPayload.draft.id, title: '每日洞察发布' }),
        expect.objectContaining({ id: opportunityIntakePayload.draft.id, title: '机会接收' }),
      ]),
    );
    expect(
      persisted.channelWorkflowDrafts.filter((draft) => draft.channelId === 'channel-sales' && draft.trigger === '从链接启动'),
    ).toHaveLength(2);
  });

  it('persists context projections, agent proposals, and personal agent submission receipts locally', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T10:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-context-agent-contracts': snapshot,
      },
      now: () => '2026-06-12T10:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-12T10:05:00.000Z',
    });

    const signalResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-context-agent-contracts/context/signals', {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        idempotencyKey: 'context-signal-budget',
        severity: 'critical',
        sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
        summary: '预算审批阻塞信号',
        title: '预算 ROI 信号',
      }),
    );
    const signalPayload = await readJson<{
      auditEvent: { action: string; targetId: string; targetType: string; metadata?: { sourceRefs?: string[] } };
      receipt: { localRecordId: string; status: string };
      record: { id: string; sourceRefs: string[]; status: string };
      snapshot: CognitiveOsSnapshot & { contextSignals: Array<{ id: string }> };
    }>(signalResponse);
    const signalReplayResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-context-agent-contracts/context/signals', {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        idempotencyKey: 'context-signal-budget',
        severity: 'critical',
        sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
        summary: '预算审批阻塞信号',
        title: '预算 ROI 信号',
      }),
    );
    const signalReplayPayload = await readJson<{
      idempotentReplay?: boolean;
      record: { id: string };
      snapshot: CognitiveOsSnapshot & { contextSignals: Array<{ id: string }> };
    }>(signalReplayResponse);

    const contextSnapshotResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-context-agent-contracts/context/snapshots', {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        contextRefs: ['context-topic:budget-approval'],
        idempotencyKey: 'context-snapshot-budget',
        sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
        summary: '预算审批上下文快照',
        title: '预算上下文',
      }),
    );
    const feedbackResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-context-agent-contracts/agents/agent-market-analyst/feedback', {
        actorId: 'member-sales-owner',
        critique: '需要补充 ROI 证据链。',
        idempotencyKey: 'agent-feedback-budget',
        outputId: 'agent-output-budget',
        rating: 'incomplete',
        sourceRefs: ['agent-output:agent-output-budget', 'channel:channel-sales'],
      }),
    );
    const recommendationResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-context-agent-contracts/agents/agent-market-analyst/recommendations', {
        actorId: 'member-sales-owner',
        confidence: 0.82,
        idempotencyKey: 'agent-recommendation-budget',
        reason: '预算审批讨论频繁，需要可审阅分析 Agent。',
        sourceRefs: ['channel:channel-sales', 'agent-feedback:agent-feedback-budget'],
        targetScope: {
          channelIds: ['channel-sales'],
          topicContext: ['预算审批'],
        },
      }),
    );
    const personalDraftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-context-agent-contracts/personal-agent-drafts', {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        contextScope: {
          channelId: 'channel-sales',
          permissionScope: ['channel:channel-sales'],
          sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
        },
        idempotencyKey: 'personal-agent-draft-budget',
        nodes: [
          {
            config: {
              agent: {
                agentId: 'personal-agent-budget-roi',
                allowedActions: ['summarize'],
                blockedActions: ['publish_agent'],
                contextRefs: ['context:channel-sales'],
                promptTemplate: '判断预算审批阻塞。',
                purpose: '生成预算阻塞分析',
                source: 'internal',
              },
            },
            id: 'node-agent-call',
            label: '调用 Agent',
            type: 'agent_caller',
          },
          {
            config: {
              checkpoint: {
                checkpointReason: '人工确认输出。',
                decisionOptions: ['approved', 'needs_changes', 'rejected'],
                requiredReviewerRole: 'channel_admin',
              },
            },
            id: 'node-human-review',
            label: '人工确认',
            type: 'human_in_loop',
          },
          {
            config: {
              routes: [
                {
                  id: 'route-message',
                  idempotencyKey: 'personal-agent-route-message',
                  payloadRef: 'agent-output:budget',
                  requiresCheckpoint: true,
                  target: 'message',
                },
              ],
            },
            id: 'node-output-route',
            label: '输出动作',
            type: 'output_router',
          },
        ],
        title: '预算 ROI 个人智能体草稿',
        trigger: '预算审批阻塞',
      }),
    );
    const personalDraftPayload = await readJson<{
      draft: { id: string; status: string };
      snapshot: CognitiveOsSnapshot & { personalAgentWorkflowDrafts: Array<{ id: string }> };
      validationErrors: unknown[];
    }>(personalDraftResponse);
    const submissionResponse = await service.handle(
      jsonRequest(`/api/workspaces/ws-context-agent-contracts/personal-agent-drafts/${personalDraftPayload.draft.id}/submissions`, {
        actorId: 'member-sales-owner',
        idempotencyKey: 'personal-agent-submit-budget',
        note: '人工确认后提交。',
      }),
    );
    const submissionPayload = await readJson<{
      auditEvent: { action: string; targetType: string };
      receipt: {
        draftId: string;
        externalRecordId?: string;
        externalSystem: string;
        receiptId: string;
        status: string;
      };
      snapshot: CognitiveOsSnapshot & { personalAgentSubmissionReceipts: Array<{ id: string }> };
    }>(submissionResponse);
    const persisted = (await store.getSnapshot('ws-context-agent-contracts')) as CognitiveOsSnapshot & {
      agentFeedbackRecords: Array<{ id: string }>;
      agentRecommendationProposals: Array<{ id: string }>;
      contextSignals: Array<{ id: string }>;
      contextSnapshots: Array<{ id: string }>;
      personalAgentSubmissionReceipts: Array<{ id: string }>;
      personalAgentWorkflowDrafts: Array<{ id: string }>;
    };

    expect(signalResponse.status).toBe(200);
    expect(signalPayload.record).toMatchObject({
      sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
      status: 'received',
    });
    expect(signalPayload.auditEvent).toMatchObject({
      action: 'context_signal.received',
      targetId: signalPayload.record.id,
      targetType: 'ContextSignalProjection',
    });
    expect(signalPayload.auditEvent.metadata?.sourceRefs).toEqual(signalPayload.record.sourceRefs);
    expect(signalReplayPayload).toMatchObject({
      idempotentReplay: true,
      record: {
        id: signalPayload.record.id,
      },
    });
    expect(signalReplayPayload.snapshot.contextSignals).toHaveLength(1);

    expect(contextSnapshotResponse.status).toBe(200);
    expect(feedbackResponse.status).toBe(200);
    expect(recommendationResponse.status).toBe(200);
    expect(personalDraftResponse.status).toBe(200);
    expect(personalDraftPayload.validationErrors).toEqual([]);
    expect(personalDraftPayload.draft.status).toBe('draft');
    expect(submissionResponse.status).toBe(200);
    expect(submissionPayload.receipt).toMatchObject({
      draftId: personalDraftPayload.draft.id,
      externalSystem: 'agent-management',
      status: 'submitted_to_agent_management',
    });
    expect(submissionPayload.receipt.externalRecordId).toBeUndefined();
    expect(submissionPayload.auditEvent).toMatchObject({
      action: 'personal_agent.submitted',
      targetType: 'PersonalAgentWorkflowDraftSubmission',
    });
    expect(persisted.contextSignals).toHaveLength(1);
    expect(persisted.contextSnapshots).toHaveLength(1);
    expect(persisted.agentFeedbackRecords).toHaveLength(1);
    expect(persisted.agentRecommendationProposals).toHaveLength(1);
    expect(persisted.personalAgentWorkflowDrafts).toContainEqual(
      expect.objectContaining({ id: personalDraftPayload.draft.id }),
    );
    expect(persisted.personalAgentSubmissionReceipts).toContainEqual(
      expect.objectContaining({ id: submissionPayload.receipt.receiptId }),
    );
    expect(persisted.auditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining([
        'context_signal.received',
        'context_snapshot.created',
        'agent.output.evaluated',
        'agent.recommended',
        'personal_agent.draft_created',
        'personal_agent.submitted',
      ]),
    );
  });

  it('persists configured Workflow Builder step details through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-step-details': snapshot,
      },
      now: () => '2026-06-11T10:05:00.000Z',
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => '2026-06-11T10:05:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-step-details/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              buttons: [{ label: '查看每日洞察', value: 'open_daily_digest' }],
              message: '每日洞察已生成：{{channel_name}} / {{trigger_user}}',
              variables: ['channel_name', 'trigger_user'],
            },
            id: 'step-send-message-daily-insight',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '向频道发送消息'],
        trigger: '从链接启动',
      }),
    );
    const payload = await readJson<{
      auditEvent: { metadata?: { stepDetailCount?: number; stepTypes?: string[] } };
      draft: {
        stepDetails?: Array<{
          config: { buttons: Array<{ label: string; value: string }>; message: string; variables: string[] };
          label: string;
          type: string;
        }>;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> & {
        channelWorkflowDrafts: Array<{
          stepDetails?: Array<{ config: { message: string; variables: string[] }; label: string; type: string }>;
        }>;
      };
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-step-details');

    expect(response.status).toBe(200);
    expect(payload.draft.stepDetails).toEqual([
      {
        config: {
          buttons: [{ label: '查看每日洞察', value: 'open_daily_digest' }],
          message: '每日洞察已生成：{{channel_name}} / {{trigger_user}}',
          variables: ['channel_name', 'trigger_user'],
        },
        id: 'step-send-message-daily-insight',
        label: '向频道发送消息',
        type: 'send_message',
      },
    ]);
    expect(payload.auditEvent.metadata).toMatchObject({
      stepDetailCount: 1,
      stepTypes: ['send_message'],
    });
    expect(payload.snapshot.channelWorkflowDrafts[0].stepDetails).toEqual(payload.draft.stepDetails);
    expect(persisted.channelWorkflowDrafts[0].stepDetails).toEqual(payload.draft.stepDetails);
  });

  it('executes configured send-message Workflow Builder steps into channel messages', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-send-message-run': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-send-message-run/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              buttons: [{ label: '查看每日洞察', value: 'open_daily_digest' }],
              message: '每日洞察已生成：{{channel_name}} / {{trigger_user}}',
              variables: ['channel_name', 'trigger_user'],
            },
            id: 'step-send-message-daily-insight',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '向频道发送消息：每日洞察已生成'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{
      draft: { id: string };
    }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-send-message-run/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'complete',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: {
        metadata?: {
          generatedMessageIds?: string[];
          stepTypes?: string[];
        };
      };
      createdMessages?: Array<
        ChannelMessage & {
          sourceRefs?: string[];
          workflowActions?: Array<{ label: string; value: string }>;
        }
      >;
      run: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> & {
        channelMessages: Array<
          ChannelMessage & {
            sourceRefs?: string[];
            workflowActions?: Array<{ label: string; value: string }>;
          }
        >;
      };
    }>(runResponse);
    const generatedMessage = payload.createdMessages?.[0];
    const persisted = await store.getSnapshot('ws-channel-workflow-send-message-run');

    expect(runResponse.status).toBe(200);
    expect(payload.run.status).toBe('complete');
    expect(payload.createdMessages).toHaveLength(1);
    expect(generatedMessage).toMatchObject({
      authorId: 'member-sales-owner',
      channelId: 'channel-sales',
      content: '每日洞察已生成：B2C / 销售负责人',
      kind: 'message',
      workflowActions: [{ label: '查看每日洞察', value: 'open_daily_digest' }],
    });
    expect(generatedMessage?.sourceRefs).toEqual(
      expect.arrayContaining([
        'channel:channel-sales',
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-run:${payload.run.id}`,
        'channel-workflow-step:step-send-message-daily-insight',
      ]),
    );
    expect(payload.auditEvent.metadata).toMatchObject({
      generatedMessageIds: [generatedMessage?.id],
      stepTypes: ['send_message'],
    });
    expect(payload.snapshot.channelMessages.find((message) => message.id === generatedMessage?.id)).toEqual(
      generatedMessage,
    );
    expect(persisted.channelMessages.find((message) => message.id === generatedMessage?.id)).toEqual(generatedMessage);
  });

  it('allows shared Workflow Builder execution by channel members when no execution actors are restricted', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:00:00.000Z');
    let currentTime = '2026-06-14T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-execution-default': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-execution-default/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: '共享工作流由 {{trigger_user}} 运行',
              variables: ['trigger_user'],
            },
            id: 'step-send-shared-execution',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['向频道发送消息'],
        title: '共享执行默认开放',
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string; status: string } }>(draftResponse);

    currentTime = '2026-06-14T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-execution-default/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-cs',
          status: 'complete',
        },
      ),
    );
    const payload = await readJson<{
      createdMessages?: ChannelMessage[];
      run: { actorId: string; status: string };
    }>(runResponse);

    expect(draftResponse.status).toBe(200);
    expect(draftPayload.draft.status).toBe('published');
    expect(runResponse.status).toBe(200);
    expect(payload.run).toMatchObject({
      actorId: 'member-cs',
      status: 'complete',
    });
    expect(payload.createdMessages?.[0]).toMatchObject({
      authorId: 'member-cs',
      content: '共享工作流由 客户成功 运行',
    });
  });

  it('runs workflow step post-actions after successful direct execution', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T10:00:00.000Z');
    let currentTime = '2026-06-15T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-step-post-actions': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const targetDraftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-step-post-actions/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: '复核工作流收到：{{parent.workflow_run_id}}',
              variables: ['parent.workflow_run_id'],
            },
            id: 'step-review-message',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['向频道发送消息：复核工作流收到'],
        title: '线索复核工作流',
        trigger: '被工作流调用',
      }),
    );
    const targetDraftPayload = await readJson<{ draft: { id: string } }>(targetDraftResponse);

    currentTime = '2026-06-15T10:06:00.000Z';
    const sourceDraftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-step-post-actions/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              postActions: [
                {
                  conditions: [
                    {
                      operator: 'equals',
                      value: 'P0',
                      variableRef: 'trigger.priority',
                    },
                  ],
                  id: 'post-action-rewrite-lead-title',
                  label: '改写线索标题',
                  targetVariableRef: 'lead.title',
                  type: 'rewrite_variable',
                  value: '已复核：{{lead.title}}',
                },
                {
                  conditions: [
                    {
                      operator: 'contains',
                      value: '已复核',
                      variableRef: 'lead.title',
                    },
                  ],
                  id: 'post-action-send-lead-summary',
                  label: '发送线索摘要',
                  message: '高优先级线索：{{lead.title}} / {{workflow.run_id}}',
                  type: 'send_message',
                  variables: ['lead.title', 'workflow.run_id'],
                },
                {
                  id: 'post-action-run-review-workflow',
                  inputVariables: {
                    'parent.lead_title': '{{lead.title}}',
                    'parent.workflow_run_id': '{{workflow.run_id}}',
                  },
                  label: '调用复核工作流',
                  targetWorkflowDraftId: targetDraftPayload.draft.id,
                  type: 'run_workflow',
                },
              ],
              validationRules: [
                {
                  id: 'validation-lead-title-required',
                  label: '线索标题必填',
                  type: 'required_variable',
                  variableRef: 'lead.title',
                },
              ],
            },
            id: 'step-qualify-lead',
            label: '确认线索',
            type: 'update_list_item',
          },
        ],
        steps: ['确认线索'],
        title: '线索处理工作流',
        trigger: '从链接启动',
      }),
    );
    const sourceDraftPayload = await readJson<{ draft: { id: string } }>(sourceDraftResponse);

    currentTime = '2026-06-15T10:07:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-step-post-actions/channels/channel-sales/workflow-drafts/${sourceDraftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          inputVariables: {
            'lead.title': '预算委员会 ROI 证明链路',
            'trigger.priority': 'P0',
          },
          status: 'complete',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      createdMessages?: Array<ChannelMessage & { sourceRefs?: string[] }>;
      run: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      triggeredRuns?: Array<{
        draftId: string;
        id: string;
        inputVariables?: Record<string, string>;
        sourceRefs: string[];
        status: string;
      }>;
    }>(runResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-step-post-actions');
    const postActionMessage = payload.createdMessages?.find((message) =>
      message.content.startsWith('高优先级线索：已复核：预算委员会 ROI 证明链路'),
    );
    const childRun = payload.triggeredRuns?.find((run) => run.draftId === targetDraftPayload.draft.id);

    expect(targetDraftResponse.status).toBe(200);
    expect(sourceDraftResponse.status).toBe(200);
    expect(runResponse.status).toBe(200);
    expect(payload.run.status).toBe('complete');
    expect(postActionMessage).toMatchObject({
      channelId: 'channel-sales',
      content: `高优先级线索：已复核：预算委员会 ROI 证明链路 / ${payload.run.id}`,
      sourceRefs: expect.arrayContaining([
        `channel-workflow-run:${payload.run.id}`,
        'channel-workflow-step:step-qualify-lead',
        'channel-workflow-post-action:post-action-send-lead-summary',
      ]),
    });
    expect(childRun).toMatchObject({
      draftId: targetDraftPayload.draft.id,
      inputVariables: {
        'parent.lead_title': '已复核：预算委员会 ROI 证明链路',
        'parent.workflow_run_id': payload.run.id,
      },
      sourceRefs: expect.arrayContaining([
        `channel-workflow-parent-run:${payload.run.id}`,
        'channel-workflow-post-action:post-action-run-review-workflow',
      ]),
      status: 'complete',
    });
    expect(payload.auditEvent.metadata?.postActionIds).toEqual(
      expect.arrayContaining([
        'post-action-rewrite-lead-title',
        'post-action-send-lead-summary',
        'post-action-run-review-workflow',
      ]),
    );
    expect(payload.auditEvent.metadata?.postActionRewrites).toEqual([
      expect.objectContaining({
        actionId: 'post-action-rewrite-lead-title',
        previousValue: '预算委员会 ROI 证明链路',
        stepId: 'step-qualify-lead',
        targetVariableRef: 'lead.title',
        value: '已复核：预算委员会 ROI 证明链路',
      }),
    ]);
    expect(persisted.channelWorkflowRuns.some((run) => run.id === childRun?.id)).toBe(true);
    expect(persisted.channelMessages.find((message) => message.id === postActionMessage?.id)).toEqual(postActionMessage);
  });

  it('rejects Workflow Builder execution when draft-level actor restrictions exclude the runner', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:10:00.000Z');
    let currentTime = '2026-06-14T10:15:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-execution-restricted': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-execution-restricted/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        executionPermissions: {
          allowedActorIds: ['member-sales-owner'],
        },
        status: 'published',
        steps: ['向频道发送消息'],
        title: '执行名单限制',
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{
      draft: {
        executionPermissions?: { allowedActorIds: string[] };
        id: string;
      };
    }>(draftResponse);

    currentTime = '2026-06-14T10:16:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-execution-restricted/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-cs',
          status: 'complete',
        },
      ),
    );
    const payload = await readJson<{ error: string; requiredActorIds?: string[] }>(runResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-execution-restricted');

    expect(draftResponse.status).toBe(200);
    expect(draftPayload.draft.executionPermissions).toEqual({
      allowedActorIds: ['member-sales-owner'],
    });
    expect(runResponse.status).toBe(403);
    expect(payload).toMatchObject({
      error: '此工作流只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
    expect(persisted.channelWorkflowRuns).toHaveLength(0);
  });

  it('rejects Workflow Builder execution when a step-level actor restriction excludes the runner', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:20:00.000Z');
    let currentTime = '2026-06-14T10:25:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-step-execution-restricted': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-step-execution-restricted/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              executionPermissions: {
                allowedActorIds: ['member-sales-owner'],
              },
              message: '仅负责人可执行此步骤',
            },
            id: 'step-send-manager-only',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['向频道发送消息'],
        title: '步骤执行名单限制',
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{
      draft: {
        id: string;
        stepDetails?: Array<{
          config: {
            executionPermissions?: { allowedActorIds: string[] };
          };
          id: string;
        }>;
      };
    }>(draftResponse);

    currentTime = '2026-06-14T10:26:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-step-execution-restricted/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-cs',
          status: 'complete',
        },
      ),
    );
    const payload = await readJson<{ deniedStepId?: string; error: string; requiredActorIds?: string[] }>(runResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-step-execution-restricted');

    expect(draftResponse.status).toBe(200);
    expect(draftPayload.draft.stepDetails?.[0].config.executionPermissions).toEqual({
      allowedActorIds: ['member-sales-owner'],
    });
    expect(runResponse.status).toBe(403);
    expect(payload).toMatchObject({
      deniedStepId: 'step-send-manager-only',
      error: '步骤“向频道发送消息”只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
    expect(persisted.channelWorkflowRuns).toHaveLength(0);
  });

  it('rejects workflow agent step actions when step-level actor restrictions exclude the actor', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:30:00.000Z');
    let currentTime = '2026-06-14T10:35:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-agent-action-restricted': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-agent-action-restricted/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'write_message'],
                blockedActions: ['submit_to_ontocore', 'create_project'],
                contextRefs: ['workflow-context:channel-sales'],
                outputSchemaRef: 'workflow-agent-output.v1',
                promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
                purpose: '分析频道上下文并形成可审阅输出',
                source: 'internal',
              },
              executionPermissions: {
                allowedActorIds: ['member-sales-owner'],
              },
            },
            id: 'step-agent-market-analysis',
            label: '调用 Agent',
            type: 'agent_caller',
          },
        ],
        steps: ['调用 Agent：市场分析 Agent'],
        title: 'Agent 步骤执行名单限制',
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-14T10:36:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-action-restricted/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'in_progress',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-14T10:37:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-action-restricted/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-cs',
          kind: 'discussion_intervention',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const payload = await readJson<{ deniedStepId?: string; error: string; requiredActorIds?: string[] }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-agent-action-restricted');

    expect(draftResponse.status).toBe(200);
    expect(runResponse.status).toBe(200);
    expect(response.status).toBe(403);
    expect(payload).toMatchObject({
      deniedStepId: 'step-agent-market-analysis',
      error: '步骤“调用 Agent”只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
    expect(persisted.agentRuntimeRuns).toHaveLength(0);
    expect(persisted.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)?.status).toBe('in_progress');
  });

  it('rejects collect-form step responses when step-level actor restrictions exclude the actor', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:40:00.000Z');
    let currentTime = '2026-06-14T10:45:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-form-action-restricted': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-form-action-restricted/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              executionPermissions: {
                allowedActorIds: ['member-sales-owner'],
              },
              form: {
                questions: [
                  {
                    id: 'question-opportunity-lead',
                    label: '你想提交什么机会或线索？',
                    required: true,
                    type: 'short_text',
                  },
                ],
                title: '机会收集表单',
              },
            },
            id: 'step-collect-form-opportunity',
            label: '在表单中收集信息',
            type: 'collect_form',
          },
        ],
        steps: ['在表单中收集信息：机会收集表单'],
        title: '表单步骤执行名单限制',
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-14T10:46:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-form-action-restricted/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'complete',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-14T10:47:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-form-action-restricted/channels/channel-sales/workflow-runs/${runPayload.run.id}/form-responses`,
        {
          actorId: 'member-cs',
          answers: [
            {
              questionId: 'question-opportunity-lead',
              value: '预算委员会开始要求 ROI 证明链路。',
            },
          ],
          stepId: 'step-collect-form-opportunity',
        },
      ),
    );
    const payload = await readJson<{ deniedStepId?: string; error: string; requiredActorIds?: string[] }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-form-action-restricted');

    expect(draftResponse.status).toBe(200);
    expect(runResponse.status).toBe(200);
    expect(response.status).toBe(403);
    expect(payload).toMatchObject({
      deniedStepId: 'step-collect-form-opportunity',
      error: '步骤“在表单中收集信息”只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
    expect(persisted.channelMessages).toHaveLength(snapshot.channelMessages.length);
    expect(persisted.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)?.status).toBe('awaiting_user_action');
  });

  it('rejects collect-form responses when a follow-up send-message step restriction excludes the actor', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:48:00.000Z');
    let currentTime = '2026-06-14T10:49:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-form-continuation-restricted': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-form-continuation-restricted/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              form: {
                questions: [
                  {
                    id: 'question-opportunity-lead',
                    label: '你想提交什么机会或线索？',
                    required: true,
                    type: 'short_text',
                  },
                ],
                title: '机会收集表单',
              },
            },
            id: 'step-collect-form-opportunity',
            label: '在表单中收集信息',
            type: 'collect_form',
          },
          {
            config: {
              executionPermissions: {
                allowedActorIds: ['member-sales-owner'],
              },
              message: '新机会：{{form:question-opportunity-lead}}',
              variables: ['form:question-opportunity-lead'],
            },
            id: 'step-send-manager-only',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['在表单中收集信息：机会收集表单', '向频道发送消息：新机会'],
        title: '表单后续消息执行名单限制',
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-14T10:50:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-form-continuation-restricted/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'complete',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-14T10:51:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-form-continuation-restricted/channels/channel-sales/workflow-runs/${runPayload.run.id}/form-responses`,
        {
          actorId: 'member-cs',
          answers: [
            {
              questionId: 'question-opportunity-lead',
              value: '预算委员会开始要求 ROI 证明链路。',
            },
          ],
          stepId: 'step-collect-form-opportunity',
        },
      ),
    );
    const payload = await readJson<{ deniedStepId?: string; error: string; requiredActorIds?: string[] }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-form-continuation-restricted');

    expect(draftResponse.status).toBe(200);
    expect(runResponse.status).toBe(200);
    expect(response.status).toBe(403);
    expect(payload).toMatchObject({
      deniedStepId: 'step-send-manager-only',
      error: '步骤“向频道发送消息”只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
    expect(persisted.channelMessages).toHaveLength(snapshot.channelMessages.length);
    expect(persisted.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)?.status).toBe('awaiting_user_action');
  });

  it('rejects workflow checkpoint decisions when step-level actor restrictions exclude the actor', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:50:00.000Z');
    let currentTime = '2026-06-14T10:55:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-checkpoint-action-restricted': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-checkpoint-action-restricted/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              checkpoint: {
                checkpointReason: '审阅 Agent 输出后再决定是否路由。',
                decisionOptions: ['approved', 'needs_changes', 'rejected'],
                requiredReviewerRole: 'channel_admin',
              },
              executionPermissions: {
                allowedActorIds: ['member-sales-owner'],
              },
              humanCheckpointRequired: true,
            },
            id: 'step-checkpoint-review',
            label: '人工确认',
            type: 'human_checkpoint',
          },
        ],
        steps: ['人工确认：审阅 Agent 输出'],
        title: '审批步骤执行名单限制',
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-14T10:56:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-checkpoint-action-restricted/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'awaiting_user_action',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-14T10:57:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-checkpoint-action-restricted/channels/channel-sales/workflow-runs/${runPayload.run.id}/checkpoints/step-checkpoint-review/decision`,
        {
          actorId: 'member-cs',
          comment: '由客户成功代为批准。',
          decision: 'approved',
        },
      ),
    );
    const payload = await readJson<{ deniedStepId?: string; error: string; requiredActorIds?: string[] }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-checkpoint-action-restricted');

    expect(draftResponse.status).toBe(200);
    expect(runResponse.status).toBe(200);
    expect(response.status).toBe(403);
    expect(payload).toMatchObject({
      deniedStepId: 'step-checkpoint-review',
      error: '步骤“人工确认”只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
    expect(persisted.auditEvents.some((event) => event.action === 'channel_workflow.checkpoint_decided')).toBe(false);
    expect(persisted.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)?.status).toBe('awaiting_user_action');
  });

  it('rejects workflow Agent evaluation actions when step-level actor restrictions exclude the actor', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T11:00:00.000Z');
    let currentTime = '2026-06-14T11:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-agent-evaluation-restricted': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-agent-evaluation-restricted/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'write_message'],
                blockedActions: ['submit_to_ontocore', 'create_project'],
                contextRefs: ['workflow-context:channel-sales'],
                outputSchemaRef: 'workflow-agent-output.v1',
                promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
                purpose: '分析频道上下文并形成可审阅输出',
                source: 'internal',
              },
              humanCheckpointRequired: false,
            },
            id: 'step-agent-market-analysis',
            label: '调用 Agent',
            type: 'agent_caller',
          },
          {
            config: {
              executionPermissions: {
                allowedActorIds: ['member-sales-owner'],
              },
              prompt: '请评价 Agent 输出质量，并给出是否推荐到 Agent 管理系统。',
            },
            id: 'step-agent-evaluation',
            label: '收集 Agent 评价',
            type: 'evaluation_collector',
          },
        ],
        steps: ['调用 Agent：市场分析 Agent', '收集 Agent 评价'],
        title: 'Agent 评价步骤执行名单限制',
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-14T11:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-evaluation-restricted/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'in_progress',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-14T11:07:00.000Z';
    const agentRunResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-evaluation-restricted/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-sales-owner',
          kind: 'discussion_intervention',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const agentRunPayload = await readJson<{ agentRun: { id: string } }>(agentRunResponse);

    currentTime = '2026-06-14T11:08:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-evaluation-restricted/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-evaluations`,
        {
          actorId: 'member-cs',
          agentRunId: agentRunPayload.agentRun.id,
          critique: '结论可用，但缺少预算委员会反方证据。',
          rating: 'useful',
        },
      ),
    );
    const payload = await readJson<{ deniedStepId?: string; error: string; requiredActorIds?: string[] }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-agent-evaluation-restricted');

    expect(draftResponse.status).toBe(200);
    expect(runResponse.status).toBe(200);
    expect(agentRunResponse.status).toBe(200);
    expect(response.status).toBe(403);
    expect(payload).toMatchObject({
      deniedStepId: 'step-agent-evaluation',
      error: '步骤“收集 Agent 评价”只允许指定成员执行。',
      requiredActorIds: ['member-sales-owner'],
    });
    expect(persisted.auditEvents.some((event) => event.action === 'channel_workflow.agent_evaluation_collected')).toBe(false);
    expect(persisted.workflowOutboxItems).toHaveLength(snapshot.workflowOutboxItems.length);
  });

  it('evaluates Workflow Builder conditional branches with run input variables', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T10:00:00.000Z');
    let currentTime = '2026-06-12T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-conditional-branch': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-conditional-branch/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              conditionBranch: {
                condition: {
                  operator: 'equals',
                  value: 'P0',
                  variableRef: 'trigger.priority',
                },
                elseStepLabels: ['发送普通记录'],
                thenStepLabels: ['发送高优先级提醒'],
              },
              sourceRefs: ['channel:channel-sales', 'workflow-variable:trigger.priority'],
            },
            id: 'step-branch-priority',
            label: '判断高优先级',
            type: 'condition_branch',
          },
        ],
        steps: ['筛选频道消息', '判断高优先级', '发送高优先级提醒', '发送普通记录'],
        trigger: 'Webhook 传入',
      }),
    );
    const draftPayload = await readJson<{
      draft: { id: string };
    }>(draftResponse);

    currentTime = '2026-06-12T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-conditional-branch/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          inputVariables: {
            'trigger.priority': 'P1',
          },
          status: 'complete',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      run: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(runResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-conditional-branch');

    expect(runResponse.status).toBe(200);
    expect(payload.run.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
      expect.objectContaining({ status: 'complete', step: '判断高优先级' }),
      expect.objectContaining({ status: 'skipped', step: '发送高优先级提醒' }),
      expect.objectContaining({ status: 'complete', step: '发送普通记录' }),
    ]);
    expect(payload.auditEvent.metadata).toMatchObject({
      conditionBranchDecisions: [
        {
          matched: false,
          skippedStepLabels: ['发送高优先级提醒'],
          stepId: 'step-branch-priority',
        },
      ],
      inputVariableRefs: ['trigger.priority'],
      stepTypes: ['condition_branch'],
    });
    expect(payload.snapshot.channelWorkflowRuns[0]).toEqual(payload.run);
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.run);
  });

  it('evaluates nested Workflow Builder conditional branch paths through the backend run boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T10:00:00.000Z');
    let currentTime = '2026-06-12T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-nested-branch-runtime': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-nested-branch-runtime/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              conditionBranch: {
                condition: {
                  operator: 'equals',
                  value: 'P0',
                  variableRef: 'trigger.priority',
                },
                elseStepLabels: ['发送普通记录'],
                nestedBranches: [
                  {
                    condition: {
                      operator: 'equals',
                      value: 'yes',
                      variableRef: 'approval.required',
                    },
                    elseStepLabels: ['直接发送高优先级提醒'],
                    id: 'nested-branch-approval',
                    label: '判断是否需要负责人确认',
                    parentPath: 'then',
                    thenStepLabels: ['请求负责人确认'],
                  },
                ],
                thenStepLabels: ['请求负责人确认', '直接发送高优先级提醒'],
              },
              sourceRefs: ['channel:channel-sales', 'workflow-variable:trigger.priority'],
            },
            id: 'step-branch-priority',
            label: '判断高优先级',
            type: 'condition_branch',
          },
        ],
        steps: ['筛选频道消息', '判断高优先级', '请求负责人确认', '直接发送高优先级提醒', '发送普通记录'],
        trigger: 'Webhook 传入',
      }),
    );
    const draftPayload = await readJson<{
      draft: { id: string };
    }>(draftResponse);

    currentTime = '2026-06-12T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-nested-branch-runtime/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          inputVariables: {
            'approval.required': 'no',
            'trigger.priority': 'P0',
          },
          status: 'complete',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      run: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(runResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-nested-branch-runtime');

    expect(runResponse.status).toBe(200);
    expect(payload.run.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
      expect.objectContaining({ status: 'complete', step: '判断高优先级' }),
      expect.objectContaining({ status: 'skipped', step: '请求负责人确认' }),
      expect.objectContaining({ status: 'complete', step: '直接发送高优先级提醒' }),
      expect.objectContaining({ status: 'skipped', step: '发送普通记录' }),
    ]);
    expect(payload.auditEvent.metadata).toMatchObject({
      conditionBranchDecisions: [
        {
          matched: true,
          skippedStepLabels: ['发送普通记录'],
          stepId: 'step-branch-priority',
        },
        {
          branchId: 'nested-branch-approval',
          matched: false,
          parentPath: 'then',
          skippedStepLabels: ['请求负责人确认'],
          stepId: 'step-branch-priority',
        },
      ],
      inputVariableRefs: ['approval.required', 'trigger.priority'],
      stepTypes: ['condition_branch'],
    });
    expect(payload.snapshot.channelWorkflowRuns[0]).toEqual(payload.run);
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.run);
  });

  it('persists collect-form Workflow Builder steps and pauses runs for user input', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-collect-form-run': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-collect-form-run/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              form: {
                questions: [
                  {
                    id: 'question-opportunity-lead',
                    label: '你想提交什么机会或线索？',
                    required: true,
                    type: 'short_text',
                  },
                ],
                title: '机会收集表单',
              },
            },
            id: 'step-collect-form-opportunity',
            label: '在表单中收集信息',
            type: 'collect_form',
          },
        ],
        steps: ['筛选频道消息', '在表单中收集信息：机会收集表单', '写入审批队列'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{
      auditEvent: { metadata?: { formTitles?: string[]; stepTypes?: string[] } };
      draft: {
        id: string;
        stepDetails?: Array<{
          config: {
            form?: {
              questions: Array<{ id: string; label: string; required?: boolean; type: string }>;
              title: string;
            };
          };
          id: string;
          label: string;
          type: string;
        }>;
      };
    }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-collect-form-run/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'complete',
        },
      ),
    );
    const runPayload = await readJson<{
      auditEvent: {
        metadata?: {
          awaitingFormStepIds?: string[];
          formTitles?: string[];
          requestedStatus?: string;
          status?: string;
          stepTypes?: string[];
        };
      };
      run: {
        status: string;
        stepResults: Array<{ status: string; step: string }>;
      };
    }>(runResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-collect-form-run');

    expect(draftResponse.status).toBe(200);
    expect(draftPayload.draft.stepDetails?.[0]).toMatchObject({
      config: {
        form: {
          questions: [
            {
              id: 'question-opportunity-lead',
              label: '你想提交什么机会或线索？',
              required: true,
              type: 'short_text',
            },
          ],
          title: '机会收集表单',
        },
      },
      id: 'step-collect-form-opportunity',
      label: '在表单中收集信息',
      type: 'collect_form',
    });
    expect(draftPayload.auditEvent.metadata).toMatchObject({
      formTitles: ['机会收集表单'],
      stepTypes: ['collect_form'],
    });
    expect(runResponse.status).toBe(200);
    expect(runPayload.run).toMatchObject({
      status: 'awaiting_user_action',
    });
    expect(runPayload.run.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
      expect.objectContaining({ status: 'awaiting_user_action', step: '在表单中收集信息：机会收集表单' }),
      expect.objectContaining({ status: 'skipped', step: '写入审批队列' }),
    ]);
    expect(runPayload.auditEvent.metadata).toMatchObject({
      awaitingFormStepIds: ['step-collect-form-opportunity'],
      formTitles: ['机会收集表单'],
      requestedStatus: 'complete',
      status: 'awaiting_user_action',
      stepTypes: ['collect_form'],
    });
    expect(persisted.channelWorkflowRuns[0]).toEqual(runPayload.run);
  });

  it('submits collect-form Workflow Builder responses and completes the waiting run', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-form-response': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-form-response/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              form: {
                questions: [
                  {
                    id: 'question-opportunity-lead',
                    label: '你想提交什么机会或线索？',
                    required: true,
                    type: 'short_text',
                  },
                ],
                title: '机会收集表单',
              },
            },
            id: 'step-collect-form-opportunity',
            label: '在表单中收集信息',
            type: 'collect_form',
          },
        ],
        steps: ['筛选频道消息', '在表单中收集信息：机会收集表单'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-form-response/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'complete',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-11T10:08:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-form-response/channels/channel-sales/workflow-runs/${runPayload.run.id}/form-responses`,
        {
          actorId: 'member-sales-owner',
          answers: [
            {
              questionId: 'question-opportunity-lead',
              value: '预算委员会开始要求 ROI 证明链路。',
            },
          ],
          stepId: 'step-collect-form-opportunity',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: {
        action: string;
        metadata?: {
          formTitle?: string;
          generatedMessageId?: string;
          sourceRefs?: string[];
        };
      };
      createdMessages?: Array<ChannelMessage & { sourceRefs?: string[] }>;
      run: {
        completedAt?: string;
        formResponses?: Array<{
          answers: Array<{ label: string; questionId: string; value: string }>;
          formTitle: string;
          respondentId: string;
          stepId: string;
          submittedAt: string;
        }>;
        status: string;
        stepResults: Array<{ completedAt?: string; status: string; step: string }>;
      };
    }>(response);
    const createdMessage = payload.createdMessages?.[0];
    const persisted = await store.getSnapshot('ws-channel-workflow-form-response');

    expect(response.status).toBe(200);
    expect(payload.run).toMatchObject({
      completedAt: '2026-06-11T10:08:00.000Z',
      status: 'complete',
    });
    expect(payload.run.formResponses?.[0]).toMatchObject({
      answers: [
        {
          label: '你想提交什么机会或线索？',
          questionId: 'question-opportunity-lead',
          value: '预算委员会开始要求 ROI 证明链路。',
        },
      ],
      formTitle: '机会收集表单',
      respondentId: 'member-sales-owner',
      stepId: 'step-collect-form-opportunity',
      submittedAt: '2026-06-11T10:08:00.000Z',
    });
    expect(payload.run.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
      expect.objectContaining({
        completedAt: '2026-06-11T10:08:00.000Z',
        status: 'complete',
        step: '在表单中收集信息：机会收集表单',
      }),
    ]);
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.form_submitted',
      metadata: {
        formTitle: '机会收集表单',
        generatedMessageId: createdMessage?.id,
      },
    });
    expect(createdMessage).toMatchObject({
      channelId: 'channel-sales',
      content: '机会收集表单 已提交：\n你想提交什么机会或线索？：预算委员会开始要求 ROI 证明链路。',
      kind: 'message',
    });
    expect(createdMessage?.sourceRefs).toEqual(
      expect.arrayContaining([
        'channel:channel-sales',
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-run:${runPayload.run.id}`,
        'channel-workflow-step:step-collect-form-opportunity',
      ]),
    );
    expect(persisted.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(payload.run);
    expect(persisted.channelMessages.find((message) => message.id === createdMessage?.id)).toEqual(createdMessage);
  });

  it('continues collect-form Workflow Builder runs into follow-up send-message steps', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-form-continuation': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-form-continuation/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              form: {
                questions: [
                  {
                    id: 'question-opportunity-lead',
                    label: '你想提交什么机会或线索？',
                    required: true,
                    type: 'short_text',
                  },
                ],
                title: '机会收集表单',
              },
            },
            id: 'step-collect-form-opportunity',
            label: '在表单中收集信息',
            type: 'collect_form',
          },
          {
            config: {
              buttons: [{ label: '查看线索', value: 'open_opportunity_lead' }],
              message: '新机会：{{form:question-opportunity-lead}} / 提交人：{{form_submitter}}',
              variables: ['form:question-opportunity-lead', 'form_submitter'],
            },
            id: 'step-send-message-opportunity',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['在表单中收集信息：机会收集表单', '向频道发送消息：新机会'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-form-continuation/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'complete',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-11T10:08:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-form-continuation/channels/channel-sales/workflow-runs/${runPayload.run.id}/form-responses`,
        {
          actorId: 'member-sales-owner',
          answers: [
            {
              questionId: 'question-opportunity-lead',
              value: '预算委员会开始要求 ROI 证明链路。',
            },
          ],
          stepId: 'step-collect-form-opportunity',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: {
        metadata?: {
          generatedMessageIds?: string[];
          stepTypes?: string[];
        };
      };
      createdMessages?: Array<ChannelMessage & { sourceRefs?: string[]; workflowActions?: Array<{ label: string; value: string }> }>;
      run: {
        stepResults: Array<{ completedAt?: string; status: string; step: string }>;
      };
    }>(response);
    const followUpMessage = payload.createdMessages?.find((message) => message.content.startsWith('新机会：'));
    const persisted = await store.getSnapshot('ws-channel-workflow-form-continuation');

    expect(response.status).toBe(200);
    expect(payload.createdMessages).toHaveLength(2);
    expect(followUpMessage).toMatchObject({
      channelId: 'channel-sales',
      content: '新机会：预算委员会开始要求 ROI 证明链路。 / 提交人：销售负责人',
      kind: 'message',
      workflowActions: [{ label: '查看线索', value: 'open_opportunity_lead' }],
    });
    expect(followUpMessage?.sourceRefs).toEqual(
      expect.arrayContaining([
        'channel:channel-sales',
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-run:${runPayload.run.id}`,
        'channel-workflow-step:step-send-message-opportunity',
      ]),
    );
    expect(payload.run.stepResults).toEqual([
      expect.objectContaining({
        completedAt: '2026-06-11T10:08:00.000Z',
        status: 'complete',
        step: '在表单中收集信息：机会收集表单',
      }),
      expect.objectContaining({
        completedAt: '2026-06-11T10:08:00.000Z',
        status: 'complete',
        step: '向频道发送消息：新机会',
      }),
    ]);
    expect(payload.auditEvent.metadata).toMatchObject({
      generatedMessageIds: expect.arrayContaining(payload.createdMessages?.map((message) => message.id) ?? []),
      stepTypes: expect.arrayContaining(['collect_form', 'send_message']),
    });
    expect(persisted.channelMessages.find((message) => message.id === followUpMessage?.id)).toEqual(followUpMessage);
  });

  it('runs workflow agent steps through Agent Runtime and updates the workflow run', async () => {
    const snapshot: CognitiveOsSnapshot = {
      ...createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z'),
      agentMemories: [
        {
          id: 'agent-memory-workflow-market-medium',
          agentId: 'agent-market-analyst',
          channelId: 'channel-sales',
          createdAt: '2026-06-10T10:00:00.000Z',
          horizon: 'medium' as const,
          importance: 0.72,
          sourceRefs: ['channel-message:message-sales-1'],
          summary: '频道里反复出现预算委员会 ROI 证明链路。',
          updatedAt: '2026-06-10T10:00:00.000Z',
        },
      ],
      agentSkills: [
        {
          id: 'skill-roi-evidence',
          allowedTaskKinds: ['discussion_intervention'],
          description: '抽取 ROI 证明链路和反证缺口。',
          name: 'ROI 证据链分析',
          promptSnippet: '优先识别预算委员会、ROI、反证和下一步验证动作。',
          sourceRefs: ['skill:roi-evidence'],
        },
      ],
      managedAgents: [
        {
          id: 'agent-market-analyst',
          contextPolicy: {
            includeChannelMessages: true,
            includeMemories: true,
            maxMessages: 2,
            memoryHorizons: ['medium', 'long'],
            sourceRefs: ['channel:channel-sales'],
          },
          memoryPolicy: {
            enabled: true,
            longTermImportanceThreshold: 0.85,
            maxRecords: 4,
            writeHorizon: 'both',
          },
          mode: '协作',
          name: '市场分析 Agent',
          promptTemplate: '你是市场分析 Agent，要输出可验证的销售机会判断。',
          responsibility: '识别销售讨论中的市场机会和证据缺口',
          scope: 'channel:channel-sales',
          skillIds: ['skill-roi-evidence'],
          source: 'internal',
          status: 'active',
          templateName: '市场分析',
        },
      ],
    };
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-agent-run': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-agent-run/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'draft_opportunity', 'write_message'],
                blockedActions: ['submit_to_ontocore', 'create_project'],
                contextRefs: ['workflow-context:channel-sales'],
                outputSchemaRef: 'workflow-agent-output.v1',
                promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
                purpose: '分析频道上下文并形成可审阅输出',
                source: 'internal',
              },
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales'],
            },
            id: 'step-agent-market-analysis',
            label: '调用 Agent',
            type: 'agent_caller',
          },
          {
            config: {
              message: 'Agent 输出：{{agent.output_summary}}\n运行：{{agent.run_id}}',
              variables: ['agent.output_summary', 'agent.run_id'],
            },
            id: 'step-send-agent-output',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '调用 Agent：市场分析 Agent', '向频道发送消息：Agent 输出'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-run/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'in_progress',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-11T10:07:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-run/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-sales-owner',
          kind: 'discussion_intervention',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const payload = await readJson<{
      agentRun: { channelId?: string; id: string; inputRefs: string[]; status: string; taskKind: string };
      auditEvent: { action: string };
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      idempotentReplay?: boolean;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowAuditEvent: { action: string; metadata?: { agentRunId?: string; sourceRefs?: string[]; stepId?: string } };
      workflowRun: {
        inputVariables?: Record<string, string>;
        status: string;
        stepResults: Array<{ completedAt?: string; status: string; step: string }>;
      };
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-agent-run');

    expect(response.status).toBe(200);
    expect(payload.agentRun).toMatchObject({
      channelId: 'channel-sales',
      inputRefs: expect.arrayContaining([
        'channel:channel-sales',
        'skill:roi-evidence',
        'channel-message:message-sales-1',
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-run:${runPayload.run.id}`,
        'channel-workflow-step:step-agent-market-analysis',
      ]),
      status: 'succeeded',
      taskKind: 'discussion_intervention',
    });
    expect(payload.auditEvent.action).toBe('agent_runtime.discussion_intervention');
    expect(payload.workflowAuditEvent).toMatchObject({
      action: 'channel_workflow.agent_node_completed',
      metadata: {
        agentRunId: payload.agentRun.id,
        stepId: 'step-agent-market-analysis',
      },
    });
    expect(payload.workflowRun.stepResults).toEqual([
      expect.objectContaining({ status: 'in_progress', step: '筛选频道消息' }),
      expect.objectContaining({
        completedAt: '2026-06-11T10:07:00.000Z',
        status: 'complete',
        step: '调用 Agent：市场分析 Agent',
      }),
      expect.objectContaining({
        completedAt: '2026-06-11T10:07:00.000Z',
        status: 'complete',
        step: '向频道发送消息：Agent 输出',
      }),
    ]);
    expect(payload.workflowRun.inputVariables).toMatchObject({
      'agent.output_summary': expect.stringContaining('市场分析 Agent'),
      'agent.run_id': payload.agentRun.id,
    });
    expect(payload.createdMessages[0]).toMatchObject({
      authorKind: 'ai',
      content: expect.stringContaining('市场分析 Agent'),
      channelId: 'channel-sales',
      kind: 'ai_insight',
    });
    expect(payload.createdMessages[0].content).toContain('ROI 证据链分析');
    expect(payload.createdMessages[0].content).toContain('预算委员会 ROI 证明链路');
    expect(payload.createdMessages.find((message) => message.content.startsWith('Agent 输出：'))).toMatchObject({
      authorKind: 'human',
      authorName: '销售负责人',
      content: expect.stringContaining(payload.agentRun.id),
      kind: 'message',
      sourceRefs: expect.arrayContaining([
        `agent-runtime-run:${payload.agentRun.id}`,
        `channel-workflow-run:${runPayload.run.id}`,
        'channel-workflow-step:step-send-agent-output',
      ]),
    });
    expect(persisted.agentRuntimeRuns[0]).toEqual(payload.agentRun);
    expect(persisted.agentMemories).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ agentId: 'agent-market-analyst', horizon: 'medium' }),
        expect.objectContaining({ agentId: 'agent-market-analyst', horizon: 'long' }),
      ]),
    );
    expect(persisted.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(payload.workflowRun);

    currentTime = '2026-06-11T10:08:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-run/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-sales-owner',
          kind: 'discussion_intervention',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const replayPayload = await readJson<{
      agentRun: { id: string };
      auditEvent: { action: string };
      createdMessages: ChannelMessage[];
      idempotentReplay?: boolean;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowAuditEvent: { action: string; metadata?: { agentRunId?: string; stepId?: string } };
      workflowRun: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-agent-run');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.agentRun).toEqual(payload.agentRun);
    expect(replayPayload.auditEvent).toEqual(payload.auditEvent);
    expect(replayPayload.workflowAuditEvent).toEqual(payload.workflowAuditEvent);
    expect(replayPayload.workflowRun).toEqual(payload.workflowRun);
    expect(replayPayload.createdMessages).toEqual(payload.createdMessages);
    expect(persistedAfterReplay.agentRuntimeRuns).toEqual(persisted.agentRuntimeRuns);
    expect(persistedAfterReplay.channelMessages).toEqual(persisted.channelMessages);
    expect(persistedAfterReplay.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(payload.workflowRun);

    currentTime = '2026-06-11T10:09:00.000Z';
    const conflictResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-run/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-sales-owner',
          kind: 'daily_summary',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const conflictPayload = await readJson<{ error: string }>(conflictResponse);
    const persistedAfterConflict = await store.getSnapshot('ws-channel-workflow-agent-run');

    expect(conflictResponse.status).toBe(409);
    expect(conflictPayload.error).toContain('already recorded');
    expect(persistedAfterConflict.agentRuntimeRuns).toEqual(persisted.agentRuntimeRuns);
    expect(persistedAfterConflict.channelMessages).toEqual(persisted.channelMessages);
    expect(persistedAfterConflict.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(
      payload.workflowRun,
    );
  });

  it('records workflow checkpoint decisions and closes approved Agent checkpoints', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-checkpoint-decision': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-checkpoint-decision/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'write_message'],
                blockedActions: ['submit_to_ontocore', 'create_project'],
                contextRefs: ['workflow-context:channel-sales'],
                outputSchemaRef: 'workflow-agent-output.v1',
                promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
                purpose: '分析频道上下文并形成可审阅输出',
                source: 'internal',
              },
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales'],
            },
            id: 'step-agent-market-analysis',
            label: '调用 Agent',
            type: 'agent_caller',
          },
          {
            config: {
              checkpoint: {
                checkpointReason: '审阅 Agent 输出后再决定是否路由。',
                decisionOptions: ['approved', 'needs_changes', 'rejected'],
                requiredReviewerRole: 'channel_admin',
              },
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-agent-market-analysis'],
            },
            id: 'step-checkpoint-review',
            label: '人工确认',
            type: 'human_checkpoint',
          },
          {
            config: {
              message: 'Checkpoint：{{checkpoint.decision}} / {{checkpoint.reviewer}} / {{checkpoint.comment}}',
              variables: ['checkpoint.decision', 'checkpoint.reviewer', 'checkpoint.comment'],
            },
            id: 'step-send-checkpoint-result',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['调用 Agent：市场分析 Agent', '人工确认：审阅 Agent 输出', '向频道发送消息：Checkpoint'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-checkpoint-decision/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'awaiting_user_action',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-11T10:09:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-checkpoint-decision/channels/channel-sales/workflow-runs/${runPayload.run.id}/checkpoints/step-checkpoint-review/decision`,
        {
          actorId: 'member-sales-owner',
          comment: '先写入 SignalHub 本地结果，不提交 OntoCore。',
          decision: 'approved',
          selectedActionSuggestionIds: ['suggestion-message'],
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: {
        action: string;
        id: string;
        metadata?: { checkpointId?: string; decision?: string; sourceRefs?: string[] };
      };
      createdMessages: ChannelMessage[];
      externalReceipts: unknown[];
      idempotentReplay?: boolean;
      workflowRun: {
        completedAt?: string;
        inputVariables?: Record<string, string>;
        status: string;
        stepResults: Array<{ completedAt?: string; status: string; step: string }>;
      };
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-checkpoint-decision');

    expect(response.status).toBe(200);
    expect(payload.workflowRun).toMatchObject({
      completedAt: '2026-06-11T10:09:00.000Z',
      status: 'complete',
    });
    expect(payload.workflowRun.stepResults).toEqual([
      expect.objectContaining({
        completedAt: '2026-06-11T10:06:00.000Z',
        status: 'complete',
        step: '调用 Agent：市场分析 Agent',
      }),
      expect.objectContaining({
        completedAt: '2026-06-11T10:09:00.000Z',
        status: 'complete',
        step: '人工确认：审阅 Agent 输出',
      }),
      expect.objectContaining({
        completedAt: '2026-06-11T10:09:00.000Z',
        status: 'complete',
        step: '向频道发送消息：Checkpoint',
      }),
    ]);
    expect(payload.workflowRun.inputVariables).toMatchObject({
      'checkpoint.comment': '先写入 SignalHub 本地结果，不提交 OntoCore。',
      'checkpoint.decision': 'approved',
      'checkpoint.reviewer': '销售负责人',
    });
    expect(payload.createdMessages).toHaveLength(1);
    expect(payload.createdMessages[0]).toMatchObject({
      authorName: '销售负责人',
      content: 'Checkpoint：approved / 销售负责人 / 先写入 SignalHub 本地结果，不提交 OntoCore。',
      sourceRefs: expect.arrayContaining([
        `channel-workflow-run:${runPayload.run.id}`,
        'channel-workflow-step:step-checkpoint-review',
        'channel-workflow-step:step-send-checkpoint-result',
      ]),
    });
    expect(payload.externalReceipts).toEqual([]);
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.checkpoint_decided',
      metadata: {
        checkpointId: 'step-checkpoint-review',
        decision: 'approved',
        sourceRefs: expect.arrayContaining([
          'channel:channel-sales',
          `channel-workflow-draft:${draftPayload.draft.id}`,
          `channel-workflow-run:${runPayload.run.id}`,
          'channel-workflow-step:step-checkpoint-review',
        ]),
      },
    });
    expect(persisted.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(payload.workflowRun);
    expect(persisted.auditEvents[0]).toEqual(payload.auditEvent);

    currentTime = '2026-06-11T10:10:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-checkpoint-decision/channels/channel-sales/workflow-runs/${runPayload.run.id}/checkpoints/step-checkpoint-review/decision`,
        {
          actorId: 'member-sales-owner',
          comment: '先写入 SignalHub 本地结果，不提交 OntoCore。',
          decision: 'approved',
          selectedActionSuggestionIds: ['suggestion-message'],
        },
      ),
    );
    const replayPayload = await readJson<{
      auditEvent: { action: string; metadata?: Record<string, unknown> };
      createdMessages: ChannelMessage[];
      idempotentReplay?: boolean;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-checkpoint-decision');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.auditEvent).toEqual(payload.auditEvent);
    expect(replayPayload.createdMessages).toEqual(payload.createdMessages);
    expect(replayPayload.workflowRun).toEqual(payload.workflowRun);
    expect(replayPayload.snapshot.auditEvents.filter((event) => event.id === payload.auditEvent.id)).toHaveLength(1);
    expect(persistedAfterReplay.auditEvents.filter((event) => event.id === payload.auditEvent.id)).toHaveLength(1);
    expect(persistedAfterReplay.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(
      payload.workflowRun,
    );

    currentTime = '2026-06-11T10:11:00.000Z';
    const conflictResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-checkpoint-decision/channels/channel-sales/workflow-runs/${runPayload.run.id}/checkpoints/step-checkpoint-review/decision`,
        {
          actorId: 'member-sales-owner',
          comment: '改为拒绝。',
          decision: 'rejected',
        },
      ),
    );
    const conflictPayload = await readJson<{ error: string }>(conflictResponse);
    const persistedAfterConflict = await store.getSnapshot('ws-channel-workflow-checkpoint-decision');

    expect(conflictResponse.status).toBe(409);
    expect(conflictPayload.error).toContain('already recorded');
    expect(persistedAfterConflict.auditEvents.filter((event) => event.id === payload.auditEvent.id)).toHaveLength(1);
    expect(persistedAfterConflict.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(
      payload.workflowRun,
    );
  });

  it('routes approved workflow Agent output into local SignalHub artifacts', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const canvas = snapshot.channelCanvases.find((item) => item.channelId === 'channel-sales') ?? snapshot.channelCanvases[0];
    const list = snapshot.channelLists.find((item) => item.channelId === 'channel-sales') ?? snapshot.channelLists[0];
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-output-routing': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-output-routing/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'draft_opportunity', 'write_message'],
                blockedActions: ['submit_to_ontocore', 'create_project'],
                contextRefs: ['workflow-context:channel-sales'],
                outputSchemaRef: 'workflow-agent-output.v1',
                promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
                purpose: '分析频道上下文并形成可审阅输出',
                source: 'internal',
              },
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales'],
            },
            id: 'step-agent-market-analysis',
            label: '调用 Agent',
            type: 'agent_caller',
          },
          {
            config: {
              checkpoint: {
                checkpointReason: '审阅 Agent 输出后再决定是否路由。',
                decisionOptions: ['approved', 'needs_changes', 'rejected'],
                requiredReviewerRole: 'channel_admin',
              },
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-agent-market-analysis'],
            },
            id: 'step-checkpoint-review',
            label: '人工确认',
            type: 'human_checkpoint',
          },
          {
            config: {
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              routes: [
                {
                  id: 'route-message',
                  idempotencyKey: 'route:message:market-analysis',
                  payloadRef: 'agent-output:summary',
                  requiresCheckpoint: true,
                  target: 'message',
                },
                {
                  id: 'route-canvas',
                  idempotencyKey: 'route:canvas:market-analysis',
                  payloadRef: 'agent-output:summary',
                  requiresCheckpoint: true,
                  target: 'canvas',
                  targetRef: canvas.id,
                },
                {
                  id: 'route-list',
                  idempotencyKey: 'route:list:market-analysis',
                  payloadRef: 'agent-output:summary',
                  requiresCheckpoint: true,
                  target: 'list_item',
                  targetRef: list.id,
                },
                {
                  id: 'route-opportunity',
                  idempotencyKey: 'route:opportunity:market-analysis',
                  payloadRef: 'agent-output:summary',
                  requiresCheckpoint: true,
                  target: 'opportunity_draft',
                },
              ],
              sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-agent-market-analysis'],
            },
            id: 'step-route-output',
            label: '路由 Agent 输出',
            type: 'output_router',
          },
        ],
        steps: ['调用 Agent：市场分析 Agent', '人工确认：审阅 Agent 输出', '路由 Agent 输出'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-output-routing/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'in_progress',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-11T10:07:00.000Z';
    const agentRunResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-output-routing/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-sales-owner',
          kind: 'discussion_intervention',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const agentRunPayload = await readJson<{ agentRun: { id: string } }>(agentRunResponse);

    currentTime = '2026-06-11T10:09:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-output-routing/channels/channel-sales/workflow-runs/${runPayload.run.id}/checkpoints/step-checkpoint-review/decision`,
        {
          actorId: 'member-sales-owner',
          comment: '批准写入 SignalHub 本地工件。',
          decision: 'approved',
          selectedActionSuggestionIds: ['route-message', 'route-canvas', 'route-list', 'route-opportunity'],
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: { action: string; id: string };
      createdCanvasBlocks: Array<ChannelCanvasBlock & { sourceRefs: string[] }>;
      createdListItems: Array<ChannelListItem & { sourceRefs: string[] }>;
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      createdOpportunities: Array<Opportunity & { evidenceRefs: string[] }>;
      idempotentReplay?: boolean;
      routeAuditEvents: Array<{ action: string; metadata?: { routedTargets?: string[]; sourceRefs?: string[] } }>;
      workflowRun: {
        completedAt?: string;
        status: string;
        stepResults: Array<{ completedAt?: string; status: string; step: string }>;
      };
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-output-routing');

    expect(response.status).toBe(200);
    expect(payload.createdMessages).toHaveLength(1);
    expect(payload.createdCanvasBlocks).toHaveLength(1);
    expect(payload.createdListItems).toHaveLength(1);
    expect(payload.createdOpportunities).toHaveLength(1);
    expect(payload.createdMessages[0].content).toContain('我捕捉到一个可继续验证的关联');
    expect(payload.createdMessages[0].sourceRefs).toEqual(
      expect.arrayContaining([
        `agent-runtime-run:${agentRunPayload.agentRun.id}`,
        `channel-workflow-run:${runPayload.run.id}`,
        'channel-workflow-route:route-message',
      ]),
    );
    expect(payload.createdCanvasBlocks[0]).toMatchObject({
      canvasId: canvas.id,
      sourceRefs: expect.arrayContaining([
        `agent-runtime-run:${agentRunPayload.agentRun.id}`,
        'channel-workflow-route:route-canvas',
      ]),
    });
    expect(payload.createdListItems[0]).toMatchObject({
      listId: list.id,
      sourceRefs: expect.arrayContaining([
        `agent-runtime-run:${agentRunPayload.agentRun.id}`,
        'channel-workflow-route:route-list',
      ]),
    });
    expect(payload.createdOpportunities[0]).toMatchObject({
      channelIds: ['channel-sales'],
      evidenceRefs: expect.arrayContaining([
        `agent-runtime-run:${agentRunPayload.agentRun.id}`,
        `channel-workflow-run:${runPayload.run.id}`,
      ]),
      status: 'emerging',
    });
    expect(payload.routeAuditEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'channel_workflow.output_routed',
          metadata: expect.objectContaining({
            routedTargets: expect.arrayContaining(['message', 'canvas', 'list_item', 'opportunity_draft']),
          }),
        }),
      ]),
    );
    expect(payload.workflowRun).toMatchObject({
      completedAt: '2026-06-11T10:09:00.000Z',
      status: 'complete',
    });
    expect(payload.workflowRun.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '调用 Agent：市场分析 Agent' }),
      expect.objectContaining({ status: 'complete', step: '人工确认：审阅 Agent 输出' }),
      expect.objectContaining({ status: 'complete', step: '路由 Agent 输出' }),
    ]);
    expect(persisted.channelMessages.find((message) => message.id === payload.createdMessages[0].id)).toEqual(
      payload.createdMessages[0],
    );
    expect(persisted.channelCanvasBlocks.find((block) => block.id === payload.createdCanvasBlocks[0].id)).toEqual(
      payload.createdCanvasBlocks[0],
    );
    expect(persisted.channelListItems.find((item) => item.id === payload.createdListItems[0].id)).toEqual(
      payload.createdListItems[0],
    );
    expect(persisted.opportunities.find((opportunity) => opportunity.id === payload.createdOpportunities[0].id)).toEqual(
      payload.createdOpportunities[0],
    );

    currentTime = '2026-06-11T10:10:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-output-routing/channels/channel-sales/workflow-runs/${runPayload.run.id}/checkpoints/step-checkpoint-review/decision`,
        {
          actorId: 'member-sales-owner',
          comment: '批准写入 SignalHub 本地工件。',
          decision: 'approved',
          selectedActionSuggestionIds: ['route-message', 'route-canvas', 'route-list', 'route-opportunity'],
        },
      ),
    );
    const replayPayload = await readJson<{
      auditEvent: { action: string; id: string };
      createdCanvasBlocks: ChannelCanvasBlock[];
      createdListItems: ChannelListItem[];
      createdMessages: ChannelMessage[];
      createdOpportunities: Opportunity[];
      idempotentReplay?: boolean;
      routeAuditEvents: Array<{ action: string; metadata?: { routedTargets?: string[] } }>;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-output-routing');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.auditEvent).toEqual(payload.auditEvent);
    expect(replayPayload.workflowRun).toEqual(payload.workflowRun);
    expect(replayPayload.createdMessages).toEqual(payload.createdMessages);
    expect(replayPayload.createdCanvasBlocks).toEqual(payload.createdCanvasBlocks);
    expect(replayPayload.createdListItems).toEqual(payload.createdListItems);
    expect(replayPayload.createdOpportunities).toEqual(payload.createdOpportunities);
    expect(replayPayload.routeAuditEvents).toEqual(payload.routeAuditEvents);
    expect(persistedAfterReplay.channelMessages).toEqual(persisted.channelMessages);
    expect(persistedAfterReplay.channelCanvasBlocks).toEqual(persisted.channelCanvasBlocks);
    expect(persistedAfterReplay.channelListItems).toEqual(persisted.channelListItems);
    expect(persistedAfterReplay.opportunities).toEqual(persisted.opportunities);
  });

  it('records external workflow Agent action receipts without mutating external truth', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-external-action-receipt': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-external-action-receipt/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'submit_action_intent'],
                blockedActions: ['create_project'],
                contextRefs: ['workflow-context:channel-sales'],
                outputSchemaRef: 'workflow-agent-output.v1',
                promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
                purpose: '分析频道上下文并形成可审阅输出',
                source: 'internal',
              },
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales'],
            },
            id: 'step-agent-market-analysis',
            label: '调用 Agent',
            type: 'agent_caller',
          },
          {
            config: {
              checkpoint: {
                checkpointReason: '外部动作必须人工确认。',
                decisionOptions: ['approved', 'needs_changes', 'rejected'],
                requiredReviewerRole: 'channel_admin',
              },
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-agent-market-analysis'],
            },
            id: 'step-checkpoint-review',
            label: '人工确认',
            type: 'human_checkpoint',
          },
          {
            config: {
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              routes: [
                {
                  id: 'route-ontocore-action',
                  idempotencyKey: 'route:ontocore:market-analysis',
                  payloadRef: 'agent-output:action-intent',
                  requiresCheckpoint: true,
                  target: 'action_request',
                  targetRef: 'ontocore',
                },
              ],
              sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-agent-market-analysis'],
            },
            id: 'step-route-output',
            label: '路由 Agent 输出',
            type: 'output_router',
          },
          {
            config: {
              externalAction: {
                operation: 'submit_action_intent',
                payloadSchemaRef: 'workflow-agent-action-intent.v1',
                receiptSchemaRef: 'workflow-agent-action-receipt.v1',
                targetSystem: 'ontocore',
              },
              humanCheckpointRequired: true,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L3',
              sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-route-output'],
            },
            id: 'step-submit-ontocore',
            label: '提交 OntoCore 动作意图',
            type: 'external_action_request',
          },
        ],
        steps: ['调用 Agent：市场分析 Agent', '人工确认：审阅 Agent 输出', '路由 Agent 输出', '提交 OntoCore 动作意图'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-external-action-receipt/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'in_progress',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-11T10:07:00.000Z';
    const agentRunResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-external-action-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-sales-owner',
          kind: 'discussion_intervention',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const agentRunPayload = await readJson<{ agentRun: { id: string } }>(agentRunResponse);

    currentTime = '2026-06-11T10:09:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-external-action-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/checkpoints/step-checkpoint-review/decision`,
        {
          actorId: 'member-sales-owner',
          comment: '只提交动作意图，等待 OntoCore receipt。',
          decision: 'approved',
          selectedActionSuggestionIds: ['route-ontocore-action'],
        },
      ),
    );
    const payload = await readJson<{
      externalReceipts: Array<{
        agentRunId?: string;
        id: string;
        idempotencyKey: string;
        operation: string;
        routeId: string;
        status: string;
        targetSystem: string;
      }>;
      routeAuditEvents: Array<{ action: string; metadata?: { externalReceiptIds?: string[]; routedTargets?: string[] } }>;
      workflowRun: {
        completedAt?: string;
        status: string;
        stepResults: Array<{ completedAt?: string; status: string; step: string }>;
      };
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-external-action-receipt');

    expect(response.status).toBe(200);
    expect(payload.externalReceipts).toEqual([
      expect.objectContaining({
        agentRunId: agentRunPayload.agentRun.id,
        idempotencyKey: 'route:ontocore:market-analysis',
        operation: 'submit_action_intent',
        routeId: 'route-ontocore-action',
        status: 'queued',
        targetSystem: 'ontocore',
      }),
    ]);
    expect(payload.routeAuditEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'channel_workflow.external_action_submitted',
          metadata: expect.objectContaining({
            externalReceiptIds: [payload.externalReceipts[0].id],
            routedTargets: ['action_request'],
          }),
        }),
      ]),
    );
    expect(payload.workflowRun.status).toBe('in_progress');
    expect(payload.workflowRun.completedAt).toBeUndefined();
    expect(payload.workflowRun.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '调用 Agent：市场分析 Agent' }),
      expect.objectContaining({ status: 'complete', step: '人工确认：审阅 Agent 输出' }),
      expect.objectContaining({ status: 'complete', step: '路由 Agent 输出' }),
      expect.objectContaining({ status: 'waiting_external_receipt', step: '提交 OntoCore 动作意图' }),
    ]);
    expect(persisted.workflowOutboxItems[0]).toMatchObject({
      id: payload.externalReceipts[0].id,
      kind: 'external_action',
      sourceId: runPayload.run.id,
      sourceType: 'ChannelWorkflowRun',
      status: 'queued',
      targetSystem: 'ontocore',
    });
    expect(persisted.opportunities).toEqual(snapshot.opportunities);

    currentTime = '2026-06-11T10:12:00.000Z';
    const receiptResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-external-action-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/external-receipts/${encodeURIComponent(
          payload.externalReceipts[0].id,
        )}`,
        {
          actorId: 'ontocore-service',
          externalRecordId: 'ontocore-action-intent-789',
          resultSummary: 'OntoCore 已接收动作意图，等待策略评估。',
          status: 'accepted',
        },
      ),
    );
    const receiptPayload = await readJson<{
      auditEvent: { action: string; id: string; metadata?: Record<string, unknown> };
      idempotentReplay?: boolean;
      outboxItem: WorkflowOutboxItem;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(receiptResponse);
    const persistedAfterReceipt = await store.getSnapshot('ws-channel-workflow-external-action-receipt');

    expect(receiptResponse.status).toBe(200);
    expect(receiptPayload.outboxItem).toMatchObject({
      completedAt: '2026-06-11T10:12:00.000Z',
      id: payload.externalReceipts[0].id,
      sourceId: runPayload.run.id,
      sourceType: 'ChannelWorkflowRun',
      status: 'succeeded',
      targetSystem: 'ontocore',
    });
    expect(receiptPayload.outboxItem.payload.externalReceipt).toMatchObject({
      externalRecordId: 'ontocore-action-intent-789',
      receivedAt: '2026-06-11T10:12:00.000Z',
      resultSummary: 'OntoCore 已接收动作意图，等待策略评估。',
      status: 'accepted',
    });
    expect(receiptPayload.auditEvent).toMatchObject({
      action: 'channel_workflow.external_receipt_received',
      metadata: expect.objectContaining({
        externalRecordId: 'ontocore-action-intent-789',
        outboxItemId: payload.externalReceipts[0].id,
        receiptStatus: 'accepted',
        targetSystem: 'ontocore',
        workflowRunId: runPayload.run.id,
      }),
    });
    expect(receiptPayload.workflowRun).toMatchObject({
      completedAt: '2026-06-11T10:12:00.000Z',
      status: 'complete',
      stepResults: [
        expect.objectContaining({ status: 'complete', step: '调用 Agent：市场分析 Agent' }),
        expect.objectContaining({ status: 'complete', step: '人工确认：审阅 Agent 输出' }),
        expect.objectContaining({ status: 'complete', step: '路由 Agent 输出' }),
        expect.objectContaining({
          completedAt: '2026-06-11T10:12:00.000Z',
          status: 'complete',
          step: '提交 OntoCore 动作意图',
        }),
      ],
    });
    expect(receiptPayload.snapshot.workflowOutboxItems[0]).toEqual(receiptPayload.outboxItem);
    expect(receiptPayload.snapshot.channelWorkflowRuns[0]).toEqual(receiptPayload.workflowRun);
    expect(persistedAfterReceipt.workflowOutboxItems[0]).toEqual(receiptPayload.outboxItem);
    expect(persistedAfterReceipt.channelWorkflowRuns[0]).toEqual(receiptPayload.workflowRun);

    currentTime = '2026-06-11T10:13:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-external-action-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/external-receipts/${encodeURIComponent(
          payload.externalReceipts[0].id,
        )}`,
        {
          actorId: 'ontocore-service',
          externalRecordId: 'ontocore-action-intent-789',
          resultSummary: 'OntoCore 已接收动作意图，等待策略评估。',
          status: 'accepted',
        },
      ),
    );
    const replayPayload = await readJson<{
      auditEvent: { action: string; id: string; metadata?: Record<string, unknown> };
      idempotentReplay?: boolean;
      outboxItem: WorkflowOutboxItem;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-external-action-receipt');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.outboxItem).toEqual(receiptPayload.outboxItem);
    expect(replayPayload.auditEvent).toEqual(receiptPayload.auditEvent);
    expect(replayPayload.workflowRun).toEqual(receiptPayload.workflowRun);
    expect(replayPayload.snapshot.auditEvents.filter((event) => event.id === receiptPayload.auditEvent.id)).toHaveLength(
      1,
    );
    expect(persistedAfterReplay.auditEvents.filter((event) => event.id === receiptPayload.auditEvent.id)).toHaveLength(1);
    expect(persistedAfterReplay.workflowOutboxItems[0]).toEqual(receiptPayload.outboxItem);
    expect(persistedAfterReplay.channelWorkflowRuns[0]).toEqual(receiptPayload.workflowRun);

    currentTime = '2026-06-11T10:14:00.000Z';
    const conflictResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-external-action-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/external-receipts/${encodeURIComponent(
          payload.externalReceipts[0].id,
        )}`,
        {
          actorId: 'ontocore-service',
          errorMessage: 'OntoCore later rejected this payload, but accepted receipt was already recorded.',
          status: 'rejected',
        },
      ),
    );
    const conflictPayload = await readJson<{ error: string }>(conflictResponse);
    const persistedAfterConflict = await store.getSnapshot('ws-channel-workflow-external-action-receipt');

    expect(conflictResponse.status).toBe(409);
    expect(conflictPayload.error).toContain('already recorded as accepted');
    expect(persistedAfterConflict.workflowOutboxItems[0]).toEqual(receiptPayload.outboxItem);
    expect(persistedAfterConflict.channelWorkflowRuns[0]).toEqual(receiptPayload.workflowRun);
    expect(
      persistedAfterConflict.auditEvents.filter(
        (event) => event.action === 'channel_workflow.external_receipt_received',
      ),
    ).toHaveLength(1);
  });

  it('queues standalone Workflow Builder connector steps as external receipts during run creation', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T09:00:00.000Z');
    let currentTime = '2026-06-12T09:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-connector-step': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-connector-step/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              externalAction: {
                operation: 'create_project_issue',
                payloadSchemaRef: 'workflow-connector-action.v1',
                receiptSchemaRef: 'workflow-connector-receipt.v1',
                targetSystem: 'connector',
              },
              humanCheckpointRequired: false,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L2',
              sourceRefs: ['channel:channel-sales', 'connector:jira'],
            },
            id: 'step-connector-jira',
            label: '发送到 Jira',
            type: 'external_action_request',
          },
          {
            config: {
              message:
                'Jira 回执：{{external.status}} / {{external.target_system}} / {{external.result_summary}} / {{external.record_id}}',
              variables: [
                'external.status',
                'external.target_system',
                'external.result_summary',
                'external.record_id',
              ],
            },
            id: 'step-send-jira-receipt',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '发送到 Jira', '向频道发送消息：Jira 回执'],
        trigger: '按时间表',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-12T09:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-connector-step/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'complete',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      externalReceipts?: WorkflowOutboxItem[];
      run: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(runResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-connector-step');

    expect(runResponse.status).toBe(200);
    expect(payload.externalReceipts).toEqual([
      expect.objectContaining({
        idempotencyKey: expect.stringContaining('channel-workflow-external-step'),
        kind: 'external_action',
        sourceId: payload.run.id,
        sourceType: 'ChannelWorkflowRun',
        status: 'queued',
        targetSystem: 'connector',
      }),
    ]);
    expect(payload.externalReceipts?.[0]?.payload).toMatchObject({
      channelId: 'channel-sales',
      operation: 'create_project_issue',
      payloadSchemaRef: 'workflow-connector-action.v1',
      receiptSchemaRef: 'workflow-connector-receipt.v1',
      workflowDraftId: draftPayload.draft.id,
      workflowRunId: payload.run.id,
      workflowStepId: 'step-connector-jira',
      workflowStepLabel: '发送到 Jira',
    });
    expect(payload.run.completedAt).toBeUndefined();
    expect(payload.run).toMatchObject({
      status: 'in_progress',
      stepResults: [
        expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
        expect.objectContaining({ status: 'waiting_external_receipt', step: '发送到 Jira' }),
        expect.objectContaining({ status: 'in_progress', step: '向频道发送消息：Jira 回执' }),
      ],
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      externalReceiptIds: [payload.externalReceipts?.[0]?.id],
      status: 'in_progress',
      stepTypes: expect.arrayContaining(['external_action_request']),
    });
    expect(payload.snapshot.workflowOutboxItems[0]).toEqual(payload.externalReceipts?.[0]);
    expect(payload.snapshot.channelWorkflowRuns[0]).toEqual(payload.run);
    expect(persisted.workflowOutboxItems[0]).toEqual(payload.externalReceipts?.[0]);
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.run);

    currentTime = '2026-06-12T09:09:00.000Z';
    const receiptResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-connector-step/channels/channel-sales/workflow-runs/${payload.run.id}/external-receipts/${encodeURIComponent(
          payload.externalReceipts?.[0]?.id ?? '',
        )}`,
        {
          actorId: 'jira-service',
          externalRecordId: 'JIRA-421',
          externalUrl: 'https://jira.example.test/browse/JIRA-421',
          resultSummary: 'Jira issue JIRA-421 已创建，等待项目负责人认领。',
          status: 'accepted',
        },
      ),
    );
    const receiptPayload = await readJson<{
      auditEvent: AuditEvent;
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      outboxItem: WorkflowOutboxItem;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(receiptResponse);
    const persistedAfterReceipt = await store.getSnapshot('ws-channel-workflow-connector-step');

    expect(receiptResponse.status).toBe(200);
    expect(receiptPayload.workflowRun).toMatchObject({
      completedAt: '2026-06-12T09:09:00.000Z',
      inputVariables: expect.objectContaining({
        'external.operation': 'create_project_issue',
        'external.record_id': 'JIRA-421',
        'external.result_summary': 'Jira issue JIRA-421 已创建，等待项目负责人认领。',
        'external.status': 'accepted',
        'external.target_system': 'connector',
        'external.url': 'https://jira.example.test/browse/JIRA-421',
      }),
      status: 'complete',
    });
    expect(receiptPayload.workflowRun.stepResults).toEqual([
      expect.objectContaining({ status: 'complete', step: '筛选频道消息' }),
      expect.objectContaining({
        completedAt: '2026-06-12T09:09:00.000Z',
        status: 'complete',
        step: '发送到 Jira',
      }),
      expect.objectContaining({
        completedAt: '2026-06-12T09:09:00.000Z',
        status: 'complete',
        step: '向频道发送消息：Jira 回执',
      }),
    ]);
    expect(receiptPayload.createdMessages).toHaveLength(1);
    expect(receiptPayload.createdMessages[0]).toMatchObject({
      authorName: '销售负责人',
      channelId: 'channel-sales',
      content: 'Jira 回执：accepted / connector / Jira issue JIRA-421 已创建，等待项目负责人认领。 / JIRA-421',
      kind: 'message',
      sourceRefs: expect.arrayContaining([
        `channel-workflow-run:${payload.run.id}`,
        `workflow-outbox:${payload.externalReceipts?.[0]?.id}`,
        'channel-workflow-step:step-send-jira-receipt',
      ]),
    });
    expect(receiptPayload.auditEvent.metadata).toMatchObject({
      generatedMessageIds: [receiptPayload.createdMessages[0].id],
      receiptStatus: 'accepted',
      stepTypes: expect.arrayContaining(['external_action_request', 'send_message']),
    });
    expect(receiptPayload.snapshot.channelMessages.find((message) => message.id === receiptPayload.createdMessages[0].id)).toEqual(
      receiptPayload.createdMessages[0],
    );
    expect(persistedAfterReceipt.channelMessages.find((message) => message.id === receiptPayload.createdMessages[0].id)).toEqual(
      receiptPayload.createdMessages[0],
    );
  });

  it('records published scheduled Workflow Builder runs idempotently from a scheduler tick', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T11:00:00.000Z');
    let currentTime = '2026-06-12T11:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-scheduled-runner': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-scheduled-runner/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        schedule: {
          frequency: 'daily',
          interval: 1,
          startAt: '2026-06-12T11:10:00.000Z',
          timezone: 'Asia/Shanghai',
        },
        status: 'published',
        steps: ['筛选频道消息', '写入审批队列'],
        trigger: '按时间表',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-12T11:09:00.000Z';
    const earlyScheduleResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-scheduled-runner/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        scheduledAt: '2026-06-12T11:09:00.000Z',
      }),
    );
    const earlySchedulePayload = await readJson<{
      auditEvent: AuditEvent;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(earlyScheduleResponse);
    const persistedBeforeDueTick = await store.getSnapshot('ws-channel-workflow-scheduled-runner');

    expect(earlyScheduleResponse.status).toBe(200);
    expect(earlySchedulePayload.runs).toEqual([]);
    expect(earlySchedulePayload.auditEvent.metadata).toMatchObject({
      dueDraftIds: [],
      scheduledAt: '2026-06-12T11:09:00.000Z',
      scheduledRunIds: [],
    });
    expect(earlySchedulePayload.snapshot.channelWorkflowRuns).toHaveLength(0);
    expect(persistedBeforeDueTick.channelWorkflowRuns).toHaveLength(0);

    currentTime = '2026-06-12T11:10:00.000Z';
    const scheduleResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-scheduled-runner/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        scheduledAt: '2026-06-12T11:10:00.000Z',
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(scheduleResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-scheduled-runner');

    expect(scheduleResponse.status).toBe(200);
    expect(payload.runs).toHaveLength(1);
    expect(payload.runs[0]).toMatchObject({
      actorId: 'workflow-scheduler',
      draftId: draftPayload.draft.id,
      status: 'complete',
      trigger: '按时间表',
    });
    expect(payload.runs[0].sourceRefs).toEqual(
      expect.arrayContaining([
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-schedule:${draftPayload.draft.id}:2026-06-12T11:10:00.000Z`,
      ]),
    );
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.scheduled_batch_recorded',
      metadata: {
        dueDraftIds: [draftPayload.draft.id],
        scheduledAt: '2026-06-12T11:10:00.000Z',
        scheduledRunIds: [payload.runs[0].id],
      },
      targetType: 'ChannelWorkflowSchedule',
    });
    expect(payload.snapshot.channelWorkflowRuns[0]).toEqual(payload.runs[0]);
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.runs[0]);

    currentTime = '2026-06-12T11:11:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-scheduled-runner/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        scheduledAt: '2026-06-12T11:10:00.000Z',
      }),
    );
    const replayPayload = await readJson<{
      auditEvent: AuditEvent;
      idempotentReplay?: boolean;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-scheduled-runner');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.runs).toEqual(payload.runs);
    expect(replayPayload.auditEvent).toEqual(payload.auditEvent);
    expect(replayPayload.snapshot.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
    expect(persistedAfterReplay.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
  });

  it('skips scheduled Workflow Builder runs when the scheduler provides external holiday calendar dates', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T11:00:00.000Z');
    let currentTime = '2026-06-12T11:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-external-holiday-calendar': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-external-holiday-calendar/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        schedule: {
          frequency: 'daily',
          holidayCalendarSourceRef: 'external-calendar:company-cn',
          interval: 1,
          startAt: '2026-06-12T11:10:00.000Z',
          timezone: 'Asia/Shanghai',
        },
        status: 'published',
        steps: ['筛选频道消息', '写入审批队列'],
        trigger: '按时间表',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-12T11:10:00.000Z';
    const holidayScheduleResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-external-holiday-calendar/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        holidayCalendarDates: {
          'external-calendar:company-cn': ['2026-06-12'],
        },
        scheduledAt: '2026-06-12T11:10:00.000Z',
      }),
    );
    const holidayPayload = await readJson<{
      auditEvent: AuditEvent;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(holidayScheduleResponse);
    const persistedAfterHoliday = await store.getSnapshot('ws-channel-workflow-external-holiday-calendar');

    expect(holidayScheduleResponse.status).toBe(200);
    expect(holidayPayload.runs).toEqual([]);
    expect(holidayPayload.auditEvent.metadata).toMatchObject({
      dueDraftIds: [],
      holidayCalendarSourceRefs: ['external-calendar:company-cn'],
      scheduledAt: '2026-06-12T11:10:00.000Z',
      scheduledRunIds: [],
      skippedHolidayDraftIds: [draftPayload.draft.id],
    });
    expect(holidayPayload.snapshot.channelWorkflowRuns).toHaveLength(0);
    expect(persistedAfterHoliday.channelWorkflowRuns).toHaveLength(0);

    currentTime = '2026-06-13T11:10:00.000Z';
    const nextScheduleResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-external-holiday-calendar/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        holidayCalendarDates: {
          'external-calendar:company-cn': ['2026-06-12'],
        },
        scheduledAt: '2026-06-13T11:10:00.000Z',
      }),
    );
    const nextPayload = await readJson<{
      auditEvent: AuditEvent;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(nextScheduleResponse);

    expect(nextScheduleResponse.status).toBe(200);
    expect(nextPayload.runs).toHaveLength(1);
    expect(nextPayload.auditEvent.metadata).toMatchObject({
      dueDraftIds: [draftPayload.draft.id],
      holidayCalendarSourceRefs: ['external-calendar:company-cn'],
      scheduledAt: '2026-06-13T11:10:00.000Z',
      scheduledRunIds: [nextPayload.runs[0].id],
      skippedHolidayDraftIds: [],
    });
  });

  it('executes scheduled Workflow Builder send-message steps when the scheduler tick is due', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T12:00:00.000Z');
    let currentTime = '2026-06-12T12:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-scheduled-message': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-scheduled-message/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        schedule: {
          frequency: 'daily',
          interval: 1,
          startAt: '2026-06-12T12:10:00.000Z',
          timezone: 'Asia/Shanghai',
        },
        status: 'published',
        stepDetails: [
          {
            config: {
              message: '每日洞察已发布：{{channel_name}} / {{trigger_user}}',
              sourceRefs: ['channel:channel-sales', 'workflow-template:daily-insight'],
              variables: ['channel_name', 'trigger_user'],
            },
            id: 'step-send-daily-insight',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '向频道发送消息'],
        trigger: '按时间表',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-12T12:10:00.000Z';
    const scheduleResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-scheduled-message/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        scheduledAt: '2026-06-12T12:10:00.000Z',
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(scheduleResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-scheduled-message');

    expect(scheduleResponse.status).toBe(200);
    expect(payload.runs).toHaveLength(1);
    expect(payload.createdMessages).toHaveLength(1);
    expect(payload.createdMessages[0]).toMatchObject({
      authorKind: 'human',
      authorName: 'Workflow Scheduler',
      channelId: 'channel-sales',
      content: '每日洞察已发布：B2C / Workflow Scheduler',
      kind: 'message',
      sourceRefs: expect.arrayContaining([
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-run:${payload.runs[0].id}`,
        'channel-workflow-step:step-send-daily-insight',
      ]),
    });
    expect(payload.snapshot.channelMessages.find((message) => message.id === payload.createdMessages[0].id)).toEqual(
      payload.createdMessages[0],
    );
    expect(persisted.channelMessages.find((message) => message.id === payload.createdMessages[0].id)).toEqual(
      payload.createdMessages[0],
    );
    expect(
      payload.snapshot.auditEvents.find(
        (event) => event.action === 'channel_workflow.run_recorded' && event.targetId === payload.runs[0].id,
      )?.metadata,
    ).toMatchObject({
      generatedMessageIds: [payload.createdMessages[0].id],
      stepTypes: expect.arrayContaining(['send_message']),
    });

    currentTime = '2026-06-12T12:11:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-scheduled-message/channel-workflows/run-scheduled', {
        actorId: 'workflow-scheduler',
        scheduledAt: '2026-06-12T12:10:00.000Z',
      }),
    );
    const replayPayload = await readJson<{
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      idempotentReplay?: boolean;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-scheduled-message');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.runs).toEqual(payload.runs);
    expect(replayPayload.createdMessages).toEqual(payload.createdMessages);
    expect(persistedAfterReplay.channelMessages.filter((message) => message.id === payload.createdMessages[0].id)).toHaveLength(
      1,
    );
  });

  it('executes published Workflow Builder event triggers idempotently from channel events', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T13:00:00.000Z');
    let currentTime = '2026-06-12T13:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-event-runner': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-event-runner/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: '消息发布工作流已触发：{{channel_name}} / {{trigger_user}}',
              sourceRefs: ['channel:channel-sales', 'workflow-template:message-posted'],
              variables: ['channel_name', 'trigger_user'],
            },
            id: 'step-send-message-posted',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '向频道发送消息'],
        trigger: '消息发布',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-12T13:10:00.000Z';
    const eventResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-event-runner/channel-workflows/run-event', {
        actorId: 'member-sales-owner',
        eventId: 'message:message-price-gap:created',
        eventSourceRefs: ['channel-message:message-price-gap'],
        inputVariables: {
          'event.message_id': 'message-price-gap',
        },
        trigger: '消息发布',
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(eventResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-event-runner');

    expect(eventResponse.status).toBe(200);
    expect(payload.runs).toHaveLength(1);
    expect(payload.createdMessages).toHaveLength(1);
    expect(payload.runs[0]).toMatchObject({
      actorId: 'member-sales-owner',
      draftId: draftPayload.draft.id,
      status: 'complete',
      trigger: '消息发布',
    });
    expect(payload.runs[0].sourceRefs).toEqual(
      expect.arrayContaining([
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-event:${draftPayload.draft.id}:message:message-price-gap:created`,
        'channel-message:message-price-gap',
      ]),
    );
    expect(payload.createdMessages[0]).toMatchObject({
      authorName: '销售负责人',
      content: '消息发布工作流已触发：B2C / 销售负责人',
      sourceRefs: expect.arrayContaining([
        `channel-workflow-run:${payload.runs[0].id}`,
        'channel-workflow-step:step-send-message-posted',
      ]),
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.event_batch_recorded',
      metadata: {
        eventId: 'message:message-price-gap:created',
        eventRunIds: [payload.runs[0].id],
        trigger: '消息发布',
        triggeredDraftIds: [draftPayload.draft.id],
      },
      targetType: 'ChannelWorkflowEvent',
    });
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.runs[0]);

    currentTime = '2026-06-12T13:11:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-event-runner/channel-workflows/run-event', {
        actorId: 'member-sales-owner',
        eventId: 'message:message-price-gap:created',
        eventSourceRefs: ['channel-message:message-price-gap'],
        trigger: '消息发布',
      }),
    );
    const replayPayload = await readJson<{
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      idempotentReplay?: boolean;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-event-runner');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.runs).toEqual(payload.runs);
    expect(replayPayload.createdMessages).toEqual(payload.createdMessages);
    expect(persistedAfterReplay.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
  });

  it('runs personal workflow event triggers from read-only channels the actor can access', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T09:00:00.000Z');
    let currentTime = '2026-06-15T09:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-personal-workflow-read-event-runner': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-personal-workflow-read-event-runner/channels/channel-personal-member-sales-owner/workflow-drafts',
        {
          actorId: 'member-personal-sales-owner',
          scope: {
            kind: 'personal',
            readChannelIds: ['channel-sales'],
          },
          status: 'published',
          stepDetails: [
            {
              config: {
                message: '个人频道记录到 B2C 新消息：{{trigger_user}}',
                sourceRefs: ['channel:channel-sales', 'channel:channel-personal-member-sales-owner'],
                variables: ['trigger_user'],
              },
              id: 'step-personal-sales-message',
              label: '向个人频道发送消息',
              type: 'send_message',
            },
          ],
          steps: ['读取 B2C 最新消息', '向个人频道发送消息'],
          title: '我的 B2C 消息提醒',
          trigger: '消息发布',
        },
      ),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-15T09:10:00.000Z';
    const eventResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-personal-workflow-read-event-runner/channel-workflows/run-event', {
        actorId: 'member-personal-sales-owner',
        channelId: 'channel-sales',
        eventId: 'message:message-price-gap:created',
        eventSourceRefs: ['channel:channel-sales', 'channel-message:message-price-gap'],
        inputVariables: {
          'event.message_id': 'message-price-gap',
        },
        trigger: '消息发布',
      }),
    );
    const payload = await readJson<{
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
    }>(eventResponse);

    expect(eventResponse.status).toBe(200);
    expect(payload.runs).toHaveLength(1);
    expect(payload.runs[0]).toMatchObject({
      actorId: 'member-personal-sales-owner',
      channelId: 'channel-personal-member-sales-owner',
      draftId: draftPayload.draft.id,
      status: 'complete',
    });
    expect(payload.createdMessages[0]).toMatchObject({
      channelId: 'channel-personal-member-sales-owner',
      content: '个人频道记录到 B2C 新消息：销售负责人',
      sourceRefs: expect.arrayContaining(['channel:channel-sales', 'channel-message:message-price-gap']),
    });
  });

  it('executes published Workflow Builder webhook triggers idempotently from external POST events', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T11:00:00.000Z');
    let currentTime = '2026-06-13T11:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-webhook-runner': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-webhook-runner/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: 'Webhook 工作流已触发：{{channel_name}} / {{trigger_user}} / {{webhook.source}}',
              sourceRefs: ['channel:channel-sales', 'workflow-template:webhook-intake'],
              variables: ['channel_name', 'trigger_user', 'webhook.source'],
            },
            id: 'step-send-webhook-intake',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['接收外部 Webhook', '向频道发送消息'],
        trigger: 'Webhook',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-13T11:10:00.000Z';
    const webhookResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-webhook-runner/channel-workflows/run-webhook', {
        actorName: 'CRM Webhook',
        channelId: 'channel-sales',
        eventId: 'crm-opportunity-risk-001',
        inputVariables: {
          'webhook.source': 'crm',
        },
        webhookId: 'crm-risk-intake',
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
    }>(webhookResponse);

    expect(webhookResponse.status).toBe(200);
    expect(payload.runs).toHaveLength(1);
    expect(payload.createdMessages).toHaveLength(1);
    expect(payload.runs[0]).toMatchObject({
      actorId: 'workflow-webhook',
      draftId: draftPayload.draft.id,
      status: 'complete',
      trigger: 'Webhook',
    });
    expect(payload.runs[0].inputVariables).toEqual({
      'webhook.source': 'crm',
    });
    expect(payload.runs[0].sourceRefs).toEqual(
      expect.arrayContaining([
        `channel-workflow-draft:${draftPayload.draft.id}`,
        `channel-workflow-event:${draftPayload.draft.id}:webhook:crm-risk-intake:crm-opportunity-risk-001`,
        'channel-workflow-webhook:crm-risk-intake',
      ]),
    );
    expect(payload.createdMessages[0]).toMatchObject({
      authorName: 'CRM Webhook',
      content: 'Webhook 工作流已触发：B2C / CRM Webhook / crm',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.event_batch_recorded',
      metadata: {
        eventId: 'webhook:crm-risk-intake:crm-opportunity-risk-001',
        trigger: 'Webhook',
        triggeredDraftIds: [draftPayload.draft.id],
      },
      targetType: 'ChannelWorkflowEvent',
    });

    currentTime = '2026-06-13T11:11:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-webhook-runner/channel-workflows/run-webhook', {
        actorName: 'CRM Webhook',
        channelId: 'channel-sales',
        eventId: 'crm-opportunity-risk-001',
        webhookId: 'crm-risk-intake',
      }),
    );
    const replayPayload = await readJson<{
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      idempotentReplay?: boolean;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-webhook-runner');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.runs).toEqual(payload.runs);
    expect(replayPayload.createdMessages).toEqual(payload.createdMessages);
    expect(persistedAfterReplay.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
  });

  it('executes UI-saved Webhook 传入 drafts from external POST events', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T11:30:00.000Z');
    let currentTime = '2026-06-13T11:35:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-ui-webhook-runner': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-ui-webhook-runner/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: 'UI Webhook 工作流已触发：{{channel_name}} / {{trigger_user}}',
              sourceRefs: ['channel:channel-sales', 'workflow-template:ui-webhook-intake'],
              variables: ['channel_name', 'trigger_user'],
            },
            id: 'step-send-ui-webhook-intake',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['接收外部 Webhook', '向频道发送消息'],
        trigger: 'Webhook 传入',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-13T11:40:00.000Z';
    const webhookResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-ui-webhook-runner/channel-workflows/run-webhook', {
        actorName: 'CRM Webhook',
        channelId: 'channel-sales',
        eventId: 'crm-ui-webhook-001',
        webhookId: 'crm-ui-risk-intake',
      }),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      runs: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'];
    }>(webhookResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-ui-webhook-runner');

    expect(webhookResponse.status).toBe(200);
    expect(payload.runs).toHaveLength(1);
    expect(payload.createdMessages).toHaveLength(1);
    expect(payload.runs[0]).toMatchObject({
      actorId: 'workflow-webhook',
      draftId: draftPayload.draft.id,
      status: 'complete',
      trigger: 'Webhook 传入',
    });
    expect(payload.createdMessages[0]).toMatchObject({
      authorName: 'CRM Webhook',
      content: 'UI Webhook 工作流已触发：B2C / CRM Webhook',
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      eventId: 'webhook:crm-ui-risk-intake:crm-ui-webhook-001',
      trigger: 'Webhook',
      triggeredDraftIds: [draftPayload.draft.id],
    });
    expect(persisted.channelWorkflowRuns.filter((run) => run.draftId === draftPayload.draft.id)).toHaveLength(1);
  });

  it('executes published Workflow Builder link triggers idempotently from a shared workflow link click', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T12:00:00.000Z');
    let currentTime = '2026-06-13T12:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-link-runner': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const targetDraftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-link-runner/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        stepDetails: [
          {
            config: {
              message: '链接工作流已启动：{{channel_name}} / {{trigger_user}}',
              sourceRefs: ['channel:channel-sales', 'workflow-template:shared-link'],
              variables: ['channel_name', 'trigger_user'],
            },
            id: 'step-send-link-started',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['从链接启动', '向频道发送消息'],
        trigger: '从链接启动',
      }),
    );
    const targetDraftPayload = await readJson<{ draft: { id: string } }>(targetDraftResponse);
    const otherDraftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-link-runner/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        status: 'published',
        steps: ['消息发布', '写入审批队列'],
        trigger: '消息发布',
      }),
    );
    const otherDraftPayload = await readJson<{ draft: { id: string } }>(otherDraftResponse);

    currentTime = '2026-06-13T12:10:00.000Z';
    const linkResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-link-runner/channels/channel-sales/workflow-links/${targetDraftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          clickId: 'message-share-001',
          inputVariables: {
            'link.surface': 'channel_message',
          },
          sourceRefs: ['channel-message:message-workflow-share'],
        },
        {
          headers: {
            'idempotency-key': 'workflow-link-click-001',
          },
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: AuditEvent;
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      run: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(linkResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-link-runner');

    expect(linkResponse.status).toBe(200);
    expect(payload.createdMessages).toHaveLength(1);
    expect(payload.run).toMatchObject({
      actorId: 'member-sales-owner',
      draftId: targetDraftPayload.draft.id,
      status: 'complete',
      trigger: '从链接启动',
    });
    expect(payload.run.sourceRefs).toEqual(
      expect.arrayContaining([
        `channel-workflow-draft:${targetDraftPayload.draft.id}`,
        `channel-workflow-event:${targetDraftPayload.draft.id}:link:${targetDraftPayload.draft.id}:workflow-link-click-001`,
        `channel-workflow-link:${targetDraftPayload.draft.id}`,
        'channel-workflow-link-click:workflow-link-click-001',
        'channel-message:message-workflow-share',
      ]),
    );
    expect(payload.createdMessages[0]).toMatchObject({
      authorName: '销售负责人',
      channelId: 'channel-sales',
      content: '链接工作流已启动：B2C / 销售负责人',
      sourceRefs: expect.arrayContaining([`channel-workflow-run:${payload.run.id}`, 'channel-workflow-step:step-send-link-started']),
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.event_batch_recorded',
      metadata: {
        eventId: `link:${targetDraftPayload.draft.id}:workflow-link-click-001`,
        trigger: '从链接启动',
        triggeredDraftIds: [targetDraftPayload.draft.id],
      },
      targetType: 'ChannelWorkflowEvent',
    });
    expect(persisted.channelWorkflowRuns.filter((run) => run.draftId === targetDraftPayload.draft.id)).toHaveLength(1);
    expect(persisted.channelWorkflowRuns.filter((run) => run.draftId === otherDraftPayload.draft.id)).toHaveLength(0);

    currentTime = '2026-06-13T12:11:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-link-runner/channels/channel-sales/workflow-links/${targetDraftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          clickId: 'message-share-001',
        },
        {
          headers: {
            'idempotency-key': 'workflow-link-click-001',
          },
        },
      ),
    );
    const replayPayload = await readJson<{
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      idempotentReplay?: boolean;
      run: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-link-runner');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.run).toEqual(payload.run);
    expect(replayPayload.createdMessages).toEqual(payload.createdMessages);
    expect(persistedAfterReplay.channelWorkflowRuns.filter((run) => run.draftId === targetDraftPayload.draft.id)).toHaveLength(
      1,
    );
    expect(persistedAfterReplay.channelMessages.filter((message) => message.id === payload.createdMessages[0].id)).toHaveLength(
      1,
    );
  });

  it('collects workflow Agent evaluations as SignalHub audit facts', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-agent-evaluation': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-agent-evaluation/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'draft_opportunity', 'write_message'],
                blockedActions: ['submit_to_ontocore', 'create_project'],
                contextRefs: ['workflow-context:channel-sales'],
                outputSchemaRef: 'workflow-agent-output.v1',
                promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
                purpose: '分析频道上下文并形成可审阅输出',
                source: 'internal',
              },
              humanCheckpointRequired: false,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L1',
              sourceRefs: ['channel:channel-sales'],
            },
            id: 'step-agent-market-analysis',
            label: '调用 Agent',
            type: 'agent_caller',
          },
        ],
        steps: ['调用 Agent：市场分析 Agent', '收集 Agent 评价'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-evaluation/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'in_progress',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-11T10:07:00.000Z';
    const agentRunResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-evaluation/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-sales-owner',
          kind: 'discussion_intervention',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const agentRunPayload = await readJson<{ agentRun: { id: string } }>(agentRunResponse);

    currentTime = '2026-06-11T10:10:00.000Z';
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-evaluation/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-evaluations`,
        {
          actorId: 'member-sales-owner',
          agentRunId: agentRunPayload.agentRun.id,
          critique: '结论可用，但缺少预算委员会反方证据。',
          improvementSuggestion: '增加反证检索步骤。',
          rating: 'useful',
          recommendation: 'recommend_to_channel',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: {
        action: string;
        id: string;
        metadata?: {
          agentRunId?: string;
          critique?: string;
          improvementSuggestion?: string;
          rating?: string;
          recommendation?: string;
          sourceRefs?: string[];
        };
      };
      externalReceipts?: WorkflowOutboxItem[];
      idempotentReplay?: boolean;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun?: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(response);
    const persisted = await store.getSnapshot('ws-channel-workflow-agent-evaluation');

    expect(response.status).toBe(200);
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.agent_evaluation_collected',
      metadata: {
        agentRunId: agentRunPayload.agentRun.id,
        critique: '结论可用，但缺少预算委员会反方证据。',
        improvementSuggestion: '增加反证检索步骤。',
        rating: 'useful',
        recommendation: 'recommend_to_channel',
        sourceRefs: expect.arrayContaining([
          'channel:channel-sales',
          `channel-workflow-draft:${draftPayload.draft.id}`,
          `channel-workflow-run:${runPayload.run.id}`,
          `agent-runtime-run:${agentRunPayload.agentRun.id}`,
        ]),
      },
    });
    expect(payload.snapshot.auditEvents[0]).toEqual(payload.auditEvent);
    expect(persisted.auditEvents[0]).toEqual(payload.auditEvent);
    expect(payload.externalReceipts?.[0]).toMatchObject({
      kind: 'external_action',
      sourceId: runPayload.run.id,
      sourceType: 'ChannelWorkflowRun',
      status: 'queued',
      targetSystem: 'agent-management',
    });
    expect(payload.externalReceipts?.[0]?.payload).toMatchObject({
      agentRunId: agentRunPayload.agentRun.id,
      critique: '结论可用，但缺少预算委员会反方证据。',
      improvementSuggestion: '增加反证检索步骤。',
      proposalTarget: 'agent_management',
      rating: 'useful',
      recommendation: 'recommend_to_channel',
      workflowRunId: runPayload.run.id,
    });
    expect(payload.snapshot.workflowOutboxItems[0]).toEqual(payload.externalReceipts?.[0]);
    expect(persisted.workflowOutboxItems[0]).toEqual(payload.externalReceipts?.[0]);
    expect(payload.snapshot.channelWorkflowRuns[0]).toMatchObject({
      id: runPayload.run.id,
      status: 'in_progress',
      stepResults: [
        expect.objectContaining({ status: 'complete', step: '调用 Agent：市场分析 Agent' }),
        expect.objectContaining({
          completedAt: '2026-06-11T10:10:00.000Z',
          status: 'complete',
          step: '收集 Agent 评价',
        }),
      ],
    });
    expect(payload.snapshot.channelWorkflowRuns[0].completedAt).toBeUndefined();
    expect(payload.workflowRun).toEqual(payload.snapshot.channelWorkflowRuns[0]);
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.snapshot.channelWorkflowRuns[0]);

    currentTime = '2026-06-11T10:11:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-evaluation/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-evaluations`,
        {
          actorId: 'member-sales-owner',
          agentRunId: agentRunPayload.agentRun.id,
          critique: '结论可用，但缺少预算委员会反方证据。',
          improvementSuggestion: '增加反证检索步骤。',
          rating: 'useful',
          recommendation: 'recommend_to_channel',
        },
      ),
    );
    const replayPayload = await readJson<{
      auditEvent: {
        action: string;
        id: string;
        metadata?: Record<string, unknown>;
      };
      externalReceipts?: WorkflowOutboxItem[];
      idempotentReplay?: boolean;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun?: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-agent-evaluation');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.auditEvent).toEqual(payload.auditEvent);
    expect(replayPayload.externalReceipts).toEqual(payload.externalReceipts);
    expect(replayPayload.workflowRun).toEqual(payload.workflowRun);
    expect(replayPayload.snapshot.auditEvents.filter((event) => event.id === payload.auditEvent.id)).toHaveLength(1);
    expect(
      replayPayload.snapshot.workflowOutboxItems.filter((item) => item.id === payload.externalReceipts?.[0]?.id),
    ).toHaveLength(1);
    expect(persistedAfterReplay.auditEvents.filter((event) => event.id === payload.auditEvent.id)).toHaveLength(1);
    expect(
      persistedAfterReplay.workflowOutboxItems.filter((item) => item.id === payload.externalReceipts?.[0]?.id),
    ).toHaveLength(1);
    expect(persistedAfterReplay.channelWorkflowRuns[0]).toEqual(payload.snapshot.channelWorkflowRuns[0]);

    currentTime = '2026-06-11T10:12:00.000Z';
    const conflictResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-evaluation/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-evaluations`,
        {
          actorId: 'member-sales-owner',
          agentRunId: agentRunPayload.agentRun.id,
          critique: '这次评价改成了完全不同的反馈。',
          improvementSuggestion: '改为先进入人工复盘。',
          rating: 'needs_work',
          recommendation: 'do_not_recommend',
        },
      ),
    );
    const conflictPayload = await readJson<{ error: string }>(conflictResponse);
    const persistedAfterConflict = await store.getSnapshot('ws-channel-workflow-agent-evaluation');

    expect(conflictResponse.status).toBe(409);
    expect(conflictPayload.error).toContain('already recorded');
    expect(persistedAfterConflict.auditEvents.filter((event) => event.id === payload.auditEvent.id)).toHaveLength(1);
    expect(
      persistedAfterConflict.workflowOutboxItems.filter((item) => item.id === payload.externalReceipts?.[0]?.id),
    ).toHaveLength(1);
    expect(persistedAfterConflict.workflowOutboxItems[0]).toEqual(payload.externalReceipts?.[0]);
    expect(persistedAfterConflict.channelWorkflowRuns[0]).toEqual(payload.snapshot.channelWorkflowRuns[0]);
  });

  it('records agent-management receipts for workflow Agent evaluation proposals', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-agent-management-receipt': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-agent-management-receipt/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'write_message'],
                blockedActions: ['submit_to_ontocore', 'create_project'],
                contextRefs: ['workflow-context:channel-sales'],
                outputSchemaRef: 'workflow-agent-output.v1',
                promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
                purpose: '分析频道上下文并形成可审阅输出',
                source: 'internal',
              },
              humanCheckpointRequired: false,
              permissionScope: ['channel:channel-sales'],
              riskLevel: 'L1',
              sourceRefs: ['channel:channel-sales'],
            },
            id: 'step-agent-market-analysis',
            label: '调用 Agent',
            type: 'agent_caller',
          },
          {
            config: {
              permissionScope: ['channel:channel-sales'],
              prompt: '请评价 Agent 输出质量，并给出是否推荐到 Agent 管理系统。',
              sourceRefs: ['channel:channel-sales'],
            },
            id: 'step-agent-evaluation',
            label: '收集 Agent 评价',
            type: 'evaluation_collector',
          },
          {
            config: {
              message:
                'Agent 管理回执：{{agent_management.status}} / {{agent_management.proposal_id}} / {{agent_management.result_summary}}',
              variables: [
                'agent_management.status',
                'agent_management.proposal_id',
                'agent_management.result_summary',
              ],
            },
            id: 'step-send-agent-management-receipt',
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['调用 Agent：市场分析 Agent', '收集 Agent 评价', '向频道发送消息：Agent 管理回执'],
        trigger: '从链接启动',
      }),
    );
    const draftPayload = await readJson<{ draft: { id: string } }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-management-receipt/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          status: 'in_progress',
        },
      ),
    );
    const runPayload = await readJson<{ run: { id: string } }>(runResponse);

    currentTime = '2026-06-11T10:07:00.000Z';
    const agentRunResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-management-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-runs`,
        {
          actorId: 'member-sales-owner',
          kind: 'discussion_intervention',
          stepId: 'step-agent-market-analysis',
        },
      ),
    );
    const agentRunPayload = await readJson<{ agentRun: { id: string } }>(agentRunResponse);

    currentTime = '2026-06-11T10:10:00.000Z';
    const evaluationResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-management-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-evaluations`,
        {
          actorId: 'member-sales-owner',
          agentRunId: agentRunPayload.agentRun.id,
          improvementSuggestion: '增加反证检索步骤。',
          rating: 'useful',
          recommendation: 'recommend_to_channel',
        },
      ),
    );
    const evaluationPayload = await readJson<{
      externalReceipts?: WorkflowOutboxItem[];
    }>(evaluationResponse);
    const outboxItem = evaluationPayload.externalReceipts?.[0];
    expect(outboxItem).toBeDefined();

    currentTime = '2026-06-11T10:12:00.000Z';
    const receiptResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-management-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-management-receipts/${encodeURIComponent(
          outboxItem?.id ?? '',
        )}`,
        {
          actorId: 'agent-management-service',
          externalProposalId: 'agent-proposal-789',
          resultSummary: 'Agent 管理系统已接收频道推荐，等待管理员评估。',
          status: 'accepted',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent: { action: string; id: string; metadata?: Record<string, unknown> };
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      idempotentReplay?: boolean;
      outboxItem: WorkflowOutboxItem;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun?: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(receiptResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-agent-management-receipt');

    expect(receiptResponse.status).toBe(200);
    expect(payload.outboxItem).toMatchObject({
      completedAt: '2026-06-11T10:12:00.000Z',
      id: outboxItem?.id,
      sourceId: runPayload.run.id,
      sourceType: 'ChannelWorkflowRun',
      status: 'succeeded',
      targetSystem: 'agent-management',
    });
    expect(payload.outboxItem.payload.agentManagementReceipt).toMatchObject({
      externalProposalId: 'agent-proposal-789',
      receivedAt: '2026-06-11T10:12:00.000Z',
      resultSummary: 'Agent 管理系统已接收频道推荐，等待管理员评估。',
      status: 'accepted',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_workflow.agent_management_receipt_received',
      metadata: expect.objectContaining({
        externalProposalId: 'agent-proposal-789',
        outboxItemId: outboxItem?.id,
        receiptStatus: 'accepted',
        targetSystem: 'agent-management',
        workflowRunId: runPayload.run.id,
      }),
    });
    expect(payload.snapshot.workflowOutboxItems[0]).toEqual(payload.outboxItem);
    expect(payload.snapshot.auditEvents[0]).toEqual(payload.auditEvent);
    expect(payload.snapshot.channelWorkflowRuns[0]).toMatchObject({
      completedAt: '2026-06-11T10:12:00.000Z',
      id: runPayload.run.id,
      status: 'complete',
      stepResults: [
        expect.objectContaining({ status: 'complete', step: '调用 Agent：市场分析 Agent' }),
        expect.objectContaining({
          completedAt: '2026-06-11T10:10:00.000Z',
          status: 'complete',
          step: '收集 Agent 评价',
        }),
        expect.objectContaining({
          completedAt: '2026-06-11T10:12:00.000Z',
          status: 'complete',
          step: '向频道发送消息：Agent 管理回执',
        }),
      ],
    });
    expect(payload.snapshot.channelWorkflowRuns[0].inputVariables).toMatchObject({
      'agent_management.proposal_id': 'agent-proposal-789',
      'agent_management.result_summary': 'Agent 管理系统已接收频道推荐，等待管理员评估。',
      'agent_management.status': 'accepted',
    });
    expect(payload.createdMessages).toHaveLength(1);
    expect(payload.createdMessages[0]).toMatchObject({
      authorName: '销售负责人',
      channelId: 'channel-sales',
      content: 'Agent 管理回执：accepted / agent-proposal-789 / Agent 管理系统已接收频道推荐，等待管理员评估。',
      kind: 'message',
      sourceRefs: expect.arrayContaining([
        `channel-workflow-run:${runPayload.run.id}`,
        `workflow-outbox:${outboxItem?.id}`,
        'channel-workflow-step:step-send-agent-management-receipt',
      ]),
    });
    expect(payload.auditEvent.metadata).toMatchObject({
      generatedMessageIds: [payload.createdMessages[0].id],
      stepTypes: expect.arrayContaining(['send_message']),
    });
    expect(persisted.workflowOutboxItems[0]).toEqual(payload.outboxItem);
    expect(persisted.auditEvents[0]).toEqual(payload.auditEvent);
    expect(persisted.channelWorkflowRuns[0]).toEqual(payload.snapshot.channelWorkflowRuns[0]);
    expect(persisted.channelMessages.find((message) => message.id === payload.createdMessages[0].id)).toEqual(
      payload.createdMessages[0],
    );

    currentTime = '2026-06-11T10:13:00.000Z';
    const replayResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-management-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-management-receipts/${encodeURIComponent(
          outboxItem?.id ?? '',
        )}`,
        {
          actorId: 'agent-management-service',
          externalProposalId: 'agent-proposal-789',
          resultSummary: 'Agent 管理系统已接收频道推荐，等待管理员评估。',
          status: 'accepted',
        },
      ),
    );
    const replayPayload = await readJson<{
      auditEvent: { action: string; id: string; metadata?: Record<string, unknown> };
      createdMessages: Array<ChannelMessage & { sourceRefs?: string[] }>;
      idempotentReplay?: boolean;
      outboxItem: WorkflowOutboxItem;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
      workflowRun?: ReturnType<typeof createInitialCognitiveOsSnapshot>['channelWorkflowRuns'][number];
    }>(replayResponse);
    const persistedAfterReplay = await store.getSnapshot('ws-channel-workflow-agent-management-receipt');

    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.outboxItem).toEqual(payload.outboxItem);
    expect(replayPayload.auditEvent).toEqual(payload.auditEvent);
    expect(replayPayload.createdMessages).toEqual(payload.createdMessages);
    expect(replayPayload.workflowRun).toEqual(payload.snapshot.channelWorkflowRuns[0]);
    expect(replayPayload.snapshot.auditEvents.filter((event) => event.id === payload.auditEvent.id)).toHaveLength(1);
    expect(persistedAfterReplay.auditEvents.filter((event) => event.id === payload.auditEvent.id)).toHaveLength(1);
    expect(persistedAfterReplay.workflowOutboxItems[0]).toEqual(payload.outboxItem);
    expect(persistedAfterReplay.channelWorkflowRuns[0]).toEqual(payload.snapshot.channelWorkflowRuns[0]);

    currentTime = '2026-06-11T10:14:00.000Z';
    const conflictResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-agent-management-receipt/channels/channel-sales/workflow-runs/${runPayload.run.id}/agent-management-receipts/${encodeURIComponent(
          outboxItem?.id ?? '',
        )}`,
        {
          actorId: 'agent-management-service',
          errorMessage: 'Agent 管理系统后续改为拒绝，但 accepted 回执已经记录。',
          status: 'rejected',
        },
      ),
    );
    const conflictPayload = await readJson<{ error: string }>(conflictResponse);
    const persistedAfterConflict = await store.getSnapshot('ws-channel-workflow-agent-management-receipt');

    expect(conflictResponse.status).toBe(409);
    expect(conflictPayload.error).toContain('already recorded as accepted');
    expect(persistedAfterConflict.workflowOutboxItems[0]).toEqual(payload.outboxItem);
    expect(persistedAfterConflict.channelWorkflowRuns[0]).toEqual(payload.snapshot.channelWorkflowRuns[0]);
    expect(
      persistedAfterConflict.auditEvents.filter(
        (event) => event.action === 'channel_workflow.agent_management_receipt_received',
      ),
    ).toHaveLength(1);
  });

  it('persists Workflow Builder activity runs and retries through the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    let currentTime = '2026-06-11T10:05:00.000Z';
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-channel-workflow-runs': snapshot,
      },
      now: () => currentTime,
    });
    const service = createCognitiveOsBackendService({
      store,
      now: () => currentTime,
    });

    const draftResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-runs/channels/channel-sales/workflow-drafts', {
        actorId: 'member-sales-owner',
        steps: ['筛选频道消息', '写入审批队列', '在表单中收集信息'],
        trigger: 'Webhook 传入',
      }),
    );
    const draftPayload = await readJson<{
      draft: { id: string };
    }>(draftResponse);

    currentTime = '2026-06-11T10:06:00.000Z';
    const runResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-runs/channels/channel-sales/workflow-drafts/${draftPayload.draft.id}/runs`,
        {
          actorId: 'member-sales-owner',
          failureReason: 'Webhook 返回 500，未能写入审批队列。',
          status: 'workflow_error',
        },
      ),
    );
    const runPayload = await readJson<{
      auditEvent: { action: string; metadata?: { failureReason?: string; status?: string }; targetType: string };
      run: {
        failureReason?: string;
        id: string;
        retryAvailable: boolean;
        retryCount: number;
        status: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> & {
        channelWorkflowRuns: Array<{ id: string; status: string }>;
      };
    }>(runResponse);

    currentTime = '2026-06-11T10:08:00.000Z';
    const retryResponse = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-workflow-runs/channels/channel-sales/workflow-runs/${runPayload.run.id}/retry`,
        {
          actorId: 'member-sales-owner',
        },
      ),
    );
    const retryPayload = await readJson<{
      auditEvent: { action: string; metadata?: { previousFailureReason?: string; retryCount?: number } };
      run: {
        failureReason?: string;
        id: string;
        retryAvailable: boolean;
        retryCount: number;
        startedAt: string;
        status: string;
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> & {
        channelWorkflowRuns: Array<{ id: string; retryCount: number; status: string }>;
      };
    }>(retryResponse);
    const persisted = await store.getSnapshot('ws-channel-workflow-runs');

    expect(runResponse.status).toBe(200);
    expect(runPayload.run).toMatchObject({
      failureReason: 'Webhook 返回 500，未能写入审批队列。',
      retryAvailable: true,
      retryCount: 0,
      status: 'workflow_error',
    });
    expect(runPayload.auditEvent).toMatchObject({
      action: 'channel_workflow.run_recorded',
      targetType: 'ChannelWorkflowRun',
    });
    expect(runPayload.auditEvent.metadata).toMatchObject({
      failureReason: 'Webhook 返回 500，未能写入审批队列。',
      status: 'workflow_error',
    });
    expect(retryResponse.status).toBe(200);
    expect(retryPayload.run).toMatchObject({
      id: runPayload.run.id,
      retryAvailable: false,
      retryCount: 1,
      startedAt: '2026-06-11T10:08:00.000Z',
      status: 'in_progress',
    });
    expect(retryPayload.run).not.toHaveProperty('failureReason');
    expect(retryPayload.auditEvent).toMatchObject({
      action: 'channel_workflow.run_retried',
      metadata: {
        previousFailureReason: 'Webhook 返回 500，未能写入审批队列。',
        retryCount: 1,
      },
    });
    expect(retryPayload.snapshot.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(
      retryPayload.run,
    );
    expect(persisted.channelWorkflowRuns.find((run) => run.id === runPayload.run.id)).toEqual(retryPayload.run);
    expect(persisted.auditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['channel_workflow.run_recorded', 'channel_workflow.run_retried']),
    );
  });

  it('creates channel list items from huddle notes through a huddle command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T16:10:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T16:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-huddle-list-items', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-huddle-list-items': snapshot,
        },
      }),
      now: () => '2026-05-25T16:10:00.000Z',
    });

    const noteResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-huddle-list-items/channels/channel-sales/huddle-notes', {
        actorId: 'member-sales-owner',
      }),
    );
    const notePayload = await readJson<{ note: ChannelHuddleNote }>(noteResponse);
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-huddle-list-items/channels/channel-sales/huddle-notes/${notePayload.note.id}/list-items`,
        {
          actorId: 'member-sales-owner',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent?: { action: string; metadata?: { generatedListItemIds?: string[] }; targetId: string; targetType: string };
      items: ChannelListItem[];
      note: ChannelHuddleNote;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceItems = await resourceRepository.list('ws-channel-huddle-list-items', 'channel_list_items');
    const resourceNotes = await resourceRepository.list('ws-channel-huddle-list-items', 'channel_huddle_notes');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-huddle-list-items', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0]).toMatchObject({
      channelId: 'channel-sales',
      listId: 'list-channel-sales-experiment_tracker',
      title: '补充 ROI 决策人反对证据，并标注负责人和截止时间。',
    });
    expect(payload.items[0].sourceRefs).toEqual(
      expect.arrayContaining([
        'channel:channel-sales',
        'list:list-channel-sales-experiment_tracker',
        `huddle-note:${notePayload.note.id}`,
      ]),
    );
    expect(payload.note.generatedListItemIds).toEqual([payload.items[0].id]);
    expect(payload.auditEvent).toMatchObject({
      action: 'huddle.list_item_generated',
      targetId: notePayload.note.id,
      targetType: 'ChannelHuddleNote',
    });
    expect(payload.auditEvent?.metadata?.generatedListItemIds).toEqual([payload.items[0].id]);
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-huddle-list-items-${notePayload.note.id}`,
      status: 'succeeded',
    });
    expect(resourceItems).toContainEqual(payload.items[0]);
    expect(resourceNotes.find((note) => note.id === notePayload.note.id)).toEqual(payload.note);
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['huddle.notes_created', 'huddle.list_item_generated']),
    );
    expect(payload.snapshot.channelListItems.find((item) => item.id === payload.items[0].id)).toEqual(payload.items[0]);
    expect(payload.snapshot.channelHuddleNotes.find((note) => note.id === notePayload.note.id)).toEqual(payload.note);
  });

  it('creates opportunity drafts from huddle notes through a huddle command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T16:20:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T16:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-huddle-opportunities', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-huddle-opportunities': snapshot,
        },
      }),
      now: () => '2026-05-25T16:20:00.000Z',
    });

    const noteResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-huddle-opportunities/channels/channel-sales/huddle-notes', {
        actorId: 'member-sales-owner',
      }),
    );
    const notePayload = await readJson<{ note: ChannelHuddleNote }>(noteResponse);
    const confirmedOpportunityNote: ChannelHuddleNote = {
      ...notePayload.note,
      opportunityLeads: ['预算委员会行业案例机会'],
      updatedAt: '2026-05-25T16:20:00.000Z',
    };
    await resourceRepository.upsert(
      'ws-channel-huddle-opportunities',
      'channel_huddle_notes',
      confirmedOpportunityNote,
    );
    const response = await service.handle(
      jsonRequest(
        `/api/workspaces/ws-channel-huddle-opportunities/channels/channel-sales/huddle-notes/${notePayload.note.id}/opportunity-drafts`,
        {
          actorId: 'member-sales-owner',
        },
      ),
    );
    const payload = await readJson<{
      auditEvent?: { action: string; metadata?: { generatedOpportunityIds?: string[] }; targetId: string; targetType: string };
      note: ChannelHuddleNote;
      opportunities: Opportunity[];
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceOpportunities = await resourceRepository.list('ws-channel-huddle-opportunities', 'opportunities');
    const resourceNotes = await resourceRepository.list('ws-channel-huddle-opportunities', 'channel_huddle_notes');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-huddle-opportunities', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.opportunities).toHaveLength(1);
    expect(payload.opportunities[0]).toMatchObject({
      channelIds: ['channel-sales'],
      evidenceRefs: [`huddle-note:${notePayload.note.id}`],
      status: 'emerging',
      title: '预算委员会行业案例机会',
    });
    expect(payload.note.generatedOpportunityIds).toEqual([payload.opportunities[0].id]);
    expect(payload.auditEvent).toMatchObject({
      action: 'huddle.opportunity_draft_created',
      targetId: notePayload.note.id,
      targetType: 'ChannelHuddleNote',
    });
    expect(payload.auditEvent?.metadata?.generatedOpportunityIds).toEqual([payload.opportunities[0].id]);
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-huddle-opportunity-drafts-${notePayload.note.id}`,
      status: 'succeeded',
    });
    expect(resourceOpportunities).toContainEqual(payload.opportunities[0]);
    expect(resourceNotes.find((note) => note.id === notePayload.note.id)).toEqual(payload.note);
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining(['huddle.notes_created', 'huddle.opportunity_draft_created']),
    );
    expect(payload.snapshot.opportunities.find((opportunity) => opportunity.id === payload.opportunities[0].id)).toEqual(
      payload.opportunities[0],
    );
    expect(payload.snapshot.channelHuddleNotes.find((note) => note.id === notePayload.note.id)).toEqual(payload.note);
  });

  it('executes channel workflow slash commands through a unified backend command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-31T09:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-31T09:00:00.000Z',
    });
    let tick = 0;
    const serviceNow = () => `2026-05-31T09:00:${String(tick++).padStart(2, '0')}.000Z`;
    await resourceRepository.seedWorkspace('ws-channel-workflow-command', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-workflow-command': snapshot,
        },
      }),
      now: serviceNow,
    });

    const ideaResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-command/channels/channel-sales/commands', {
        actorId: 'member-sales-owner',
        commandId: 'idea',
        payload: 'ROI 证据助手',
      }),
    );
    const researchResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-command/channels/channel-sales/commands', {
        actorId: 'member-sales-owner',
        commandId: 'research',
        ideaId: 'idea-roi',
        payload: '预算委员会反证',
      }),
    );
    const signalResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-command/channels/channel-sales/commands', {
        actorId: 'member-sales-owner',
        commandId: 'signal',
        payload: '预算审批材料缺口',
      }),
    );
    const decisionResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-command/channels/channel-sales/commands', {
        actorId: 'member-sales-owner',
        commandId: 'decision',
        payload: '采用 ROI champion 口径',
      }),
    );
    const experimentResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-workflow-command/channels/channel-sales/commands', {
        actorId: 'member-sales-owner',
        commandId: 'experiment',
        payload: '访谈 10 个 champion 用户',
      }),
    );
    const ideaPayload = await readJson<{
      auditEvents: AuditEvent[];
      message: ChannelMessage;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(ideaResponse);
    const researchPayload = await readJson<{
      auditEvents: AuditEvent[];
      message: ChannelMessage;
      outboxItems: WorkflowOutboxItem[];
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(researchResponse);
    const signalPayload = await readJson<{
      auditEvents: AuditEvent[];
      message: ChannelMessage;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(signalResponse);
    const decisionPayload = await readJson<{
      auditEvents: AuditEvent[];
      message: ChannelMessage;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(decisionResponse);
    const experimentPayload = await readJson<{
      auditEvents: AuditEvent[];
      message: ChannelMessage;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(experimentResponse);
    const resourceMessages = await resourceRepository.list('ws-channel-workflow-command', 'channel_messages');
    const resourceSignals = await resourceRepository.list('ws-channel-workflow-command', 'signals');
    const resourceDiscussions = await resourceRepository.list('ws-channel-workflow-command', 'channel_discussions');
    const resourceCanvasBlocks = await resourceRepository.list('ws-channel-workflow-command', 'channel_canvas_blocks');
    const resourceListItems = await resourceRepository.list('ws-channel-workflow-command', 'channel_list_items');
    const resourceIdeas = await resourceRepository.list('ws-channel-workflow-command', 'ideas');
    const resourceActions = await resourceRepository.list('ws-channel-workflow-command', 'actions');
    const resourceOutboxItems = await resourceRepository.list('ws-channel-workflow-command', 'workflow_outbox_items');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-workflow-command', 'audit_events');

    expect(ideaResponse.status).toBe(200);
    expect(researchResponse.status).toBe(200);
    expect(signalResponse.status).toBe(200);
    expect(decisionResponse.status).toBe(200);
    expect(experimentResponse.status).toBe(200);
    expect(ideaPayload.message).toMatchObject({
      channelId: 'channel-sales',
      content: 'ROI 证据助手',
    });
    expect(ideaPayload.snapshot.ideas.find((idea) => idea.title === 'ROI 证据助手')).toMatchObject({
      sourceChannelId: 'channel-sales',
      status: 'Researching',
    });
    expect(researchPayload.message).toMatchObject({
      channelId: 'channel-sales',
      content: '预算委员会反证',
    });
    const researchAgentRunOutbox = researchPayload.outboxItems.find((item) => item.kind === 'agent_run');
    const researchApprovalOutbox = researchPayload.outboxItems.find((item) => item.kind === 'human_approval');
    expect(researchAgentRunOutbox).toMatchObject({
      kind: 'agent_run',
      sourceType: 'ActionItem',
    });
    expect(researchApprovalOutbox).toMatchObject({
      kind: 'human_approval',
      sourceId: researchAgentRunOutbox?.sourceId,
      sourceType: 'ActionItem',
      targetSystem: 'human-approval',
      payload: expect.objectContaining({
        channelId: 'channel-sales',
        decision: 'approve',
        riskLevel: 'L2',
      }),
    });
    expect(researchApprovalOutbox?.payload).toMatchObject({
      actionId: researchAgentRunOutbox?.sourceId,
    });
    expect(signalPayload.snapshot.signals.some((signal) => signal.sourceRef.id === signalPayload.message.id)).toBe(true);
    expect(
      decisionPayload.snapshot.channelCanvasBlocks.some(
        (block) =>
          block.kind === 'decision' &&
          block.title === '决策：采用 ROI champion 口径' &&
          block.sourceRefs.includes(`message:${decisionPayload.message.id}`),
      ),
    ).toBe(true);
    expect(
      experimentPayload.snapshot.channelListItems.some(
        (item) =>
          item.title === '访谈 10 个 champion 用户' &&
          item.sourceRefs.includes(`message:${experimentPayload.message.id}`),
      ),
    ).toBe(true);
    const expectCommandAuditSourceRefs = ({
      commandId,
      event,
      message,
    }: {
      commandId: string;
      event: AuditEvent | undefined;
      message: ChannelMessage;
    }) => {
      const expectedRefs = [
        `channel:${message.channelId}`,
        `channel-command:/${commandId}`,
        `channel-message:${message.id}`,
      ];
      expect(event?.metadata?.sourceRefs).toEqual(expect.arrayContaining(expectedRefs));
      expect(resourceAuditEvents.find((item) => item.id === event?.id)?.metadata?.sourceRefs).toEqual(
        expect.arrayContaining(expectedRefs),
      );
    };
    expectCommandAuditSourceRefs({
      commandId: 'idea',
      event: ideaPayload.auditEvents.find((event) => event.action === 'idea_candidate.accepted'),
      message: ideaPayload.message,
    });
    expectCommandAuditSourceRefs({
      commandId: 'research',
      event: researchPayload.auditEvents.find((event) => event.action === 'research_playbook_task.action_queued'),
      message: researchPayload.message,
    });
    expectCommandAuditSourceRefs({
      commandId: 'signal',
      event: signalPayload.auditEvents.find((event) => event.action === 'signal.manual_marked'),
      message: signalPayload.message,
    });
    expectCommandAuditSourceRefs({
      commandId: 'decision',
      event: decisionPayload.auditEvents.find((event) => event.action === 'channel_canvas.block_created'),
      message: decisionPayload.message,
    });
    expectCommandAuditSourceRefs({
      commandId: 'experiment',
      event: experimentPayload.auditEvents.find((event) => event.action === 'channel_list.item_created'),
      message: experimentPayload.message,
    });
    expect(resourceMessages.map((message) => message.content)).toEqual(
      expect.arrayContaining([
        'ROI 证据助手',
        '预算委员会反证',
        '预算审批材料缺口',
        '采用 ROI champion 口径',
        '访谈 10 个 champion 用户',
      ]),
    );
    expect(resourceSignals.some((signal) => signal.sourceRef.id === signalPayload.message.id)).toBe(true);
    expect(resourceDiscussions.some((discussion) => discussion.sourceRefs.includes(`message:${decisionPayload.message.id}`))).toBe(true);
    expect(resourceCanvasBlocks.some((block) => block.sourceRefs.includes(`message:${decisionPayload.message.id}`))).toBe(true);
    expect(resourceListItems.some((item) => item.sourceRefs.includes(`message:${experimentPayload.message.id}`))).toBe(true);
    expect(resourceIdeas.some((idea) => idea.title === 'ROI 证据助手')).toBe(true);
    const researchAction = resourceActions.find(
      (action) =>
        action.origin?.type === 'ResearchPlaybookTask' &&
        action.origin.sourceRefs.includes('channel-command:/research') &&
        action.origin.sourceRefs.some((ref) => ref.startsWith('channel-message:')),
    );
    expect(researchAction).toMatchObject({
      riskLevel: 'L2',
      status: 'NeedsHuman',
    });
    expect(resourceOutboxItems.some((item) => item.kind === 'agent_run')).toBe(true);
    expect(resourceOutboxItems.some((item) => item.kind === 'human_approval' && item.sourceType === 'ActionItem')).toBe(true);
    expect(resourceAuditEvents.map((event) => event.action)).toEqual(
      expect.arrayContaining([
        'channel.message_sent',
        'signal.manual_marked',
        'channel_canvas.block_created',
        'channel_list.item_created',
        'idea_candidate.accepted',
        'research_playbook_task.action_queued',
      ]),
    );
  });

  it('replays channel workflow slash commands by idempotency key without duplicating artifacts', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-31T10:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-31T10:00:00.000Z',
    });
    let tick = 0;
    const serviceNow = () => `2026-05-31T10:00:${String(tick++).padStart(2, '0')}.000Z`;
    await resourceRepository.seedWorkspace('ws-channel-workflow-command-replay', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-workflow-command-replay': snapshot,
        },
      }),
      now: serviceNow,
    });
    const endpoint = '/api/workspaces/ws-channel-workflow-command-replay/channels/channel-sales/commands';
    const body = {
      actorId: 'member-sales-owner',
      commandId: 'experiment',
      payload: '访谈 10 个 champion 用户',
    };
    const requestOptions = {
      headers: {
        'idempotency-key': 'channel-workflow-command-replay-test',
      },
    };

    const response = await service.handle(jsonRequest(endpoint, body, requestOptions));
    const replayResponse = await service.handle(jsonRequest(endpoint, body, requestOptions));
    const payload = await readJson<{
      idempotentReplay?: boolean;
      message: ChannelMessage;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const replayPayload = await readJson<{
      idempotentReplay?: boolean;
      message: ChannelMessage;
      receipts?: Array<{ idempotencyKey: string; replayCount?: number }>;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(replayResponse);
    const resourceMessages = await resourceRepository.list('ws-channel-workflow-command-replay', 'channel_messages');
    const resourceItems = await resourceRepository.list('ws-channel-workflow-command-replay', 'channel_list_items');

    expect(response.status).toBe(200);
    expect(replayResponse.status).toBe(200);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.message.id).toBe(payload.message.id);
    expect(replayPayload.receipts?.[0]).toMatchObject({
      idempotencyKey: 'channel-workflow-command-replay-test',
      replayCount: 1,
    });
    expect(resourceMessages.filter((message) => message.content === body.payload)).toHaveLength(1);
    expect(resourceItems.filter((item) => item.sourceRefs.includes(`message:${payload.message.id}`))).toHaveLength(1);
    expect(
      replayPayload.snapshot.channelListItems.filter((item) => item.sourceRefs.includes(`message:${payload.message.id}`)),
    ).toHaveLength(1);
  });

  it('creates channel canvas blocks from discussions through a canvas command endpoint', async () => {
    const baseSnapshot = createInitialCognitiveOsSnapshot('2026-05-25T15:20:00.000Z');
    const discussion: ChannelDiscussion = {
      id: 'discussion-channel-sales-message-message-sales-1',
      parentChannelId: 'channel-sales',
      sourceRefs: ['message:message-sales-1'],
      title: '预算委员会 ROI 证明',
      topic: '梳理 champion 向预算委员会转述价值的证据缺口',
      sensitivity: 'internal',
      participantIds: ['member-sales-owner'],
      status: 'decision_pending',
      outcome: 'signal_cluster',
      linkedSignalIds: ['signal-sales-budget'],
      linkedOpportunityIds: ['opportunity-budget-roi'],
      linkedIdeaIds: ['idea-roi-proof'],
      createdBy: 'member-sales-owner',
      createdAt: '2026-05-25T15:10:00.000Z',
    };
    const snapshot = {
      ...baseSnapshot,
      channelDiscussions: [discussion, ...baseSnapshot.channelDiscussions],
    };
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T15:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-canvas-command', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-canvas-command': snapshot,
        },
      }),
      now: () => '2026-05-25T15:20:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-canvas-command/channels/channel-sales/canvases/canvas-channel-sales-idea_validation/blocks/from-discussion',
        {
          actorId: 'member-sales-owner',
          discussionId: discussion.id,
        },
      ),
    );
    const replayResponse = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-canvas-command/channels/channel-sales/canvases/canvas-channel-sales-idea_validation/blocks/from-discussion',
        {
          actorId: 'member-sales-owner',
          discussionId: discussion.id,
        },
      ),
    );
    const payload = await readJson<{
      auditEvent?: { action: string };
      block: ChannelCanvasBlock;
      idempotentReplay?: boolean;
      receipt?: { status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const replayPayload = await readJson<{
      block: ChannelCanvasBlock;
      idempotentReplay?: boolean;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(replayResponse);
    const resourceBlocks = await resourceRepository.list('ws-channel-canvas-command', 'channel_canvas_blocks');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-canvas-command', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.block).toMatchObject({
      canvasId: 'canvas-channel-sales-idea_validation',
      channelId: 'channel-sales',
      kind: 'decision',
    });
    expect(payload.block.sourceRefs).toEqual(
      expect.arrayContaining([
        'canvas:canvas-channel-sales-idea_validation',
        'channel:channel-sales',
        `discussion:${discussion.id}`,
        'message:message-sales-1',
      ]),
    );
    expect(payload.snapshot.channelCanvasBlocks.find((block) => block.id === payload.block.id)).toEqual(payload.block);
    expect(payload.auditEvent?.action).toBe('channel_canvas.block_created');
    expect(payload.receipt).toMatchObject({ status: 'succeeded' });
    expect(replayResponse.status).toBe(200);
    expect(replayPayload.block.id).toBe(payload.block.id);
    expect(replayPayload.idempotentReplay).toBe(true);
    expect(replayPayload.snapshot.channelCanvasBlocks.filter((block) => block.id === payload.block.id)).toHaveLength(1);
    expect(resourceBlocks.filter((block) => block.id === payload.block.id)).toHaveLength(1);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel_canvas.block_created');
  });

  it('rejects malformed channel discussion arrays without creating resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:10:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T14:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-discussion-validation', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-discussion-validation': snapshot,
        },
      }),
      now: () => '2026-05-25T14:10:00.000Z',
    });

    const invalidSourceRefs = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-discussion-validation/channels/channel-sales/discussions', {
        actorId: 'member-sales-owner',
        participantIds: ['member-ai-expert'],
        sourceRefs: ['thread:thread-message-sales-1', ' '],
        title: '预算委员会 ROI 证明',
        topic: '梳理证据缺口',
      }),
    );
    const invalidParticipantIds = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-discussion-validation/channels/channel-sales/discussions', {
        actorId: 'member-sales-owner',
        participantIds: ['member-ai-expert', 42],
        sourceRefs: ['thread:thread-message-sales-1'],
        title: '预算委员会 ROI 证明',
        topic: '梳理证据缺口',
      }),
    );
    const sourcePayload = await readJson<{ error: string }>(invalidSourceRefs);
    const participantPayload = await readJson<{ error: string }>(invalidParticipantIds);
    const resourceDiscussions = await resourceRepository.list(
      'ws-channel-discussion-validation',
      'channel_discussions',
    );
    const resourceAuditEvents = await resourceRepository.list('ws-channel-discussion-validation', 'audit_events');

    expect(invalidSourceRefs.status).toBe(400);
    expect(sourcePayload.error).toBe('sourceRefs must contain only non-empty strings.');
    expect(invalidParticipantIds.status).toBe(400);
    expect(participantPayload.error).toBe('participantIds must contain only non-empty strings.');
    expect(resourceDiscussions).toHaveLength(snapshot.channelDiscussions.length);
    expect(resourceAuditEvents.some((event) => String(event.action) === 'channel.discussion_created')).toBe(false);
  });

  it('returns an existing channel thread for duplicate idempotency keys', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:20:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T14:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-thread-idempotent', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-thread-idempotent': snapshot,
        },
      }),
      now: () => '2026-05-25T14:20:00.000Z',
    });
    const request = {
      headers: {
        'idempotency-key': 'thread-message-sales-1-repeat',
      },
    };

    const first = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-thread-idempotent/channels/channel-sales/threads',
        {
          actorId: 'member-sales-owner',
          rootMessageId: 'message-sales-1',
        },
        request,
      ),
    );
    const second = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-thread-idempotent/channels/channel-sales/threads',
        {
          actorId: 'member-sales-owner',
          rootMessageId: 'message-sales-1',
        },
        request,
      ),
    );
    const firstPayload = await readJson<{ thread: ChannelThread }>(first);
    const secondPayload = await readJson<{
      idempotentReplay?: boolean;
      receipt?: { replayCount?: number; status: string };
      thread: ChannelThread;
    }>(second);
    const resourceThreads = await resourceRepository.list('ws-channel-thread-idempotent', 'channel_threads');
    const resourceAuditEvents = await resourceRepository.list('ws-channel-thread-idempotent', 'audit_events');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(secondPayload.idempotentReplay).toBe(true);
    expect(secondPayload.thread).toEqual(firstPayload.thread);
    expect(secondPayload.receipt).toMatchObject({ status: 'succeeded', replayCount: 1 });
    expect(resourceThreads.filter((thread) => thread.id === firstPayload.thread.id)).toHaveLength(1);
    expect(resourceAuditEvents.filter((event) => String(event.action) === 'channel.thread_created')).toHaveLength(1);
  });

  it('returns the persisted channel pin when an idempotent replay changes the request body', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:25:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T14:25:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-pin-idempotent', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-pin-idempotent': snapshot,
        },
      }),
      now: () => '2026-05-25T14:25:00.000Z',
    });

    const first = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-pin-idempotent/channels/channel-sales/pins', {
        actorId: 'member-sales-owner',
        sourceRef: 'message:message-sales-1',
        label: '第一次置顶标签',
        kind: 'message',
      }),
    );
    const second = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-pin-idempotent/channels/channel-sales/pins', {
        actorId: 'member-sales-owner',
        sourceRef: 'message:message-sales-1',
        label: '第二次请求不应覆盖持久化标签',
        kind: 'message',
      }),
    );
    const firstPayload = await readJson<{ pinnedItem: ChannelPinnedItem }>(first);
    const secondPayload = await readJson<{
      idempotentReplay?: boolean;
      pinnedItem: ChannelPinnedItem;
      receipt?: { replayCount?: number; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(second);
    const resourcePinnedItems = await resourceRepository.list('ws-channel-pin-idempotent', 'channel_pinned_items');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(secondPayload.idempotentReplay).toBe(true);
    expect(secondPayload.pinnedItem).toEqual(firstPayload.pinnedItem);
    expect(secondPayload.pinnedItem.label).toBe('第一次置顶标签');
    expect(secondPayload.snapshot.channelPinnedItems.find((item) => item.id === firstPayload.pinnedItem.id)).toEqual(
      firstPayload.pinnedItem,
    );
    expect(secondPayload.receipt).toMatchObject({ status: 'succeeded', replayCount: 1 });
    expect(resourcePinnedItems.filter((item) => item.id === firstPayload.pinnedItem.id)).toEqual([
      firstPayload.pinnedItem,
    ]);
  });

  it('enforces enterprise RBAC before channel collaboration suite commands', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T14:40:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-25T14:40:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-channel-suite-rbac', snapshot);
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-suite-admin',
            principalId: 'sales-owner',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-suite-rbac',
          },
          {
            id: 'rb-channel-suite-manager',
            principalId: 'sales-manager',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-suite-rbac',
            allowedActions: ['channel.manage'],
          },
          {
            id: 'rb-channel-suite-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-channel-suite-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-suite-rbac',
          },
        ],
      },
      resourceRepository,
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-suite-rbac': snapshot,
        },
      }),
      now: () => '2026-05-25T14:40:00.000Z',
    });
    const body = {
      actorId: 'member-sales-owner',
      rootMessageId: 'message-sales-1',
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite-rbac/channels/channel-sales/threads', body, {
        headers: {
          'x-cognitive-os-actor': 'channel-viewer',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite-rbac/channels/channel-sales/threads', body, {
        headers: {
          'x-cognitive-os-actor': 'sales-owner',
        },
      }),
    );
    const deniedPin = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite-rbac/channels/channel-sales/pins', {
        actorId: 'member-sales-owner',
        sourceRef: 'message:message-sales-1',
        label: '预算委员会阻塞证据',
        kind: 'message',
      }, {
        headers: {
          'x-cognitive-os-actor': 'channel-viewer',
        },
      }),
    );
    const managerPin = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite-rbac/channels/channel-sales/pins', {
        actorId: 'member-sales-owner',
        sourceRef: 'message:message-sales-1',
        label: '预算委员会阻塞证据',
        kind: 'message',
      }, {
        headers: {
          'x-cognitive-os-actor': 'sales-manager',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ auditEvent: { action: string }; thread: ChannelThread }>(allowed);
    const managerPinPayload = await readJson<{ auditEvent: { action: string }; pinnedItem: ChannelPinnedItem }>(
      managerPin,
    );
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-suite-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits channel.write on channel:channel-sales.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.thread.rootMessageId).toBe('message-sales-1');
    expect(allowedPayload.auditEvent.action).toBe('channel.thread_created');
    expect(deniedPin.status).toBe(403);
    expect(managerPin.status).toBe(200);
    expect(managerPinPayload.pinnedItem.sourceRef).toBe('message:message-sales-1');
    expect(managerPinPayload.auditEvent.action).toBe('channel.item_pinned');
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('enforces enterprise RBAC before reviewing channel knowledge packets and idea candidates', async () => {
    const { candidate, channel, packet, snapshot } = buildChannelCommandFixtures(
      createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z'),
    );
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-review-member',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: channel.id,
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-review-rbac',
          },
          {
            id: 'rb-channel-review-admin',
            principalId: 'sales-owner',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: channel.id,
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-review-rbac',
          },
          {
            id: 'rb-channel-review-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-channel-review-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-review-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-review-rbac': snapshot,
        },
      }),
      now: () => '2026-05-25T13:00:00.000Z',
    });
    const knowledgeBody = {
      actor: '销售负责人',
      channelId: channel.id,
      decision: 'approve',
    };
    const ideaBody = {
      actor: '销售负责人',
      channelId: channel.id,
      decision: 'accept',
    };

    const deniedKnowledge = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-review-rbac/commands/channel-knowledge-packet-review', knowledgeBody, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const deniedIdea = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-review-rbac/commands/channel-idea-candidate-review', ideaBody, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedKnowledge = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-review-rbac/commands/channel-knowledge-packet-review', knowledgeBody, {
        headers: {
          'x-cognitive-os-actor': 'sales-owner',
        },
      }),
    );
    const allowedIdea = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-review-rbac/commands/channel-idea-candidate-review', ideaBody, {
        headers: {
          'x-cognitive-os-actor': 'sales-owner',
        },
      }),
    );
    const deniedKnowledgePayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedKnowledge);
    const deniedIdeaPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedIdea);
    const allowedKnowledgePayload = await readJson<{
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(allowedKnowledge);
    const allowedIdeaPayload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(
      allowedIdea,
    );
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-channel-review-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(deniedKnowledge.status).toBe(403);
    expect(deniedKnowledgePayload.authorizationDecision.reason).toBe(
      `No role binding permits knowledge.sync on channel:${channel.id}.`,
    );
    expect(deniedIdea.status).toBe(403);
    expect(deniedIdeaPayload.authorizationDecision.reason).toBe(
      `No role binding permits idea.promote on channel:${channel.id}.`,
    );
    expect(allowedKnowledge.status).toBe(200);
    expect(allowedKnowledgePayload.snapshot.channelKnowledgePacketStatuses[packet.id]).toBe('approved_for_sync');
    expect(allowedIdea.status).toBe(200);
    expect(allowedIdeaPayload.snapshot.channelIdeaCandidateStatuses[candidate.id]).toBe('accepted_for_research');
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('uses request identity for channel governance checks in enterprise review commands', async () => {
    const { channel, snapshot } = buildChannelCommandFixtures(
      createInitialCognitiveOsSnapshot('2026-05-25T13:30:00.000Z'),
    );
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-channel-review-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-channel-review-governance',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-channel-review-governance',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-channel-review-governance': snapshot,
        },
      }),
      now: () => '2026-05-25T13:30:00.000Z',
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-channel-review-governance/commands/channel-idea-candidate-review',
        {
          actor: '销售负责人',
          channelId: channel.id,
          decision: 'accept',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'workspace-admin',
          },
        },
      ),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(403);
    expect(payload.error).toBe('频道级知识、Idea 推荐和 Owner 指派必须由本频道管理员确认。');
  });

  it('applies knowledge platform callbacks through a backend command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T10:00:00.000Z');
    const opportunity = snapshot.opportunities.find((item) => item.id === 'opp-budget-roi') ?? snapshot.opportunities[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-knowledge-callback': snapshot,
      },
      now: () => '2026-05-23T10:12:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-23T10:12:00.000Z' });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-callback/commands/knowledge-platform-callback', {
        actor: 'knowledge-webhook',
        callback: {
          id: 'callback-conflict-budget-approval',
          kind: 'ontologyConflictDetected',
          channelId: 'channel-sales',
          opportunityId: opportunity.id,
          knowledgeBaseRef: 'knowledge-budget-approval',
          summary: '知识库发现预算委员会定义与当前 ROI 证明材料冲突。',
          ontologyRefs: ['ontology:budget-approval'],
          sourceRefs: [`opportunity:${opportunity.id}`],
          occurredAt: '2026-05-23T10:12:00.000Z',
        },
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      outboxItems: Array<{ kind: string; sourceId: string; sourceType: string }>;
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const interactionId = 'knowledge-interaction-callback-conflict-budget-approval';
    const signalId = 'signal-knowledge-callback-callback-conflict-budget-approval';

    expect(response.status).toBe(200);
    expect(payload.auditEvent).toMatchObject({
      action: 'knowledge.callback_received',
      targetId: interactionId,
    });
    expect(payload.snapshot.knowledgeInteractionRecords.find((record) => record.id === interactionId)).toMatchObject({
      status: 'received',
      direction: 'knowledge_to_cognitive_os',
    });
    expect(payload.snapshot.signals.find((signal) => signal.id === signalId)).toMatchObject({
      recommendedAction: 'request_human_review',
      signalType: 'risk',
    });
    expect(
      payload.snapshot.opportunities.find((item) => item.id === opportunity.id)?.knowledgeInteractionIds,
    ).toContain(interactionId);
    expect(payload.outboxItems[0]).toMatchObject({
      kind: 'human_approval',
      sourceId: interactionId,
      sourceType: 'KnowledgeInteractionRecord',
    });
  });

  it('enforces enterprise service-account RBAC for knowledge platform callbacks', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T10:00:00.000Z');
    const opportunity = snapshot.opportunities.find((item) => item.id === 'opp-budget-roi') ?? snapshot.opportunities[0];
    const callback = {
      id: 'callback-rbac-budget-approval',
      kind: 'ontologyConflictDetected' as const,
      channelId: 'channel-sales',
      opportunityId: opportunity.id,
      knowledgeBaseRef: 'knowledge-budget-approval',
      summary: '知识库发现预算委员会定义与当前 ROI 证明材料冲突。',
      ontologyRefs: ['ontology:budget-approval'],
      sourceRefs: [`opportunity:${opportunity.id}`],
      occurredAt: '2026-05-23T10:12:00.000Z',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            allowedActions: ['knowledge.approve_callback'],
            id: 'rb-knowledge-service',
            principalId: 'svc-knowledge',
            principalType: 'service_account',
            role: 'external_service',
            scope: {
              id: 'ws-knowledge-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-knowledge-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-knowledge-rbac': snapshot,
        },
      }),
      now: () => '2026-05-23T10:12:00.000Z',
    });

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-rbac/commands/knowledge-platform-callback', {
        actor: 'user-not-knowledge-service',
        actorType: 'user',
        callback,
      }),
    );
    const allowed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-knowledge-rbac/commands/knowledge-platform-callback',
        {
          actor: 'spoofed-knowledge-actor',
          callback,
        },
        {
          headers: {
            'x-cognitive-os-service-account-id': 'svc-knowledge',
          },
        },
      ),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{
      auditEvent: { actor: string };
      snapshot: { knowledgeInteractionRecords: Array<{ id: string }> };
    }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits knowledge.approve_callback on knowledge_interaction:callback-rbac-budget-approval.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.auditEvent.actor).toBe('svc-knowledge');
    expect(allowedPayload.snapshot.knowledgeInteractionRecords.map((record) => record.id)).toContain(
      'knowledge-interaction-callback-rbac-budget-approval',
    );
  });

  it('proxies stable knowledge integration queries through backend and persists audit trail', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-knowledge-query': snapshot,
      },
      now: () => '2026-05-23T11:08:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-23T11:08:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-knowledge-query', snapshot);
    const received: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      received.push({
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
        headers: new Headers(init?.headers),
        url: String(input),
      });

      return new Response(
        JSON.stringify({
          answer: {
            citations: ['knowledge:item:crm-risk'],
            text: '历史 CRM 改造复盘中，主风险集中在字段口径漂移和灰度迁移回滚窗口。',
          },
          search: {
            items: [
              {
                id: 'knowledge:item:crm-risk',
                summary: 'CRM 数据迁移风险复盘',
                title: 'CRM Revamp 复盘',
              },
            ],
          },
        }),
        {
          headers: {
            'content-type': 'application/json',
          },
          status: 200,
        },
      );
    };
    const service = createCognitiveOsBackendService({
      knowledgeIntegration: {
        auth: {
          roles: ['viewer', 'analyst'],
          userId: 'cognitive-os-query-service',
        },
        baseUrl: 'https://knowledge.example.com',
        fetchFn,
      },
      now: () => '2026-05-23T11:08:00.000Z',
      resourceRepository,
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-query/knowledge-integration/query', {
        actorId: 'user-sales-member',
        channelId: 'channel-sales',
        maxItems: 8,
        mode: 'both',
        query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; actor: string; metadata: { channelId: string; knowledgeQueryMode: string } };
      result: {
        answer?: { citations?: string[]; text?: string };
        search?: { items?: Array<{ id?: string; title?: string }> };
      };
    }>(response);
    const resourceAuditEvents = await resourceRepository.list('ws-knowledge-query', 'audit_events');
    const resourceInteractions = await resourceRepository.list(
      'ws-knowledge-query',
      'knowledge_interaction_records',
    );

    expect(response.status).toBe(200);
    expect(received).toEqual([
      expect.objectContaining({
        body: {
          maxItems: 8,
          mode: 'both',
          query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
        },
        url: 'https://knowledge.example.com/api/integrations/knowledge/query',
      }),
    ]);
    expect(received[0]?.headers.get('x-user-id')).toBe('cognitive-os-query-service');
    expect(received[0]?.headers.get('x-user-roles')).toBe('viewer,analyst');
    expect(payload.result.answer?.citations).toEqual(['knowledge:item:crm-risk']);
    expect(payload.result.search?.items?.[0]).toMatchObject({
      id: 'knowledge:item:crm-risk',
      title: 'CRM Revamp 复盘',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'knowledge.query_requested',
      actor: 'user-sales-member',
      metadata: {
        channelId: 'channel-sales',
        knowledgeQueryMode: 'both',
      },
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('knowledge.query_requested');
    expect(resourceInteractions[0]).toMatchObject({
      direction: 'cognitive_os_to_knowledge',
      id: 'knowledge-query-channel-sales-2026-05-23T11-08-00-000Z',
      status: 'synced',
      channelId: 'channel-sales',
      sourceRefs: ['channel:channel-sales', 'knowledge-integration:query'],
    });
  });

  it('enforces enterprise RBAC before proxying stable knowledge integration queries', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T11:00:00.000Z');
    const fetchCalls: unknown[] = [];
    const fetchFn: typeof fetch = async (input, init) => {
      fetchCalls.push({ input, init });

      return new Response(JSON.stringify({ answer: { text: 'ok' } }), {
        headers: {
          'content-type': 'application/json',
        },
      });
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-knowledge-query-channel-other',
            principalId: 'member-other-channel',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-product',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-knowledge-query-rbac',
          },
          {
            id: 'rb-knowledge-query-channel-sales',
            principalId: 'member-sales-channel',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-knowledge-query-rbac',
          },
        ],
      },
      knowledgeIntegration: {
        baseUrl: 'https://knowledge.example.com',
        fetchFn,
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-knowledge-query-rbac': snapshot,
        },
      }),
      now: () => '2026-05-23T11:09:00.000Z',
    });
    const body = {
      actorId: 'spoofed-user',
      channelId: 'channel-sales',
      query: '销售频道有哪些可复用的预算审批经验？',
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-query-rbac/knowledge-integration/query', body, {
        headers: {
          'x-cognitive-os-actor': 'member-other-channel',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-query-rbac/knowledge-integration/query', body, {
        headers: {
          'x-cognitive-os-actor': 'member-sales-channel',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ auditEvent: { actor: string; metadata: { channelId: string } } }>(allowed);

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits knowledge.query on knowledge_interaction:knowledge-query:channel-sales.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.auditEvent.actor).toBe('member-sales-channel');
    expect(allowedPayload.auditEvent.metadata.channelId).toBe('channel-sales');
    expect(fetchCalls).toHaveLength(1);
  });

  it('resolves ontocore refs directly from OntoCore and forwards the end-user identity', async () => {
    const received: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      received.push({
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
        headers: new Headers(init?.headers),
        url: String(input),
      });

      return new Response(
        JSON.stringify({
          items: [
            {
              rid: 'ri.ontology.main.object.account-42',
              objectTypeRid: 'ri.ontology.main.object-type.account',
              ontologyRid: 'ri.ontology.main.ontology.core',
              primaryKey: 'account-42',
              displayName: 'Acme 大客户',
              summary: '战略客户，年度合同 200 万。',
              keyProps: [{ label: '区域', value: '华东' }],
              url: 'https://ontocore.example.com/objects/account-42',
              asOf: '2026-07-05T00:00:00.000Z',
              markings: ['pii'],
            },
          ],
          notFound: [],
        }),
        { headers: { 'content-type': 'application/json' }, status: 200 },
      );
    };
    const service = createCognitiveOsBackendService({
      ontocore: {
        baseUrl: 'https://ontocore.example.com',
        serviceToken: 'svc-token',
        fetchFn,
      },
    });

    const response = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-ontocore/ontocore/resolve',
        { rids: ['ri.ontology.main.object.account-42'] },
        { headers: { 'x-cognitive-os-actor': 'user-sales-member' } },
      ),
    );
    const payload = await readJson<{
      items: Array<{ rid: string; displayName: string }>;
      notFound: string[];
      configured: boolean;
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.configured).toBe(true);
    expect(payload.items[0]).toMatchObject({
      rid: 'ri.ontology.main.object.account-42',
      displayName: 'Acme 大客户',
    });
    expect(received).toEqual([
      expect.objectContaining({
        body: { rids: ['ri.ontology.main.object.account-42'] },
        url: 'https://ontocore.example.com/api/v2/context/resolve',
      }),
    ]);
    expect(received[0]?.headers.get('x-user-id')).toBe('user-sales-member');
    expect(received[0]?.headers.get('authorization')).toBe('Bearer svc-token');
  });

  it('extracts ontocore rids from source refs when explicit rids are absent', async () => {
    const received: Array<{ body: unknown }> = [];
    const fetchFn: typeof fetch = async (_input, init) => {
      received.push({ body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined });
      return new Response(JSON.stringify({ items: [], notFound: ['acme'] }), {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    };
    const service = createCognitiveOsBackendService({
      ontocore: { baseUrl: 'https://ontocore.example.com', fetchFn },
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-ontocore/ontocore/resolve', {
        sourceRefs: ['ontology:acme', 'knowledge:item:crm', 'ontocore:beta'],
      }),
    );
    const payload = await readJson<{ configured: boolean }>(response);

    expect(response.status).toBe(200);
    expect(payload.configured).toBe(true);
    expect(received).toEqual([{ body: { rids: ['acme', 'beta'] } }]);
  });

  it('degrades ontocore resolve to configured:false with 200 when OntoCore is not deployed', async () => {
    const service = createCognitiveOsBackendService();

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-ontocore/ontocore/resolve', {
        rids: ['ri.ontology.main.object.account-42'],
      }),
    );
    const payload = await readJson<{ items: unknown[]; notFound: string[]; configured: boolean }>(response);

    expect(response.status).toBe(200);
    expect(payload.configured).toBe(false);
    expect(payload.items).toEqual([]);
    expect(payload.notFound).toEqual(['ri.ontology.main.object.account-42']);
  });

  it('enforces enterprise RBAC before resolving ontocore refs', async () => {
    const fetchCalls: unknown[] = [];
    const fetchFn: typeof fetch = async () => {
      fetchCalls.push(1);
      return new Response(JSON.stringify({ items: [], notFound: [] }), {
        headers: { 'content-type': 'application/json' },
        status: 200,
      });
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-ontocore-auditor',
            principalId: 'member-auditor',
            principalType: 'user',
            role: 'auditor',
            scope: { id: 'ws-ontocore-rbac', type: 'workspace' },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-ontocore-rbac',
          },
        ],
      },
      ontocore: { baseUrl: 'https://ontocore.example.com', fetchFn },
    });

    const denied = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-ontocore-rbac/ontocore/resolve',
        { rids: ['ri.account-42'] },
        {
          headers: {
            'x-cognitive-os-actor': 'member-auditor',
            'x-cognitive-os-actor-type': 'user',
            'x-cognitive-os-tenant-id': 'tenant-acme',
          },
        },
      ),
    );

    expect(denied.status).toBe(403);
    expect(fetchCalls).toHaveLength(0);
  });

  it('applies extended knowledge platform callback kinds through the backend command endpoint', async () => {
    const service = createCognitiveOsBackendService();

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-callback/commands/knowledge-platform-callback', {
        actor: 'Knowledge OS',
        callback: {
          id: 'callback-intake-accepted',
          kind: 'intakeAccepted',
          channelId: 'channel-sales',
          knowledgeBaseRef: 'knowledge:roi-pattern',
          summary: '知识平台已接收复盘知识包。',
          ontologyRefs: ['ontology:roi-proof'],
          sourceRefs: ['review:idea-roi'],
          occurredAt: '2026-05-25T11:05:00.000Z',
        },
      }),
    );
    const payload = await readJson<{
      snapshot: {
        knowledgeInteractionRecords: Array<{ status: string }>;
        signals: Array<{ signalType: string; recommendedAction: string }>;
      };
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.snapshot.knowledgeInteractionRecords[0]).toMatchObject({
      status: 'received',
    });
    expect(payload.snapshot.signals[0]).toMatchObject({
      signalType: 'reuse_pattern',
      recommendedAction: 'observe',
    });
  });

  it('accepts ontologyChangeTaskCreated callback envelopes and fans out to Slack and Jira', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T10:10:00.000Z');
    const slackRequests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const jiraRequests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-ontology-change': snapshot,
      },
      now: () => '2026-06-18T10:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-06-18T10:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-ontology-change', snapshot);
    const service = createCognitiveOsBackendService({
      jiraConnector: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://jira.example.com',
        email: 'robot@example.com',
        fetchFn: async (input, init) => {
          jiraRequests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ id: '10000', key: 'ONTO-1' }), {
            headers: { 'content-type': 'application/json' },
            status: 201,
          });
        },
        projectKey: 'ONTO',
      },
      now: () => '2026-06-18T10:10:00.000Z',
      resourceRepository,
      slackFanout: {
        botToken: 'slack-token',
        channelId: 'C123',
        fetchFn: async (input, init) => {
          slackRequests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ ok: true, ts: '1718705400.000100' }), {
            headers: { 'content-type': 'application/json' },
            status: 200,
          });
        },
      },
      store,
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-ontology-change/commands/knowledge-platform-callback', {
        actor: 'Knowledge OS',
        data: {
          certaintyBasis: 'code_merged: PR#123',
          channelId: 'channel-sales',
          description: '上线后的需求和代码变更确认 ROI 证据链需要补充到预算审批概念。',
          ontologyRefs: ['ontology:budget-approval', 'ontology:roi-proof'],
          priority: 'high',
          proposedChanges: [
            {
              conceptTitle: 'ROI 证据链',
              operation: 'update_concept',
              rationale: '把已上线的强确定性知识沉淀回本体。',
            },
          ],
          reviewUrl: 'https://ontocore.example.com/tasks/ontology-task-pr-123',
          sourceRefs: ['github:pull_request:123', 'jira:issue:ROI-42'],
          taskId: 'ontology-task-pr-123',
          title: '预算审批概念需要补充 ROI 证据链语义',
        },
        event: 'ontologyChangeTaskCreated',
      }),
    );
    const payload = await readJson<{
      fanout?: {
        jira?: { ok?: boolean };
        slack?: { ok?: boolean };
      };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const messages = await resourceRepository.list('ws-ontology-change', 'channel_messages');
    const auditEvents = await resourceRepository.list('ws-ontology-change', 'audit_events');

    expect(response.status).toBe(200);
    expect(payload.fanout?.slack).toMatchObject({ ok: true });
    expect(payload.fanout?.jira).toMatchObject({ ok: true });
    expect(payload.snapshot.channelMessages[0]).toMatchObject({
      channelId: 'channel-sales',
      content: expect.stringContaining('Ontology Change Proposed'),
      kind: 'ai_insight',
    });
    expect(messages.find((message) => message.id === 'message-knowledge-callback-callback-ontology-task-pr-123')).toMatchObject({
      channelId: 'channel-sales',
      workflowActions: [
        {
          description: '打开 OntoCore 审阅本体变更任务。',
          href: 'https://ontocore.example.com/tasks/ontology-task-pr-123',
          kind: 'external_link',
          label: 'Review in OntoCore',
          value: 'ontology-task-pr-123',
          variant: 'primary',
        },
      ],
    });
    expect(slackRequests).toEqual([
      expect.objectContaining({
        body: {
          channel: 'C123',
          text: expect.stringContaining('Review in OntoCore'),
        },
        url: 'https://slack.com/api/chat.postMessage',
      }),
    ]);
    expect(jiraRequests).toEqual([
      expect.objectContaining({
        body: {
          fields: expect.objectContaining({
            project: { key: 'ONTO' },
            summary: '[OntoCore] 预算审批概念需要补充 ROI 证据链语义',
          }),
        },
        url: 'https://jira.example.com/rest/api/3/issue',
      }),
    ]);
    expect(auditEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: 'knowledge.callback_fanout_succeeded',
          metadata: expect.objectContaining({
            fanoutTarget: 'slack',
            fanoutStatus: 'succeeded',
          }),
          sourceRefs: expect.arrayContaining(['knowledge-callback:callback-ontology-task-pr-123']),
          targetId: 'ontology-task-pr-123',
        }),
        expect.objectContaining({
          action: 'knowledge.callback_fanout_succeeded',
          metadata: expect.objectContaining({
            fanoutTarget: 'jira',
            fanoutStatus: 'succeeded',
          }),
          sourceRefs: expect.arrayContaining(['knowledge-callback:callback-ontology-task-pr-123']),
          targetId: 'ontology-task-pr-123',
        }),
      ]),
    );
  });

  it('requires a valid knowledge platform callback signature when a shared secret is configured', async () => {
    const body = JSON.stringify({
      actor: 'knowledge-webhook',
      callback: {
        id: 'callback-gap-roi',
        kind: 'knowledgeGapConfirmed',
        channelId: 'channel-sales',
        summary: '知识库确认 ROI 证明材料仍缺少行业样本。',
        ontologyRefs: ['ontology:roi-proof'],
        sourceRefs: ['idea:idea-roi'],
        occurredAt: '2026-05-24T08:00:00.000Z',
      },
    });
    const timestamp = '2026-05-24T08:01:00.000Z';
    const service = createCognitiveOsBackendService({
      knowledgeCallbackSharedSecret: 'shared-secret',
      now: () => timestamp,
    });

    const rejected = await service.handle(
      new Request('http://localhost/api/workspaces/ws-knowledge-signed/commands/knowledge-platform-callback', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [knowledgeCallbackSignatureHeader]: 'v1=invalid',
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        body,
      }),
    );
    const accepted = await service.handle(
      new Request('http://localhost/api/workspaces/ws-knowledge-signed/commands/knowledge-platform-callback', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
            body,
            secret: 'shared-secret',
            timestamp,
          }),
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        body,
      }),
    );
    const rejectedPayload = await readJson<{ errorCode: string }>(rejected);

    expect(rejected.status).toBe(401);
    expect(rejectedPayload.errorCode).toBe('SIGNATURE_INVALID');
    expect(accepted.status).toBe(200);
  });

  it('returns an idempotent replay for duplicate knowledge platform callbacks', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T10:00:00.000Z');
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-23T10:12:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-knowledge-callback-replay', snapshot);
    const service = createCognitiveOsBackendService({
      resourceRepository,
      now: () => '2026-05-23T10:12:00.000Z',
    });
    const callback = {
      id: 'callback-conflict-budget-approval',
      kind: 'ontologyConflictDetected',
      channelId: 'channel-sales',
      opportunityId: 'opp-budget-roi',
      knowledgeBaseRef: 'knowledge-budget-approval',
      summary: '知识库发现预算委员会定义与当前 ROI 证明材料冲突。',
      ontologyRefs: ['ontology:budget-approval'],
      sourceRefs: ['opportunity:opp-budget-roi'],
      occurredAt: '2026-05-23T10:12:00.000Z',
    };
    const requestBody = {
      actor: 'knowledge-webhook',
      callback,
    };

    const first = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-callback-replay/commands/knowledge-platform-callback', requestBody),
    );
    const second = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-callback-replay/commands/knowledge-platform-callback', requestBody),
    );
    const firstPayload = await readJson<{ idempotentReplay?: boolean; outboxItems: unknown[] }>(first);
    const secondPayload = await readJson<{ idempotentReplay?: boolean; outboxItems: unknown[] }>(second);
    const interactions = await resourceRepository.list(
      'ws-knowledge-callback-replay',
      'knowledge_interaction_records',
    );
    const receipts = await resourceRepository.list(
      'ws-knowledge-callback-replay',
      'backend_resource_mutation_receipts',
    );

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(firstPayload.idempotentReplay).toBeUndefined();
    expect(secondPayload.idempotentReplay).toBe(true);
    expect(secondPayload.outboxItems).toHaveLength(1);
    expect(interactions.filter((record) => record.id === 'knowledge-interaction-callback-conflict-budget-approval')).toHaveLength(1);
    expect(receipts[0]).toMatchObject({
      idempotencyKey:
        'resource-batch:knowledge-platform-callback:ws-knowledge-callback-replay:callback-conflict-budget-approval',
      replayCount: 1,
    });
  });

  it('persists channel knowledge packet reviews through resource mutation batches when configured', async () => {
    const { channel, packet, snapshot } = buildChannelCommandFixtures();
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-knowledge-packet-resource': snapshot,
      },
      now: () => '2026-05-21T13:00:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T13:00:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-knowledge-packet-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T13:00:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-knowledge-packet-resource/commands/channel-knowledge-packet-review', {
        channelId: channel.id,
        decision: 'approve',
        actor: '销售负责人',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; id: string; targetId: string };
      outboxItems: Array<{ id: string; kind: string; sourceId: string }>;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceOutboxItems = await resourceRepository.list('ws-knowledge-packet-resource', 'workflow_outbox_items');
    const resourceKnowledgePackets = await resourceRepository.list(
      'ws-knowledge-packet-resource',
      'channel_knowledge_packets',
    );
    const resourceAuditEvents = await resourceRepository.list('ws-knowledge-packet-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-knowledge-packet-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-knowledge-packet-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.channelKnowledgePacketStatuses[packet.id]).toBe('approved_for_sync');
    expect(payload.outboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceId: packet.id,
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'channel_knowledge.approved',
      targetId: packet.id,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-knowledge-packet-review-${packet.id}-approve`,
      status: 'succeeded',
    });
    expect(resourceOutboxItems.find((item) => item.id === payload.outboxItems[0].id)).toMatchObject({
      kind: 'knowledge_sync',
      sourceId: packet.id,
    });
    expect(resourceKnowledgePackets.find((item) => item.id === packet.id)).toMatchObject({
      reviewStatus: 'approved_for_sync',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('channel_knowledge.approved');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-channel-knowledge-packet-review-${packet.id}-approve`,
      status: 'succeeded',
    });
    expect(legacySnapshot.workflowOutboxItems.find((item) => item.id === payload.outboxItems[0].id)).toBeUndefined();
    expect(legacySnapshot.auditEvents.some((event) => event.id === payload.auditEvent.id)).toBe(false);
  });

  it('persists channel idea candidate reviews through resource mutation batches when configured', async () => {
    const { candidate, channel, snapshot } = buildChannelCommandFixtures();
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-idea-candidate-resource': snapshot,
      },
      now: () => '2026-05-21T13:00:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T13:00:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-idea-candidate-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T13:00:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-idea-candidate-resource/commands/channel-idea-candidate-review', {
        channelId: channel.id,
        decision: 'accept',
        actor: '销售负责人',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceIdeas = await resourceRepository.list('ws-idea-candidate-resource', 'ideas');
    const resourceKnowledgeCandidates = await resourceRepository.list(
      'ws-idea-candidate-resource',
      'knowledge_candidates',
    );
    const resourceAuditEvents = await resourceRepository.list('ws-idea-candidate-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-idea-candidate-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-idea-candidate-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.channelIdeaCandidateStatuses[candidate.id]).toBe('accepted_for_research');
    expect(payload.snapshot.ideas.find((item) => item.id === candidate.idea.id)).toMatchObject({
      status: 'Researching',
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'idea_candidate.accepted',
      targetId: candidate.id,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-channel-idea-candidate-review-${candidate.id}-accept`,
      status: 'succeeded',
    });
    expect(resourceIdeas.find((item) => item.id === candidate.idea.id)).toMatchObject({
      status: 'Researching',
    });
    expect(resourceKnowledgeCandidates.find((item) => item.id === `kc-${candidate.idea.id}`)).toMatchObject({
      reviewStatus: 'pending_human_review',
      type: 'IdeaRecord',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('idea_candidate.accepted');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-channel-idea-candidate-review-${candidate.id}-accept`,
      status: 'succeeded',
    });
    expect(legacySnapshot.ideas.find((item) => item.id === candidate.idea.id)).toBeUndefined();
    expect(legacySnapshot.knowledgeCandidates.find((item) => item.id === `kc-${candidate.idea.id}`)).toBeUndefined();
  });

  it('runs agent runtime tasks through the backend and persists generated messages', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agent': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T15:00:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T15:00:00.000Z' });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agent/agent-runtime/run', {
        actor: 'AI 讨论主持',
        channelId: 'channel-sales',
        kind: 'daily_summary',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);

    expect(response.status).toBe(200);
    expect(payload.auditEvent.action).toBe('agent_runtime.daily_summary');
    expect(payload.snapshot.channelMessages[0]).toMatchObject({
      authorKind: 'ai',
      kind: 'summary_card',
    });
    expect(payload.snapshot.agentRuntimeRuns[0]).toMatchObject({
      actor: 'AI 讨论主持',
      channelId: 'channel-sales',
      status: 'succeeded',
      taskKind: 'daily_summary',
    });

    const operations = await service.handle(jsonRequest('/api/workspaces/ws-agent/worker-operations'));
    const operationsPayload = await readJson<{ agentRuntimeRuns: Array<{ id: string; status: string }> }>(operations);

    expect(operationsPayload.agentRuntimeRuns[0]).toMatchObject({
      id: payload.snapshot.agentRuntimeRuns[0].id,
      status: 'succeeded',
    });
  });

  it('proxies document role agent prompts to OpenAI Responses API', async () => {
    const openAiRequests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: {
        apiKey: 'test-openai-key',
        baseUrl: 'https://api.openai.test/v1',
        fetchFn: async (input, init) => {
          openAiRequests.push({
            body: JSON.parse(String(init?.body ?? '{}')),
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(
            JSON.stringify({
              output_text: '<p><strong>ChatGPT 产出：</strong>补齐预算委员会复述材料。</p>',
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        },
        model: 'gpt-test-document-agent',
      },
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-chatgpt-agent/agent-chatgpt/document-draft', {
        contextBlocks: [
          {
            body: '明确待验证假设、目标用户、关键证据和退出标准。',
            title: '验证假设',
          },
        ],
        documentTitle: 'Idea 验证文档',
        roleFocus: '补充用户、场景、成功指标和决策口径',
        roleLabel: '产品经理 Agent',
        userPrompt: '补充预算委员会复述材料',
      }),
    );
    const payload = await readJson<{ content: string; model: string; provider: string }>(response);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      content: '<p><strong>ChatGPT 产出：</strong>补齐预算委员会复述材料。</p>',
      model: 'gpt-test-document-agent',
      provider: 'openai',
    });
    expect(openAiRequests).toHaveLength(1);
    expect(openAiRequests[0].url).toBe('https://api.openai.test/v1/responses');
    expect(openAiRequests[0].headers.get('authorization')).toBe('Bearer test-openai-key');
    expect(openAiRequests[0].body).toMatchObject({
      model: 'gpt-test-document-agent',
    });
    expect(JSON.stringify(openAiRequests[0].body)).toContain('产品经理 Agent');
    expect(JSON.stringify(openAiRequests[0].body)).toContain('补充预算委员会复述材料');
    expect(JSON.stringify(openAiRequests[0].body)).toContain('验证假设');
  });

  it('keeps the document agent prompt byte-identical without business context and appends it when present', async () => {
    const openAiRequests: Array<{ body: { input?: string }; url: string }> = [];
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: {
        apiKey: 'test-openai-key',
        baseUrl: 'https://api.openai.test/v1',
        fetchFn: async (input, init) => {
          openAiRequests.push({
            body: JSON.parse(String(init?.body ?? '{}')) as { input?: string },
            url: String(input),
          });

          return new Response(JSON.stringify({ output_text: '<p>草案</p>' }), {
            headers: { 'content-type': 'application/json' },
          });
        },
        model: 'gpt-test-document-agent',
      },
    });

    const baseRequestBody = {
      contextBlocks: [{ body: '明确待验证假设、目标用户和退出标准。', title: '验证假设' }],
      documentTitle: 'Idea 验证文档',
      roleFocus: '补充用户、场景、成功指标和决策口径',
      roleLabel: '产品经理 Agent',
      userPrompt: '补充预算委员会复述材料',
    };

    await service.handle(jsonRequest('/api/workspaces/ws-bc/agent-chatgpt/document-draft', baseRequestBody));
    await service.handle(
      jsonRequest('/api/workspaces/ws-bc/agent-chatgpt/document-draft', {
        ...baseRequestBody,
        businessContext: {
          priorityRankings: [{ title: '门店销售', rank: 1, score: 372.4, status: 'draft' }],
          evidenceSignals: [{ label: '门店销售', evidenceCount: 5 }],
          ontoCoreEntities: [
            {
              displayName: '门店销售工作台',
              summary: '统一客户意向与库存匹配。',
              keyProps: [{ label: '负责人', value: '门店运营' }],
            },
          ],
          retrospectiveLearnings: [{ title: '复盘：门店试点', summary: '首次响应时长是关键杠杆。' }],
        },
      }),
    );

    expect(openAiRequests).toHaveLength(2);
    const promptWithout = openAiRequests[0].body.input ?? '';
    const promptWith = openAiRequests[1].body.input ?? '';

    // 默认（无业务上下文）提示词不含业务上下文段。
    expect(promptWithout).not.toContain('业务上下文');
    // 携带业务上下文时严格在原提示词后追加，原文逐字节保持不变。
    expect(promptWith.startsWith(promptWithout)).toBe(true);
    expect(promptWith.length).toBeGreaterThan(promptWithout.length);
    expect(promptWith).toContain('\n\n业务上下文（请据此让草案贴合真实业务状态）：');
    expect(promptWith).toContain('1. 门店销售（评分 372.4，状态 draft）');
    expect(promptWith).toContain('门店销售：5 条证据');
    expect(promptWith).toContain('门店销售工作台：统一客户意向与库存匹配。（负责人=门店运营）');
    expect(promptWith).toContain('复盘：门店试点：首次响应时长是关键杠杆。');
    expect(promptWith).toContain('请在生成草案时主动结合上述优先级、证据强度、OntoCore 实体与复盘学习');
  });

  it('proxies document role agent prompts to OpenAI-compatible Chat Completions endpoints', async () => {
    const chatCompletionRequests: Array<{ body: { messages?: Array<{ content?: string; role?: string }>; model?: string }; headers: Headers; url: string }> = [];
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: {
        apiKey: 'fallback-openai-key',
        chatCompletionsUrl: 'https://llm-agent-api.test/chat/completions?api_key=test-agent-key',
        fetchFn: async (input, init) => {
          chatCompletionRequests.push({
            body: JSON.parse(String(init?.body ?? '{}')) as {
              messages?: Array<{ content?: string; role?: string }>;
              model?: string;
            },
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(
            JSON.stringify({
              choices: [
                {
                  message: {
                    content: '<p><strong>千问 Agent 产出：</strong>补齐预算委员会复述材料。</p>',
                  },
                },
              ],
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        },
        model: 'qwen3.6-plus',
      },
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-qwen-agent/agent-chatgpt/document-draft', {
        contextBlocks: [
          {
            body: '明确待验证假设、目标用户、关键证据和退出标准。',
            title: '验证假设',
          },
        ],
        documentTitle: 'Idea 验证文档',
        roleFocus: '补充用户、场景、成功指标和决策口径',
        roleLabel: '产品经理 Agent',
        userPrompt: '补充预算委员会复述材料',
      }),
    );
    const payload = await readJson<{ content: string; model: string; provider: string }>(response);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      content: '<p><strong>千问 Agent 产出：</strong>补齐预算委员会复述材料。</p>',
      model: 'qwen3.6-plus',
      provider: 'openai-compatible-chat',
    });
    expect(chatCompletionRequests).toHaveLength(1);
    expect(chatCompletionRequests[0].url).toBe(
      'https://llm-agent-api.test/chat/completions?api_key=test-agent-key',
    );
    expect(chatCompletionRequests[0].headers.get('authorization')).toBeNull();
    expect(chatCompletionRequests[0].body.model).toBe('qwen3.6-plus');
    expect(chatCompletionRequests[0].body.messages?.[0]).toMatchObject({
      role: 'user',
    });
    expect(chatCompletionRequests[0].body.messages?.[0]?.content).toContain('产品经理 Agent');
    expect(chatCompletionRequests[0].body.messages?.[0]?.content).toContain('补充预算委员会复述材料');
    expect(chatCompletionRequests[0].body.messages?.[0]?.content).toContain('验证假设');
  });

  it('tries backup OpenAI models when the primary document role agent model returns a server error', async () => {
    const openAiRequests: Array<{ body: { model?: string }; url: string }> = [];
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: {
        apiKey: 'test-openai-key',
        baseUrl: 'https://api.openai.test/v1',
        fetchFn: async (input, init) => {
          const body = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
          openAiRequests.push({
            body,
            url: String(input),
          });

          if (body.model === 'gpt-primary-test') {
            return new Response(
              JSON.stringify({
                error: {
                  message: 'primary model had a transient server error',
                },
              }),
              { headers: { 'content-type': 'application/json' }, status: 500 },
            );
          }

          return new Response(
            JSON.stringify({
              output_text: '<p><strong>备用模型产出：</strong>已补齐成功指标。</p>',
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        },
        model: 'gpt-primary-test,gpt-backup-test',
      },
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-chatgpt-agent/agent-chatgpt/document-draft', {
        contextBlocks: [],
        documentTitle: 'Idea 验证文档',
        roleFocus: '补充用户、场景、成功指标和决策口径',
        roleLabel: '产品经理 Agent',
        userPrompt: '补充预算委员会复述材料',
      }),
    );
    const payload = await readJson<{ attemptedModels: string[]; content: string; model: string }>(response);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      attemptedModels: ['gpt-primary-test', 'gpt-backup-test'],
      content: '<p><strong>备用模型产出：</strong>已补齐成功指标。</p>',
      model: 'gpt-backup-test',
    });
    expect(openAiRequests.map((request) => request.body.model)).toEqual(['gpt-primary-test', 'gpt-backup-test']);
  });

  it('includes document role agent conversation history in the OpenAI prompt', async () => {
    const openAiRequests: Array<{ body: { input?: string } }> = [];
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: {
        apiKey: 'test-openai-key',
        baseUrl: 'https://api.openai.test/v1',
        fetchFn: async (_input, init) => {
          openAiRequests.push({
            body: JSON.parse(String(init?.body ?? '{}')) as { input?: string },
          });

          return new Response(
            JSON.stringify({
              output_text: '<p><strong>第二轮风险补充：</strong>需要明确样本量和决策人。</p>',
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        },
        model: 'gpt-test-document-agent',
      },
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-chatgpt-agent/agent-chatgpt/document-draft', {
        collaborators: [
          {
            focus: '补充用户、场景、成功指标和决策口径',
            label: '产品经理 Agent',
            type: 'agent',
          },
          {
            focus: '补充指标口径、数据来源、实验设计、样本量和验证方法',
            label: '数据分析师 Agent',
            type: 'agent',
          },
          { label: '你', type: 'user' },
        ],
        conversationMessages: [
          { content: '补充预算委员会复述材料', role: 'user' },
          { content: '第一轮成功指标：预算委员会可复述 ROI 证据。', role: 'assistant' },
          { content: '再补充风险前提', role: 'user' },
        ],
        contextBlocks: [],
        documentTitle: 'Idea 验证文档',
        roleFocus: '补充用户、场景、成功指标和决策口径',
        roleLabel: '产品经理 Agent',
        userPrompt: '再补充风险前提',
      }),
    );

    expect(response.status).toBe(200);
    expect(openAiRequests[0].body.input).toContain('当前讨论参与者');
    expect(openAiRequests[0].body.input).toContain('产品经理 Agent（Agent）：补充用户、场景、成功指标和决策口径');
    expect(openAiRequests[0].body.input).toContain('数据分析师 Agent（Agent）：补充指标口径、数据来源、实验设计、样本量和验证方法');
    expect(openAiRequests[0].body.input).toContain('对话历史');
    expect(openAiRequests[0].body.input).toContain('用户：补充预算委员会复述材料');
    expect(openAiRequests[0].body.input).toContain('Agent：第一轮成功指标：预算委员会可复述 ROI 证据。');
    expect(openAiRequests[0].body.input).toContain('用户：再补充风险前提');
  });

  it('rejects document role agent prompts when OPENAI_API_KEY is not configured', async () => {
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-chatgpt-agent/agent-chatgpt/document-draft', {
        contextBlocks: [],
        documentTitle: 'Idea 验证文档',
        roleFocus: '补充用户、场景、成功指标和决策口径',
        roleLabel: '产品经理 Agent',
        userPrompt: '补充预算委员会复述材料',
      }),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(503);
    expect(payload.error).toBe('OPENAI_API_KEY is required for ChatGPT document agent generation.');
  });

  it('proxies strategy scenario advice prompts to OpenAI Responses API', async () => {
    const openAiRequests: Array<{ body: { input?: string; model?: string }; headers: Headers; url: string }> = [];
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: {
        apiKey: 'test-openai-key',
        baseUrl: 'https://api.openai.test/v1',
        fetchFn: async (input, init) => {
          openAiRequests.push({
            body: JSON.parse(String(init?.body ?? '{}')) as { input?: string; model?: string },
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ output_text: '建议一：优先补齐门店销售战役的机会覆盖。' }), {
            headers: { 'content-type': 'application/json' },
          });
        },
        model: 'gpt-test-scenario-advice',
      },
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-advice/agent-chatgpt/scenario-advice', {
        scenario: 'strategy',
        contextSummary: '把季度战略拆成 3 支必赢战役，机会覆盖率 60%。',
        items: [
          { title: '门店销售战役', detail: '关联 3 条机会、2 个想法', metrics: ['机会覆盖率', '关键结果达成率'] },
          { title: '履约效率战役', detail: '关联 2 条机会', metrics: ['履约时长'] },
        ],
      }),
    );
    const payload = await readJson<{ advice: string; model: string; provider: string }>(response);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      advice: '建议一：优先补齐门店销售战役的机会覆盖。',
      model: 'gpt-test-scenario-advice',
      provider: 'openai',
    });
    expect(openAiRequests).toHaveLength(1);
    expect(openAiRequests[0].url).toBe('https://api.openai.test/v1/responses');
    expect(openAiRequests[0].headers.get('authorization')).toBe('Bearer test-openai-key');
    expect(openAiRequests[0].body.model).toBe('gpt-test-scenario-advice');
    const prompt = openAiRequests[0].body.input ?? '';
    expect(prompt).toContain('场景：战略拆解');
    expect(prompt).toContain('场景说明：把季度战略拆成 3 支必赢战役，机会覆盖率 60%。');
    expect(prompt).toContain('既有确定性结论（模型已算出，作为主内容）：');
    expect(prompt).toContain('1. 门店销售战役：关联 3 条机会、2 个想法（指标：机会覆盖率、关键结果达成率）');
    expect(prompt).toContain('2. 履约效率战役：关联 2 条机会（指标：履约时长）');
  });

  it('proxies scenario advice through OpenAI-compatible Chat Completions endpoints', async () => {
    const chatRequests: Array<{ body: { messages?: Array<{ content?: string; role?: string }>; model?: string }; headers: Headers; url: string }> = [];
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: {
        apiKey: 'fallback-openai-key',
        chatCompletionsUrl: 'https://llm-agent-api.test/chat/completions?api_key=test-agent-key',
        fetchFn: async (input, init) => {
          chatRequests.push({
            body: JSON.parse(String(init?.body ?? '{}')) as {
              messages?: Array<{ content?: string; role?: string }>;
              model?: string;
            },
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ choices: [{ message: { content: '建议：控风险后再立项。' } }] }), {
            headers: { 'content-type': 'application/json' },
          });
        },
        model: 'qwen3.6-plus',
      },
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-advice/agent-chatgpt/scenario-advice', {
        scenario: 'feasibility',
        contextSummary: '2 个候选，1 个建议立项。',
        items: [{ title: '门店销售工作台', detail: '综合评分 72，建议立项', metrics: ['市场 70', '风险 65'] }],
      }),
    );
    const payload = await readJson<{ advice: string; model: string; provider: string }>(response);

    expect(response.status).toBe(200);
    expect(payload).toMatchObject({
      advice: '建议：控风险后再立项。',
      model: 'qwen3.6-plus',
      provider: 'openai-compatible-chat',
    });
    expect(chatRequests).toHaveLength(1);
    expect(chatRequests[0].url).toBe('https://llm-agent-api.test/chat/completions?api_key=test-agent-key');
    expect(chatRequests[0].headers.get('authorization')).toBeNull();
    expect(chatRequests[0].body.model).toBe('qwen3.6-plus');
    expect(chatRequests[0].body.messages?.[0]).toMatchObject({ role: 'user' });
    expect(chatRequests[0].body.messages?.[0]?.content).toContain('场景：可行性评估');
    expect(chatRequests[0].body.messages?.[0]?.content).toContain('1. 门店销售工作台：综合评分 72，建议立项（指标：市场 70、风险 65）');
  });

  it('bounds scenario advice items and appends business context when present', async () => {
    const openAiRequests: Array<{ body: { input?: string } }> = [];
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: {
        apiKey: 'test-openai-key',
        baseUrl: 'https://api.openai.test/v1',
        fetchFn: async (_input, init) => {
          openAiRequests.push({ body: JSON.parse(String(init?.body ?? '{}')) as { input?: string } });

          return new Response(JSON.stringify({ output_text: '建议' }), {
            headers: { 'content-type': 'application/json' },
          });
        },
        model: 'gpt-test-scenario-advice',
      },
    });

    const items = Array.from({ length: 12 }, (_, index) => ({
      title: `迭代提案 ${index + 1}`,
      detail: 'x'.repeat(1000),
      metrics: ['优先级'],
    }));

    await service.handle(
      jsonRequest('/api/workspaces/ws-advice/agent-chatgpt/scenario-advice', {
        scenario: 'iteration',
        contextSummary: '3 条可执行迭代提案。',
        items,
        businessContext: {
          priorityRankings: [{ title: '门店销售', rank: 1, score: 372.4, status: 'draft' }],
        },
      }),
    );

    const prompt = openAiRequests[0].body.input ?? '';
    expect(prompt).toContain('场景：迭代');
    // items 上界 8 条：第 8 条在、第 9 条不在。
    expect(prompt).toContain('8. 迭代提案 8');
    expect(prompt).not.toContain('9. 迭代提案 9');
    // detail 截断到 400：出现 400 个连续 x，但不出现 401 个。
    expect(prompt).toContain('x'.repeat(400));
    expect(prompt).not.toContain('x'.repeat(401));
    // 复用文档 Agent 的业务上下文渲染器（G3 回喂）。
    expect(prompt).toContain('业务上下文（请据此让草案贴合真实业务状态）：');
    expect(prompt).toContain('1. 门店销售（评分 372.4，状态 draft）');
  });

  it('returns a graceful 503 for scenario advice when OpenAI is not configured', async () => {
    const service = createCognitiveOsBackendService({ now: () => '2026-05-21T15:00:00.000Z' });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-advice/agent-chatgpt/scenario-advice', {
        scenario: 'feasibility',
        contextSummary: '2 个候选，1 个建议立项。',
        items: [{ title: '门店销售工作台', detail: '综合评分 72，建议立项', metrics: ['市场 70', '风险 65'] }],
      }),
    );
    const payload = await readJson<{ error: string }>(response);

    expect(response.status).toBe(503);
    expect(payload.error).toBe('OPENAI_API_KEY is required for scenario advice generation.');
  });

  it('rejects scenario advice requests with an unknown scenario', async () => {
    const service = createCognitiveOsBackendService({
      now: () => '2026-05-21T15:00:00.000Z',
      openAiDocumentAgent: { apiKey: 'test-openai-key' },
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-advice/agent-chatgpt/scenario-advice', {
        scenario: 'unknown',
        items: [],
      }),
    );

    expect(response.status).toBe(400);
  });

  it('persists agent runtime tasks through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agent-resource': snapshot,
      },
      now: () => '2026-05-21T15:00:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T15:00:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-agent-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T15:00:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-resource/agent-runtime/run', {
        actor: 'AI 讨论主持',
        channelId: 'channel-sales',
        kind: 'daily_summary',
      }),
    );
    const payload = await readJson<{
      agentRun: { id: string; status: string; taskKind: string };
      auditEvent: { action: string };
      createdMessages: Array<{ id: string; authorKind: string; kind: string }>;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceAgentRuns = await resourceRepository.list('ws-agent-resource', 'agent_runtime_runs');
    const resourceAgentTraces = await resourceRepository.list('ws-agent-resource', 'agent_traces');
    const resourceMessages = await resourceRepository.list('ws-agent-resource', 'channel_messages');
    const resourceAuditEvents = await resourceRepository.list('ws-agent-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-agent-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-agent-resource');

    expect(response.status).toBe(200);
    expect(payload.agentRun).toMatchObject({
      id: 'agent-run-daily_summary-channel-sales-2026-05-21T15-00-00-000Z',
      status: 'succeeded',
      taskKind: 'daily_summary',
    });
    expect(payload.createdMessages[0]).toMatchObject({
      authorKind: 'ai',
      kind: 'summary_card',
    });
    expect(payload.auditEvent.action).toBe('agent_runtime.daily_summary');
    expect(payload.receipt).toMatchObject({
      id: 'resource-batch-agent-runtime-agent-run-daily_summary-channel-sales-2026-05-21T15-00-00-000Z',
      status: 'succeeded',
    });
    expect(resourceAgentRuns.map((run) => run.id)).toContain(payload.agentRun.id);
    expect(resourceAgentTraces.map((trace) => trace.runId)).toContain(payload.agentRun.id);
    expect(resourceMessages.map((message) => message.id)).toContain(payload.createdMessages[0].id);
    expect(resourceAuditEvents.map((event) => event.action)).toContain('agent_runtime.daily_summary');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: 'resource-batch-agent-runtime-agent-run-daily_summary-channel-sales-2026-05-21T15-00-00-000Z',
      status: 'succeeded',
    });
    expect(legacySnapshot.agentRuntimeRuns).toHaveLength(0);
    expect(legacySnapshot.channelMessages.some((message) => message.id === payload.createdMessages[0].id)).toBe(false);
  });

  it('enforces enterprise RBAC before running agent runtime tasks', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-agent-runtime-member',
            principalId: 'user-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-runtime-rbac',
          },
          {
            id: 'rb-agent-runtime-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-agent-runtime-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-runtime-rbac',
          },
          {
            id: 'rb-agent-runtime-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-agent-runtime-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-runtime-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-agent-runtime-rbac': createInitialCognitiveOsSnapshot('2026-05-25T15:00:00.000Z'),
        },
      }),
      now: () => '2026-05-25T15:05:00.000Z',
    });
    const body = {
      actor: 'AI 讨论主持',
      channelId: 'channel-sales',
      kind: 'daily_summary',
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-runtime-rbac/agent-runtime/run', body, {
        headers: {
          'x-cognitive-os-actor': 'user-member',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-runtime-rbac/agent-runtime/run', body, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ agentRun: { actor: string; requestedBy: string; taskKind: string } }>(
      allowed,
    );
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-runtime-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      'No role binding permits operations.manage on operations:agent-runtime:daily_summary.',
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.agentRun.taskKind).toBe('daily_summary');
    expect(allowedPayload.agentRun.actor).toBe('AI 讨论主持');
    expect(allowedPayload.agentRun.requestedBy).toBe('workspace-admin');
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('serves identity access context and mints channel admin approval tokens', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-identity': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T15:05:00.000Z' });

    const contextResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-identity/identity/context?userId=member-sales-owner&channelId=channel-sales'),
    );
    const tokenResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-identity/approvals/admin-token', {
        channelId: 'channel-sales',
        operation: 'channel_idea_candidate_review',
        ttlMinutes: 10,
        userId: 'member-sales-owner',
      }),
    );
    const deniedResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-identity/approvals/admin-token', {
        channelId: 'channel-sales',
        operation: 'channel_idea_candidate_review',
        userId: 'member-product',
      }),
    );

    expect(await readJson<{ role: string; canApproveKnowledge: boolean }>(contextResponse)).toMatchObject({
      role: 'channel_admin',
      canApproveKnowledge: true,
    });
    expect(await readJson<{ token: string; expiresAt: string }>(tokenResponse)).toMatchObject({
      token: expect.stringContaining('approval:'),
      expiresAt: '2026-05-21T15:15:00.000Z',
    });
    expect(deniedResponse.status).toBe(403);
  });

  it('requires enterprise approval permission before minting admin approval tokens', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-admin-token-channel-admin',
            principalId: 'member-sales-owner',
            principalType: 'user',
            role: 'channel_admin',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-admin-token-rbac',
          },
          {
            id: 'rb-admin-token-channel-member',
            principalId: 'member-product',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-admin-token-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-admin-token-rbac': createInitialCognitiveOsSnapshot('2026-05-25T20:32:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:32:00.000Z',
    });
    const tokenBody = {
      channelId: 'channel-sales',
      operation: 'channel_idea_candidate_review',
      userId: 'member-sales-owner',
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-admin-token-rbac/approvals/admin-token', tokenBody, {
        headers: {
          'x-cognitive-os-actor': 'member-product',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-admin-token-rbac/approvals/admin-token', tokenBody, {
        headers: {
          'x-cognitive-os-actor': 'member-sales-owner',
        },
      }),
    );

    expect(denied.status).toBe(403);
    expect(allowed.status).toBe(200);
    expect(await readJson<{ token: string }>(allowed)).toMatchObject({
      token: expect.stringContaining('approval:'),
    });
  });

  it('uses request identity as the enterprise admin approval token actor', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-admin-token-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-admin-token-identity',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-admin-token-identity',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-admin-token-identity': createInitialCognitiveOsSnapshot('2026-05-25T20:45:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:45:00.000Z',
    });

    const mismatched = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-admin-token-identity/approvals/admin-token',
        {
          channelId: 'channel-sales',
          operation: 'project_approve',
          userId: 'member-sales-owner',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'workspace-admin',
          },
        },
      ),
    );
    const allowed = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-admin-token-identity/approvals/admin-token',
        {
          channelId: 'channel-sales',
          operation: 'project_approve',
          userId: 'workspace-admin',
        },
        {
          headers: {
            'x-cognitive-os-actor': 'workspace-admin',
          },
        },
      ),
    );
    const allowedPayload = await readJson<{ actorId: string; token: string }>(allowed);

    expect(mismatched.status).toBe(403);
    expect(allowed.status).toBe(200);
    expect(allowedPayload).toMatchObject({
      actorId: 'workspace-admin',
      token: expect.stringContaining('approval:'),
    });
  });

  it('requires enterprise channel read and self identity for identity context reads', async () => {
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-identity-context-member',
            principalId: 'member-product',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-identity-context-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-identity-context-rbac': createInitialCognitiveOsSnapshot('2026-05-25T20:36:00.000Z'),
        },
      }),
      now: () => '2026-05-25T20:36:00.000Z',
    });

    const ownContext = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-identity-context-rbac/identity/context?userId=member-product&channelId=channel-sales',
        undefined,
        {
          headers: {
            'x-cognitive-os-actor': 'member-product',
          },
        },
      ),
    );
    const impersonatedContext = await service.handle(
      jsonRequest(
        '/api/workspaces/ws-identity-context-rbac/identity/context?userId=member-sales-owner&channelId=channel-sales',
        undefined,
        {
          headers: {
            'x-cognitive-os-actor': 'member-product',
          },
        },
      ),
    );

    expect(ownContext.status).toBe(200);
    expect(await readJson<{ userId: string }>(ownContext)).toMatchObject({
      userId: 'member-product',
    });
    expect(impersonatedContext.status).toBe(403);
  });

  it('serves generated API contracts and post-launch review bundles', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-contracts': {
          ...snapshot,
          projectStatuses: {
            'idea-roi': 'approved',
          },
        },
      },
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T16:00:00.000Z' });

    const contractResponse = await service.handle(jsonRequest('/api/contracts/cognitive-os'));
    const reviewResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-contracts/post-launch-reviews/idea-roi?targetSystem=generic'),
    );
    const innovationOperationsResponse = await service.handle(
      jsonRequest('/api/workspaces/ws-contracts/operations/innovation'),
    );
    const contract = await readJson<{
      schemaVersion: string;
      endpointGroups: Array<{ group: string; endpoints: Array<{ method: string; path: string }> }>;
    }>(contractResponse);
    const review = await readJson<{
      analysis: { metricModels: Array<{ sql: string }> };
      knowledgeIntakePackage: { targetKnowledgeBase: string; artifacts: unknown[] };
      reviewSession: { title: string };
    }>(reviewResponse);
    const innovationOperations = await readJson<{
      summary: { signals: { total: number }; opportunities: { total: number } };
    }>(innovationOperationsResponse);

    expect(contractResponse.status).toBe(200);
    expect(contract.endpointGroups.map((group) => group.group)).toEqual(
      expect.arrayContaining(['resources', 'commands', 'external-scanner', 'agent-runtime', 'identity']),
    );
    expect(contract.endpointGroups.flatMap((group) => group.endpoints.map((endpoint) => `${endpoint.method} ${endpoint.path}`))).toEqual(
      expect.arrayContaining([
        'GET /api/workspaces/:workspaceId/post-launch-reviews/:ideaId',
        'GET /api/workspaces/:workspaceId/resources/agent_traces',
        'GET /api/workspaces/:workspaceId/operations/innovation',
        'GET /api/workspaces/:workspaceId/metrics',
        'GET /api/workspaces/:workspaceId/audit/export',
        'GET /api/workspaces/:workspaceId/channels/:channelId/read-receipts/events',
        'POST /api/workspaces/:workspaceId/search/answer',
        'POST /api/workspaces/:workspaceId/commands/learning-impact',
        'POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback',
      ]),
    );
    expect(reviewResponse.status).toBe(200);
    expect(innovationOperationsResponse.status).toBe(200);
    expect(innovationOperations.summary.signals.total).toBe(snapshot.signals.length);
    expect(innovationOperations.summary.opportunities.total).toBe(snapshot.opportunities.length);
    expect(review.analysis.metricModels[0].sql).toContain('fact_project_metric_daily');
    expect(review.reviewSession.title).toContain('复盘');
    expect(review.knowledgeIntakePackage).toMatchObject({
      targetKnowledgeBase: 'Knowledge OS',
    });
    expect(review.knowledgeIntakePackage.artifacts.length).toBeGreaterThan(0);
  });

  it('completes idea research through a backend command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-research': snapshot,
      },
      now: () => '2026-05-21T13:10:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store, now: () => '2026-05-21T13:10:00.000Z' });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-research/commands/idea-research-complete', {
        ideaId: idea.id,
        actor: '产品负责人',
      }),
    );
    const payload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(response);

    expect(response.status).toBe(200);
    expect(payload.snapshot.ideaResearchDossierStatuses[dossier.id]).toBe('completed');
    expect(payload.snapshot.ideas.find((item) => item.id === idea.id)?.status).toBe('Needs Experiment');
    expect(payload.snapshot.auditEvents[0]).toMatchObject({
      action: 'idea_research.completed',
      targetId: dossier.id,
    });
  });

  it('persists idea research completion through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-research-resource': snapshot,
      },
      now: () => '2026-05-21T13:10:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T13:10:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-research-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T13:10:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-research-resource/commands/idea-research-complete', {
        ideaId: idea.id,
        actor: '产品负责人',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceIdeas = await resourceRepository.list('ws-research-resource', 'ideas');
    const resourceAuditEvents = await resourceRepository.list('ws-research-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-research-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-research-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.ideaResearchDossierStatuses[dossier.id]).toBe('completed');
    expect(payload.snapshot.ideas.find((item) => item.id === idea.id)?.status).toBe('Needs Experiment');
    expect(payload.auditEvent).toMatchObject({
      action: 'idea_research.completed',
      targetId: dossier.id,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-idea-research-complete-${dossier.id}`,
      status: 'succeeded',
    });
    expect(resourceIdeas.find((item) => item.id === idea.id)).toMatchObject({
      status: 'Needs Experiment',
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('idea_research.completed');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-idea-research-complete-${dossier.id}`,
      status: 'succeeded',
    });
    expect(legacySnapshot.ideas.find((item) => item.id === idea.id)?.status).toBe(idea.status);
    expect(legacySnapshot.ideaResearchDossierStatuses[dossier.id]).toBeUndefined();
  });

  it('enforces enterprise RBAC before completing Idea research', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-research-member',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: idea.sourceChannelId,
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-research-rbac',
          },
          {
            id: 'rb-research-owner',
            principalId: 'idea-owner',
            principalType: 'user',
            role: 'idea_owner',
            scope: {
              id: idea.id,
              type: 'idea',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-research-rbac',
          },
          {
            id: 'rb-research-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-research-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-research-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-research-rbac': snapshot,
        },
      }),
      now: () => '2026-05-25T13:10:00.000Z',
    });
    const body = {
      actor: '产品负责人',
      ideaId: idea.id,
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-research-rbac/commands/idea-research-complete', body, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-research-rbac/commands/idea-research-complete', body, {
        headers: {
          'x-cognitive-os-actor': 'idea-owner',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ auditEvent: { action: string }; snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(
      allowed,
    );
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-research-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      `No role binding permits idea.write on idea:${idea.id}.`,
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.auditEvent.action).toBe('idea_research.completed');
    expect(allowedPayload.snapshot.ideas.find((item) => item.id === idea.id)?.status).toBe('Needs Experiment');
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('persists Agent research artifact acceptance through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-market',
      confidence: 0.82,
      evidenceRefs: [`idea:${idea.id}`, 'external-scan-digest:channel-sales'],
      findings: ['市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。'],
      nextActions: ['人工复核调研结论与证据引用。'],
      playbookId: 'business-feasibility-deep-dive',
      riskSignals: ['风险等级 L1'],
      skillId: 'market-landscape-research',
      summary: '已完成市场格局研究，形成可复核的商业机会判断。',
      taskId: 'research-task-market',
      title: '市场格局研究：行业化 ROI 证明材料',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agent-artifact-resource': snapshot,
      },
      now: () => '2026-05-24T09:20:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T09:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-agent-artifact-resource', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-24T09:20:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-artifact-resource/commands/agent-research-artifact-acceptance', {
        actor: '产品负责人',
        artifact,
        ideaId: idea.id,
        runId: 'agent-run-research-playbook-task-market',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; targetId: string };
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceIdeas = await resourceRepository.list('ws-agent-artifact-resource', 'ideas');
    const resourceAuditEvents = await resourceRepository.list('ws-agent-artifact-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-agent-artifact-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-agent-artifact-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.ideas.find((item) => item.id === idea.id)?.evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: `ev-agent-artifact-${artifact.id}`,
          label: expect.stringContaining('市场格局研究'),
        }),
      ]),
    );
    expect(payload.snapshot.ideas.find((item) => item.id === idea.id)?.risks).toEqual(
      expect.arrayContaining(['风险等级 L1']),
    );
    expect(payload.auditEvent).toMatchObject({
      action: 'agent_research_artifact.accepted',
      targetId: idea.id,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-agent-research-artifact-acceptance-${artifact.id}`,
      status: 'succeeded',
    });
    expect(resourceIdeas.find((item) => item.id === idea.id)?.evidence).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: `ev-agent-artifact-${artifact.id}`,
          label: expect.stringContaining('市场格局研究'),
        }),
      ]),
    );
    expect(resourceAuditEvents.map((event) => event.action)).toContain('agent_research_artifact.accepted');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-agent-research-artifact-acceptance-${artifact.id}`,
      status: 'succeeded',
    });
    expect(legacySnapshot.ideas.find((item) => item.id === idea.id)?.evidence).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: `ev-agent-artifact-${artifact.id}`,
        }),
      ]),
    );
  });

  it('enforces enterprise RBAC before accepting Agent research artifacts into an Idea', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-market-rbac',
      confidence: 0.82,
      evidenceRefs: [`idea:${idea.id}`, 'external-scan-digest:channel-sales'],
      findings: ['市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。'],
      nextActions: ['人工复核调研结论与证据引用。'],
      playbookId: 'business-feasibility-deep-dive',
      riskSignals: ['风险等级 L1'],
      skillId: 'market-landscape-research',
      summary: '已完成市场格局研究，形成可复核的商业机会判断。',
      taskId: 'research-task-market',
      title: '市场格局研究：行业化 ROI 证明材料',
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-agent-artifact-member',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: idea.sourceChannelId,
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-artifact-rbac',
          },
          {
            id: 'rb-agent-artifact-owner',
            principalId: 'idea-owner',
            principalType: 'user',
            role: 'idea_owner',
            scope: {
              id: idea.id,
              type: 'idea',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-artifact-rbac',
          },
          {
            id: 'rb-agent-artifact-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-agent-artifact-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-agent-artifact-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-agent-artifact-rbac': snapshot,
        },
      }),
      now: () => '2026-05-25T13:20:00.000Z',
    });
    const body = {
      actor: '产品负责人',
      artifact,
      ideaId: idea.id,
      runId: 'agent-run-research-playbook-task-market',
    };

    const denied = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-artifact-rbac/commands/agent-research-artifact-acceptance', body, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowed = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-artifact-rbac/commands/agent-research-artifact-acceptance', body, {
        headers: {
          'x-cognitive-os-actor': 'idea-owner',
        },
      }),
    );
    const deniedPayload = await readJson<{ authorizationDecision: { reason: string } }>(denied);
    const allowedPayload = await readJson<{ auditEvent: { action: string }; snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(
      allowed,
    );
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-artifact-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(denied.status).toBe(403);
    expect(deniedPayload.authorizationDecision.reason).toBe(
      `No role binding permits idea.write on idea:${idea.id}.`,
    );
    expect(allowed.status).toBe(200);
    expect(allowedPayload.auditEvent.action).toBe('agent_research_artifact.accepted');
    expect(allowedPayload.snapshot.ideas.find((item) => item.id === idea.id)?.evidence).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: `ev-agent-artifact-${artifact.id}` })]),
    );
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });

  it('replays Agent research artifact acceptance idempotently without duplicate evidence writes', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-market',
      confidence: 0.82,
      evidenceRefs: [`idea:${idea.id}`, 'external-scan-digest:channel-sales'],
      findings: ['市场格局研究：行业化 ROI 证明材料已形成可复核的结构化结论。'],
      nextActions: ['人工复核调研结论与证据引用。'],
      playbookId: 'business-feasibility-deep-dive',
      riskSignals: ['风险等级 L1'],
      skillId: 'market-landscape-research',
      summary: '已完成市场格局研究，形成可复核的商业机会判断。',
      taskId: 'research-task-market',
      title: '市场格局研究：行业化 ROI 证明材料',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agent-artifact-replay': snapshot,
      },
      now: () => '2026-05-24T09:20:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T09:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-agent-artifact-replay', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-24T09:22:00.000Z',
    });
    const requestBody = {
      actor: '产品负责人',
      artifact,
      ideaId: idea.id,
      runId: 'agent-run-research-playbook-task-market',
    };

    const first = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-artifact-replay/commands/agent-research-artifact-acceptance', requestBody),
    );
    const second = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-artifact-replay/commands/agent-research-artifact-acceptance', requestBody),
    );
    const firstPayload = await readJson<{ idempotentReplay?: boolean }>(first);
    const secondPayload = await readJson<{
      idempotentReplay?: boolean;
      receipt?: { idempotencyKey?: string; replayCount?: number; status?: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(second);
    const resourceIdeas = await resourceRepository.list('ws-agent-artifact-replay', 'ideas');
    const resourceAuditEvents = await resourceRepository.list('ws-agent-artifact-replay', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-agent-artifact-replay',
      'backend_resource_mutation_receipts',
    );
    const evidenceId = `ev-agent-artifact-${artifact.id}`;
    const savedIdea = resourceIdeas.find((item) => item.id === idea.id);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(firstPayload.idempotentReplay).toBe(false);
    expect(secondPayload.idempotentReplay).toBe(true);
    expect(secondPayload.receipt).toMatchObject({
      idempotencyKey: `resource-batch:agent-research-artifact-acceptance:ws-agent-artifact-replay:${idea.id}:${artifact.id}`,
      replayCount: 1,
      status: 'succeeded',
    });
    expect(savedIdea?.evidence.filter((evidence) => evidence.id === evidenceId)).toHaveLength(1);
    expect(secondPayload.snapshot.ideas.find((item) => item.id === idea.id)?.evidence).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: evidenceId })]),
    );
    expect(resourceAuditEvents.filter((event) => event.action === 'agent_research_artifact.accepted')).toHaveLength(1);
    expect(resourceMutationReceipts[0]).toMatchObject({
      idempotencyKey: `resource-batch:agent-research-artifact-acceptance:ws-agent-artifact-replay:${idea.id}:${artifact.id}`,
      replayCount: 1,
    });
  });

  it('blocks low-quality Agent research artifact acceptance at the backend command boundary', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const artifact: AgentRuntimeResearchArtifact = {
      id: 'research-artifact-thin',
      confidence: 0.55,
      evidenceRefs: [],
      findings: ['客户可能需要新的 ROI 证明材料。'],
      nextActions: [],
      riskSignals: [],
      summary: '结论仍然偏薄，需要补充证据。',
      title: '薄弱调研结论',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agent-artifact-quality-gate': snapshot,
      },
      now: () => '2026-05-24T09:20:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-24T09:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-agent-artifact-quality-gate', snapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-24T09:24:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-agent-artifact-quality-gate/commands/agent-research-artifact-acceptance', {
        actor: '产品负责人',
        artifact,
        ideaId: idea.id,
        runId: 'agent-run-thin',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; summary: string; targetId: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceAuditEvents = await resourceRepository.list('ws-agent-artifact-quality-gate', 'audit_events');
    const evidenceId = `ev-agent-artifact-${artifact.id}`;

    expect(response.status).toBe(200);
    expect(payload.auditEvent).toMatchObject({
      action: 'agent_research_artifact.acceptance_blocked',
      targetId: idea.id,
    });
    expect(payload.auditEvent.summary).toContain('需要补证');
    expect(payload.snapshot.ideas.find((item) => item.id === idea.id)?.evidence).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: evidenceId })]),
    );
    expect(resourceAuditEvents.map((event) => event.action)).toContain('agent_research_artifact.acceptance_blocked');
  });

  it('syncs completed work order learning through a backend command endpoint', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const readyWorkOrder = buildProductionWorkOrders(buildProductionPipeline(projectPackage)).find(
      (item) => item.status === 'ready',
    );
    const runningWorkOrder = transitionProductionWorkOrder(readyWorkOrder!, 'start', 'ai-worker').item;
    const completedWorkOrder = transitionProductionWorkOrder(runningWorkOrder, 'complete', 'ai-worker').item;
    const learningEntry = buildWorkOrderLearningEntries([completedWorkOrder])[0];
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-learning': {
          ...snapshot,
          projectStatuses: {
            [idea.id]: 'approved',
          },
          workOrderOverrides: {
            [completedWorkOrder.id]: completedWorkOrder,
          },
        },
      },
      now: () => '2026-05-21T13:20:00.000Z',
    });
    const service = createCognitiveOsBackendService({ store });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-learning/commands/learning-sync', {
        ideaId: idea.id,
        learningEntryId: learningEntry.id,
        actor: 'knowledge-admin',
      }),
    );
    const payload = await readJson<{ snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot> }>(response);

    expect(response.status).toBe(200);
    expect(payload.snapshot.learningEntryOverrides[learningEntry.id]).toMatchObject({
      syncStatus: 'synced',
    });
    expect(payload.snapshot.workflowOutboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceId: learningEntry.id,
    });
    expect(payload.snapshot.auditEvents[0]).toMatchObject({
      action: 'learning.synced',
      targetId: learningEntry.id,
    });
  });

  it('persists work order learning sync through resource mutation batches when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const readyWorkOrder = buildProductionWorkOrders(buildProductionPipeline(projectPackage)).find(
      (item) => item.status === 'ready',
    );
    const runningWorkOrder = transitionProductionWorkOrder(readyWorkOrder!, 'start', 'ai-worker').item;
    const completedWorkOrder = transitionProductionWorkOrder(runningWorkOrder, 'complete', 'ai-worker').item;
    const learningEntry = buildWorkOrderLearningEntries([completedWorkOrder])[0];
    const workspaceSnapshot = {
      ...snapshot,
      projectStatuses: {
        [idea.id]: 'approved' as const,
      },
      workOrderOverrides: {
        [completedWorkOrder.id]: completedWorkOrder,
      },
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-learning-resource': workspaceSnapshot,
      },
      now: () => '2026-05-21T13:20:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T13:20:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-learning-resource', workspaceSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T13:20:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-learning-resource/commands/learning-sync', {
        ideaId: idea.id,
        learningEntryId: learningEntry.id,
        actor: 'knowledge-admin',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string; id: string; targetId: string };
      outboxItems: Array<{ id: string; kind: string; sourceId: string }>;
      receipt?: { id: string; status: string };
      snapshot: ReturnType<typeof createInitialCognitiveOsSnapshot>;
    }>(response);
    const resourceLearningEntries = await resourceRepository.list(
      'ws-learning-resource',
      'work_order_learning_entries',
    );
    const resourceOutboxItems = await resourceRepository.list('ws-learning-resource', 'workflow_outbox_items');
    const resourceAuditEvents = await resourceRepository.list('ws-learning-resource', 'audit_events');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-learning-resource',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-learning-resource');

    expect(response.status).toBe(200);
    expect(payload.snapshot.learningEntryOverrides[learningEntry.id]).toMatchObject({
      syncStatus: 'synced',
    });
    expect(payload.outboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceId: learningEntry.id,
    });
    expect(payload.auditEvent).toMatchObject({
      action: 'learning.synced',
      targetId: learningEntry.id,
    });
    expect(payload.receipt).toMatchObject({
      id: `resource-batch-learning-sync-${learningEntry.id}`,
      status: 'succeeded',
    });
    expect(resourceLearningEntries.find((item) => item.id === learningEntry.id)).toMatchObject({
      syncStatus: 'synced',
    });
    expect(resourceOutboxItems.find((item) => item.id === payload.outboxItems[0].id)).toMatchObject({
      kind: 'knowledge_sync',
      sourceId: learningEntry.id,
    });
    expect(resourceAuditEvents.map((event) => event.action)).toContain('learning.synced');
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-learning-sync-${learningEntry.id}`,
      status: 'succeeded',
    });
    expect(legacySnapshot.learningEntryOverrides[learningEntry.id]).toBeUndefined();
    expect(legacySnapshot.workflowOutboxItems.find((item) => item.id === payload.outboxItems[0].id)).toBeUndefined();
    expect(legacySnapshot.auditEvents.some((event) => event.id === payload.auditEvent.id)).toBe(false);
  });

  it('enforces enterprise RBAC before production work order transitions and learning sync', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const readyWorkOrder = buildProductionWorkOrders(buildProductionPipeline(projectPackage)).find(
      (item) => item.status === 'ready',
    );

    expect(readyWorkOrder).toBeDefined();

    const runningWorkOrder = transitionProductionWorkOrder(readyWorkOrder!, 'start', 'ai-worker').item;
    const completedWorkOrder = transitionProductionWorkOrder(runningWorkOrder, 'complete', 'ai-worker').item;
    const learningEntry = buildWorkOrderLearningEntries([completedWorkOrder])[0];
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-production-member-work-order',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: idea.sourceChannelId,
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-work-order-rbac',
          },
          {
            id: 'rb-production-admin-work-order',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-work-order-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-work-order-rbac',
          },
          {
            id: 'rb-production-member-learning',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: idea.sourceChannelId,
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-learning-sync-rbac',
          },
          {
            id: 'rb-production-admin-learning',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-learning-sync-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-learning-sync-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-work-order-rbac': {
            ...snapshot,
            projectStatuses: {
              [idea.id]: 'approved',
            },
          },
          'ws-learning-sync-rbac': {
            ...snapshot,
            projectStatuses: {
              [idea.id]: 'approved',
            },
            workOrderOverrides: {
              [completedWorkOrder.id]: completedWorkOrder,
            },
          },
        },
      }),
      now: () => '2026-05-25T13:20:00.000Z',
    });
    const transitionBody = {
      actor: 'ai-worker',
      ideaId: idea.id,
      transition: 'start',
      workOrderId: readyWorkOrder!.id,
    };
    const learningBody = {
      actor: 'knowledge-admin',
      ideaId: idea.id,
      learningEntryId: learningEntry.id,
    };

    const deniedTransition = await service.handle(
      jsonRequest('/api/workspaces/ws-work-order-rbac/commands/work-order-transition', transitionBody, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const deniedLearning = await service.handle(
      jsonRequest('/api/workspaces/ws-learning-sync-rbac/commands/learning-sync', learningBody, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedTransition = await service.handle(
      jsonRequest('/api/workspaces/ws-work-order-rbac/commands/work-order-transition', transitionBody, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const allowedLearning = await service.handle(
      jsonRequest('/api/workspaces/ws-learning-sync-rbac/commands/learning-sync', learningBody, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedTransitionPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedTransition);
    const deniedLearningPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedLearning);
    const allowedTransitionPayload = await readJson<{ auditEvent: { action: string; actor: string } }>(
      allowedTransition,
    );
    const allowedLearningPayload = await readJson<{ auditEvent: { action: string; actor: string } }>(
      allowedLearning,
    );

    expect(deniedTransition.status).toBe(403);
    expect(deniedTransitionPayload.authorizationDecision.reason).toBe(
      `No role binding permits project_package.write on project_package:${projectPackage.packageId}.`,
    );
    expect(deniedLearning.status).toBe(403);
    expect(deniedLearningPayload.authorizationDecision.reason).toBe(
      `No role binding permits knowledge.sync on knowledge_interaction:learning-sync:${learningEntry.id}.`,
    );
    expect(allowedTransition.status).toBe(200);
    expect(allowedTransitionPayload.auditEvent.action).toBe('work_order.started');
    expect(allowedTransitionPayload.auditEvent.actor).toBe('workspace-admin');
    expect(allowedLearning.status).toBe(200);
    expect(allowedLearningPayload.auditEvent.action).toBe('learning.synced');
    expect(allowedLearningPayload.auditEvent.actor).toBe('workspace-admin');
  });

  it('applies learning impact through backend command resources when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const completedWorkOrders = buildProductionWorkOrders(pipeline)
      .filter((workOrder) => workOrder.status === 'ready')
      .map((workOrder) => {
        const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker').item;
        return transitionProductionWorkOrder(running, 'complete', 'ai-worker').item;
      });
    const syncedLearningEntries = buildWorkOrderLearningEntries(completedWorkOrders).map((entry) => ({
      ...entry,
      syncStatus: 'synced' as const,
      syncedAt: '2026-05-21T14:00:00.000Z',
    }));
    const preparedSnapshot = {
      ...snapshot,
      learningEntryOverrides: Object.fromEntries(syncedLearningEntries.map((entry) => [entry.id, entry])),
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
      workOrderOverrides: Object.fromEntries(completedWorkOrders.map((workOrder) => [workOrder.id, workOrder])),
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-learning-impact-resource': preparedSnapshot,
      },
      now: () => '2026-05-21T14:30:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T14:30:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-learning-impact-resource', preparedSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T14:30:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-learning-impact-resource/commands/learning-impact', {
        actor: 'review-admin',
        ideaId: idea.id,
        targetSystem: 'generic',
      }),
    );
    const payload = await readJson<{ auditEvent: { action: string }; receipt: { status: string } }>(response);
    const resourceIdeas = await resourceRepository.list('ws-learning-impact-resource', 'ideas');
    const resourceSignals = await resourceRepository.list('ws-learning-impact-resource', 'signals');

    expect(response.status).toBe(200);
    expect(payload.auditEvent.action).toBe('learning.impact_applied');
    expect(payload.receipt).toMatchObject({ status: 'succeeded' });
    expect(resourceIdeas.find((item) => item.id === idea.id)?.status).toBe('Completed');
    expect(resourceSignals.some((signal) => signal.sourceRef.id.startsWith('learning-loop-'))).toBe(true);
  });

  it('queues review knowledge intake sync through backend command resources when configured', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const preparedSnapshot = {
      ...snapshot,
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-review-intake-resource': preparedSnapshot,
      },
      now: () => '2026-05-21T14:40:00.000Z',
    });
    const resourceRepository = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T14:40:00.000Z',
    });
    await resourceRepository.seedWorkspace('ws-review-intake-resource', preparedSnapshot);
    const service = createCognitiveOsBackendService({
      store,
      resourceRepository,
      now: () => '2026-05-21T14:40:00.000Z',
    });

    const response = await service.handle(
      jsonRequest('/api/workspaces/ws-review-intake-resource/commands/review-knowledge-intake-sync', {
        actor: 'review-admin',
        ideaId: idea.id,
        targetSystem: 'generic',
      }),
    );
    const payload = await readJson<{
      auditEvent: { action: string };
      outboxItems: Array<{ kind: string; sourceType: string }>;
      receipt: { status: string };
    }>(response);
    const resourceInteractions = await resourceRepository.list(
      'ws-review-intake-resource',
      'knowledge_interaction_records',
    );
    const resourceOutboxItems = await resourceRepository.list('ws-review-intake-resource', 'workflow_outbox_items');

    expect(response.status).toBe(200);
    expect(payload.auditEvent.action).toBe('review_knowledge_intake.sync_requested');
    expect(payload.outboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceType: 'KnowledgeInteractionRecord',
    });
    expect(payload.receipt).toMatchObject({ status: 'succeeded' });
    expect(resourceInteractions[0]).toMatchObject({
      direction: 'cognitive_os_to_knowledge',
      knowledgeBaseRef: 'Knowledge OS',
      status: 'proposed',
    });
    expect(resourceOutboxItems[0]).toMatchObject({
      kind: 'knowledge_sync',
      sourceType: 'KnowledgeInteractionRecord',
    });
  });

  it('enforces enterprise RBAC before applying review learning impact and knowledge intake sync', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const completedWorkOrders = buildProductionWorkOrders(pipeline)
      .filter((workOrder) => workOrder.status === 'ready')
      .map((workOrder) => {
        const running = transitionProductionWorkOrder(workOrder, 'start', 'ai-worker').item;

        return transitionProductionWorkOrder(running, 'complete', 'ai-worker').item;
      });
    const syncedLearningEntries = buildWorkOrderLearningEntries(completedWorkOrders).map((entry) => ({
      ...entry,
      syncStatus: 'synced' as const,
      syncedAt: '2026-05-25T14:00:00.000Z',
    }));
    const preparedSnapshot = {
      ...snapshot,
      learningEntryOverrides: Object.fromEntries(syncedLearningEntries.map((entry) => [entry.id, entry])),
      projectStatuses: {
        ...snapshot.projectStatuses,
        [idea.id]: 'approved' as const,
      },
      workOrderOverrides: Object.fromEntries(completedWorkOrders.map((workOrder) => [workOrder.id, workOrder])),
    };
    const service = createCognitiveOsBackendService({
      enterpriseAccess: {
        tenantId: 'tenant-acme',
        roleBindings: [
          {
            id: 'rb-review-member',
            principalId: 'channel-member',
            principalType: 'user',
            role: 'channel_member',
            scope: {
              id: 'channel-sales',
              type: 'channel',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-review-rbac',
          },
          {
            id: 'rb-review-workspace-admin',
            principalId: 'workspace-admin',
            principalType: 'user',
            role: 'workspace_admin',
            scope: {
              id: 'ws-review-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-review-rbac',
          },
          {
            id: 'rb-review-auditor',
            principalId: 'audit-reader',
            principalType: 'user',
            role: 'auditor',
            scope: {
              id: 'ws-review-rbac',
              type: 'workspace',
            },
            tenantId: 'tenant-acme',
            workspaceId: 'ws-review-rbac',
          },
        ],
      },
      store: new MemoryWorkspaceStore({
        initialSnapshots: {
          'ws-review-rbac': preparedSnapshot,
        },
      }),
      now: () => '2026-05-25T14:40:00.000Z',
    });
    const learningBody = {
      actor: 'review-admin',
      ideaId: idea.id,
      targetSystem: 'generic',
    };
    const knowledgeBody = {
      actor: 'review-admin',
      ideaId: idea.id,
      targetSystem: 'generic',
    };

    const deniedLearning = await service.handle(
      jsonRequest('/api/workspaces/ws-review-rbac/commands/learning-impact', learningBody, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const deniedKnowledge = await service.handle(
      jsonRequest('/api/workspaces/ws-review-rbac/commands/review-knowledge-intake-sync', knowledgeBody, {
        headers: {
          'x-cognitive-os-actor': 'channel-member',
        },
      }),
    );
    const allowedLearning = await service.handle(
      jsonRequest('/api/workspaces/ws-review-rbac/commands/learning-impact', learningBody, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const allowedKnowledge = await service.handle(
      jsonRequest('/api/workspaces/ws-review-rbac/commands/review-knowledge-intake-sync', knowledgeBody, {
        headers: {
          'x-cognitive-os-actor': 'workspace-admin',
        },
      }),
    );
    const deniedLearningPayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedLearning);
    const deniedKnowledgePayload = await readJson<{ authorizationDecision: { reason: string } }>(deniedKnowledge);
    const allowedLearningPayload = await readJson<{ auditEvent: { action: string; actor: string } }>(allowedLearning);
    const allowedKnowledgePayload = await readJson<{ auditEvent: { action: string; actor: string } }>(allowedKnowledge);
    const auditEvents = await service.handle(
      jsonRequest('/api/workspaces/ws-review-rbac/resources/audit_events', undefined, {
        headers: {
          'x-cognitive-os-actor': 'audit-reader',
        },
      }),
    );
    const auditPayload = await readJson<Array<{ action: string; metadata: { permissionDecision: string } }>>(
      auditEvents,
    );

    expect(deniedLearning.status).toBe(403);
    expect(deniedLearningPayload.authorizationDecision.reason).toBe(
      `No role binding permits project_package.write on project_package:${projectPackage.packageId}.`,
    );
    expect(deniedKnowledge.status).toBe(403);
    expect(deniedKnowledgePayload.authorizationDecision.reason).toBe(
      `No role binding permits knowledge.sync on knowledge_interaction:review-knowledge-intake:${idea.id}.`,
    );
    expect(allowedLearning.status).toBe(200);
    expect(allowedLearningPayload.auditEvent.action).toBe('learning.impact_applied');
    expect(allowedLearningPayload.auditEvent.actor).toBe('workspace-admin');
    expect(allowedKnowledge.status).toBe(200);
    expect(allowedKnowledgePayload.auditEvent.action).toBe('review_knowledge_intake.sync_requested');
    expect(allowedKnowledgePayload.auditEvent.actor).toBe('workspace-admin');
    expect(auditPayload.filter((event) => event.action.startsWith('enterprise.permission_'))).toEqual(expect.arrayContaining([
      expect.objectContaining({
        action: 'enterprise.permission_denied',
        metadata: expect.objectContaining({
          permissionDecision: 'denied',
        }),
      }),
      expect.objectContaining({
        action: 'enterprise.permission_allowed',
        metadata: expect.objectContaining({
          permissionDecision: 'allowed',
        }),
      }),
    ]));
  });
});
