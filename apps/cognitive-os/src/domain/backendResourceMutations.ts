import type { CognitiveOsBackendResourceApi } from './backendApi';
import type { ChannelCreationResult } from './channelCreation';
import type {
  ChannelLifecycleMutationResult,
  InactiveChannelArchiveResult,
} from './channelLifecycle';
import type {
  CreateChannelExternalInformationSourceResult,
  QueueExternalScanJobResult,
} from './externalSourceGovernance';
import type {
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorRequest,
} from './types';

export type BackendResourceMutationApi = Pick<CognitiveOsBackendResourceApi, 'patchResource' | 'upsertResource'>;

const persistAuditEvent = (api: BackendResourceMutationApi, event: ChannelCreationResult['auditEvent']) =>
  api.upsertResource('audit_events', event, event.id);

export async function persistChannelCreationResources(
  api: BackendResourceMutationApi,
  result: ChannelCreationResult,
) {
  await api.upsertResource('channels', result.channel, result.channel.id);
  await api.upsertResource('channel_members', result.adminMember, result.adminMember.id);
  await api.upsertResource('channel_messages', result.message, result.message.id);
  await persistAuditEvent(api, result.auditEvent);
}

export async function persistChannelLifecycleMutationResources(
  api: BackendResourceMutationApi,
  result: ChannelLifecycleMutationResult,
) {
  await api.patchResource('channels', result.channel.id, {
    status: result.channel.status,
  });
  await persistAuditEvent(api, result.auditEvent);
}

export async function persistInactiveChannelArchiveResources(
  api: BackendResourceMutationApi,
  result: InactiveChannelArchiveResult,
) {
  const archivedChannelIds = new Set(result.archivedChannelIds);
  const archivedChannels = result.channels.filter((channel) => archivedChannelIds.has(channel.id));

  await Promise.all(
    archivedChannels.map((channel) =>
      api.patchResource('channels', channel.id, {
        status: channel.status,
      }),
    ),
  );
  await Promise.all(result.auditEvents.map((event) => persistAuditEvent(api, event)));
}

export async function persistExternalInformationSourceResources(
  api: BackendResourceMutationApi,
  result: CreateChannelExternalInformationSourceResult,
) {
  await api.upsertResource('external_information_sources', result.source, result.source.id);
  await persistAuditEvent(api, result.auditEvent);
}

export async function persistExternalScanJobResources(
  api: BackendResourceMutationApi,
  result: QueueExternalScanJobResult,
) {
  await api.upsertResource('external_scanner_jobs', result.job, result.job.id);
  await persistAuditEvent(api, result.auditEvent);
}

export const persistConnectorConfigResource = (
  api: BackendResourceMutationApi,
  config: ProjectManagementConnectorConfig,
) => api.upsertResource('connector_configs', config, config.targetSystem);

export async function persistConnectorJobQueueResources(
  api: BackendResourceMutationApi,
  {
    job,
    request,
  }: {
    job: ProjectManagementConnectorJob;
    request: ProjectManagementConnectorRequest;
  },
) {
  await api.upsertResource('connector_requests', request, request.id);
  await api.upsertResource('connector_jobs', job, job.id);
}
