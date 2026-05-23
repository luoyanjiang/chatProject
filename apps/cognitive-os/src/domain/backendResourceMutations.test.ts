import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { createChannelFromManagement } from './channelCreation';
import { archiveChannel, archiveInactiveChannels, restoreChannel } from './channelLifecycle';
import {
  createChannelExternalInformationSource,
  queueExternalScanJob,
} from './externalSourceGovernance';
import {
  buildProductionPipeline,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
} from './selectors';
import {
  persistChannelCreationResources,
  persistChannelLifecycleMutationResources,
  persistConnectorConfigResource,
  persistConnectorJobQueueResources,
  persistExternalInformationSourceResources,
  persistExternalScanJobResources,
  persistInactiveChannelArchiveResources,
  type BackendResourceMutationApi,
} from './backendResourceMutations';
import type { CognitiveOsBackendResourceTableName } from './backendApi';

const createRecordingApi = () => {
  const calls: Array<{
    method: 'patch' | 'upsert';
    resourceId?: string;
    row?: unknown;
    tableName: CognitiveOsBackendResourceTableName;
  }> = [];
  const api: BackendResourceMutationApi = {
    patchResource: async <Row = unknown>(tableName: CognitiveOsBackendResourceTableName, resourceId: string, patch: Partial<Row>) => {
      calls.push({ method: 'patch', tableName, resourceId, row: patch });
      return {
        id: resourceId,
        ...patch,
      } as Row;
    },
    upsertResource: async <Row = unknown>(tableName: CognitiveOsBackendResourceTableName, row: Row, resourceId?: string) => {
      calls.push({ method: 'upsert', tableName, resourceId, row });
      return row;
    },
  };

  return { api, calls };
};

describe('backend resource mutations', () => {
  it('persists channel creation output as normalized resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const result = createChannelFromManagement({
      actorId: 'member-sales-owner',
      actorName: '销售负责人',
      existingChannels: snapshot.channels,
      group: 'domain',
      name: '增长实验',
      now: '2026-05-21T12:10:00.000Z',
    });
    const { api, calls } = createRecordingApi();

    await persistChannelCreationResources(api, result);

    expect(calls.map((call) => call.tableName)).toEqual([
      'channels',
      'channel_members',
      'channel_messages',
      'audit_events',
    ]);
    expect(calls[0]).toMatchObject({ method: 'upsert', row: result.channel });
    expect(calls[1]).toMatchObject({ method: 'upsert', row: result.adminMember });
    expect(calls[2]).toMatchObject({ method: 'upsert', row: result.message });
    expect(calls[3]).toMatchObject({ method: 'upsert', row: result.auditEvent });
  });

  it('persists channel lifecycle mutations and inactive archive batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const archived = archiveChannel({
      actor: { id: 'system-admin', name: '系统管理员', role: 'system_admin' },
      channel,
      members: snapshot.channelMembers,
      now: '2026-05-21T12:20:00.000Z',
    });
    const restored = restoreChannel({
      actor: { id: 'system-admin', name: '系统管理员', role: 'system_admin' },
      channel: archived.channel,
      members: snapshot.channelMembers,
      now: '2026-05-21T12:30:00.000Z',
    });
    const inactiveArchive = archiveInactiveChannels({
      auditEvents: [],
      channels: snapshot.channels,
      messages: [],
      now: '2026-09-01T12:00:00.000Z',
    });
    const { api, calls } = createRecordingApi();

    await persistChannelLifecycleMutationResources(api, archived);
    await persistChannelLifecycleMutationResources(api, restored);
    await persistInactiveChannelArchiveResources(api, inactiveArchive);

    expect(calls[0]).toMatchObject({
      method: 'patch',
      tableName: 'channels',
      resourceId: channel.id,
      row: { status: 'Archived' },
    });
    expect(calls[1]).toMatchObject({
      method: 'upsert',
      tableName: 'audit_events',
      row: archived.auditEvent,
    });
    expect(calls[2]).toMatchObject({
      method: 'patch',
      tableName: 'channels',
      resourceId: channel.id,
      row: { status: 'Active' },
    });
    expect(calls.filter((call) => call.tableName === 'audit_events')).toHaveLength(
      2 + inactiveArchive.auditEvents.length,
    );
  });

  it('persists external source governance mutations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const sourceResult = createChannelExternalInformationSource({
      actorName: '销售负责人',
      channel,
      existingSources: snapshot.externalInformationSources,
      now: '2026-05-21T12:40:00.000Z',
    });
    const jobResult = queueExternalScanJob({
      actorName: '销售负责人',
      existingJobs: snapshot.externalScannerJobs,
      now: '2026-05-21T12:45:00.000Z',
      source: sourceResult.source,
    });
    const { api, calls } = createRecordingApi();

    await persistExternalInformationSourceResources(api, sourceResult);
    await persistExternalScanJobResources(api, jobResult);

    expect(calls.map((call) => call.tableName)).toEqual([
      'external_information_sources',
      'audit_events',
      'external_scanner_jobs',
      'audit_events',
    ]);
    expect(calls[0]).toMatchObject({ row: sourceResult.source });
    expect(calls[2]).toMatchObject({ row: jobResult.job });
  });

  it('persists connector configs and queued connector job resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const handoff = buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage));
    const request = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'generic'));
    const job = buildProjectManagementConnectorJob(request);
    const { api, calls } = createRecordingApi();

    await persistConnectorConfigResource(api, {
      ...snapshot.connectorConfigs.generic,
      lastValidatedAt: '2026-05-21T12:50:00.000Z',
      mode: 'live',
    });
    await persistConnectorJobQueueResources(api, { job, request });

    expect(calls.map((call) => call.tableName)).toEqual([
      'connector_configs',
      'connector_requests',
      'connector_jobs',
    ]);
    expect(calls[0]).toMatchObject({
      method: 'upsert',
      resourceId: 'generic',
    });
    expect(calls[1]).toMatchObject({
      method: 'upsert',
      row: request,
    });
    expect(calls[2]).toMatchObject({
      method: 'upsert',
      row: job,
    });
  });
});
