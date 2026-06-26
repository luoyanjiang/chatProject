import {
  actionItems,
  channelMembers,
  channelMessages,
  channels,
  cognitiveDiffs,
  externalInformationSources,
  ideas,
  topics,
} from './sampleData';
import {
  buildExternalInformationScanRun,
  buildExternalScannerJob,
  type IdeaCandidateFeedbackCounts,
} from './channelInsights';
import {
  buildSignalsFromChannelMessages,
  buildSignalsFromExternalScanRuns,
  promoteSignalsToOpportunity,
} from './opportunitySignals';
import { materializeChannelWorkArtifactsForTemplate } from './channelWorkArtifacts';
import { createChannelCanvasFromTemplate } from './channelCanvasTemplates';
import { getChannelDefaultCanvasSourceRef } from './channelDefaultCanvas';
import { buildChannelPinnedItem } from './channelPins';
import { buildKnowledgeCandidates } from './selectors';
import type { ChannelLifecycleStageKey, ChannelWorkspaceTabKey, UserChannelPreference } from './workspaceNavigation';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import type { EnterpriseRoleBinding } from './enterpriseAccess';
import {
  buildAgentModelProviderCatalog,
  buildDefaultAgentModelRoutes,
  buildDefaultAgentModelServiceCredentials,
  mergeAgentModelProviderCatalog,
  mergeAgentModelServiceCredentials,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelServiceCredential,
} from './agentModelSettings';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';
import type { PersonalAgentWorkflowDraft } from './channelWorkflowDrafts';
import type { SignalHubSearchSubscription } from './signalHubSearchSubscriptions';
import type {
  ActionItem,
  AgentFeedbackRecord,
  AgentMemoryRecord,
  AgentRecommendationProposal,
  AgentRuntimeRun,
  AgentSkillDefinition,
  AuditEvent,
  BackendWorkerCycleRun,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelHuddleNote,
  ChannelList,
  ChannelListItem,
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
  WorkflowReliabilityRecord,
  ChannelIdeaCandidate,
  ChannelKnowledgePacket,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelSection,
  ChannelSmartLinkKey,
  ChannelThread,
  CognitiveDiff,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ContextSignalProjection,
  ContextSnapshotProjection,
  ExternalInformationScanRun,
  ExternalScannerJob,
  ExternalInformationSource,
  IdeaRecord,
  IdeaResearchDossier,
  KnowledgeCandidate,
  KnowledgeInteractionRecord,
  ManagedAgentDefinition,
  Opportunity,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
  ProductionWorkOrder,
  PersonalAgentWorkflowDraftSubmissionReceipt,
  Signal,
  SignalHubNotificationDeliveryIntent,
  SignalHubNotificationDeliveryReceipt,
  Topic,
  WorkOrderLearningEntry,
} from './types';

export const COGNITIVE_OS_SNAPSHOT_VERSION = 'cognitive-os.snapshot.v6';
export const COGNITIVE_OS_STORAGE_KEY = 'cognitive-os:workspace-snapshot:v1';

export type CognitiveOsWorkspaceView =
  | 'channels'
  | 'channelManagement'
  | 'dms'
  | 'huddles'
  | 'directory'
  | 'inbox'
  | 'search'
  | 'context'
  | 'diff'
  | 'radar'
  | 'actions'
  | 'ideas'
  | 'knowledge'
  | 'review'
  | 'package'
  | 'pipeline'
  | 'workOrders'
  | 'jobs'
  | 'agents'
  | 'settings';

export interface CognitiveOsUiState {
  activeView: CognitiveOsWorkspaceView;
  selectedChannelId: string;
  selectedIdeaId: string;
  activeChannelTab: ChannelWorkspaceTabKey;
  activeChannelLifecycleStage: ChannelLifecycleStageKey;
  activeChannelSmartLink: ChannelSmartLinkKey;
  handoffTargetSystem: ProjectManagementTargetSystem;
}

export interface CognitiveOsSnapshot {
  schemaVersion: typeof COGNITIVE_OS_SNAPSHOT_VERSION;
  persistedAt: string;
  uiState: CognitiveOsUiState;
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
  channelWorkflowDrafts: ChannelWorkflowDraft[];
  channelWorkflowRuns: ChannelWorkflowRun[];
  workflowReliabilityRecords: WorkflowReliabilityRecord[];
  channelMembers: ChannelMember[];
  channelMessages: ChannelMessage[];
  topics: Topic[];
  cognitiveDiffs: CognitiveDiff[];
  externalInformationSources: ExternalInformationSource[];
  externalScannerJobs: ExternalScannerJob[];
  externalInformationScanRuns: ExternalInformationScanRun[];
  actions: ActionItem[];
  signals: Signal[];
  opportunities: Opportunity[];
  ideas: IdeaRecord[];
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  handoffStatuses: Record<string, ProjectHandoffPayload['status']>;
  workOrderOverrides: Record<string, ProductionWorkOrder>;
  learningEntryOverrides: Record<string, WorkOrderLearningEntry>;
  promotedReviewActionIds: Record<string, boolean>;
  channelKnowledgePacketStatuses: Record<string, ChannelKnowledgePacket['reviewStatus']>;
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  channelIdeaCandidateFeedbackCounts: Record<string, IdeaCandidateFeedbackCounts>;
  ideaResearchDossierStatuses: Record<string, IdeaResearchDossier['status']>;
  connectorConfigs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorJobs: Record<string, ProjectManagementConnectorJob>;
  connectorRequests: Record<string, ProjectManagementConnectorRequest>;
  connectorRemediationRecords: ConnectorRemediationRecord[];
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  agentSkills: AgentSkillDefinition[];
  agentMemories: AgentMemoryRecord[];
  managedAgents: ManagedAgentDefinition[];
  contextSignals: ContextSignalProjection[];
  contextSnapshots: ContextSnapshotProjection[];
  agentFeedbackRecords: AgentFeedbackRecord[];
  agentRecommendationProposals: AgentRecommendationProposal[];
  personalAgentWorkflowDrafts: PersonalAgentWorkflowDraft[];
  personalAgentSubmissionReceipts: PersonalAgentWorkflowDraftSubmissionReceipt[];
  serviceCredentials: AgentModelServiceCredential[];
  roleBindings: EnterpriseRoleBinding[];
  backendWorkerCycles: BackendWorkerCycleRun[];
  backendResourceMutationReceipts: BackendResourceMutationBatchReceipt[];
  notificationDeliveryIntents: SignalHubNotificationDeliveryIntent[];
  notificationDeliveryReceipts: SignalHubNotificationDeliveryReceipt[];
  savedSearchSubscriptions: SignalHubSearchSubscription[];
  agentRuntimeRuns: AgentRuntimeRun[];
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
  connectorWorkerRuns: ConnectorWorkerRun[];
  auditEvents: AuditEvent[];
}

export interface SnapshotStorage {
  read: () => string | undefined;
  write: (value: string) => void;
  clear: () => void;
}

export interface CognitiveOsMockApi {
  loadSnapshot: () => Promise<CognitiveOsSnapshot>;
  saveSnapshot: (snapshot: CognitiveOsSnapshot) => Promise<CognitiveOsSnapshot>;
  patchSnapshot: (patch: Partial<CognitiveOsSnapshot>) => Promise<CognitiveOsSnapshot>;
  appendAuditEvent: (event: AuditEvent, limit?: number) => Promise<CognitiveOsSnapshot>;
  clearSnapshot: () => Promise<CognitiveOsSnapshot>;
}

const defaultConnectorConfigs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig> = {
  generic: {
    targetSystem: 'generic',
    enabled: true,
    mode: 'live',
    configuredSecrets: [],
    ownerRole: 'platform-admin',
    lastValidatedAt: new Date(0).toISOString(),
  },
  plane: {
    targetSystem: 'plane',
    enabled: true,
    mode: 'mock',
    configuredSecrets: [],
    ownerRole: 'platform-admin',
  },
  linear: {
    targetSystem: 'linear',
    enabled: true,
    mode: 'mock',
    configuredSecrets: [],
    ownerRole: 'platform-admin',
  },
  jira: {
    targetSystem: 'jira',
    enabled: true,
    mode: 'live',
    configuredSecrets: ['JIRA_BASE_URL', 'JIRA_EMAIL'],
    ownerRole: 'platform-admin',
    jira: {
      authMode: 'api_token',
      deploymentKind: 'cloud',
      fieldMap: {
        epicLink: '',
        epicName: '',
        labels: '',
        sourceId: 'customfield_12000',
        traceability: 'customfield_12001',
      },
      issueTypeMap: {
        epic: 'Epic',
        subtask: 'Sub-task',
        workItem: 'Task',
      },
      secretRefs: {
        apiToken: 'secret://jira/api-token',
        baseUrl: 'secret://jira/base-url',
        email: 'secret://jira/email',
        projectKey: 'secret://jira/project-key',
        webhookSecret: 'secret://jira/webhook-secret',
      },
    },
  },
  feishu: {
    targetSystem: 'feishu',
    enabled: false,
    mode: 'mock',
    configuredSecrets: [],
    ownerRole: 'platform-admin',
  },
};

const defaultUserChannelPreferences: Record<string, UserChannelPreference> = {
  'channel-sales': {
    channelId: 'channel-sales',
    isJoined: true,
    isFollowed: false,
    isPinned: true,
    lastVisitedAt: '2026-05-21T08:00:00.000Z',
    notificationLevel: 'all',
  },
  'channel-customer-insight': {
    channelId: 'channel-customer-insight',
    isJoined: false,
    isFollowed: true,
    isPinned: false,
    lastVisitedAt: '2026-05-21T07:30:00.000Z',
    notificationLevel: 'mentions',
  },
  'channel-review': {
    channelId: 'channel-review',
    isJoined: true,
    isFollowed: false,
    isPinned: false,
    lastVisitedAt: '2026-05-20T11:00:00.000Z',
    notificationLevel: 'digest',
  },
};

const isObjectRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const arrayOr = <T>(value: unknown, fallback: T[]): T[] => (Array.isArray(value) ? (value as T[]) : fallback);

const recordOr = <T>(value: unknown, fallback: Record<string, T>): Record<string, T> =>
  isObjectRecord(value) ? (value as Record<string, T>) : fallback;

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

const workspaceViews: CognitiveOsWorkspaceView[] = [
  'channels',
  'channelManagement',
  'dms',
  'huddles',
  'directory',
  'inbox',
  'search',
  'context',
  'diff',
  'radar',
  'actions',
  'ideas',
  'knowledge',
  'review',
  'package',
  'pipeline',
  'workOrders',
  'jobs',
  'agents',
  'settings',
];

const smartLinks: ChannelSmartLinkKey[] = ['summary', 'diff', 'radar', 'actions', 'knowledge', 'review', 'governance'];

const channelTabs: ChannelWorkspaceTabKey[] = [
  'workbench',
  'discussion',
  'summary',
  'canvas',
  'lists',
  'priority',
  'ideas',
  'validation',
  'package',
  'handoff',
  'workOrders',
  'review',
  'knowledge',
  'governance',
];

const channelLifecycleStages: ChannelLifecycleStageKey[] = [
  'summary',
  'priority',
  'ideas',
  'validation',
  'package',
  'handoff',
  'workOrders',
  'review',
  'knowledge',
];

const targetSystems: ProjectManagementTargetSystem[] = ['generic', 'plane', 'linear', 'jira', 'feishu'];

const memberOf = <T extends string>(value: unknown, options: T[], fallback: T): T =>
  typeof value === 'string' && options.includes(value as T) ? (value as T) : fallback;

const normalizeChannelSuiteFields = (channel: Channel): Channel => ({
  ...channel,
  visibility: channel.visibility ?? 'public',
  roomMode: channel.roomMode ?? 'standard',
  templateKind:
    channel.templateKind ??
    (channel.type === '议题型'
      ? 'opportunity_discovery'
      : channel.type === '项目型'
        ? 'project_handoff'
        : channel.type === '复盘型'
          ? 'post_launch_review'
          : 'domain_knowledge'),
  aiMemoryMode: channel.aiMemoryMode ?? 'standard',
});

const normalizeChannelList = (list: ChannelList): ChannelList => ({
  ...list,
  title:
    list.title === '验证实验表'
      ? '项目任务表'
      : list.title === '验证决策表'
        ? '决策记录表'
        : list.title,
});

const normalizeChannelHuddleNote = (note: ChannelHuddleNote): ChannelHuddleNote => ({
  ...note,
  summary: note.summary ?? `AI 总结：${note.title} 已沉淀为会议记录，后续可按行动建议继续推进。`,
  actionRecommendations:
    note.actionRecommendations ??
    (note.todos.length > 0
      ? note.todos.map((todo) => `${todo}，并确认负责人、截止时间和所需材料。`)
      : ['确认会议结论的负责人、截止时间和后续同步方式。']),
});

const normalizeConnectorReceipt = (value: unknown): ProjectManagementConnectorReceipt | undefined => {
  if (!isObjectRecord(value)) {
    return undefined;
  }

  return {
    ...(value as unknown as ProjectManagementConnectorReceipt),
    externalItemIds: arrayOr<ProjectManagementConnectorReceipt['externalItemIds'][number]>(
      value.externalItemIds,
      [],
    ),
    externalDocumentIds: arrayOr<ProjectManagementConnectorReceipt['externalDocumentIds'][number]>(
      value.externalDocumentIds,
      [],
    ),
  };
};

const normalizeConnectorJobs = (
  value: unknown,
  fallback: Record<string, ProjectManagementConnectorJob>,
): Record<string, ProjectManagementConnectorJob> =>
  Object.fromEntries(
    Object.entries(recordOr<ProjectManagementConnectorJob>(value, fallback)).map(([key, job]) => {
      const receipt = normalizeConnectorReceipt((job as { receipt?: unknown }).receipt);

      return [
        key,
        receipt
          ? {
              ...job,
              receipt,
            }
          : job,
      ];
    }),
  );

const normalizeUiState = (value: unknown, base: CognitiveOsUiState): CognitiveOsUiState => {
  const input = isObjectRecord(value) ? value : {};
  const activeChannelTab = memberOf(input.activeChannelTab, channelTabs, base.activeChannelTab);
  const activeLifecycleStageFallback = memberOf(activeChannelTab, channelLifecycleStages, base.activeChannelLifecycleStage);

  return {
    activeView: memberOf(input.activeView, workspaceViews, base.activeView),
    selectedChannelId: typeof input.selectedChannelId === 'string' ? input.selectedChannelId : base.selectedChannelId,
    selectedIdeaId: typeof input.selectedIdeaId === 'string' ? input.selectedIdeaId : base.selectedIdeaId,
    activeChannelTab,
    activeChannelLifecycleStage: memberOf(
      input.activeChannelLifecycleStage,
      channelLifecycleStages,
      activeLifecycleStageFallback,
    ),
    activeChannelSmartLink: memberOf(input.activeChannelSmartLink, smartLinks, base.activeChannelSmartLink),
    handoffTargetSystem: memberOf(input.handoffTargetSystem, targetSystems, base.handoffTargetSystem),
  };
};

export function createInitialCognitiveOsSnapshot(now = new Date(0).toISOString()): CognitiveOsSnapshot {
  const externalScannerJobs = externalInformationSources
    .filter((source) => source.enabled)
    .map((source) => buildExternalScannerJob(source, 'external-scanner-scheduler', now));
  const externalInformationScanRuns = externalInformationSources
    .filter((source) => source.enabled)
    .map((source) => buildExternalInformationScanRun(source, now));
  const signals = [
    ...buildSignalsFromChannelMessages({
      channels,
      messages: channelMessages,
      now,
      topics,
    }),
    ...buildSignalsFromExternalScanRuns({
      now,
      scanRuns: externalInformationScanRuns,
      sources: externalInformationSources,
    }),
  ];
  const budgetRoiSignals = signals.filter(
    (signal) =>
      signal.channelIds.includes('channel-sales') &&
      (signal.ontologyRefs.includes('topic-budget-approval') ||
        signal.ontologyRefs.includes('topic-roi-proof') ||
        signal.tags.some((tag) => /预算|ROI/.test(tag))),
  );
  const opportunities =
    budgetRoiSignals.length > 0
      ? [
          promoteSignalsToOpportunity({
            id: 'opp-budget-roi',
            title: '中型客户预算审批 ROI 证明机会',
            signals: budgetRoiSignals,
            now,
            ownerRole: '频道管理员',
            relatedIdeaIds: ['idea-roi'],
          }),
        ]
      : [];
  const domainValidationArtifacts = [
    {
      channelId: 'channel-sales',
      sourceRefs: ['idea:idea-roi'],
    },
    {
      channelId: 'channel-owned',
      sourceRefs: [],
    },
    {
      channelId: 'channel-c2b',
      sourceRefs: [],
    },
  ].map(({ channelId, sourceRefs }) =>
    materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId,
      now,
      sourceRefs,
      templateKind: 'idea_validation',
    }),
  );
  const initialWorkArtifacts = {
    canvasBlocks: domainValidationArtifacts.flatMap((artifact) => artifact.canvasBlocks),
    canvases: domainValidationArtifacts.flatMap((artifact) => artifact.canvases),
    listItems: domainValidationArtifacts.flatMap((artifact) => artifact.listItems),
    lists: domainValidationArtifacts.flatMap((artifact) => artifact.lists),
  };
  const projectBrdArtifacts = channels
    .filter((channel) => channel.templateKind === 'project_handoff')
    .map((channel) =>
      createChannelCanvasFromTemplate({
        actorId: 'member-sales-owner',
        channelId: channel.id,
        now,
        templateId: 'project_brd',
      }),
    )
    .filter((artifact): artifact is NonNullable<typeof artifact> => Boolean(artifact))
    .map((artifact) => ({
      ...artifact,
      canvas: {
        ...artifact.canvas,
        sourceRefs: uniqueStrings([
          ...artifact.canvas.sourceRefs,
          getChannelDefaultCanvasSourceRef(artifact.canvas.channelId),
        ]),
      },
    }));
  const projectBrdPinnedItems = projectBrdArtifacts.map(({ canvas }) =>
    buildChannelPinnedItem({
      channelId: canvas.channelId,
      kind: 'canvas',
      label: canvas.title,
      pinnedAt: now,
      pinnedBy: 'member-sales-owner',
      sourceRef: `canvas:${canvas.id}`,
    }),
  );

  return {
    schemaVersion: COGNITIVE_OS_SNAPSHOT_VERSION,
    persistedAt: now,
    uiState: {
      activeView: 'channels',
      selectedChannelId: channels[0].id,
      selectedIdeaId: ideas[0].id,
      activeChannelTab: 'summary',
      activeChannelLifecycleStage: 'summary',
      activeChannelSmartLink: 'summary',
      handoffTargetSystem: 'generic',
    },
    channels: channels.map(normalizeChannelSuiteFields),
    channelSections: [],
    channelThreads: [],
    channelDiscussions: [],
    channelPinnedItems: projectBrdPinnedItems,
    channelCanvases: [...initialWorkArtifacts.canvases, ...projectBrdArtifacts.map((artifact) => artifact.canvas)],
    channelCanvasBlocks: [...initialWorkArtifacts.canvasBlocks, ...projectBrdArtifacts.flatMap((artifact) => artifact.blocks)],
    channelLists: initialWorkArtifacts.lists,
    channelListItems: initialWorkArtifacts.listItems,
    channelHuddleNotes: [],
    channelWorkflowDrafts: [],
    channelWorkflowRuns: [],
    workflowReliabilityRecords: [],
    channelMembers,
    channelMessages,
    topics,
    cognitiveDiffs,
    externalInformationSources,
    externalScannerJobs,
    externalInformationScanRuns,
    actions: actionItems,
    signals,
    opportunities,
    ideas,
    knowledgeInteractionRecords: [],
    knowledgeCandidates: buildKnowledgeCandidates(ideas, cognitiveDiffs),
    userChannelPreferences: defaultUserChannelPreferences,
    projectStatuses: {},
    handoffStatuses: {},
    workOrderOverrides: {},
    learningEntryOverrides: {},
    promotedReviewActionIds: {},
    channelKnowledgePacketStatuses: {},
    channelIdeaCandidateStatuses: {},
    channelIdeaCandidateFeedbackCounts: {},
    ideaResearchDossierStatuses: {},
    connectorConfigs: defaultConnectorConfigs,
    connectorJobs: {},
    connectorRequests: {},
    connectorRemediationRecords: [],
    agentModelProviders: buildAgentModelProviderCatalog(),
    agentModelRoutes: buildDefaultAgentModelRoutes(),
    agentSkills: [],
    agentMemories: [],
    managedAgents: [],
    contextSignals: [],
    contextSnapshots: [],
    agentFeedbackRecords: [],
    agentRecommendationProposals: [],
    personalAgentWorkflowDrafts: [],
    personalAgentSubmissionReceipts: [],
    serviceCredentials: buildDefaultAgentModelServiceCredentials(),
    roleBindings: [],
    backendWorkerCycles: [],
    backendResourceMutationReceipts: [],
    notificationDeliveryIntents: [],
    notificationDeliveryReceipts: [],
    savedSearchSubscriptions: [],
    agentRuntimeRuns: [],
    workflowOutboxItems: [],
    workflowOutboxWorkerRuns: [],
    connectorWorkerRuns: [],
    auditEvents: [],
  };
}

export function normalizeCognitiveOsSnapshot(
  value: unknown,
  now = new Date(0).toISOString(),
): CognitiveOsSnapshot {
  const base = createInitialCognitiveOsSnapshot(now);
  const input = isObjectRecord(value) ? value : {};

  return {
    schemaVersion: COGNITIVE_OS_SNAPSHOT_VERSION,
    persistedAt: typeof input.persistedAt === 'string' ? input.persistedAt : now,
    uiState: normalizeUiState(input.uiState, base.uiState),
    channels: arrayOr<Channel>(input.channels, base.channels).map(normalizeChannelSuiteFields),
    channelSections: arrayOr<ChannelSection>(input.channelSections, base.channelSections),
    channelThreads: arrayOr<ChannelThread>(input.channelThreads, base.channelThreads),
    channelDiscussions: arrayOr<ChannelDiscussion>(input.channelDiscussions, base.channelDiscussions),
    channelPinnedItems: arrayOr<ChannelPinnedItem>(input.channelPinnedItems, []),
    channelCanvases: arrayOr<ChannelCanvas>(input.channelCanvases, []),
    channelCanvasBlocks: arrayOr<ChannelCanvasBlock>(input.channelCanvasBlocks, []),
    channelLists: arrayOr<ChannelList>(input.channelLists, []).map(normalizeChannelList),
    channelListItems: arrayOr<ChannelListItem>(input.channelListItems, []),
    channelHuddleNotes: arrayOr<ChannelHuddleNote>(input.channelHuddleNotes, []).map(normalizeChannelHuddleNote),
    channelWorkflowDrafts: arrayOr<ChannelWorkflowDraft>(input.channelWorkflowDrafts, []),
    channelWorkflowRuns: arrayOr<ChannelWorkflowRun>(input.channelWorkflowRuns, []),
    workflowReliabilityRecords: arrayOr<WorkflowReliabilityRecord>(input.workflowReliabilityRecords, []),
    channelMembers: arrayOr<ChannelMember>(input.channelMembers, base.channelMembers),
    channelMessages: arrayOr<ChannelMessage>(input.channelMessages, base.channelMessages),
    topics: arrayOr<Topic>(input.topics, base.topics),
    cognitiveDiffs: arrayOr<CognitiveDiff>(input.cognitiveDiffs, base.cognitiveDiffs),
    externalInformationSources: arrayOr<ExternalInformationSource>(
      input.externalInformationSources,
      base.externalInformationSources,
    ),
    externalScannerJobs: arrayOr<ExternalScannerJob>(input.externalScannerJobs, base.externalScannerJobs),
    externalInformationScanRuns: arrayOr<ExternalInformationScanRun>(
      input.externalInformationScanRuns,
      base.externalInformationScanRuns,
    ),
    actions: arrayOr<ActionItem>(input.actions, base.actions),
    signals: arrayOr<Signal>(input.signals, base.signals),
    opportunities: arrayOr<Opportunity>(input.opportunities, base.opportunities),
    ideas: arrayOr<IdeaRecord>(input.ideas, base.ideas),
    knowledgeInteractionRecords: arrayOr<KnowledgeInteractionRecord>(
      input.knowledgeInteractionRecords,
      base.knowledgeInteractionRecords,
    ),
    knowledgeCandidates: arrayOr<KnowledgeCandidate>(input.knowledgeCandidates, base.knowledgeCandidates),
    userChannelPreferences: recordOr<UserChannelPreference>(
      input.userChannelPreferences,
      base.userChannelPreferences,
    ),
    projectStatuses: recordOr<ProjectInitiationPackage['status']>(input.projectStatuses, base.projectStatuses),
    handoffStatuses: recordOr<ProjectHandoffPayload['status']>(input.handoffStatuses, base.handoffStatuses),
    workOrderOverrides: recordOr<ProductionWorkOrder>(input.workOrderOverrides, base.workOrderOverrides),
    learningEntryOverrides: recordOr<WorkOrderLearningEntry>(input.learningEntryOverrides, base.learningEntryOverrides),
    promotedReviewActionIds: recordOr<boolean>(input.promotedReviewActionIds, base.promotedReviewActionIds),
    channelKnowledgePacketStatuses: recordOr<ChannelKnowledgePacket['reviewStatus']>(
      input.channelKnowledgePacketStatuses,
      base.channelKnowledgePacketStatuses,
    ),
    channelIdeaCandidateStatuses: recordOr<ChannelIdeaCandidate['reviewStatus']>(
      input.channelIdeaCandidateStatuses,
      base.channelIdeaCandidateStatuses,
    ),
    channelIdeaCandidateFeedbackCounts: recordOr<IdeaCandidateFeedbackCounts>(
      input.channelIdeaCandidateFeedbackCounts,
      base.channelIdeaCandidateFeedbackCounts,
    ),
    ideaResearchDossierStatuses: recordOr<IdeaResearchDossier['status']>(
      input.ideaResearchDossierStatuses,
      base.ideaResearchDossierStatuses,
    ),
    connectorConfigs: {
      ...base.connectorConfigs,
      ...recordOr<ProjectManagementConnectorConfig>(input.connectorConfigs, {}),
    },
    connectorJobs: normalizeConnectorJobs(input.connectorJobs, base.connectorJobs),
    connectorRequests: recordOr<ProjectManagementConnectorRequest>(input.connectorRequests, base.connectorRequests),
    connectorRemediationRecords: arrayOr<ConnectorRemediationRecord>(
      input.connectorRemediationRecords,
      base.connectorRemediationRecords,
    ),
    agentModelProviders: mergeAgentModelProviderCatalog(
      arrayOr<AgentModelProviderCatalogItem>(input.agentModelProviders, base.agentModelProviders),
      base.agentModelProviders,
    ),
    agentModelRoutes: arrayOr<AgentModelRoute>(input.agentModelRoutes, base.agentModelRoutes),
    agentSkills: arrayOr<AgentSkillDefinition>(input.agentSkills, base.agentSkills),
    agentMemories: arrayOr<AgentMemoryRecord>(input.agentMemories, base.agentMemories),
    managedAgents: arrayOr<ManagedAgentDefinition>(input.managedAgents, base.managedAgents),
    contextSignals: arrayOr<ContextSignalProjection>(input.contextSignals, base.contextSignals),
    contextSnapshots: arrayOr<ContextSnapshotProjection>(input.contextSnapshots, base.contextSnapshots),
    agentFeedbackRecords: arrayOr<AgentFeedbackRecord>(input.agentFeedbackRecords, base.agentFeedbackRecords),
    agentRecommendationProposals: arrayOr<AgentRecommendationProposal>(
      input.agentRecommendationProposals,
      base.agentRecommendationProposals,
    ),
    personalAgentWorkflowDrafts: arrayOr<PersonalAgentWorkflowDraft>(
      input.personalAgentWorkflowDrafts,
      base.personalAgentWorkflowDrafts,
    ),
    personalAgentSubmissionReceipts: arrayOr<PersonalAgentWorkflowDraftSubmissionReceipt>(
      input.personalAgentSubmissionReceipts,
      base.personalAgentSubmissionReceipts,
    ),
    serviceCredentials: mergeAgentModelServiceCredentials(
      arrayOr<AgentModelServiceCredential>(input.serviceCredentials, base.serviceCredentials),
      base.serviceCredentials,
    ),
    roleBindings: arrayOr<EnterpriseRoleBinding>(input.roleBindings, base.roleBindings),
    backendWorkerCycles: arrayOr<BackendWorkerCycleRun>(input.backendWorkerCycles, base.backendWorkerCycles),
    backendResourceMutationReceipts: arrayOr<BackendResourceMutationBatchReceipt>(
      input.backendResourceMutationReceipts,
      base.backendResourceMutationReceipts,
    ),
    notificationDeliveryIntents: arrayOr<SignalHubNotificationDeliveryIntent>(
      input.notificationDeliveryIntents,
      base.notificationDeliveryIntents,
    ),
    notificationDeliveryReceipts: arrayOr<SignalHubNotificationDeliveryReceipt>(
      input.notificationDeliveryReceipts,
      base.notificationDeliveryReceipts,
    ),
    savedSearchSubscriptions: arrayOr<SignalHubSearchSubscription>(
      input.savedSearchSubscriptions,
      base.savedSearchSubscriptions,
    ),
    agentRuntimeRuns: arrayOr<AgentRuntimeRun>(input.agentRuntimeRuns, base.agentRuntimeRuns),
    workflowOutboxItems: arrayOr<WorkflowOutboxItem>(input.workflowOutboxItems, base.workflowOutboxItems),
    workflowOutboxWorkerRuns: arrayOr<WorkflowOutboxWorkerRun>(
      input.workflowOutboxWorkerRuns,
      base.workflowOutboxWorkerRuns,
    ),
    connectorWorkerRuns: arrayOr<ConnectorWorkerRun>(input.connectorWorkerRuns, base.connectorWorkerRuns),
    auditEvents: arrayOr<AuditEvent>(input.auditEvents, base.auditEvents),
  };
}

export function createMemorySnapshotStorage(initialValue?: string): SnapshotStorage {
  let value = initialValue;

  return {
    read: () => value,
    write: (nextValue: string) => {
      value = nextValue;
    },
    clear: () => {
      value = undefined;
    },
  };
}

export function createBrowserSnapshotStorage(
  key = COGNITIVE_OS_STORAGE_KEY,
  fallback: SnapshotStorage = createMemorySnapshotStorage(),
): SnapshotStorage {
  const browserStorage =
    typeof window === 'undefined' || !window.localStorage ? undefined : window.localStorage;

  if (!browserStorage) {
    return fallback;
  }

  return {
    read: () => browserStorage.getItem(key) ?? undefined,
    write: (value: string) => {
      browserStorage.setItem(key, value);
    },
    clear: () => {
      browserStorage.removeItem(key);
    },
  };
}

export function createCognitiveOsMockApi(
  storage: SnapshotStorage = createBrowserSnapshotStorage(),
  options: { now?: () => string } = {},
): CognitiveOsMockApi {
  const now = options.now ?? (() => new Date().toISOString());

  const persist = (snapshot: CognitiveOsSnapshot) => {
    const normalized = normalizeCognitiveOsSnapshot(
      {
        ...snapshot,
        persistedAt: now(),
      },
      now(),
    );
    storage.write(JSON.stringify(normalized));
    return normalized;
  };

  return {
    loadSnapshot: async () => {
      const raw = storage.read();

      if (!raw) {
        const initial = createInitialCognitiveOsSnapshot(now());
        storage.write(JSON.stringify(initial));
        return initial;
      }

      try {
        const parsed = JSON.parse(raw);

        if (!isObjectRecord(parsed)) {
          const initial = createInitialCognitiveOsSnapshot(now());
          storage.write(JSON.stringify(initial));
          return initial;
        }

        if (parsed.schemaVersion !== COGNITIVE_OS_SNAPSHOT_VERSION) {
          const initial = createInitialCognitiveOsSnapshot(now());
          storage.write(JSON.stringify(initial));
          return initial;
        }

        const normalized = normalizeCognitiveOsSnapshot(parsed, now());
        storage.write(JSON.stringify(normalized));
        return normalized;
      } catch {
        const initial = createInitialCognitiveOsSnapshot(now());
        storage.write(JSON.stringify(initial));
        return initial;
      }
    },
    saveSnapshot: async (snapshot) => persist(snapshot),
    patchSnapshot: async (patch) => {
      const current = await createCognitiveOsMockApi(storage, options).loadSnapshot();
      return persist({
        ...current,
        ...patch,
      });
    },
    appendAuditEvent: async (event, limit = 20) => {
      const current = await createCognitiveOsMockApi(storage, options).loadSnapshot();
      return persist({
        ...current,
        auditEvents: [event, ...current.auditEvents.filter((item) => item.id !== event.id)].slice(0, limit),
      });
    },
    clearSnapshot: async () => {
      storage.clear();
      const initial = createInitialCognitiveOsSnapshot(now());
      storage.write(JSON.stringify(initial));
      return initial;
    },
  };
}
