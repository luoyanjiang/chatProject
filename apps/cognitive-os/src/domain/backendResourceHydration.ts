import type {
  CognitiveOsBackendResourceApi,
  CognitiveOsBackendResourceTableName,
  CognitiveOsBackendWorkerOperations,
} from './backendApi';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import type { CognitiveOsSnapshot } from './mockApi';
import type {
  ActionItem,
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
  AgentRuntimeRun,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
  KnowledgeCandidate,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
} from './types';

export interface BackendResourceHydrationInput {
  actions?: ActionItem[];
  auditEvents?: AuditEvent[];
  channels?: Channel[];
  channelMembers?: ChannelMember[];
  channelMessages?: ChannelMessage[];
  connectorConfigs?: ProjectManagementConnectorConfig[];
  connectorRequests?: ProjectManagementConnectorRequest[];
  externalInformationScanRuns?: ExternalInformationScanRun[];
  externalInformationSources?: ExternalInformationSource[];
  externalScannerJobs?: ExternalScannerJob[];
  ideas?: IdeaRecord[];
  knowledgeCandidates?: KnowledgeCandidate[];
  agentRuntimeRuns?: AgentRuntimeRun[];
  backendResourceMutationReceipts?: BackendResourceMutationBatchReceipt[];
  workerOperations?: CognitiveOsBackendWorkerOperations;
}

type BackendResourceHydrationApi = Pick<CognitiveOsBackendResourceApi, 'listResources' | 'listWorkerOperations'>;

const resourceStartupTables = [
  'channels',
  'channel_members',
  'channel_messages',
  'ideas',
  'actions',
  'knowledge_candidates',
  'external_information_sources',
  'external_scanner_jobs',
  'external_information_scan_runs',
  'connector_configs',
  'connector_requests',
  'backend_resource_mutation_receipts',
] as const satisfies CognitiveOsBackendResourceTableName[];

const connectorKeyFromRequest = (request: ProjectManagementConnectorRequest) => {
  const traceableIdeaId =
    request.body.documents.find((document) => document.traceability.ideaId)?.traceability.ideaId ??
    request.sourceHandoffId.match(/pip-(.+)$/)?.[1] ??
    request.body.project.key.replace(/^pip-/, '');

  return traceableIdeaId ? `${traceableIdeaId}:${request.targetSystem}` : request.id;
};

const buildConnectorRequestMap = (requests: ProjectManagementConnectorRequest[] | undefined) =>
  requests
    ? Object.fromEntries(requests.map((request) => [connectorKeyFromRequest(request), request]))
    : undefined;

const buildConnectorJobMap = ({
  jobs,
  requests,
}: {
  jobs?: ProjectManagementConnectorJob[];
  requests?: ProjectManagementConnectorRequest[];
}) => {
  if (!jobs) {
    return undefined;
  }

  const requestKeyById = new Map(requests?.map((request) => [request.id, connectorKeyFromRequest(request)]) ?? []);

  return Object.fromEntries(jobs.map((job) => [requestKeyById.get(job.requestId) ?? job.id, job]));
};

const buildConnectorConfigMap = (
  snapshot: CognitiveOsSnapshot,
  configs: ProjectManagementConnectorConfig[] | undefined,
) =>
  configs
    ? {
        ...snapshot.connectorConfigs,
        ...(Object.fromEntries(configs.map((config) => [config.targetSystem, config])) as Record<
          ProjectManagementTargetSystem,
          ProjectManagementConnectorConfig
        >),
      }
    : snapshot.connectorConfigs;

export async function loadBackendResourceHydrationInput(
  api: BackendResourceHydrationApi,
): Promise<BackendResourceHydrationInput> {
  const [resourceRows, workerOperations] = await Promise.all([
    Promise.all(resourceStartupTables.map((tableName) => api.listResources(tableName))),
    api.listWorkerOperations(),
  ]);
  const [
    channels,
    channelMembers,
    channelMessages,
    ideas,
    actions,
    knowledgeCandidates,
    externalInformationSources,
    externalScannerJobs,
    externalInformationScanRuns,
    connectorConfigs,
    connectorRequests,
    backendResourceMutationReceipts,
  ] = resourceRows as [
    Channel[],
    ChannelMember[],
    ChannelMessage[],
    IdeaRecord[],
    ActionItem[],
    KnowledgeCandidate[],
    ExternalInformationSource[],
    ExternalScannerJob[],
    ExternalInformationScanRun[],
    ProjectManagementConnectorConfig[],
    ProjectManagementConnectorRequest[],
    BackendResourceMutationBatchReceipt[],
  ];

  return {
    actions,
    channels,
    channelMembers,
    channelMessages,
    connectorConfigs,
    connectorRequests,
    externalInformationScanRuns,
    externalInformationSources,
    externalScannerJobs,
    ideas,
    knowledgeCandidates,
    backendResourceMutationReceipts,
    workerOperations,
  };
}

export function hydrateSnapshotWithBackendResources(
  snapshot: CognitiveOsSnapshot,
  resources: BackendResourceHydrationInput,
): CognitiveOsSnapshot {
  return {
    ...snapshot,
    actions: resources.actions ?? snapshot.actions,
    auditEvents: resources.auditEvents ?? snapshot.auditEvents,
    channels: resources.channels ?? snapshot.channels,
    channelMembers: resources.channelMembers ?? snapshot.channelMembers,
    channelMessages: resources.channelMessages ?? snapshot.channelMessages,
    connectorConfigs: buildConnectorConfigMap(snapshot, resources.connectorConfigs),
    connectorRequests: buildConnectorRequestMap(resources.connectorRequests) ?? snapshot.connectorRequests,
    externalInformationScanRuns: resources.externalInformationScanRuns ?? snapshot.externalInformationScanRuns,
    externalInformationSources: resources.externalInformationSources ?? snapshot.externalInformationSources,
    externalScannerJobs: resources.externalScannerJobs ?? snapshot.externalScannerJobs,
    ideas: resources.ideas ?? snapshot.ideas,
    knowledgeCandidates: resources.knowledgeCandidates ?? snapshot.knowledgeCandidates,
    agentRuntimeRuns:
      resources.agentRuntimeRuns ?? resources.workerOperations?.agentRuntimeRuns ?? snapshot.agentRuntimeRuns,
    backendWorkerCycles: resources.workerOperations?.backendWorkerCycles ?? snapshot.backendWorkerCycles,
    connectorJobs:
      buildConnectorJobMap({
        jobs: resources.workerOperations?.connectorJobs,
        requests: resources.connectorRequests,
      }) ?? snapshot.connectorJobs,
    workflowOutboxItems: resources.workerOperations?.workflowOutboxItems ?? snapshot.workflowOutboxItems,
    workflowOutboxWorkerRuns:
      resources.workerOperations?.workflowOutboxWorkerRuns ?? snapshot.workflowOutboxWorkerRuns,
    backendResourceMutationReceipts:
      resources.backendResourceMutationReceipts ??
      resources.workerOperations?.backendResourceMutationReceipts ??
      snapshot.backendResourceMutationReceipts,
  };
}
