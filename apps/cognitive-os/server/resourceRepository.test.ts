import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
} from '../src/domain/selectors';
import { MemoryWorkspaceStore } from './workspaceStore';
import {
  SnapshotResourceRepository,
  buildResourceDatabaseFromSnapshot,
  resourceTableNames,
} from './resourceRepository';
import type { AgentRuntimeRun } from '../src/domain/types';
import type { EnterpriseRoleBinding } from '../src/domain/enterpriseAccess';

describe('resource repository', () => {
  it('projects a workspace snapshot into normalized backend resource tables', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const database = buildResourceDatabaseFromSnapshot({
      snapshot,
      workspaceId: 'ws-resources',
      now: '2026-05-21T12:05:00.000Z',
    });

    expect(database.schemaVersion).toBe('cognitive-os.resource-db.v1');
    expect(database.workspaceId).toBe('ws-resources');
    expect(database.tables.channels.order).toContain('channel-sales');
    expect(resourceTableNames).toEqual(
      expect.arrayContaining(['channel_sections', 'channel_threads', 'channel_discussions', 'channel_pinned_items']),
    );
    expect(Object.keys(database.tables)).toEqual(expect.arrayContaining([...resourceTableNames]));
    expect(database.tables.ideas.order).toContain('idea-roi');
    expect(database.tables.project_initiation_packages.order).toContain('pip-idea-roi');
    expect(database.tables.external_information_sources.order).toContain('source-budget-report');
    expect(database.tables.agent_runtime_runs.order).toEqual([]);
    expect(database.tables.agent_traces.order).toEqual([]);
    expect(database.tables.connector_configs.order).toEqual(['generic', 'plane', 'linear', 'jira', 'feishu']);
    expect(database.tables.workflow_outbox_items.order).toEqual([]);
    expect(database.tables.role_bindings.order).toEqual([]);
  });

  it('projects agent runtime runs into read-only agent trace tables', () => {
    const agentRun: AgentRuntimeRun = {
      id: 'agent-run-daily_summary-channel-sales-2026-05-21T12-10-00-000Z',
      actor: 'AI 讨论主持',
      approvalStatus: 'not_required',
      auditEventId: 'audit-agent-run-daily-summary',
      channelId: 'channel-sales',
      completedAt: '2026-05-21T12:10:15.000Z',
      inputRefs: ['channel:channel-sales'],
      outputRefs: ['message:summary-card'],
      riskLevel: 'L1',
      startedAt: '2026-05-21T12:10:00.000Z',
      status: 'succeeded',
      taskKind: 'daily_summary',
    };
    const snapshot = {
      ...createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      agentRuntimeRuns: [agentRun],
    };

    const database = buildResourceDatabaseFromSnapshot({
      snapshot,
      workspaceId: 'ws-agent-traces',
      now: '2026-05-21T12:11:00.000Z',
    });

    expect(database.tables.agent_traces.order).toEqual([`trace-${agentRun.id}`]);
    expect(database.tables.agent_traces.rows[`trace-${agentRun.id}`]).toMatchObject({
      runId: agentRun.id,
      triggerType: 'daily_summary',
      policy: {
        requiresApproval: false,
      },
    });
  });

  it('reads and upserts native mutable resources through the store-backed repository', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resources': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:06:00.000Z',
    });
    const repository = new SnapshotResourceRepository(store, {
      now: () => '2026-05-21T12:06:00.000Z',
    });

    const channels = await repository.list('ws-resources', 'channels');
    const updated = await repository.upsert('ws-resources', 'channels', {
      ...channels[0],
      summary: '已升级为真实资源集合的频道。',
    });
    const deletedMember = await repository.delete('ws-resources', 'channel_members', 'member-product');
    const detail = await repository.get('ws-resources', 'channels', channels[0].id);
    const snapshot = await store.getSnapshot('ws-resources');
    const roleBinding: EnterpriseRoleBinding = {
      id: 'rb-workspace-admin',
      allowedActions: ['channel.manage'],
      principalId: 'user-admin',
      principalType: 'user',
      role: 'workspace_admin',
      scope: {
        id: 'ws-resources',
        type: 'workspace',
      },
      tenantId: 'tenant-acme',
      workspaceId: 'ws-resources',
    };
    const channelSection = {
      id: 'section-sales-focus',
      workspaceId: 'ws-resources',
      title: 'Sales focus',
      kind: 'channel_collection' as const,
      channelIds: ['channel-sales'],
      collapsedByUserIds: [],
      order: 1,
    };
    const upsertedRoleBinding = await repository.upsert('ws-resources', 'role_bindings', roleBinding);
    const upsertedChannelSection = await repository.upsert('ws-resources', 'channel_sections', channelSection);
    const roleBindings = await repository.list('ws-resources', 'role_bindings');
    const channelSections = await repository.list('ws-resources', 'channel_sections');
    const snapshotAfterRoleBinding = await store.getSnapshot('ws-resources');

    expect(updated).toMatchObject({
      id: channels[0].id,
      summary: '已升级为真实资源集合的频道。',
    });
    expect(deletedMember).toMatchObject({ id: 'member-product' });
    expect(detail).toMatchObject(updated);
    expect(snapshot.channels[0].summary).toBe('已升级为真实资源集合的频道。');
    expect(snapshot.channelMembers.some((member) => member.id === 'member-product')).toBe(false);
    expect(upsertedRoleBinding).toEqual(roleBinding);
    expect(upsertedChannelSection).toEqual(channelSection);
    expect(roleBindings).toEqual([roleBinding]);
    expect(channelSections).toEqual([channelSection]);
    expect(snapshotAfterRoleBinding.roleBindings).toEqual([roleBinding]);
    expect(snapshotAfterRoleBinding.channelSections).toEqual([channelSection]);
  });

  it('upserts connector runtime resources while keeping generated read models read-only', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage));
    const connectorRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(handoff, 'generic'),
    );
    const connectorJob = buildProjectManagementConnectorJob(connectorRequest);
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-connectors': snapshot,
      },
      now: () => '2026-05-21T12:08:00.000Z',
    });
    const repository = new SnapshotResourceRepository(store, {
      now: () => '2026-05-21T12:08:00.000Z',
    });

    await repository.upsert('ws-connectors', 'connector_configs', {
      ...snapshot.connectorConfigs.generic,
      lastValidatedAt: '2026-05-21T12:08:00.000Z',
      mode: 'live',
    });
    await repository.upsert('ws-connectors', 'connector_requests', connectorRequest);
    await repository.upsert('ws-connectors', 'connector_jobs', connectorJob);
    await expect(
      repository.upsert('ws-connectors', 'project_handoff_payloads', handoff),
    ).rejects.toThrow('read-only');

    const reloaded = await store.getSnapshot('ws-connectors');

    expect(reloaded.connectorConfigs.generic).toMatchObject({
      mode: 'live',
      lastValidatedAt: '2026-05-21T12:08:00.000Z',
    });
    expect(reloaded.connectorRequests['idea-roi:generic']).toMatchObject({
      id: connectorRequest.id,
      sourceHandoffId: handoff.id,
    });
    expect(reloaded.connectorJobs['idea-roi:generic']).toMatchObject({
      id: connectorJob.id,
      requestId: connectorRequest.id,
      status: 'queued',
    });
    await expect(repository.get('ws-connectors', 'connector_jobs', connectorJob.id)).resolves.toMatchObject({
      id: connectorJob.id,
    });
  });
});
