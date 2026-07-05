import type {
  CognitiveOsBackendInnovationOperations,
  CognitiveOsBackendResourceApi,
  CognitiveOsBackendResourceTableName,
  CognitiveOsBackendWorkerOperations,
} from './backendApi';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import {
  migrateChannelCanvasSourceRefs,
  stripLegacyChannelCanvasHostedRefsFromBlock,
} from './channelCanvasSourceRefMigration';
import {
  stampChannelCanvasBlockNoteFormat,
  stampChannelCanvasVersionSnapshotNoteFormats,
} from './channelCanvasNoteFormatMigration';
import { migrateChannelCanvasBlockTableMetadata } from './channelCanvasTableMetadataMigration';
import type { EnterpriseRoleBinding } from './enterpriseAccess';
import {
  mergeAgentModelProviderCatalog,
  mergeAgentModelServiceCredentials,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelServiceCredential,
} from './agentModelSettings';
import type { CognitiveOsSnapshot } from './mockApi';
import type {
  ActionItem,
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelHuddleNote,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelSection,
  ChannelThread,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  AgentMemoryRecord,
  AgentRuntimeRun,
  AgentSkillDefinition,
  CognitiveDiff,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  IdeaRecord,
  KnowledgeInteractionRecord,
  KnowledgeCandidate,
  ManagedAgentDefinition,
  Opportunity,
  ProductionWorkOrder,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
  Signal,
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
} from './types';

export interface BackendResourceHydrationInput {
  actions?: ActionItem[];
  auditEvents?: AuditEvent[];
  channels?: Channel[];
  channelSections?: ChannelSection[];
  channelThreads?: ChannelThread[];
  channelDiscussions?: ChannelDiscussion[];
  channelPinnedItems?: ChannelPinnedItem[];
  channelCanvases?: ChannelCanvas[];
  channelCanvasBlocks?: ChannelCanvasBlock[];
  channelLists?: ChannelList[];
  channelListItems?: ChannelListItem[];
  channelHuddleNotes?: ChannelHuddleNote[];
  channelMembers?: ChannelMember[];
  channelMessages?: ChannelMessage[];
  cognitiveDiffs?: CognitiveDiff[];
  connectorConfigs?: ProjectManagementConnectorConfig[];
  connectorRequests?: ProjectManagementConnectorRequest[];
  connectorRemediationRecords?: ConnectorRemediationRecord[];
  externalInformationScanRuns?: ExternalInformationScanRun[];
  externalInformationSources?: ExternalInformationSource[];
  externalScannerJobs?: ExternalScannerJob[];
  ideas?: IdeaRecord[];
  knowledgeInteractionRecords?: KnowledgeInteractionRecord[];
  knowledgeCandidates?: KnowledgeCandidate[];
  opportunities?: Opportunity[];
  productionWorkOrders?: ProductionWorkOrder[];
  signals?: Signal[];
  agentSkills?: AgentSkillDefinition[];
  agentMemories?: AgentMemoryRecord[];
  agentRuntimeRuns?: AgentRuntimeRun[];
  connectorWorkerRuns?: ConnectorWorkerRun[];
  agentModelProviders?: AgentModelProviderCatalogItem[];
  agentModelRoutes?: AgentModelRoute[];
  managedAgents?: ManagedAgentDefinition[];
  serviceCredentials?: AgentModelServiceCredential[];
  roleBindings?: EnterpriseRoleBinding[];
  backendResourceMutationReceipts?: BackendResourceMutationBatchReceipt[];
  notificationDeliveryIntents?: SignalHubNotificationDeliveryIntent[];
  notificationDeliveryReceipts?: SignalHubNotificationDeliveryReceipt[];
  innovationOperations?: CognitiveOsBackendInnovationOperations;
  workerOperations?: CognitiveOsBackendWorkerOperations;
}

type BackendResourceHydrationApi = Pick<
  CognitiveOsBackendResourceApi,
  'listInnovationOperations' | 'listResources' | 'listWorkerOperations'
>;

const resourceStartupTables = [
  'channels',
  'channel_sections',
  'channel_threads',
  'channel_discussions',
  'channel_pinned_items',
  'channel_canvases',
  'channel_canvas_blocks',
  'channel_lists',
  'channel_list_items',
  'channel_huddle_notes',
  'channel_members',
  'channel_messages',
  'cognitive_diffs',
  'signals',
  'opportunities',
  'ideas',
  'actions',
  'knowledge_interaction_records',
  'knowledge_candidates',
  'external_information_sources',
  'external_scanner_jobs',
  'external_information_scan_runs',
  'connector_configs',
  'connector_requests',
  'connector_remediation_records',
  'agent_model_providers',
  'agent_model_routes',
  'agent_skills',
  'agent_memories',
  'managed_agents',
  'service_credentials',
  'role_bindings',
  'backend_resource_mutation_receipts',
  'notification_delivery_intents',
  'notification_delivery_receipts',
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
  const [resourceRows, workerOperations, innovationOperations] = await Promise.all([
    Promise.all(resourceStartupTables.map((tableName) => api.listResources(tableName))),
    api.listWorkerOperations(),
    api.listInnovationOperations(),
  ]);
  const [
    channels,
    channelSections,
    channelThreads,
    channelDiscussions,
    channelPinnedItems,
    channelCanvases,
    channelCanvasBlocks,
    channelLists,
    channelListItems,
    channelHuddleNotes,
    channelMembers,
    channelMessages,
    cognitiveDiffs,
    signals,
    opportunities,
    ideas,
    actions,
    knowledgeInteractionRecords,
    knowledgeCandidates,
    externalInformationSources,
    externalScannerJobs,
    externalInformationScanRuns,
    connectorConfigs,
    connectorRequests,
    connectorRemediationRecords,
    agentModelProviders,
    agentModelRoutes,
    agentSkills,
    agentMemories,
    managedAgents,
    serviceCredentials,
    roleBindings,
    backendResourceMutationReceipts,
    notificationDeliveryIntents,
    notificationDeliveryReceipts,
  ] = resourceRows as [
    Channel[],
    ChannelSection[],
    ChannelThread[],
    ChannelDiscussion[],
    ChannelPinnedItem[],
    ChannelCanvas[],
    ChannelCanvasBlock[],
    ChannelList[],
    ChannelListItem[],
    ChannelHuddleNote[],
    ChannelMember[],
    ChannelMessage[],
    CognitiveDiff[],
    Signal[],
    Opportunity[],
    IdeaRecord[],
    ActionItem[],
    KnowledgeInteractionRecord[],
    KnowledgeCandidate[],
    ExternalInformationSource[],
    ExternalScannerJob[],
    ExternalInformationScanRun[],
    ProjectManagementConnectorConfig[],
    ProjectManagementConnectorRequest[],
    ConnectorRemediationRecord[],
    AgentModelProviderCatalogItem[],
    AgentModelRoute[],
    AgentSkillDefinition[],
    AgentMemoryRecord[],
    ManagedAgentDefinition[],
    AgentModelServiceCredential[],
    EnterpriseRoleBinding[],
    BackendResourceMutationBatchReceipt[],
    SignalHubNotificationDeliveryIntent[],
    SignalHubNotificationDeliveryReceipt[],
  ];

  return {
    actions,
    channels,
    channelSections,
    channelThreads,
    channelDiscussions,
    channelPinnedItems,
    channelCanvases,
    channelCanvasBlocks,
    channelLists,
    channelListItems,
    channelHuddleNotes,
    channelMembers,
    channelMessages,
    cognitiveDiffs,
    connectorConfigs,
    connectorRequests,
    connectorRemediationRecords,
    agentModelProviders,
    agentModelRoutes,
    agentSkills,
    agentMemories,
    managedAgents,
    serviceCredentials,
    roleBindings,
    externalInformationScanRuns,
    externalInformationSources,
    externalScannerJobs,
    ideas,
    knowledgeInteractionRecords,
    knowledgeCandidates,
    opportunities,
    signals,
    backendResourceMutationReceipts,
    notificationDeliveryIntents,
    notificationDeliveryReceipts,
    innovationOperations,
    workerOperations,
  };
}

export function hydrateSnapshotWithBackendResources(
  snapshot: CognitiveOsSnapshot,
  resources: BackendResourceHydrationInput,
): CognitiveOsSnapshot {
  const hydratedProductionWorkOrders =
    resources.productionWorkOrders ?? resources.workerOperations?.productionWorkOrders;

  return {
    ...snapshot,
    actions: resources.actions ?? snapshot.actions,
    auditEvents: resources.auditEvents ?? resources.workerOperations?.auditEvents ?? snapshot.auditEvents,
    channels: resources.channels ?? snapshot.channels,
    channelSections: resources.channelSections ?? snapshot.channelSections,
    channelThreads: resources.channelThreads ?? snapshot.channelThreads,
    channelDiscussions: resources.channelDiscussions ?? snapshot.channelDiscussions,
    channelPinnedItems: resources.channelPinnedItems ?? snapshot.channelPinnedItems,
    channelCanvases: (resources.channelCanvases ?? snapshot.channelCanvases)
      .map(migrateChannelCanvasSourceRefs)
      .map(stampChannelCanvasVersionSnapshotNoteFormats),
    channelCanvasBlocks: (resources.channelCanvasBlocks ?? snapshot.channelCanvasBlocks)
      .map(stripLegacyChannelCanvasHostedRefsFromBlock)
      .map(stampChannelCanvasBlockNoteFormat)
      .map(migrateChannelCanvasBlockTableMetadata),
    channelLists: resources.channelLists ?? snapshot.channelLists,
    channelListItems: resources.channelListItems ?? snapshot.channelListItems,
    channelHuddleNotes: resources.channelHuddleNotes ?? snapshot.channelHuddleNotes,
    channelMembers: resources.channelMembers ?? snapshot.channelMembers,
    channelMessages: resources.channelMessages ?? snapshot.channelMessages,
    cognitiveDiffs: resources.cognitiveDiffs ?? snapshot.cognitiveDiffs,
    connectorConfigs: buildConnectorConfigMap(snapshot, resources.connectorConfigs),
    connectorRequests: buildConnectorRequestMap(resources.connectorRequests) ?? snapshot.connectorRequests,
    connectorRemediationRecords:
      resources.connectorRemediationRecords ??
      resources.workerOperations?.connectorRemediationRecords ??
      snapshot.connectorRemediationRecords,
    agentModelProviders: mergeAgentModelProviderCatalog(
      resources.agentModelProviders ?? snapshot.agentModelProviders,
      snapshot.agentModelProviders,
    ),
    agentModelRoutes: resources.agentModelRoutes ?? snapshot.agentModelRoutes,
    agentSkills: resources.agentSkills ?? snapshot.agentSkills,
    agentMemories: resources.agentMemories ?? snapshot.agentMemories,
    managedAgents: resources.managedAgents ?? snapshot.managedAgents,
    serviceCredentials: mergeAgentModelServiceCredentials(
      resources.serviceCredentials ?? snapshot.serviceCredentials,
      snapshot.serviceCredentials,
    ),
    roleBindings: resources.roleBindings ?? snapshot.roleBindings,
    externalInformationScanRuns: resources.externalInformationScanRuns ?? snapshot.externalInformationScanRuns,
    externalInformationSources: resources.externalInformationSources ?? snapshot.externalInformationSources,
    externalScannerJobs: resources.externalScannerJobs ?? snapshot.externalScannerJobs,
    ideas: resources.ideas ?? snapshot.ideas,
    knowledgeInteractionRecords: resources.knowledgeInteractionRecords ?? snapshot.knowledgeInteractionRecords,
    knowledgeCandidates: resources.knowledgeCandidates ?? snapshot.knowledgeCandidates,
    opportunities: resources.opportunities ?? snapshot.opportunities,
    workOrderOverrides: hydratedProductionWorkOrders
      ? Object.fromEntries(hydratedProductionWorkOrders.map((workOrder) => [workOrder.id, workOrder]))
      : snapshot.workOrderOverrides,
    signals: resources.signals ?? snapshot.signals,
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
    connectorWorkerRuns:
      resources.connectorWorkerRuns ??
      resources.workerOperations?.connectorWorkerRuns ??
      snapshot.connectorWorkerRuns,
    backendResourceMutationReceipts:
      resources.backendResourceMutationReceipts ??
      resources.workerOperations?.backendResourceMutationReceipts ??
      snapshot.backendResourceMutationReceipts,
    notificationDeliveryIntents: resources.notificationDeliveryIntents ?? snapshot.notificationDeliveryIntents,
    notificationDeliveryReceipts: resources.notificationDeliveryReceipts ?? snapshot.notificationDeliveryReceipts,
  };
}
