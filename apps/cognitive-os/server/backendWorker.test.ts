import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildIdeaResearchDossier,
} from '../src/domain/selectors';
import { buildResearchPlaybookExecutionPlan } from '../src/domain/researchPlaybooks';
import {
  createActionApprovalOutboxItem,
  createAgentRunOutboxItem,
  createProjectHandoffOutboxItem,
  type WorkflowOutboxItem,
  transitionWorkflowOutboxItem,
} from '../src/domain/workflowOutbox';
import type { AgentRuntimeRun } from '../src/domain/types';
import { applyResearchPlaybookTaskActionQueue } from '../src/domain/workflowCommands';
import {
  MemoryResourceDatabaseAdapter,
  SnapshotSeededResourceDatabaseRepository,
} from './resourceDatabaseAdapter';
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
          externalProjectId: 'worker-remote-project',
          externalItemIds: body.items.map((item: { externalKey: string }, index: number) => ({
            externalKey: item.externalKey,
            externalId: `worker-remote-item-${index + 1}`,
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
        response.end(JSON.stringify({ id: 'worker-plane-project' }));
        return;
      }

      if (request.url === '/api/v1/workspaces/acme/projects/worker-plane-project/work-items/') {
        response.end(JSON.stringify({ id: `worker-plane-item-${received.length}` }));
        return;
      }

      if (request.url === '/api/v1/workspaces/acme/projects/worker-plane-project/pages/') {
        response.end(JSON.stringify({ id: `worker-plane-page-${received.length}` }));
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

afterEach(async () => {
  await Promise.all(openedServers.splice(0).map((server) => server.close()));
});

describe('backend automation worker', () => {
  it('hydrates and persists worker cycles through a resource repository when configured', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const now = '2026-05-21T16:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const queued = createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T15:10:00.000Z');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resource-worker': snapshot,
      },
      now: () => now,
    });
    const adapter = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await adapter.seedWorkspace('ws-resource-worker', snapshot);
    const resourceRepository = new SnapshotSeededResourceDatabaseRepository({
      adapter,
      store,
    });
    await resourceRepository.upsert('ws-resource-worker', 'workflow_outbox_items', queued);

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      resourceRepository,
      workspaceIds: ['ws-resource-worker'],
      now: () => now,
      triggeredBy: 'resource-worker',
    });

    const resourceOutboxItems = await resourceRepository.list('ws-resource-worker', 'workflow_outbox_items');
    const resourceWorkerRuns = await resourceRepository.list('ws-resource-worker', 'workflow_outbox_worker_runs');
    const resourceWorkerCycles = await resourceRepository.list('ws-resource-worker', 'backend_worker_cycles');
    const resourceMutationReceipts = await resourceRepository.list(
      'ws-resource-worker',
      'backend_resource_mutation_receipts',
    );
    const legacySnapshot = await store.getSnapshot('ws-resource-worker');

    expect(result.outboxProcessedCount).toBe(1);
    expect(resourceOutboxItems.find((item) => item.id === queued.id)).toMatchObject({
      status: 'succeeded',
      completedAt: now,
    });
    expect(resourceWorkerRuns[0]).toMatchObject({
      triggeredBy: 'resource-worker',
      processedCount: 1,
    });
    expect(resourceWorkerCycles[0]).toMatchObject({
      id: result.id,
      triggeredBy: 'resource-worker',
      outboxProcessedCount: 1,
    });
    expect(resourceMutationReceipts[0]).toMatchObject({
      id: `resource-batch-worker-cycle-${result.id}-ws-resource-worker`,
      status: 'succeeded',
    });
    expect(legacySnapshot.workflowOutboxItems).toEqual([]);
    expect(legacySnapshot.workflowOutboxWorkerRuns).toEqual([]);
    expect(legacySnapshot.backendWorkerCycles).toEqual([]);
  });

  it('retries workflow outbox failures only after their next attempt is due', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const now = '2026-05-21T16:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const queued = createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T15:00:00.000Z');
    const dueFailure = transitionWorkflowOutboxItem(queued, 'fail', '2026-05-21T15:01:00.000Z', 'temporary error');
    const futureFailure = {
      ...dueFailure,
      id: `${dueFailure.id}-future`,
      idempotencyKey: `${dueFailure.idempotencyKey}:future`,
      nextAttemptAt: '2026-05-21T17:00:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-outbox-retry': {
          ...snapshot,
          workflowOutboxItems: [dueFailure, futureFailure],
        },
      },
      now: () => now,
    });

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      now: () => now,
      triggeredBy: 'automation-worker',
    });
    const reloaded = await store.getSnapshot('ws-outbox-retry');

    expect(result.outboxProcessedCount).toBe(1);
    expect(reloaded.workflowOutboxItems.find((item) => item.id === dueFailure.id)).toMatchObject({
      status: 'succeeded',
      attempts: 1,
    });
    expect(reloaded.workflowOutboxItems.find((item) => item.id === futureFailure.id)).toMatchObject({
      status: 'failed',
      nextAttemptAt: '2026-05-21T17:00:00.000Z',
    });
    expect(reloaded.backendWorkerCycles[0]).toMatchObject({
      id: result.id,
      triggeredBy: 'automation-worker',
      outboxProcessedCount: 1,
    });
  });

  it('dispatches replayed AgentHub outbox items through the backend worker', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const now = '2026-06-18T10:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T09:00:00.000Z');
    const requests: Array<{ body: unknown; headers: Headers; url: string }> = [];
    const agentRun: AgentRuntimeRun = {
      id: 'agent-run-agenthub-outbound-replay',
      actor: 'Market Analyst',
      approvalStatus: 'not_required',
      channelId: 'channel-sales',
      inputRefs: [
        'agenthub-idempotency:agenthub-execution:ws-agenthub-worker:channel-sales:github:pr-777:high',
        'certainty:high',
        'source-event:github:code_merged:pr-777',
      ],
      outputRefs: ['workflow-outbox:outbox-agent-run-agenthub-replay'],
      outputSummary: 'Re-run AgentHub after a transient outage.',
      requestedBy: 'github-webhook',
      riskLevel: 'L2',
      startedAt: '2026-06-18T09:55:00.000Z',
      status: 'queued',
      taskKind: 'discussion_intervention',
    };
    const failedOutboxItem: WorkflowOutboxItem = {
      attempts: 1,
      createdAt: '2026-06-18T09:55:00.000Z',
      id: 'outbox-agent-run-agenthub-replay',
      idempotencyKey: 'agenthub-execution:ws-agenthub-worker:channel-sales:github:pr-777:high',
      kind: 'agent_run',
      lastErrorMessage: 'AgentHub execution request failed with HTTP 503.',
      maxAttempts: 3,
      nextAttemptAt: '2026-06-18T09:59:00.000Z',
      payload: {
        agentHubRequest: {
          agentId: 'agent-market-analyst',
          channelId: 'channel-sales',
          input: {
            attachments: [],
            certaintyLevel: 'high',
            history: [],
            injectedContext: [],
            message: 'Re-run AgentHub after a transient outage.',
            sourceEvent: {
              sourceId: 'pr-777',
              sourceSystem: 'github',
              type: 'code_merged',
            },
          },
        },
      },
      sourceId: agentRun.id,
      sourceType: 'AgentRuntimeRun',
      status: 'failed',
      summary: 'Queue AgentHub execution for Sales Signals.',
      targetSystem: 'agenthub',
      updatedAt: '2026-06-18T09:55:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-worker': snapshot,
      },
      now: () => now,
    });
    const adapter = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await adapter.seedWorkspace('ws-agenthub-worker', snapshot);
    const resourceRepository = new SnapshotSeededResourceDatabaseRepository({
      adapter,
      store,
    });
    await resourceRepository.upsert('ws-agenthub-worker', 'agent_runtime_runs', agentRun);
    await resourceRepository.upsert('ws-agenthub-worker', 'workflow_outbox_items', failedOutboxItem);

    const result = await runCognitiveOsBackendWorkerCycle({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async (input, init) => {
          requests.push({
            body: init?.body ? JSON.parse(String(init.body)) : undefined,
            headers: new Headers(init?.headers),
            url: String(input),
          });

          return new Response(JSON.stringify({ executionId: 'exec-worker-replay-777' }), {
            headers: { 'content-type': 'application/json' },
            status: 201,
          });
        },
        serviceJwt: 'fixed-agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
      triggeredBy: 'agenthub-outbox-worker',
      workspaceIds: ['ws-agenthub-worker'],
    });
    const outboxItems = await resourceRepository.list('ws-agenthub-worker', 'workflow_outbox_items');
    const runs = await resourceRepository.list('ws-agenthub-worker', 'agent_runtime_runs');
    const workerRuns = await resourceRepository.list('ws-agenthub-worker', 'workflow_outbox_worker_runs');

    expect(result.outboxProcessedCount).toBe(1);
    expect(requests).toEqual([
      expect.objectContaining({
        body: expect.objectContaining({
          channelId: 'channel-sales',
          input: expect.objectContaining({
            sourceEvent: expect.objectContaining({
              sourceId: 'pr-777',
              sourceSystem: 'github',
            }),
          }),
        }),
        url: 'https://agenthub.example.com/api/executions',
      }),
    ]);
    expect(requests[0]?.headers.get('authorization')).toBe('Bearer fixed-agenthub-jwt');
    expect(requests[0]?.headers.get('idempotency-key')).toBe(failedOutboxItem.idempotencyKey);
    expect(outboxItems[0]).toMatchObject({
      attempts: 1,
      id: failedOutboxItem.id,
      payload: {
        agentHubExecutionId: 'exec-worker-replay-777',
        responseStatus: 201,
      },
      status: 'succeeded',
      targetSystem: 'agenthub',
    });
    expect(runs[0]).toMatchObject({
      id: agentRun.id,
      inputRefs: expect.arrayContaining(['agenthub-execution:exec-worker-replay-777']),
      status: 'queued',
    });
    expect(workerRuns[0]).toMatchObject({
      processedCount: 1,
      succeededCount: 1,
      triggeredBy: 'agenthub-outbox-worker',
    });
  });

  it('dead-letters permanent AgentHub worker dispatch failures with operator guidance', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const now = '2026-06-18T10:10:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T09:00:00.000Z');
    const agentRun: AgentRuntimeRun = {
      id: 'agent-run-agenthub-outbound-401',
      actor: 'Market Analyst',
      approvalStatus: 'not_required',
      channelId: 'channel-sales',
      inputRefs: [
        'agenthub-idempotency:agenthub-execution:ws-agenthub-worker-401:channel-sales:github:pr-401:high',
        'certainty:high',
        'source-event:github:code_merged:pr-401',
      ],
      outputRefs: ['workflow-outbox:outbox-agent-run-agenthub-401'],
      outputSummary: 'AgentHub dispatch should dead-letter.',
      requestedBy: 'github-webhook',
      riskLevel: 'L2',
      startedAt: '2026-06-18T10:09:00.000Z',
      status: 'queued',
      taskKind: 'discussion_intervention',
    };
    const queuedOutboxItem: WorkflowOutboxItem = {
      attempts: 0,
      createdAt: '2026-06-18T10:09:00.000Z',
      id: 'outbox-agent-run-agenthub-401',
      idempotencyKey: 'agenthub-execution:ws-agenthub-worker-401:channel-sales:github:pr-401:high',
      kind: 'agent_run',
      maxAttempts: 3,
      nextAttemptAt: '2026-06-18T10:09:00.000Z',
      payload: {
        agentHubRequest: {
          agentId: 'agent-market-analyst',
          channelId: 'channel-sales',
          input: {
            attachments: [],
            certaintyLevel: 'high',
            history: [],
            injectedContext: [],
            message: 'AgentHub dispatch should dead-letter.',
            sourceEvent: {
              sourceId: 'pr-401',
              sourceSystem: 'github',
              type: 'code_merged',
            },
          },
        },
      },
      sourceId: agentRun.id,
      sourceType: 'AgentRuntimeRun',
      status: 'queued',
      summary: 'Queue AgentHub execution for Sales Signals.',
      targetSystem: 'agenthub',
      updatedAt: '2026-06-18T10:09:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agenthub-worker-401': snapshot,
      },
      now: () => now,
    });
    const adapter = new MemoryResourceDatabaseAdapter({
      now: () => now,
    });
    await adapter.seedWorkspace('ws-agenthub-worker-401', snapshot);
    const resourceRepository = new SnapshotSeededResourceDatabaseRepository({
      adapter,
      store,
    });
    await resourceRepository.upsert('ws-agenthub-worker-401', 'agent_runtime_runs', agentRun);
    await resourceRepository.upsert('ws-agenthub-worker-401', 'workflow_outbox_items', queuedOutboxItem);

    const result = await runCognitiveOsBackendWorkerCycle({
      agentHub: {
        baseUrl: 'https://agenthub.example.com',
        fetchFn: async () =>
          new Response(JSON.stringify({ error: 'unauthorized' }), {
            headers: { 'content-type': 'application/json' },
            status: 401,
          }),
        serviceJwt: 'expired-agenthub-jwt',
      },
      now: () => now,
      resourceRepository,
      store,
      triggeredBy: 'agenthub-outbox-worker',
      workspaceIds: ['ws-agenthub-worker-401'],
    });
    const outboxItems = await resourceRepository.list('ws-agenthub-worker-401', 'workflow_outbox_items');
    const runs = await resourceRepository.list('ws-agenthub-worker-401', 'agent_runtime_runs');
    const workerRuns = await resourceRepository.list('ws-agenthub-worker-401', 'workflow_outbox_worker_runs');

    expect(result.outboxProcessedCount).toBe(1);
    expect(outboxItems[0]).toMatchObject({
      attempts: 1,
      blockedReason: {
        code: 'max_attempts_exceeded',
        operatorAction: 'Repair AgentHub credentials or permissions, then replay this outbox item.',
      },
      deadLetteredAt: now,
      lastErrorMessage: 'AgentHub execution request failed with HTTP 401.',
      status: 'dead_letter',
    });
    expect(runs[0]).toMatchObject({
      completedAt: now,
      error: 'AgentHub execution request failed with HTTP 401.',
      inputRefs: expect.arrayContaining(['agenthub-http-status:401', 'agenthub-retryable:false']),
      status: 'failed',
    });
    expect(workerRuns[0]).toMatchObject({
      deadLetterCount: 1,
      failedCount: 1,
      status: 'completed_with_errors',
      triggeredBy: 'agenthub-outbox-worker',
    });
  });

  it('processes due workflow outbox items and due connector jobs across workspaces', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const endpoint = await startProjectEndpoint();
    const now = '2026-05-21T16:00:00.000Z';
    const firstSnapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const firstAction = firstSnapshot.actions.find((item) => item.id === 'action-3') ?? firstSnapshot.actions[0];
    const secondSnapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const idea = secondSnapshot.ideas.find((item) => item.id === 'idea-roi') ?? secondSnapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'generic'));
    const dueJob = buildProjectManagementConnectorJob(request);
    const futureJob = {
      ...dueJob,
      id: `${dueJob.id}-future`,
      requestId: `${dueJob.requestId}-future`,
      nextRunAt: '2026-05-21T17:00:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-outbox': {
          ...firstSnapshot,
          workflowOutboxItems: [
            createActionApprovalOutboxItem(firstAction, 'channel-admin', 'approve', '2026-05-21T15:10:00.000Z'),
          ],
        },
        'ws-connectors': {
          ...secondSnapshot,
          connectorJobs: {
            'idea-roi:generic': dueJob,
            'idea-roi:generic:future': futureJob,
          },
          connectorRequests: {
            'idea-roi:generic': request,
            'idea-roi:generic:future': {
              ...request,
              id: futureJob.requestId,
            },
          },
        },
      },
      now: () => now,
    });

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      genericConnector: {
        endpointUrl: endpoint.endpointUrl,
      },
      now: () => now,
      triggeredBy: 'automation-worker',
    });
    const outboxSnapshot = await store.getSnapshot('ws-outbox');
    const connectorSnapshot = await store.getSnapshot('ws-connectors');

    expect(result).toMatchObject({
      workspaceCount: 2,
      outboxProcessedCount: 1,
      connectorProcessedCount: 1,
      connectorSucceededCount: 1,
    });
    expect(outboxSnapshot.workflowOutboxItems[0].status).toBe('succeeded');
    expect(outboxSnapshot.workflowOutboxWorkerRuns[0]).toMatchObject({
      triggeredBy: 'automation-worker',
      processedCount: 1,
    });
    expect(outboxSnapshot.backendWorkerCycles[0]).toMatchObject({
      id: result.id,
      workspaceCount: 2,
      outboxProcessedCount: 1,
      connectorProcessedCount: 1,
    });
    expect(endpoint.received).toHaveLength(1);
    expect(connectorSnapshot.connectorJobs['idea-roi:generic']).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'worker-remote-project',
        requestedBy: 'automation-worker',
      },
    });
    expect(connectorSnapshot.connectorJobs['idea-roi:generic:future']).toMatchObject({
      status: 'queued',
      nextRunAt: '2026-05-21T17:00:00.000Z',
    });
    expect(connectorSnapshot.handoffStatuses['idea-roi:generic']).toBe('sent');
    expect(connectorSnapshot.ideas.find((item) => item.id === 'idea-roi')).toMatchObject({
      status: 'In Production',
    });
    expect(connectorSnapshot.auditEvents[0]).toMatchObject({
      action: 'connector.job_succeeded',
      targetId: dueJob.id,
    });
    expect(connectorSnapshot.backendWorkerCycles[0]).toMatchObject({
      id: result.id,
      connectorSucceededCount: 1,
    });
  });

  it('materializes approved project handoff outbox items into connector jobs and runs them in the same cycle', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const endpoint = await startProjectEndpoint();
    const now = '2026-05-21T16:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const projectHandoffOutboxItem = createProjectHandoffOutboxItem(
      projectPackage,
      'generic',
      '2026-05-21T15:10:00.000Z',
    );
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-handoff-outbox': {
          ...snapshot,
          projectStatuses: {
            [idea.id]: 'approved',
          },
          workflowOutboxItems: [projectHandoffOutboxItem],
        },
      },
      now: () => now,
    });

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      genericConnector: {
        endpointUrl: endpoint.endpointUrl,
      },
      now: () => now,
      triggeredBy: 'automation-worker',
    });
    const reloaded = await store.getSnapshot('ws-handoff-outbox');

    expect(result).toMatchObject({
      outboxProcessedCount: 1,
      connectorProcessedCount: 1,
      connectorSucceededCount: 1,
    });
    expect(endpoint.received).toHaveLength(1);
    expect(reloaded.workflowOutboxItems[0]).toMatchObject({
      kind: 'project_handoff',
      status: 'succeeded',
    });
    expect(reloaded.connectorRequests['idea-roi:generic']).toMatchObject({
      targetSystem: 'generic',
      body: {
        project: {
          key: 'pip-idea-roi',
          name: '行业化 ROI 证明材料',
        },
      },
    });
    expect(reloaded.connectorJobs['idea-roi:generic']).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'worker-remote-project',
      },
    });
    expect(reloaded.handoffStatuses['idea-roi:generic']).toBe('sent');
    expect(reloaded.ideas.find((item) => item.id === 'idea-roi')).toMatchObject({
      status: 'In Production',
    });
    expect(reloaded.backendWorkerCycles[0]).toMatchObject({
      id: result.id,
      outboxProcessedCount: 1,
      connectorProcessedCount: 1,
    });
  });

  it('processes due Plane connector jobs in backend worker cycles', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const endpoint = await startPlaneEndpoint();
    const now = '2026-05-21T16:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage));
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'plane'));
    const job = buildProjectManagementConnectorJob(request);
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-plane-worker': {
          ...snapshot,
          connectorJobs: {
            'idea-roi:plane': job,
          },
          connectorRequests: {
            'idea-roi:plane': request,
          },
        },
      },
      now: () => now,
    });

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      planeConnector: {
        baseUrl: endpoint.baseUrl,
        workspaceSlug: 'acme',
        apiKey: 'plane-token',
      },
      now: () => now,
      triggeredBy: 'automation-worker',
    });
    const reloaded = await store.getSnapshot('ws-plane-worker');

    expect(result).toMatchObject({
      connectorProcessedCount: 1,
      connectorSucceededCount: 1,
    });
    expect(endpoint.received.map((item) => item.url)).toContain('/api/v1/workspaces/acme/projects/');
    expect(reloaded.connectorJobs['idea-roi:plane']).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'worker-plane-project',
      },
    });
    expect(reloaded.handoffStatuses['idea-roi:plane']).toBe('sent');
    expect(reloaded.ideas.find((item) => item.id === 'idea-roi')).toMatchObject({
      status: 'In Production',
    });
  });

  it('processes due Jira connector jobs in backend worker cycles', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const now = '2026-05-25T10:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T09:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage));
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'jira'));
    const job = buildProjectManagementConnectorJob(request);
    const jiraCalls: Array<{ url: string; body?: unknown }> = [];
    let createdIndex = 0;
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-jira-worker': {
          ...snapshot,
          connectorJobs: {
            'idea-roi:jira': job,
          },
          connectorRequests: {
            'idea-roi:jira': request,
          },
        },
      },
      now: () => now,
    });

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      jiraConnector: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fetchFn: async (input, init) => {
          const url = String(input);
          jiraCalls.push({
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
      now: () => now,
      triggeredBy: 'automation-worker',
    });
    const reloaded = await store.getSnapshot('ws-jira-worker');

    expect(result).toMatchObject({
      connectorProcessedCount: 1,
      connectorSucceededCount: 1,
    });
    expect(jiraCalls.map((item) => item.url)).toContain(
      'https://acme.atlassian.net/rest/api/3/issue/createmeta?projectKeys=COPS&expand=projects.issuetypes.fields',
    );
    expect(jiraCalls.some((item) => item.url === 'https://acme.atlassian.net/rest/api/3/issue')).toBe(true);
    expect(reloaded.connectorJobs['idea-roi:jira']).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalProjectId: 'COPS-1',
      },
    });
    expect(reloaded.handoffStatuses['idea-roi:jira']).toBe('sent');
    expect(reloaded.ideas.find((item) => item.id === 'idea-roi')).toMatchObject({
      status: 'In Production',
    });
  });

  it('resumes failed Jira connector jobs from partial receipts in backend worker cycles', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const now = '2026-05-25T10:30:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T09:30:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage));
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
      submittedAt: '2026-05-25T10:25:00.000Z',
      targetSystem: 'jira' as const,
    };
    const jiraCalls: Array<{ body?: { fields?: { summary?: string } }; url: string }> = [];
    let createdIndex = 20;
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-jira-worker-resume': {
          ...snapshot,
          connectorJobs: {
            'idea-roi:jira': {
              ...job,
              attempt: 1,
              nextRunAt: '2026-05-25T10:29:00.000Z',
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
      now: () => now,
    });

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      jiraConnector: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fetchFn: async (input, init) => {
          jiraCalls.push({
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
      now: () => now,
      triggeredBy: 'automation-worker',
    });
    const reloaded = await store.getSnapshot('ws-jira-worker-resume');
    const issueCreateCalls = jiraCalls.filter((call) => call.url.endsWith('/issue'));

    expect(result).toMatchObject({
      connectorProcessedCount: 1,
      connectorSucceededCount: 1,
    });
    expect(reloaded.connectorJobs['idea-roi:jira']).toMatchObject({
      status: 'succeeded',
      receipt: {
        externalItemIds: expect.arrayContaining([
          {
            externalId: 'COPS-2',
            externalKey: existingItem.externalKey,
          },
        ]),
        externalProjectId: 'COPS-1',
      },
    });
    expect(issueCreateCalls).toHaveLength(request.body.items.length - 1);
    expect(issueCreateCalls.map((call) => call.body?.fields?.summary)).not.toContain(existingItem.title);
  });

  it('applies agent runtime side effects for successful agent_run outbox items', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const now = '2026-05-21T16:30:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T15:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const runningWorkOrder = {
      ...buildProductionPipeline(projectPackage).workstreams[0].tasks[0],
    };
    const workOrder = buildProductionWorkOrders(buildProductionPipeline(projectPackage))[0];
    const startedWorkOrder = {
      ...workOrder,
      status: 'running' as const,
      startedAt: '2026-05-21T16:00:00.000Z',
    };
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-agent-run': {
          ...snapshot,
          projectStatuses: {
            [idea.id]: 'approved',
          },
          workOrderOverrides: {
            [startedWorkOrder.id]: startedWorkOrder,
          },
          workflowOutboxItems: [createAgentRunOutboxItem(startedWorkOrder, '2026-05-21T16:00:00.000Z')],
        },
      },
      now: () => now,
    });

    expect(runningWorkOrder.id).toBeDefined();

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      now: () => now,
      triggeredBy: 'agent-runtime-worker',
    });
    const reloaded = await store.getSnapshot('ws-agent-run');

    expect(result.outboxProcessedCount).toBe(1);
    expect(reloaded.workflowOutboxItems[0]).toMatchObject({
      kind: 'agent_run',
      status: 'succeeded',
    });
    expect(reloaded.workOrderOverrides[startedWorkOrder.id]).toMatchObject({
      status: 'completed',
      completedAt: now,
    });
    expect(reloaded.auditEvents[0]).toMatchObject({
      action: 'work_order.completed',
      actor: 'agent-runtime-worker',
      targetId: startedWorkOrder.id,
    });
  });

  it('materializes agent runtime runs for successful research playbook task outbox items', async () => {
    const { runCognitiveOsBackendWorkerCycle } = await import('./backendWorker');
    const now = '2026-05-24T09:00:00.000Z';
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0];
    const queued = applyResearchPlaybookTaskActionQueue({
      actions: snapshot.actions,
      actor: 'AI 研究员',
      idea,
      now: '2026-05-24T08:40:00.000Z',
      task,
    });
    const action = queued.patch.actions.find((item) => item.id === `action-${task.id}`)!;
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-research-task-agent-run': {
          ...snapshot,
          actions: [action, ...snapshot.actions],
          workflowOutboxItems: queued.outboxItems,
        },
      },
      now: () => now,
    });

    const result = await runCognitiveOsBackendWorkerCycle({
      store,
      now: () => now,
      triggeredBy: 'agent-runtime-worker',
    });
    const reloaded = await store.getSnapshot('ws-research-task-agent-run');

    expect(result.outboxProcessedCount).toBe(1);
    expect(reloaded.workflowOutboxItems[0]).toMatchObject({
      kind: 'agent_run',
      sourceId: action.id,
      sourceType: 'ActionItem',
      status: 'succeeded',
    });
    expect(reloaded.agentRuntimeRuns[0]).toMatchObject({
      actor: 'AI 研究员',
      ideaId: idea.id,
      inputRefs: expect.arrayContaining([
        `idea:${idea.id}`,
        `idea-research-dossier:${dossier.id}`,
        `research-task:${task.id}`,
        'research-playbook:business-feasibility-deep-dive',
      ]),
      outputRefs: task.outputRefs,
      status: 'succeeded',
      taskKind: 'idea_research',
    });
    expect(reloaded.agentRuntimeRuns[0].id).toContain(`agent-run-research-playbook-task-${task.id}`);
    expect(reloaded.agentRuntimeRuns[0]).toMatchObject({
      outputSummary: expect.stringContaining(task.title),
      researchArtifacts: [
        expect.objectContaining({
          confidence: expect.any(Number),
          evidenceRefs: expect.arrayContaining([`idea:${idea.id}`]),
          findings: expect.arrayContaining([expect.stringContaining(task.title)]),
          nextActions: expect.arrayContaining([expect.stringContaining('人工')]),
          playbookId: 'business-feasibility-deep-dive',
          skillId: task.skillId,
          taskId: task.id,
          title: task.title,
        }),
      ],
    });
    expect(reloaded.actions.find((item) => item.id === action.id)).toMatchObject({
      status: 'Completed',
    });
    expect(reloaded.auditEvents[0]).toMatchObject({
      action: 'research_playbook_task.action_completed',
      actor: 'agent-runtime-worker',
      targetId: action.id,
      targetType: 'ActionItem',
    });
  });
});
