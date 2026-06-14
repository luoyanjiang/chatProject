import { buildChannelObjectIndexes } from '../src/domain/channelObjects';
import { projectBackendResources } from '../src/domain/backendResources';
import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import type { BackendResourceMutationBatchReceipt } from '../src/domain/backendResourceMutations';
import type { EnterpriseRoleBinding } from '../src/domain/enterpriseAccess';
import {
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildAgentTraceProjection,
  buildIdeaResearchDossier,
  buildProjectInitiationPackage,
  buildWorkOrderLearningEntries,
} from '../src/domain/selectors';
import type {
  ActionItem,
  AgentRuntimeRun,
  AgentTrace,
  AuditEvent,
  BackendWorkerCycleRun,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelHuddleNote,
  ChannelDiscussion,
  ChannelKnowledgePacket,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelSection,
  ChannelThread,
  CognitiveDiff,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ExternalInformationScanRun,
  ExternalInformationSource,
  ExternalScannerJob,
  AgentMemoryRecord,
  AgentSkillDefinition,
  IdeaRecord,
  IdeaResearchDossier,
  KnowledgeInteractionRecord,
  KnowledgeCandidate,
  ManagedAgentDefinition,
  Opportunity,
  PostLaunchReviewSession,
  ProductionWorkOrder,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorRequest,
  Signal,
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
  WorkOrderLearningEntry,
} from '../src/domain/types';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from '../src/domain/workflowOutbox';
import type { WorkspaceStore } from './workspaceStore';
import type {
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from '../src/domain/agentModelSettings';

export const resourceTableNames = [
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
  'idea_research_dossiers',
  'project_initiation_packages',
  'project_handoff_payloads',
  'post_launch_review_sessions',
  'actions',
  'knowledge_interaction_records',
  'knowledge_candidates',
  'channel_knowledge_packets',
  'external_information_sources',
  'external_scanner_jobs',
  'external_information_scan_runs',
  'production_work_orders',
  'work_order_learning_entries',
  'workflow_outbox_items',
  'workflow_outbox_worker_runs',
  'connector_worker_runs',
  'connector_remediation_records',
  'backend_worker_cycles',
  'backend_resource_mutation_receipts',
  'notification_delivery_intents',
  'notification_delivery_receipts',
  'agent_runtime_runs',
  'agent_traces',
  'agent_skills',
  'agent_memories',
  'agent_model_providers',
  'agent_model_routes',
  'managed_agents',
  'service_credentials',
  'role_bindings',
  'connector_configs',
  'connector_requests',
  'connector_jobs',
  'audit_events',
] as const;

export type ResourceTableName = (typeof resourceTableNames)[number];

export type ResourceRowByTable = {
  channels: Channel;
  channel_sections: ChannelSection;
  channel_threads: ChannelThread;
  channel_discussions: ChannelDiscussion;
  channel_pinned_items: ChannelPinnedItem;
  channel_canvases: ChannelCanvas;
  channel_canvas_blocks: ChannelCanvasBlock;
  channel_lists: ChannelList;
  channel_list_items: ChannelListItem;
  channel_huddle_notes: ChannelHuddleNote;
  channel_members: ChannelMember;
  channel_messages: ChannelMessage;
  cognitive_diffs: CognitiveDiff;
  signals: Signal;
  opportunities: Opportunity;
  ideas: IdeaRecord;
  idea_research_dossiers: IdeaResearchDossier;
  project_initiation_packages: ProjectInitiationPackage;
  project_handoff_payloads: ProjectHandoffPayload;
  post_launch_review_sessions: PostLaunchReviewSession;
  actions: ActionItem;
  knowledge_interaction_records: KnowledgeInteractionRecord;
  knowledge_candidates: KnowledgeCandidate;
  channel_knowledge_packets: ChannelKnowledgePacket;
  external_information_sources: ExternalInformationSource;
  external_scanner_jobs: ExternalScannerJob;
  external_information_scan_runs: ExternalInformationScanRun;
  production_work_orders: ProductionWorkOrder;
  work_order_learning_entries: WorkOrderLearningEntry;
  workflow_outbox_items: WorkflowOutboxItem;
  workflow_outbox_worker_runs: WorkflowOutboxWorkerRun;
  connector_worker_runs: ConnectorWorkerRun;
  connector_remediation_records: ConnectorRemediationRecord;
  backend_worker_cycles: BackendWorkerCycleRun;
  backend_resource_mutation_receipts: BackendResourceMutationBatchReceipt;
  notification_delivery_intents: SignalHubNotificationDeliveryIntent;
  notification_delivery_receipts: SignalHubNotificationDeliveryReceipt;
  agent_runtime_runs: AgentRuntimeRun;
  agent_traces: AgentTrace;
  agent_skills: AgentSkillDefinition;
  agent_memories: AgentMemoryRecord;
  agent_model_providers: AgentModelProviderCatalogItem;
  agent_model_routes: AgentModelRoute;
  managed_agents: ManagedAgentDefinition;
  service_credentials: AgentModelServiceCredential;
  role_bindings: EnterpriseRoleBinding;
  connector_configs: ProjectManagementConnectorConfig;
  connector_requests: ProjectManagementConnectorRequest;
  connector_jobs: ProjectManagementConnectorJob;
  audit_events: AuditEvent;
};

export interface ResourceTable<Row = unknown> {
  name: ResourceTableName;
  primaryKey: string;
  order: string[];
  rows: Record<string, Row>;
}

export type ResourceTableSet = {
  [TableName in ResourceTableName]: ResourceTable<ResourceRowByTable[TableName]>;
};

export interface CognitiveOsResourceDatabase {
  schemaVersion: 'cognitive-os.resource-db.v1';
  workspaceId: string;
  updatedAt: string;
  tables: ResourceTableSet;
}

export interface SnapshotResourceRepositoryOptions {
  now?: () => string;
}

export interface CognitiveOsResourceRepository {
  loadDatabase: (workspaceId: string) => Promise<CognitiveOsResourceDatabase>;
  list: <TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
  ) => Promise<ResourceRowByTable[TableName][]>;
  get: <TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    id: string,
  ) => Promise<ResourceRowByTable[TableName] | undefined>;
  upsert: <TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    row: ResourceRowByTable[TableName],
  ) => Promise<ResourceRowByTable[TableName]>;
  delete: <TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    id: string,
  ) => Promise<ResourceRowByTable[TableName] | undefined>;
  buildDailyPartitionKey: () => string;
}

export const compactResourceDate = (value: string) => value.slice(0, 10);

export const getResourceId = (row: unknown) => {
  const candidate = row as {
    id?: string;
    packageId?: string;
    targetSystem?: string;
  };

  return candidate.id ?? candidate.packageId ?? candidate.targetSystem;
};

const preserveRecordKeyById = <Row extends { id: string }>(
  current: Record<string, Row>,
  rows: Row[],
  keyForRow: (row: Row) => string | undefined = (row) => row.id,
) =>
  Object.fromEntries(
    rows.map((row) => [
      Object.entries(current).find(([, currentRow]) => currentRow.id === row.id)?.[0] ?? keyForRow(row) ?? row.id,
      row,
    ]),
  ) as Record<string, Row>;

const connectorKeyFromSourceHandoff = (
  sourceHandoffId: string | undefined,
  targetSystem: ProjectManagementConnectorRequest['targetSystem'] | undefined,
) => {
  const ideaId = sourceHandoffId?.match(/pip-(.+)$/)?.[1];

  return ideaId && targetSystem ? `${ideaId}:${targetSystem}` : undefined;
};

const connectorRequestKey = (row: ProjectManagementConnectorRequest) =>
  connectorKeyFromSourceHandoff(row.sourceHandoffId, row.targetSystem);

const connectorJobKey = (snapshot: CognitiveOsSnapshot, row: ProjectManagementConnectorJob) => {
  const request = Object.values(snapshot.connectorRequests).find((item) => item.id === row.requestId);

  return request ? connectorRequestKey(request) : undefined;
};

const toTable = <TableName extends ResourceTableName>(
  name: TableName,
  rows: ResourceRowByTable[TableName][],
  primaryKey = 'id',
): ResourceTable<ResourceRowByTable[TableName]> => {
  const pairs = rows
    .map((row) => [getResourceId(row), row] as const)
    .filter((pair): pair is readonly [string, ResourceRowByTable[TableName]] => typeof pair[0] === 'string');

  return {
    name,
    primaryKey,
    order: pairs.map(([id]) => id),
    rows: Object.fromEntries(pairs),
  };
};

export const refreshGeneratedResourceTables = (database: CognitiveOsResourceDatabase): CognitiveOsResourceDatabase => {
  const agentRuntimeRuns = database.tables.agent_runtime_runs.order
    .map((id) => database.tables.agent_runtime_runs.rows[id])
    .filter((row): row is AgentRuntimeRun => Boolean(row));
  const channelMembers = database.tables.channel_members.order
    .map((id) => database.tables.channel_members.rows[id])
    .filter((row): row is ChannelMember => Boolean(row));
  const agentTraces = buildAgentTraceProjection(agentRuntimeRuns, channelMembers).traces;

  return {
    ...database,
    tables: {
      ...database.tables,
      agent_traces: toTable('agent_traces', agentTraces),
    },
  };
};

const buildChannelKnowledgePacketsFromSnapshot = (snapshot: CognitiveOsSnapshot): ChannelKnowledgePacket[] =>
  snapshot.channels.map((channel) => {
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
      ...packet,
      reviewStatus: snapshot.channelKnowledgePacketStatuses[packet.id] ?? packet.reviewStatus,
    };
  });

const buildWorkOrderLearningEntriesFromSnapshot = (snapshot: CognitiveOsSnapshot): WorkOrderLearningEntry[] => {
  const generatedEntries = buildWorkOrderLearningEntries(Object.values(snapshot.workOrderOverrides)).map(
    (entry) => snapshot.learningEntryOverrides[entry.id] ?? entry,
  );
  const entriesById = new Map<string, WorkOrderLearningEntry>();

  for (const entry of generatedEntries) {
    entriesById.set(entry.id, entry);
  }
  for (const entry of Object.values(snapshot.learningEntryOverrides)) {
    entriesById.set(entry.id, entry);
  }

  return [...entriesById.values()];
};

const buildProjectInitiationPackagesFromSnapshot = (snapshot: CognitiveOsSnapshot): ProjectInitiationPackage[] =>
  snapshot.ideas.map((idea) => {
    const projectPackage = buildProjectInitiationPackage(idea);

    return {
      ...projectPackage,
      status: snapshot.projectStatuses[idea.id] ?? projectPackage.status,
    };
  });

const buildIdeaResearchDossiersFromSnapshot = (
  snapshot: CognitiveOsSnapshot,
  now: string,
): IdeaResearchDossier[] =>
  snapshot.ideas.map((idea) => {
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates, now);

    return {
      ...dossier,
      status: snapshot.ideaResearchDossierStatuses[dossier.id] ?? dossier.status,
    };
  });

export function buildResourceDatabaseFromSnapshot({
  now,
  snapshot,
  workspaceId,
}: {
  snapshot: CognitiveOsSnapshot;
  workspaceId: string;
  now: string;
}): CognitiveOsResourceDatabase {
  const channelObjectIndexes = buildChannelObjectIndexes(snapshot, snapshot.uiState.handoffTargetSystem);
  const resources = projectBackendResources(snapshot, {
    channelObjectIndexes,
    channelKnowledgePackets: buildChannelKnowledgePacketsFromSnapshot(snapshot),
    workOrderLearningEntries: buildWorkOrderLearningEntriesFromSnapshot(snapshot),
  });

  return {
    schemaVersion: 'cognitive-os.resource-db.v1',
    workspaceId,
    updatedAt: now,
    tables: {
      actions: toTable('actions', resources.actions),
      audit_events: toTable('audit_events', resources.auditEvents),
      backend_worker_cycles: toTable('backend_worker_cycles', resources.backendWorkerCycles),
      backend_resource_mutation_receipts: toTable(
        'backend_resource_mutation_receipts',
        resources.backendResourceMutationReceipts,
      ),
      notification_delivery_intents: toTable(
        'notification_delivery_intents',
        resources.notificationDeliveryIntents,
      ),
      notification_delivery_receipts: toTable(
        'notification_delivery_receipts',
        resources.notificationDeliveryReceipts,
      ),
      channel_sections: toTable('channel_sections', resources.channelSections),
      channel_threads: toTable('channel_threads', resources.channelThreads),
      channel_discussions: toTable('channel_discussions', resources.channelDiscussions),
      channel_pinned_items: toTable('channel_pinned_items', resources.channelPinnedItems),
      channel_canvases: toTable('channel_canvases', resources.channelCanvases),
      channel_canvas_blocks: toTable('channel_canvas_blocks', resources.channelCanvasBlocks),
      channel_lists: toTable('channel_lists', resources.channelLists),
      channel_list_items: toTable('channel_list_items', resources.channelListItems),
      channel_huddle_notes: toTable('channel_huddle_notes', resources.channelHuddleNotes),
      channel_members: toTable('channel_members', resources.channelMembers),
      channel_messages: toTable('channel_messages', resources.channelMessages),
      cognitive_diffs: toTable('cognitive_diffs', resources.cognitiveDiffs),
      channels: toTable('channels', resources.channels),
      signals: toTable('signals', resources.signals),
      opportunities: toTable('opportunities', resources.opportunities),
      connector_configs: toTable('connector_configs', Object.values(snapshot.connectorConfigs), 'targetSystem'),
      connector_jobs: toTable('connector_jobs', Object.values(snapshot.connectorJobs)),
      connector_requests: toTable('connector_requests', Object.values(snapshot.connectorRequests)),
      connector_worker_runs: toTable('connector_worker_runs', resources.connectorWorkerRuns),
      connector_remediation_records: toTable(
        'connector_remediation_records',
        resources.connectorRemediationRecords,
      ),
      external_information_scan_runs: toTable(
        'external_information_scan_runs',
        resources.externalInformationScanRuns,
      ),
      external_information_sources: toTable('external_information_sources', resources.externalInformationSources),
      external_scanner_jobs: toTable('external_scanner_jobs', resources.externalScannerJobs),
      ideas: toTable('ideas', resources.ideas),
      idea_research_dossiers: toTable('idea_research_dossiers', buildIdeaResearchDossiersFromSnapshot(snapshot, now)),
      knowledge_interaction_records: toTable(
        'knowledge_interaction_records',
        resources.knowledgeInteractionRecords,
      ),
      knowledge_candidates: toTable('knowledge_candidates', resources.knowledgeCandidates),
      channel_knowledge_packets: toTable('channel_knowledge_packets', resources.channelKnowledgePackets),
      post_launch_review_sessions: toTable('post_launch_review_sessions', resources.postLaunchReviewSessions),
      production_work_orders: toTable('production_work_orders', resources.productionWorkOrders),
      work_order_learning_entries: toTable('work_order_learning_entries', resources.workOrderLearningEntries),
      project_handoff_payloads: toTable('project_handoff_payloads', resources.projectHandoffPayloads),
      project_initiation_packages: toTable(
        'project_initiation_packages',
        buildProjectInitiationPackagesFromSnapshot(snapshot),
        'packageId',
      ),
      workflow_outbox_items: toTable('workflow_outbox_items', resources.workflowOutboxItems),
      workflow_outbox_worker_runs: toTable('workflow_outbox_worker_runs', resources.workflowOutboxWorkerRuns),
      agent_runtime_runs: toTable('agent_runtime_runs', resources.agentRuntimeRuns),
      agent_traces: toTable('agent_traces', resources.agentTraces),
      agent_skills: toTable('agent_skills', resources.agentSkills),
      agent_memories: toTable('agent_memories', resources.agentMemories),
      agent_model_providers: toTable('agent_model_providers', resources.agentModelProviders),
      agent_model_routes: toTable('agent_model_routes', resources.agentModelRoutes),
      managed_agents: toTable('managed_agents', resources.managedAgents),
      service_credentials: toTable('service_credentials', resources.serviceCredentials),
      role_bindings: toTable('role_bindings', resources.roleBindings),
    },
  };
}

const nativeCollectionAccessors = {
  actions: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.actions,
    set: (snapshot: CognitiveOsSnapshot, rows: ActionItem[]) => ({ ...snapshot, actions: rows }),
  },
  audit_events: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.auditEvents,
    set: (snapshot: CognitiveOsSnapshot, rows: AuditEvent[]) => ({ ...snapshot, auditEvents: rows }),
  },
  backend_worker_cycles: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.backendWorkerCycles,
    set: (snapshot: CognitiveOsSnapshot, rows: BackendWorkerCycleRun[]) => ({
      ...snapshot,
      backendWorkerCycles: rows,
    }),
  },
  backend_resource_mutation_receipts: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.backendResourceMutationReceipts,
    set: (snapshot: CognitiveOsSnapshot, rows: BackendResourceMutationBatchReceipt[]) => ({
      ...snapshot,
      backendResourceMutationReceipts: rows,
    }),
  },
  notification_delivery_intents: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.notificationDeliveryIntents,
    set: (snapshot: CognitiveOsSnapshot, rows: SignalHubNotificationDeliveryIntent[]) => ({
      ...snapshot,
      notificationDeliveryIntents: rows,
    }),
  },
  notification_delivery_receipts: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.notificationDeliveryReceipts,
    set: (snapshot: CognitiveOsSnapshot, rows: SignalHubNotificationDeliveryReceipt[]) => ({
      ...snapshot,
      notificationDeliveryReceipts: rows,
    }),
  },
  agent_runtime_runs: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.agentRuntimeRuns,
    set: (snapshot: CognitiveOsSnapshot, rows: AgentRuntimeRun[]) => ({
      ...snapshot,
      agentRuntimeRuns: rows,
    }),
  },
  agent_skills: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.agentSkills,
    set: (snapshot: CognitiveOsSnapshot, rows: AgentSkillDefinition[]) => ({
      ...snapshot,
      agentSkills: rows,
    }),
  },
  agent_memories: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.agentMemories,
    set: (snapshot: CognitiveOsSnapshot, rows: AgentMemoryRecord[]) => ({
      ...snapshot,
      agentMemories: rows,
    }),
  },
  agent_model_providers: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.agentModelProviders,
    set: (snapshot: CognitiveOsSnapshot, rows: AgentModelProviderCatalogItem[]) => ({
      ...snapshot,
      agentModelProviders: rows,
    }),
  },
  agent_model_routes: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.agentModelRoutes,
    set: (snapshot: CognitiveOsSnapshot, rows: AgentModelRoute[]) => ({
      ...snapshot,
      agentModelRoutes: rows,
    }),
  },
  managed_agents: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.managedAgents,
    set: (snapshot: CognitiveOsSnapshot, rows: ManagedAgentDefinition[]) => ({
      ...snapshot,
      managedAgents: rows,
    }),
  },
  service_credentials: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.serviceCredentials,
    set: (snapshot: CognitiveOsSnapshot, rows: AgentModelServiceCredential[]) => ({
      ...snapshot,
      serviceCredentials: rows,
    }),
  },
  role_bindings: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.roleBindings,
    set: (snapshot: CognitiveOsSnapshot, rows: EnterpriseRoleBinding[]) => ({
      ...snapshot,
      roleBindings: rows,
    }),
  },
  channel_members: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelMembers,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelMember[]) => ({ ...snapshot, channelMembers: rows }),
  },
  channel_sections: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelSections,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelSection[]) => ({ ...snapshot, channelSections: rows }),
  },
  channel_threads: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelThreads,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelThread[]) => ({ ...snapshot, channelThreads: rows }),
  },
  channel_discussions: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelDiscussions,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelDiscussion[]) => ({ ...snapshot, channelDiscussions: rows }),
  },
  channel_pinned_items: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelPinnedItems,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelPinnedItem[]) => ({ ...snapshot, channelPinnedItems: rows }),
  },
  channel_canvases: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelCanvases,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelCanvas[]) => ({ ...snapshot, channelCanvases: rows }),
  },
  channel_canvas_blocks: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelCanvasBlocks,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelCanvasBlock[]) => ({ ...snapshot, channelCanvasBlocks: rows }),
  },
  channel_lists: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelLists,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelList[]) => ({ ...snapshot, channelLists: rows }),
  },
  channel_list_items: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelListItems,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelListItem[]) => ({ ...snapshot, channelListItems: rows }),
  },
  channel_huddle_notes: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelHuddleNotes,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelHuddleNote[]) => ({ ...snapshot, channelHuddleNotes: rows }),
  },
  channel_messages: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channelMessages,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelMessage[]) => ({ ...snapshot, channelMessages: rows }),
  },
  cognitive_diffs: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.cognitiveDiffs,
    set: (snapshot: CognitiveOsSnapshot, rows: CognitiveDiff[]) => ({ ...snapshot, cognitiveDiffs: rows }),
  },
  channels: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.channels,
    set: (snapshot: CognitiveOsSnapshot, rows: Channel[]) => ({ ...snapshot, channels: rows }),
  },
  signals: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.signals,
    set: (snapshot: CognitiveOsSnapshot, rows: Signal[]) => ({ ...snapshot, signals: rows }),
  },
  opportunities: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.opportunities,
    set: (snapshot: CognitiveOsSnapshot, rows: Opportunity[]) => ({ ...snapshot, opportunities: rows }),
  },
  connector_configs: {
    get: (snapshot: CognitiveOsSnapshot) => Object.values(snapshot.connectorConfigs),
    set: (snapshot: CognitiveOsSnapshot, rows: ProjectManagementConnectorConfig[]) => ({
      ...snapshot,
      connectorConfigs: Object.fromEntries(rows.map((row) => [row.targetSystem, row])) as Record<
        ProjectManagementConnectorConfig['targetSystem'],
        ProjectManagementConnectorConfig
      >,
    }),
  },
  connector_jobs: {
    get: (snapshot: CognitiveOsSnapshot) => Object.values(snapshot.connectorJobs),
    set: (snapshot: CognitiveOsSnapshot, rows: ProjectManagementConnectorJob[]) => ({
      ...snapshot,
      connectorJobs: preserveRecordKeyById(snapshot.connectorJobs, rows, (row) => connectorJobKey(snapshot, row)),
    }),
  },
  connector_requests: {
    get: (snapshot: CognitiveOsSnapshot) => Object.values(snapshot.connectorRequests),
    set: (snapshot: CognitiveOsSnapshot, rows: ProjectManagementConnectorRequest[]) => ({
      ...snapshot,
      connectorRequests: preserveRecordKeyById(snapshot.connectorRequests, rows, connectorRequestKey),
    }),
  },
  connector_remediation_records: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.connectorRemediationRecords,
    set: (snapshot: CognitiveOsSnapshot, rows: ConnectorRemediationRecord[]) => ({
      ...snapshot,
      connectorRemediationRecords: rows,
    }),
  },
  external_information_scan_runs: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.externalInformationScanRuns,
    set: (snapshot: CognitiveOsSnapshot, rows: ExternalInformationScanRun[]) => ({
      ...snapshot,
      externalInformationScanRuns: rows,
    }),
  },
  external_information_sources: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.externalInformationSources,
    set: (snapshot: CognitiveOsSnapshot, rows: ExternalInformationSource[]) => ({
      ...snapshot,
      externalInformationSources: rows,
    }),
  },
  external_scanner_jobs: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.externalScannerJobs,
    set: (snapshot: CognitiveOsSnapshot, rows: ExternalScannerJob[]) => ({ ...snapshot, externalScannerJobs: rows }),
  },
  ideas: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.ideas,
    set: (snapshot: CognitiveOsSnapshot, rows: IdeaRecord[]) => ({ ...snapshot, ideas: rows }),
  },
  project_initiation_packages: {
    get: buildProjectInitiationPackagesFromSnapshot,
    set: (snapshot: CognitiveOsSnapshot, rows: ProjectInitiationPackage[]) => ({
      ...snapshot,
      projectStatuses: {
        ...snapshot.projectStatuses,
        ...Object.fromEntries(rows.map((row) => [row.ideaId, row.status])),
      },
    }),
  },
  knowledge_candidates: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.knowledgeCandidates,
    set: (snapshot: CognitiveOsSnapshot, rows: KnowledgeCandidate[]) => ({ ...snapshot, knowledgeCandidates: rows }),
  },
  knowledge_interaction_records: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.knowledgeInteractionRecords,
    set: (snapshot: CognitiveOsSnapshot, rows: KnowledgeInteractionRecord[]) => ({
      ...snapshot,
      knowledgeInteractionRecords: rows,
    }),
  },
  channel_knowledge_packets: {
    get: buildChannelKnowledgePacketsFromSnapshot,
    set: (snapshot: CognitiveOsSnapshot, rows: ChannelKnowledgePacket[]) => ({
      ...snapshot,
      channelKnowledgePacketStatuses: {
        ...snapshot.channelKnowledgePacketStatuses,
        ...Object.fromEntries(rows.map((row) => [row.id, row.reviewStatus])),
      },
    }),
  },
  production_work_orders: {
    get: (snapshot: CognitiveOsSnapshot) => Object.values(snapshot.workOrderOverrides),
    set: (snapshot: CognitiveOsSnapshot, rows: ProductionWorkOrder[]) => ({
      ...snapshot,
      workOrderOverrides: preserveRecordKeyById(snapshot.workOrderOverrides, rows),
    }),
  },
  work_order_learning_entries: {
    get: buildWorkOrderLearningEntriesFromSnapshot,
    set: (snapshot: CognitiveOsSnapshot, rows: WorkOrderLearningEntry[]) => ({
      ...snapshot,
      learningEntryOverrides: preserveRecordKeyById(snapshot.learningEntryOverrides, rows),
    }),
  },
  workflow_outbox_items: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.workflowOutboxItems,
    set: (snapshot: CognitiveOsSnapshot, rows: WorkflowOutboxItem[]) => ({
      ...snapshot,
      workflowOutboxItems: rows,
    }),
  },
  workflow_outbox_worker_runs: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.workflowOutboxWorkerRuns,
    set: (snapshot: CognitiveOsSnapshot, rows: WorkflowOutboxWorkerRun[]) => ({
      ...snapshot,
      workflowOutboxWorkerRuns: rows,
    }),
  },
  connector_worker_runs: {
    get: (snapshot: CognitiveOsSnapshot) => snapshot.connectorWorkerRuns,
    set: (snapshot: CognitiveOsSnapshot, rows: ConnectorWorkerRun[]) => ({
      ...snapshot,
      connectorWorkerRuns: rows,
    }),
  },
} as const;

type NativeCollectionName = keyof typeof nativeCollectionAccessors;

export const isMutableResourceTableName = (value: ResourceTableName): value is NativeCollectionName =>
  value in nativeCollectionAccessors;

export class SnapshotResourceRepository implements CognitiveOsResourceRepository {
  private readonly store: WorkspaceStore;
  private readonly now: () => string;

  constructor(store: WorkspaceStore, options: SnapshotResourceRepositoryOptions = {}) {
    this.store = store;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  async loadDatabase(workspaceId: string): Promise<CognitiveOsResourceDatabase> {
    return buildResourceDatabaseFromSnapshot({
      snapshot: await this.store.getSnapshot(workspaceId),
      workspaceId,
      now: this.now(),
    });
  }

  async list<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
  ): Promise<ResourceRowByTable[TableName][]> {
    const database = await this.loadDatabase(workspaceId);
    const table = database.tables[tableName] as ResourceTable<ResourceRowByTable[TableName]>;

    return table.order.map((id) => table.rows[id]).filter((row): row is ResourceRowByTable[TableName] => !!row);
  }

  async get<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    id: string,
  ): Promise<ResourceRowByTable[TableName] | undefined> {
    const database = await this.loadDatabase(workspaceId);
    const table = database.tables[tableName] as ResourceTable<ResourceRowByTable[TableName]>;

    return table.rows[id];
  }

  async upsert<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    row: ResourceRowByTable[TableName],
  ): Promise<ResourceRowByTable[TableName]> {
    if (!isMutableResourceTableName(tableName)) {
      throw new Error(`Resource table ${tableName} is read-only because it is generated by domain read models.`);
    }

    const id = getResourceId(row);
    if (!id) {
      throw new Error(`Resource table ${tableName} rows must expose an id-like primary key.`);
    }

    const snapshot = await this.store.getSnapshot(workspaceId);
    const accessor = nativeCollectionAccessors[tableName];
    const currentRows = accessor.get(snapshot) as Array<ResourceRowByTable[TableName]>;
    const nextRows = currentRows.some((item) => getResourceId(item) === id)
      ? currentRows.map((item) => (getResourceId(item) === id ? row : item))
      : [row, ...currentRows];
    const nextSnapshot = accessor.set(snapshot, nextRows as never);
    await this.store.putSnapshot(workspaceId, {
      ...nextSnapshot,
      persistedAt: this.now(),
    });

    return row;
  }

  async delete<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    id: string,
  ): Promise<ResourceRowByTable[TableName] | undefined> {
    if (!isMutableResourceTableName(tableName)) {
      throw new Error(`Resource table ${tableName} is read-only because it is generated by domain read models.`);
    }

    const snapshot = await this.store.getSnapshot(workspaceId);
    const accessor = nativeCollectionAccessors[tableName];
    const currentRows = accessor.get(snapshot) as Array<ResourceRowByTable[TableName]>;
    const deletedRow = currentRows.find((item) => getResourceId(item) === id);

    if (!deletedRow) {
      return undefined;
    }

    const nextSnapshot = accessor.set(
      snapshot,
      currentRows.filter((item) => getResourceId(item) !== id) as never,
    );
    await this.store.putSnapshot(workspaceId, {
      ...nextSnapshot,
      persistedAt: this.now(),
    });

    return deletedRow;
  }

  buildDailyPartitionKey() {
    return compactResourceDate(this.now());
  }
}
