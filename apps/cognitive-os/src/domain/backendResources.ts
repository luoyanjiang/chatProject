import type { CognitiveOsSnapshot } from './mockApi';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import type { ChannelOpportunityObjectIndex } from './channelObjects';
import type { EnterpriseRoleBinding } from './enterpriseAccess';
import { buildAgentTraceProjection, buildIdeaResearchDossier } from './selectors';
import type {
  ActionItem,
  AgentMemoryRecord,
  AgentRuntimeRun,
  AgentSkillDefinition,
  AgentTrace,
  AuditEvent,
  BackendWorkerCycleRun,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelHuddleNote,
  ChannelKnowledgePacket,
  ChannelMember,
  ChannelMessage,
  ChannelDiscussion,
  ChannelList,
  ChannelListItem,
  ChannelPinnedItem,
  ChannelSection,
  ChannelThread,
  CognitiveDiff,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ExternalInformationScanRun,
  ExternalScannerJob,
  ExternalInformationSource,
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
  Signal,
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
  WorkOrderLearningEntry,
} from './types';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';
import type {
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from './agentModelSettings';

export type BackendResourceWriteModel =
  | 'read_model'
  | 'command_controlled'
  | 'approval_required'
  | 'outbox_worker'
  | 'append_only_audit';

export interface BackendResourceEndpoints {
  list: string;
  detail?: string;
  create?: string;
  update?: string;
}

export interface BackendResourceDescriptor {
  key: string;
  aggregateRoot: string;
  collectionName: string;
  parentKey?: string;
  count: number;
  endpoints: BackendResourceEndpoints;
  writeModel: BackendResourceWriteModel;
  persistenceNote: string;
}

export interface BackendResourceTable<Row = unknown> {
  name: string;
  primaryKey: string;
  order: string[];
  rows: Record<string, Row>;
}

export interface BackendApiCapabilityContract {
  capability: string;
  resources: string[];
  endpoints: string[];
  notes: string[];
}

export interface BackendResourceDerivatives {
  channelKnowledgePackets?: ChannelKnowledgePacket[];
  channelObjectIndexes?: ChannelOpportunityObjectIndex[];
  externalInformationSources?: ExternalInformationSource[];
  externalScannerJobs?: ExternalScannerJob[];
  externalInformationScanRuns?: ExternalInformationScanRun[];
  productionWorkOrders?: ProductionWorkOrder[];
  workOrderLearningEntries?: WorkOrderLearningEntry[];
}

export interface BackendResourceProjection {
  channels: Channel[];
  channelSections: ChannelSection[];
  channelThreads: ChannelThread[];
  channelDiscussions: ChannelDiscussion[];
  channelPinnedItems: ChannelPinnedItem[];
  channelCanvases: ChannelCanvas[];
  channelCanvasBlocks: ChannelCanvasBlock[];
  channelLists: ChannelList[];
  channelListItems: ChannelListItem[];
  channelHuddleNotes: ChannelHuddleNote[];
  channel_sections: BackendResourceTable<ChannelSection>;
  channel_threads: BackendResourceTable<ChannelThread>;
  channel_discussions: BackendResourceTable<ChannelDiscussion>;
  channel_pinned_items: BackendResourceTable<ChannelPinnedItem>;
  channel_canvases: BackendResourceTable<ChannelCanvas>;
  channel_canvas_blocks: BackendResourceTable<ChannelCanvasBlock>;
  channel_lists: BackendResourceTable<ChannelList>;
  channel_list_items: BackendResourceTable<ChannelListItem>;
  channel_huddle_notes: BackendResourceTable<ChannelHuddleNote>;
  channelMembers: ChannelMember[];
  channelMessages: ChannelMessage[];
  cognitiveDiffs: CognitiveDiff[];
  signals: Signal[];
  opportunities: Opportunity[];
  ideas: IdeaRecord[];
  ideaResearchDossiers: IdeaResearchDossier[];
  projectInitiationPackages: ProjectInitiationPackage[];
  projectHandoffPayloads: ProjectHandoffPayload[];
  postLaunchReviewSessions: PostLaunchReviewSession[];
  actions: ActionItem[];
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  channelKnowledgePackets: ChannelKnowledgePacket[];
  externalInformationSources: ExternalInformationSource[];
  externalScannerJobs: ExternalScannerJob[];
  externalInformationScanRuns: ExternalInformationScanRun[];
  productionWorkOrders: ProductionWorkOrder[];
  workOrderLearningEntries: WorkOrderLearningEntry[];
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
  connectorWorkerRuns: ConnectorWorkerRun[];
  connectorRemediationRecords: ConnectorRemediationRecord[];
  backendWorkerCycles: BackendWorkerCycleRun[];
  backendResourceMutationReceipts: BackendResourceMutationBatchReceipt[];
  notificationDeliveryIntents: SignalHubNotificationDeliveryIntent[];
  notificationDeliveryReceipts: SignalHubNotificationDeliveryReceipt[];
  agentRuntimeRuns: AgentRuntimeRun[];
  agentTraces: AgentTrace[];
  agentSkills: AgentSkillDefinition[];
  agentMemories: AgentMemoryRecord[];
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  managedAgents: ManagedAgentDefinition[];
  serviceCredentials: AgentModelServiceCredential[];
  roleBindings: EnterpriseRoleBinding[];
  auditEvents: AuditEvent[];
}

const toBackendResourceTable = <Row extends { id: string }>(name: string, rows: Row[]): BackendResourceTable<Row> => ({
  name,
  primaryKey: 'id',
  order: rows.map((row) => row.id),
  rows: Object.fromEntries(rows.map((row) => [row.id, row])),
});

export function projectBackendResources(
  snapshot: CognitiveOsSnapshot,
  derivatives: BackendResourceDerivatives = {},
): BackendResourceProjection {
  const channelObjectIndexes = derivatives.channelObjectIndexes ?? [];
  const ideas = channelObjectIndexes.flatMap((index) => index.ideas);
  const projectedIdeas = ideas.length > 0 ? ideas : snapshot.ideas;
  const agentTraces = buildAgentTraceProjection(snapshot.agentRuntimeRuns, snapshot.channelMembers).traces;
  const ideaResearchDossiers = projectedIdeas.map((idea) => {
    const dossier = buildIdeaResearchDossier(
      idea,
      snapshot.cognitiveDiffs,
      snapshot.knowledgeCandidates,
      snapshot.persistedAt,
    );

    return {
      ...dossier,
      status: snapshot.ideaResearchDossierStatuses[dossier.id] ?? dossier.status,
    };
  });

  return {
    channels: snapshot.channels,
    channelSections: snapshot.channelSections,
    channelThreads: snapshot.channelThreads,
    channelDiscussions: snapshot.channelDiscussions,
    channelPinnedItems: snapshot.channelPinnedItems,
    channelCanvases: snapshot.channelCanvases,
    channelCanvasBlocks: snapshot.channelCanvasBlocks,
    channelLists: snapshot.channelLists,
    channelListItems: snapshot.channelListItems,
    channelHuddleNotes: snapshot.channelHuddleNotes,
    channel_sections: toBackendResourceTable('channel_sections', snapshot.channelSections),
    channel_threads: toBackendResourceTable('channel_threads', snapshot.channelThreads),
    channel_discussions: toBackendResourceTable('channel_discussions', snapshot.channelDiscussions),
    channel_pinned_items: toBackendResourceTable('channel_pinned_items', snapshot.channelPinnedItems),
    channel_canvases: toBackendResourceTable('channel_canvases', snapshot.channelCanvases),
    channel_canvas_blocks: toBackendResourceTable('channel_canvas_blocks', snapshot.channelCanvasBlocks),
    channel_lists: toBackendResourceTable('channel_lists', snapshot.channelLists),
    channel_list_items: toBackendResourceTable('channel_list_items', snapshot.channelListItems),
    channel_huddle_notes: toBackendResourceTable('channel_huddle_notes', snapshot.channelHuddleNotes),
    channelMembers: snapshot.channelMembers,
    channelMessages: snapshot.channelMessages,
    cognitiveDiffs: snapshot.cognitiveDiffs,
    signals: snapshot.signals,
    opportunities: snapshot.opportunities,
    ideas: projectedIdeas,
    ideaResearchDossiers,
    projectInitiationPackages: channelObjectIndexes.flatMap((index) => index.projectPackages),
    projectHandoffPayloads: channelObjectIndexes.flatMap((index) => index.handoffPayloads),
    postLaunchReviewSessions: channelObjectIndexes.flatMap((index) => index.reviewSessions),
    actions: snapshot.actions,
    knowledgeInteractionRecords: snapshot.knowledgeInteractionRecords,
    knowledgeCandidates: snapshot.knowledgeCandidates,
    channelKnowledgePackets: derivatives.channelKnowledgePackets ?? [],
    externalInformationSources: derivatives.externalInformationSources ?? snapshot.externalInformationSources,
    externalScannerJobs: derivatives.externalScannerJobs ?? snapshot.externalScannerJobs,
    externalInformationScanRuns: derivatives.externalInformationScanRuns ?? snapshot.externalInformationScanRuns,
    productionWorkOrders: derivatives.productionWorkOrders ?? Object.values(snapshot.workOrderOverrides),
    workOrderLearningEntries: derivatives.workOrderLearningEntries ?? Object.values(snapshot.learningEntryOverrides),
    workflowOutboxItems: snapshot.workflowOutboxItems,
    workflowOutboxWorkerRuns: snapshot.workflowOutboxWorkerRuns,
    connectorWorkerRuns: snapshot.connectorWorkerRuns,
    connectorRemediationRecords: snapshot.connectorRemediationRecords,
    backendWorkerCycles: snapshot.backendWorkerCycles,
    backendResourceMutationReceipts: snapshot.backendResourceMutationReceipts,
    notificationDeliveryIntents: snapshot.notificationDeliveryIntents ?? [],
    notificationDeliveryReceipts: snapshot.notificationDeliveryReceipts ?? [],
    agentRuntimeRuns: snapshot.agentRuntimeRuns,
    agentTraces,
    agentSkills: snapshot.agentSkills,
    agentMemories: snapshot.agentMemories,
    agentModelProviders: snapshot.agentModelProviders,
    agentModelRoutes: snapshot.agentModelRoutes,
    managedAgents: snapshot.managedAgents,
    serviceCredentials: snapshot.serviceCredentials,
    roleBindings: snapshot.roleBindings,
    auditEvents: snapshot.auditEvents,
  };
}

export function buildBackendResourceCatalog(
  snapshot: CognitiveOsSnapshot,
  derivatives: BackendResourceDerivatives = {},
): BackendResourceDescriptor[] {
  const resources = projectBackendResources(snapshot, derivatives);

  return [
    {
      key: 'channels',
      aggregateRoot: 'Channel',
      collectionName: 'channels',
      count: resources.channels.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels',
        detail: '/api/workspaces/:workspaceId/channels/:channelId',
        create: '/api/workspaces/:workspaceId/channels',
        update: '/api/workspaces/:workspaceId/channels/:channelId',
      },
      writeModel: 'command_controlled',
      persistenceNote: '频道是 IM 工作空间与治理边界，创建和成员变更都应经过频道管理员权限校验。',
    },
    {
      key: 'channel_members',
      aggregateRoot: 'ChannelMember',
      collectionName: 'channel_members',
      parentKey: 'channels',
      count: resources.channelMembers.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/members',
        detail: '/api/workspaces/:workspaceId/channels/:channelId/members/:memberId',
        create: '/api/workspaces/:workspaceId/channels/:channelId/members',
        update: '/api/workspaces/:workspaceId/channels/:channelId/members/:memberId',
      },
      writeModel: 'approval_required',
      persistenceNote: '人类成员和 AI 角色都作为频道成员保存，管理员控制邀请、角色和 AI 参与模式。',
    },
    {
      key: 'channel_messages',
      aggregateRoot: 'ChannelMessage',
      collectionName: 'channel_messages',
      parentKey: 'channels',
      count: resources.channelMessages.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/messages',
        detail: '/api/workspaces/:workspaceId/channels/:channelId/messages/:messageId',
        create: '/api/workspaces/:workspaceId/channels/:channelId/messages',
      },
      writeModel: 'append_only_audit',
      persistenceNote: '消息是默会知识捕获入口，追加写入并保留作者、角色、时间、AI 插话类型和可选引用消息上下文。',
    },
    {
      key: 'channel_sections',
      aggregateRoot: 'ChannelSection',
      collectionName: 'channel_sections',
      parentKey: 'channels',
      count: resources.channelSections.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_sections',
        detail: '/api/workspaces/:workspaceId/resources/channel_sections/:sectionId',
      },
      writeModel: 'command_controlled',
      persistenceNote: '频道分组保存工作区导航结构和折叠偏好，后端模式启动时作为频道协作套件资源水合。',
    },
    {
      key: 'channel_threads',
      aggregateRoot: 'ChannelThread',
      collectionName: 'channel_threads',
      parentKey: 'channels',
      count: resources.channelThreads.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_threads',
        detail: '/api/workspaces/:workspaceId/resources/channel_threads/:threadId',
      },
      writeModel: 'command_controlled',
      persistenceNote: '频道线程保存根消息、参与者、关注者和链接对象，是 IM 对话沉淀为机会证据前的协作上下文。',
    },
    {
      key: 'channel_discussions',
      aggregateRoot: 'ChannelDiscussion',
      collectionName: 'channel_discussions',
      parentKey: 'channels',
      count: resources.channelDiscussions.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_discussions',
        detail: '/api/workspaces/:workspaceId/resources/channel_discussions/:discussionId',
      },
      writeModel: 'command_controlled',
      persistenceNote: '频道讨论保存跨消息来源、敏感级别、参与者和结论对象，用于把松散讨论推进到决策或机会候选。',
    },
    {
      key: 'channel_pinned_items',
      aggregateRoot: 'ChannelPinnedItem',
      collectionName: 'channel_pinned_items',
      parentKey: 'channels',
      count: resources.channelPinnedItems.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_pinned_items',
        detail: '/api/workspaces/:workspaceId/resources/channel_pinned_items/:pinId',
      },
      writeModel: 'command_controlled',
      persistenceNote: '频道置顶项保存消息、线程、讨论和决策等引用，作为频道首屏关注和运营治理入口。',
    },
    {
      key: 'channel_canvases',
      aggregateRoot: 'ChannelCanvas',
      collectionName: 'channel_canvases',
      parentKey: 'channels',
      count: resources.channelCanvases.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_canvases',
        detail: '/api/workspaces/:workspaceId/resources/channel_canvases/:canvasId',
      },
      writeModel: 'command_controlled',
      persistenceNote: '频道文档保存机会发现、Idea 验证和复盘等长期上下文，权限继承所属频道。',
    },
    {
      key: 'channel_canvas_blocks',
      aggregateRoot: 'ChannelCanvasBlock',
      collectionName: 'channel_canvas_blocks',
      parentKey: 'channel_canvases',
      count: resources.channelCanvasBlocks.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_canvas_blocks',
        detail: '/api/workspaces/:workspaceId/resources/channel_canvas_blocks/:blockId',
      },
      writeModel: 'command_controlled',
      persistenceNote: 'Canvas Block 是轻量结构化内容块，先保存文本、证据、假设、决策和实验引用，不做富文本协同。',
    },
    {
      key: 'channel_lists',
      aggregateRoot: 'ChannelList',
      collectionName: 'channel_lists',
      parentKey: 'channels',
      count: resources.channelLists.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_lists',
        detail: '/api/workspaces/:workspaceId/resources/channel_lists/:listId',
      },
      writeModel: 'command_controlled',
      persistenceNote: '频道 List 保存 pre-handoff 阶段的信号、实验和决策追踪表，外部执行仍交给 Jira/Plane 等系统。',
    },
    {
      key: 'channel_list_items',
      aggregateRoot: 'ChannelListItem',
      collectionName: 'channel_list_items',
      parentKey: 'channel_lists',
      count: resources.channelListItems.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_list_items',
        detail: '/api/workspaces/:workspaceId/resources/channel_list_items/:itemId',
      },
      writeModel: 'command_controlled',
      persistenceNote: 'List Item 保存结构化工作项字段、来源引用和链接对象，作为后续工作流命令的输入。',
    },
    {
      key: 'channel_huddle_notes',
      aggregateRoot: 'ChannelHuddleNote',
      collectionName: 'channel_huddle_notes',
      parentKey: 'channels',
      count: resources.channelHuddleNotes.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/channel_huddle_notes',
        detail: '/api/workspaces/:workspaceId/resources/channel_huddle_notes/:noteId',
      },
      writeModel: 'command_controlled',
      persistenceNote: 'Huddle 会议沉淀保存 AI 总结、行动建议、议程、决策、待办、风险和生成产物引用；机会草稿必须由人确认后派生，音视频传输不由 SignalHub 拥有。',
    },
    {
      key: 'cognitive_diffs',
      aggregateRoot: 'CognitiveDiff',
      collectionName: 'cognitive_diffs',
      parentKey: 'channels',
      count: resources.cognitiveDiffs.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/daily-diffs',
        detail: '/api/workspaces/:workspaceId/resources/cognitive_diffs/:diffId',
        create: '/api/workspaces/:workspaceId/channels/:channelId/daily-diffs',
      },
      writeModel: 'command_controlled',
      persistenceNote: 'Daily Diff 是频道每日认知变化事实，保存主题变化、证据数量、置信度和建议动作。',
    },
    {
      key: 'signals',
      aggregateRoot: 'Signal',
      collectionName: 'signals',
      parentKey: 'channels',
      count: resources.signals.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/signals',
        detail: '/api/workspaces/:workspaceId/signals/:signalId',
        create: '/api/workspaces/:workspaceId/channels/:channelId/signals',
        update: '/api/workspaces/:workspaceId/signals/:signalId/triage',
      },
      writeModel: 'command_controlled',
      persistenceNote: 'Signal 是机会扫描原子单元，由频道消息、外部扫描、知识库回调和复盘指标生成，保留权限与证据引用。',
    },
    {
      key: 'opportunities',
      aggregateRoot: 'Opportunity',
      collectionName: 'opportunities',
      parentKey: 'signals',
      count: resources.opportunities.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/opportunities',
        detail: '/api/workspaces/:workspaceId/opportunities/:opportunityId',
        create: '/api/workspaces/:workspaceId/opportunities',
        update: '/api/workspaces/:workspaceId/opportunities/:opportunityId/decision',
      },
      writeModel: 'approval_required',
      persistenceNote: 'Opportunity 聚合多个 Signal，进入 Owner、可行性调研、立项包与生产交接前必须保留来源和本体引用。',
    },
    {
      key: 'ideas',
      aggregateRoot: 'IdeaRecord',
      collectionName: 'ideas',
      parentKey: 'channels',
      count: resources.ideas.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/ideas',
        detail: '/api/workspaces/:workspaceId/ideas/:ideaId',
        create: '/api/workspaces/:workspaceId/channels/:channelId/ideas',
        update: '/api/workspaces/:workspaceId/ideas/:ideaId/review',
      },
      writeModel: 'approval_required',
      persistenceNote: 'Idea 是频道内机会对象，保留来源频道、反馈表情、Owner、证据链和可行性研究状态。',
    },
    {
      key: 'idea_research_dossiers',
      aggregateRoot: 'IdeaResearchDossier',
      collectionName: 'idea_research_dossiers',
      parentKey: 'ideas',
      count: resources.ideaResearchDossiers.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/idea-research-dossiers',
        detail: '/api/workspaces/:workspaceId/idea-research-dossiers/:dossierId',
        create: '/api/workspaces/:workspaceId/commands/research-playbook-task-action-queue',
        update: '/api/workspaces/:workspaceId/commands/idea-research-complete',
      },
      writeModel: 'approval_required',
      persistenceNote: '调研论证档案由 Idea、内外部信号和 Research Playbook 生成，按源频道继承读取权限。',
    },
    {
      key: 'project_initiation_packages',
      aggregateRoot: 'ProjectInitiationPackage',
      collectionName: 'project_initiation_packages',
      parentKey: 'ideas',
      count: resources.projectInitiationPackages.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/project-packages',
        detail: '/api/workspaces/:workspaceId/project-packages/:packageId',
        create: '/api/workspaces/:workspaceId/commands/project-submit',
        update: '/api/workspaces/:workspaceId/commands/project-approve',
      },
      writeModel: 'approval_required',
      persistenceNote: '立项包由 Idea 可行性研究生成，经人工审批后才能进入生产调度交接。',
    },
    {
      key: 'project_handoff_payloads',
      aggregateRoot: 'ProjectHandoffPayload',
      collectionName: 'project_handoff_payloads',
      parentKey: 'project_initiation_packages',
      count: resources.projectHandoffPayloads.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/project-handoffs',
        detail: '/api/workspaces/:workspaceId/project-handoffs/:handoffId',
        create: '/api/workspaces/:workspaceId/commands/project-approve',
      },
      writeModel: 'outbox_worker',
      persistenceNote: '交接载荷是写入 Plane/Jira/飞书等生产调度系统的幂等 payload，由 connector worker 执行。',
    },
    {
      key: 'post_launch_review_sessions',
      aggregateRoot: 'PostLaunchReviewSession',
      collectionName: 'post_launch_review_sessions',
      parentKey: 'project_initiation_packages',
      count: resources.postLaunchReviewSessions.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/review-sessions',
        detail: '/api/workspaces/:workspaceId/review-sessions/:reviewSessionId',
        create: '/api/workspaces/:workspaceId/review-sessions',
      },
      writeModel: 'command_controlled',
      persistenceNote: '复盘会话连接上线效果评估、项目成员和 AI 角色，产出进入知识库沉淀。',
    },
    {
      key: 'actions',
      aggregateRoot: 'ActionItem',
      collectionName: 'actions',
      count: resources.actions.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/actions',
        detail: '/api/workspaces/:workspaceId/actions/:actionId',
        update: '/api/workspaces/:workspaceId/actions/:actionId/decision',
      },
      writeModel: 'approval_required',
      persistenceNote: '行动项由风险等级驱动审批链，高风险决策同步写入 human approval outbox。',
    },
    {
      key: 'knowledge_interaction_records',
      aggregateRoot: 'KnowledgeInteractionRecord',
      collectionName: 'knowledge_interaction_records',
      count: resources.knowledgeInteractionRecords.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/knowledge-interactions',
        detail: '/api/workspaces/:workspaceId/knowledge-interactions/:recordId',
        create: '/api/workspaces/:workspaceId/knowledge-interactions',
      },
      writeModel: 'append_only_audit',
      persistenceNote: '知识互动记录保存本系统和知识管理系统之间的双向引用、同步状态、本体引用和机会来源。',
    },
    {
      key: 'knowledge_candidates',
      aggregateRoot: 'KnowledgeCandidate',
      collectionName: 'knowledge_candidates',
      count: resources.knowledgeCandidates.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/knowledge-candidates',
        detail: '/api/workspaces/:workspaceId/knowledge-candidates/:candidateId',
        update: '/api/workspaces/:workspaceId/knowledge-candidates/:candidateId/review',
      },
      writeModel: 'approval_required',
      persistenceNote: '候选知识先由人确认，再通过知识库 intake 边界同步到外部知识系统。',
    },
    {
      key: 'channel_knowledge_packets',
      aggregateRoot: 'ChannelKnowledgePacket',
      collectionName: 'channel_knowledge_packets',
      parentKey: 'channels',
      count: resources.channelKnowledgePackets.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/knowledge-packets',
        detail: '/api/workspaces/:workspaceId/channels/:channelId/knowledge-packets/:packetId',
        update: '/api/workspaces/:workspaceId/channels/:channelId/knowledge-packets/:packetId/review',
      },
      writeModel: 'approval_required',
      persistenceNote: '频道知识包是对接知识库的 AI 友好单元，必须保留权限、证据链和向量提示。',
    },
    {
      key: 'external_information_sources',
      aggregateRoot: 'ExternalInformationSource',
      collectionName: 'external_information_sources',
      parentKey: 'channels',
      count: resources.externalInformationSources.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/external-sources',
        detail: '/api/workspaces/:workspaceId/channels/:channelId/external-sources/:sourceId',
        create: '/api/workspaces/:workspaceId/channels/:channelId/external-sources',
        update: '/api/workspaces/:workspaceId/channels/:channelId/external-sources/:sourceId',
      },
      writeModel: 'approval_required',
      persistenceNote: '外部信息源由频道管理员或 AI 信息源维护员管理，需保留频道权限、可信等级、扫描频率和启停状态。',
    },
    {
      key: 'external_scanner_jobs',
      aggregateRoot: 'ExternalScannerJob',
      collectionName: 'external_scanner_jobs',
      parentKey: 'external_information_sources',
      count: resources.externalScannerJobs.length,
      endpoints: {
        list: '/api/external-scanner/jobs',
        detail: '/api/external-scanner/jobs/:jobId',
        create: '/api/external-scanner/jobs',
      },
      writeModel: 'outbox_worker',
      persistenceNote: '主系统只创建扫描任务合同，由独立 External Scanner Service 执行抓取并通过 webhook 回写结果。',
    },
    {
      key: 'external_information_scan_runs',
      aggregateRoot: 'ExternalInformationScanRun',
      collectionName: 'external_information_scan_runs',
      parentKey: 'external_information_sources',
      count: resources.externalInformationScanRuns.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/channels/:channelId/external-scan-runs',
        detail: '/api/workspaces/:workspaceId/channels/:channelId/external-scan-runs/:runId',
        create: '/api/external-scanner/run',
      },
      writeModel: 'append_only_audit',
      persistenceNote: '外部扫描运行记录追加写入，保留来源、信号、候选 Idea、失败原因和可审计的运行时间。',
    },
    {
      key: 'production_work_orders',
      aggregateRoot: 'ProductionWorkOrder',
      collectionName: 'production_work_orders',
      parentKey: 'production_pipelines',
      count: resources.productionWorkOrders.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/production-work-orders',
        detail: '/api/workspaces/:workspaceId/production-work-orders/:workOrderId',
        update: '/api/workspaces/:workspaceId/production-work-orders/:workOrderId/transition',
      },
      writeModel: 'command_controlled',
      persistenceNote: '生产工单状态变化由 workflow command 控制，启动时进入 agent runtime outbox。',
    },
    {
      key: 'work_order_learning_entries',
      aggregateRoot: 'WorkOrderLearningEntry',
      collectionName: 'work_order_learning_entries',
      parentKey: 'production_work_orders',
      count: resources.workOrderLearningEntries.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/work-order-learning-entries',
        detail: '/api/workspaces/:workspaceId/work-order-learning-entries/:learningEntryId',
        update: '/api/workspaces/:workspaceId/work-order-learning-entries/:learningEntryId/sync',
      },
      writeModel: 'command_controlled',
      persistenceNote: '工单学习条目记录执行复盘后的知识同步状态，并通过知识库 intake outbox 幂等发送。',
    },
    {
      key: 'workflow_outbox_items',
      aggregateRoot: 'WorkflowOutboxItem',
      collectionName: 'workflow_outbox_items',
      count: resources.workflowOutboxItems.length,
      endpoints: {
        list: '/api/workflow-outbox',
        detail: '/api/workflow-outbox/:itemId',
        update: '/api/workflow-outbox/:itemId/retry',
      },
      writeModel: 'outbox_worker',
      persistenceNote: '所有外部副作用先写 outbox，worker 根据幂等键、重试策略和权限状态执行。',
    },
    {
      key: 'workflow_outbox_worker_runs',
      aggregateRoot: 'WorkflowOutboxWorkerRun',
      collectionName: 'workflow_outbox_worker_runs',
      count: resources.workflowOutboxWorkerRuns.length,
      endpoints: {
        list: '/api/workflow-outbox/worker-runs',
        detail: '/api/workflow-outbox/worker-runs/:runId',
        create: '/api/backend-worker/run-cycle',
      },
      writeModel: 'append_only_audit',
      persistenceNote: 'Worker run 是批次审计记录，由 backend worker cycle 扫描 workspace 后保存触发者、逐项回执、阻塞原因和统计。',
    },
    {
      key: 'connector_worker_runs',
      aggregateRoot: 'ConnectorWorkerRun',
      collectionName: 'connector_worker_runs',
      count: resources.connectorWorkerRuns.length,
      endpoints: {
        list: '/api/connector-workers/runs',
        detail: '/api/connector-workers/runs/:runId',
        create: '/api/connector-workers/run-batch',
      },
      writeModel: 'append_only_audit',
      persistenceNote: 'Connector worker run 是项目管理连接器的批次审计记录，保存 claim、lease、receipt、失败分类和死信统计。',
    },
    {
      key: 'backend_worker_cycles',
      aggregateRoot: 'BackendWorkerCycleRun',
      collectionName: 'backend_worker_cycles',
      count: resources.backendWorkerCycles.length,
      endpoints: {
        list: '/api/backend-worker/cycles',
        detail: '/api/backend-worker/cycles/:cycleId',
        create: '/api/backend-worker/run-cycle',
      },
      writeModel: 'append_only_audit',
      persistenceNote: 'Backend worker cycle 是跨 workspace 扫描记录，用于观察 outbox、connector job 和重试策略的运营结果。',
    },
    {
      key: 'agent_runtime_runs',
      aggregateRoot: 'AgentRuntimeRun',
      collectionName: 'agent_runtime_runs',
      count: resources.agentRuntimeRuns.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/agent_runtime_runs',
        detail: '/api/workspaces/:workspaceId/resources/agent_runtime_runs/:runId',
        create: '/api/workspaces/:workspaceId/agent-runtime/run',
      },
      writeModel: 'append_only_audit',
      persistenceNote: 'Agent run 是 AI 每次参与、调研、总结和工具调用的事实记录，保留输入、输出、审计事件和审批状态。',
    },
    {
      key: 'agent_traces',
      aggregateRoot: 'AgentTrace',
      collectionName: 'agent_traces',
      parentKey: 'agent_runtime_runs',
      count: resources.agentTraces.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/agent_traces',
        detail: '/api/workspaces/:workspaceId/resources/agent_traces/:traceId',
      },
      writeModel: 'read_model',
      persistenceNote: 'AgentTrace 由 AgentRuntimeRun 和频道 AI 角色投影生成，用于观察工具调用、审批策略和下一步交接。',
    },
    {
      key: 'agent_skills',
      aggregateRoot: 'AgentSkillDefinition',
      collectionName: 'agent_skills',
      count: resources.agentSkills.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/agent_skills',
        detail: '/api/workspaces/:workspaceId/resources/agent_skills/:skillId',
        create: '/api/workspaces/:workspaceId/resources/agent_skills',
        update: '/api/workspaces/:workspaceId/resources/agent_skills/:skillId',
      },
      writeModel: 'command_controlled',
      persistenceNote: '轻量 Agent skill 保存本地 prompt 片段和适用任务类型，用于 Agent Platform 上线前的 SignalHub 穿透测试。',
    },
    {
      key: 'agent_memories',
      aggregateRoot: 'AgentMemoryRecord',
      collectionName: 'agent_memories',
      count: resources.agentMemories.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/agent_memories',
        detail: '/api/workspaces/:workspaceId/resources/agent_memories/:memoryId',
      },
      writeModel: 'append_only_audit',
      persistenceNote: '轻量 Agent memory 是本地中长期记忆事实，记录来源 refs、重要度和 horizon，后续可迁移到 Agent Platform。',
    },
    {
      key: 'backend_resource_mutation_receipts',
      aggregateRoot: 'BackendResourceMutationBatchReceipt',
      collectionName: 'backend_resource_mutation_receipts',
      count: resources.backendResourceMutationReceipts.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/backend_resource_mutation_receipts',
        detail: '/api/workspaces/:workspaceId/resources/backend_resource_mutation_receipts/:receiptId',
        create: '/api/workspaces/:workspaceId/resource-mutations/run-batch',
      },
      writeModel: 'append_only_audit',
      persistenceNote: '资源批次写入 receipt 记录幂等键、每个资源步骤状态、部分失败和跳过步骤，供后台运营追踪。',
    },
    {
      key: 'notification_delivery_intents',
      aggregateRoot: 'SignalHubNotificationDeliveryIntent',
      collectionName: 'notification_delivery_intents',
      parentKey: 'channel_messages',
      count: resources.notificationDeliveryIntents.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/notification_delivery_intents',
        detail: '/api/workspaces/:workspaceId/resources/notification_delivery_intents/:intentId',
        create: '/api/workspaces/:workspaceId/resource-mutations/run-batch',
      },
      writeModel: 'outbox_worker',
      persistenceNote: '通知投递 intent 保存 SignalHub 本地 inbox 到即时或摘要投递的幂等队列事实，实际外部通知通道仍由后续 worker/adapter 执行。',
    },
    {
      key: 'notification_delivery_receipts',
      aggregateRoot: 'SignalHubNotificationDeliveryReceipt',
      collectionName: 'notification_delivery_receipts',
      parentKey: 'notification_delivery_intents',
      count: resources.notificationDeliveryReceipts.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/notification_delivery_receipts',
        detail: '/api/workspaces/:workspaceId/resources/notification_delivery_receipts/:receiptId',
        create: '/api/workspaces/:workspaceId/resource-mutations/run-batch',
      },
      writeModel: 'append_only_audit',
      persistenceNote: '通知投递 receipt 记录 queued、scheduled、suppressed 或 delivered 的本地处理结果，用于幂等回放、运营排障和用户通知偏好审计。',
    },
    {
      key: 'agent_model_providers',
      aggregateRoot: 'AgentModelProvider',
      collectionName: 'agent_model_providers',
      count: resources.agentModelProviders.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/agent_model_providers',
        detail: '/api/workspaces/:workspaceId/resources/agent_model_providers/:providerId',
      },
      writeModel: 'read_model',
      persistenceNote: '模型厂商 catalog 是平台级默认配置，管理员可在后端资源层覆盖 provider 元数据。',
    },
    {
      key: 'agent_model_routes',
      aggregateRoot: 'AgentModelRoute',
      collectionName: 'agent_model_routes',
      count: resources.agentModelRoutes.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/agent_model_routes',
        detail: '/api/workspaces/:workspaceId/resources/agent_model_routes/:routeId',
        update: '/api/workspaces/:workspaceId/resources/agent_model_routes/:routeId',
      },
      writeModel: 'approval_required',
      persistenceNote: 'Agent 工作负载到模型厂商、模型名、fallback 和敏感数据策略的路由表，写入必须经集成管理员权限校验。',
    },
    {
      key: 'managed_agents',
      aggregateRoot: 'ManagedAgent',
      collectionName: 'managed_agents',
      count: resources.managedAgents.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/managed_agents',
        detail: '/api/workspaces/:workspaceId/resources/managed_agents/:agentId',
        create: '/api/workspaces/:workspaceId/resources/managed_agents',
        update: '/api/workspaces/:workspaceId/resources/managed_agents/:agentId',
      },
      writeModel: 'approval_required',
      persistenceNote: 'ManagedAgent 保存用户创建和外部引入的 Agent 定义，供频道、文档讨论和 / Agent 对话复用。',
    },
    {
      key: 'service_credentials',
      aggregateRoot: 'ServiceCredential',
      collectionName: 'service_credentials',
      count: resources.serviceCredentials.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/service_credentials',
        detail: '/api/workspaces/:workspaceId/resources/service_credentials/:credentialId',
        update: '/api/workspaces/:workspaceId/resources/service_credentials/:credentialId',
      },
      writeModel: 'approval_required',
      persistenceNote: '服务凭据只保存 secret ref、scope 和状态，不保存明文密钥。',
    },
    {
      key: 'role_bindings',
      aggregateRoot: 'EnterpriseRoleBinding',
      collectionName: 'role_bindings',
      count: resources.roleBindings.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/role_bindings',
        detail: '/api/workspaces/:workspaceId/resources/role_bindings/:bindingId',
        create: '/api/workspaces/:workspaceId/resources/role_bindings/:bindingId',
        update: '/api/workspaces/:workspaceId/resources/role_bindings/:bindingId',
      },
      writeModel: 'approval_required',
      persistenceNote: 'RBAC 角色绑定保存 principal、role、scope 和显式 allowedActions，写入必须经 rbac.manage 授权并审计。',
    },
    {
      key: 'connector_remediation_records',
      aggregateRoot: 'ConnectorRemediationRecord',
      collectionName: 'connector_remediation_records',
      parentKey: 'connector_jobs',
      count: resources.connectorRemediationRecords.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/resources/connector_remediation_records',
        detail: '/api/workspaces/:workspaceId/resources/connector_remediation_records/:recordId',
        create: '/api/workspaces/:workspaceId/connector-jobs/:jobId/remediation',
      },
      writeModel: 'append_only_audit',
      persistenceNote: '连接器处置记录保存故障分类、处置动作、重放结果和审计事件，用于把 dead-letter 从告警升级为可运营闭环。',
    },
    {
      key: 'audit_events',
      aggregateRoot: 'AuditEvent',
      collectionName: 'audit_events',
      count: resources.auditEvents.length,
      endpoints: {
        list: '/api/workspaces/:workspaceId/audit-events',
        detail: '/api/workspaces/:workspaceId/audit-events/:eventId',
        create: '/api/workspaces/:workspaceId/audit-events',
      },
      writeModel: 'append_only_audit',
      persistenceNote: '审计事件是 AI/人类关键动作事实日志，用于追溯、事件抽屉和后续读模型投影。',
    },
  ];
}

export function buildBackendApiContract(): BackendApiCapabilityContract[] {
  return [
    {
      capability: 'channels',
      resources: [
        'channels',
        'channel_sections',
        'channel_members',
        'channel_messages',
        'channel_threads',
        'channel_discussions',
        'channel_pinned_items',
        'channel_canvases',
        'channel_canvas_blocks',
        'channel_lists',
        'channel_list_items',
        'channel_huddle_notes',
        'notification_delivery_intents',
        'notification_delivery_receipts',
        'cognitive_diffs',
      ],
      endpoints: [
        'GET /api/workspaces/:workspaceId/channels',
        'POST /api/workspaces/:workspaceId/channels',
        'POST /api/workspaces/:workspaceId/channels/:channelId/invitations',
        'POST /api/workspaces/:workspaceId/channels/:channelId/invitations/:memberId/decision',
        'POST /api/workspaces/:workspaceId/channels/:channelId/messages',
        'POST /api/workspaces/:workspaceId/channels/:channelId/threads',
        'POST /api/workspaces/:workspaceId/channels/:channelId/discussions',
        'POST /api/workspaces/:workspaceId/channels/:channelId/pins',
        'POST /api/workspaces/:workspaceId/channels/:channelId/huddle-notes',
        'POST /api/workspaces/:workspaceId/channels/:channelId/huddle-notes/:noteId/list-items',
        'POST /api/workspaces/:workspaceId/channels/:channelId/huddle-notes/:noteId/opportunity-drafts',
        'GET /api/workspaces/:workspaceId/resources/channel_canvases',
        'PATCH /api/workspaces/:workspaceId/resources/channel_canvases/:canvasId',
        'GET /api/workspaces/:workspaceId/resources/channel_canvas_blocks',
        'POST /api/workspaces/:workspaceId/resources/channel_canvas_blocks',
        'GET /api/workspaces/:workspaceId/resources/channel_lists',
        'PATCH /api/workspaces/:workspaceId/resources/channel_lists/:listId',
        'GET /api/workspaces/:workspaceId/resources/channel_list_items',
        'POST /api/workspaces/:workspaceId/resources/channel_list_items',
        'GET /api/workspaces/:workspaceId/resources/channel_huddle_notes',
        'POST /api/workspaces/:workspaceId/resources/channel_huddle_notes',
        'GET /api/workspaces/:workspaceId/resources/notification_delivery_intents',
        'GET /api/workspaces/:workspaceId/resources/notification_delivery_receipts',
        'GET /api/workspaces/:workspaceId/channels/:channelId/daily-diffs',
        'POST /api/workspaces/:workspaceId/channels/:channelId/daily-diffs',
      ],
      notes: ['频道是权限与 AI 参与边界，消息追加写入后可触发总结、Daily Diff、知识包和 Idea 候选。'],
    },
    {
      capability: 'knowledge',
      resources: ['knowledge_candidates', 'channel_knowledge_packets', 'knowledge_interaction_records'],
      endpoints: [
        'GET /api/workspaces/:workspaceId/knowledge-candidates',
        'POST /api/workspaces/:workspaceId/channels/:channelId/knowledge-packets/:packetId/review',
        'GET /api/workspaces/:workspaceId/knowledge-interactions',
        'POST /api/knowledge/intake',
      ],
      notes: ['知识同步必须携带权限、证据链、向量提示和幂等键，知识库回调只生成 Signal、阻塞或建议动作。'],
    },
    {
      capability: 'opportunity-lifecycle',
      resources: [
        'signals',
        'opportunities',
        'ideas',
        'idea_research_dossiers',
        'project_initiation_packages',
        'project_handoff_payloads',
        'post_launch_review_sessions',
      ],
      endpoints: [
        'GET /api/workspaces/:workspaceId/channels/:channelId/signals',
        'GET /api/workspaces/:workspaceId/channels/:channelId/opportunities',
        'GET /api/workspaces/:workspaceId/channels/:channelId/ideas',
        'GET /api/workspaces/:workspaceId/idea-research-dossiers',
        'POST /api/workspaces/:workspaceId/commands/approved-action-idea-promotion',
        'POST /api/workspaces/:workspaceId/commands/idea-owner-assignment',
        'POST /api/workspaces/:workspaceId/commands/idea-research-complete',
        'GET /api/workspaces/:workspaceId/channels/:channelId/project-packages',
        'POST /api/workspaces/:workspaceId/commands/project-submit',
        'POST /api/workspaces/:workspaceId/commands/project-approve',
        'POST /api/workspaces/:workspaceId/commands/learning-impact',
        'GET /api/workspaces/:workspaceId/project-handoffs',
        'GET /api/workspaces/:workspaceId/channels/:channelId/review-sessions',
      ],
      notes: ['机会生命周期从 Signal 聚合到 Opportunity，再进入 Idea、立项、交接和复盘，避免前端用单一 selectedIdea 串联所有模块。'],
    },
    {
      capability: 'production',
      resources: ['actions', 'production_work_orders', 'work_order_learning_entries'],
      endpoints: [
        'POST /api/workspaces/:workspaceId/commands/action-decision',
        'POST /api/workspaces/:workspaceId/commands/work-order-transition',
        'POST /api/workspaces/:workspaceId/commands/learning-sync',
      ],
      notes: ['高风险动作和生产工单通过 workflow command 写入，不允许 UI 直接改数据库状态。'],
    },
    {
      capability: 'external-scanner',
      resources: ['external_information_sources', 'external_scanner_jobs', 'external_information_scan_runs'],
      endpoints: [
        'GET /api/workspaces/:workspaceId/channels/:channelId/external-sources',
        'POST /api/workspaces/:workspaceId/channels/:channelId/external-sources',
        'POST /api/external-scanner/jobs',
        'POST /api/external-scanner/webhooks/results',
        'GET /api/workspaces/:workspaceId/channels/:channelId/external-scan-runs',
      ],
      notes: ['外部扫描由独立服务执行，Cognitive OS 只维护信息源、创建扫描任务合同、接收 webhook 结果并等待频道管理员确认。'],
    },
    {
      capability: 'workflow-outbox',
      resources: [
        'workflow_outbox_items',
        'workflow_outbox_worker_runs',
        'connector_worker_runs',
        'connector_remediation_records',
        'backend_worker_cycles',
      ],
      endpoints: [
        'GET /api/workflow-outbox',
        'POST /api/workflow-outbox/:itemId/retry',
        'POST /api/backend-worker/run-cycle',
        'GET /api/backend-worker/cycles',
        'GET /api/workspaces/:workspaceId/operations/innovation',
        'GET /api/workspaces/:workspaceId/worker-health',
        'GET /api/workspaces/:workspaceId/metrics',
        'POST /api/workflow-outbox/run-batch',
        'GET /api/workflow-outbox/worker-runs',
        'GET /api/connector-workers/runs',
      ],
      notes: ['Backend worker cycle 统一扫描 workspace outbox 与 connector job，独立 outbox/connector worker 保留 dead-letter、阻塞原因、幂等结果和批次审计。'],
    },
    {
      capability: 'agent-runtime',
      resources: [
        'agent_runtime_runs',
        'agent_traces',
        'agent_skills',
        'agent_memories',
        'managed_agents',
        'channel_messages',
        'audit_events',
      ],
      endpoints: [
        'POST /api/workspaces/:workspaceId/agent-runtime/run',
        'GET /api/workspaces/:workspaceId/resources/agent_runtime_runs',
        'GET /api/workspaces/:workspaceId/resources/agent_traces',
        'GET /api/workspaces/:workspaceId/resources/agent_skills',
        'GET /api/workspaces/:workspaceId/resources/agent_memories',
      ],
      notes: ['每次 AI 介入都必须生成 AgentRuntimeRun，方便回放输入、输出、引用证据和审批状态。'],
    },
    {
      capability: 'governance',
      resources: ['channel_members', 'actions', 'role_bindings', 'audit_events'],
      endpoints: [
        'GET /api/workspaces/:workspaceId/channels/:channelId/governance-policy',
        'POST /api/workspaces/:workspaceId/governance-approvals/:outboxItemId/decision',
        'GET /api/workspaces/:workspaceId/audit-events',
      ],
      notes: ['治理 API 负责频道管理员确认、AI 角色权限、跨频道推荐许可和高风险审批链。'],
    },
  ];
}
