import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  Activity,
  Archive,
  ArrowRight,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock,
  Cog,
  DatabaseZap,
  FileText,
  Gauge,
  GitBranch,
  Inbox,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  Network,
  PackageCheck,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import './App.css';
import { AgentManagementView } from './components/AgentManagementView';
import { Header } from './components/AppHeader';
import { ChannelWorkspaceTabs } from './components/ChannelWorkspaceTabs';
import {
  SignalHubInboxView,
  type SignalHubInboxFilterKey,
  type SignalHubInboxItem,
} from './components/SignalHubInboxView';
import { SignalHubHuddleNotesView } from './components/SignalHubHuddleNotesView';
import { SignalHubSearchView } from './components/SignalHubSearchView';
import { SignalHubWorkflowTemplates } from './components/SignalHubWorkflowTemplates';
import {
  ChannelCanvasSurface,
  ChannelListsSurface,
  type ChannelCanvasBlockPatch,
  type ChannelCanvasPatch,
  type ChannelListCreateOptions,
  type ChannelListItemPatch,
  type ChannelListPatch,
} from './components/ChannelWorkArtifacts';
import {
  channelCanvasDefaultBlockTitleByKind,
  channelCanvasRoleAgentKeys,
  channelCanvasRoleAgentProfiles,
  createUiTemporalIdPart,
  formatChannelDocumentTitle,
  type ChannelCanvasRoleAgentKey,
} from './components/channelWorkArtifactModel';
import {
  ActionQueueView,
  ChannelIdeaPicker,
  ChannelSmartPanel,
  DailyDiffView,
  EmptyChannelIdeaState,
  ResearchPlaybookPanel,
  ResearchTaskQueuePanel,
  ValidationSection,
} from './components/ChannelInsightPanels';
import { Badge, PanelHeader, StructuredList } from './components/commonUi';
import { OpportunityLifecycleSpineBanner } from './components/OpportunityLifecycleSpineBanner';
import { OpportunityRadarView, OrganizationScopeBar } from './components/OpportunityRadarView';
import {
  createInitialCognitiveOsSnapshot,
  type CognitiveOsSnapshot,
} from './domain/mockApi';
import {
  createCognitiveOsBackendCommandApi,
  createCognitiveOsClientApi,
  createCognitiveOsBackendResourceApi,
  resolveCognitiveOsApiMode,
  type CognitiveOsApiContract,
  type CognitiveOsApiMode,
  type CognitiveOsBackendHealth,
  type CognitiveOsBackendPostLaunchReviewBundle,
  type CognitiveOsBackendReadiness,
  type CognitiveOsBackendWorkflowCommand,
  type JiraConnectorValidationResult,
  type PlaneConnectorValidationResult,
} from './domain/backendApi';
import {
  hydrateSnapshotWithBackendResources,
  loadBackendResourceHydrationInput,
} from './domain/backendResourceHydration';
import {
  buildEnterpriseRolePermissionMatrix,
  type EnterprisePermissionAction,
  type EnterprisePrincipalType,
  type EnterpriseRole,
  type EnterpriseRoleBinding,
  type EnterpriseScope,
} from './domain/enterpriseAccess';
import {
  persistActionPromotionResources,
  persistChannelCreationResources,
  persistChannelLifecycleMutationResources,
  persistConnectorConfigResource,
  persistConnectorJobQueueResources,
  persistExternalInformationSourceResources,
  persistExternalScanJobResources,
  persistInactiveChannelArchiveResources,
  type BackendResourceMutationApi,
  type BackendResourceMutationBatchReceipt,
} from './domain/backendResourceMutations';
import { createBackendResourceMutationFailureAuditEvent } from './domain/backendResourceMutationTelemetry';
import { loadWorkspaceSnapshotWithOfflineFallback, persistWorkspaceSnapshot } from './domain/workspacePersistence';
import { buildBackendResourceCatalog, type BackendResourceDescriptor } from './domain/backendResources';
import {
  buildExternalScannerOperationsOverview,
  type ExternalScannerOperationsOverview,
} from './domain/externalScannerOperations';
import {
  buildChannelNavigationGroups,
  buildChannelNavigationTree,
  channelNavigationGroups as channelNavigationGroupDefinitions,
  defaultChannelTreeExpansion,
  getChannelNavigationLabel,
  resolveChannelNavigationGroup,
  toggleChannelTreeGroup,
  type ChannelNavigationNode,
  type CollapsibleChannelNavigationGroupKey,
  type ChannelNavigationGroupKey,
  type ChannelTreeExpansionState,
} from './domain/channelNavigation';
import { createChannelFromManagement, type ChannelCreationGroup } from './domain/channelCreation';
import {
  archiveChannel,
  archiveInactiveChannels,
  findInactiveChannelCandidates,
  restoreChannel,
  type ChannelInactivityCandidate,
  type ChannelLifecycleActor,
} from './domain/channelLifecycle';
import {
  createChannelExternalInformationSource,
  queueExternalScanJob,
} from './domain/externalSourceGovernance';
import { createDailyCognitiveDiff } from './domain/dailyCognitiveDiffs';
import {
  buildChannelDailyInsight,
  buildExternalScanDigest,
  emptyIdeaCandidateFeedbackCounts,
  type IdeaCandidateFeedbackCounts,
  type IdeaCandidateFeedbackKind,
} from './domain/channelInsights';
import {
  addAiRoleToChannel,
  buildChannelAiRoleEditorModel,
  buildChannelMemberGovernanceProfile,
  buildChannelMemberRoleEditorModel,
  decideChannelMemberInvitation,
  filterChannelMembersForPanel,
  inviteHumanMemberToChannel,
  removeChannelMemberFromChannel,
  summarizeChannelMemberRoster,
  updateChannelAiRole,
  type ChannelMemberGovernanceProfile,
  type ChannelMemberPanelFilter,
  updateChannelMemberRole,
} from './domain/channelParticipants';
import {
  buildWorkerOperationsOverview,
  resolveEffectiveWorkerOperationsOverview,
  type InnovationOperationsReadModel,
  type WorkerOperationsOverview,
} from './domain/workerOperations';
import {
  applyConnectorRemediationAction,
  type ConnectorRemediationActionOptions,
} from './domain/connectorRemediation';
import {
  dryRunAgentModelRoute,
  summarizeAgentModelProviderCatalog,
  type AgentModelDryRunResult,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelServiceCredential,
} from './domain/agentModelSettings';
import {
  applyGovernanceApprovalDecision,
  type GovernanceApprovalDecision,
} from './domain/governanceApproval';
import {
  channelWorkspaceTabs,
  createAllOrganizationScope,
  createDefaultChannelPreference,
  createSourceChannelOrganizationScope,
  describeOrganizationScope,
  filterRowsByOrganizationScope,
  isChannelToolTab,
  isChannelModuleView,
  isChannelLifecycleStageTab,
  isChannelWorkspaceView,
  primaryWorkspaceItems,
  resolvePrimaryWorkspaceFromView,
  resolveChannelLifecycleStageFromTab,
  resolveChannelTabFromSmartLink,
  resolveChannelTabFromView,
  resolveSmartLinkForChannelTab,
  resolveWorkspaceViewForChannelTab,
  type ChannelLifecycleStageKey,
  type ChannelWorkspaceTabKey,
  type OrganizationScope,
  type PrimaryWorkspaceKey,
  type UserChannelPreference,
  type WorkspaceViewKey,
} from './domain/workspaceNavigation';
import {
  ideaWorkspaceTabs,
  resolveIdeaLifecycleStage,
  type IdeaWorkspaceTabKey,
} from './domain/ideaWorkspace';
import { buildIdeaDetailViewModel, type IdeaDetailViewModel } from './domain/ideaDetailView';
import {
  buildOpportunityLifecycleSpine,
  type OpportunityLifecycleTargetView,
} from './domain/opportunityLifecycle';
import {
  buildKnowledgeInteractionInbox,
  type KnowledgeInteractionInboxRow,
} from './domain/knowledgeInteractionInbox';
import {
  buildOpportunityRadarRows,
  buildOpportunitySignalInboxRows,
  createIdeaFromOpportunity,
  transitionOpportunityForRadar,
} from './domain/opportunityRadar';
import { createManualSignalFromChannelMessage, promoteSignalsToOpportunity } from './domain/opportunitySignals';
import {
  applyProjectManagementStatusCallback,
  type ProjectManagementStatusCallback,
} from './domain/projectManagementStatusCallback';
import {
  buildResearchArtifactQualityScorecard,
  buildResearchPlaybookExecutionPlan,
  type ResearchPlaybookTask,
} from './domain/researchPlaybooks';
import { buildLocalIdeaResearchArtifact } from './domain/localAgentResearchArtifacts';
import {
  buildValidationDossier,
  type ExperimentCard,
} from './domain/validationLab';
import { buildProjectApprovalGrantRequest } from './domain/projectApprovalFlow';
import {
  buildProjectHandoffOperationTimeline,
  formatProjectHandoffOperationStepStatus,
  type ProjectHandoffOperationTimeline,
  type ProjectHandoffOperationStepStatus,
} from './domain/handoffOperations';
import {
  buildAgentRoleTemplates,
  buildAgentTraceProjection,
  buildAiEventPanelContext,
  buildChannelIdeaCandidate,
  buildChannelWorkspace,
  buildChannelKnowledgePacket,
  buildChannelGovernancePolicy,
  buildChannelSummarySnapshot,
  buildIdeaResearchDossier,
  buildProjectManagementConnectorReadiness,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionActivationPlan,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildProductionSystemStatusRecord,
  buildProjectHandoffPayload,
  buildLearningLoopReview,
  buildWorkOrderLearningEntries,
  buildProjectInitiationPackage,
  calculateReadinessScore,
  composeChannelMessage,
  evaluateProjectQualityGate,
  getActionItemsByRisk,
  getProjectManagementConnectorJobsByStatus,
  isAiEventPanelTriggerEvent,
  listProjectManagementConnectorDefinitions,
  reviewKnowledgeCandidate,
  retryProjectManagementConnectorJob,
  resolveAiEventPanelState,
  resolveProjectKnowledgeConflictRefs,
  runProjectManagementConnectorJob,
  summarizeProjectManagementConnectorJobs,
  summarizeProductionWorkOrders,
  summarizeWorkOrderLearningEntries,
  promoteLearningReviewAction,
  buildReviewKnowledgeIntakePackage,
} from './domain/selectors';
import { buildSignalHubSearchIndex, type SignalHubSearchRecord } from './domain/signalHubSearch';
import { buildChannelAttentionRail, type ChannelAttentionRailItem } from './domain/channelAttention';
import { buildChannelDiscussion } from './domain/channelDiscussions';
import { buildChannelPinnedItem, upsertChannelPinnedItem } from './domain/channelPins';
import { buildChannelThread } from './domain/channelThreads';
import {
  buildChannelWorkflowCommandPreview,
  type ChannelWorkflowCommandPreview,
} from './domain/channelWorkflowCommands';
import {
  buildChannelCommandIdeaCandidate,
  buildChannelCommandResearchTask,
} from './domain/channelWorkflowCommandExecutions';
import {
  createChannelCanvasBlockFromDiscussion,
  createChannelCanvasBlockFromMessage,
  createChannelListItemFromMessage,
} from './domain/channelWorkArtifacts';
import {
  applyActionDecision,
  applyApprovedActionIdeaPromotion,
  applyChannelKnowledgePacketReview,
  applyChannelIdeaCandidateReview,
  applyCognitiveDiffActionPromotion,
  applyWorkflowTemplateIntentQueue,
  applyIdeaOwnerAssignment,
  applyIdeaResearchCompletion,
  applyAgentResearchArtifactAcceptance,
  applyAgentResearchArtifactRemediationActionQueue,
  applyKnowledgePlatformCallback,
  applyLearningLoopImpact,
  applyProjectPackageApproval,
  applyProjectPackageSubmission,
  applyProductionWorkOrderTransition,
  applyReviewKnowledgeIntakeSync,
  applyResearchPlaybookTaskActionQueue,
  applyValidationExperimentActionQueue,
  applyWorkOrderLearningSync,
  workflowTemplateRegistry,
  type WorkflowEffect,
  type WorkflowTemplateDefinition,
  type WorkflowTemplateId,
} from './domain/workflowCommands';
import type { KnowledgePlatformCallback } from './domain/knowledgePlatformContract';
import {
  enqueueWorkflowOutboxItems,
  runWorkflowOutboxWorkerBatch,
  summarizeWorkflowOutboxItems,
  transitionWorkflowOutboxItem,
  type WorkflowOutboxItem,
  type WorkflowOutboxSummary,
  type WorkflowOutboxTransition,
  type WorkflowOutboxWorkerRun,
} from './domain/workflowOutbox';
import type {
  AdminApprovalToken,
} from './domain/identityAccess';
import type {
  ActionItem,
  AgentRuntimeResearchArtifact,
  AgentRuntimeRun,
  AgentRoleTemplate,
  AgentTraceProjection,
  AiEventPanelContext,
  AuditEvent,
  BackendWorkerCycleRun,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelGovernancePolicy,
  ChannelHuddleNote,
  ChannelIdeaCandidate,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelSmartLinkKey,
  ChannelKnowledgePacket,
  ChannelWorkspace,
  CognitiveDiff,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ExternalInformationScanDigest,
  ExternalInformationScanRun,
  ExternalScannerJob,
  ExternalInformationSource,
  IdeaRecord,
  IdeaResearchDossier,
  ChannelSummarySnapshot,
  KnowledgeInteractionRecord,
  KnowledgeCandidate,
  LearningLoopReview,
  LearningReviewAction,
  ManagedAgentDefinition,
  Opportunity,
  ProjectManagementAdapterPayload,
  ProjectManagementConnectorConfig,
  ProjectManagementConnectorDefinition,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorJobStatus,
  ProjectManagementConnectorJobSummary,
  ProjectManagementConnectorReadiness,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
  ProjectHandoffPayload,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionActivationPlan,
  ProductionPipeline,
  ProductionSystemStatusRecord,
  ProductionWorkOrder,
  ProductionWorkOrderStatus,
  ProductionWorkOrderSummary,
  ProjectInitiationPackage,
  ProjectQualityGate,
  ReviewKnowledgeIntakePackage,
  RiskLevel,
  Signal,
  Topic,
  WorkOrderLearningEntry,
  WorkOrderLearningSummary,
} from './domain/types';

type ViewKey = WorkspaceViewKey;
type IdeaDiscussionExtractionKind = 'evidence' | 'assumption' | 'counter_evidence' | 'risk';
type IdeaDiscussionExtractionState = Record<IdeaDiscussionExtractionKind, boolean>;

interface ConnectorJobRecord {
  key: string;
  job: ProjectManagementConnectorJob;
  request?: ProjectManagementConnectorRequest;
}

interface ChannelInviteRequest {
  memberName: string;
  role?: string;
}

interface ChannelAiRoleRequest {
  aiMode?: Channel['aiMode'];
  aiName?: string;
  role?: string;
}

type ChannelInvitationDecision = 'accept' | 'reject' | 'revoke';

interface BackendResourceMutationRunOptions {
  operation: string;
  resourceId?: string;
  resourceTable: string;
}

interface AuditExportFilters {
  action?: AuditEvent['action'] | 'all';
  actor?: string;
  from?: string;
  targetType?: AuditEvent['targetType'] | 'all';
  to?: string;
}

type RoleBindingStatus = NonNullable<EnterpriseRoleBinding['status']>;

const channelInviteErrorMessageByCode: Record<string, string> = {
  'Member already exists in channel.': '该成员已在频道中。',
  'Member name is required.': '请输入成员姓名。',
};

const ideaDiscussionExtractionLabelByKind: Record<IdeaDiscussionExtractionKind, string> = {
  assumption: '假设',
  counter_evidence: '反证',
  evidence: '证据',
  risk: '风险',
};

const stripIdeaTracePrefix = (content: string) => content.replace(/^\[Idea:[^\]]+\]\s*/, '').trim();

const normalizeSignalSourceId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '-');

const buildIdeaDiscussionExtractionRefs = (message: ChannelMessage) => {
  const label = stripIdeaTracePrefix(message.content);
  const normalizedMessageId = normalizeSignalSourceId(message.id);

  return {
    assumptionId: `asm-${normalizedMessageId}`,
    counterEvidenceId: `ce-${normalizedMessageId}`,
    evidenceId: `ev-${normalizedMessageId}`,
    label,
    normalizedMessageId,
    riskLabel: `风险：${label}`,
  };
};

const resolveIdeaDiscussionExtractionState = (
  idea: IdeaRecord,
  message: ChannelMessage,
): IdeaDiscussionExtractionState => {
  const refs = buildIdeaDiscussionExtractionRefs(message);

  return {
    assumption: idea.assumptions.some((assumption) => assumption.id === refs.assumptionId),
    counter_evidence: (idea.counterEvidence ?? []).some((counterEvidence) => counterEvidence.id === refs.counterEvidenceId),
    evidence: idea.evidence.some((evidence) => evidence.id === refs.evidenceId),
    risk: idea.risks.includes(refs.riskLabel),
  };
};

const getRecordText = (record: Record<string, unknown>, key: string) =>
  typeof record[key] === 'string' ? record[key] : undefined;

const getAuditEventSourceRefs = (event: AuditEvent) =>
  Array.isArray(event.metadata?.sourceRefs)
    ? event.metadata.sourceRefs.filter((ref): ref is string => typeof ref === 'string' && ref.trim().length > 0)
    : [];

const filterAuditEventsForExport = (events: AuditEvent[], filters: AuditExportFilters = {}) => {
  const actorFilter = filters.actor?.trim().toLowerCase();
  const from = parseAuditExportDate(filters.from);
  const to = parseAuditExportDate(filters.to);

  return events.filter((event) => {
    if (actorFilter && !event.actor.toLowerCase().includes(actorFilter)) {
      return false;
    }

    if (filters.action && filters.action !== 'all' && event.action !== filters.action) {
      return false;
    }

    if (filters.targetType && filters.targetType !== 'all' && event.targetType !== filters.targetType) {
      return false;
    }

    const createdAt = parseAuditExportDate(event.createdAt);
    if (createdAt === undefined) {
      return from === undefined && to === undefined;
    }

    if (from !== undefined && createdAt < from) {
      return false;
    }

    return !(to !== undefined && createdAt > to);
  });
};

const parseAuditExportDate = (value?: string) => {
  if (!value?.trim()) {
    return undefined;
  }

  const timestamp = Date.parse(value.trim());

  return Number.isFinite(timestamp) ? timestamp : undefined;
};

const isBackendResourceMutationBatchReceipt = (value: unknown): value is BackendResourceMutationBatchReceipt => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.idempotencyKey === 'string' &&
    typeof record.operation === 'string' &&
    typeof record.status === 'string' &&
    Array.isArray(record.steps)
  );
};

const primaryNavIconByKey: Record<PrimaryWorkspaceKey, typeof MessageSquareText> = {
  agents: Bot,
  channels: MessageSquareText,
  inbox: Inbox,
  opportunities: Gauge,
  search: Search,
  settings: Cog,
};

const primaryNavItems = primaryWorkspaceItems.map((item) => ({
  ...item,
  icon: primaryNavIconByKey[item.key],
}));
const settingsNavItem = primaryNavItems.find((item) => item.key === 'settings');
const topPrimaryNavItems = primaryNavItems.filter((item) => item.key !== 'settings');

const channelNavigationIconByKey: Record<ChannelNavigationGroupKey, typeof MessageSquareText> = {
  department: Users,
  domain: Network,
  management: Cog,
};

const workspaceFallbackLabelByView: Partial<Record<ViewKey, string>> = {
  actions: '行动建议',
  channelManagement: '频道管理',
  channels: '频道',
  diff: 'Daily Diff',
  agents: 'Agent',
  inbox: '收件箱',
  knowledge: '知识素材',
  radar: '机会雷达',
  review: '复盘学习',
  search: '搜索',
  workOrders: '生产工单',
  settings: '设置',
};

const productionWorkOrderStatusOptions: Array<{ key: ProductionWorkOrderStatus | 'all'; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'awaiting_human', label: '待批准' },
  { key: 'ready', label: '就绪' },
  { key: 'running', label: '运行' },
  { key: 'completed', label: '完成' },
  { key: 'blocked', label: '阻塞' },
];
const connectorJobStatusOptions: Array<{ key: ProjectManagementConnectorJobStatus | 'all'; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'queued', label: '排队' },
  { key: 'failed', label: '失败' },
  { key: 'succeeded', label: '完成' },
  { key: 'blocked', label: '阻塞' },
  { key: 'dead_letter', label: '死信' },
];
const connectorJobTone: Record<ProjectManagementConnectorJobStatus, 'neutral' | 'accent' | 'positive' | 'warn'> = {
  queued: 'accent',
  running: 'accent',
  succeeded: 'positive',
  failed: 'warn',
  blocked: 'warn',
  dead_letter: 'warn',
};
const externalScannerHealthTone: Record<ExternalScannerOperationsOverview['health'], 'positive' | 'accent' | 'warn'> = {
  attention: 'accent',
  critical: 'warn',
  healthy: 'positive',
};
const resourceMutationReceiptTone: Record<BackendResourceMutationBatchReceipt['status'], 'positive' | 'accent' | 'warn'> =
  {
    failed: 'warn',
    partial: 'warn',
    succeeded: 'positive',
  };
const workOrderTone: Record<ProductionWorkOrderStatus, 'neutral' | 'accent' | 'positive' | 'warn'> = {
  blocked: 'warn',
  awaiting_human: 'warn',
  ready: 'accent',
  running: 'accent',
  completed: 'positive',
};
const projectStatusReadinessTone: Record<
  WorkerOperationsOverview['projectStatusProjects'][number]['readiness'],
  'neutral' | 'accent' | 'positive' | 'warn'
> = {
  blocked: 'warn',
  failed: 'warn',
  in_progress: 'accent',
  ready_for_review: 'positive',
  waiting_for_callback: 'neutral',
};
const handoffTargetOptions: Array<{ key: ProjectManagementTargetSystem; label: string }> = [
  { key: 'generic', label: '通用' },
  { key: 'plane', label: 'Plane' },
  { key: 'linear', label: 'Linear' },
  { key: 'jira', label: 'Jira' },
  { key: 'feishu', label: '飞书' },
];

const p0LifecycleViews: ViewKey[] = ['ideas', 'package', 'pipeline', 'workOrders', 'review'];

type JiraConnectorSettings = NonNullable<ProjectManagementConnectorConfig['jira']>;

const defaultJiraConnectorSettings: JiraConnectorSettings = {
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
};

const buildJiraConnectorSettings = (config?: ProjectManagementConnectorConfig): JiraConnectorSettings => ({
  authMode: config?.jira?.authMode ?? defaultJiraConnectorSettings.authMode,
  deploymentKind: config?.jira?.deploymentKind ?? defaultJiraConnectorSettings.deploymentKind,
  fieldMap: {
    ...defaultJiraConnectorSettings.fieldMap,
    ...config?.jira?.fieldMap,
  },
  issueTypeMap: {
    ...defaultJiraConnectorSettings.issueTypeMap,
    ...config?.jira?.issueTypeMap,
  },
  secretRefs: {
    ...defaultJiraConnectorSettings.secretRefs,
    ...config?.jira?.secretRefs,
  },
});

const configuredSecretsForJiraSettings = (settings: JiraConnectorSettings) => {
  const configuredSecrets = new Set<string>();
  if (settings.secretRefs.baseUrl) configuredSecrets.add('JIRA_BASE_URL');
  if (settings.deploymentKind) configuredSecrets.add('JIRA_DEPLOYMENT_KIND');
  if (settings.secretRefs.projectKey) configuredSecrets.add('JIRA_PROJECT_KEY');
  if (settings.authMode === 'pat' && settings.secretRefs.personalAccessToken) {
    configuredSecrets.add('JIRA_PERSONAL_ACCESS_TOKEN');
  }
  if (settings.authMode === 'oauth_app') {
    if (settings.secretRefs.cloudId) configuredSecrets.add('JIRA_CLOUD_ID');
    if (settings.secretRefs.bearerToken) configuredSecrets.add('JIRA_OAUTH_BEARER_TOKEN');
  }
  if (settings.authMode === 'api_token') {
    if (settings.secretRefs.email) configuredSecrets.add('JIRA_EMAIL');
    if (settings.secretRefs.apiToken) configuredSecrets.add('JIRA_API_TOKEN');
  }

  return [...configuredSecrets];
};

const initialSnapshot = createInitialCognitiveOsSnapshot();
const cognitiveOsApiOptions = {
  backendBaseUrl: import.meta.env.VITE_COGNITIVE_OS_API_BASE_URL,
  workspaceId: import.meta.env.VITE_COGNITIVE_OS_WORKSPACE_ID,
};
const cognitiveOsApiMode = resolveCognitiveOsApiMode(cognitiveOsApiOptions);
const cognitiveOsDemoToolsEnabled =
  import.meta.env.DEV || import.meta.env.VITE_COGNITIVE_OS_ENABLE_DEMO_TOOLS === 'true';
const cognitiveOsApi = createCognitiveOsClientApi(cognitiveOsApiOptions);
const cognitiveOsCommandApi =
  cognitiveOsApiMode.mode === 'backend'
    ? createCognitiveOsBackendCommandApi({
        baseUrl: cognitiveOsApiMode.backendBaseUrl,
        workspaceId: cognitiveOsApiMode.workspaceId,
      })
    : undefined;
const cognitiveOsResourceApi =
  cognitiveOsApiMode.mode === 'backend'
    ? createCognitiveOsBackendResourceApi({
        baseUrl: cognitiveOsApiMode.backendBaseUrl,
        workspaceId: cognitiveOsApiMode.workspaceId,
      })
    : undefined;

function App() {
  const [activeView, setActiveView] = useState<ViewKey>(initialSnapshot.uiState.activeView);
  const [channelRows, setChannelRows] = useState<Channel[]>(initialSnapshot.channels);
  const [channelSections, setChannelSections] = useState<CognitiveOsSnapshot['channelSections']>(
    initialSnapshot.channelSections,
  );
  const [channelThreads, setChannelThreads] = useState<CognitiveOsSnapshot['channelThreads']>(
    initialSnapshot.channelThreads,
  );
  const [channelDiscussions, setChannelDiscussions] = useState<CognitiveOsSnapshot['channelDiscussions']>(
    initialSnapshot.channelDiscussions,
  );
  const [channelPinnedItems, setChannelPinnedItems] = useState<CognitiveOsSnapshot['channelPinnedItems']>(
    initialSnapshot.channelPinnedItems,
  );
  const [channelCanvases, setChannelCanvases] = useState<CognitiveOsSnapshot['channelCanvases']>(
    initialSnapshot.channelCanvases,
  );
  const [channelCanvasBlocks, setChannelCanvasBlocks] = useState<CognitiveOsSnapshot['channelCanvasBlocks']>(
    initialSnapshot.channelCanvasBlocks,
  );
  const [channelLists, setChannelLists] = useState<CognitiveOsSnapshot['channelLists']>(
    initialSnapshot.channelLists,
  );
  const [channelListItems, setChannelListItems] = useState<CognitiveOsSnapshot['channelListItems']>(
    initialSnapshot.channelListItems,
  );
  const [channelHuddleNotes, setChannelHuddleNotes] = useState<CognitiveOsSnapshot['channelHuddleNotes']>(
    initialSnapshot.channelHuddleNotes,
  );
  const [pendingChannelListFocusItemId, setPendingChannelListFocusItemId] = useState<string | undefined>();
  const [pendingChannelCanvasFocusCanvasId, setPendingChannelCanvasFocusCanvasId] = useState<string | undefined>();
  const [channelMemberRows, setChannelMemberRows] = useState<ChannelMember[]>(initialSnapshot.channelMembers);
  const [topicRows, setTopicRows] = useState<Topic[]>(initialSnapshot.topics);
  const [cognitiveDiffRows, setCognitiveDiffRows] = useState<CognitiveDiff[]>(initialSnapshot.cognitiveDiffs);
  const [externalInformationSourceRows, setExternalInformationSourceRows] = useState<ExternalInformationSource[]>(
    initialSnapshot.externalInformationSources,
  );
  const [externalScannerJobRows, setExternalScannerJobRows] = useState<ExternalScannerJob[]>(
    initialSnapshot.externalScannerJobs,
  );
  const [externalInformationScanRunRows, setExternalInformationScanRunRows] = useState<ExternalInformationScanRun[]>(
    initialSnapshot.externalInformationScanRuns,
  );
  const [selectedChannelId, setSelectedChannelId] = useState(initialSnapshot.uiState.selectedChannelId);
  const [activeChannelSmartLink, setActiveChannelSmartLink] = useState<ChannelSmartLinkKey>(
    initialSnapshot.uiState.activeChannelSmartLink,
  );
  const [activeChannelTab, setActiveChannelTab] = useState<ChannelWorkspaceTabKey>(
    initialSnapshot.uiState.activeChannelTab,
  );
  const [activeChannelLifecycleStage, setActiveChannelLifecycleStage] = useState<ChannelLifecycleStageKey>(
    resolveChannelLifecycleStageFromTab(
      initialSnapshot.uiState.activeChannelLifecycleStage,
      resolveChannelLifecycleStageFromTab(initialSnapshot.uiState.activeChannelTab),
    ),
  );
  const [activeChannelNavigationGroup, setActiveChannelNavigationGroup] = useState<ChannelNavigationGroupKey>(
    initialSnapshot.uiState.activeView === 'channelManagement'
      ? 'management'
      : resolveChannelNavigationGroup(
          initialSnapshot.channels.find((channel) => channel.id === initialSnapshot.uiState.selectedChannelId) ??
            initialSnapshot.channels[0],
        ),
  );
  const [channelTreeExpansion, setChannelTreeExpansion] = useState<ChannelTreeExpansionState>(
    defaultChannelTreeExpansion,
  );
  const [organizationScope, setOrganizationScope] = useState<OrganizationScope>(createAllOrganizationScope());
  const [ideaRows, setIdeaRows] = useState<IdeaRecord[]>(initialSnapshot.ideas);
  const [selectedIdeaId, setSelectedIdeaId] = useState(initialSnapshot.uiState.selectedIdeaId);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskLevel>('L0');
  const [signalHubInboxFilter, setSignalHubInboxFilter] = useState<SignalHubInboxFilterKey>('all');
  const [handledSignalHubInboxItemIds, setHandledSignalHubInboxItemIds] = useState<string[]>([]);
  const [actions, setActions] = useState<ActionItem[]>(initialSnapshot.actions);
  const [signalRows, setSignalRows] = useState<Signal[]>(initialSnapshot.signals);
  const [opportunityRows, setOpportunityRows] = useState<Opportunity[]>(initialSnapshot.opportunities);
  const [knowledgeCandidates, setKnowledgeCandidates] = useState<KnowledgeCandidate[]>(
    initialSnapshot.knowledgeCandidates,
  );
  const [knowledgeInteractionRecords, setKnowledgeInteractionRecords] = useState<KnowledgeInteractionRecord[]>(
    initialSnapshot.knowledgeInteractionRecords,
  );
  const [userChannelPreferences, setUserChannelPreferences] = useState<Record<string, UserChannelPreference>>(
    initialSnapshot.userChannelPreferences,
  );
  const [projectStatuses, setProjectStatuses] =
    useState<Record<string, ProjectInitiationPackage['status']>>(initialSnapshot.projectStatuses);
  const [handoffStatuses, setHandoffStatuses] =
    useState<Record<string, ProjectHandoffPayload['status']>>(initialSnapshot.handoffStatuses);
  const [handoffTargetSystem, setHandoffTargetSystem] = useState<ProjectManagementTargetSystem>(
    initialSnapshot.uiState.handoffTargetSystem,
  );
  const [workOrderStatusFilter, setWorkOrderStatusFilter] = useState<ProductionWorkOrderStatus | 'all'>('all');
  const [workOrderOverrides, setWorkOrderOverrides] =
    useState<Record<string, ProductionWorkOrder>>(initialSnapshot.workOrderOverrides);
  const [learningEntryOverrides, setLearningEntryOverrides] =
    useState<Record<string, WorkOrderLearningEntry>>(initialSnapshot.learningEntryOverrides);
  const [promotedReviewActionIds, setPromotedReviewActionIds] =
    useState<Record<string, boolean>>(initialSnapshot.promotedReviewActionIds);
  const [channelKnowledgePacketStatuses, setChannelKnowledgePacketStatuses] = useState<
    Record<string, ChannelKnowledgePacket['reviewStatus']>
  >(initialSnapshot.channelKnowledgePacketStatuses);
  const [channelIdeaCandidateStatuses, setChannelIdeaCandidateStatuses] = useState<
    Record<string, ChannelIdeaCandidate['reviewStatus']>
  >(initialSnapshot.channelIdeaCandidateStatuses);
  const [channelIdeaCandidateFeedbackCounts, setChannelIdeaCandidateFeedbackCounts] = useState<
    Record<string, IdeaCandidateFeedbackCounts>
  >(initialSnapshot.channelIdeaCandidateFeedbackCounts);
  const [ideaResearchDossierStatuses, setIdeaResearchDossierStatuses] = useState<
    Record<string, IdeaResearchDossier['status']>
  >(initialSnapshot.ideaResearchDossierStatuses);
  const [connectorJobStatusFilter, setConnectorJobStatusFilter] = useState<ProjectManagementConnectorJobStatus | 'all'>(
    'all',
  );
  const [connectorConfigs, setConnectorConfigs] =
    useState<Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>>(initialSnapshot.connectorConfigs);
  const [connectorJobs, setConnectorJobs] =
    useState<Record<string, ProjectManagementConnectorJob>>(initialSnapshot.connectorJobs);
  const [connectorRequests, setConnectorRequests] =
    useState<Record<string, ProjectManagementConnectorRequest>>(initialSnapshot.connectorRequests);
  const [connectorRemediationRecords, setConnectorRemediationRecords] = useState<ConnectorRemediationRecord[]>(
    initialSnapshot.connectorRemediationRecords,
  );
  const [agentModelProviders, setAgentModelProviders] = useState<AgentModelProviderCatalogItem[]>(
    initialSnapshot.agentModelProviders,
  );
  const [agentModelRoutes, setAgentModelRoutes] = useState<AgentModelRoute[]>(initialSnapshot.agentModelRoutes);
  const [managedAgents, setManagedAgents] = useState<ManagedAgentDefinition[]>(initialSnapshot.managedAgents);
  const [serviceCredentials, setServiceCredentials] = useState<AgentModelServiceCredential[]>(
    initialSnapshot.serviceCredentials,
  );
  const [roleBindings, setRoleBindings] = useState<EnterpriseRoleBinding[]>(initialSnapshot.roleBindings);
  const [agentModelDryRunResults, setAgentModelDryRunResults] = useState<Record<string, AgentModelDryRunResult>>({});
  const [backendWorkerCycles, setBackendWorkerCycles] = useState<BackendWorkerCycleRun[]>(
    initialSnapshot.backendWorkerCycles,
  );
  const [backendResourceMutationReceipts, setBackendResourceMutationReceipts] = useState<
    BackendResourceMutationBatchReceipt[]
  >(initialSnapshot.backendResourceMutationReceipts);
  const [agentRuntimeRuns, setAgentRuntimeRuns] = useState<AgentRuntimeRun[]>(initialSnapshot.agentRuntimeRuns);
  const [workflowOutboxItems, setWorkflowOutboxItems] = useState<WorkflowOutboxItem[]>(
    initialSnapshot.workflowOutboxItems,
  );
  const [workflowOutboxWorkerRuns, setWorkflowOutboxWorkerRuns] = useState<WorkflowOutboxWorkerRun[]>(
    initialSnapshot.workflowOutboxWorkerRuns,
  );
  const [connectorWorkerRuns, setConnectorWorkerRuns] = useState<ConnectorWorkerRun[]>(
    initialSnapshot.connectorWorkerRuns,
  );
  const [channelMessageRows, setChannelMessageRows] = useState<ChannelMessage[]>(initialSnapshot.channelMessages);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(initialSnapshot.auditEvents);
  const [auditExportStatus, setAuditExportStatus] = useState<string>();
  const [isSnapshotLoaded, setIsSnapshotLoaded] = useState(false);
  const [isAiEventPanelOpen, setIsAiEventPanelOpen] = useState(false);
  const [isAiEventPanelDismissed, setIsAiEventPanelDismissed] = useState(false);
  const [planeValidationResult, setPlaneValidationResult] = useState<PlaneConnectorValidationResult | undefined>();
  const [jiraValidationResult, setJiraValidationResult] = useState<JiraConnectorValidationResult | undefined>();
  const [backendHealth, setBackendHealth] = useState<CognitiveOsBackendHealth | undefined>();
  const [backendReadiness, setBackendReadiness] = useState<CognitiveOsBackendReadiness | undefined>();
  const [backendApiContract, setBackendApiContract] = useState<CognitiveOsApiContract | undefined>();
  const [backendInnovationOperations, setBackendInnovationOperations] = useState<
    InnovationOperationsReadModel | undefined
  >();
  const [backendWorkerOperationsOverview, setBackendWorkerOperationsOverview] = useState<
    WorkerOperationsOverview | undefined
  >();
  const [projectApprovalGrants, setProjectApprovalGrants] = useState<Record<string, AdminApprovalToken>>({});
  const [projectApprovalGrantMessages, setProjectApprovalGrantMessages] = useState<Record<string, string>>({});
  const [backendPostLaunchReviewBundles, setBackendPostLaunchReviewBundles] = useState<
    Record<string, CognitiveOsBackendPostLaunchReviewBundle>
  >({});
  const [postLaunchReviewRefreshMessages, setPostLaunchReviewRefreshMessages] = useState<Record<string, string>>({});
  const [learningLoopImpactMessages, setLearningLoopImpactMessages] = useState<Record<string, string>>({});

  const applySnapshotToState = useCallback(
    (snapshot: CognitiveOsSnapshot, options: { initialLoad?: boolean } = {}) => {
      setChannelRows(snapshot.channels);
      setChannelSections(snapshot.channelSections);
      setChannelThreads(snapshot.channelThreads);
      setChannelDiscussions(snapshot.channelDiscussions);
      setChannelPinnedItems(snapshot.channelPinnedItems);
      setChannelCanvases(snapshot.channelCanvases);
      setChannelCanvasBlocks(snapshot.channelCanvasBlocks);
      setChannelLists(snapshot.channelLists);
      setChannelListItems(snapshot.channelListItems);
      setChannelHuddleNotes(snapshot.channelHuddleNotes);
      setChannelMemberRows(snapshot.channelMembers);
      setTopicRows(snapshot.topics);
      setCognitiveDiffRows(snapshot.cognitiveDiffs);
      setExternalInformationSourceRows(snapshot.externalInformationSources);
      setExternalScannerJobRows(snapshot.externalScannerJobs);
      setExternalInformationScanRunRows(snapshot.externalInformationScanRuns);
      setActions(snapshot.actions);
      setSignalRows(snapshot.signals);
      setOpportunityRows(snapshot.opportunities);
      setSelectedOpportunityId((current) =>
        snapshot.opportunities.some((opportunity) => opportunity.id === current) ? current : '',
      );
      setIdeaRows(snapshot.ideas);
      setKnowledgeInteractionRecords(snapshot.knowledgeInteractionRecords);
      setKnowledgeCandidates(snapshot.knowledgeCandidates);
      setUserChannelPreferences(snapshot.userChannelPreferences);
      setProjectStatuses(snapshot.projectStatuses);
      setHandoffStatuses(snapshot.handoffStatuses);
      setWorkOrderOverrides(snapshot.workOrderOverrides);
      setLearningEntryOverrides(snapshot.learningEntryOverrides);
      setPromotedReviewActionIds(snapshot.promotedReviewActionIds);
      setChannelKnowledgePacketStatuses(snapshot.channelKnowledgePacketStatuses);
      setChannelIdeaCandidateStatuses(snapshot.channelIdeaCandidateStatuses);
      setChannelIdeaCandidateFeedbackCounts(snapshot.channelIdeaCandidateFeedbackCounts);
      setIdeaResearchDossierStatuses(snapshot.ideaResearchDossierStatuses);
      setConnectorConfigs(snapshot.connectorConfigs);
      setConnectorJobs(snapshot.connectorJobs);
      setConnectorRequests(snapshot.connectorRequests);
      setConnectorRemediationRecords(snapshot.connectorRemediationRecords);
      setAgentModelProviders(snapshot.agentModelProviders);
      setAgentModelRoutes(snapshot.agentModelRoutes);
      setManagedAgents(snapshot.managedAgents);
      setServiceCredentials(snapshot.serviceCredentials);
      setRoleBindings(snapshot.roleBindings);
      setBackendWorkerCycles(snapshot.backendWorkerCycles);
      setBackendResourceMutationReceipts(snapshot.backendResourceMutationReceipts);
      setAgentRuntimeRuns(snapshot.agentRuntimeRuns);
      setWorkflowOutboxItems(snapshot.workflowOutboxItems);
      setWorkflowOutboxWorkerRuns(snapshot.workflowOutboxWorkerRuns);
      setConnectorWorkerRuns(snapshot.connectorWorkerRuns);
      setChannelMessageRows(snapshot.channelMessages);
      setAuditEvents(snapshot.auditEvents);
      setActiveView(isChannelWorkspaceView(snapshot.uiState.activeView) ? 'channels' : snapshot.uiState.activeView);
      const nextActiveChannelTab =
        snapshot.uiState.activeView === 'channels'
          ? resolveWorkspaceViewForChannelTab(snapshot.uiState.activeChannelTab) === 'channels'
            ? snapshot.uiState.activeChannelTab
            : resolveChannelTabFromSmartLink(snapshot.uiState.activeChannelSmartLink)
          : resolveChannelTabFromView(snapshot.uiState.activeView, snapshot.uiState.activeChannelTab);
      setActiveChannelTab(nextActiveChannelTab);
      setActiveChannelLifecycleStage(
        resolveChannelLifecycleStageFromTab(
          snapshot.uiState.activeChannelLifecycleStage,
          resolveChannelLifecycleStageFromTab(nextActiveChannelTab),
        ),
      );
      setActiveChannelSmartLink(snapshot.uiState.activeChannelSmartLink);
      setHandoffTargetSystem(snapshot.uiState.handoffTargetSystem);
      setSelectedChannelId((current) =>
        snapshot.channels.some((channel) => channel.id === snapshot.uiState.selectedChannelId)
          ? snapshot.uiState.selectedChannelId
          : snapshot.channels.some((channel) => channel.id === current)
            ? current
            : snapshot.channels[0]?.id ?? current,
      );
      setSelectedIdeaId((current) =>
        snapshot.ideas.some((idea) => idea.id === snapshot.uiState.selectedIdeaId)
          ? snapshot.uiState.selectedIdeaId
          : snapshot.ideas.some((idea) => idea.id === current)
            ? current
            : snapshot.ideas[0]?.id ?? current,
      );
      setActiveChannelNavigationGroup(
        snapshot.uiState.activeView === 'channelManagement'
          ? 'management'
          : resolveChannelNavigationGroup(
              snapshot.channels.find((channel) => channel.id === snapshot.uiState.selectedChannelId) ??
                snapshot.channels[0] ??
                initialSnapshot.channels[0],
            ),
      );

      if (options.initialLoad) {
        setIsAiEventPanelDismissed(snapshot.auditEvents.length > 0);
      }
    },
    [],
  );

  useEffect(() => {
    let isMounted = true;

    void loadWorkspaceSnapshotWithOfflineFallback(cognitiveOsApi, cognitiveOsApiMode).then(async (loadedSnapshot) => {
      if (!isMounted) {
        return;
      }

      let snapshot = loadedSnapshot;
      if (cognitiveOsResourceApi) {
        try {
          const backendResources = await loadBackendResourceHydrationInput(cognitiveOsResourceApi);
          snapshot = hydrateSnapshotWithBackendResources(snapshot, backendResources);
          if (isMounted) {
            setBackendInnovationOperations(backendResources.innovationOperations);
            setBackendWorkerOperationsOverview(backendResources.workerOperations?.overview);
          }
        } catch {
          snapshot = loadedSnapshot;
          if (isMounted) {
            setBackendInnovationOperations(undefined);
            setBackendWorkerOperationsOverview(undefined);
          }
        }

        const [healthResult, readinessResult, contractResult] = await Promise.allSettled([
          cognitiveOsResourceApi.getHealth(),
          cognitiveOsResourceApi.getReadiness(),
          cognitiveOsResourceApi.getApiContract(),
        ]);

        if (isMounted && healthResult.status === 'fulfilled') {
          setBackendHealth(healthResult.value);
        }
        if (isMounted && readinessResult.status === 'fulfilled') {
          setBackendReadiness(readinessResult.value);
        }
        if (isMounted && contractResult.status === 'fulfilled') {
          setBackendApiContract(contractResult.value);
        }
      }

      const archiveResult = archiveInactiveChannels({
        auditEvents: snapshot.auditEvents,
        channels: snapshot.channels,
        messages: snapshot.channelMessages,
        now: new Date().toISOString(),
      });
      if (archiveResult.archivedChannelIds.length > 0) {
        snapshot = {
          ...snapshot,
          auditEvents: [...archiveResult.auditEvents, ...snapshot.auditEvents].slice(0, 8),
          channels: archiveResult.channels,
        };
      }

      applySnapshotToState(snapshot, { initialLoad: true });
      setIsSnapshotLoaded(true);
    });

    return () => {
      isMounted = false;
    };
  }, [applySnapshotToState]);

  useEffect(() => {
    if (!isSnapshotLoaded) {
      return;
    }

    const snapshot: CognitiveOsSnapshot = {
      schemaVersion: initialSnapshot.schemaVersion,
      persistedAt: new Date().toISOString(),
      uiState: {
        activeView,
        selectedChannelId,
        selectedIdeaId,
        activeChannelTab,
        activeChannelLifecycleStage,
        activeChannelSmartLink,
        handoffTargetSystem,
      },
      channels: channelRows,
      channelSections,
      channelThreads,
      channelDiscussions,
      channelPinnedItems,
      channelCanvases,
      channelCanvasBlocks,
      channelLists,
      channelListItems,
      channelHuddleNotes,
      channelMembers: channelMemberRows,
      channelMessages: channelMessageRows,
      topics: topicRows,
      cognitiveDiffs: cognitiveDiffRows,
      externalInformationSources: externalInformationSourceRows,
      externalScannerJobs: externalScannerJobRows,
      externalInformationScanRuns: externalInformationScanRunRows,
      actions,
      signals: signalRows,
      opportunities: opportunityRows,
      ideas: ideaRows,
      knowledgeInteractionRecords,
      knowledgeCandidates,
      userChannelPreferences,
      projectStatuses,
      handoffStatuses,
      workOrderOverrides,
      learningEntryOverrides,
      promotedReviewActionIds,
      channelKnowledgePacketStatuses,
      channelIdeaCandidateStatuses,
      channelIdeaCandidateFeedbackCounts,
      ideaResearchDossierStatuses,
      connectorConfigs,
      connectorJobs,
      connectorRequests,
      connectorRemediationRecords,
      agentModelProviders,
      agentModelRoutes,
      managedAgents,
      serviceCredentials,
      roleBindings,
      backendWorkerCycles,
      backendResourceMutationReceipts,
      agentRuntimeRuns,
      workflowOutboxItems,
      workflowOutboxWorkerRuns,
      connectorWorkerRuns,
      auditEvents,
    };

    void persistWorkspaceSnapshot(cognitiveOsApi, cognitiveOsApiMode, snapshot);
  }, [
    actions,
    agentRuntimeRuns,
    activeChannelLifecycleStage,
    activeChannelTab,
    activeChannelSmartLink,
    activeView,
    agentModelProviders,
    agentModelRoutes,
    managedAgents,
    serviceCredentials,
    roleBindings,
    auditEvents,
    channelIdeaCandidateStatuses,
    channelIdeaCandidateFeedbackCounts,
    channelKnowledgePacketStatuses,
    channelMemberRows,
    channelMessageRows,
    channelSections,
    channelThreads,
    channelDiscussions,
    channelPinnedItems,
    channelCanvases,
    channelCanvasBlocks,
    channelLists,
    channelListItems,
    channelHuddleNotes,
    channelRows,
    cognitiveDiffRows,
    connectorConfigs,
    connectorJobs,
    connectorRequests,
    connectorRemediationRecords,
    connectorWorkerRuns,
    backendWorkerCycles,
    backendResourceMutationReceipts,
    externalScannerJobRows,
    externalInformationScanRunRows,
    externalInformationSourceRows,
    handoffStatuses,
    handoffTargetSystem,
    ideaResearchDossierStatuses,
    ideaRows,
    isSnapshotLoaded,
    knowledgeInteractionRecords,
    knowledgeCandidates,
    learningEntryOverrides,
    opportunityRows,
    projectStatuses,
    promotedReviewActionIds,
    selectedChannelId,
    selectedIdeaId,
    signalRows,
    topicRows,
    userChannelPreferences,
    workOrderOverrides,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
  ]);

  const selectedChannel =
    channelRows.find((channel) => channel.id === selectedChannelId) ?? channelRows[0] ?? initialSnapshot.channels[0];
  const selectedIdea = ideaRows.find((idea) => idea.id === selectedIdeaId) ?? ideaRows[0] ?? initialSnapshot.ideas[0];
  const activePrimaryWorkspace = resolvePrimaryWorkspaceFromView(activeView);
  const isChannelPrimaryWorkspace = activePrimaryWorkspace === 'channels';
  const isChannelManagementView = activeView === 'channelManagement';
  const activeChannelTabForView =
    activeView === 'channels'
      ? activeChannelTab
      : resolveWorkspaceViewForChannelTab(activeChannelTab) === activeView
        ? activeChannelTab
        : resolveChannelTabFromView(activeView, activeChannelTab);
  const activeChannelModuleLabel =
    channelWorkspaceTabs.find((tab) => tab.key === activeChannelTabForView)?.label ?? selectedChannel.name;
  const channelNavigationTree = buildChannelNavigationTree(channelRows);
  const channelArchiveCandidates = useMemo(
    () =>
      findInactiveChannelCandidates({
        auditEvents,
        channels: channelRows,
        messages: channelMessageRows,
        now: new Date().toISOString(),
      }),
    [auditEvents, channelMessageRows, channelRows],
  );
  const channelNavigationGroup = isChannelManagementView ? 'management' : activeChannelNavigationGroup;
  const organizationScopedIdeas = filterRowsByOrganizationScope(ideaRows, organizationScope, userChannelPreferences);
  const selectedChannelScope = createSourceChannelOrganizationScope(selectedChannel.id);
  const channelScopedIdeas = filterRowsByOrganizationScope(ideaRows, selectedChannelScope, userChannelPreferences);
  const selectedChannelIdea =
    channelScopedIdeas.find((idea) => idea.id === selectedIdeaId) ?? channelScopedIdeas[0] ?? selectedIdea;
  const selectedOrganizationIdea =
    organizationScopedIdeas.find((idea) => idea.id === selectedIdeaId) ?? organizationScopedIdeas[0] ?? selectedIdea;
  const activeWorkflowIdea = isChannelPrimaryWorkspace ? selectedChannelIdea : selectedOrganizationIdea;
  const activeIdeaOwnerCandidates = channelMemberRows.filter(
    (member) =>
      member.channelId === activeWorkflowIdea.sourceChannelId &&
      member.kind === 'human' &&
      member.invitationStatus !== 'pending' &&
      member.invitationStatus !== 'rejected',
  );
  const organizationScopedKnowledgeCandidates = filterRowsByOrganizationScope(
    knowledgeCandidates,
    organizationScope,
    userChannelPreferences,
  );
  const channelScopedKnowledgeCandidates = filterRowsByOrganizationScope(
    knowledgeCandidates,
    selectedChannelScope,
    userChannelPreferences,
  );
  const scopedKnowledgeInteractionRecords = isChannelPrimaryWorkspace
    ? knowledgeInteractionRecords.filter((record) => record.channelId === selectedChannel.id)
    : knowledgeInteractionRecords;
  const knowledgeInteractionInboxRows = buildKnowledgeInteractionInbox({
    channels: channelRows,
    interactions: scopedKnowledgeInteractionRecords,
    opportunities: opportunityRows,
    outboxItems: workflowOutboxItems,
    signals: signalRows,
  });
  const organizationScopeLabel = describeOrganizationScope(organizationScope, channelRows);
  const opportunityRadarRows = buildOpportunityRadarRows({
    channels: channelRows,
    opportunities: opportunityRows,
    organizationScope,
    signals: signalRows,
    userChannelPreferences,
  });
  const opportunitySignalInboxRows = buildOpportunitySignalInboxRows({
    channels: channelRows,
    opportunities: opportunityRows,
    organizationScope,
    signals: signalRows,
    userChannelPreferences,
  });
  const selectedOpportunityRow = opportunityRadarRows.find((opportunity) => opportunity.id === selectedOpportunityId);
  const activeWorkflowOpportunity =
    opportunityRows.find((opportunity) => opportunity.relatedIdeaIds.includes(activeWorkflowIdea.id)) ??
    opportunityRows.find(
      (opportunity) =>
        opportunity.channelIds.includes(activeWorkflowIdea.sourceChannelId) &&
        !['archived', 'dismissed'].includes(opportunity.status),
    );
  const activeWorkflowSignals = signalRows.filter(
    (signal) =>
      signal.relatedIdeaIds.includes(activeWorkflowIdea.id) ||
      Boolean(activeWorkflowOpportunity?.signalIds.includes(signal.id)),
  );
  const activeWorkspaceLabel =
    isChannelManagementView
      ? '频道管理'
      : activeView === 'jobs'
        ? '后台运营'
        : activePrimaryWorkspace === 'channels'
          ? activeChannelModuleLabel
          : primaryWorkspaceItems.find((item) => item.key === activePrimaryWorkspace)?.label ??
            workspaceFallbackLabelByView[activeView] ??
            '主工作流';
  const readiness = calculateReadinessScore(activeWorkflowIdea);
  const draftProjectPackage = buildProjectInitiationPackage(activeWorkflowIdea, {
    opportunity: activeWorkflowOpportunity,
    signals: activeWorkflowSignals,
  });
  const projectPackage: ProjectInitiationPackage = {
    ...draftProjectPackage,
    status: projectStatuses[activeWorkflowIdea.id] ?? draftProjectPackage.status,
  };
  const activeKnowledgeConflictRefs = resolveProjectKnowledgeConflictRefs({
    idea: activeWorkflowIdea,
    interactions: knowledgeInteractionRecords,
    opportunity: activeWorkflowOpportunity,
  });
  const qualityGate = evaluateProjectQualityGate(activeWorkflowIdea, {
    evidenceGraph: projectPackage.evidenceGraph,
    knowledgeConflictRefs: activeKnowledgeConflictRefs,
  });
  const generatedIdeaResearchDossier = buildIdeaResearchDossier(activeWorkflowIdea, cognitiveDiffRows, knowledgeCandidates);
  const ideaResearchDossier: IdeaResearchDossier = {
    ...generatedIdeaResearchDossier,
    status: ideaResearchDossierStatuses[generatedIdeaResearchDossier.id] ?? generatedIdeaResearchDossier.status,
  };
  const productionPipeline = buildProductionPipeline(projectPackage);
  const baseWorkOrders = buildProductionWorkOrders(productionPipeline);
  const productionWorkOrders = baseWorkOrders.map((workOrder) => workOrderOverrides[workOrder.id] ?? workOrder);
  const workspaceProductionWorkOrderMap = new Map<string, ProductionWorkOrder>(
    Object.values(workOrderOverrides).map((workOrder) => [workOrder.id, workOrder]),
  );
  for (const idea of ideaRows) {
    const ideaOpportunity = opportunityRows.find((opportunity) => opportunity.relatedIdeaIds.includes(idea.id));
    const ideaSignals = signalRows.filter((signal) => signal.relatedIdeaIds.includes(idea.id));
    const draftPackage = buildProjectInitiationPackage(idea, {
      opportunity: ideaOpportunity,
      signals: ideaSignals,
    });
    const workspacePackage: ProjectInitiationPackage = {
      ...draftPackage,
      status: projectStatuses[idea.id] ?? draftPackage.status,
    };
    const workspacePipeline = buildProductionPipeline(workspacePackage);

    for (const workOrder of buildProductionWorkOrders(workspacePipeline)) {
      workspaceProductionWorkOrderMap.set(workOrder.id, workOrderOverrides[workOrder.id] ?? workOrder);
    }
  }
  const workspaceProductionWorkOrders = [...workspaceProductionWorkOrderMap.values()];
  const baseLearningEntries = buildWorkOrderLearningEntries(productionWorkOrders);
  const workOrderLearningEntries = baseLearningEntries.map((entry) => learningEntryOverrides[entry.id] ?? entry);
  const workOrderLearningSummary = summarizeWorkOrderLearningEntries(workOrderLearningEntries);
  const workOrderSummary = summarizeProductionWorkOrders(productionWorkOrders);
  const visibleWorkOrders = productionWorkOrders.filter((workOrder) =>
    workOrderStatusFilter === 'all' ? true : workOrder.status === workOrderStatusFilter,
  );
  const generatedHandoffPayload = buildProjectHandoffPayload(projectPackage, productionPipeline);
  const handoffStatusKey = `${activeWorkflowIdea.id}:${handoffTargetSystem}`;
  const projectApprovalGrantKey = `${activeWorkflowIdea.id}:${handoffTargetSystem}`;
  const projectApprovalGrant = projectApprovalGrants[projectApprovalGrantKey];
  const projectApprovalGrantMessage = projectApprovalGrantMessages[projectApprovalGrantKey];
  const postLaunchReviewBundleKey = `${activeWorkflowIdea.id}:${handoffTargetSystem}`;
  const backendPostLaunchReviewBundle = backendPostLaunchReviewBundles[postLaunchReviewBundleKey];
  const postLaunchReviewRefreshMessage = postLaunchReviewRefreshMessages[postLaunchReviewBundleKey];
  const learningLoopImpactMessage = learningLoopImpactMessages[postLaunchReviewBundleKey];
  const projectHandoff: ProjectHandoffPayload = {
    ...generatedHandoffPayload,
    status: handoffStatuses[handoffStatusKey] ?? generatedHandoffPayload.status,
    blockedReason:
      handoffStatuses[handoffStatusKey] === 'sent' ? undefined : generatedHandoffPayload.blockedReason,
  };
  const productionActivationPlan = buildProductionActivationPlan(
    projectPackage,
    productionPipeline,
    productionWorkOrders,
    projectHandoff,
  );
  const adapterPayload = buildProjectManagementAdapterPayload(projectHandoff, handoffTargetSystem);
  const connectorRequest = buildProjectManagementConnectorRequest(adapterPayload);
  const connectorDefinitions = useMemo(() => listProjectManagementConnectorDefinitions(), []);
  const connectorReadinessByTarget = useMemo(
    () =>
      Object.fromEntries(
        connectorDefinitions.map((definition) => [
          definition.targetSystem,
          buildProjectManagementConnectorReadiness(definition, connectorConfigs[definition.targetSystem]),
        ]),
      ) as Record<ProjectManagementTargetSystem, ProjectManagementConnectorReadiness>,
    [connectorConfigs, connectorDefinitions],
  );
  const connectorReadiness = connectorReadinessByTarget[handoffTargetSystem];
  const connectorJob = connectorJobs[handoffStatusKey];
  const connectorReceipt = connectorJob?.receipt;
  const handoffOperationTimeline = buildProjectHandoffOperationTimeline({
    connectorJob,
    handoffPayload: projectHandoff,
    projectPackage,
    targetSystem: handoffTargetSystem,
    workflowOutboxItems,
  });
  const productionStatusRecord = buildProductionSystemStatusRecord(
    projectPackage,
    productionPipeline,
    connectorReceipt,
    productionWorkOrders,
  );
  const postLaunchAnalysis = buildPostLaunchAnalysisModel(projectPackage, productionPipeline, productionStatusRecord);
  const learningLoopReview = buildLearningLoopReview(
    projectPackage,
    productionPipeline,
    workOrderLearningEntries,
    postLaunchAnalysis,
  );
  const postLaunchReviewSession = buildPostLaunchReviewSession(projectPackage, postLaunchAnalysis, learningLoopReview);
  const reviewKnowledgeIntakePackage = buildReviewKnowledgeIntakePackage(
    postLaunchReviewSession,
    postLaunchAnalysis,
    workOrderLearningEntries,
  );
  const effectivePostLaunchAnalysis = backendPostLaunchReviewBundle?.analysis ?? postLaunchAnalysis;
  const effectivePostLaunchReviewSession = backendPostLaunchReviewBundle?.reviewSession ?? postLaunchReviewSession;
  const effectiveReviewKnowledgeIntakePackage =
    backendPostLaunchReviewBundle?.knowledgeIntakePackage ?? reviewKnowledgeIntakePackage;
  const effectiveProductionStatusRecord = backendPostLaunchReviewBundle?.productionStatus ?? productionStatusRecord;
  const effectiveLearningLoopReview = backendPostLaunchReviewBundle
    ? buildLearningLoopReview(
        backendPostLaunchReviewBundle.projectPackage,
        backendPostLaunchReviewBundle.pipeline ?? productionPipeline,
        backendPostLaunchReviewBundle.learningEntries ?? workOrderLearningEntries,
        backendPostLaunchReviewBundle.analysis,
      )
    : learningLoopReview;
  const ideaDetailView = buildIdeaDetailViewModel({
    analysis: effectivePostLaunchAnalysis,
    channel: selectedChannel,
    handoff: projectHandoff,
    idea: activeWorkflowIdea,
    messages: channelMessageRows,
    researchDossier: ideaResearchDossier,
    reviewKnowledgeIntakePackage: effectiveReviewKnowledgeIntakePackage,
    reviewSession: effectivePostLaunchReviewSession,
  });
  const visibleActions = useMemo(() => getActionItemsByRisk(actions, riskFilter), [actions, riskFilter]);
  const signalLinkedChannelMessageIds = useMemo(
    () =>
      new Set(
        signalRows
          .filter((signal) => signal.sourceRef.type === 'channel_message')
          .map((signal) => signal.sourceRef.id),
      ),
    [signalRows],
  );
  const channelWorkspace = buildChannelWorkspace(
    selectedChannel,
    channelMemberRows,
    channelMessageRows,
    topicRows,
    cognitiveDiffRows,
    actions,
    channelThreads,
    channelDiscussions,
    channelPinnedItems,
    channelCanvases,
    channelCanvasBlocks,
    channelLists,
    channelListItems,
    channelHuddleNotes,
  );
  const channelActor =
    channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');
  const channelAttentionRail = buildChannelAttentionRail({
    actions,
    actorId: channelActor?.id ?? '',
    channels: channelRows,
    discussions: channelDiscussions,
    preferences: userChannelPreferences,
    threads: channelThreads,
  });
  const channelSummary = buildChannelSummarySnapshot(channelWorkspace, ideaRows, knowledgeCandidates);
  const generatedChannelKnowledgePacket = buildChannelKnowledgePacket(
    channelWorkspace,
    channelSummary,
    ideaRows,
    knowledgeCandidates,
  );
  const channelKnowledgePacket: ChannelKnowledgePacket = {
    ...generatedChannelKnowledgePacket,
    reviewStatus:
      channelKnowledgePacketStatuses[generatedChannelKnowledgePacket.id] ?? generatedChannelKnowledgePacket.reviewStatus,
  };
  const generatedChannelIdeaCandidate = buildChannelIdeaCandidate(
    channelWorkspace,
    channelSummary,
    channelKnowledgePacket,
  );
  const channelIdeaCandidateStatus =
    channelIdeaCandidateStatuses[generatedChannelIdeaCandidate.id] ?? generatedChannelIdeaCandidate.reviewStatus;
  const channelIdeaCandidate: ChannelIdeaCandidate = {
    ...generatedChannelIdeaCandidate,
    reviewStatus: channelIdeaCandidateStatus,
    idea: {
      ...generatedChannelIdeaCandidate.idea,
      status:
        channelIdeaCandidateStatus === 'accepted_for_research'
          ? 'Researching'
          : channelIdeaCandidateStatus === 'rejected'
            ? 'Rejected'
            : generatedChannelIdeaCandidate.idea.status,
    },
  };
  const channelGovernancePolicy = buildChannelGovernancePolicy(channelWorkspace, channelKnowledgePacket);
  const channelExternalScanDigest = buildExternalScanDigest({
    channelId: selectedChannel.id,
    sources: externalInformationSourceRows,
    scanRuns: externalInformationScanRunRows,
  });
  const channelDailyInsightForSpine = buildChannelDailyInsight({
    candidate: channelIdeaCandidate,
    externalDigest: channelExternalScanDigest,
    externalSignals: channelExternalScanDigest.signals,
    now: channelSummary.updatedAt,
    summary: channelSummary,
    workspace: channelWorkspace,
  });
  const opportunityLifecycleSpine = buildOpportunityLifecycleSpine({
    connectorJob,
    connectorReceipt,
    dailyInsight: channelDailyInsightForSpine,
    handoff: projectHandoff,
    idea: activeWorkflowIdea,
    learningEntries: workOrderLearningEntries,
    postLaunchAnalysis: effectivePostLaunchAnalysis,
    productionStatusRecord: effectiveProductionStatusRecord,
    projectPackage,
    researchDossier: ideaResearchDossier,
    reviewKnowledgeIntakePackage: effectiveReviewKnowledgeIntakePackage,
    reviewSession: effectivePostLaunchReviewSession,
    workOrders: productionWorkOrders,
  });
  const shouldShowOpportunityLifecycleSpine = p0LifecycleViews.includes(activeView) && channelScopedIdeas.length > 0;
  const channelExternalSources = externalInformationSourceRows.filter((source) => source.channelId === selectedChannel.id);
  const channelExternalScannerJobs = externalScannerJobRows.filter((job) => job.channelId === selectedChannel.id);
  const connectorJobRecords: ConnectorJobRecord[] = Object.entries(connectorJobs).map(([key, job]) => ({
    key,
    job,
    request: connectorRequests[key] ?? (key === handoffStatusKey ? connectorRequest : undefined),
  }));
  const connectorJobSummary = summarizeProjectManagementConnectorJobs(connectorJobRecords.map((record) => record.job));
  const workflowOutboxSummary = summarizeWorkflowOutboxItems(workflowOutboxItems);
  const agentRoleTemplates = useMemo(() => buildAgentRoleTemplates(), []);
  const agentTraceProjection = useMemo(
    () => buildAgentTraceProjection(agentRuntimeRuns, channelMemberRows),
    [agentRuntimeRuns, channelMemberRows],
  );
  const workerOperationsOverview = buildWorkerOperationsOverview({
    actions,
    auditEvents,
    agentTraceProjection,
    agentRuntimeRuns,
    backendResourceMutationReceipts,
    backendWorkerCycles,
    connectorJobs: connectorJobRecords.map((record) => record.job),
    connectorRemediationRecords,
    connectorWorkerRuns,
    knowledgeInteractions: knowledgeInteractionRecords,
    now: new Date().toISOString(),
    opportunities: opportunityRows,
    productionWorkOrders: workspaceProductionWorkOrders,
    signals: signalRows,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
  });
  const effectiveWorkerOperationsOverview = resolveEffectiveWorkerOperationsOverview({
    backendInnovationOperations,
    backendWorkerOperationsOverview,
    localOverview: workerOperationsOverview,
  });
  const externalScannerOperationsOverview = buildExternalScannerOperationsOverview({
    jobs: externalScannerJobRows,
    now: new Date().toISOString(),
    runs: externalInformationScanRunRows,
    sources: externalInformationSourceRows,
  });
  const backendResourceCatalog = buildBackendResourceCatalog(
    {
      ...initialSnapshot,
      uiState: {
        activeView,
        selectedChannelId,
        selectedIdeaId,
        activeChannelTab,
        activeChannelLifecycleStage,
        activeChannelSmartLink,
        handoffTargetSystem,
      },
      channels: channelRows,
      channelMembers: channelMemberRows,
      channelMessages: channelMessageRows,
      topics: topicRows,
      cognitiveDiffs: cognitiveDiffRows,
      externalInformationSources: externalInformationSourceRows,
      externalScannerJobs: externalScannerJobRows,
      externalInformationScanRuns: externalInformationScanRunRows,
      actions,
      signals: signalRows,
      opportunities: opportunityRows,
      ideas: ideaRows,
      knowledgeInteractionRecords,
      knowledgeCandidates,
      projectStatuses,
      handoffStatuses,
      workOrderOverrides,
      learningEntryOverrides,
      promotedReviewActionIds,
      channelKnowledgePacketStatuses,
      channelIdeaCandidateStatuses,
      ideaResearchDossierStatuses,
      connectorConfigs,
      connectorJobs,
      connectorRequests,
      connectorRemediationRecords,
      agentModelProviders,
      agentModelRoutes,
      managedAgents,
      serviceCredentials,
      backendWorkerCycles,
      backendResourceMutationReceipts,
      agentRuntimeRuns,
      workflowOutboxItems,
      workflowOutboxWorkerRuns,
      auditEvents,
    },
    {
      channelKnowledgePackets: [channelKnowledgePacket],
      productionWorkOrders,
    },
  );
  const visibleConnectorJobIds = new Set(
    getProjectManagementConnectorJobsByStatus(
      connectorJobRecords.map((record) => record.job),
      connectorJobStatusFilter === 'all' ? undefined : connectorJobStatusFilter,
    ).map((job) => job.id),
  );
  const visibleConnectorJobRecords = connectorJobRecords.filter((record) => visibleConnectorJobIds.has(record.job.id));
  const aiEventPanelState = resolveAiEventPanelState(auditEvents, isAiEventPanelOpen, isAiEventPanelDismissed);
  const aiEventPanelContext = buildAiEventPanelContext(aiEventPanelState.latestEvent);
  const shouldShowAiEventDrawer = aiEventPanelState.isVisible && isAiEventPanelOpen;
  const shouldShowAiEventToast = aiEventPanelState.isVisible && !isAiEventPanelOpen;
  const activeInboxActorId = channelActor?.id ?? '';
  const mentionedInboxMessage = channelMessageRows.find(
    (message) =>
      message.channelId === selectedChannel.id &&
      message.mentionedUserIds?.includes(activeInboxActorId),
  );
  const firstInboxChannelMessage =
    mentionedInboxMessage ??
    channelMessageRows.find((message) => message.channelId === selectedChannel.id && !message.replyToMessageId);
  const activeInboxCanvas = channelCanvases.find((canvas) => canvas.channelId === selectedChannel.id);
  const activeInboxList = channelLists.find((list) => list.channelId === selectedChannel.id);
  const activeInboxListItem = activeInboxList
    ? channelListItems.find((item) => item.listId === activeInboxList.id)
    : channelListItems[0];
  const laterInboxMessage = channelMessageRows.find(
    (message) =>
      message.channelId === selectedChannel.id &&
      message.laterByUserIds?.includes(activeInboxActorId),
  );
  const unreadInboxThread = channelThreads.find(
    (thread) =>
      thread.channelId === selectedChannel.id &&
      thread.status !== 'archived' &&
      thread.unreadByUserIds.includes(activeInboxActorId),
  );
  const unreadInboxThreadRootMessage = unreadInboxThread
    ? channelMessageRows.find((message) => message.id === unreadInboxThread.rootMessageId)
    : undefined;
  const unreadInboxThreadLatestReply = unreadInboxThread
    ? channelMessageRows
        .filter((message) => message.replyToMessageId === unreadInboxThread.rootMessageId)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0]
    : undefined;
  const pendingInboxOpportunityRow = selectedOpportunityRow ?? opportunityRadarRows[0];
  const pendingInboxOutboxItem =
    workflowOutboxItems.find((item) => item.status === 'blocked' || item.status === 'queued') ??
    workflowOutboxItems[0];
  const signalHubInboxTimestamp = channelSummary.updatedAt;
  const signalHubInboxItems: SignalHubInboxItem[] = [
    {
      actionLabel: '打开消息',
      channelLabel: selectedChannel.name,
      createdAt: firstInboxChannelMessage?.createdAt ?? signalHubInboxTimestamp,
      id: `inbox-mention-${firstInboxChannelMessage?.id ?? selectedChannel.id}`,
      kind: 'mention',
      priority: 'P1',
      requiresAction: true,
      sourceLabel: mentionedInboxMessage ? '提及我' : '频道讨论',
      summary:
        firstInboxChannelMessage?.content ??
        '频道中有新的提及和讨论需要你确认，处理后可继续沉淀为文档或机会线索。',
      title: mentionedInboxMessage ? '频道消息提及你' : '频道消息需要你回应',
    },
    ...(laterInboxMessage
      ? [
          {
            actionLabel: '打开消息',
            channelLabel: selectedChannel.name,
            createdAt: laterInboxMessage.createdAt,
            id: `inbox-later-${laterInboxMessage.id}`,
            kind: 'mention' as const,
            priority: 'P1' as const,
            requiresAction: true,
            sourceLabel: '稍后处理',
            summary: laterInboxMessage.content,
            title: '稍后处理消息',
          },
        ]
      : []),
    ...(unreadInboxThread
      ? [
          {
            actionLabel: '打开线程',
            channelLabel: selectedChannel.name,
            createdAt: unreadInboxThread.updatedAt,
            id: `inbox-thread-${unreadInboxThread.id}`,
            kind: 'thread_reply' as const,
            priority: 'P1' as const,
            requiresAction: true,
            sourceLabel: '线程回复',
            summary:
              unreadInboxThreadLatestReply?.content ??
              unreadInboxThreadRootMessage?.content ??
              unreadInboxThread.title ??
              '你关注的线程有新回复，建议打开后继续处理。',
            title: '线程有新回复',
          },
        ]
      : []),
    {
      actionLabel: '打开文档',
      channelLabel: selectedChannel.name,
      createdAt: activeInboxCanvas?.updatedAt ?? signalHubInboxTimestamp,
      id: `inbox-document-${activeInboxCanvas?.id ?? selectedChannel.id}`,
      kind: 'document_comment',
      priority: 'P2',
      requiresAction: false,
      sourceLabel: activeInboxCanvas ? `文档：${formatChannelDocumentTitle(activeInboxCanvas.title)}` : '频道文档',
      summary: '文档中有新的批注或协作讨论，建议确认是否需要写入正文或转成待办。',
      title: '文档批注等待确认',
    },
    {
      actionLabel: '打开 List',
      channelLabel: selectedChannel.name,
      createdAt: activeInboxListItem?.updatedAt ?? activeInboxListItem?.createdAt ?? signalHubInboxTimestamp,
      id: `inbox-list-${activeInboxListItem?.id ?? activeInboxList?.id ?? selectedChannel.id}`,
      kind: 'list_assignment',
      priority: 'P1',
      requiresAction: true,
      sourceLabel: activeInboxList ? `List：${activeInboxList.title}` : '频道 List',
      summary: activeInboxListItem
        ? `${activeInboxListItem.title} 需要负责人补充字段、截止日期或处理状态。`
        : '当前频道有 List 条目需要补充字段或确认状态。',
      title: 'List 条目需要处理',
    },
    {
      actionLabel: '审核写入',
      channelLabel: selectedChannel.name,
      createdAt: aiEventPanelState.latestEvent?.createdAt ?? signalHubInboxTimestamp,
      id: `inbox-agent-${aiEventPanelState.latestEvent?.id ?? selectedChannel.id}`,
      kind: 'agent_request',
      priority: 'P0',
      requiresAction: true,
      sourceLabel: '文档讨论区',
      summary: 'Agent 已基于当前上下文生成建议内容，需要人工确认后再写入文档或转成动作。',
      title: '写入文档前需要确认',
    },
    {
      actionLabel: '进入机会',
      channelLabel: pendingInboxOpportunityRow?.channelNames[0] ?? selectedChannel.name,
      createdAt: signalHubInboxTimestamp,
      id: `inbox-opportunity-${pendingInboxOpportunityRow?.id ?? activeWorkflowOpportunity?.id ?? selectedChannel.id}`,
      kind: 'opportunity',
      priority: 'P1',
      requiresAction: true,
      sourceLabel: '机会雷达',
      summary:
        pendingInboxOpportunityRow?.summary ??
        activeWorkflowOpportunity?.summary ??
        '有待判断机会需要确认 owner、证据强度和下一步处理动作。',
      title: '机会待处理',
    },
    {
      actionLabel: '查看审批',
      channelLabel: selectedChannel.name,
      createdAt: pendingInboxOutboxItem?.createdAt ?? signalHubInboxTimestamp,
      id: `inbox-system-${pendingInboxOutboxItem?.id ?? selectedChannel.id}`,
      kind: 'system',
      priority: 'P0',
      requiresAction: true,
      sourceLabel: '系统审批',
      summary: pendingInboxOutboxItem
        ? `工作流意图 ${pendingInboxOutboxItem.status}，需要管理员确认、修复或等待回执。`
        : '跨频道证据复用、外部协作或连接器动作需要权限确认。',
      title: '系统审批等待处理',
    },
  ];

  const selectIdeaForOrganizationScope = (scope: OrganizationScope, focusIdeaId?: string) => {
    const scopedIdeas = filterRowsByOrganizationScope(ideaRows, scope, userChannelPreferences);
    const focusedIdea = focusIdeaId ? scopedIdeas.find((idea) => idea.id === focusIdeaId) : undefined;
    const selectedIdeaInScope = scopedIdeas.find((idea) => idea.id === selectedIdeaId);
    const nextIdea = focusedIdea ?? selectedIdeaInScope ?? scopedIdeas[0];

    if (nextIdea) {
      setSelectedIdeaId(nextIdea.id);
    }
  };

  const handleOrganizationScopeChange = (scope: OrganizationScope, focusIdeaId?: string) => {
    setOrganizationScope(scope);
    selectIdeaForOrganizationScope(scope, focusIdeaId);
  };

  const focusChannelScope = (channelId: string, focusIdeaId?: string) => {
    const scope = createSourceChannelOrganizationScope(channelId);
    setOrganizationScope(scope);
    selectIdeaForOrganizationScope(scope, focusIdeaId);
  };

  const updateChannelPreference = (
    channelId: string,
    updater: (preference: UserChannelPreference) => UserChannelPreference,
  ) => {
    setUserChannelPreferences((current) => {
      const previous = current[channelId] ?? createDefaultChannelPreference(channelId);
      return {
        ...current,
        [channelId]: updater(previous),
      };
    });
  };

  const markChannelVisited = (channelId: string) => {
    updateChannelPreference(channelId, (preference) => ({
      ...preference,
      channelId,
      lastVisitedAt: new Date().toISOString(),
    }));
  };

  const handleJoinChannel = (channelId: string) => {
    updateChannelPreference(channelId, (preference) => ({
      ...preference,
      channelId,
      isJoined: true,
      lastVisitedAt: new Date().toISOString(),
    }));
  };

  const handleToggleFollowChannel = (channelId: string) => {
    updateChannelPreference(channelId, (preference) => ({
      ...preference,
      channelId,
      isFollowed: !preference.isFollowed,
    }));
  };

  const handleTogglePinChannel = (channelId: string) => {
    updateChannelPreference(channelId, (preference) => ({
      ...preference,
      channelId,
      isPinned: !preference.isPinned,
    }));
  };

  const openWorkspaceView = (
    view: ViewKey,
    options: {
      focusIdeaId?: string;
      channelTab?: ChannelWorkspaceTabKey;
      organizationScope?: OrganizationScope;
      preserveOrganizationScope?: boolean;
    } = {},
  ) => {
    if (view === 'agents' || view === 'inbox' || view === 'jobs' || view === 'search' || view === 'settings') {
      setIsAiEventPanelOpen(false);
      setIsAiEventPanelDismissed(true);
      setActiveView(view);
      return;
    }

    if (view === 'radar') {
      setActiveView('radar');
      return;
    }

    if (view === 'channelManagement') {
      setIsAiEventPanelOpen(false);
      setIsAiEventPanelDismissed(true);
      setActiveChannelNavigationGroup('management');
      setActiveView(view);
      return;
    }

    if (isChannelModuleView(view)) {
      const nextScope =
        options.organizationScope ??
        (options.preserveOrganizationScope ? organizationScope : createSourceChannelOrganizationScope(selectedChannel.id));
      const channelTab = options.channelTab ?? resolveChannelTabFromView(view, activeChannelTab);
      const smartLink = resolveSmartLinkForChannelTab(channelTab);

      setActiveView(view);
      setActiveChannelTab(channelTab);
      if (isChannelLifecycleStageTab(channelTab)) {
        setActiveChannelLifecycleStage(channelTab);
      }
      setOrganizationScope(nextScope);
      if (smartLink) {
        setActiveChannelSmartLink(smartLink);
      }
      if (view === 'ideas' || options.focusIdeaId || nextScope.kind === 'source_channel') {
        selectIdeaForOrganizationScope(nextScope, options.focusIdeaId);
      }
      return;
    }

    if (view === 'actions' || view === 'diff') {
      setActiveView('channels');
      setActiveChannelTab('summary');
      setActiveChannelLifecycleStage('summary');
      setActiveChannelSmartLink(view);
      focusChannelScope(selectedChannel.id);
      return;
    }

    const channelTab = resolveChannelTabFromView(view, activeChannelTab);
    const smartLink = resolveSmartLinkForChannelTab(channelTab);
    setActiveView('channels');
    setActiveChannelTab(channelTab);
    if (isChannelLifecycleStageTab(channelTab)) {
      setActiveChannelLifecycleStage(channelTab);
    }
    if (smartLink) {
      setActiveChannelSmartLink(smartLink);
    }
  };

  const handleChannelSelect = (channelId: string) => {
    const channel = channelRows.find((item) => item.id === channelId);

    if (channel) {
      const group = resolveChannelNavigationGroup(channel);
      setActiveChannelNavigationGroup(group);
      setChannelTreeExpansion((current) => ({
        ...current,
        [group]: true,
      }));
    }

    setSelectedChannelId(channelId);
    setActiveView('channels');
    setActiveChannelTab('discussion');
    setActiveChannelLifecycleStage('summary');
    setActiveChannelSmartLink('summary');
    focusChannelScope(channelId);
    markChannelVisited(channelId);
  };

  const handleToggleChannelTreeBranch = (group: CollapsibleChannelNavigationGroupKey) => {
    setActiveChannelNavigationGroup(group);
    setChannelTreeExpansion((current) => toggleChannelTreeGroup(current, group));
  };

  const handleChannelTabSelect = (tab: ChannelWorkspaceTabKey) => {
    const nextView = resolveWorkspaceViewForChannelTab(tab);
    const smartLink = resolveSmartLinkForChannelTab(tab);
    setActiveChannelTab(tab);
    if (isChannelLifecycleStageTab(tab)) {
      setActiveChannelLifecycleStage(tab);
    }
    if (nextView !== 'channels') {
      openWorkspaceView(nextView, {
        channelTab: tab,
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
        preserveOrganizationScope: true,
      });
      return;
    }

    setActiveView('channels');
    focusChannelScope(selectedChannel.id);
    if (smartLink) {
      setActiveChannelSmartLink(smartLink);
      return;
    }

    if (tab === 'discussion') {
      setActiveChannelSmartLink('summary');
    }
  };

  const handlePrimaryWorkspaceSelect = (workspace: PrimaryWorkspaceKey) => {
    if (workspace === 'settings') {
      openWorkspaceView('settings');
      return;
    }

    if (workspace === 'inbox') {
      openWorkspaceView('inbox');
      return;
    }

    if (workspace === 'search') {
      openWorkspaceView('search');
      return;
    }

    if (workspace === 'opportunities') {
      openWorkspaceView('radar');
      return;
    }

    if (workspace === 'agents') {
      openWorkspaceView('agents');
      return;
    }

    setActiveView('channels');
    setActiveChannelNavigationGroup(resolveChannelNavigationGroup(selectedChannel));
    setActiveChannelTab('discussion');
    setActiveChannelLifecycleStage('summary');
    setActiveChannelSmartLink('summary');
    focusChannelScope(selectedChannel.id);
  };

  const handleChannelSmartLinkChange = (smartLink: ChannelSmartLinkKey) => {
    const channelTab = resolveChannelTabFromSmartLink(smartLink);
    setActiveView('channels');
    setActiveChannelTab(channelTab);
    if (isChannelLifecycleStageTab(channelTab)) {
      setActiveChannelLifecycleStage(channelTab);
    }
    setActiveChannelSmartLink(smartLink);
  };

  const addAuditEvent = (event: AuditEvent, options: { openPanel?: boolean } = {}) => {
    setAuditEvents((current) => [event, ...current].slice(0, 8));

    if (options.openPanel === true) {
      setIsAiEventPanelOpen(true);
      setIsAiEventPanelDismissed(false);
      return;
    }

    const shouldNotify = isAiEventPanelTriggerEvent(event) && options.openPanel !== false;
    if (!shouldNotify) {
      setIsAiEventPanelOpen(false);
      setIsAiEventPanelDismissed(true);
      return;
    }

    setIsAiEventPanelOpen(false);
    setIsAiEventPanelDismissed(false);
  };

  const addOpportunityAuditEvent = (
    opportunity: Opportunity,
    action: Extract<AuditEvent['action'], `opportunity.${string}`>,
    summary: string,
    now: string,
  ) => {
    addAuditEvent(
      {
        id: `audit-${action}-${opportunity.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
        action,
        actor: '机会雷达',
        targetId: opportunity.id,
        targetType: 'Opportunity',
        summary,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  const updateOpportunityRow = (
    opportunityId: string,
    updater: (opportunity: Opportunity, now: string) => Opportunity,
    audit: {
      action: Extract<AuditEvent['action'], `opportunity.${string}`>;
      summary: string;
    },
  ) => {
    const now = new Date().toISOString();
    const opportunity = opportunityRows.find((item) => item.id === opportunityId);

    if (!opportunity) {
      return;
    }

    const nextOpportunity = updater(opportunity, now);
    setOpportunityRows((current) => current.map((item) => (item.id === opportunityId ? nextOpportunity : item)));
    addOpportunityAuditEvent(nextOpportunity, audit.action, audit.summary, now);
  };

  const handleAssignOpportunityOwner = (opportunityId: string) => {
    updateOpportunityRow(
      opportunityId,
      (opportunity, now) =>
        transitionOpportunityForRadar(opportunity, {
          action: 'assign_owner',
          now,
          ownerRole: opportunity.ownerRole ?? '频道管理员',
        }),
      {
        action: 'opportunity.owner_assigned',
        summary: '机会雷达已为机会指定频道管理员 Owner。',
      },
    );
  };

  const handleRequestOpportunityResearch = (opportunityId: string) => {
    updateOpportunityRow(
      opportunityId,
      (opportunity, now) =>
        transitionOpportunityForRadar(opportunity, {
          action: 'request_ai_research',
          now,
        }),
      {
        action: 'opportunity.research_requested',
        summary: '机会进入 AI 辅助可行性调研。',
      },
    );
  };

  const handleDismissOpportunity = (opportunityId: string) => {
    updateOpportunityRow(
      opportunityId,
      (opportunity, now) =>
        transitionOpportunityForRadar(opportunity, {
          action: 'dismiss',
          now,
        }),
      {
        action: 'opportunity.dismissed',
        summary: '机会已从雷达中暂时忽略。',
      },
    );
  };

  const handleArchiveOpportunity = (opportunityId: string) => {
    updateOpportunityRow(
      opportunityId,
      (opportunity, now) =>
        transitionOpportunityForRadar(opportunity, {
          action: 'archive',
          now,
        }),
      {
        action: 'opportunity.archived',
        summary: '机会已归档。',
      },
    );
  };

  const handleCreateIdeaFromOpportunity = (opportunityId: string) => {
    const opportunity = opportunityRows.find((item) => item.id === opportunityId);

    if (!opportunity) {
      return;
    }

    const now = new Date().toISOString();
    const idea = createIdeaFromOpportunity(opportunity, {
      existingIdeas: ideaRows,
      now,
    });

    setIdeaRows((current) => (current.some((item) => item.id === idea.id) ? current : [idea, ...current]));
    setOpportunityRows((current) =>
      current.map((item) =>
        item.id === opportunityId
          ? transitionOpportunityForRadar(item, {
              action: 'create_idea',
              now,
              relatedIdeaId: idea.id,
            })
          : item,
      ),
    );
    setSelectedIdeaId(idea.id);
    setOrganizationScope(createSourceChannelOrganizationScope(idea.sourceChannelId));
    addOpportunityAuditEvent(opportunity, 'opportunity.idea_created', `机会已生成 Idea：${idea.title}`, now);
    openWorkspaceView('ideas', {
      focusIdeaId: idea.id,
      organizationScope: createSourceChannelOrganizationScope(idea.sourceChannelId),
      preserveOrganizationScope: true,
    });
  };

  const handleCreateOpportunityFromSignal = (signalId: string) => {
    const signal = signalRows.find((item) => item.id === signalId);
    if (!signal || opportunityRows.some((opportunity) => opportunity.signalIds.includes(signal.id))) {
      return;
    }

    const now = new Date().toISOString();
    const baseOpportunityId = `opp-from-${signal.id.replace(/^signal-/, '')}`;
    const opportunityId = opportunityRows.some((opportunity) => opportunity.id === baseOpportunityId)
      ? `${baseOpportunityId}-${opportunityRows.length + 1}`
      : baseOpportunityId;
    const opportunity = promoteSignalsToOpportunity({
      id: opportunityId,
      now,
      signals: [signal],
      title: signal.title,
    });

    setOpportunityRows((current) =>
      current.some((item) => item.id === opportunity.id || item.signalIds.includes(signal.id))
        ? current
        : [opportunity, ...current],
    );
    setSignalRows((current) =>
      current.map((item) =>
        item.id === signal.id ? { ...item, status: 'promoted_to_opportunity', updatedAt: now } : item,
      ),
    );
    setSelectedOpportunityId(opportunity.id);
    addOpportunityAuditEvent(
      opportunity,
      'opportunity.created_from_signal',
      `Signal 已生成 Opportunity：${signal.title}`,
      now,
    );
  };

  const persistBackendResourceMutation = (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => {
    if (!cognitiveOsResourceApi || cognitiveOsApiMode.mode !== 'backend') {
      return;
    }

    void mutation(cognitiveOsResourceApi)
      .then((result) => {
        if (!isBackendResourceMutationBatchReceipt(result)) {
          return;
        }

        setBackendResourceMutationReceipts((current) =>
          [result, ...current.filter((receipt) => receipt.id !== result.id)].slice(0, 30),
        );
      })
      .catch((error: unknown) => {
        const auditEvent = createBackendResourceMutationFailureAuditEvent({
          actor: 'Cognitive OS Client',
          createdAt: new Date().toISOString(),
          error,
          operation: options.operation,
          resourceId: options.resourceId,
          resourceTable: options.resourceTable,
        });

        addAuditEvent(auditEvent, { openPanel: true });
        void cognitiveOsApi.appendAuditEvent(auditEvent).catch(() => undefined);
      });
  };

  const applyWorkflowEffects = (effects: WorkflowEffect[]) => {
    let focusIdeaId: string | undefined;

    effects.forEach((effect) => {
      if (effect.type === 'focus_idea') {
        focusIdeaId = effect.ideaId;
      }

      if (effect.type === 'open_view') {
        openWorkspaceView(effect.view, focusIdeaId ? { focusIdeaId } : undefined);
      }
    });

    if (focusIdeaId) {
      setSelectedIdeaId(focusIdeaId);
    }
  };

  const runBackendWorkflowCommand = (command: CognitiveOsBackendWorkflowCommand) => {
    if (!cognitiveOsCommandApi) {
      return false;
    }

    void cognitiveOsCommandApi
      .runCommand(command)
      .then((response) => {
        applySnapshotToState(response.snapshot);
        applyWorkflowEffects(response.effects);
        setIsAiEventPanelOpen(true);
        setIsAiEventPanelDismissed(false);
      })
      .catch(() => undefined);

    return true;
  };

  const enqueueOutboxItems = (items: WorkflowOutboxItem[]) => {
    if (items.length === 0) {
      return;
    }

    setWorkflowOutboxItems((current) => enqueueWorkflowOutboxItems(current, items));
  };

  const handleChannelMessageSend = (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => {
    const humanActor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');
    const aiActor = channelWorkspace.aiParticipants[0];
    const trimmedContent = content.trim();
    if (!trimmedContent || !humanActor) {
      return undefined;
    }
    const replyToMessage = replyToMessageId
      ? channelMessageRows.find(
          (message) => message.id === replyToMessageId && message.channelId === selectedChannel.id,
        )
      : undefined;

    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      const shouldTriggerAiIntervention = /@ai|@AI/.test(trimmedContent) && Boolean(aiActor && cognitiveOsCommandApi);

      void cognitiveOsResourceApi
        .createChannelMessage(selectedChannel.id, {
          actorId: humanActor.id,
          content: trimmedContent,
          replyToMessageId: replyToMessage?.id,
          sharedPost,
        })
        .then((response) => {
          setChannelMessageRows((current) =>
            current.some((message) => message.id === response.message.id)
              ? current
              : [...current, response.message],
          );
          addAuditEvent(response.auditEvent);

          if (shouldTriggerAiIntervention && aiActor && cognitiveOsCommandApi) {
            return cognitiveOsCommandApi
              .runAgentRuntimeTask({
                actor: aiActor.name,
                channelId: selectedChannel.id,
                kind: 'discussion_intervention',
              })
              .then((agentResponse) => {
                applySnapshotToState(agentResponse.snapshot);
                setIsAiEventPanelOpen(true);
                setIsAiEventPanelDismissed(false);
              });
          }

          return undefined;
        })
        .catch(() => undefined);

      return shouldTriggerAiIntervention ? 'summary' : undefined;
    }

    const now = new Date().toISOString();
    const result = composeChannelMessage({
      channel: selectedChannel,
      channelMembers: channelMemberRows,
      content: trimmedContent,
      currentMessageCount: channelMessageRows.filter((message) => message.channelId === selectedChannel.id).length,
      humanActor,
      aiActor,
      now,
      replyToMessage,
      sharedPost,
    });
    setChannelMessageRows((current) => [...current, ...result.messages]);
    if (replyToMessage) {
      const humanReplyCount = result.messages.filter(
        (message) => message.authorKind === 'human' && message.replyToMessageId === replyToMessage.id,
      ).length;
      if (humanReplyCount > 0) {
        setChannelThreads((current) =>
          current.map((thread) => {
            if (thread.rootMessageId !== replyToMessage.id) {
              return thread;
            }

            const unreadTargets = [...thread.followerIds, replyToMessage.authorId].filter(
              (memberId) => memberId !== humanActor.id,
            );

            return {
              ...thread,
              participantIds: Array.from(new Set([...thread.participantIds, humanActor.id])),
              followerIds: Array.from(new Set([...thread.followerIds, humanActor.id])),
              replyCount: thread.replyCount + humanReplyCount,
              unreadByUserIds: Array.from(new Set([...thread.unreadByUserIds, ...unreadTargets])),
              updatedAt: now,
            };
          }),
        );
      }
    }
    if (result.auditEvent) {
      addAuditEvent(result.auditEvent);
    }

    return result.openSmartLink;
  };

  const markChannelMessageAsSignal = (message: ChannelMessage, now = new Date().toISOString()) => {
    if (signalLinkedChannelMessageIds.has(message.id)) {
      return;
    }

    const actorName = channelWorkspace.admins[0]?.name ?? '频道管理员';
    const signal = createManualSignalFromChannelMessage({
      actor: actorName,
      channels: channelRows,
      message,
      now,
      topics: topicRows,
    });

    setSignalRows((current) =>
      current.some((item) => item.id === signal.id || (item.sourceRef.id === message.id && item.tags.includes('manual')))
        ? current
        : [signal, ...current],
    );
    addAuditEvent(
      {
        id: `audit-signal-manual-marked-${signal.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
        action: 'signal.manual_marked',
        actor: actorName,
        targetId: signal.id,
        targetType: 'Signal',
        summary: `${actorName} 将频道消息标记为机会信号：${signal.title}`,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  const handleMarkChannelMessageAsSignal = (message: ChannelMessage) => {
    markChannelMessageAsSignal(message);
  };

  const createLocalChannelCommandMessage = (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => {
    const humanActor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');
    const aiActor = channelWorkspace.aiParticipants[0];
    const trimmedContent = content.trim();
    if (!trimmedContent || !humanActor) {
      return undefined;
    }
    const replyToMessage = replyToMessageId
      ? channelMessageRows.find(
          (message) => message.id === replyToMessageId && message.channelId === selectedChannel.id,
        )
      : undefined;
    const now = new Date().toISOString();
    const result = composeChannelMessage({
      channel: selectedChannel,
      channelMembers: channelMemberRows,
      content: trimmedContent,
      currentMessageCount: channelMessageRows.filter((message) => message.channelId === selectedChannel.id).length,
      humanActor,
      aiActor,
      now,
      replyToMessage,
      sharedPost,
    });
    setChannelMessageRows((current) => [...current, ...result.messages]);
    if (result.auditEvent) {
      addAuditEvent(result.auditEvent);
    }

    return {
      humanMessage: result.messages.find((message) => message.authorKind === 'human') ?? result.messages[0],
      now,
      openSmartLink: result.openSmartLink,
    };
  };

  const handleExecuteChannelWorkflowCommand = (
    preview: ChannelWorkflowCommandPreview,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => {
    if (
      preview.commandId !== 'signal' &&
      preview.commandId !== 'idea' &&
      preview.commandId !== 'research' &&
      preview.commandId !== 'decision' &&
      preview.commandId !== 'experiment'
    ) {
      return handleChannelMessageSend(preview.payload, replyToMessageId, sharedPost);
    }

    const trimmedContent = preview.payload.trim();
    if (!trimmedContent) {
      return undefined;
    }

    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      const humanActor =
        channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');
      if (cognitiveOsCommandApi && humanActor) {
        void cognitiveOsCommandApi
          .executeChannelWorkflowCommand(selectedChannel.id, {
            actorId: humanActor.id,
            commandId: preview.commandId,
            ...(preview.commandId === 'research' ? { ideaId: activeWorkflowIdea.id } : {}),
            payload: trimmedContent,
            replyToMessageId,
            sharedPost,
          })
          .then((response) => {
            applySnapshotToState(response.snapshot);
            applyWorkflowEffects(response.effects);
            setIsAiEventPanelOpen(false);
            setIsAiEventPanelDismissed(true);
          })
          .catch(() => undefined);
        return undefined;
      }

      return handleChannelMessageSend(trimmedContent, replyToMessageId, sharedPost);
    }

    const commandMessage = createLocalChannelCommandMessage(trimmedContent, replyToMessageId, sharedPost);
    if (!commandMessage?.humanMessage) {
      return undefined;
    }

    if (preview.commandId === 'idea') {
      const actor = channelWorkspace.admins[0]?.name ?? '频道管理员';
      const candidate = buildChannelCommandIdeaCandidate({
        channel: selectedChannel,
        message: commandMessage.humanMessage,
        now: commandMessage.now,
      });
      const result = applyChannelIdeaCandidateReview({
        actor,
        candidate,
        channelIdeaCandidateStatuses,
        decision: 'accept',
        ideaRows,
        knowledgeCandidates,
      });

      setChannelIdeaCandidateStatuses(result.patch.channelIdeaCandidateStatuses);
      setIdeaRows(result.patch.ideaRows);
      setKnowledgeCandidates(result.patch.knowledgeCandidates);
      enqueueOutboxItems(result.outboxItems);
      openWorkspaceView('ideas', {
        focusIdeaId: candidate.idea.id,
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
      });
      setSelectedIdeaId(candidate.idea.id);
      addAuditEvent(result.auditEvent, { openPanel: false });

      return commandMessage.openSmartLink;
    }

    if (preview.commandId === 'research') {
      const task = buildChannelCommandResearchTask({
        dossier: ideaResearchDossier,
        idea: activeWorkflowIdea,
        message: commandMessage.humanMessage,
        now: commandMessage.now,
      });
      const result = applyResearchPlaybookTaskActionQueue({
        actions,
        actor: task.ownerRole,
        idea: activeWorkflowIdea,
        now: commandMessage.now,
        task,
      });
      const action = result.patch.actions.find((item) => item.id === `action-${task.id}`);

      if (action && !result.idempotentReplay) {
        setActions(result.patch.actions);
        enqueueOutboxItems(result.outboxItems);
        addAuditEvent(result.auditEvent, { openPanel: false });
        persistBackendResourceMutation(
          (api) =>
            persistActionPromotionResources(api, {
              action,
              auditEvent: result.auditEvent,
              outboxItems: result.outboxItems,
            }),
          {
            operation: '频道命令发起 Playbook 调研',
            resourceId: action.id,
            resourceTable: 'actions/audit_events',
          },
        );
      }

      openWorkspaceView('ideas', {
        focusIdeaId: activeWorkflowIdea.id,
        organizationScope: createSourceChannelOrganizationScope(activeWorkflowIdea.sourceChannelId),
      });
      setSelectedIdeaId(activeWorkflowIdea.id);

      return commandMessage.openSmartLink;
    }

    if (preview.commandId === 'signal') {
      markChannelMessageAsSignal(commandMessage.humanMessage, commandMessage.now);
      return commandMessage.openSmartLink;
    }

    if (preview.commandId === 'experiment') {
      handleCreateExperimentListItemFromMessage(commandMessage.humanMessage);
      return commandMessage.openSmartLink;
    }

    if (!channelActor) {
      return commandMessage.openSmartLink;
    }

    const sourceRefs = [`message:${commandMessage.humanMessage.id}`];
    const title = commandMessage.humanMessage.content.slice(0, 48);
    const discussion: ChannelDiscussion = {
      ...buildChannelDiscussion({
        actorId: channelActor.id,
        channelId: commandMessage.humanMessage.channelId,
        now: commandMessage.now,
        participantIds: [commandMessage.humanMessage.authorId],
        sourceRefs,
        title,
        topic: title,
      }),
      outcome: 'decision_record',
      status: 'decision_pending',
    };
    setChannelDiscussions((current) =>
      current.some((item) => item.id === discussion.id) ? current : [...current, discussion],
    );

    const canvas =
      channelWorkspace.canvases.find((candidate) => candidate.purpose === 'idea_validation' && candidate.status === 'active') ??
      channelWorkspace.canvases.find((candidate) => candidate.status === 'active') ??
      channelWorkspace.canvases[0];
    if (!canvas) {
      setActiveChannelTab('discussion');
      return commandMessage.openSmartLink;
    }

    const blockResult = createChannelCanvasBlockFromDiscussion({
      actorId: channelActor.id,
      actorName: channelActor.name,
      canvas,
      discussion,
      existingBlocks: channelCanvasBlocks,
      now: commandMessage.now,
    });
    if (blockResult.created) {
      setChannelCanvasBlocks((current) =>
        current.some((block) => block.id === blockResult.block.id) ? current : [...current, blockResult.block],
      );
      if (blockResult.auditEvent) {
        addAuditEvent(blockResult.auditEvent, { openPanel: false });
      }
    }
    setActiveChannelTab('canvas');

    return commandMessage.openSmartLink;
  };

  const handleCreateChannelThread = (message: ChannelMessage) => {
    if (!channelActor) {
      return;
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsCommandApi
        .createChannelThread(selectedChannel.id, {
          actorId: channelActor.id,
          rootMessageId: message.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
      return;
    }

    const thread = buildChannelThread({
      actorId: channelActor.id,
      now: new Date().toISOString(),
      rootMessage: message,
    });
    setChannelThreads((current) =>
      current.some((item) => item.id === thread.id) ? current : [...current, thread],
    );
  };

  const handleMarkChannelThreadRead = (threadId: string) => {
    if (!channelActor) {
      return;
    }

    setChannelThreads((current) => {
      let didChange = false;
      const nextThreads = current.map((thread) => {
        if (thread.id !== threadId || !thread.unreadByUserIds.includes(channelActor.id)) {
          return thread;
        }

        didChange = true;

        return {
          ...thread,
          unreadByUserIds: thread.unreadByUserIds.filter((userId) => userId !== channelActor.id),
        };
      });

      return didChange ? nextThreads : current;
    });
  };

  const handleCreateChannelDiscussion = (message: ChannelMessage) => {
    if (!channelActor) {
      return;
    }

    const title = message.content.slice(0, 48);
    const sourceRefs = [`message:${message.id}`];

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsCommandApi
        .createChannelDiscussion(selectedChannel.id, {
          actorId: channelActor.id,
          participantIds: [message.authorId],
          sourceRefs,
          title,
          topic: title,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
      return;
    }

    const discussion = buildChannelDiscussion({
      actorId: channelActor.id,
      channelId: message.channelId,
      now: new Date().toISOString(),
      participantIds: [message.authorId],
      sourceRefs,
      title,
      topic: title,
    });
    setChannelDiscussions((current) =>
      current.some((item) => item.id === discussion.id) ? current : [...current, discussion],
    );
  };

  const handleCreateExperimentListItemFromMessage = (message: ChannelMessage, listId?: string) => {
    if (!channelActor) {
      return;
    }

    const targetList =
      channelWorkspace.lists.find((list) => list.id === listId && list.status === 'active') ??
      channelWorkspace.lists.find((list) => list.kind === 'experiment_tracker' && list.status === 'active') ??
      channelWorkspace.lists.find((list) => list.status === 'active');
    if (!targetList) {
      setActiveChannelTab('lists');
      return;
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      setActiveChannelTab('lists');
      void cognitiveOsCommandApi
        .createChannelListItemFromMessage(selectedChannel.id, targetList.id, {
          actorId: channelActor.id,
          messageId: message.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setActiveChannelTab('lists');
          setPendingChannelListFocusItemId(response.item.id);
        })
        .catch(() => undefined);
      return;
    }

    const linkedSignalIds = signalRows
      .filter((signal) => signal.sourceRef.type === 'channel_message' && signal.sourceRef.id === message.id)
      .map((signal) => signal.id);
    const linkedIdeaIds = Array.from(
      new Set(targetList.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
    );
    const result = createChannelListItemFromMessage({
      actorId: channelActor.id,
      actorName: channelActor.name,
      existingItems: channelListItems,
      linkedIdeaIds,
      linkedSignalIds,
      list: targetList,
      message,
      now: new Date().toISOString(),
    });

    if (result.created) {
      setChannelListItems((current) =>
        current.some((item) => item.id === result.item.id) ? current : [...current, result.item],
      );
      if (result.auditEvent) {
        addAuditEvent(result.auditEvent, { openPanel: false });
      }
    }

    setPendingChannelListFocusItemId(result.item.id);
    setActiveChannelTab('lists');
  };

  const handleCreateChannelList = (options?: ChannelListCreateOptions) => {
    const actor = channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');
    if (!actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const listId = `list-${selectedChannel.id}-custom-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
    const list: ChannelList = {
      id: listId,
      channelId: selectedChannel.id,
      createdAt: now,
      createdBy: actor.id,
      fields: [
        { id: 'name', label: '名称', type: 'text', required: true },
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'status', label: '状态', type: 'status', options: ['todo', 'doing', 'done', 'blocked'] },
      ],
      kind: 'custom',
      sourceRefs: [`channel:${selectedChannel.id}`, 'manual:list-created'],
      status: 'active',
      title: '未命名表格',
      updatedAt: now,
    };

    setChannelLists((current) => [...current, list]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelList>('channel_lists', list, list.id),
      {
        operation: 'channel_list.create',
        resourceId: list.id,
        resourceTable: 'channel_lists',
      },
    );
    if (!options?.preserveActiveTab) {
      setActiveChannelTab('lists');
    }

    return list.id;
  };

  const handleCreateCanvasBlockFromDiscussion = (discussion: ChannelDiscussion) => {
    if (!channelActor) {
      return;
    }

    const canvas =
      channelWorkspace.canvases.find((candidate) => candidate.purpose === 'idea_validation' && candidate.status === 'active') ??
      channelWorkspace.canvases.find((candidate) => candidate.status === 'active') ??
      channelWorkspace.canvases[0];
    if (!canvas) {
      setActiveChannelTab('canvas');
      return;
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      setActiveChannelTab('canvas');
      void cognitiveOsCommandApi
        .createChannelCanvasBlockFromDiscussion(selectedChannel.id, canvas.id, {
          actorId: channelActor.id,
          discussionId: discussion.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setActiveChannelTab('canvas');
        })
        .catch(() => undefined);
      return;
    }

    const result = createChannelCanvasBlockFromDiscussion({
      actorId: channelActor.id,
      actorName: channelActor.name,
      canvas,
      discussion,
      existingBlocks: channelCanvasBlocks,
      now: new Date().toISOString(),
    });

    if (result.created) {
      setChannelCanvasBlocks((current) =>
        current.some((block) => block.id === result.block.id) ? current : [...current, result.block],
      );
      if (result.auditEvent) {
        addAuditEvent(result.auditEvent, { openPanel: false });
      }
    }

    setActiveChannelTab('canvas');
  };

  const handleCreateCanvasBlockFromMessage = (message: ChannelMessage, canvasId?: string) => {
    if (!channelActor) {
      return;
    }

    const canvas =
      channelWorkspace.canvases.find((candidate) => candidate.id === canvasId && candidate.status === 'active') ??
      channelWorkspace.canvases.find((candidate) => candidate.purpose === 'idea_validation' && candidate.status === 'active') ??
      channelWorkspace.canvases.find((candidate) => candidate.status === 'active') ??
      channelWorkspace.canvases[0];
    if (!canvas) {
      setActiveChannelTab('canvas');
      return;
    }

    const linkedSignalIds = signalRows
      .filter((signal) => signal.sourceRef.type === 'channel_message' && signal.sourceRef.id === message.id)
      .map((signal) => signal.id);
    const linkedIdeaIds = Array.from(
      new Set(canvas.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
    );
    const now = new Date().toISOString();
    const result = createChannelCanvasBlockFromMessage({
      actorId: channelActor.id,
      actorName: channelActor.name,
      canvas,
      existingBlocks: channelCanvasBlocks,
      linkedIdeaIds,
      linkedSignalIds,
      message,
      now,
    });
    const nextCanvasSourceRefs = Array.from(new Set([...canvas.sourceRefs, `message:${message.id}`]));

    if (result.created) {
      setChannelCanvasBlocks((current) =>
        current.some((block) => block.id === result.block.id) ? current : [...current, result.block],
      );
      persistBackendResourceMutation(
        (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', result.block, result.block.id),
        {
          operation: 'channel_canvas_block.create_from_message',
          resourceId: result.block.id,
          resourceTable: 'channel_canvas_blocks',
        },
      );
      if (result.auditEvent) {
        addAuditEvent(result.auditEvent, { openPanel: false });
      }
    }

    setChannelCanvases((current) =>
      current.map((item) =>
        item.id === canvas.id
          ? {
              ...item,
              sourceRefs: nextCanvasSourceRefs,
              updatedAt: now,
            }
          : item,
      ),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvas>('channel_canvases', canvas.id, {
        sourceRefs: nextCanvasSourceRefs,
        updatedAt: now,
      }),
      {
        operation: 'channel_canvas.source_refs.add_message',
        resourceId: canvas.id,
        resourceTable: 'channel_canvases',
      },
    );

    setPendingChannelCanvasFocusCanvasId(canvas.id);
    setActiveChannelTab('canvas');
  };

  const handleCreateChannelListItem = (listId: string, options?: { preserveActiveTab?: boolean }) => {
    const list = channelWorkspace.lists.find((candidate) => candidate.id === listId);
    const actor = channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');
    if (!list || !actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const itemId = `list-item-${list.id}-manual-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`;
    const fieldValues = Object.fromEntries(
      list.fields.map((field) => {
        if (field.id === 'owner') {
          return [field.id, actor.id];
        }
        if (field.id === 'status') {
          return [field.id, field.options?.[0] ?? 'planned'];
        }
        return [field.id, field.required ? '无标题项目' : null];
      }),
    ) as ChannelListItem['fieldValues'];
    const item: ChannelListItem = {
      id: itemId,
      channelId: list.channelId,
      createdAt: now,
      createdBy: actor.id,
      fieldValues,
      linkedIdeaIds: [],
      linkedSignalIds: [],
      listId: list.id,
      order: Math.max(0, ...channelListItems.filter((candidate) => candidate.listId === list.id).map((candidate) => candidate.order)) + 1,
      sourceRefs: [`channel:${list.channelId}`, `list:${list.id}`, 'manual:list-inline-add'],
      status: 'open',
      title: '无标题项目',
      updatedAt: now,
    };

    setChannelListItems((current) => [...current, item]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelListItem>('channel_list_items', item, item.id),
      {
        operation: 'channel_list_item.create',
        resourceId: item.id,
        resourceTable: 'channel_list_items',
      },
    );
    if (!options?.preserveActiveTab) {
      setActiveChannelTab('lists');
    }

    return item.id;
  };

  const handleUpdateChannelListItem = (itemId: string, patch: ChannelListItemPatch) => {
    const now = new Date().toISOString();
    const currentItem = channelListItems.find((item) => item.id === itemId);
    const persistedPatch: Partial<ChannelListItem> = {
      ...('status' in patch && patch.status ? { status: patch.status } : {}),
      ...('title' in patch ? { title: patch.title ?? '' } : {}),
      ...(patch.fieldValues ? { fieldValues: { ...(currentItem?.fieldValues ?? {}), ...patch.fieldValues } } : {}),
      updatedAt: now,
    };

    setChannelListItems((current) =>
      current.map((item) => {
        if (item.id !== itemId) {
          return item;
        }

        return {
          ...item,
          ...('status' in patch && patch.status ? { status: patch.status } : {}),
          ...('title' in patch ? { title: patch.title ?? '' } : {}),
          fieldValues: patch.fieldValues ? { ...item.fieldValues, ...patch.fieldValues } : item.fieldValues,
          updatedAt: now,
        };
      }),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelListItem>('channel_list_items', itemId, persistedPatch),
      {
        operation: 'channel_list_item.update',
        resourceId: itemId,
        resourceTable: 'channel_list_items',
      },
    );
  };

  const handleCreateHuddleNote = () => {
    const actor = channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const noteId = `huddle-note-${selectedChannel.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}-${createUiTemporalIdPart()}`;
    const note: ChannelHuddleNote = {
      id: noteId,
      agenda: ['明确 ROI 材料的目标听众和审批阻塞点。'],
      attendeeNames: [actor.name, '客户成功', '通用 AI'],
      channelId: selectedChannel.id,
      createdAt: now,
      createdBy: actor.id,
      decisions: ['围绕预算委员会准备一页可转述 ROI 材料。'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      opportunityLeads: ['预算委员会行业案例机会'],
      risks: ['预算委员会可能需要行业同类案例。'],
      sourceRefs: [
        `channel:${selectedChannel.id}`,
        ...channelWorkspace.messages.slice(-3).map((message) => `message:${message.id}`),
      ],
      status: 'ready',
      title: '客户 ROI 对齐会',
      todos: ['补充 ROI 决策人反对证据'],
      updatedAt: now,
    };

    setChannelHuddleNotes((current) => [note, ...current]);
    addAuditEvent(
      {
        id: `audit-huddle-notes-created-${note.id}`,
        action: 'huddle.notes_created',
        actor: actor.name,
        createdAt: now,
        metadata: {
          sourceRefs: note.sourceRefs,
        },
        summary: `${actor.name}生成 Huddle 会议记录：${note.title}`,
        targetId: note.id,
        targetType: 'ChannelHuddleNote',
      },
      { openPanel: false },
    );

    return note.id;
  };

  const handleGenerateHuddleListItems = (noteId: string) => {
    const note = channelHuddleNotes.find((item) => item.id === noteId);
    const list = channelWorkspace.lists.find((candidate) => candidate.status === 'active');
    const actor = channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!note || !list || !actor) {
      return;
    }

    const now = new Date().toISOString();
    const existingSourceRef = `huddle-note:${note.id}`;
    const nextItems = note.todos
      .filter(
        (todo) =>
          !channelListItems.some(
            (item) => item.title === todo && item.sourceRefs.includes(existingSourceRef),
          ),
      )
      .map((todo, index) => {
        const fieldValues = Object.fromEntries(
          list.fields.map((field) => {
            if (field.id === 'owner') {
              return [field.id, actor.id];
            }
            if (field.id === 'status') {
              return [field.id, field.options?.[0] ?? 'planned'];
            }
            return [field.id, field.required ? todo : null];
          }),
        ) as ChannelListItem['fieldValues'];

        return {
          id: `list-item-${list.id}-${note.id}-${index + 1}`,
          channelId: list.channelId,
          createdAt: now,
          createdBy: actor.id,
          fieldValues,
          linkedIdeaIds: [],
          linkedSignalIds: [],
          listId: list.id,
          order:
            Math.max(
              0,
              ...channelListItems
                .filter((candidate) => candidate.listId === list.id)
                .map((candidate) => candidate.order),
            ) +
            index +
            1,
          sourceRefs: [`channel:${list.channelId}`, `list:${list.id}`, existingSourceRef],
          status: 'open',
          title: todo,
          updatedAt: now,
        } satisfies ChannelListItem;
      });

    if (nextItems.length === 0) {
      return;
    }

    setChannelListItems((current) => [...current, ...nextItems]);
    setChannelHuddleNotes((current) =>
      current.map((item) =>
        item.id === note.id
          ? {
              ...item,
              generatedListItemIds: Array.from(new Set([...item.generatedListItemIds, ...nextItems.map((next) => next.id)])),
              updatedAt: now,
            }
          : item,
      ),
    );
    addAuditEvent(
      {
        id: `audit-huddle-list-items-generated-${note.id}`,
        action: 'huddle.list_item_generated',
        actor: actor.name,
        createdAt: now,
        metadata: {
          generatedListItemIds: nextItems.map((item) => item.id),
        },
        summary: `Huddle 会议记录已生成 ${nextItems.length} 个 List 项：${note.title}`,
        targetId: note.id,
        targetType: 'ChannelHuddleNote',
      },
      { openPanel: false },
    );
  };

  const handleGenerateHuddleOpportunityDraft = (noteId: string) => {
    const note = channelHuddleNotes.find((item) => item.id === noteId);
    const actor = channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!note || !actor) {
      return;
    }

    const now = new Date().toISOString();
    const nextOpportunities = note.opportunityLeads
      .filter(
        (lead) =>
          !opportunityRows.some(
            (opportunity) =>
              opportunity.title === lead && opportunity.evidenceRefs.includes(`huddle-note:${note.id}`),
          ),
      )
      .map((lead, index) => ({
        id: `opp-${note.id}-${index + 1}`,
        businessImpact: 68,
        channelIds: [note.channelId],
        createdAt: now,
        evidenceRefs: [`huddle-note:${note.id}`],
        evidenceStrength: 0.62,
        heatScore: 64,
        hypothesisIds: [],
        knowledgeInteractionIds: [],
        knowledgeSupport: 0.4,
        ontologyRefs: [],
        relatedIdeaIds: [],
        riskLevel: 'L1' as const,
        signalIds: [],
        sourceRefs: [
          {
            id: note.id,
            label: note.title,
            occurredAt: note.createdAt,
            parentId: note.channelId,
            type: 'manual' as const,
          },
        ],
        status: 'emerging' as const,
        summary: `来自 Huddle 会议记录《${note.title}》的机会线索，需要补充客户样本、ROI 证据和可验证假设。`,
        title: lead,
        updatedAt: now,
      }));

    if (nextOpportunities.length === 0) {
      return;
    }

    setOpportunityRows((current) => [...nextOpportunities, ...current]);
    setChannelHuddleNotes((current) =>
      current.map((item) =>
        item.id === note.id
          ? {
              ...item,
              generatedOpportunityIds: Array.from(
                new Set([...item.generatedOpportunityIds, ...nextOpportunities.map((opportunity) => opportunity.id)]),
              ),
              updatedAt: now,
            }
          : item,
      ),
    );
    addAuditEvent(
      {
        id: `audit-huddle-opportunity-drafts-generated-${note.id}`,
        action: 'huddle.opportunity_draft_created',
        actor: actor.name,
        createdAt: now,
        metadata: {
          generatedOpportunityIds: nextOpportunities.map((opportunity) => opportunity.id),
        },
        summary: `Huddle 会议记录已生成 ${nextOpportunities.length} 个机会草稿：${note.title}`,
        targetId: note.id,
        targetType: 'ChannelHuddleNote',
      },
      { openPanel: false },
    );
  };

  const handleDeleteChannelListItem = (itemId: string) => {
    setChannelListItems((current) => current.filter((item) => item.id !== itemId));
    persistBackendResourceMutation(
      (api) => api.deleteResource<ChannelListItem>('channel_list_items', itemId),
      {
        operation: 'channel_list_item.delete',
        resourceId: itemId,
        resourceTable: 'channel_list_items',
      },
    );
  };

  const handleUpdateChannelList = (listId: string, patch: ChannelListPatch) => {
    const now = new Date().toISOString();
    const currentList = channelLists.find((list) => list.id === listId);
    const nextFields = patch.fields ?? currentList?.fields ?? [];
    const persistedPatch: Partial<ChannelList> = {
      ...patch,
      fields: nextFields,
      updatedAt: now,
    };
    const previousFieldIds = new Set(currentList?.fields.map((field) => field.id) ?? []);
    const nextFieldIds = new Set(nextFields.map((field) => field.id));
    const addedFieldIds = patch.fields
      ? nextFields.filter((field) => !previousFieldIds.has(field.id)).map((field) => field.id)
      : [];
    const removedFieldIds = patch.fields
      ? (currentList?.fields ?? []).filter((field) => !nextFieldIds.has(field.id)).map((field) => field.id)
      : [];

    setChannelLists((current) =>
      current.map((list) => {
        if (list.id !== listId) {
          return list;
        }

        return {
          ...list,
          ...patch,
          fields: nextFields,
          updatedAt: now,
        };
      }),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelList>('channel_lists', listId, persistedPatch),
      {
        operation: 'channel_list.update',
        resourceId: listId,
        resourceTable: 'channel_lists',
      },
    );

    if (addedFieldIds.length > 0 || removedFieldIds.length > 0) {
      const affectedItems = channelListItems.filter((item) => item.listId === listId);
      setChannelListItems((current) =>
        current.map((item) => {
          if (item.listId !== listId) {
            return item;
          }

          const fieldValues = { ...item.fieldValues };
          for (const fieldId of addedFieldIds) {
            fieldValues[fieldId] ??= null;
          }
          for (const fieldId of removedFieldIds) {
            delete fieldValues[fieldId];
          }

          return {
            ...item,
            fieldValues,
            updatedAt: now,
          };
        }),
      );
      for (const item of affectedItems) {
        const fieldValues = { ...item.fieldValues };
        for (const fieldId of addedFieldIds) {
          fieldValues[fieldId] ??= null;
        }
        for (const fieldId of removedFieldIds) {
          delete fieldValues[fieldId];
        }

        persistBackendResourceMutation(
          (api) => api.patchResource<ChannelListItem>('channel_list_items', item.id, { fieldValues, updatedAt: now }),
          {
            operation: 'channel_list_item.update_fields',
            resourceId: item.id,
            resourceTable: 'channel_list_items',
          },
        );
      }
    }
  };

  const handleCreateChannelCanvas = () => {
    const actor = channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');
    if (!actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const safeNow = now.replace(/[^a-zA-Z0-9_-]/g, '-');
    const canvasId = `canvas-${selectedChannel.id}-custom-${safeNow}`;
    const sourceRefs = [`channel:${selectedChannel.id}`, 'manual:document-created'];
    const canvas: ChannelCanvas = {
      id: canvasId,
      channelId: selectedChannel.id,
      createdAt: now,
      createdBy: actor.id,
      purpose: 'custom',
      sourceRefs,
      status: 'active',
      title: '未命名文档',
      updatedAt: now,
    };
    const firstBlock: ChannelCanvasBlock = {
      id: `canvas-block-${canvasId}-manual-1`,
      body: '',
      canvasId,
      channelId: selectedChannel.id,
      createdAt: now,
      createdBy: actor.id,
      kind: 'note',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      order: 1,
      sourceRefs: [...sourceRefs, `canvas:${canvasId}`, 'manual:document-first-block'],
      title: '',
      updatedAt: now,
    };

    setChannelCanvases((current) => [...current, canvas]);
    setChannelCanvasBlocks((current) => [...current, firstBlock]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvas>('channel_canvases', canvas, canvas.id),
      {
        operation: 'channel_canvas.create',
        resourceId: canvas.id,
        resourceTable: 'channel_canvases',
      },
    );
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', firstBlock, firstBlock.id),
      {
        operation: 'channel_canvas_block.create',
        resourceId: firstBlock.id,
        resourceTable: 'channel_canvas_blocks',
      },
    );
    setActiveChannelTab('canvas');

    return canvas.id;
  };

  const handleCopyChannelCanvas = (canvasId: string) => {
    const sourceCanvas = channelWorkspace.canvases.find((candidate) => candidate.id === canvasId);
    const actor = channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');
    if (!sourceCanvas || !actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const safeNow = now.replace(/[^a-zA-Z0-9_-]/g, '-');
    const nextCanvasId = `canvas-${selectedChannel.id}-copy-${safeNow}`;
    const sourceRefs = Array.from(
      new Set([...sourceCanvas.sourceRefs, `channel:${selectedChannel.id}`, `canvas:${sourceCanvas.id}`, 'manual:document-copy']),
    );
    const copiedCanvas: ChannelCanvas = {
      ...sourceCanvas,
      id: nextCanvasId,
      createdAt: now,
      createdBy: actor.id,
      sourceRefs,
      status: 'active',
      title: `${formatChannelDocumentTitle(sourceCanvas.title)} 副本`,
      updatedAt: now,
    };
    const copiedBlocks = channelCanvasBlocks
      .filter((block) => block.canvasId === sourceCanvas.id)
      .sort((first, second) => first.order - second.order)
      .map((block, index): ChannelCanvasBlock => ({
        ...block,
        id: `canvas-block-${nextCanvasId}-copy-${index + 1}`,
        canvasId: nextCanvasId,
        createdAt: now,
        createdBy: actor.id,
        sourceRefs: Array.from(new Set([...block.sourceRefs, `canvas:${nextCanvasId}`, 'manual:document-copy'])),
        updatedAt: now,
      }));

    setChannelCanvases((current) => [...current, copiedCanvas]);
    setChannelCanvasBlocks((current) => [...current, ...copiedBlocks]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvas>('channel_canvases', copiedCanvas, copiedCanvas.id),
      {
        operation: 'channel_canvas.copy',
        resourceId: copiedCanvas.id,
        resourceTable: 'channel_canvases',
      },
    );
    for (const block of copiedBlocks) {
      persistBackendResourceMutation(
        (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', block, block.id),
        {
          operation: 'channel_canvas_block.copy',
          resourceId: block.id,
          resourceTable: 'channel_canvas_blocks',
        },
      );
    }
    setActiveChannelTab('canvas');

    return copiedCanvas.id;
  };

  const handleDeleteChannelCanvas = (canvasId: string) => {
    const deletedBlockIds = channelCanvasBlocks.filter((block) => block.canvasId === canvasId).map((block) => block.id);
    setChannelCanvases((current) => current.filter((canvas) => canvas.id !== canvasId));
    setChannelCanvasBlocks((current) => current.filter((block) => block.canvasId !== canvasId));
    for (const blockId of deletedBlockIds) {
      persistBackendResourceMutation(
        (api) => api.deleteResource<ChannelCanvasBlock>('channel_canvas_blocks', blockId),
        {
          operation: 'channel_canvas_block.delete',
          resourceId: blockId,
          resourceTable: 'channel_canvas_blocks',
        },
      );
    }
    persistBackendResourceMutation(
      (api) => api.deleteResource<ChannelCanvas>('channel_canvases', canvasId),
      {
        operation: 'channel_canvas.delete',
        resourceId: canvasId,
        resourceTable: 'channel_canvases',
      },
    );
  };

  const handleCreateChannelCanvasBlock = (canvasId: string, kind: ChannelCanvasBlock['kind'] = 'note') => {
    const canvas = channelWorkspace.canvases.find((candidate) => candidate.id === canvasId);
    const actor = channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');
    if (!canvas || !actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const blockId = `canvas-block-${canvas.id}-manual-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}-${createUiTemporalIdPart()}-${Math.random().toString(36).slice(2, 8)}`;
    const block: ChannelCanvasBlock = {
      id: blockId,
      body: '',
      canvasId: canvas.id,
      channelId: canvas.channelId,
      createdAt: now,
      createdBy: actor.id,
      kind,
      linkedIdeaIds: [],
      linkedSignalIds: [],
      order:
        Math.max(
          0,
          ...channelCanvasBlocks
            .filter((candidate) => candidate.canvasId === canvas.id)
            .map((candidate) => candidate.order),
        ) + 1,
      sourceRefs: Array.from(new Set([...canvas.sourceRefs, `canvas:${canvas.id}`, 'manual:canvas-inline-add'])),
      title: channelCanvasDefaultBlockTitleByKind[kind],
      updatedAt: now,
    };

    setChannelCanvasBlocks((current) => [...current, block]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', block, block.id),
      {
        operation: 'channel_canvas_block.create',
        resourceId: block.id,
        resourceTable: 'channel_canvas_blocks',
      },
    );
    setActiveChannelTab('canvas');

    return block.id;
  };

  const handleUpdateChannelCanvas = (canvasId: string, patch: ChannelCanvasPatch) => {
    const now = new Date().toISOString();
    const persistedPatch: Partial<ChannelCanvas> = {
      ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
      ...('title' in patch ? { title: patch.title ?? '' } : {}),
      updatedAt: now,
    };

    setChannelCanvases((current) =>
      current.map((canvas) => {
        if (canvas.id !== canvasId) {
          return canvas;
        }

        return {
          ...canvas,
          ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
          ...('title' in patch ? { title: patch.title ?? '' } : {}),
          updatedAt: now,
        };
      }),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvas>('channel_canvases', canvasId, persistedPatch),
      {
        operation: 'channel_canvas.update',
        resourceId: canvasId,
        resourceTable: 'channel_canvases',
      },
    );
  };

  const handleUpdateChannelCanvasBlock = (blockId: string, patch: ChannelCanvasBlockPatch) => {
    const now = new Date().toISOString();
    const persistedPatch: Partial<ChannelCanvasBlock> = {
      ...('body' in patch ? { body: patch.body ?? '' } : {}),
      ...('kind' in patch && patch.kind ? { kind: patch.kind } : {}),
      ...('order' in patch && typeof patch.order === 'number' ? { order: patch.order } : {}),
      ...('title' in patch ? { title: patch.title ?? '' } : {}),
      updatedAt: now,
    };

    setChannelCanvasBlocks((current) =>
      current.map((block) => {
        if (block.id !== blockId) {
          return block;
        }

        return {
          ...block,
          ...('body' in patch ? { body: patch.body ?? '' } : {}),
          ...('kind' in patch && patch.kind ? { kind: patch.kind } : {}),
          ...('order' in patch && typeof patch.order === 'number' ? { order: patch.order } : {}),
          ...('title' in patch ? { title: patch.title ?? '' } : {}),
          updatedAt: now,
        };
      }),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvasBlock>('channel_canvas_blocks', blockId, persistedPatch),
      {
        operation: 'channel_canvas_block.update',
        resourceId: blockId,
        resourceTable: 'channel_canvas_blocks',
      },
    );
  };

  const handleDeleteChannelCanvasBlock = (blockId: string) => {
    setChannelCanvasBlocks((current) => current.filter((block) => block.id !== blockId));
    persistBackendResourceMutation(
      (api) => api.deleteResource<ChannelCanvasBlock>('channel_canvas_blocks', blockId),
      {
        operation: 'channel_canvas_block.delete',
        resourceId: blockId,
        resourceTable: 'channel_canvas_blocks',
      },
    );
  };

  const resolveSearchResultTargetChannelId = (result: SignalHubSearchRecord) =>
    result.channelId && channelRows.some((channel) => channel.id === result.channelId)
      ? result.channelId
      : selectedChannel.id;

  const resolveSearchResultActor = (channelId: string) =>
    channelMemberRows.find((member) => member.channelId === channelId && member.isAdmin) ??
    channelMemberRows.find((member) => member.channelId === channelId && member.kind === 'human') ??
    channelActor;

  const handleInsertSearchResultToDocument = (result: SignalHubSearchRecord) => {
    const targetChannelId = resolveSearchResultTargetChannelId(result);
    const canvas =
      channelCanvases.find((candidate) => candidate.channelId === targetChannelId && candidate.status === 'active') ??
      channelCanvases.find((candidate) => candidate.channelId === selectedChannel.id && candidate.status === 'active');
    const actor = resolveSearchResultActor(targetChannelId);

    if (!canvas || !actor || !targetChannelId) {
      return false;
    }

    const now = new Date().toISOString();
    const compactNow = normalizeSignalSourceId(now);
    const sourceRefs = Array.from(
      new Set([...canvas.sourceRefs, `channel:${canvas.channelId}`, result.sourceRef, 'search:result-action']),
    );
    const block: ChannelCanvasBlock = {
      id: `canvas-block-${canvas.id}-search-${compactNow}-${normalizeSignalSourceId(result.sourceRef)}`,
      body: result.summary,
      canvasId: canvas.id,
      channelId: canvas.channelId,
      createdAt: now,
      createdBy: actor.id,
      kind: result.kind === 'file' ? 'attachment' : 'note',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      order:
        Math.max(
          0,
          ...channelCanvasBlocks
            .filter((candidate) => candidate.canvasId === canvas.id)
            .map((candidate) => candidate.order),
        ) + 1,
      sourceRefs,
      title: `搜索引用：${result.title}`,
      updatedAt: now,
    };

    setChannelCanvasBlocks((current) => [...current, block]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', block, block.id),
      {
        operation: 'channel_canvas_block.create_from_search_result',
        resourceId: block.id,
        resourceTable: 'channel_canvas_blocks',
      },
    );
    addAuditEvent(
      {
        id: `audit-search-document-insert-${block.id}`,
        action: 'search.result_inserted_to_document',
        actor: actor.name,
        createdAt: now,
        metadata: {
          sourceRef: result.sourceRef,
        },
        summary: `${actor.name}将搜索结果插入文档：${result.title}`,
        targetId: block.id,
        targetType: 'ChannelCanvasBlock',
      },
      { openPanel: false },
    );

    return true;
  };

  const handleCreateListItemFromSearchResult = (result: SignalHubSearchRecord) => {
    const targetChannelId = resolveSearchResultTargetChannelId(result);
    const list =
      channelLists.find((candidate) => candidate.channelId === targetChannelId && candidate.status === 'active') ??
      channelLists.find((candidate) => candidate.channelId === selectedChannel.id && candidate.status === 'active');
    const actor = resolveSearchResultActor(targetChannelId);

    if (!list || !actor || !targetChannelId) {
      return false;
    }

    const now = new Date().toISOString();
    const primaryField = list.fields.find((field) => field.required) ?? list.fields[0];
    const sourceRefs = Array.from(
      new Set([...list.sourceRefs, `channel:${list.channelId}`, `list:${list.id}`, result.sourceRef, 'search:result-action']),
    );
    const fieldValues = Object.fromEntries(
      list.fields.map((field) => {
        if (field.id === primaryField?.id) {
          return [field.id, result.title];
        }
        if (field.id === 'owner' || field.type === 'user') {
          return [field.id, actor.id];
        }
        if (field.type === 'status' || field.type === 'select') {
          return [field.id, field.options?.[0] ?? null];
        }
        if (field.id === 'metric') {
          return [field.id, result.summary];
        }

        return [field.id, null];
      }),
    ) as ChannelListItem['fieldValues'];
    const item: ChannelListItem = {
      id: `list-item-${list.id}-search-${normalizeSignalSourceId(result.sourceRef)}-${normalizeSignalSourceId(now)}`,
      channelId: list.channelId,
      createdAt: now,
      createdBy: actor.id,
      fieldValues,
      linkedIdeaIds: [],
      linkedSignalIds: [],
      listId: list.id,
      order: Math.max(0, ...channelListItems.filter((candidate) => candidate.listId === list.id).map((candidate) => candidate.order)) + 1,
      sourceRefs,
      status: 'open',
      title: result.title,
      updatedAt: now,
    };

    setChannelListItems((current) => [...current, item]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelListItem>('channel_list_items', item, item.id),
      {
        operation: 'channel_list_item.create_from_search_result',
        resourceId: item.id,
        resourceTable: 'channel_list_items',
      },
    );
    addAuditEvent(
      {
        id: `audit-search-list-item-created-${item.id}`,
        action: 'search.result_list_item_created',
        actor: actor.name,
        createdAt: now,
        metadata: {
          sourceRef: result.sourceRef,
        },
        summary: `${actor.name}将搜索结果创建为 List item：${result.title}`,
        targetId: item.id,
        targetType: 'ChannelListItem',
      },
      { openPanel: false },
    );

    return true;
  };

  const handleCreateOpportunityFromSearchResult = (result: SignalHubSearchRecord) => {
    const targetChannelId = resolveSearchResultTargetChannelId(result);
    const actor = resolveSearchResultActor(targetChannelId);

    if (!targetChannelId || !actor) {
      return false;
    }

    const existingOpportunity = opportunityRows.find((opportunity) =>
      opportunity.evidenceRefs.includes(result.sourceRef),
    );

    if (existingOpportunity) {
      return true;
    }

    const now = new Date().toISOString();
    const opportunity: Opportunity = {
      id: `opp-search-${normalizeSignalSourceId(result.sourceRef)}-${normalizeSignalSourceId(now)}`,
      businessImpact: 60,
      channelIds: [targetChannelId],
      createdAt: now,
      evidenceRefs: [result.sourceRef],
      evidenceStrength: 0.48,
      heatScore: 58,
      hypothesisIds: [],
      knowledgeInteractionIds: [],
      knowledgeSupport: 0.35,
      ontologyRefs: [],
      relatedIdeaIds: [],
      riskLevel: 'L1',
      signalIds: [],
      sourceRefs: [
        {
          id: result.sourceRef,
          label: result.title,
          occurredAt: result.updatedAt ?? now,
          parentId: targetChannelId,
          type: 'manual',
        },
      ],
      status: 'emerging',
      summary: `${result.summary}。该机会由 SignalHub 搜索结果转入，需要补充证据强度、目标用户、成功指标和决策路径。`,
      title: result.title,
      updatedAt: now,
    };

    setOpportunityRows((current) => [opportunity, ...current]);
    addAuditEvent(
      {
        id: `audit-search-opportunity-created-${opportunity.id}`,
        action: 'search.result_opportunity_created',
        actor: actor.name,
        createdAt: now,
        metadata: {
          sourceRef: result.sourceRef,
        },
        summary: `${actor.name}将搜索结果创建为机会：${result.title}`,
        targetId: opportunity.id,
        targetType: 'Opportunity',
      },
      { openPanel: false },
    );

    return true;
  };

  const handlePinChannelMessage = (message: ChannelMessage) => {
    if (!channelActor) {
      return;
    }

    const label = message.content;
    const sourceRef = `message:${message.id}`;

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsCommandApi
        .pinChannelItem(selectedChannel.id, {
          actorId: channelActor.id,
          kind: 'message',
          label,
          sourceRef,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
        })
        .catch(() => undefined);
      return;
    }

    const pinnedItem = buildChannelPinnedItem({
      channelId: message.channelId,
      kind: 'message',
      label,
      pinnedAt: new Date().toISOString(),
      pinnedBy: channelActor.id,
      sourceRef,
    });
    setChannelPinnedItems((current) => upsertChannelPinnedItem(current, pinnedItem));
  };

  const handleToggleChannelMessageUserFlag = (
    message: ChannelMessage,
    field: 'laterByUserIds' | 'savedByUserIds',
  ) => {
    if (!channelActor) {
      return;
    }

    const actorId = channelActor.id;

    setChannelMessageRows((current) =>
      current.map((candidate) => {
        if (candidate.id !== message.id) {
          return candidate;
        }

        const currentUserIds = candidate[field] ?? [];
        const nextUserIds = currentUserIds.includes(actorId)
          ? currentUserIds.filter((userId) => userId !== actorId)
          : [...currentUserIds, actorId];

        return {
          ...candidate,
          [field]: nextUserIds,
        };
      }),
    );
  };

  const handleToggleChannelMessageReaction = (message: ChannelMessage, reactionKey: string) => {
    if (!channelActor) {
      return;
    }

    const actorId = channelActor.id;
    const reactionLabelByKey: Record<string, string> = {
      like: '赞',
    };
    const reactionLabel = reactionLabelByKey[reactionKey] ?? reactionKey;

    setChannelMessageRows((current) =>
      current.map((candidate) => {
        if (candidate.id !== message.id) {
          return candidate;
        }

        const reactionSummary = candidate.reactionSummary ?? [];
        const existingReaction = reactionSummary.find((reaction) => reaction.key === reactionKey);
        const nextReaction = existingReaction
          ? {
              ...existingReaction,
              label: existingReaction.label || reactionLabel,
              userIds: existingReaction.userIds.includes(actorId)
                ? existingReaction.userIds.filter((userId) => userId !== actorId)
                : [...existingReaction.userIds, actorId],
            }
          : {
              key: reactionKey,
              label: reactionLabel,
              userIds: [actorId],
            };
        const nextReactionSummary = [
          ...reactionSummary.filter((reaction) => reaction.key !== reactionKey),
          nextReaction,
        ].filter((reaction) => reaction.userIds.length > 0);

        return {
          ...candidate,
          reactionSummary: nextReactionSummary.length > 0 ? nextReactionSummary : undefined,
        };
      }),
    );
  };

  const handleIdeaDiscussionMessageSend = (content: string) => {
    const trimmedContent = content.trim();
    const sourceChannel =
      channelRows.find((channel) => channel.id === activeWorkflowIdea.sourceChannelId) ?? selectedChannel;
    const sourceMembers = channelMemberRows.filter((member) => member.channelId === sourceChannel.id);
    const humanActor = sourceMembers.find((member) => member.kind === 'human' && member.isAdmin) ??
      sourceMembers.find((member) => member.kind === 'human');
    const aiActor = sourceMembers.find((member) => member.kind === 'ai');

    if (!trimmedContent || !humanActor) {
      return;
    }

    const tracedContent = `[Idea:${activeWorkflowIdea.id}] ${trimmedContent}`;

    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      const shouldTriggerAiIntervention = /@ai|@AI/.test(trimmedContent) && Boolean(aiActor && cognitiveOsCommandApi);

      void cognitiveOsResourceApi
        .createChannelMessage(sourceChannel.id, {
          actorId: humanActor.id,
          content: tracedContent,
        })
        .then((response) => {
          setChannelMessageRows((current) =>
            current.some((message) => message.id === response.message.id)
              ? current
              : [...current, response.message],
          );
          addAuditEvent(response.auditEvent);

          if (shouldTriggerAiIntervention && aiActor && cognitiveOsCommandApi) {
            return cognitiveOsCommandApi
              .runAgentRuntimeTask({
                actor: aiActor.name,
                channelId: sourceChannel.id,
                ideaId: activeWorkflowIdea.id,
                kind: 'discussion_intervention',
              })
              .then((agentResponse) => {
                applySnapshotToState(agentResponse.snapshot);
                setIsAiEventPanelOpen(true);
                setIsAiEventPanelDismissed(false);
              });
          }

          return undefined;
        })
        .catch(() => undefined);

      return;
    }

    const result = composeChannelMessage({
      channel: sourceChannel,
      channelMembers: channelMemberRows,
      content: tracedContent,
      currentMessageCount: channelMessageRows.filter((message) => message.channelId === sourceChannel.id).length,
      humanActor,
      aiActor,
      now: new Date().toISOString(),
    });

    setChannelMessageRows((current) => [...current, ...result.messages]);
    if (result.auditEvent) {
      addAuditEvent(result.auditEvent);
    }
  };

  const handleIdeaDiscussionMessageExtraction = (
    message: ChannelMessage,
    extractionKind: IdeaDiscussionExtractionKind,
  ) => {
    const refs = buildIdeaDiscussionExtractionRefs(message);
    if (!refs.label || resolveIdeaDiscussionExtractionState(activeWorkflowIdea, message)[extractionKind]) {
      return;
    }

    const now = new Date().toISOString();
    const compactNow = normalizeSignalSourceId(now);
    setIdeaRows((current) =>
      current.map((idea) => {
        if (idea.id !== activeWorkflowIdea.id) {
          return idea;
        }

        if (extractionKind === 'evidence') {
          if (idea.evidence.some((evidence) => evidence.id === refs.evidenceId)) {
            return idea;
          }

          return {
            ...idea,
            evidence: [
              ...idea.evidence,
              {
                id: refs.evidenceId,
                label: refs.label,
                strength: 0.68,
              },
            ],
          };
        }

        if (extractionKind === 'assumption') {
          if (idea.assumptions.some((assumption) => assumption.id === refs.assumptionId)) {
            return idea;
          }

          return {
            ...idea,
            assumptions: [
              ...idea.assumptions,
              {
                id: refs.assumptionId,
                label: refs.label,
                status: 'unverified',
              },
            ],
          };
        }

        if (extractionKind === 'counter_evidence') {
          if ((idea.counterEvidence ?? []).some((counterEvidence) => counterEvidence.id === refs.counterEvidenceId)) {
            return idea;
          }

          return {
            ...idea,
            counterEvidence: [
              ...(idea.counterEvidence ?? []),
              {
                id: refs.counterEvidenceId,
                label: refs.label,
                sourceMessageId: message.id,
                strength: 0.64,
              },
            ],
          };
        }

        const riskLabel = refs.riskLabel;
        if (idea.risks.includes(riskLabel)) {
          return idea;
        }

        return {
          ...idea,
          risks: [...idea.risks, riskLabel],
        };
      }),
    );

    addAuditEvent(
      {
        id: `audit-idea-discussion-extracted-${activeWorkflowIdea.id}-${refs.normalizedMessageId}-${extractionKind}-${compactNow}`,
        action: 'idea.discussion_extracted',
        actor: message.authorName,
        targetId: activeWorkflowIdea.id,
        targetType: 'IdeaRecord',
        summary: `${message.authorName} 将讨论消息提取为${ideaDiscussionExtractionLabelByKind[extractionKind]}：${refs.label}`,
        createdAt: now,
      },
      { openPanel: false },
    );
  };

  const applyChannelParticipantMutation = (result: ReturnType<typeof inviteHumanMemberToChannel>) => {
    setChannelRows((current) =>
      current.map((channel) => (channel.id === result.channel.id ? result.channel : channel)),
    );
    setChannelMemberRows((current) =>
      current.some((member) => member.id === result.member.id)
        ? current.map((member) => (member.id === result.member.id ? result.member : member))
        : [...current, result.member],
    );
    setChannelMessageRows((current) =>
      current.some((message) => message.id === result.message.id) ? current : [...current, result.message],
    );
    addAuditEvent(result.auditEvent);
  };

  const applyChannelMemberRemoval = (result: ReturnType<typeof removeChannelMemberFromChannel>) => {
    setChannelRows((current) =>
      current.map((channel) => (channel.id === result.channel.id ? result.channel : channel)),
    );
    setChannelMemberRows((current) => current.filter((member) => member.id !== result.member.id));
    setChannelMessageRows((current) =>
      current.some((message) => message.id === result.message.id) ? current : [...current, result.message],
    );
    addAuditEvent(result.auditEvent);
  };

  const handleInviteChannelMember = async ({ memberName, role }: ChannelInviteRequest) => {
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!actor) {
      return '当前频道没有可执行邀请的频道管理员。';
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      try {
        const response = await cognitiveOsCommandApi.inviteChannelMember(selectedChannel.id, {
          actorId: actor.id,
          memberName,
          role,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '后端邀请失败，请确认当前用户具备频道管理员权限。';
      }
    }

    try {
      applyChannelParticipantMutation(
        inviteHumanMemberToChannel({
          actorId: actor.id,
          actorName: actor.name,
          channel: selectedChannel,
          existingMembers: channelMemberRows,
          memberName,
          now: new Date().toISOString(),
          role,
        }),
      );
      return undefined;
    } catch (error) {
      if (error instanceof Error) {
        return channelInviteErrorMessageByCode[error.message] ?? error.message;
      }

      return '邀请失败，请稍后重试。';
    }
  };

  const handleDecideChannelInvitation = async (memberId: string, decision: ChannelInvitationDecision) => {
    const member = channelMemberRows.find((item) => item.id === memberId && item.channelId === selectedChannel.id);
    const admin = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((item) => item.kind === 'human');
    const actor = decision === 'revoke' ? admin : member;

    if (!member || !actor) {
      return '找不到可处理的成员邀请。';
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      try {
        const response = await cognitiveOsCommandApi.decideChannelInvitation(selectedChannel.id, member.id, {
          actorId: actor.id,
          decision,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '邀请处理失败，请确认权限或邀请状态。';
      }
    }

    try {
      applyChannelParticipantMutation(
        decideChannelMemberInvitation({
          actorId: actor.id,
          actorName: actor.name,
          channel: selectedChannel,
          decision,
          member,
          now: new Date().toISOString(),
        }),
      );
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : '邀请处理失败。';
    }
  };

  const handleUpdateChannelMemberRole = async (memberId: string, role: string, aiMode?: Channel['aiMode']) => {
    const member = channelMemberRows.find((item) => item.id === memberId && item.channelId === selectedChannel.id);
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((item) => item.kind === 'human');

    if (!member || !actor) {
      return '找不到可调整的频道成员。';
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      try {
        const response = await cognitiveOsCommandApi.updateChannelMemberRole(selectedChannel.id, member.id, {
          actorId: actor.id,
          aiMode,
          role,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '角色调整失败，请确认频道管理员权限。';
      }
    }

    try {
      applyChannelParticipantMutation(
        member.kind === 'ai'
          ? updateChannelAiRole({
              actorId: actor.id,
              actorName: actor.name,
              aiMode,
              channel: selectedChannel,
              member,
              now: new Date().toISOString(),
              role,
            })
          : updateChannelMemberRole({
              actorId: actor.id,
              actorName: actor.name,
              channel: selectedChannel,
              member,
              now: new Date().toISOString(),
              role,
            }),
      );
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : '角色调整失败。';
    }
  };

  const handleRemoveChannelMember = async (memberId: string) => {
    const member = channelMemberRows.find((item) => item.id === memberId && item.channelId === selectedChannel.id);
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((item) => item.kind === 'human');

    if (!member || !actor) {
      return '找不到可移出的频道成员。';
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      try {
        const response = await cognitiveOsCommandApi.removeChannelMember(selectedChannel.id, member.id, {
          actorId: actor.id,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '移出成员失败，请确认频道管理员权限。';
      }
    }

    try {
      applyChannelMemberRemoval(
        removeChannelMemberFromChannel({
          actorId: actor.id,
          actorName: actor.name,
          channel: selectedChannel,
          member,
          now: new Date().toISOString(),
        }),
      );
      return undefined;
    } catch (error) {
      return error instanceof Error ? error.message : '移出成员失败。';
    }
  };

  const handleAddChannelAiRole = async ({ aiMode, aiName, role }: ChannelAiRoleRequest) => {
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!actor) {
      return '当前频道没有可管理 AI 角色的频道管理员。';
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      try {
        const response = await cognitiveOsCommandApi.addChannelAiRole(selectedChannel.id, {
          actorId: actor.id,
          aiMode,
          aiName,
          role,
        });
        applySnapshotToState(response.snapshot);
        return undefined;
      } catch {
        return '添加 AI 角色失败，请确认频道管理员权限。';
      }
    }

    try {
      applyChannelParticipantMutation(
        addAiRoleToChannel({
          actorId: actor.id,
          actorName: actor.name,
          aiMode,
          aiName,
          channel: selectedChannel,
          existingMembers: channelMemberRows,
          now: new Date().toISOString(),
          role,
        }),
      );
      return undefined;
    } catch (error) {
      if (error instanceof Error) {
        return channelInviteErrorMessageByCode[error.message] ?? error.message;
      }

      return '添加 AI 角色失败。';
    }
  };

  const handleCreateManagedChannel = ({
    externalOrgRef,
    group,
    name,
    summary,
  }: {
    externalOrgRef?: string;
    group: ChannelCreationGroup;
    name: string;
    summary?: string;
  }) => {
    const actor =
      channelWorkspace.admins[0] ??
      channelMemberRows.find((member) => member.kind === 'human' && member.isAdmin) ??
      channelMemberRows.find((member) => member.kind === 'human');

    if (!actor) {
      return;
    }

    const result = createChannelFromManagement({
      actorId: actor.id,
      actorName: actor.name,
      existingChannels: channelRows,
      externalOrgRef,
      group,
      name,
      now: new Date().toISOString(),
      summary,
    });
    const navigationGroup = resolveChannelNavigationGroup(result.channel);

    setChannelRows((current) =>
      current.some((channel) => channel.id === result.channel.id) ? current : [...current, result.channel],
    );
    setChannelMemberRows((current) =>
      current.some((member) => member.id === result.adminMember.id) ? current : [...current, result.adminMember],
    );
    setChannelMessageRows((current) =>
      current.some((message) => message.id === result.message.id) ? current : [...current, result.message],
    );
    setUserChannelPreferences((current) => ({
      ...current,
      [result.preference.channelId]: result.preference,
    }));
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistChannelCreationResources(api, result), {
      operation: '创建频道资源包',
      resourceId: result.channel.id,
      resourceTable: 'channels/channel_members/channel_messages/audit_events',
    });

    setSelectedChannelId(result.channel.id);
    setActiveChannelNavigationGroup(navigationGroup);
    setChannelTreeExpansion((current) => ({
      ...current,
      [navigationGroup]: true,
    }));
    setActiveView('channels');
    setActiveChannelTab('discussion');
    setActiveChannelSmartLink('summary');
    setOrganizationScope(createSourceChannelOrganizationScope(result.channel.id));
  };

  const systemAdminLifecycleActor: ChannelLifecycleActor = {
    id: 'system-admin',
    name: '系统管理员',
    role: 'system_admin',
  };

  const focusChannelManagementAfterArchive = (archivedChannelIds: string[], nextChannels: Channel[]) => {
    if (!archivedChannelIds.includes(selectedChannelId)) {
      return;
    }

    const nextChannel = nextChannels.find((channel) => channel.status !== 'Archived');
    if (nextChannel) {
      setSelectedChannelId(nextChannel.id);
      setActiveChannelNavigationGroup(resolveChannelNavigationGroup(nextChannel));
      setOrganizationScope(createSourceChannelOrganizationScope(nextChannel.id));
    }
    setActiveView('channelManagement');
    setActiveChannelNavigationGroup('management');
  };

  const handleArchiveManagedChannel = (channelId: string) => {
    const channel = channelRows.find((item) => item.id === channelId);
    if (!channel || channel.status === 'Archived') {
      return;
    }

    const result = archiveChannel({
      actor: systemAdminLifecycleActor,
      channel,
      members: channelMemberRows,
      now: new Date().toISOString(),
    });
    const nextChannels = channelRows.map((item) => (item.id === result.channel.id ? result.channel : item));
    setChannelRows(nextChannels);
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistChannelLifecycleMutationResources(api, result), {
      operation: '归档频道',
      resourceId: result.channel.id,
      resourceTable: 'channels',
    });
    focusChannelManagementAfterArchive([channelId], nextChannels);
  };

  const handleRestoreManagedChannel = (channelId: string) => {
    const channel = channelRows.find((item) => item.id === channelId);
    if (!channel || channel.status !== 'Archived') {
      return;
    }

    const result = restoreChannel({
      actor: systemAdminLifecycleActor,
      channel,
      members: channelMemberRows,
      now: new Date().toISOString(),
    });
    setChannelRows((current) => current.map((item) => (item.id === result.channel.id ? result.channel : item)));
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistChannelLifecycleMutationResources(api, result), {
      operation: '恢复频道',
      resourceId: result.channel.id,
      resourceTable: 'channels',
    });
    setActiveChannelNavigationGroup(resolveChannelNavigationGroup(result.channel));
    setChannelTreeExpansion((current) => ({
      ...current,
      [resolveChannelNavigationGroup(result.channel)]: true,
    }));
  };

  const handleArchiveInactiveManagedChannels = () => {
    const result = archiveInactiveChannels({
      auditEvents,
      channels: channelRows,
      messages: channelMessageRows,
      now: new Date().toISOString(),
    });

    if (result.archivedChannelIds.length === 0) {
      return;
    }

    setChannelRows(result.channels);
    setAuditEvents((current) => [...result.auditEvents, ...current].slice(0, 8));
    persistBackendResourceMutation((api) => persistInactiveChannelArchiveResources(api, result), {
      operation: '自动归档不活跃频道',
      resourceId: result.archivedChannelIds.join(','),
      resourceTable: 'channels/audit_events',
    });
    focusChannelManagementAfterArchive(result.archivedChannelIds, result.channels);
    setIsAiEventPanelOpen(false);
    setIsAiEventPanelDismissed(true);
  };

  const handleCreateChannelExternalSource = () => {
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!actor) {
      return;
    }

    const result = createChannelExternalInformationSource({
      actorName: actor.name,
      channel: selectedChannel,
      existingSources: externalInformationSourceRows,
      now: new Date().toISOString(),
    });

    setExternalInformationSourceRows((current) =>
      current.some((source) => source.id === result.source.id) ? current : [...current, result.source],
    );
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistExternalInformationSourceResources(api, result), {
      operation: '创建外部信息源',
      resourceId: result.source.id,
      resourceTable: 'external_information_sources/audit_events',
    });
    setActiveChannelSmartLink('summary');
  };

  const handleQueueChannelExternalScanJob = (sourceId?: string) => {
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');
    const source =
      externalInformationSourceRows.find((item) => item.id === sourceId) ??
      externalInformationSourceRows.find((item) => item.channelId === selectedChannel.id && item.enabled);

    if (!actor || !source) {
      return;
    }

    const result = queueExternalScanJob({
      actorName: actor.name,
      existingJobs: externalScannerJobRows,
      now: new Date().toISOString(),
      source,
    });

    const queuedJob = result.job;
    if (queuedJob) {
      setExternalScannerJobRows((current) =>
        current.some((job) => job.idempotencyKey === queuedJob.idempotencyKey) ? current : [queuedJob, ...current],
      );
    }
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation((api) => persistExternalScanJobResources(api, result), {
      operation: queuedJob ? '派发外部扫描任务' : result.wasLegalReviewRequired ? '暂停外部扫描任务' : '阻止外部扫描任务',
      resourceId: queuedJob?.id ?? result.auditEvent.targetId,
      resourceTable: 'external_scanner_jobs/audit_events',
    });
    setActiveChannelSmartLink('summary');
  };

  const handleCreateChannelDailyDiff = () => {
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!actor) {
      return;
    }

    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsResourceApi
        .createDailyCognitiveDiff(selectedChannel.id, {
          actorId: actor.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          const { receipt } = response;
          if (receipt) {
            setBackendResourceMutationReceipts((current) =>
              [receipt, ...current.filter((item) => item.id !== receipt.id)].slice(0, 30),
            );
          }
          setActiveChannelSmartLink('diff');
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = createDailyCognitiveDiff({
      actor,
      channel: selectedChannel,
      channelMessages: channelMessageRows,
      cognitiveDiffs: cognitiveDiffRows,
      externalInformationScanRuns: externalInformationScanRunRows,
      now: new Date().toISOString(),
    });

    setCognitiveDiffRows((current) =>
      current.some((diff) => diff.id === result.diff.id)
        ? current.map((diff) => (diff.id === result.diff.id ? result.diff : diff))
        : [result.diff, ...current],
    );
    addAuditEvent(result.auditEvent, { openPanel: false });
    setActiveChannelSmartLink('diff');
  };

  const handlePromoteDailyDiffAction = (diffId: string) => {
    const diff = cognitiveDiffRows.find((item) => item.id === diffId);
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!diff || !actor) {
      return;
    }

    const result = applyCognitiveDiffActionPromotion({
      actions,
      actor: actor.name,
      diff,
    });
    const promotedAction = result.patch.actions.find((action) => action.id === `action-${diff.id}`);

    setActions(result.patch.actions);
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent, { openPanel: false });

    if (promotedAction && !result.idempotentReplay) {
      persistBackendResourceMutation(
        (api) =>
          persistActionPromotionResources(api, {
            action: promotedAction,
            auditEvent: result.auditEvent,
            outboxItems: result.outboxItems,
          }),
        {
          operation: '推进 Daily Diff 建议到行动队列',
          resourceId: promotedAction.id,
          resourceTable: 'actions/audit_events',
        },
      );
    }
  };

  const handleQueueWorkflowTemplateIntent = (templateId: WorkflowTemplateId) => {
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!actor) {
      return;
    }

    const result = applyWorkflowTemplateIntentQueue({
      actions,
      actor: actor.name,
      channelId: selectedChannel.id,
      now: new Date().toISOString(),
      templateId,
    });
    const queuedAction = result.patch.actions.find(
      (action) => action.id === `action-workflow-template-${selectedChannel.id}-${templateId}`,
    );

    setActions(result.patch.actions);
    enqueueOutboxItems(result.outboxItems);
    addAuditEvent(result.auditEvent, { openPanel: false });

    if (queuedAction && !result.idempotentReplay) {
      persistBackendResourceMutation(
        (api) =>
          persistActionPromotionResources(api, {
            action: queuedAction,
            auditEvent: result.auditEvent,
            outboxItems: result.outboxItems,
          }),
        {
          operation: '排队频道工作流模板意图',
          resourceId: queuedAction.id,
          resourceTable: 'actions/audit_events',
        },
      );
    }
  };

  const handlePromoteApprovedActionToIdea = (actionId: string) => {
    const action = actions.find((item) => item.id === actionId);
    const diffId = actionId.startsWith('action-') ? actionId.replace(/^action-/, '') : undefined;
    const diff = diffId ? cognitiveDiffRows.find((item) => item.id === diffId) : undefined;
    const actor = channelWorkspace.admins[0] ?? channelWorkspace.participants.find((member) => member.kind === 'human');

    if (!action || !diff || !actor) {
      return;
    }

    if (
      runBackendWorkflowCommand({
        type: 'approved_action_idea_promotion',
        actionId,
        actor: actor.name,
      })
    ) {
      return;
    }

    try {
      const result = applyApprovedActionIdeaPromotion({
        action,
        actions,
        actor: actor.name,
        diff,
        ideaRows,
        knowledgeCandidates,
      });

      setActions(result.patch.actions);
      setIdeaRows(result.patch.ideaRows);
      setKnowledgeCandidates(result.patch.knowledgeCandidates);
      applyWorkflowEffects(result.effects);
      addAuditEvent(result.auditEvent, { openPanel: false });
    } catch {
      return;
    }
  };

  const openAiEventContext = () => {
    openWorkspaceView(aiEventPanelContext.primaryView);
    if (aiEventPanelContext.primarySmartLink) {
      handleChannelSmartLinkChange(aiEventPanelContext.primarySmartLink);
    }
    setIsAiEventPanelOpen(false);
    setIsAiEventPanelDismissed(true);
  };

  const handleActionDecision = (actionId: string, decision: 'approve' | 'reject') => {
    if (
      runBackendWorkflowCommand({
        type: 'action_decision',
        actionId,
        actor: 'channel-admin',
        channelId: selectedChannel.id,
        decision,
      })
    ) {
      return;
    }

    const action = actions.find((item) => item.id === actionId);
    if (!action) {
      return;
    }

    const result = applyActionDecision({
      action,
      actions,
      actor: 'channel-admin',
      channelId: selectedChannel.id,
      decision,
    });

    setActions(result.patch.actions);
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleKnowledgeReview = (candidateId: string, decision: 'approve' | 'reject') => {
    const candidate = knowledgeCandidates.find((item) => item.id === candidateId);
    if (!candidate) {
      return;
    }

    const result = reviewKnowledgeCandidate(candidate, decision, 'knowledge-admin');
    setKnowledgeCandidates((current) => current.map((item) => (item.id === candidateId ? result.item : item)));
    addAuditEvent(result.auditEvent);
  };

  const handleSimulateKnowledgePlatformCallback = () => {
    const now = new Date().toISOString();
    const compactNow = now.replace(/[^a-zA-Z0-9_-]/g, '-');
    const opportunity =
      activeWorkflowOpportunity ??
      opportunityRows.find((item) => item.channelIds.includes(selectedChannel.id)) ??
      opportunityRows[0];
    const callback: KnowledgePlatformCallback = {
      id: `callback-demo-${selectedChannel.id}-${compactNow}`,
      kind: 'ontologyConflictDetected',
      channelId: selectedChannel.id,
      opportunityId: opportunity?.id,
      knowledgeBaseRef: 'knowledge-budget-approval',
      summary: `知识平台回调：${selectedChannel.name} 的预算审批本体与当前 ROI 证明材料存在定义冲突，需要频道管理员确认。`,
      ontologyRefs: opportunity?.ontologyRefs.length ? opportunity.ontologyRefs.slice(0, 2) : ['ontology:budget-approval'],
      sourceRefs: opportunity ? [`opportunity:${opportunity.id}`] : [`channel:${selectedChannel.id}`],
      occurredAt: now,
    };

    if (
      runBackendWorkflowCommand({
        type: 'knowledge_platform_callback',
        actor: 'Knowledge OS',
        callback,
      })
    ) {
      openWorkspaceView('knowledge', {
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
      });
      return;
    }

    const result = applyKnowledgePlatformCallback({
      actor: 'Knowledge OS',
      callback,
      knowledgeInteractionRecords,
      opportunityRows,
      signalRows,
      snapshot: {
        ...initialSnapshot,
        channels: channelRows,
        knowledgeInteractionRecords,
        opportunities: opportunityRows,
        signals: signalRows,
      },
    });

    setKnowledgeInteractionRecords(result.patch.knowledgeInteractionRecords);
    setOpportunityRows(result.patch.opportunityRows);
    setSignalRows(result.patch.signalRows);
    enqueueOutboxItems(result.outboxItems);
    addAuditEvent(result.auditEvent);
    openWorkspaceView('knowledge', {
      organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
    });
  };

  const handleChannelKnowledgePacketReview = (decision: 'approve' | 'reject') => {
    const actor = channelWorkspace.admins[0]?.name ?? '频道管理员';
    if (
      runBackendWorkflowCommand({
        type: 'channel_knowledge_packet_review',
        channelId: selectedChannel.id,
        actor,
        decision,
      })
    ) {
      return;
    }

    const result = applyChannelKnowledgePacketReview({
      actor,
      channelKnowledgePacketStatuses,
      decision,
      packet: channelKnowledgePacket,
    });

    setChannelKnowledgePacketStatuses(result.patch.channelKnowledgePacketStatuses);
    enqueueOutboxItems(result.outboxItems);
    if (decision === 'approve') {
      openWorkspaceView('knowledge', {
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
      });
    } else {
      applyWorkflowEffects(result.effects);
    }
    addAuditEvent(result.auditEvent);
  };

  const handleChannelIdeaCandidateReview = (decision: 'accept' | 'reject') => {
    const actor = channelWorkspace.admins[0]?.name ?? '频道管理员';
    if (
      runBackendWorkflowCommand({
        type: 'channel_idea_candidate_review',
        channelId: selectedChannel.id,
        actor,
        decision,
      })
    ) {
      return;
    }

    const result = applyChannelIdeaCandidateReview({
      actor,
      candidate: channelIdeaCandidate,
      channelIdeaCandidateStatuses,
      decision,
      ideaRows,
      knowledgeCandidates,
    });

    setChannelIdeaCandidateStatuses(result.patch.channelIdeaCandidateStatuses);
    setIdeaRows(result.patch.ideaRows);
    setKnowledgeCandidates(result.patch.knowledgeCandidates);
    enqueueOutboxItems(result.outboxItems);
    if (decision === 'accept') {
      openWorkspaceView('ideas', {
        focusIdeaId: channelIdeaCandidate.idea.id,
        organizationScope: createSourceChannelOrganizationScope(selectedChannel.id),
      });
    } else {
      applyWorkflowEffects(result.effects);
    }
    addAuditEvent(result.auditEvent);
  };

  const handleIdeaCandidateFeedback = (reaction: IdeaCandidateFeedbackKind) => {
    setChannelIdeaCandidateFeedbackCounts((current) => {
      const currentCounts = current[channelIdeaCandidate.id] ?? emptyIdeaCandidateFeedbackCounts;

      return {
        ...current,
        [channelIdeaCandidate.id]: {
          ...currentCounts,
          [reaction]: currentCounts[reaction] + 1,
        },
      };
    });
  };

  const handleCompleteIdeaResearch = () => {
    if (
      runBackendWorkflowCommand({
        type: 'idea_research_complete',
        ideaId: activeWorkflowIdea.id,
        actor: '产品负责人',
      })
    ) {
      return;
    }

    const result = applyIdeaResearchCompletion({
      actor: '产品负责人',
      dossier: ideaResearchDossier,
      idea: activeWorkflowIdea,
      ideaResearchDossierStatuses,
      ideaRows,
    });

    setIdeaResearchDossierStatuses(result.patch.ideaResearchDossierStatuses);
    setIdeaRows(result.patch.ideaRows);
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleAcceptAgentResearchArtifact = (runId: string, artifact: AgentRuntimeResearchArtifact) => {
    const actor = activeWorkflowIdea.ownerName ?? '产品负责人';

    if (cognitiveOsCommandApi) {
      void cognitiveOsCommandApi
        .runCommand({
          type: 'agent_research_artifact_acceptance',
          actor,
          artifact,
          ideaId: activeWorkflowIdea.id,
          runId,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          applyWorkflowEffects(response.effects);
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = applyAgentResearchArtifactAcceptance({
      actor,
      artifact,
      idea: activeWorkflowIdea,
      ideaRows,
      runId,
    });

    setIdeaRows(result.patch.ideaRows);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent, { openPanel: false });
  };

  const handleQueueAgentArtifactQualityRemediation = (runId: string, artifact: AgentRuntimeResearchArtifact) => {
    const actor = activeWorkflowIdea.ownerName ?? '产品负责人';
    const result = applyAgentResearchArtifactRemediationActionQueue({
      actions,
      actor,
      artifact,
      idea: activeWorkflowIdea,
      now: new Date().toISOString(),
      runId,
    });
    const action = result.patch.actions.find(
      (item) =>
        item.origin?.type === 'AgentArtifactQualityGate' &&
        item.origin.ideaId === activeWorkflowIdea.id &&
        item.origin.artifactId === artifact.id &&
        item.origin.runId === runId,
    );

    applyWorkflowEffects(result.effects);

    if (!action || result.idempotentReplay) {
      return;
    }

    setActions(result.patch.actions);
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation(
      (api) =>
        persistActionPromotionResources(api, {
          action,
          auditEvent: result.auditEvent,
          outboxItems: result.outboxItems,
        }),
      {
        operation: '生成 Agent 调研补证行动',
        resourceId: action.id,
        resourceTable: 'actions/audit_events',
      },
    );
  };

  const handleQueueValidationExperimentAction = (card: ExperimentCard) => {
    const actor = activeWorkflowIdea.ownerName ?? '产品负责人';

    if (cognitiveOsCommandApi) {
      void cognitiveOsCommandApi
        .runCommand({
          type: 'validation_experiment_action_queue',
          actor,
          card,
          ideaId: activeWorkflowIdea.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          applyWorkflowEffects(response.effects);
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = applyValidationExperimentActionQueue({
      actions,
      actor,
      card,
      idea: activeWorkflowIdea,
      now: new Date().toISOString(),
    });
    const action = result.patch.actions.find((item) => item.id === `action-${card.id}`);

    if (!action || result.idempotentReplay) {
      return;
    }

    setActions(result.patch.actions);
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation(
      (api) =>
        persistActionPromotionResources(api, {
          action,
          auditEvent: result.auditEvent,
          outboxItems: result.outboxItems,
        }),
      {
        operation: '推进验证实验到行动队列',
        resourceId: action.id,
        resourceTable: 'actions/audit_events',
      },
    );
  };

  const handleQueueResearchPlaybookTaskAction = (task: ResearchPlaybookTask) => {
    const actor = task.ownerRole;

    if (cognitiveOsCommandApi) {
      void cognitiveOsCommandApi
        .runCommand({
          type: 'research_playbook_task_action_queue',
          actor,
          ideaId: activeWorkflowIdea.id,
          task,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          applyWorkflowEffects(response.effects);
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = applyResearchPlaybookTaskActionQueue({
      actions,
      actor,
      idea: activeWorkflowIdea,
      now: new Date().toISOString(),
      task,
    });
    const action = result.patch.actions.find((item) => item.id === `action-${task.id}`);

    if (!action || result.idempotentReplay) {
      return;
    }

    setActions(result.patch.actions);
    enqueueOutboxItems(result.outboxItems);
    addAuditEvent(result.auditEvent, { openPanel: false });
    persistBackendResourceMutation(
      (api) =>
        persistActionPromotionResources(api, {
          action,
          auditEvent: result.auditEvent,
          outboxItems: result.outboxItems,
        }),
      {
        operation: '推进 Playbook 调研任务到行动队列',
        resourceId: action.id,
        resourceTable: 'actions/audit_events',
      },
    );
  };

  const handleRunIdeaAgentResearch = () => {
    if (cognitiveOsCommandApi) {
      void cognitiveOsCommandApi
        .runAgentRuntimeTask({
          actor: 'AI 调研员',
          ideaId: activeWorkflowIdea.id,
          kind: 'idea_research',
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setIsAiEventPanelOpen(true);
          setIsAiEventPanelDismissed(false);
        })
        .catch(() => undefined);
      return;
    }

    const now = new Date().toISOString();
    const compactNow = now.replace(/[^a-zA-Z0-9_-]/g, '-');
    const researchArtifact = buildLocalIdeaResearchArtifact({
      dossier: ideaResearchDossier,
      idea: activeWorkflowIdea,
      now,
    });
    const localAgentRun: AgentRuntimeRun = {
      id: `agent-run-idea-research-${activeWorkflowIdea.id}-${compactNow}`,
      actor: 'AI 调研员',
      approvalStatus: 'not_required',
      channelId: activeWorkflowIdea.sourceChannelId,
      completedAt: now,
      ideaId: activeWorkflowIdea.id,
      inputRefs: [
        `idea:${activeWorkflowIdea.id}`,
        ...(ideaResearchDossier.researchPlaybook ? [`research-playbook:${ideaResearchDossier.researchPlaybook.id}`] : []),
        ...activeWorkflowIdea.evidence.map((evidence) => `evidence:${evidence.id}`),
        ...activeWorkflowIdea.knowledgeLinks.map((knowledgeLink) => `knowledge:${knowledgeLink}`),
      ],
      outputRefs: [`idea-research-dossier:${ideaResearchDossier.id}`],
      outputSummary: researchArtifact.summary,
      researchArtifacts: [researchArtifact],
      riskLevel: 'L1',
      startedAt: now,
      status: 'succeeded',
      taskKind: 'idea_research',
    };
    setAgentRuntimeRuns((current) =>
      current.some((run) => run.id === localAgentRun.id) ? current : [localAgentRun, ...current],
    );

    handleCompleteIdeaResearch();
  };

  const handleAssignIdeaOwner = (ownerMemberId: string) => {
    const sourceChannelMembers = channelMemberRows.filter(
      (member) => member.channelId === activeWorkflowIdea.sourceChannelId,
    );
    const actor = sourceChannelMembers.find((member) => member.kind === 'human' && member.isAdmin);
    const owner = sourceChannelMembers.find((member) => member.id === ownerMemberId);

    if (!actor || !owner) {
      return;
    }

    if (
      runBackendWorkflowCommand({
        type: 'idea_owner_assignment',
        actor: actor.name,
        ideaId: activeWorkflowIdea.id,
        ownerMemberId,
      })
    ) {
      return;
    }

    try {
      const result = applyIdeaOwnerAssignment({
        actor: actor.name,
        channelMembers: channelMemberRows,
        idea: activeWorkflowIdea,
        ideaRows,
        ownerMemberId,
      });

      setIdeaRows(result.patch.ideaRows);
      applyWorkflowEffects(result.effects);
      addAuditEvent(result.auditEvent, { openPanel: false });
    } catch {
      return;
    }
  };

  const setActiveIdeaLifecycleStatus = (status: IdeaRecord['status']) => {
    setIdeaRows((current) =>
      current.map((idea) => (idea.id === activeWorkflowIdea.id ? { ...idea, status } : idea)),
    );
  };

  const handleLearningSync = (entryId: string) => {
    if (
      runBackendWorkflowCommand({
        type: 'learning_sync',
        ideaId: activeWorkflowIdea.id,
        learningEntryId: entryId,
        actor: 'knowledge-admin',
      })
    ) {
      return;
    }

    const learningEntry = workOrderLearningEntries.find((entry) => entry.id === entryId);
    if (!learningEntry) {
      return;
    }

    const result = applyWorkOrderLearningSync({
      actor: 'knowledge-admin',
      learningEntry,
      learningEntryOverrides,
    });
    const nextLearningEntries = workOrderLearningEntries.map((entry) => result.patch.learningEntryOverrides[entry.id] ?? entry);

    setLearningEntryOverrides(result.patch.learningEntryOverrides);
    if (nextLearningEntries.length > 0 && nextLearningEntries.every((entry) => entry.syncStatus === 'synced')) {
      setActiveIdeaLifecycleStatus('Completed');
    }
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handlePromoteReviewAction = (actionId: string) => {
    const action = learningLoopReview.suggestedActions.find((item) => item.id === actionId);
    if (!action || promotedReviewActionIds[actionId]) {
      return;
    }

    const result = promoteLearningReviewAction(action, 'review-admin');
    setPromotedReviewActionIds((current) => ({ ...current, [actionId]: true }));
    setActions((current) =>
      current.some((item) => item.id === result.item.id) ? current : [result.item, ...current],
    );
    addAuditEvent(result.auditEvent);
  };

  const handleRefreshPostLaunchReview = () => {
    if (!cognitiveOsResourceApi) {
      setPostLaunchReviewRefreshMessages((current) => ({
        ...current,
        [postLaunchReviewBundleKey]: '本地模式使用当前页面投影；连接后端后可刷新真实复盘 bundle。',
      }));
      return;
    }

    setPostLaunchReviewRefreshMessages((current) => ({
      ...current,
      [postLaunchReviewBundleKey]: '正在从后端生成复盘分析模型...',
    }));
    void cognitiveOsResourceApi
      .loadPostLaunchReview(activeWorkflowIdea.id, handoffTargetSystem)
      .then((bundle) => {
        setBackendPostLaunchReviewBundles((current) => ({
          ...current,
          [postLaunchReviewBundleKey]: bundle,
        }));
        setPostLaunchReviewRefreshMessages((current) => ({
          ...current,
          [postLaunchReviewBundleKey]: `已刷新后端复盘 bundle：${bundle.reviewSession.title}`,
        }));
      })
      .catch(() => {
        setPostLaunchReviewRefreshMessages((current) => ({
          ...current,
          [postLaunchReviewBundleKey]: '刷新失败：后端复盘服务未返回该 Idea 的上线分析。',
        }));
      });
  };

  const handleApplyLearningLoopImpact = () => {
    if (
      runBackendWorkflowCommand({
        type: 'learning_impact',
        ideaId: activeWorkflowIdea.id,
        actor: 'review-admin',
        targetSystem: handoffTargetSystem,
      })
    ) {
      setLearningLoopImpactMessages((current) => ({
        ...current,
        [postLaunchReviewBundleKey]: '已提交后端复盘影响命令，等待资源刷新。',
      }));
      return;
    }

    const result = applyLearningLoopImpact({
      actor: 'review-admin',
      idea: activeWorkflowIdea,
      ideaRows,
      opportunity: activeWorkflowOpportunity,
      opportunityRows,
      review: effectiveLearningLoopReview,
      signalRows,
    });
    const updatedSignalCount = result.patch.signalRows.filter(
      (signal) => signal.sourceRef.id === effectiveLearningLoopReview.id,
    ).length;

    setIdeaRows(result.patch.ideaRows);
    setOpportunityRows(result.patch.opportunityRows);
    if (activeWorkflowOpportunity) {
      setSelectedOpportunityId(activeWorkflowOpportunity.id);
    }
    setSignalRows(result.patch.signalRows);
    setLearningLoopImpactMessages((current) => ({
      ...current,
      [postLaunchReviewBundleKey]: `已应用复盘影响：更新 Idea / Opportunity，并新增或更新 ${updatedSignalCount} 条机会扫描信号。`,
    }));
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleReviewKnowledgeIntakeSync = () => {
    if (
      runBackendWorkflowCommand({
        type: 'review_knowledge_intake_sync',
        actor: 'review-admin',
        ideaId: activeWorkflowIdea.id,
        targetSystem: handoffTargetSystem,
      })
    ) {
      return;
    }

    const now = new Date().toISOString();
    const result = applyReviewKnowledgeIntakeSync({
      actor: 'review-admin',
      channelId: selectedChannel.id,
      knowledgeIntakePackage: effectiveReviewKnowledgeIntakePackage,
      knowledgeInteractionRecords,
      now,
      opportunityId: activeWorkflowOpportunity?.id,
    });

    setKnowledgeInteractionRecords(result.patch.knowledgeInteractionRecords);
    enqueueOutboxItems(result.outboxItems);
    setLearningLoopImpactMessages((current) => ({
      ...current,
      [postLaunchReviewBundleKey]: result.idempotentReplay
        ? '复盘知识包同步请求已存在，已跳转到知识素材网关。'
        : `已提交复盘知识包同步请求：${effectiveReviewKnowledgeIntakePackage.id}`,
    }));
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent, { openPanel: false });
  };

  const handleSubmitProject = () => {
    if (
      runBackendWorkflowCommand({
        type: 'project_submit',
        ideaId: activeWorkflowIdea.id,
        actor: 'project-owner',
      })
    ) {
      return;
    }

    const result = applyProjectPackageSubmission({
      actor: 'project-owner',
      idea: activeWorkflowIdea,
      ideaRows,
      projectPackage,
      projectStatuses,
      qualityGate,
    });

    setProjectStatuses(result.patch.projectStatuses);
    setIdeaRows(result.patch.ideaRows);
    if (result.patch.projectStatuses[activeWorkflowIdea.id] === 'pending_approval') {
      setActiveIdeaLifecycleStatus('Project Draft Created');
    }
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleMintProjectApprovalToken = () => {
    const grantRequest = buildProjectApprovalGrantRequest({
      channelMembers: channelMemberRows,
      idea: activeWorkflowIdea,
      operation: 'project_approve',
      ttlMinutes: 30,
      workspaceId: cognitiveOsApiMode.workspaceId,
    });

    if (!grantRequest) {
      setProjectApprovalGrantMessages((current) => ({
        ...current,
        [projectApprovalGrantKey]: '当前频道没有可授权的频道管理员。',
      }));
      return;
    }

    if (!cognitiveOsResourceApi) {
      setProjectApprovalGrantMessages((current) => ({
        ...current,
        [projectApprovalGrantKey]: `本地模式使用模拟审批；正式后端会由 ${grantRequest.userId} 签发授权 token。`,
      }));
      return;
    }

    setProjectApprovalGrantMessages((current) => ({
      ...current,
      [projectApprovalGrantKey]: '正在请求频道管理员授权...',
    }));
    void cognitiveOsResourceApi
      .mintAdminApprovalToken(grantRequest)
      .then((grant) => {
        setProjectApprovalGrants((current) => ({
          ...current,
          [projectApprovalGrantKey]: grant,
        }));
        setProjectApprovalGrantMessages((current) => ({
          ...current,
          [projectApprovalGrantKey]: `${grant.actorId} 已授权 ${grant.operation}，有效至 ${grant.expiresAt}。`,
        }));
      })
      .catch(() => {
        setProjectApprovalGrantMessages((current) => ({
          ...current,
          [projectApprovalGrantKey]: '授权失败：请确认当前用户是频道管理员，或后端 identity 服务可用。',
        }));
      });
  };

  const handleApproveProject = () => {
    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      if (!projectApprovalGrant) {
        setProjectApprovalGrantMessages((current) => ({
          ...current,
          [projectApprovalGrantKey]: '请先获取频道管理员授权，再批准立项。',
        }));
        return;
      }

      void cognitiveOsCommandApi
        .runCommand({
          type: 'project_approve',
          ideaId: activeWorkflowIdea.id,
          actor: projectApprovalGrant.actorId,
          approvalToken: projectApprovalGrant.token,
          targetSystem: handoffTargetSystem,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          applyWorkflowEffects(response.effects);
          setProjectApprovalGrantMessages((current) => ({
            ...current,
            [projectApprovalGrantKey]: '已使用频道管理员授权批准立项。',
          }));
          setIsAiEventPanelOpen(true);
          setIsAiEventPanelDismissed(false);
        })
        .catch(() => {
          setProjectApprovalGrantMessages((current) => ({
            ...current,
            [projectApprovalGrantKey]: '审批失败：授权 token 可能过期或权限范围不匹配。',
          }));
        });
      return;
    }

    const result = applyProjectPackageApproval({
      actor: 'project-admin',
      idea: activeWorkflowIdea,
      ideaRows,
      projectPackage,
      projectStatuses,
      targetSystem: handoffTargetSystem,
    });

    setProjectStatuses(result.patch.projectStatuses);
    setIdeaRows(result.patch.ideaRows);
    if (result.patch.projectStatuses[activeWorkflowIdea.id] === 'approved') {
      setActiveIdeaLifecycleStatus('Approved Project');
    }
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleQueueConnectorJob = () => {
    const job = buildProjectManagementConnectorJob(connectorRequest);
    setConnectorJobs((current) => ({ ...current, [handoffStatusKey]: job }));
    setConnectorRequests((current) => ({ ...current, [handoffStatusKey]: connectorRequest }));
    persistBackendResourceMutation((api) => persistConnectorJobQueueResources(api, { job, request: connectorRequest }), {
      operation: '创建项目管理 Connector Job',
      resourceId: job.id,
      resourceTable: 'connector_requests/connector_jobs',
    });
  };

  const handleMarkConnectorConfigured = (targetSystem: ProjectManagementTargetSystem) => {
    const definition = connectorDefinitions.find((item) => item.targetSystem === targetSystem);
    if (!definition) {
      return;
    }

    const nextConfig: ProjectManagementConnectorConfig = {
      ...connectorConfigs[targetSystem],
      targetSystem,
      enabled: true,
      mode: 'live',
      configuredSecrets: definition.requiredSecrets,
      ownerRole: connectorConfigs[targetSystem]?.ownerRole ?? 'platform-admin',
      lastValidatedAt: new Date(0).toISOString(),
    };

    setConnectorConfigs((current) => ({
      ...current,
      [targetSystem]: nextConfig,
    }));
    persistBackendResourceMutation((api) => persistConnectorConfigResource(api, nextConfig), {
      operation: '标记 Connector 已配置',
      resourceId: targetSystem,
      resourceTable: 'connector_configs',
    });
  };

  const handleValidatePlaneConnector = () => {
    if (!cognitiveOsResourceApi) {
      handleMarkConnectorConfigured('plane');
      return;
    }

    void cognitiveOsResourceApi
      .validatePlaneConnector({})
      .then((validation) => {
        setPlaneValidationResult(validation);
        if (validation.status === 'ready') {
          const nextConfig: ProjectManagementConnectorConfig = {
            ...connectorConfigs.plane,
            configuredSecrets: ['PLANE_BASE_URL', 'PLANE_WORKSPACE_SLUG', 'PLANE_API_KEY'],
            enabled: true,
            lastValidatedAt: validation.checkedAt,
            mode: 'live',
            targetSystem: 'plane',
          };

          setConnectorConfigs((current) => ({
            ...current,
            plane: nextConfig,
          }));
          persistBackendResourceMutation((api) => persistConnectorConfigResource(api, nextConfig), {
            operation: '写入 Plane Connector 校验结果',
            resourceId: 'plane',
            resourceTable: 'connector_configs',
          });
        }
      })
      .catch((error: unknown) => {
        setPlaneValidationResult({
          targetSystem: 'plane',
          status: 'failed',
          checkedAt: new Date().toISOString(),
          missingFields: [],
          errorCode: 'FRONTEND_VALIDATE_ERROR',
          errorMessage: error instanceof Error ? error.message : 'Plane validation failed.',
        });
      });
  };

  const handleValidateJiraConnector = () => {
    const jiraSettings = buildJiraConnectorSettings(connectorConfigs.jira);
    const jiraSecretRefConfig = {
      apiTokenRef: jiraSettings.secretRefs.apiToken,
      authMode: jiraSettings.authMode,
      baseUrlRef: jiraSettings.secretRefs.baseUrl,
      bearerTokenRef: jiraSettings.secretRefs.bearerToken,
      cloudIdRef: jiraSettings.secretRefs.cloudId,
      deploymentKind: jiraSettings.deploymentKind,
      emailRef: jiraSettings.secretRefs.email,
      fieldMap: jiraSettings.fieldMap,
      issueTypeMap: jiraSettings.issueTypeMap,
      personalAccessTokenRef: jiraSettings.secretRefs.personalAccessToken,
      projectKeyRef: jiraSettings.secretRefs.projectKey,
      webhookSecretRef: jiraSettings.secretRefs.webhookSecret,
    };

    if (!cognitiveOsResourceApi) {
      handleMarkConnectorConfigured('jira');
      setJiraValidationResult({
        targetSystem: 'jira',
        deploymentKind: jiraSecretRefConfig.deploymentKind,
        status: 'not_configured',
        checkedAt: new Date().toISOString(),
        missingFields: [],
        errorCode: 'LOCAL_SECRET_RESOLVER_UNAVAILABLE',
        errorMessage: '本地模式只展示 Jira secret ref；真实校验需要后端 secret resolver。',
        repairActions: ['切换到后端模式连接 secret resolver 后重新校验 Jira。'],
      });
      return;
    }

    void cognitiveOsResourceApi
      .validateJiraConnector(jiraSecretRefConfig)
      .then((validation) => {
        setJiraValidationResult(validation);
        if (validation.status === 'ready') {
          const nextConfig: ProjectManagementConnectorConfig = {
            ...connectorConfigs.jira,
            configuredSecrets: [
              'JIRA_BASE_URL',
              'JIRA_PROJECT_KEY',
              'JIRA_EMAIL',
              'JIRA_API_TOKEN',
            ],
            enabled: true,
            jira: jiraSettings,
            lastValidatedAt: validation.checkedAt,
            mode: 'live',
            targetSystem: 'jira',
          };

          setConnectorConfigs((current) => ({
            ...current,
            jira: nextConfig,
          }));
          persistBackendResourceMutation((api) => persistConnectorConfigResource(api, nextConfig), {
            operation: '写入 Jira Connector 校验结果',
            resourceId: 'jira',
            resourceTable: 'connector_configs',
          });
        }
      })
      .catch((error: unknown) => {
        setJiraValidationResult({
          targetSystem: 'jira',
          deploymentKind: jiraSecretRefConfig.deploymentKind,
          status: 'failed',
          checkedAt: new Date().toISOString(),
          missingFields: [],
          errorCode: 'FRONTEND_VALIDATE_ERROR',
          errorMessage: error instanceof Error ? error.message : 'Jira validation failed.',
          repairActions: ['检查后端 /api/connectors/jira/validate 是否可访问后重试。'],
        });
      });
  };

  const handleUpdateJiraConnectorSettings = (jiraSettings: JiraConnectorSettings) => {
    const currentConfig = connectorConfigs.jira;
    const nextConfig: ProjectManagementConnectorConfig = {
      ...(currentConfig ?? {
        configuredSecrets: [],
        enabled: true,
        mode: 'mock' as const,
        ownerRole: 'platform-admin',
        targetSystem: 'jira' as const,
      }),
      configuredSecrets: configuredSecretsForJiraSettings(jiraSettings),
      enabled: true,
      jira: jiraSettings,
      targetSystem: 'jira',
    };

    setConnectorConfigs((current) => ({
      ...current,
      jira: nextConfig,
    }));
    persistBackendResourceMutation((api) => persistConnectorConfigResource(api, nextConfig), {
      operation: '更新 Jira Connector 字段映射',
      resourceId: 'jira',
      resourceTable: 'connector_configs',
    });
  };

  const handleSetConnectorMode = (
    targetSystem: ProjectManagementTargetSystem,
    mode: ProjectManagementConnectorConfig['mode'],
  ) => {
    const nextConfig: ProjectManagementConnectorConfig = {
      ...(connectorConfigs[targetSystem] ?? {
        targetSystem,
        enabled: true,
        configuredSecrets: [],
        ownerRole: 'platform-admin',
      }),
      mode,
    };

    setConnectorConfigs((current) => ({
      ...current,
      [targetSystem]: nextConfig,
    }));
    persistBackendResourceMutation((api) => persistConnectorConfigResource(api, nextConfig), {
      operation: '切换 Connector 模式',
      resourceId: targetSystem,
      resourceTable: 'connector_configs',
    });
  };

  const handleToggleConnectorEnabled = (targetSystem: ProjectManagementTargetSystem) => {
    const nextConfig: ProjectManagementConnectorConfig = {
      ...connectorConfigs[targetSystem],
      enabled: !connectorConfigs[targetSystem].enabled,
    };

    setConnectorConfigs((current) => ({
      ...current,
      [targetSystem]: nextConfig,
    }));
    persistBackendResourceMutation((api) => persistConnectorConfigResource(api, nextConfig), {
      operation: '启停 Connector',
      resourceId: targetSystem,
      resourceTable: 'connector_configs',
    });
  };

  const handleAgentModelRouteChange = (nextRoute: AgentModelRoute) => {
    setAgentModelRoutes((current) =>
      current.map((route) => (route.id === nextRoute.id || route.agentWorkload === nextRoute.agentWorkload ? nextRoute : route)),
    );

    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsResourceApi
        .upsertResource('agent_model_routes', nextRoute, nextRoute.id)
        .catch((error: unknown) => {
          addAuditEvent(
            createBackendResourceMutationFailureAuditEvent({
              actor: 'Cognitive OS Client',
              createdAt: new Date().toISOString(),
              error,
              operation: '更新 Agent 模型路由',
              resourceId: nextRoute.id,
              resourceTable: 'agent_model_routes',
            }),
            { openPanel: true },
          );
        });
    }
  };

  const upsertManagedAgentResource = (agent: ManagedAgentDefinition, operation: string) => {
    if (!cognitiveOsResourceApi || cognitiveOsApiMode.mode !== 'backend') {
      return;
    }

    void cognitiveOsResourceApi.upsertResource('managed_agents', agent, agent.id).catch((error: unknown) => {
      addAuditEvent(
        createBackendResourceMutationFailureAuditEvent({
          actor: 'Cognitive OS Client',
          createdAt: new Date().toISOString(),
          error,
          operation,
          resourceId: agent.id,
          resourceTable: 'managed_agents',
        }),
        { openPanel: true },
      );
    });
  };

  const deleteManagedAgentResource = (agentId: string) => {
    if (!cognitiveOsResourceApi || cognitiveOsApiMode.mode !== 'backend') {
      return;
    }

    void cognitiveOsResourceApi.deleteResource('managed_agents', agentId).catch((error: unknown) => {
      addAuditEvent(
        createBackendResourceMutationFailureAuditEvent({
          actor: 'Cognitive OS Client',
          createdAt: new Date().toISOString(),
          error,
          operation: '删除托管 Agent',
          resourceId: agentId,
          resourceTable: 'managed_agents',
        }),
        { openPanel: true },
      );
    });
  };

  const createManagedAgentId = (source: ManagedAgentDefinition['source'], name: string) =>
    `managed-agent-${source}-${createUiTemporalIdPart()}-${name.trim().toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'agent'}`;

  const handleCreateManagedAgent = (agent: Omit<ManagedAgentDefinition, 'id' | 'status'>) => {
    const createdAgent: ManagedAgentDefinition = {
      ...agent,
      id: createManagedAgentId(agent.source, agent.name),
      status: 'active',
    };
    setManagedAgents((current) => [createdAgent, ...current]);
    upsertManagedAgentResource(createdAgent, '创建托管 Agent');
  };

  const handleToggleManagedAgentStatus = (agentId: string) => {
    const currentAgent = managedAgents.find((agent) => agent.id === agentId);
    if (!currentAgent) {
      return;
    }

    const nextAgent: ManagedAgentDefinition = {
      ...currentAgent,
      status: currentAgent.status === 'active' ? 'paused' : 'active',
    };
    setManagedAgents((current) =>
      current.map((agent) => (agent.id === agentId ? nextAgent : agent)),
    );
    upsertManagedAgentResource(nextAgent, '更新托管 Agent 状态');
  };

  const handleRemoveManagedAgent = (agentId: string) => {
    setManagedAgents((current) => current.filter((agent) => agent.id !== agentId));
    deleteManagedAgentResource(agentId);
  };

  const handleAuditExport = (filters: AuditExportFilters = {}) => {
    if (cognitiveOsApiMode.mode === 'backend') {
      const endpoint = new URL(`${cognitiveOsApiMode.backendBaseUrl.replace(/\/+$/, '')}/api/workspaces/${encodeURIComponent(
        cognitiveOsApiMode.workspaceId,
      )}/audit/export`);
      if (filters.actor?.trim()) {
        endpoint.searchParams.set('actor', filters.actor.trim());
      }
      if (filters.action && filters.action !== 'all') {
        endpoint.searchParams.set('action', filters.action);
      }
      if (filters.targetType && filters.targetType !== 'all') {
        endpoint.searchParams.set('targetType', filters.targetType);
      }
      if (filters.from?.trim()) {
        endpoint.searchParams.set('from', filters.from.trim());
      }
      if (filters.to?.trim()) {
        endpoint.searchParams.set('to', filters.to.trim());
      }

      void fetch(endpoint)
        .then((response) => {
          if (!response.ok) {
            throw new Error(`Audit export failed: ${response.status}`);
          }

          return response.json() as Promise<{ events?: AuditEvent[] }>;
        })
        .then((payload) => {
          const filteredEvents = filterAuditEventsForExport(payload.events ?? [], filters);
          setAuditExportStatus(`最近导出 ${filteredEvents.length} 条审计事件 · backend audit/export`);
        })
        .catch((error: unknown) => {
          setAuditExportStatus(error instanceof Error ? error.message : '审计导出失败');
        });
      return;
    }

    const filteredEvents = filterAuditEventsForExport(auditEvents, filters);
    setAuditExportStatus(`最近导出 ${filteredEvents.length} 条审计事件 · localStorage mock`);
  };

  const upsertRoleBinding = (binding: EnterpriseRoleBinding) => {
    setRoleBindings((current) => [binding, ...current.filter((item) => item.id !== binding.id)]);

    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsResourceApi.upsertResource('role_bindings', binding, binding.id).catch(() => undefined);
    }
  };

  const handleCreateRoleBinding = (binding: EnterpriseRoleBinding) => {
    upsertRoleBinding(binding);
  };

  const handleAddExternalScannerRoleBinding = () => {
    const allowedActions: EnterprisePermissionAction[] = [
      'scanner.source_manage',
      'scanner.job_run',
      'scanner.result_ingest',
    ];
    const binding: EnterpriseRoleBinding = {
      allowedActions,
      id: `rb-external-scanner-${cognitiveOsApiMode.workspaceId}`,
      principalId: 'svc-external-scanner',
      principalType: 'service_account',
      role: 'external_service',
      scope: {
        id: cognitiveOsApiMode.workspaceId,
        type: 'workspace',
      },
      tenantId: 'tenant-acme',
      workspaceId: cognitiveOsApiMode.workspaceId,
      status: 'active',
    };

    upsertRoleBinding(binding);
  };

  const handleToggleRoleBindingStatus = (bindingId: string, status: RoleBindingStatus) => {
    const binding = roleBindings.find((item) => item.id === bindingId);
    if (!binding) {
      return;
    }
    const nextBinding: EnterpriseRoleBinding = {
      ...binding,
      status,
    };
    setRoleBindings((current) => current.map((item) => (item.id === bindingId ? nextBinding : item)));
    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsResourceApi.patchResource<EnterpriseRoleBinding>('role_bindings', bindingId, { status }).catch(() => undefined);
    }
  };

  const handleDeleteRoleBinding = (bindingId: string) => {
    setRoleBindings((current) => current.filter((item) => item.id !== bindingId));
    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsResourceApi.deleteResource('role_bindings', bindingId).catch(() => undefined);
    }
  };

  const handleResolveExternalSourcePolicy = (
    sourceId: string,
    decision: 'approve' | 'keep_blocked',
  ) => {
    const source = externalInformationSourceRows.find((item) => item.id === sourceId);
    if (!source) {
      return;
    }

    const patch: Partial<ExternalInformationSource> =
      decision === 'approve'
        ? {
            enabled: true,
            legalBasis: source.legalBasis ?? 'public_low_risk',
            robotsStatus: source.robotsStatus === 'disallowed' ? 'allowed' : (source.robotsStatus ?? 'allowed'),
            sourcePolicyGate: 'approved',
            sourcePolicyReason: '合规管理员确认授权、robots 与内容许可后批准扫描。',
          }
        : {
            enabled: false,
            sourcePolicyGate: 'blocked',
            sourcePolicyReason: source.sourcePolicyReason ?? '合规管理员保持阻断，等待授权或法务复核。',
          };

    const now = new Date().toISOString();
    const auditEvent: AuditEvent = {
      id: `audit-external-source-policy-${decision}-${sourceId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      action: decision === 'approve' ? 'external_source.policy_approved' : 'external_source.policy_blocked',
      actor: '合规管理员',
      targetId: sourceId,
      targetType: 'ExternalInformationSource',
      summary:
        decision === 'approve'
          ? `合规管理员批准 ${source.name} 进入外部扫描。`
          : `合规管理员保持 ${source.name} 阻断。`,
      createdAt: now,
      metadata: {
        sourcePolicyGate: patch.sourcePolicyGate,
        robotsStatus: patch.robotsStatus ?? source.robotsStatus,
      },
    };

    setExternalInformationSourceRows((current) =>
      current.map((item) => (item.id === sourceId ? { ...item, ...patch } : item)),
    );
    addAuditEvent(auditEvent, { openPanel: false });

    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsResourceApi
        .patchResource<ExternalInformationSource>('external_information_sources', sourceId, patch)
        .catch(() => undefined);
      void cognitiveOsResourceApi.upsertResource('audit_events', auditEvent, auditEvent.id).catch(() => undefined);
    }
  };

  const handleAgentModelRouteDryRun = (routeId: string) => {
    const route = agentModelRoutes.find((item) => item.id === routeId || item.agentWorkload === routeId);
    if (!route) {
      return;
    }

    const applyResult = (result: AgentModelDryRunResult) => {
      setAgentModelDryRunResults((current) => ({
        ...current,
        [route.id]: result,
      }));
    };

    if (cognitiveOsResourceApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsResourceApi
        .dryRunAgentModelRoute({
          actor: 'platform-admin',
          workload: route.agentWorkload,
        })
        .then(applyResult)
        .catch((error: unknown) => {
          applyResult({
            checkedAt: new Date().toISOString(),
            errorCode: 'FRONTEND_AGENT_MODEL_DRY_RUN_FAILED',
            errorMessage: error instanceof Error ? error.message : 'Agent model dry-run failed.',
            missingFields: [],
            status: 'failed',
            workload: route.agentWorkload,
          });
        });
      return;
    }

    void dryRunAgentModelRoute({
      credentials: serviceCredentials,
      now: new Date().toISOString(),
      providers: agentModelProviders,
      request: {
        actor: 'platform-admin',
        workload: route.agentWorkload,
      },
      routes: agentModelRoutes,
    }).then(applyResult);
  };

  const handleWorkOrderTransition = (
    workOrderId: string,
    transition: 'approve' | 'start' | 'complete',
    actor: string,
  ) => {
    if (
      runBackendWorkflowCommand({
        type: 'work_order_transition',
        ideaId: activeWorkflowIdea.id,
        workOrderId,
        transition,
        actor,
      })
    ) {
      return;
    }

    const workOrder = productionWorkOrders.find((item) => item.id === workOrderId);
    if (!workOrder) {
      return;
    }

    const result = applyProductionWorkOrderTransition({
      actor,
      transition,
      workOrder,
      workOrderOverrides,
    });

    setWorkOrderOverrides(result.patch.workOrderOverrides);
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const resolveConnectorRequest = (jobKey: string) => {
    if (jobKey === handoffStatusKey) {
      return connectorRequest;
    }

    return connectorRequests[jobKey];
  };

  const handleRunConnectorJob = (jobKey: string) => {
    const job = connectorJobs[jobKey];
    const request = resolveConnectorRequest(jobKey);
    if (!job || !request) {
      return;
    }

    if (cognitiveOsCommandApi) {
      void cognitiveOsCommandApi
        .runConnectorJob(job.id, {
          actor: 'connector-worker',
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setIsAiEventPanelOpen(true);
          setIsAiEventPanelDismissed(false);
        })
        .catch(() => undefined);
      return;
    }

    const readiness = connectorReadinessByTarget[request.targetSystem];
    const result = runProjectManagementConnectorJob(job, request, 'connector-worker', {
      connectorReadiness: readiness.canRunLive ? readiness : undefined,
    });
    setConnectorJobs((current) => ({ ...current, [jobKey]: result.item }));
    if (result.item.status === 'succeeded') {
      setHandoffStatuses((current) => ({ ...current, [jobKey]: 'sent' }));
      if (jobKey === handoffStatusKey) {
        setActiveIdeaLifecycleStatus('In Production');
      }
    }
    addAuditEvent(result.auditEvent);
  };

  const handleFailConnectorJob = (jobKey: string) => {
    const job = connectorJobs[jobKey];
    const request = resolveConnectorRequest(jobKey);
    if (!job || !request) {
      return;
    }

    const result = runProjectManagementConnectorJob(job, request, 'connector-worker', {
      outcome: 'transient_error',
    });
    setConnectorJobs((current) => ({ ...current, [jobKey]: result.item }));
    addAuditEvent(result.auditEvent);
  };

  const handleRetryConnectorJob = (jobKey: string) => {
    const job = connectorJobs[jobKey];
    if (!job) {
      return;
    }

    const result = retryProjectManagementConnectorJob(job, 'connector-worker', {
      reason: job.status === 'dead_letter' || job.status === 'blocked' ? '人工重放连接器作业' : undefined,
    });
    setConnectorJobs((current) => ({ ...current, [jobKey]: result.item }));
    addAuditEvent(result.auditEvent);
  };

  const handleConnectorRemediationAction = (
    jobId: string,
    mode: ConnectorRemediationActionOptions['mode'],
    reason?: string,
  ) => {
    const jobEntry = Object.entries(connectorJobs).find(([, job]) => job.id === jobId);
    if (!jobEntry) {
      return;
    }

    const [jobKey, job] = jobEntry;
    const normalizedReason = reason ?? job.lastErrorMessage ?? job.lastErrorCode ?? '连接器故障处置';

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsCommandApi
        .applyConnectorRemediation(job.id, {
          actor: 'operations-admin',
          mode,
          reason: normalizedReason,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setIsAiEventPanelOpen(false);
          setIsAiEventPanelDismissed(true);
        })
        .catch(() => undefined);
      return;
    }

    const result = applyConnectorRemediationAction(job, {
      actor: 'operations-admin',
      mode,
      now: new Date().toISOString(),
      reason: normalizedReason,
    });

    setConnectorRemediationRecords((current) => [result.record, ...current].slice(0, 12));
    if (result.job) {
      setConnectorJobs((current) => ({ ...current, [jobKey]: result.job! }));
    }
    setAuditEvents((current) => [...result.auditEvents, ...current].slice(0, 8));
  };

  const handleReceiveProjectManagementStatusCallback = () => {
    const now = new Date().toISOString();
    const compactNow = now.replace(/[^a-zA-Z0-9_-]/g, '-');
    const callback: ProjectManagementStatusCallback = {
      id: `pm-status-${projectPackage.packageId}-${handoffTargetSystem}-${compactNow}`,
      targetSystem: handoffTargetSystem,
      projectPackageId: projectPackage.packageId,
      externalProjectId: connectorReceipt?.externalProjectId ?? `${handoffTargetSystem}-${projectPackage.packageId}`,
      status: 'needs_review',
      summary: `${handoffTargetSystem} 项目已完成上线任务，等待复盘。`,
      occurredAt: now,
      externalItemStatuses: productionWorkOrders.map((workOrder) => ({
        externalKey: workOrder.taskId,
        externalId: connectorReceipt?.externalItemIds.find((item) => item.externalKey === workOrder.taskId)?.externalId,
        status: 'done',
      })),
      externalDocumentIds: projectHandoff.documents.map((document) => ({
        externalKey: document.externalKey,
        externalId:
          connectorReceipt?.externalDocumentIds.find((item) => item.externalKey === document.externalKey)?.externalId ??
          `${handoffTargetSystem}-${document.externalKey}`,
      })),
    };

    if (
      runBackendWorkflowCommand({
        type: 'project_management_status_callback',
        actor: 'project-management-webhook',
        callback,
      })
    ) {
      return;
    }

    const result = applyProjectManagementStatusCallback({
      actor: 'project-management-webhook',
      callback,
      connectorJobs,
      connectorRequests: {
        ...connectorRequests,
        [handoffStatusKey]: connectorRequest,
      },
      handoffStatuses,
      ideaRows,
      productionWorkOrders,
      projectPackage,
      workOrderOverrides,
    });

    setConnectorJobs(result.patch.connectorJobs);
    setHandoffStatuses(result.patch.handoffStatuses);
    setIdeaRows(result.patch.ideaRows);
    setWorkOrderOverrides(result.patch.workOrderOverrides);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleOpenOpportunityLifecycleView = (view: OpportunityLifecycleTargetView) => {
    openWorkspaceView(view, {
      preserveOrganizationScope: true,
    });
    if (view === 'channels') {
      setActiveChannelSmartLink('summary');
    }
  };

  const handleAdvanceOpportunityLifecycle = () => {
    const nextAction = opportunityLifecycleSpine.nextAction.key;

    if (nextAction === 'open_insight') {
      handleOpenOpportunityLifecycleView('channels');
      return;
    }

    if (nextAction === 'assign_owner') {
      const defaultOwnerMemberId =
        activeIdeaOwnerCandidates.find((candidate) => candidate.name === activeWorkflowIdea.ownerName)?.id ??
        activeIdeaOwnerCandidates[0]?.id;

      if (defaultOwnerMemberId) {
        handleAssignIdeaOwner(defaultOwnerMemberId);
      }
      openWorkspaceView('ideas', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'complete_research') {
      handleCompleteIdeaResearch();
      return;
    }

    if (nextAction === 'submit_project_package') {
      handleSubmitProject();
      return;
    }

    if (nextAction === 'approve_project_package') {
      handleApproveProject();
      return;
    }

    if (nextAction === 'queue_handoff') {
      handleQueueConnectorJob();
      openWorkspaceView('pipeline', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'run_handoff') {
      handleRunConnectorJob(handoffStatusKey);
      openWorkspaceView('pipeline', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'retry_handoff') {
      handleRetryConnectorJob(handoffStatusKey);
      openWorkspaceView('pipeline', { preserveOrganizationScope: true });
      return;
    }

    const approvalWorkOrder = productionWorkOrders.find((workOrder) => workOrder.status === 'awaiting_human');
    const readyWorkOrder = productionWorkOrders.find((workOrder) => workOrder.status === 'ready');
    const runningWorkOrder = productionWorkOrders.find((workOrder) => workOrder.status === 'running');

    if (nextAction === 'approve_work_order' && approvalWorkOrder) {
      handleWorkOrderTransition(approvalWorkOrder.id, 'approve', 'project-admin');
      openWorkspaceView('workOrders', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'start_work_order' && readyWorkOrder) {
      handleWorkOrderTransition(readyWorkOrder.id, 'start', 'ai-worker');
      openWorkspaceView('workOrders', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'complete_work_order' && runningWorkOrder) {
      handleWorkOrderTransition(runningWorkOrder.id, 'complete', 'ai-worker');
      openWorkspaceView('workOrders', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'refresh_review') {
      handleRefreshPostLaunchReview();
      openWorkspaceView('review', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'sync_review_knowledge') {
      const readyEntry = workOrderLearningEntries.find((entry) => entry.syncStatus === 'ready_to_sync');
      if (readyEntry) {
        handleLearningSync(readyEntry.id);
        return;
      }
      openWorkspaceView('knowledge', { preserveOrganizationScope: true });
      return;
    }

    handleOpenOpportunityLifecycleView(opportunityLifecycleSpine.nextAction.targetView);
  };

  const handleOutboxTransition = (
    itemId: string,
    transition: WorkflowOutboxTransition,
    errorMessage?: string,
  ) => {
    setWorkflowOutboxItems((current) =>
      current.map((item) =>
        item.id === itemId
          ? transitionWorkflowOutboxItem(item, transition, new Date().toISOString(), errorMessage)
          : item,
      ),
    );
  };

  const handleRunOutboxWorkerBatch = () => {
    const result = runWorkflowOutboxWorkerBatch(workflowOutboxItems, {
      now: new Date().toISOString(),
    });

    setWorkflowOutboxItems(result.items);
    setWorkflowOutboxWorkerRuns((current) => [result.run, ...current].slice(0, 8));
  };

  const appendBackendWorkerCycle = (cycle: BackendWorkerCycleRun) => {
    setBackendWorkerCycles((current) => [cycle, ...current.filter((item) => item.id !== cycle.id)].slice(0, 12));
  };

  const handleRunBackendWorkerCycle = () => {
    const now = new Date().toISOString();
    const triggeredBy = cognitiveOsCommandApi ? 'worker-console' : 'local-worker-console';

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      void cognitiveOsCommandApi
        .runBackendWorkerCycle({
          triggeredBy,
          workspaceIds: [cognitiveOsApiMode.workspaceId],
        })
        .then(async (cycle) => {
          let snapshot = await cognitiveOsApi.loadSnapshot();
          if (cognitiveOsResourceApi) {
            try {
              const backendResources = await loadBackendResourceHydrationInput(cognitiveOsResourceApi);
              snapshot = hydrateSnapshotWithBackendResources(snapshot, backendResources);
              setBackendInnovationOperations(backendResources.innovationOperations);
              setBackendWorkerOperationsOverview(backendResources.workerOperations?.overview);
            } catch {
              setBackendInnovationOperations(undefined);
              setBackendWorkerOperationsOverview(undefined);
            }
          }
          applySnapshotToState(snapshot);
          appendBackendWorkerCycle(cycle);
        })
        .catch(() => undefined);
      return;
    }

    const outboxResult = runWorkflowOutboxWorkerBatch(workflowOutboxItems, {
      now,
      triggeredBy,
    });
    const cycle: BackendWorkerCycleRun = {
      id: `local-backend-worker-cycle-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      triggeredBy,
      startedAt: now,
      completedAt: now,
      workspaceCount: 1,
      outboxProcessedCount: outboxResult.processedCount,
      connectorProcessedCount: 0,
      connectorSucceededCount: 0,
      connectorFailedCount: 0,
      workspaceResults: [
        {
          workspaceId: cognitiveOsApiMode.workspaceId,
          outboxProcessedCount: outboxResult.processedCount,
          connectorProcessedCount: 0,
          connectorSucceededCount: 0,
          connectorFailedCount: 0,
        },
      ],
    };

    setWorkflowOutboxItems(outboxResult.items);
    setWorkflowOutboxWorkerRuns((current) => [outboxResult.run, ...current].slice(0, 8));
    appendBackendWorkerCycle(cycle);
  };

  const buildCurrentSnapshot = (): CognitiveOsSnapshot => ({
    schemaVersion: initialSnapshot.schemaVersion,
    persistedAt: new Date().toISOString(),
    uiState: {
      activeView,
      selectedChannelId,
      selectedIdeaId,
      activeChannelTab,
      activeChannelLifecycleStage,
      activeChannelSmartLink,
      handoffTargetSystem,
    },
    channels: channelRows,
    channelSections,
    channelThreads,
    channelDiscussions,
    channelPinnedItems,
    channelCanvases,
    channelCanvasBlocks,
    channelLists,
    channelListItems,
    channelHuddleNotes,
    channelMembers: channelMemberRows,
    channelMessages: channelMessageRows,
    topics: topicRows,
    cognitiveDiffs: cognitiveDiffRows,
    externalInformationSources: externalInformationSourceRows,
    externalScannerJobs: externalScannerJobRows,
    externalInformationScanRuns: externalInformationScanRunRows,
    actions,
    signals: signalRows,
    opportunities: opportunityRows,
    ideas: ideaRows,
    knowledgeInteractionRecords,
    knowledgeCandidates,
    userChannelPreferences,
    projectStatuses,
    handoffStatuses,
    workOrderOverrides,
    learningEntryOverrides,
    promotedReviewActionIds,
    channelKnowledgePacketStatuses,
    channelIdeaCandidateStatuses,
    channelIdeaCandidateFeedbackCounts,
    ideaResearchDossierStatuses,
    connectorConfigs,
    connectorJobs,
    connectorRequests,
    connectorRemediationRecords,
    agentModelProviders,
    agentModelRoutes,
    managedAgents,
    serviceCredentials,
    roleBindings,
    backendWorkerCycles,
    backendResourceMutationReceipts,
    agentRuntimeRuns,
    workflowOutboxItems,
    workflowOutboxWorkerRuns,
    connectorWorkerRuns,
    auditEvents,
  });

  const signalHubSearchVisibleChannelIds = Array.from(
    new Set(
      channelRows
        .filter((channel) => {
          const preference = userChannelPreferences[channel.id];

          return channel.id === selectedChannel.id || preference?.isJoined || preference?.isFollowed;
        })
        .map((channel) => channel.id),
    ),
  );
  const signalHubSearchIndex = buildSignalHubSearchIndex(buildCurrentSnapshot(), {
    visibleChannelIds: signalHubSearchVisibleChannelIds,
  });

  const resolveGovernanceApprovalActor = (item: WorkflowOutboxItem) => {
    const channelId =
      getRecordText(item.payload, 'channelId') ??
      (item.sourceType === 'ActionItem' ? selectedChannel.id : undefined);
    return (
      channelMemberRows.find((member) => member.channelId === channelId && member.isAdmin) ??
      channelMemberRows.find((member) => member.channelId === channelId && member.kind === 'human')
    );
  };

  const handleGovernanceApprovalDecision = async (
    outboxItemId: string,
    decision: GovernanceApprovalDecision,
    rejectionReason?: string,
  ) => {
    const item = workflowOutboxItems.find((candidate) => candidate.id === outboxItemId);

    if (!item) {
      return;
    }

    const actor = resolveGovernanceApprovalActor(item);
    if (!actor) {
      return;
    }

    const normalizedRejectionReason = rejectionReason?.trim();
    if (decision === 'reject' && !normalizedRejectionReason) {
      return;
    }

    if (cognitiveOsCommandApi && cognitiveOsApiMode.mode === 'backend') {
      try {
        const response = await cognitiveOsCommandApi.decideGovernanceApproval(outboxItemId, {
          actorId: actor.id,
          decision,
          rejectionReason: normalizedRejectionReason,
        });
        applySnapshotToState(response.snapshot);
      } catch {
        return;
      }
      return;
    }

    try {
      const result = applyGovernanceApprovalDecision({
        actorId: actor.id,
        decision,
        now: new Date().toISOString(),
        outboxItemId,
        rejectionReason: normalizedRejectionReason,
        snapshot: buildCurrentSnapshot(),
      });
      applySnapshotToState(result.snapshot);
    } catch {
      return;
    }
  };

  const renderChannelNavigationNode = (node: ChannelNavigationNode, depth = 0): ReactNode => (
    <div className="channel-tree-node" key={node.id}>
      <button
        className={[
          selectedChannelId === node.channelId ? 'channel-tree-leaf selected' : 'channel-tree-leaf',
          depth > 0 ? 'child' : undefined,
          `depth-${Math.min(depth, 2)}`,
        ]
          .filter(Boolean)
          .join(' ')}
        onClick={() => node.channelId && handleChannelSelect(node.channelId)}
        type="button"
      >
        <span>{node.label}</span>
      </button>
      {node.children && node.children.length > 0 && (
        <div className="channel-tree-children nested">
          {node.children.map((childNode) => renderChannelNavigationNode(childNode, depth + 1))}
        </div>
      )}
    </div>
  );

  return (
    <div className="app-shell">
      <aside className="product-rail" aria-label="NexaOS 应用切换">
        <div className="product-rail-brand">
          <strong>NX</strong>
          <span>NexaOS</span>
        </div>
        <button className="product-rail-item active" type="button" aria-label="SignalHub">
          SH
        </button>
        <button className="product-rail-item" type="button" aria-label="OntoCore">
          OC
        </button>
        <button className="product-rail-item" type="button" aria-label="DeliveryHub">
          DH
        </button>
        <button className="product-rail-item" type="button" aria-label="管理后台">
          ADM
        </button>
      </aside>
      <aside className="sidebar" aria-label="主导航">
        <div className="brand">
          <div className="brand-mark">
            <BrainCircuit size={22} aria-hidden="true" />
          </div>
          <div>
            <strong>SignalHub</strong>
            <span>NexaOS · 信号到机会</span>
          </div>
        </div>

        <section className="sidebar-section primary-nav-section">
          <div className="section-label">主导航</div>
          <nav className="nav-list">
            {topPrimaryNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  className={activePrimaryWorkspace === item.key ? 'nav-item active' : 'nav-item'}
                  key={item.key}
                  onClick={() => handlePrimaryWorkspaceSelect(item.key)}
                  title={item.description}
                  type="button"
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </section>

        {activePrimaryWorkspace === 'channels' && (
          <section className="sidebar-section channel-tree-section">
            <div className="section-label">频道</div>
            <nav className="channel-tree" aria-label="频道树状导航">
              {(['domain', 'department'] as const).map((groupKey) => {
                const group = channelNavigationGroupDefinitions.find((item) => item.key === groupKey);
                const nodes = channelNavigationTree[groupKey];

                if (!group) {
                  return null;
                }

                const Icon = channelNavigationIconByKey[group.key];
                const isExpanded = channelTreeExpansion[groupKey];

                return (
                  <div className="channel-tree-group" key={group.key}>
                    <button
                      aria-expanded={isExpanded}
                      className={channelNavigationGroup === group.key ? 'channel-tree-branch active' : 'channel-tree-branch'}
                      onClick={() => handleToggleChannelTreeBranch(groupKey)}
                      title={group.description}
                      type="button"
                    >
                      <ChevronDown className={isExpanded ? 'tree-chevron expanded' : 'tree-chevron'} size={14} aria-hidden="true" />
                      <Icon size={15} aria-hidden="true" />
                      <span>{group.label}</span>
                    </button>
                    {isExpanded && (
                      <div className="channel-tree-children">
                        {nodes.map((node) => renderChannelNavigationNode(node))}
                      </div>
                    )}
                  </div>
                );
              })}
              <button
                className={channelNavigationGroup === 'management' ? 'channel-tree-branch active' : 'channel-tree-branch'}
                onClick={() => openWorkspaceView('channelManagement')}
                type="button"
              >
                <Cog size={15} aria-hidden="true" />
                <span>频道管理</span>
              </button>
            </nav>
          </section>
        )}
        {settingsNavItem &&
          (() => {
            const SettingsIcon = settingsNavItem.icon;

            return (
              <section className="sidebar-section sidebar-bottom">
                <button
                  className={activePrimaryWorkspace === 'settings' ? 'nav-item active' : 'nav-item'}
                  onClick={() => handlePrimaryWorkspaceSelect('settings')}
                  title={settingsNavItem.description}
                  type="button"
                >
                  <SettingsIcon size={18} aria-hidden="true" />
                  <span>{settingsNavItem.label}</span>
                </button>
              </section>
            );
          })()}
      </aside>

      <main className="workspace">
        <Header
          activeView={activeView}
          activeWorkspaceLabel={activeWorkspaceLabel}
          aiEventCount={aiEventPanelState.triggerCount}
          selectedChannel={selectedChannel}
          selectedIdea={activeWorkflowIdea}
          onOpenAiEvents={() => {
            setIsAiEventPanelOpen(true);
            setIsAiEventPanelDismissed(false);
          }}
          onPrepareProject={() => openWorkspaceView('package', { preserveOrganizationScope: activeView !== 'channels' })}
        />
        {activePrimaryWorkspace === 'channels' && !isChannelManagementView && (
          <ChannelWorkspaceTabs
            activeTab={activeChannelTabForView}
            activeLifecycleStage={activeChannelLifecycleStage}
            smartLinks={channelWorkspace.smartLinks}
            workspace={channelWorkspace}
            onSelectTab={handleChannelTabSelect}
          />
        )}
        {shouldShowOpportunityLifecycleSpine && (
          <OpportunityLifecycleSpineBanner
            spine={opportunityLifecycleSpine}
            onAdvance={handleAdvanceOpportunityLifecycle}
            onOpenStep={(view) => handleOpenOpportunityLifecycleView(view)}
          />
        )}
        {activeView === 'inbox' && (
          <SignalHubInboxView
            activeFilter={signalHubInboxFilter}
            handledItemIds={handledSignalHubInboxItemIds}
            items={signalHubInboxItems}
            onFilterChange={setSignalHubInboxFilter}
            onMarkHandled={(itemId) => {
              setHandledSignalHubInboxItemIds((current) =>
                current.includes(itemId) ? current : [...current, itemId],
              );
            }}
          />
        )}
        {activeView === 'search' && (
          <SignalHubSearchView
            index={signalHubSearchIndex}
            onCreateListItemFromResult={handleCreateListItemFromSearchResult}
            onCreateOpportunityFromResult={handleCreateOpportunityFromSearchResult}
            onInsertResultToDocument={handleInsertSearchResultToDocument}
          />
        )}
        {activeView === 'channelManagement' && (
          <ChannelManagementView
            archiveCandidates={channelArchiveCandidates}
            channels={channelRows}
            members={channelMemberRows}
            userChannelPreferences={userChannelPreferences}
            onArchiveChannel={handleArchiveManagedChannel}
            onArchiveInactiveChannels={handleArchiveInactiveManagedChannels}
            onCreateChannel={handleCreateManagedChannel}
            onJoinChannel={handleJoinChannel}
            onOpenChannel={handleChannelSelect}
            onRestoreChannel={handleRestoreManagedChannel}
            onToggleFollowChannel={handleToggleFollowChannel}
          />
        )}
        {activeView === 'channels' && (
          <ChannelsView
            activeTab={activeChannelTab}
            activeLifecycleStage={activeChannelLifecycleStage}
            activeSmartLink={activeChannelSmartLink}
            actions={actions}
            ideaCandidate={channelIdeaCandidate}
            knowledgeCandidates={knowledgeCandidates}
            knowledgePacket={channelKnowledgePacket}
            externalScanDigest={channelExternalScanDigest}
            externalScannerJobs={channelExternalScannerJobs}
            externalSources={channelExternalSources}
            governancePolicy={channelGovernancePolicy}
            huddleNotes={channelWorkspace.huddleNotes}
            ideaCandidateFeedbackCounts={
              channelIdeaCandidateFeedbackCounts[channelIdeaCandidate.id] ?? emptyIdeaCandidateFeedbackCounts
            }
            learningReview={learningLoopReview}
            attentionItems={channelAttentionRail}
            managedAgents={managedAgents}
            signalLinkedChannelMessageIds={signalLinkedChannelMessageIds}
            key={channelWorkspace.channel.id}
            currentActorId={channelActor?.id ?? ''}
            setActiveSmartLink={handleChannelSmartLinkChange}
            summary={channelSummary}
            workspace={channelWorkspace}
            onAddAiRole={handleAddChannelAiRole}
            onCreateCanvas={handleCreateChannelCanvas}
            onCreateCanvasBlockFromDiscussion={handleCreateCanvasBlockFromDiscussion}
            onCreateCanvasBlockFromMessage={handleCreateCanvasBlockFromMessage}
            onCreateDailyDiff={handleCreateChannelDailyDiff}
            onCreateDiscussion={handleCreateChannelDiscussion}
            onCreateExperimentListItem={handleCreateExperimentListItemFromMessage}
            onCreateExternalSource={handleCreateChannelExternalSource}
            onCreateHuddleNote={handleCreateHuddleNote}
            onCreateCanvasBlock={handleCreateChannelCanvasBlock}
            onCreateList={handleCreateChannelList}
            onCreateListItem={handleCreateChannelListItem}
            onCopyCanvas={handleCopyChannelCanvas}
            onDeleteCanvas={handleDeleteChannelCanvas}
            onDeleteCanvasBlock={handleDeleteChannelCanvasBlock}
            onDeleteListItem={handleDeleteChannelListItem}
            onCreateThread={handleCreateChannelThread}
            onDecideInvitation={handleDecideChannelInvitation}
            onExecuteWorkflowCommand={handleExecuteChannelWorkflowCommand}
            onInviteMember={handleInviteChannelMember}
            onMarkMessageAsSignal={handleMarkChannelMessageAsSignal}
            onPinMessage={handlePinChannelMessage}
            onQueueExternalScanJob={handleQueueChannelExternalScanJob}
            onReadThread={handleMarkChannelThreadRead}
            onGenerateHuddleListItems={handleGenerateHuddleListItems}
            onGenerateHuddleOpportunityDraft={handleGenerateHuddleOpportunityDraft}
            onPromoteApprovedActionToIdea={handlePromoteApprovedActionToIdea}
            onPromoteDailyDiffAction={handlePromoteDailyDiffAction}
            onQueueWorkflowTemplate={handleQueueWorkflowTemplateIntent}
            onRemoveMember={handleRemoveChannelMember}
            onSelectTab={handleChannelTabSelect}
            onReviewIdeaCandidate={handleChannelIdeaCandidateReview}
            onReviewKnowledgePacket={handleChannelKnowledgePacketReview}
            onSendMessage={handleChannelMessageSend}
            onRecordIdeaCandidateFeedback={handleIdeaCandidateFeedback}
            onToggleMessageReaction={handleToggleChannelMessageReaction}
            onToggleMessageLater={(message) => handleToggleChannelMessageUserFlag(message, 'laterByUserIds')}
            onToggleMessageSaved={(message) => handleToggleChannelMessageUserFlag(message, 'savedByUserIds')}
            onUpdateCanvas={handleUpdateChannelCanvas}
            onUpdateCanvasBlock={handleUpdateChannelCanvasBlock}
            onUpdateList={handleUpdateChannelList}
            onUpdateListItem={handleUpdateChannelListItem}
            onUpdateMemberRole={handleUpdateChannelMemberRole}
            pendingCanvasFocusCanvasId={pendingChannelCanvasFocusCanvasId}
            pendingListFocusItemId={pendingChannelListFocusItemId}
            workflowTemplates={workflowTemplateRegistry}
            onCanvasFocusSettled={(canvasId) => {
              setPendingChannelCanvasFocusCanvasId((current) => (current === canvasId ? undefined : current));
            }}
            onListFocusSettled={(itemId) => {
              setPendingChannelListFocusItemId((current) => (current === itemId ? undefined : current));
            }}
            showTabbar={false}
          />
        )}
        {activeView === 'diff' && <DailyDiffView diffs={cognitiveDiffRows} />}
        {activeView === 'radar' && (
          <OpportunityRadarView
            channels={channelRows}
            organizationScope={organizationScope}
            organizationScopeLabel={organizationScopeLabel}
            rows={opportunityRadarRows}
            selectedRow={selectedOpportunityRow}
            signalInboxRows={opportunitySignalInboxRows}
            userChannelPreferences={userChannelPreferences}
            onArchive={handleArchiveOpportunity}
            onAssignOwner={handleAssignOpportunityOwner}
            onCreateOpportunityFromSignal={handleCreateOpportunityFromSignal}
            onCreateIdea={handleCreateIdeaFromOpportunity}
            onDismiss={handleDismissOpportunity}
            onJoinChannel={handleJoinChannel}
            onOrganizationScopeChange={handleOrganizationScopeChange}
            onRequestResearch={handleRequestOpportunityResearch}
            onSelectOpportunity={setSelectedOpportunityId}
            onToggleFollowChannel={handleToggleFollowChannel}
            onTogglePinChannel={handleTogglePinChannel}
          />
        )}
        {activeView === 'actions' && (
          <ActionQueueView
            actions={visibleActions}
            cognitiveDiffs={cognitiveDiffRows}
            riskFilter={riskFilter}
            setRiskFilter={setRiskFilter}
            onDecision={handleActionDecision}
            onPromoteToIdea={handlePromoteApprovedActionToIdea}
          />
        )}
        {activeView === 'ideas' && channelScopedIdeas.length === 0 && (
          <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="Idea 池" />
        )}
        {activeView === 'ideas' && channelScopedIdeas.length > 0 && (
          <IdeaCenterView
            channels={channelRows}
            ideas={channelScopedIdeas}
            agentRuntimeRuns={agentRuntimeRuns}
            organizationScope={selectedChannelScope}
            organizationScopeLabel={selectedChannel.name}
            connectorReceipt={connectorReceipt}
            handoffOperationTimeline={handoffOperationTimeline}
            handoffPayload={projectHandoff}
            handoffTargetSystem={handoffTargetSystem}
            ideaDetail={ideaDetailView}
            postLaunchAnalysis={effectivePostLaunchAnalysis}
            productionStatusRecord={effectiveProductionStatusRecord}
            researchDossier={ideaResearchDossier}
            readiness={readiness}
            reviewKnowledgeIntakePackage={effectiveReviewKnowledgeIntakePackage}
            reviewSession={effectivePostLaunchReviewSession}
            selectedIdea={activeWorkflowIdea}
            selectedIdeaId={activeWorkflowIdea.id}
            userChannelPreferences={userChannelPreferences}
            ownerCandidates={activeIdeaOwnerCandidates}
            onAssignOwner={handleAssignIdeaOwner}
            onAcceptResearchArtifact={handleAcceptAgentResearchArtifact}
            onCompleteResearch={handleCompleteIdeaResearch}
            onExtractIdeaMessage={handleIdeaDiscussionMessageExtraction}
            onJoinChannel={handleJoinChannel}
            onOpenPackage={() => openWorkspaceView('package', { preserveOrganizationScope: true })}
            onOrganizationScopeChange={handleOrganizationScopeChange}
            onQueueArtifactQualityRemediation={handleQueueAgentArtifactQualityRemediation}
            onQueueExperimentAction={handleQueueValidationExperimentAction}
            onQueueResearchTaskAction={handleQueueResearchPlaybookTaskAction}
            onRunAiResearch={handleRunIdeaAgentResearch}
            onSendIdeaMessage={handleIdeaDiscussionMessageSend}
            onToggleFollowChannel={handleToggleFollowChannel}
            onTogglePinChannel={handleTogglePinChannel}
            setSelectedIdeaId={setSelectedIdeaId}
            showScopeBar={false}
          />
        )}
        {activeView === 'knowledge' && (
          <KnowledgeSyncView
            candidates={isChannelPrimaryWorkspace ? channelScopedKnowledgeCandidates : organizationScopedKnowledgeCandidates}
            channels={channelRows}
            knowledgeInteractions={knowledgeInteractionInboxRows}
            learningEntries={workOrderLearningEntries}
            learningSummary={workOrderLearningSummary}
            demoToolsEnabled={cognitiveOsDemoToolsEnabled}
            organizationScope={isChannelPrimaryWorkspace ? selectedChannelScope : organizationScope}
            organizationScopeLabel={isChannelPrimaryWorkspace ? selectedChannel.name : organizationScopeLabel}
            userChannelPreferences={userChannelPreferences}
            onJoinChannel={handleJoinChannel}
            onLearningSync={handleLearningSync}
            onOrganizationScopeChange={handleOrganizationScopeChange}
            onReview={handleKnowledgeReview}
            onSimulateKnowledgeCallback={handleSimulateKnowledgePlatformCallback}
            onToggleFollowChannel={handleToggleFollowChannel}
            onTogglePinChannel={handleTogglePinChannel}
          />
        )}
        {activeView === 'review' && channelScopedIdeas.length === 0 && (
          <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="复盘学习" />
        )}
        {activeView === 'review' && channelScopedIdeas.length > 0 && (
          <>
            <ChannelIdeaPicker
              ideas={channelScopedIdeas}
              moduleLabel="复盘学习"
              selectedIdeaId={activeWorkflowIdea.id}
              onSelectIdea={setSelectedIdeaId}
            />
            <LearningLoopView
              analysisModel={effectivePostLaunchAnalysis}
              knowledgeIntakePackage={effectiveReviewKnowledgeIntakePackage}
              promotedActionIds={promotedReviewActionIds}
              productionStatusRecord={effectiveProductionStatusRecord}
              review={effectiveLearningLoopReview}
              reviewBundleSource={backendPostLaunchReviewBundle ? 'backend' : 'local'}
              reviewBundleStatus={postLaunchReviewRefreshMessage}
              reviewImpactStatus={learningLoopImpactMessage}
              reviewSession={effectivePostLaunchReviewSession}
              onApplyLearningLoopImpact={handleApplyLearningLoopImpact}
              onOpenKnowledge={() => openWorkspaceView('knowledge', { preserveOrganizationScope: true })}
              onOpenWorkOrders={() => openWorkspaceView('workOrders', { preserveOrganizationScope: true })}
              onPromoteAction={handlePromoteReviewAction}
              onRefreshPostLaunchReview={handleRefreshPostLaunchReview}
              onSyncKnowledgeIntake={handleReviewKnowledgeIntakeSync}
            />
          </>
        )}
        {activeView === 'package' && channelScopedIdeas.length === 0 && (
          <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="立项包" />
        )}
        {activeView === 'package' && channelScopedIdeas.length > 0 && (
          <>
            <ChannelIdeaPicker
              ideas={channelScopedIdeas}
              moduleLabel="立项包"
              selectedIdeaId={activeWorkflowIdea.id}
              onSelectIdea={setSelectedIdeaId}
            />
            <PackageView
              approvalGrant={projectApprovalGrant}
              approvalGrantStatus={projectApprovalGrantMessage}
              projectPackage={projectPackage}
              qualityGate={qualityGate}
              requiresApprovalGrant={cognitiveOsApiMode.mode === 'backend'}
              onApprove={handleApproveProject}
              onMintApprovalToken={handleMintProjectApprovalToken}
              onSubmit={handleSubmitProject}
            />
          </>
        )}
        {activeView === 'pipeline' && channelScopedIdeas.length === 0 && (
          <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="项目交接" />
        )}
        {activeView === 'pipeline' && channelScopedIdeas.length > 0 && (
          <>
            <ChannelIdeaPicker
              ideas={channelScopedIdeas}
              moduleLabel="项目交接"
              selectedIdeaId={activeWorkflowIdea.id}
              onSelectIdea={setSelectedIdeaId}
            />
            <PipelineView
              adapterPayload={adapterPayload}
              activationPlan={productionActivationPlan}
              connectorJob={connectorJob}
              connectorReceipt={connectorReceipt}
              connectorRequest={connectorRequest}
              connectorReadiness={connectorReadiness}
              handoffOperationTimeline={handoffOperationTimeline}
              handoffPayload={projectHandoff}
              handoffTargetSystem={handoffTargetSystem}
              onFailConnectorJob={() => handleFailConnectorJob(handoffStatusKey)}
              onQueueConnectorJob={handleQueueConnectorJob}
              onReceiveProjectStatusCallback={handleReceiveProjectManagementStatusCallback}
              onRetryConnectorJob={() => handleRetryConnectorJob(handoffStatusKey)}
              onRunConnectorJob={() => handleRunConnectorJob(handoffStatusKey)}
              onTargetSystemChange={setHandoffTargetSystem}
              pipeline={productionPipeline}
              projectPackage={projectPackage}
            />
          </>
        )}
        {activeView === 'workOrders' && channelScopedIdeas.length === 0 && (
          <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="生产工单" />
        )}
        {activeView === 'workOrders' && channelScopedIdeas.length > 0 && (
          <>
            <ChannelIdeaPicker
              ideas={channelScopedIdeas}
              moduleLabel="生产工单"
              selectedIdeaId={activeWorkflowIdea.id}
              onSelectIdea={setSelectedIdeaId}
            />
            <ProductionWorkOrdersView
              pipeline={productionPipeline}
              statusFilter={workOrderStatusFilter}
              summary={workOrderSummary}
              workOrders={visibleWorkOrders}
              onStatusFilterChange={setWorkOrderStatusFilter}
              onTransition={handleWorkOrderTransition}
            />
          </>
        )}
        {activeView === 'agents' && (
          <AgentManagementView
            agentModelProviders={agentModelProviders}
            agentModelRoutes={agentModelRoutes}
            agentRoleTemplates={agentRoleTemplates}
            managedAgents={managedAgents}
            serviceCredentials={serviceCredentials}
            onCreateManagedAgent={handleCreateManagedAgent}
            onRemoveManagedAgent={handleRemoveManagedAgent}
            onToggleManagedAgentStatus={handleToggleManagedAgentStatus}
          />
        )}
        {activeView === 'jobs' && (
          <ConnectorJobsView
            apiMode={cognitiveOsApiMode}
            agentRoleTemplates={agentRoleTemplates}
            agentRuntimeRuns={agentRuntimeRuns}
            agentTraceProjection={agentTraceProjection}
            auditEvents={auditEvents}
            backendWorkerCycles={backendWorkerCycles}
            configs={connectorConfigs}
            connectorRemediationRecords={connectorRemediationRecords}
            definitions={connectorDefinitions}
            operationsOverview={effectiveWorkerOperationsOverview}
            externalScannerOperations={externalScannerOperationsOverview}
            innovationOperationsSource={backendInnovationOperations ? 'backend' : 'local'}
            readinessByTarget={connectorReadinessByTarget}
            records={visibleConnectorJobRecords}
            statusFilter={connectorJobStatusFilter}
            summary={connectorJobSummary}
            workflowOutboxItems={workflowOutboxItems}
            workflowOutboxSummary={workflowOutboxSummary}
            workflowOutboxWorkerRuns={workflowOutboxWorkerRuns}
            connectorWorkerRuns={connectorWorkerRuns}
            backendResourceCatalog={backendResourceCatalog}
            onDecideGovernanceApproval={handleGovernanceApprovalDecision}
            onConnectorRemediationAction={handleConnectorRemediationAction}
            onFailJob={handleFailConnectorJob}
            onMarkConfigured={handleMarkConnectorConfigured}
            onOpenProjectReview={(ideaId) => {
              const idea = ideaRows.find((item) => item.id === ideaId);
              openWorkspaceView('review', {
                focusIdeaId: ideaId,
                organizationScope: createSourceChannelOrganizationScope(idea?.sourceChannelId ?? selectedChannel.id),
                preserveOrganizationScope: true,
              });
            }}
            onOpenPipeline={() => openWorkspaceView('pipeline')}
            onOutboxTransition={handleOutboxTransition}
            onRetryJob={handleRetryConnectorJob}
            onRunBackendWorkerCycle={handleRunBackendWorkerCycle}
            onRunJob={handleRunConnectorJob}
            onRunOutboxWorkerBatch={handleRunOutboxWorkerBatch}
            onResolveExternalSourcePolicy={handleResolveExternalSourcePolicy}
            onSetMode={handleSetConnectorMode}
            onStatusFilterChange={setConnectorJobStatusFilter}
            onToggleEnabled={handleToggleConnectorEnabled}
          />
        )}
        {activeView === 'settings' && (
          <SettingsView
            apiMode={cognitiveOsApiMode}
            auditEvents={auditEvents}
            auditExportStatus={auditExportStatus}
            backendApiContract={backendApiContract}
            backendHealth={backendHealth}
            backendReadiness={backendReadiness}
            agentModelDryRunResults={agentModelDryRunResults}
            agentModelProviders={agentModelProviders}
            agentModelRoutes={agentModelRoutes}
            connectorConfigs={connectorConfigs}
            connectorDefinitions={connectorDefinitions}
            channelCanvases={channelCanvases}
            channelLists={channelLists}
            channels={channelRows}
            jiraValidationResult={jiraValidationResult}
            planeValidationResult={planeValidationResult}
            roleBindings={roleBindings}
            serviceCredentials={serviceCredentials}
            userChannelPreferences={userChannelPreferences}
            onAddExternalScannerRoleBinding={handleAddExternalScannerRoleBinding}
            onAgentModelRouteChange={handleAgentModelRouteChange}
            onAgentModelRouteDryRun={handleAgentModelRouteDryRun}
            onAuditExport={handleAuditExport}
            onCreateRoleBinding={handleCreateRoleBinding}
            onDeleteRoleBinding={handleDeleteRoleBinding}
            onOpenOperations={() => openWorkspaceView('jobs')}
            onToggleRoleBindingStatus={handleToggleRoleBindingStatus}
            onUpdateJiraConnectorSettings={handleUpdateJiraConnectorSettings}
            onValidateJiraConnector={handleValidateJiraConnector}
            onValidatePlaneConnector={handleValidatePlaneConnector}
          />
        )}
      </main>

      {shouldShowAiEventToast && (
        <button
          aria-label="打开 AI 事件通知"
          className="ai-event-toast"
          onClick={() => {
            setIsAiEventPanelOpen(true);
            setIsAiEventPanelDismissed(false);
          }}
          type="button"
        >
          <Bot size={17} aria-hidden="true" />
          <span>{aiEventPanelContext.sourceLabel}</span>
          <strong>{aiEventPanelContext.primaryActionLabel}</strong>
          <small>{aiEventPanelState.triggerCount} 个事件</small>
        </button>
      )}

      {shouldShowAiEventDrawer && (
        <aside className="ai-event-drawer" aria-label="AI 事件面板">
          <AiRail
            selectedChannel={selectedChannel}
            selectedIdea={activeWorkflowIdea}
            readiness={readiness}
            qualityGate={qualityGate}
            auditEvents={auditEvents}
            eventContext={aiEventPanelContext}
            onClose={() => {
              setIsAiEventPanelOpen(false);
              setIsAiEventPanelDismissed(true);
            }}
            onOpenContext={openAiEventContext}
          />
        </aside>
      )}
    </div>
  );
}

function formatChannelPreferenceLabel(preference: UserChannelPreference) {
  const labels = [];
  if (preference.isPinned) {
    labels.push('置顶');
  }
  if (preference.isJoined) {
    labels.push('已加入');
  }
  if (preference.isFollowed) {
    labels.push('已关注');
  }

  return labels.length > 0 ? labels.join(' / ') : '最近或全部';
}

function formatChannelMemberMeta(member: ChannelMember) {
  const parts = [];
  if (member.isAdmin) {
    parts.push('管理员');
  }
  parts.push(member.role);

  if (member.invitationStatus === 'pending') {
    parts.push('待确认');
  }
  if (member.invitationStatus === 'accepted') {
    parts.push('已加入');
  }
  if (member.invitationStatus === 'rejected') {
    parts.push('已拒绝');
  }
  if (member.invitationStatus === 'expired') {
    parts.push('已撤回');
  }

  return parts.join(' · ');
}

function canShowActiveMemberControls(member: ChannelMember) {
  return (
    !member.isAdmin &&
    member.invitationStatus !== 'pending' &&
    member.invitationStatus !== 'rejected' &&
    member.invitationStatus !== 'expired'
  );
}

function MemberGovernanceProfileCard({ profile }: { profile: ChannelMemberGovernanceProfile }) {
  return (
    <div className="member-governance-profile" aria-label={`${profile.name} 权限说明`}>
      <div className="member-governance-heading">
        <Badge tone={profile.governanceRole === 'channel_admin' ? 'positive' : profile.governanceRole.includes('ai') ? 'accent' : 'neutral'}>
          {profile.statusLabel}
        </Badge>
        <span>{profile.governanceRole}</span>
        {profile.participationMode && <span>{profile.participationMode}</span>}
      </div>
      <p>{profile.capabilitySummary}</p>
      <div className="member-governance-columns">
        <div>
          <strong>允许</strong>
          <div className="member-governance-chip-row">
            {profile.allowedActions.length === 0 ? (
              <span>暂无</span>
            ) : (
              profile.allowedActions.map((action) => (
                <span className="allowed" key={action}>
                  {action}
                </span>
              ))
            )}
          </div>
        </div>
        <div>
          <strong>需确认</strong>
          <div className="member-governance-chip-row">
            {profile.restrictedActions.map((action) => (
              <span key={action}>{action}</span>
            ))}
          </div>
        </div>
      </div>
      <p className="member-governance-hint">{profile.approvalHint}</p>
    </div>
  );
}

function ChannelsView({
  activeLifecycleStage,
  activeTab,
  activeSmartLink,
  actions,
  externalScanDigest,
  externalScannerJobs,
  externalSources,
  governancePolicy,
  huddleNotes,
  ideaCandidate,
  ideaCandidateFeedbackCounts,
  knowledgeCandidates,
  knowledgePacket,
  learningReview,
  attentionItems,
  managedAgents,
  signalLinkedChannelMessageIds,
  currentActorId,
  setActiveSmartLink,
  summary,
  workspace,
  onAddAiRole,
  onCreateCanvasBlockFromDiscussion,
  onCreateCanvasBlockFromMessage,
  onCreateCanvas,
  onCreateCanvasBlock,
  onCreateDailyDiff,
  onCreateDiscussion,
  onCreateExperimentListItem,
  onCreateExternalSource,
  onCreateHuddleNote,
  onCreateList,
  onCreateListItem,
  onCopyCanvas,
  onDeleteCanvas,
  onDeleteCanvasBlock,
  onDeleteListItem,
  onCreateThread,
  onDecideInvitation,
  onExecuteWorkflowCommand,
  onInviteMember,
  onMarkMessageAsSignal,
  onPinMessage,
  onQueueExternalScanJob,
  onReadThread,
  onGenerateHuddleListItems,
  onGenerateHuddleOpportunityDraft,
  onPromoteApprovedActionToIdea,
  onPromoteDailyDiffAction,
  onQueueWorkflowTemplate,
  onRemoveMember,
  onSelectTab,
  onReviewIdeaCandidate,
  onReviewKnowledgePacket,
  onRecordIdeaCandidateFeedback,
  onSendMessage,
  onToggleMessageReaction,
  onUpdateCanvas,
  onUpdateCanvasBlock,
  onUpdateList,
  onUpdateListItem,
  onToggleMessageLater,
  onToggleMessageSaved,
  onUpdateMemberRole,
  pendingCanvasFocusCanvasId,
  pendingListFocusItemId,
  onCanvasFocusSettled,
  onListFocusSettled,
  workflowTemplates,
  showTabbar = true,
}: {
  activeLifecycleStage: ChannelLifecycleStageKey;
  activeTab: ChannelWorkspaceTabKey;
  activeSmartLink: ChannelSmartLinkKey;
  actions: ActionItem[];
  externalScanDigest: ExternalInformationScanDigest;
  externalScannerJobs: ExternalScannerJob[];
  externalSources: ExternalInformationSource[];
  governancePolicy: ChannelGovernancePolicy;
  huddleNotes: ChannelHuddleNote[];
  ideaCandidate: ChannelIdeaCandidate;
  ideaCandidateFeedbackCounts: IdeaCandidateFeedbackCounts;
  knowledgeCandidates: KnowledgeCandidate[];
  knowledgePacket: ChannelKnowledgePacket;
  learningReview: LearningLoopReview;
  attentionItems: ChannelAttentionRailItem[];
  managedAgents: ManagedAgentDefinition[];
  signalLinkedChannelMessageIds: Set<string>;
  currentActorId: string;
  setActiveSmartLink: (smartLink: ChannelSmartLinkKey) => void;
  summary: ChannelSummarySnapshot;
  workspace: ChannelWorkspace;
  onAddAiRole: (input: ChannelAiRoleRequest) => string | undefined | Promise<string | undefined>;
  onCreateCanvasBlockFromDiscussion: (discussion: ChannelDiscussion) => void;
  onCreateCanvasBlockFromMessage: (message: ChannelMessage, canvasId?: string) => void;
  onCreateCanvas: () => string | undefined;
  onCreateCanvasBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateDailyDiff: () => void;
  onCreateDiscussion: (message: ChannelMessage) => void;
  onCreateExperimentListItem: (message: ChannelMessage, listId?: string) => void;
  onCreateExternalSource: () => void;
  onCreateHuddleNote: () => string | undefined;
  onCreateList: (options?: ChannelListCreateOptions) => string | undefined;
  onCreateListItem: (listId: string, options?: { preserveActiveTab?: boolean }) => string | undefined;
  onCopyCanvas: (canvasId: string) => string | undefined;
  onDeleteCanvas: (canvasId: string) => void;
  onDeleteCanvasBlock: (blockId: string) => void;
  onDeleteListItem: (itemId: string) => void;
  onCreateThread: (message: ChannelMessage) => void;
  onDecideInvitation: (
    memberId: string,
    decision: ChannelInvitationDecision,
  ) => string | undefined | Promise<string | undefined>;
  onExecuteWorkflowCommand: (
    preview: ChannelWorkflowCommandPreview,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => ChannelSmartLinkKey | undefined;
  onInviteMember: (input: ChannelInviteRequest) => string | undefined | Promise<string | undefined>;
  onMarkMessageAsSignal: (message: ChannelMessage) => void;
  onPinMessage: (message: ChannelMessage) => void;
  onQueueExternalScanJob: (sourceId?: string) => void;
  onReadThread: (threadId: string) => void;
  onGenerateHuddleListItems: (noteId: string) => void;
  onGenerateHuddleOpportunityDraft: (noteId: string) => void;
  onPromoteApprovedActionToIdea: (actionId: string) => void;
  onPromoteDailyDiffAction: (diffId: string) => void;
  onQueueWorkflowTemplate: (templateId: WorkflowTemplateId) => void;
  onRemoveMember: (memberId: string) => string | undefined | Promise<string | undefined>;
  onSelectTab: (tab: ChannelWorkspaceTabKey) => void;
  onReviewIdeaCandidate: (decision: 'accept' | 'reject') => void;
  onReviewKnowledgePacket: (decision: 'approve' | 'reject') => void;
  onRecordIdeaCandidateFeedback: (reaction: IdeaCandidateFeedbackKind) => void;
  onSendMessage: (
    content: string,
    replyToMessageId?: string,
    sharedPost?: ChannelMessage['sharedPost'],
  ) => ChannelSmartLinkKey | undefined;
  onToggleMessageReaction: (message: ChannelMessage, reactionKey: string) => void;
  onToggleMessageLater: (message: ChannelMessage) => void;
  onToggleMessageSaved: (message: ChannelMessage) => void;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  onUpdateCanvasBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
  onUpdateMemberRole: (
    memberId: string,
    role: string,
    aiMode?: Channel['aiMode'],
  ) => string | undefined | Promise<string | undefined>;
  pendingCanvasFocusCanvasId?: string;
  pendingListFocusItemId?: string;
  workflowTemplates: WorkflowTemplateDefinition[];
  onCanvasFocusSettled?: (canvasId: string) => void;
  onListFocusSettled?: (itemId: string) => void;
  showTabbar?: boolean;
}) {
  const [draftMessage, setDraftMessage] = useState('');
  const [replyToMessageId, setReplyToMessageId] = useState<string | undefined>();
  const [isSharedPostPanelOpen, setIsSharedPostPanelOpen] = useState(false);
  const [sharedPostTitle, setSharedPostTitle] = useState('');
  const [sharedPostUrl, setSharedPostUrl] = useState('');
  const [isInvitePanelOpen, setIsInvitePanelOpen] = useState(false);
  const [isAiRolePanelOpen, setIsAiRolePanelOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState('协作成员');
  const [inviteError, setInviteError] = useState<string | undefined>();
  const [isInviteSubmitting, setIsInviteSubmitting] = useState(false);
  const [aiName, setAiName] = useState('');
  const [aiRole, setAiRole] = useState('研究员');
  const [aiMode, setAiMode] = useState<Channel['aiMode']>('协作');
  const [aiRoleError, setAiRoleError] = useState<string | undefined>();
  const [isAiRoleSubmitting, setIsAiRoleSubmitting] = useState(false);
  const [memberFilter, setMemberFilter] = useState<ChannelMemberPanelFilter>('all');
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [expandedGovernanceMemberId, setExpandedGovernanceMemberId] = useState<string | undefined>();
  const [aiRoleDraft, setAiRoleDraft] = useState('');
  const [aiModeDraft, setAiModeDraft] = useState<Channel['aiMode']>('协作');
  const [aiRoleEditorMemberId, setAiRoleEditorMemberId] = useState<string | undefined>();
  const [roleDraft, setRoleDraft] = useState('');
  const [roleEditorMemberId, setRoleEditorMemberId] = useState<string | undefined>();
  const [memberActionError, setMemberActionError] = useState<{ memberId: string; message: string } | undefined>();
  const [memberActionTargetId, setMemberActionTargetId] = useState<string | undefined>();
  const [documentInsertionMessageId, setDocumentInsertionMessageId] = useState<string | undefined>();
  const [listInsertionMessageId, setListInsertionMessageId] = useState<string | undefined>();
  const [activeThreadRootMessageId, setActiveThreadRootMessageId] = useState<string | undefined>();
  const [threadReplyDraft, setThreadReplyDraft] = useState('');
  const [activeDiscussionGroupId, setActiveDiscussionGroupId] = useState('budget-narrative');
  const [discussionGroupAiRoleKeys, setDiscussionGroupAiRoleKeys] = useState<ChannelCanvasRoleAgentKey[]>([]);
  const [isDiscussionGroupAiPickerOpen, setIsDiscussionGroupAiPickerOpen] = useState(false);
  const relatedDiffs = workspace.relatedDiffs;
  const relatedTopics = workspace.relatedTopics;
  const activeLists = workspace.lists.filter((list) => list.status === 'active');
  const activeCanvases = workspace.canvases.filter((canvas) => canvas.status === 'active');
  const channelMembersById = new Map(
    [...workspace.admins, ...workspace.participants, ...workspace.aiParticipants].map((member) => [member.id, member]),
  );
  const channelDiscussionGroups = [
    { id: 'budget-narrative', label: '预算审批叙事', count: workspace.discussions.length + 1 },
    { id: 'customer-samples', label: '客户样本', count: workspace.messages.filter((message) => message.content.includes('客户')).length },
    { id: 'roi-materials', label: 'ROI材料', count: workspace.messages.filter((message) => /roi/i.test(message.content)).length },
  ];
  const activeDiscussionGroup =
    channelDiscussionGroups.find((group) => group.id === activeDiscussionGroupId) ?? channelDiscussionGroups[0];
  const listIdsByMessageId = new Map<string, Set<string>>();
  for (const item of workspace.listItems) {
    const messageRefs = item.sourceRefs.filter((ref) => ref.startsWith('message:'));
    for (const ref of messageRefs) {
      const messageId = ref.slice('message:'.length);
      const listIds = listIdsByMessageId.get(messageId) ?? new Set<string>();
      listIds.add(item.listId);
      listIdsByMessageId.set(messageId, listIds);
    }
  }
  const canvasIdsByMessageId = new Map<string, Set<string>>();
  for (const block of workspace.canvasBlocks) {
    const messageRefs = block.sourceRefs.filter((ref) => ref.startsWith('message:'));
    for (const ref of messageRefs) {
      const messageId = ref.slice('message:'.length);
      const canvasIds = canvasIdsByMessageId.get(messageId) ?? new Set<string>();
      canvasIds.add(block.canvasId);
      canvasIdsByMessageId.set(messageId, canvasIds);
    }
  }
  const listInsertionMessage = workspace.messages.find((message) => message.id === listInsertionMessageId);
  const documentInsertionMessage = workspace.messages.find((message) => message.id === documentInsertionMessageId);
  const activeThreadRootMessage = activeThreadRootMessageId
    ? workspace.messages.find((message) => message.id === activeThreadRootMessageId)
    : undefined;
  const activeThread = activeThreadRootMessage
    ? workspace.threads.find((thread) => thread.rootMessageId === activeThreadRootMessage.id)
    : undefined;
  const activeThreadReplies = activeThreadRootMessage
    ? workspace.messages
        .filter((message) => message.replyToMessageId === activeThreadRootMessage.id)
        .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    : [];
  const canvasBlockDiscussionIds = new Set(
    workspace.canvasBlocks
      .flatMap((block) => block.sourceRefs)
      .filter((ref) => ref.startsWith('discussion:'))
      .map((ref) => ref.slice('discussion:'.length)),
  );
  const memberRosterSummary = summarizeChannelMemberRoster(workspace.participants);
  const visibleParticipants = filterChannelMembersForPanel(workspace.participants, memberFilter, memberSearchQuery);
  const replyToMessage = replyToMessageId
    ? workspace.messages.find((message) => message.id === replyToMessageId)
    : undefined;
  const participantCount = memberRosterSummary.total;
  const channelAdminNames = workspace.admins.map((member) => member.name).join('、') || '频道管理员';
  const sharedPost = sharedPostTitle.trim()
    ? {
        title: sharedPostTitle.trim(),
        ...(sharedPostUrl.trim() ? { url: sharedPostUrl.trim() } : {}),
      }
    : undefined;
  const commandPreview = useMemo(() => buildChannelWorkflowCommandPreview(draftMessage), [draftMessage]);
  const canSend = commandPreview ? commandPreview.isReady : draftMessage.trim().length > 0 || Boolean(sharedPost);
  const canInvite = inviteName.trim().length > 0;
  const canAddAiRole = aiRole.trim().length > 0;
  const canSendThreadReply = Boolean(activeThreadRootMessage && threadReplyDraft.trim());
  const channelDisplayName = getChannelNavigationLabel(workspace.channel);
  const isToolFullscreenTab = isChannelToolTab(activeTab);
  const handleAddDiscussionGroupAiRole = (roleKey: ChannelCanvasRoleAgentKey) => {
    setDiscussionGroupAiRoleKeys((current) => (current.includes(roleKey) ? current : [...current, roleKey]));
    setIsDiscussionGroupAiPickerOpen(false);
  };

  useEffect(() => {
    if (activeThread?.id) {
      onReadThread(activeThread.id);
    }
  }, [activeThread?.id, onReadThread]);

  const dailyInsight = buildChannelDailyInsight({
    candidate: ideaCandidate,
    externalDigest: externalScanDigest,
    externalSignals: externalScanDigest.signals,
    now: summary.updatedAt,
    summary,
    workspace,
  });

  const handleSubmit = () => {
    if (!canSend) {
      return;
    }

    const outgoingContent = draftMessage.trim() || sharedPost?.title || '';
    const smartLink = commandPreview
      ? onExecuteWorkflowCommand(commandPreview, replyToMessage?.id, sharedPost)
      : onSendMessage(outgoingContent, replyToMessage?.id, sharedPost);
    setDraftMessage('');
    setReplyToMessageId(undefined);
    setSharedPostTitle('');
    setSharedPostUrl('');
    setIsSharedPostPanelOpen(false);
    if (smartLink) {
      setActiveSmartLink(smartLink);
    }
  };

  const handleOpenThread = (message: ChannelMessage) => {
    setActiveThreadRootMessageId(message.id);
    onCreateThread(message);
  };

  const handleThreadReplySubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!activeThreadRootMessage || !canSendThreadReply) {
      return;
    }

    onSendMessage(threadReplyDraft.trim(), activeThreadRootMessage.id);
    setThreadReplyDraft('');
  };

  const handleInviteSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canInvite || isInviteSubmitting) {
      setInviteError('请输入成员姓名。');
      return;
    }

    setIsInviteSubmitting(true);
    try {
      const error = await onInviteMember({
        memberName: inviteName,
        role: inviteRole,
      });

      if (error) {
        setInviteError(error);
        return;
      }

      setInviteName('');
      setInviteRole('协作成员');
      setInviteError(undefined);
      setIsInvitePanelOpen(false);
    } finally {
      setIsInviteSubmitting(false);
    }
  };

  const handleAiRoleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canAddAiRole || isAiRoleSubmitting) {
      setAiRoleError('请输入 AI 角色定位。');
      return;
    }

    setIsAiRoleSubmitting(true);
    try {
      const error = await onAddAiRole({
        aiMode,
        aiName,
        role: aiRole,
      });

      if (error) {
        setAiRoleError(error);
        return;
      }

      setAiName('');
      setAiRole('研究员');
      setAiMode('协作');
      setAiRoleError(undefined);
      setIsAiRolePanelOpen(false);
    } finally {
      setIsAiRoleSubmitting(false);
    }
  };

  const handleMemberAction = async (
    memberId: string,
    action: () => string | undefined | Promise<string | undefined>,
  ) => {
    if (memberActionTargetId) {
      return '已有成员操作正在处理中。';
    }

    setMemberActionTargetId(memberId);
    setMemberActionError(undefined);
    try {
      const error = await action();
      if (error) {
        setMemberActionError({ memberId, message: error });
        return error;
      }

      return undefined;
    } catch (error) {
      const message = error instanceof Error ? error.message : '成员操作失败。';
      setMemberActionError({
        memberId,
        message,
      });
      return message;
    } finally {
      setMemberActionTargetId(undefined);
    }
  };

  const openRoleEditor = (member: ChannelMember) => {
    setRoleEditorMemberId((current) => (current === member.id ? undefined : member.id));
    setAiRoleEditorMemberId(undefined);
    setRoleDraft(member.role);
    setMemberActionError(undefined);
  };

  const openAiRoleEditor = (member: ChannelMember) => {
    setAiRoleEditorMemberId((current) => (current === member.id ? undefined : member.id));
    setRoleEditorMemberId(undefined);
    setAiRoleDraft(member.role);
    setAiModeDraft(member.aiMode ?? workspace.channel.aiMode);
    setMemberActionError(undefined);
  };

  const submitRoleChange = async (member: ChannelMember) => {
    const nextRole = roleDraft.trim();

    if (!nextRole) {
      setMemberActionError({ memberId: member.id, message: '请输入新的频道角色。' });
      return;
    }

    const error = await handleMemberAction(member.id, () => onUpdateMemberRole(member.id, nextRole));

    if (!error) {
      setRoleEditorMemberId(undefined);
      setRoleDraft('');
    }
  };

  const submitAiRoleChange = async (member: ChannelMember) => {
    const nextRole = aiRoleDraft.trim();

    if (!nextRole) {
      setMemberActionError({ memberId: member.id, message: '请输入 AI 角色定位。' });
      return;
    }

    const error = await handleMemberAction(member.id, () => onUpdateMemberRole(member.id, nextRole, aiModeDraft));

    if (!error) {
      setAiRoleEditorMemberId(undefined);
      setAiRoleDraft('');
      setAiModeDraft('协作');
    }
  };

  return (
    <section
      className={isToolFullscreenTab ? 'channel-workspace-shell tool-fullscreen' : 'channel-workspace-shell'}
      aria-label={`${channelDisplayName} 频道工作区`}
    >
      {showTabbar && (
        <ChannelWorkspaceTabs
          activeTab={activeTab}
          activeLifecycleStage={activeLifecycleStage}
          smartLinks={workspace.smartLinks}
          workspace={workspace}
          onSelectTab={onSelectTab}
        />
      )}

      <div className={isToolFullscreenTab ? 'channel-workspace tool-fullscreen' : 'channel-workspace'}>
      <div className="channel-main">
        <div className="channel-header">
          <div>
            <div className="candidate-meta">
              <Badge tone="accent">{workspace.channel.type}</Badge>
              <Badge>{workspace.channel.aiMode}</Badge>
              <Badge>{workspace.channel.status}</Badge>
            </div>
            <h2>{channelDisplayName}</h2>
            <p>{workspace.channel.summary}</p>
          </div>
          <div className="channel-header-actions">
            <div className="avatar-stack" aria-label="频道参与人">
              {workspace.participants.slice(0, 5).map((member) => (
                <span className={member.kind === 'ai' ? 'avatar ai-avatar' : 'avatar'} key={member.id}>
                  {member.name.slice(0, 1)}
                </span>
              ))}
            </div>
            <div className="channel-admin-actions">
              <button
                className="secondary-action"
                onClick={() => {
                  setIsInvitePanelOpen((isOpen) => !isOpen);
                  setIsAiRolePanelOpen(false);
                  setInviteError(undefined);
                }}
                type="button"
              >
                邀请成员
                <UserPlus size={15} aria-hidden="true" />
              </button>
              <button
                className="ghost-action"
                onClick={() => {
                  setIsAiRolePanelOpen((isOpen) => !isOpen);
                  setIsInvitePanelOpen(false);
                  setAiRoleError(undefined);
                }}
                type="button"
              >
                添加 AI 角色
                <Bot size={15} aria-hidden="true" />
              </button>
            </div>
            {isInvitePanelOpen && (
              <form className="invite-panel" onSubmit={handleInviteSubmit}>
                <p className="governance-inline-note">
                  成员邀请由 {channelAdminNames} 确认；未授权请求会进入后台人工审批。
                </p>
                <div className="invite-grid">
                  <label className="invite-field">
                    <span>成员姓名</span>
                    <input
                      aria-label="成员姓名"
                      onChange={(event) => {
                        setInviteName(event.target.value);
                        setInviteError(undefined);
                      }}
                      placeholder="例如：运营负责人"
                      value={inviteName}
                    />
                  </label>
                  <label className="invite-field">
                    <span>协作角色</span>
                    <input
                      aria-label="协作角色"
                      onChange={(event) => setInviteRole(event.target.value)}
                      placeholder="例如：运营协同"
                      value={inviteRole}
                    />
                  </label>
                </div>
                {inviteError && <p className="invite-error">{inviteError}</p>}
                <div className="package-actions">
                  <button className="primary-action" disabled={!canInvite || isInviteSubmitting} type="submit">
                    {isInviteSubmitting ? '发送中' : '发送邀请'}
                    <UserPlus size={15} aria-hidden="true" />
                  </button>
                  <button
                    className="ghost-action"
                    onClick={() => {
                      setIsInvitePanelOpen(false);
                      setInviteError(undefined);
                    }}
                    type="button"
                  >
                    取消
                  </button>
                </div>
              </form>
            )}
            {isAiRolePanelOpen && (
              <form className="invite-panel ai-role-panel" onSubmit={handleAiRoleSubmit}>
                <p className="governance-inline-note">
                  AI 角色加入后按频道权限参与讨论；高风险动作仍需 {channelAdminNames} 审批。
                </p>
                <div className="invite-grid">
                  <label className="invite-field">
                    <span>AI 名称</span>
                    <input
                      aria-label="AI 名称"
                      onChange={(event) => {
                        setAiName(event.target.value);
                        setAiRoleError(undefined);
                      }}
                      placeholder="默认：AI 研究员"
                      value={aiName}
                    />
                  </label>
                  <label className="invite-field">
                    <span>角色定位</span>
                    <input
                      aria-label="AI 角色定位"
                      onChange={(event) => {
                        setAiRole(event.target.value);
                        setAiRoleError(undefined);
                      }}
                      placeholder="例如：增长分析"
                      value={aiRole}
                    />
                  </label>
                  <label className="invite-field">
                    <span>参与模式</span>
                    <select
                      aria-label="AI 参与模式"
                      onChange={(event) => setAiMode(event.target.value as Channel['aiMode'])}
                      value={aiMode}
                    >
                      <option value="观察">观察</option>
                      <option value="响应">响应</option>
                      <option value="协作">协作</option>
                      <option value="主持">主持</option>
                    </select>
                  </label>
                </div>
                {aiRoleError && <p className="invite-error">{aiRoleError}</p>}
                <div className="package-actions">
                  <button className="primary-action" disabled={!canAddAiRole || isAiRoleSubmitting} type="submit">
                    {isAiRoleSubmitting ? '添加中' : '确认添加'}
                    <Bot size={15} aria-hidden="true" />
                  </button>
                  <button
                    className="ghost-action"
                    onClick={() => {
                      setIsAiRolePanelOpen(false);
                      setAiRoleError(undefined);
                    }}
                    type="button"
                  >
                    取消
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <section className="channel-attention-rail" aria-label="频道关注事项">
          {attentionItems.map((item) => (
            <button className="attention-rail-item" key={item.key} type="button">
              <span>{item.label}</span>
              <strong>{item.count}</strong>
            </button>
          ))}
        </section>

        {activeTab === 'canvas' ? (
          <ChannelCanvasSurface
            documentAgentApi={cognitiveOsCommandApi}
            focusCanvasId={pendingCanvasFocusCanvasId}
            managedAgents={managedAgents}
            workspace={workspace}
            onCreateCanvas={onCreateCanvas}
            onCreateBlock={onCreateCanvasBlock}
            onCreateList={(options) => onCreateList(options)}
            onCreateListItem={(listId) => onCreateListItem(listId, { preserveActiveTab: true })}
            onCopyCanvas={onCopyCanvas}
            onDeleteCanvas={onDeleteCanvas}
            onDeleteBlock={onDeleteCanvasBlock}
            onFocusCanvasSettled={onCanvasFocusSettled}
            onUpdateBlock={onUpdateCanvasBlock}
            onUpdateCanvas={onUpdateCanvas}
            onUpdateList={onUpdateList}
            onUpdateListItem={onUpdateListItem}
          />
        ) : activeTab === 'lists' ? (
          <ChannelListsSurface
            focusItemId={pendingListFocusItemId}
            workspace={workspace}
            onCreateList={onCreateList}
            onCreateItem={onCreateListItem}
            onDeleteItem={onDeleteListItem}
            onFocusItemSettled={onListFocusSettled}
            onUpdateList={onUpdateList}
            onUpdateItem={onUpdateListItem}
          />
        ) : (
          <>
            <SignalHubWorkflowTemplates
              actions={actions}
              templates={workflowTemplates}
              onQueueTemplate={onQueueWorkflowTemplate}
            />
            <SignalHubHuddleNotesView
              activeListCount={activeLists.length}
              notes={huddleNotes}
              onCreateNote={onCreateHuddleNote}
              onGenerateListItems={onGenerateHuddleListItems}
              onGenerateOpportunityDraft={onGenerateHuddleOpportunityDraft}
            />
            <div className="message-stream im-stream">
              {workspace.messages.map((message) => {
                const isSignalLinked = signalLinkedChannelMessageIds.has(message.id);
                const linkedListIds = listIdsByMessageId.get(message.id) ?? new Set<string>();
                const isMessageInAllLists =
                  activeLists.length > 0 && activeLists.every((list) => linkedListIds.has(list.id));

                return (
                  <ChannelMessageBubble
                    isExperimentItemCreated={isMessageInAllLists}
                    isMarkedForLater={message.laterByUserIds?.includes(currentActorId) ?? false}
                    isSaved={message.savedByUserIds?.includes(currentActorId) ?? false}
                    isSignalMarked={isSignalLinked}
                    message={message}
                    mentionedMembers={(message.mentionedUserIds ?? [])
                      .map((memberId) => channelMembersById.get(memberId))
                      .filter((member): member is ChannelMember => Boolean(member))}
                    key={message.id}
                    onCreateDiscussion={() => onCreateDiscussion(message)}
                    onCreateCanvasBlock={
                      activeCanvases.length > 0 ? () => setDocumentInsertionMessageId(message.id) : undefined
                    }
                    onCreateExperimentListItem={
                      activeLists.length > 0 ? () => setListInsertionMessageId(message.id) : undefined
                    }
                    onCreateThread={() => handleOpenThread(message)}
                    onMarkSignal={() => onMarkMessageAsSignal(message)}
                    onOpenSummary={() => setActiveSmartLink('summary')}
                    onPin={() => onPinMessage(message)}
                    onReply={() => setReplyToMessageId(message.id)}
                    onToggleLater={() => onToggleMessageLater(message)}
                    onToggleReaction={(reactionKey) => onToggleMessageReaction(message, reactionKey)}
                    onToggleSaved={() => onToggleMessageSaved(message)}
                  />
                );
              })}
            </div>

            {documentInsertionMessage && (
              <div className="slack-list-confirmation-layer">
                <div
                  aria-label={`选择文档：${documentInsertionMessage.content}`}
                  aria-modal="true"
                  className="slack-list-confirmation-dialog channel-list-picker-dialog"
                  role="dialog"
                >
                  <h4>写入哪个文档？</h4>
                  <p>选择一个当前频道内的文档，新内容块会带上这条消息的来源引用。</p>
                  <div className="channel-list-picker-options">
                    {activeCanvases.map((canvas) => {
                      const existingCanvasIds = canvasIdsByMessageId.get(documentInsertionMessage.id) ?? new Set<string>();
                      const alreadyAdded = existingCanvasIds.has(canvas.id);
                      const canvasBlockCount = workspace.canvasBlocks.filter((block) => block.canvasId === canvas.id).length;
                      const canvasTitle = formatChannelDocumentTitle(canvas.title);

                      return (
                        <button
                          aria-label={alreadyAdded ? `已写入 ${canvasTitle}` : `写入 ${canvasTitle}`}
                          disabled={alreadyAdded}
                          key={canvas.id}
                          onClick={() => {
                            onCreateCanvasBlockFromMessage(documentInsertionMessage, canvas.id);
                            setDocumentInsertionMessageId(undefined);
                          }}
                          type="button"
                        >
                          <span>{alreadyAdded ? `已写入 ${canvasTitle}` : `写入 ${canvasTitle}`}</span>
                          <small>{canvasBlockCount} 块</small>
                        </button>
                      );
                    })}
                  </div>
                  <div className="slack-list-confirmation-actions">
                    <button
                      className="ghost-action compact-action"
                      onClick={() => setDocumentInsertionMessageId(undefined)}
                      type="button"
                    >
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            {listInsertionMessage && (
              <div className="slack-list-confirmation-layer">
                <div
                  aria-label={`选择 List：${listInsertionMessage.content}`}
                  aria-modal="true"
                  className="slack-list-confirmation-dialog channel-list-picker-dialog"
                  role="dialog"
                >
                  <h4>添加到哪个 List？</h4>
                  <p>选择一个当前频道内的 List，新条目会带上这条消息的来源引用。</p>
                  <div className="channel-list-picker-options">
                    {activeLists.map((list) => {
                      const existingListIds = listIdsByMessageId.get(listInsertionMessage.id) ?? new Set<string>();
                      const alreadyAdded = existingListIds.has(list.id);
                      const listItemCount = workspace.listItems.filter((item) => item.listId === list.id).length;
                      const listTitle = list.title.trim() || '未命名表格';

                      return (
                        <button
                          aria-label={alreadyAdded ? `已加入 ${listTitle}` : `加入 ${listTitle}`}
                          disabled={alreadyAdded}
                          key={list.id}
                          onClick={() => {
                            onCreateExperimentListItem(listInsertionMessage, list.id);
                            setListInsertionMessageId(undefined);
                          }}
                          type="button"
                        >
                          <span>{alreadyAdded ? `已加入 ${listTitle}` : `加入 ${listTitle}`}</span>
                          <small>{listItemCount} 项</small>
                        </button>
                      );
                    })}
                  </div>
                  <div className="slack-list-confirmation-actions">
                    <button
                      className="ghost-action compact-action"
                      onClick={() => setListInsertionMessageId(undefined)}
                      type="button"
                    >
                      取消
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeThreadRootMessage && (
              <aside className="channel-thread-drawer" aria-label={`线程：${activeThreadRootMessage.content}`}>
                <div className="channel-thread-header">
                  <div>
                    <span>Thread</span>
                    <h3>线程</h3>
                  </div>
                  <button
                    aria-label="关闭线程"
                    className="icon-button"
                    onClick={() => setActiveThreadRootMessageId(undefined)}
                    type="button"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <article className="channel-thread-root">
                  <div className="thread-message-meta">
                    <strong>{activeThreadRootMessage.authorName}</strong>
                    <span>{activeThreadRootMessage.authorRole}</span>
                  </div>
                  <p>{activeThreadRootMessage.content}</p>
                  <div className="channel-thread-source-refs" aria-label="线程来源">
                    <span>{`message:${activeThreadRootMessage.id}`}</span>
                    {activeThread && <span>{`thread:${activeThread.id}`}</span>}
                  </div>
                </article>
                <div className="channel-thread-meta" aria-label="线程状态">
                  <span>{`${activeThread?.replyCount ?? activeThreadReplies.length} 条回复`}</span>
                  <span>{`${activeThread?.followerIds.length ?? 1} 人关注`}</span>
                </div>
                <div className="channel-thread-replies" aria-label="线程回复列表">
                  {activeThreadReplies.length > 0 ? (
                    activeThreadReplies.map((reply) => (
                      <article className="channel-thread-reply" key={reply.id}>
                        <div className="thread-message-meta">
                          <strong>{reply.authorName}</strong>
                          <span>{reply.authorRole}</span>
                        </div>
                        <p>{reply.content}</p>
                      </article>
                    ))
                  ) : (
                    <p className="empty-note">还没有回复，先补充一个上下文。</p>
                  )}
                </div>
                <form className="channel-thread-composer" onSubmit={handleThreadReplySubmit}>
                  <textarea
                    aria-label="线程回复输入"
                    onChange={(event) => setThreadReplyDraft(event.target.value)}
                    placeholder="在线程里回复..."
                    rows={2}
                    value={threadReplyDraft}
                  />
                  <button className="primary-action" disabled={!canSendThreadReply} type="submit">
                    发送线程回复
                    <Send size={15} aria-hidden="true" />
                  </button>
                </form>
              </aside>
            )}

            <section className="channel-discussion-panel" aria-label="频道讨论">
              <div className="channel-panel-heading">
                <MessageSquareText size={16} aria-hidden="true" />
                <h3>频道讨论</h3>
              </div>
              {workspace.discussions.length === 0 ? (
                <p className="empty-note">暂无由消息沉淀出的讨论。</p>
              ) : (
                <div className="channel-discussion-list">
                  {workspace.discussions.map((discussion) => {
                    const isCanvasBlockCreated = canvasBlockDiscussionIds.has(discussion.id);

                    return (
                      <article className="channel-discussion-item" key={discussion.id}>
                        <div>
                          <h4>{discussion.title}</h4>
                          <p>{discussion.topic}</p>
                        </div>
                        <div className="channel-discussion-actions">
                          <Badge tone={discussion.status === 'open' ? 'accent' : 'neutral'}>{discussion.status}</Badge>
                          <button
                            className="ghost-action"
                            disabled={isCanvasBlockCreated}
                            onClick={() => onCreateCanvasBlockFromDiscussion(discussion)}
                            type="button"
                          >
                            {isCanvasBlockCreated ? '已写入文档' : '写入文档'}
                            <FileText size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <form
              className="composer"
              onSubmit={(event) => {
                event.preventDefault();
                handleSubmit();
              }}
            >
              {replyToMessage && (
                <div className="composer-reply-preview" role="note" aria-label="当前引用消息">
                  <div>
                    <strong>正在引用 {replyToMessage.authorName}</strong>
                    <span>{replyToMessage.content}</span>
                  </div>
                  <button
                    aria-label="取消引用"
                    className="icon-button composer-reply-dismiss"
                    onClick={() => setReplyToMessageId(undefined)}
                    type="button"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              {isSharedPostPanelOpen && (
                <div className="composer-share-panel" role="group" aria-label="分享帖子">
                  <label>
                    <span>帖子标题</span>
                    <input
                      aria-label="帖子标题"
                      onChange={(event) => setSharedPostTitle(event.target.value)}
                      placeholder="例如：预算审批场景案例"
                      value={sharedPostTitle}
                    />
                  </label>
                  <label>
                    <span>帖子链接</span>
                    <input
                      aria-label="帖子链接"
                      onChange={(event) => setSharedPostUrl(event.target.value)}
                      placeholder="https://..."
                      value={sharedPostUrl}
                    />
                  </label>
                </div>
              )}
              <textarea
                aria-label="频道消息输入"
                className="composer-input"
                onChange={(event) => setDraftMessage(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="输入观点、证据、链接或 @AI 请求协助"
                rows={2}
                value={draftMessage}
              />
              {commandPreview && (
                <div className="composer-command-preview" role="status" aria-label="频道命令预览">
                  <div className="composer-command-preview-main">
                    <span>{commandPreview.slash}</span>
                    <strong>{commandPreview.label}</strong>
                    <em>{commandPreview.payload || '等待输入内容'}</em>
                  </div>
                  <p>{commandPreview.summary}</p>
                  <div className="composer-command-preview-meta">
                    <span>{commandPreview.target}</span>
                    <span>{commandPreview.riskLevel}</span>
                  </div>
                </div>
              )}
              <div className="composer-tools">
                <span>{draftMessage.includes('@AI') ? 'AI 将介入，并打开每日洞察' : '输入 @AI 可请专家同事介入'}</span>
                <button
                  className={isSharedPostPanelOpen ? 'ghost-action active' : 'ghost-action'}
                  onClick={() => setIsSharedPostPanelOpen((isOpen) => !isOpen)}
                  type="button"
                >
                  分享帖子
                  <FileText size={15} aria-hidden="true" />
                </button>
                <button className="primary-action" disabled={!canSend} type="submit">
                  {commandPreview ? '执行命令' : '发送'}
                  <Send size={15} aria-hidden="true" />
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {!isToolFullscreenTab && (
      <aside className="channel-context" aria-label="频道上下文">
        {activeTab === 'discussion' && (
          <>
            <section className="channel-card channel-discussion-groups-card" aria-label="本频道讨论群">
              <div className="channel-card-header compact">
                <MessageSquareText size={17} aria-hidden="true" />
                <h3>本频道讨论群</h3>
                <span>{channelDiscussionGroups.length}</span>
              </div>
              <div className="discussion-group-list">
                {channelDiscussionGroups.map((group) => (
                  <button
                    aria-label={group.label}
                    className={activeDiscussionGroupId === group.id ? 'discussion-group-chip active' : 'discussion-group-chip'}
                    key={group.id}
                    onClick={() => setActiveDiscussionGroupId(group.id)}
                    type="button"
                  >
                    <MessageSquareText size={14} aria-hidden="true" />
                    <span>{group.label}</span>
                    <strong>{group.count}</strong>
                  </button>
                ))}
                <button className="discussion-group-chip add" type="button">
                  <Plus size={14} aria-hidden="true" />
                  <span>新建讨论群</span>
                </button>
              </div>
            </section>
            <section className="channel-card discussion-group-ai-card" aria-label="讨论群 AI 协作">
              <div className="channel-card-header compact">
                <Bot size={17} aria-hidden="true" />
                <h3>讨论群 AI 协作</h3>
                <span>{discussionGroupAiRoleKeys.length + 1}</span>
              </div>
              <div className="discussion-group-ai-current">
                <span>当前讨论群</span>
                <strong>{activeDiscussionGroup?.label ?? '默认讨论群'}</strong>
              </div>
              <div className="discussion-group-ai-list" aria-label="讨论群内 AI">
                <span className="discussion-group-ai-chip default-ai">
                  <Bot size={13} aria-hidden="true" />
                  通用 AI
                </span>
                {discussionGroupAiRoleKeys.map((roleKey) => {
                  const profile = channelCanvasRoleAgentProfiles[roleKey];
                  return (
                    <span className="discussion-group-ai-chip" key={roleKey}>
                      <Bot size={13} aria-hidden="true" />
                      {profile.label}
                    </span>
                  );
                })}
              </div>
              <div className="discussion-group-ai-actions">
                <button
                  aria-expanded={isDiscussionGroupAiPickerOpen}
                  className="secondary-action compact-action"
                  onClick={() => setIsDiscussionGroupAiPickerOpen((current) => !current)}
                  type="button"
                >
                  <UserPlus size={14} aria-hidden="true" />
                  拉入角色 AI
                </button>
              </div>
              {isDiscussionGroupAiPickerOpen ? (
                <div className="discussion-group-ai-menu" role="menu" aria-label="讨论群可加入的 AI">
                  {channelCanvasRoleAgentKeys.map((roleKey) => {
                    const profile = channelCanvasRoleAgentProfiles[roleKey];
                    const isJoined = discussionGroupAiRoleKeys.includes(roleKey);
                    return (
                      <button
                        aria-label={profile.label}
                        disabled={isJoined}
                        key={roleKey}
                        onClick={() => handleAddDiscussionGroupAiRole(roleKey)}
                        role="menuitem"
                        type="button"
                      >
                        <span>AI</span>
                        <strong>{profile.label}</strong>
                        <small>{isJoined ? '已在当前讨论群' : profile.focus}</small>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </section>
          </>
        )}
        {activeTab === 'discussion' && (
        <section className="channel-card">
          <div className="channel-card-header">
            <Users size={17} aria-hidden="true" />
            <h3>参与人</h3>
            <span>{participantCount}</span>
          </div>
          <label className="member-search-field">
            <Search size={13} aria-hidden="true" />
            <input
              aria-label="搜索参与人"
              onChange={(event) => setMemberSearchQuery(event.target.value)}
              placeholder="搜索姓名、角色、状态"
              type="search"
              value={memberSearchQuery}
            />
          </label>
          <div className="member-filter-bar" aria-label="参与人筛选">
            {[
              { count: memberRosterSummary.total, key: 'all' as const, label: '全部' },
              { count: memberRosterSummary.humans, key: 'human' as const, label: '人员' },
              { count: memberRosterSummary.ai, key: 'ai' as const, label: 'AI' },
              { count: memberRosterSummary.pending, key: 'pending' as const, label: '待确认' },
            ].map((filter) => (
              <button
                className={memberFilter === filter.key ? 'member-filter-button active' : 'member-filter-button'}
                key={filter.key}
                onClick={() => setMemberFilter(filter.key)}
                type="button"
              >
                {filter.label}
                <span>{filter.count}</span>
              </button>
            ))}
          </div>
          <div className="member-list">
            {visibleParticipants.length === 0 && (
              <p className="empty-note">{memberSearchQuery ? '没有匹配的参与人。' : '当前筛选下没有参与人。'}</p>
            )}
            {visibleParticipants.map((member) => {
              const isPendingInvitation = member.invitationStatus === 'pending';
              const isBusy = memberActionTargetId === member.id;
              const governanceProfile = buildChannelMemberGovernanceProfile(member, governancePolicy);
              const isGovernanceProfileOpen = expandedGovernanceMemberId === member.id;
              const aiRoleEditorModel = buildChannelAiRoleEditorModel(member);
              const isAiRoleEditorOpen = aiRoleEditorMemberId === member.id;
              const roleEditorModel = buildChannelMemberRoleEditorModel(member);
              const isRoleEditorOpen = roleEditorMemberId === member.id;
              const actionError = memberActionError?.memberId === member.id ? memberActionError.message : undefined;

              return (
                <div className="member-row" key={member.id}>
                  <span className={member.kind === 'ai' ? 'avatar ai-avatar' : 'avatar'}>{member.name.slice(0, 1)}</span>
                  <div className="member-detail">
                    <strong>{member.name}</strong>
                    <span>{formatChannelMemberMeta(member)}</span>
                    <div className="member-controls">
                      <button
                        className="member-control-button"
                        onClick={() =>
                          setExpandedGovernanceMemberId((current) => (current === member.id ? undefined : member.id))
                        }
                        title="查看权限说明"
                        type="button"
                      >
                        <ShieldCheck size={13} aria-hidden="true" />
                        权限
                      </button>
                    </div>
                    {isPendingInvitation && (
                      <div className="member-controls" aria-label={`${member.name} 邀请处理`}>
                        <button
                          className="member-control-button positive"
                          disabled={Boolean(memberActionTargetId)}
                          onClick={() => handleMemberAction(member.id, () => onDecideInvitation(member.id, 'accept'))}
                          title="接受频道邀请"
                          type="button"
                        >
                          <UserCheck size={13} aria-hidden="true" />
                          接受
                        </button>
                        <button
                          className="member-control-button"
                          disabled={Boolean(memberActionTargetId)}
                          onClick={() => handleMemberAction(member.id, () => onDecideInvitation(member.id, 'reject'))}
                          title="拒绝频道邀请"
                          type="button"
                        >
                          <X size={13} aria-hidden="true" />
                          拒绝
                        </button>
                        <button
                          className="member-control-button"
                          disabled={Boolean(memberActionTargetId)}
                          onClick={() => handleMemberAction(member.id, () => onDecideInvitation(member.id, 'revoke'))}
                          title="撤回频道邀请"
                          type="button"
                        >
                          <RotateCcw size={13} aria-hidden="true" />
                          撤回
                        </button>
                      </div>
                    )}
                    {canShowActiveMemberControls(member) && (
                      <div className="member-controls" aria-label={`${member.name} 成员管理`}>
                        {roleEditorModel.canEdit && (
                          <button
                            className="member-control-button"
                            disabled={Boolean(memberActionTargetId)}
                            onClick={() => openRoleEditor(member)}
                            title="调整频道角色"
                            type="button"
                          >
                            <ShieldCheck size={13} aria-hidden="true" />
                            角色
                          </button>
                        )}
                        {aiRoleEditorModel.canEdit && (
                          <button
                            className="member-control-button"
                            disabled={Boolean(memberActionTargetId)}
                            onClick={() => openAiRoleEditor(member)}
                            title="调整 AI 角色和参与模式"
                            type="button"
                          >
                            <Bot size={13} aria-hidden="true" />
                            AI 设置
                          </button>
                        )}
                        <button
                          className="member-control-button danger"
                          disabled={Boolean(memberActionTargetId)}
                          onClick={() => handleMemberAction(member.id, () => onRemoveMember(member.id))}
                          title="移出频道"
                          type="button"
                        >
                          <X size={13} aria-hidden="true" />
                          移出
                        </button>
                      </div>
                    )}
                    {isAiRoleEditorOpen && (
                      <form
                        className="member-role-editor member-ai-role-editor"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void submitAiRoleChange(member);
                        }}
                      >
                        <label>
                          <span>AI 角色定位</span>
                          <input
                            aria-label={`${member.name} AI 角色定位`}
                            list={`ai-role-options-${member.id}`}
                            onChange={(event) => {
                              setAiRoleDraft(event.target.value);
                              setMemberActionError(undefined);
                            }}
                            placeholder="例如：增长分析"
                            value={aiRoleDraft}
                          />
                          <datalist id={`ai-role-options-${member.id}`}>
                            {aiRoleEditorModel.roleOptions.map((option) => (
                              <option key={option} value={option} />
                            ))}
                          </datalist>
                        </label>
                        <label>
                          <span>参与模式</span>
                          <select
                            aria-label={`${member.name} AI 参与模式`}
                            onChange={(event) => setAiModeDraft(event.target.value as Channel['aiMode'])}
                            value={aiModeDraft}
                          >
                            {aiRoleEditorModel.modeOptions.map((option) => (
                              <option key={option} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        </label>
                        <p>{aiRoleEditorModel.governanceImpact}</p>
                        <div className="member-role-editor-actions">
                          <button
                            className="member-control-button positive"
                            disabled={Boolean(memberActionTargetId) || !aiRoleDraft.trim()}
                            type="submit"
                          >
                            保存
                          </button>
                          <button
                            className="member-control-button"
                            onClick={() => {
                              setAiRoleEditorMemberId(undefined);
                              setAiRoleDraft('');
                              setAiModeDraft('协作');
                              setMemberActionError(undefined);
                            }}
                            type="button"
                          >
                            取消
                          </button>
                        </div>
                      </form>
                    )}
                    {isRoleEditorOpen && (
                      <form
                        className="member-role-editor"
                        onSubmit={(event) => {
                          event.preventDefault();
                          void submitRoleChange(member);
                        }}
                      >
                        <label>
                          <span>频道角色</span>
                          <input
                            aria-label={`${member.name} 频道角色`}
                            list={`role-options-${member.id}`}
                            onChange={(event) => {
                              setRoleDraft(event.target.value);
                              setMemberActionError(undefined);
                            }}
                            placeholder={roleEditorModel.placeholder}
                            value={roleDraft}
                          />
                          <datalist id={`role-options-${member.id}`}>
                            {roleEditorModel.options.map((option) => (
                              <option key={option} value={option} />
                            ))}
                          </datalist>
                        </label>
                        <p>{roleEditorModel.governanceImpact}</p>
                        <div className="member-role-editor-actions">
                          <button
                            className="member-control-button positive"
                            disabled={Boolean(memberActionTargetId) || !roleDraft.trim()}
                            type="submit"
                          >
                            保存
                          </button>
                          <button
                            className="member-control-button"
                            onClick={() => {
                              setRoleEditorMemberId(undefined);
                              setRoleDraft('');
                              setMemberActionError(undefined);
                            }}
                            type="button"
                          >
                            取消
                          </button>
                        </div>
                      </form>
                    )}
                    {isBusy && <p className="member-action-note">处理中...</p>}
                    {actionError && <p className="member-action-error">{actionError}</p>}
                    {isGovernanceProfileOpen && <MemberGovernanceProfileCard profile={governanceProfile} />}
                  </div>
                  <Badge tone={member.presence === 'online' ? 'positive' : 'neutral'}>{member.presence}</Badge>
                </div>
              );
            })}
          </div>
        </section>
        )}

        <section className="channel-card channel-pinned-card" aria-label="频道置顶">
          <div className="channel-card-header">
            <Pin size={17} aria-hidden="true" />
            <h3>置顶</h3>
            <span>{workspace.pinnedItems.length}</span>
          </div>
          {workspace.pinnedItems.length === 0 ? (
            <p className="empty-note">暂无置顶消息。</p>
          ) : (
            <div className="channel-pinned-list">
              {workspace.pinnedItems.map((item) => (
                <article className="channel-pinned-item" key={item.id}>
                  <strong>{item.label}</strong>
                  <span>{item.kind}</span>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="channel-card">
          <ChannelSmartPanel
            activeTab={activeTab}
            activeSmartLink={activeSmartLink}
            actions={actions}
            dailyInsight={dailyInsight}
            diffs={relatedDiffs}
            externalScannerJobs={externalScannerJobs}
            externalSources={externalSources}
            governancePolicy={governancePolicy}
            ideaCandidate={ideaCandidate}
            ideaCandidateFeedbackCounts={ideaCandidateFeedbackCounts}
            knowledgeCandidates={knowledgeCandidates}
            knowledgePacket={knowledgePacket}
            learningReview={learningReview}
            onCreateExternalSource={onCreateExternalSource}
            onCreateDailyDiff={onCreateDailyDiff}
            onQueueExternalScanJob={onQueueExternalScanJob}
            onPromoteApprovedActionToIdea={onPromoteApprovedActionToIdea}
            onPromoteDailyDiffAction={onPromoteDailyDiffAction}
            onReviewIdeaCandidate={onReviewIdeaCandidate}
            onReviewKnowledgePacket={onReviewKnowledgePacket}
            onRecordIdeaCandidateFeedback={onRecordIdeaCandidateFeedback}
            summary={summary}
            topics={relatedTopics}
            workspace={workspace}
          />
        </section>
      </aside>
      )}
      </div>
    </section>
  );
}

function IdeaCenterView({
  agentRuntimeRuns,
  channels,
  ideas,
  organizationScope,
  organizationScopeLabel,
  connectorReceipt,
  handoffOperationTimeline,
  handoffPayload,
  handoffTargetSystem,
  ideaDetail,
  postLaunchAnalysis,
  productionStatusRecord,
  researchDossier,
  readiness,
  reviewKnowledgeIntakePackage,
  reviewSession,
  selectedIdea,
  selectedIdeaId,
  userChannelPreferences,
  ownerCandidates,
  onAcceptResearchArtifact,
  onAssignOwner,
  onCompleteResearch,
  onExtractIdeaMessage,
  onJoinChannel,
  onOpenPackage,
  onOrganizationScopeChange,
  onQueueArtifactQualityRemediation,
  onQueueExperimentAction,
  onQueueResearchTaskAction,
  onRunAiResearch,
  onSendIdeaMessage,
  onToggleFollowChannel,
  onTogglePinChannel,
  setSelectedIdeaId,
  showScopeBar = true,
}: {
  agentRuntimeRuns: AgentRuntimeRun[];
  channels: Channel[];
  ideas: IdeaRecord[];
  organizationScope: OrganizationScope;
  organizationScopeLabel: string;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  handoffOperationTimeline: ProjectHandoffOperationTimeline;
  handoffPayload: ProjectHandoffPayload;
  handoffTargetSystem: ProjectManagementTargetSystem;
  ideaDetail: IdeaDetailViewModel;
  postLaunchAnalysis: PostLaunchAnalysisModel;
  productionStatusRecord: ProductionSystemStatusRecord;
  researchDossier: IdeaResearchDossier;
  readiness: ReturnType<typeof calculateReadinessScore>;
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  reviewSession: PostLaunchReviewSession;
  selectedIdea: IdeaRecord;
  selectedIdeaId: string;
  userChannelPreferences: Record<string, UserChannelPreference>;
  ownerCandidates: ChannelMember[];
  onAcceptResearchArtifact: (runId: string, artifact: AgentRuntimeResearchArtifact) => void;
  onAssignOwner: (ownerMemberId: string) => void;
  onCompleteResearch: () => void;
  onExtractIdeaMessage: (message: ChannelMessage, extractionKind: IdeaDiscussionExtractionKind) => void;
  onJoinChannel: (channelId: string) => void;
  onOpenPackage: () => void;
  onOrganizationScopeChange: (scope: OrganizationScope) => void;
  onQueueArtifactQualityRemediation: (runId: string, artifact: AgentRuntimeResearchArtifact) => void;
  onQueueExperimentAction: (card: ExperimentCard) => void;
  onQueueResearchTaskAction: (task: ResearchPlaybookTask) => void;
  onRunAiResearch: () => void;
  onSendIdeaMessage: (content: string) => void;
  onToggleFollowChannel: (channelId: string) => void;
  onTogglePinChannel: (channelId: string) => void;
  setSelectedIdeaId: (ideaId: string) => void;
  showScopeBar?: boolean;
}) {
  const canCompleteResearch = researchDossier.status === 'ready_for_human_review';
  const channelNameById = new Map(channels.map((channel) => [channel.id, channel.name]));
  const [activeIdeaTab, setActiveIdeaTab] = useState<IdeaWorkspaceTabKey>('overview');

  return (
    <section className="content-grid two-column">
      {showScopeBar && (
        <div className="wide">
          <OrganizationScopeBar
            channels={channels}
            entityCount={ideas.length}
            entityLabel="Ideas"
            organizationScope={organizationScope}
            organizationScopeLabel={organizationScopeLabel}
            userChannelPreferences={userChannelPreferences}
            onJoinChannel={onJoinChannel}
            onOrganizationScopeChange={onOrganizationScopeChange}
            onToggleFollowChannel={onToggleFollowChannel}
            onTogglePinChannel={onTogglePinChannel}
          />
        </div>
      )}

      <div className="panel">
        <PanelHeader icon={Lightbulb} title="Idea 池" detail="可论证、可评分、可转立项" />
        {ideas.length === 0 && <p className="notice-text">当前范围下还没有 Idea。可以切回全部频道或从频道讨论中确认候选。</p>}
        <div className="idea-tabs">
          {ideas.map((idea) => (
            <button
              className={selectedIdeaId === idea.id ? 'idea-tab active' : 'idea-tab'}
              key={idea.id}
              onClick={() => setSelectedIdeaId(idea.id)}
              type="button"
            >
              <span>{idea.title}</span>
              <small>{channelNameById.get(idea.sourceChannelId) ?? idea.sourceChannelId} · {idea.status}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={Gauge} title="立项准备度" detail={readiness.recommendation} />
        <div className="score-block">
          <strong>{readiness.overall}</strong>
          <span>/100</span>
        </div>
        <MetricBars dimensions={readiness.dimensions} />
        <div className="package-actions">
          <button
            className="primary-action"
            disabled={!researchDossier.projectPackageIntent.canCreateDraft}
            onClick={onOpenPackage}
            type="button"
          >
            转入立项包
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <IdeaWorkspacePanel
        activeTab={activeIdeaTab}
        agentRuntimeRuns={agentRuntimeRuns}
        canCompleteResearch={canCompleteResearch}
        channelName={channelNameById.get(selectedIdea.sourceChannelId) ?? selectedIdea.sourceChannelId}
        idea={selectedIdea}
        ideaDetail={ideaDetail}
        connectorReceipt={connectorReceipt}
        handoffOperationTimeline={handoffOperationTimeline}
        handoffPayload={handoffPayload}
        handoffTargetSystem={handoffTargetSystem}
        postLaunchAnalysis={postLaunchAnalysis}
        productionStatusRecord={productionStatusRecord}
        ownerCandidates={ownerCandidates}
        onAcceptResearchArtifact={onAcceptResearchArtifact}
        onAssignOwner={onAssignOwner}
        onCompleteResearch={onCompleteResearch}
        onExtractIdeaMessage={onExtractIdeaMessage}
        onOpenPackage={onOpenPackage}
        onQueueArtifactQualityRemediation={onQueueArtifactQualityRemediation}
        onQueueExperimentAction={onQueueExperimentAction}
        onQueueResearchTaskAction={onQueueResearchTaskAction}
        onRunAiResearch={onRunAiResearch}
        onSendIdeaMessage={onSendIdeaMessage}
        onSelectTab={setActiveIdeaTab}
        researchDossier={researchDossier}
        reviewKnowledgeIntakePackage={reviewKnowledgeIntakePackage}
        reviewSession={reviewSession}
      />
    </section>
  );
}

function IdeaOwnerAssignmentControl({
  currentOwnerMemberId,
  defaultOwnerMemberId,
  ownerCandidates,
  onAssignOwner,
}: {
  currentOwnerMemberId: string;
  defaultOwnerMemberId: string;
  ownerCandidates: ChannelMember[];
  onAssignOwner: (ownerMemberId: string) => void;
}) {
  const [draftOwnerMemberId, setDraftOwnerMemberId] = useState(defaultOwnerMemberId);

  return (
    <>
      <label className="inline-field">
        <span>Owner</span>
        <select
          aria-label="选择 Idea Owner"
          disabled={ownerCandidates.length === 0}
          onChange={(event) => setDraftOwnerMemberId(event.target.value)}
          value={draftOwnerMemberId}
        >
          {ownerCandidates.map((candidate) => (
            <option key={candidate.id} value={candidate.id}>
              {candidate.name} · {candidate.role}
            </option>
          ))}
        </select>
      </label>
      <button
        className="secondary-action"
        disabled={!draftOwnerMemberId || draftOwnerMemberId === currentOwnerMemberId}
        onClick={() => onAssignOwner(draftOwnerMemberId)}
        type="button"
      >
        确认指派 Owner
      </button>
    </>
  );
}

function IdeaDiscussionComposer({ onSendMessage }: { onSendMessage: (content: string) => void }) {
  const [draftMessage, setDraftMessage] = useState('');
  const canSend = draftMessage.trim().length > 0;

  const handleSubmit = () => {
    if (!canSend) {
      return;
    }

    onSendMessage(draftMessage);
    setDraftMessage('');
  };

  return (
    <form
      className="composer idea-discussion-composer"
      onSubmit={(event) => {
        event.preventDefault();
        handleSubmit();
      }}
    >
      <textarea
        aria-label="Idea 讨论输入"
        className="composer-input"
        onChange={(event) => setDraftMessage(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            handleSubmit();
          }
        }}
        placeholder="补充判断、证据、反例或 @AI 请求调研"
        rows={2}
        value={draftMessage}
      />
      <div className="composer-tools">
        <span>消息会写入来源频道，并带上当前 Idea 引用</span>
        <button className="primary-action" disabled={!canSend} type="submit">
          发送 Idea 讨论
          <Send size={15} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

function IdeaDiscussionMessageCard({
  idea,
  message,
  onExtractMessage,
}: {
  idea: IdeaRecord;
  message: ChannelMessage;
  onExtractMessage: (message: ChannelMessage, extractionKind: IdeaDiscussionExtractionKind) => void;
}) {
  const extractionState = resolveIdeaDiscussionExtractionState(idea, message);
  const renderExtractionButton = (extractionKind: IdeaDiscussionExtractionKind) => {
    const label = ideaDiscussionExtractionLabelByKind[extractionKind];
    const isExtracted = extractionState[extractionKind];

    return (
      <button
        className={isExtracted ? 'ghost-action extracted' : 'ghost-action'}
        disabled={isExtracted}
        onClick={() => onExtractMessage(message, extractionKind)}
        type="button"
      >
        {isExtracted ? `已提取${label}` : `提取为${label}`}
      </button>
    );
  };

  return (
    <div className="idea-discussion-message-row" role="group" aria-label={`讨论消息：${message.content}`}>
      <ChannelMessageBubble message={message} onOpenSummary={() => undefined} />
      <div className="message-actions idea-extraction-actions" aria-label="提取讨论信号">
        {renderExtractionButton('evidence')}
        {renderExtractionButton('assumption')}
        {renderExtractionButton('counter_evidence')}
        {renderExtractionButton('risk')}
      </div>
    </div>
  );
}

function IdeaEvidenceSignalSummary({ idea }: { idea: IdeaRecord }) {
  const counterEvidence = idea.counterEvidence ?? [];

  return (
    <section className="idea-signal-summary" role="group" aria-label="Idea 证据信号分组">
      <article className="idea-signal-column evidence">
        <div className="channel-card-header compact">
          <CheckCircle2 size={16} aria-hidden="true" />
          <h3>支持证据</h3>
          <span>{idea.evidence.length} 条</span>
        </div>
        <div className="signal-chip-list">
          {idea.evidence.map((evidence) => (
            <div className="signal-chip" key={evidence.id}>
              <strong>{evidence.label}</strong>
              <span>强度 {Math.round(evidence.strength * 100)}/100</span>
            </div>
          ))}
        </div>
      </article>
      <article className="idea-signal-column counter-evidence">
        <div className="channel-card-header compact">
          <CircleAlert size={16} aria-hidden="true" />
          <h3>反证</h3>
          <span>{counterEvidence.length} 条</span>
        </div>
        <div className="signal-chip-list">
          {counterEvidence.length > 0 ? (
            counterEvidence.map((item) => (
              <div className="signal-chip" key={item.id}>
                <strong>{item.label}</strong>
                <span>{item.sourceMessageId ? '来自讨论消息' : '反证材料'} · 强度 {Math.round(item.strength * 100)}/100</span>
              </div>
            ))
          ) : (
            <p className="empty-inline">暂无结构化反证</p>
          )}
        </div>
      </article>
      <article className="idea-signal-column risk">
        <div className="channel-card-header compact">
          <ShieldCheck size={16} aria-hidden="true" />
          <h3>风险</h3>
          <span>{idea.risks.length} 个</span>
        </div>
        <div className="signal-chip-list">
          {idea.risks.map((risk) => (
            <div className="signal-chip" key={risk}>
              <strong>{risk}</strong>
              <span>执行约束</span>
            </div>
          ))}
        </div>
      </article>
    </section>
  );
}

function IdeaWorkspacePanel({
  activeTab,
  agentRuntimeRuns,
  canCompleteResearch,
  channelName,
  idea,
  ideaDetail,
  connectorReceipt,
  handoffOperationTimeline,
  handoffPayload,
  handoffTargetSystem,
  postLaunchAnalysis,
  productionStatusRecord,
  ownerCandidates,
  onAcceptResearchArtifact,
  onAssignOwner,
  onCompleteResearch,
  onExtractIdeaMessage,
  onOpenPackage,
  onQueueArtifactQualityRemediation,
  onQueueExperimentAction,
  onQueueResearchTaskAction,
  onRunAiResearch,
  onSendIdeaMessage,
  onSelectTab,
  researchDossier,
  reviewKnowledgeIntakePackage,
  reviewSession,
}: {
  activeTab: IdeaWorkspaceTabKey;
  agentRuntimeRuns: AgentRuntimeRun[];
  canCompleteResearch: boolean;
  channelName: string;
  idea: IdeaRecord;
  ideaDetail: IdeaDetailViewModel;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  handoffOperationTimeline: ProjectHandoffOperationTimeline;
  handoffPayload: ProjectHandoffPayload;
  handoffTargetSystem: ProjectManagementTargetSystem;
  postLaunchAnalysis: PostLaunchAnalysisModel;
  productionStatusRecord: ProductionSystemStatusRecord;
  ownerCandidates: ChannelMember[];
  onAcceptResearchArtifact: (runId: string, artifact: AgentRuntimeResearchArtifact) => void;
  onAssignOwner: (ownerMemberId: string) => void;
  onCompleteResearch: () => void;
  onExtractIdeaMessage: (message: ChannelMessage, extractionKind: IdeaDiscussionExtractionKind) => void;
  onOpenPackage: () => void;
  onQueueArtifactQualityRemediation: (runId: string, artifact: AgentRuntimeResearchArtifact) => void;
  onQueueExperimentAction: (card: ExperimentCard) => void;
  onQueueResearchTaskAction: (task: ResearchPlaybookTask) => void;
  onRunAiResearch: () => void;
  onSendIdeaMessage: (content: string) => void;
  onSelectTab: (tab: IdeaWorkspaceTabKey) => void;
  researchDossier: IdeaResearchDossier;
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  reviewSession: PostLaunchReviewSession;
}) {
  const lifecycleStage = resolveIdeaLifecycleStage(idea.status);
  const ownerName = ideaDetail.header.ownerName;
  const persistedOwnerCandidate = ownerCandidates.find((candidate) => candidate.name === idea.ownerName);
  const currentOwnerMemberId = persistedOwnerCandidate?.id ?? '';
  const defaultDraftOwnerMemberId = persistedOwnerCandidate?.id ?? ownerCandidates[0]?.id ?? '';
  const externalDocumentIdsByKey = new Map(
    connectorReceipt?.externalDocumentIds?.map((document) => [document.externalKey, document.externalId]) ?? [],
  );
  const handoffTargetLabel =
    handoffTargetOptions.find((option) => option.key === handoffTargetSystem)?.label ?? handoffTargetSystem;
  const validationDossier = buildValidationDossier({
    idea,
    ideaDetail,
    researchDossier,
  });
  const researchExecutionPlan = buildResearchPlaybookExecutionPlan({
    dossier: researchDossier,
    idea,
  });
  const researchArtifactRows = agentRuntimeRuns
    .filter((run) => run.ideaId === idea.id)
    .flatMap((run) =>
      (run.researchArtifacts ?? []).map((artifact) => ({
        artifact,
        run,
      })),
    );

  return (
    <div className="panel wide">
      <PanelHeader icon={FileText} title={idea.title} detail={`${lifecycleStage} · ${ownerName}`} />
      <div className="segmented idea-workspace-tabs" role="group" aria-label="Idea 详情标签">
        {ideaWorkspaceTabs.map((tab) => (
          <button
            className={activeTab === tab.key ? 'segment active' : 'segment'}
            key={tab.key}
            onClick={() => onSelectTab(tab.key)}
            title={tab.description}
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="idea-workspace-body">
          <p className="body-copy">{idea.summary}</p>
          <StructuredList
            items={[
              ['Owner', ownerName],
              ['来源频道', channelName],
              ['生命周期', lifecycleStage],
              ['产品类型', idea.productType],
              ['成功指标', idea.successMetrics.join('、')],
              ['下一步', researchDossier.feasibility.rationale],
              ['讨论消息', `${ideaDetail.discussion.messages.length} 条`],
              ['知识素材', `${ideaDetail.review.knowledgeArtifactCount} 条待沉淀`],
            ]}
          />
          <div className="package-actions">
            <IdeaOwnerAssignmentControl
              currentOwnerMemberId={currentOwnerMemberId}
              defaultOwnerMemberId={defaultDraftOwnerMemberId}
              key={`${idea.id}:${defaultDraftOwnerMemberId}`}
              ownerCandidates={ownerCandidates}
              onAssignOwner={onAssignOwner}
            />
            <button className="secondary-action" disabled={!ideaDetail.research.canRunAiResearch} onClick={onRunAiResearch} type="button">
              AI 辅助调研
            </button>
          </div>
        </div>
      )}

      {activeTab === 'discussion' && (
        <div className="idea-discussion-workspace">
          <div className="message-stream im-stream compact-list">
            {ideaDetail.discussion.messages.map((message) => (
              <IdeaDiscussionMessageCard
                idea={idea}
                key={message.id}
                message={message}
                onExtractMessage={onExtractIdeaMessage}
              />
            ))}
            <article className="message">
              <div className="avatar">{ownerName.slice(0, 1)}</div>
              <div className="message-body">
                <div className="message-meta">
                  <strong>{ownerName}</strong>
                  <span>Idea Owner · 待确认</span>
                </div>
                <p>围绕“{idea.title}”补齐业务判断、反例和推进约束。</p>
              </div>
            </article>
            <article className="message ai">
              <div className="avatar ai-avatar">A</div>
              <div className="message-body">
                <div className="message-meta">
                  <strong>AI 调研员</strong>
                  <span>可行性辅助 · {researchDossier.status}</span>
                </div>
                <p>{researchDossier.researchQuestions[0] ?? '等待补充研究问题。'}</p>
              </div>
            </article>
          </div>
          <IdeaDiscussionComposer onSendMessage={onSendIdeaMessage} />
        </div>
      )}

      {activeTab === 'evidence' && (
        <div className="idea-evidence-workspace">
          <IdeaEvidenceSignalSummary idea={idea} />

          <section>
            <div className="channel-card-header compact">
              <Gauge size={17} aria-hidden="true" />
              <h3>成熟度解释</h3>
              <span>{ideaDetail.maturity.overall}/100</span>
            </div>
            <div className="idea-maturity-grid">
              {ideaDetail.maturity.dimensions.map((dimension) => (
                <article className="maturity-card" key={dimension.key}>
                  <div>
                    <strong>{dimension.label}</strong>
                    <span>{dimension.score}/100</span>
                  </div>
                  <p>{dimension.rationale}</p>
                </article>
              ))}
            </div>
          </section>

          <section>
            <div className="channel-card-header compact">
              <ListChecks size={17} aria-hidden="true" />
              <h3>假设台账</h3>
              <span>
                {ideaDetail.hypothesisLedger.supportedCount} 支持 · {ideaDetail.hypothesisLedger.unresolvedCount} 待证
              </span>
            </div>
            <div className="hypothesis-list">
              {ideaDetail.hypothesisLedger.hypotheses.map((hypothesis) => (
                <article className="hypothesis-row" key={hypothesis.id}>
                  <div>
                    <strong>{hypothesis.statement}</strong>
                    <span>{hypothesis.status} · 证据 {hypothesis.evidenceRefs.length} · 反证 {hypothesis.counterEvidenceRefs.length}</span>
                  </div>
                  <div className="reaction-strip compact">
                    <span>赞 {hypothesis.reactionSummary.support}</span>
                    <span>疑问 {hypothesis.reactionSummary.questions}</span>
                    <span>反例 {hypothesis.reactionSummary.counterEvidence}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section>
            <div className="channel-card-header compact">
              <Network size={17} aria-hidden="true" />
              <h3>证据图谱</h3>
              <span>{ideaDetail.evidenceGraph.links.length} 关系</span>
            </div>
            <div className="evidence-graph-list">
              {ideaDetail.evidenceGraph.nodes.slice(0, 8).map((node) => (
                <article className={`evidence-node ${node.type}`} key={node.id}>
                  <strong>{node.label}</strong>
                  <span>{node.type}</span>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'research' && (
        <>
          {researchDossier.researchPlaybook && <ResearchPlaybookPanel playbook={researchDossier.researchPlaybook} />}
          <ResearchTaskQueuePanel plan={researchExecutionPlan} onQueueResearchTaskAction={onQueueResearchTaskAction} />
          {researchArtifactRows.length > 0 && (
            <section className="research-task-panel" role="group" aria-label="Agent 调研产物">
              <div className="channel-card-header compact">
                <DatabaseZap size={17} aria-hidden="true" />
                <h3>Agent 调研产物</h3>
                <span>{researchArtifactRows.length} 个产物</span>
              </div>
              <div className="research-task-grid">
                {researchArtifactRows.map(({ artifact, run }) => {
                  const isAccepted = idea.evidence.some(
                    (evidence) => evidence.id === `ev-agent-artifact-${artifact.id}`,
                  );
                  const scorecard = buildResearchArtifactQualityScorecard(artifact);
                  const isQualityBlocked = scorecard.gate !== 'ready_for_human_review';
                  const gateTone = scorecard.gate === 'ready_for_human_review' ? 'positive' : 'warn';
                  const acceptanceButtonLabel = isAccepted
                    ? '已采纳'
                    : isQualityBlocked
                      ? scorecard.gateLabel
                      : '采纳为判断材料';

                  return (
                    <article className="research-task-card" key={`${run.id}:${artifact.id}`}>
                      <div className="research-task-card-main">
                        <div>
                          <strong>{artifact.title}</strong>
                          <span>
                            {run.actor} · 置信度 {Math.round(artifact.confidence * 100)}%
                          </span>
                        </div>
                        <div className="package-actions compact">
                          <Badge tone={run.status === 'succeeded' ? 'positive' : run.status === 'failed' ? 'warn' : 'accent'}>
                            {run.status}
                          </Badge>
                          <button
                            className="secondary-action compact"
                            disabled={isAccepted || isQualityBlocked}
                            onClick={isAccepted || isQualityBlocked ? undefined : () => onAcceptResearchArtifact(run.id, artifact)}
                            type="button"
                          >
                            {acceptanceButtonLabel}
                          </button>
                          {isQualityBlocked && !isAccepted && (
                            <button
                              className="secondary-action compact"
                              onClick={() => onQueueArtifactQualityRemediation(run.id, artifact)}
                              type="button"
                            >
                              生成补证行动
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="research-artifact-quality">
                        <div>
                          <strong>质量 {scorecard.overall}/100</strong>
                          <span>{scorecard.reviewNotes[0]}</span>
                        </div>
                        <Badge tone={gateTone}>{scorecard.gateLabel}</Badge>
                      </div>
                      <div className="research-artifact-dimensions" aria-label={`${artifact.title}质量维度`}>
                        {scorecard.dimensions.map((dimension) => (
                          <span className={dimension.status} key={`${artifact.id}:quality:${dimension.key}`}>
                            {dimension.label} {dimension.score}
                          </span>
                        ))}
                      </div>
                      <p>{artifact.summary}</p>
                      <div className="research-playbook-tags" aria-label={`${artifact.title}证据引用`}>
                        {artifact.evidenceRefs.slice(0, 5).map((ref) => (
                          <span key={`${artifact.id}:evidence:${ref}`}>证据 {ref}</span>
                        ))}
                      </div>
                      <div className="research-playbook-tags" aria-label={`${artifact.title}风险与建议`}>
                        {artifact.riskSignals.slice(0, 3).map((risk) => (
                          <span key={`${artifact.id}:risk:${risk}`}>风险 {risk}</span>
                        ))}
                        {artifact.nextActions.slice(0, 3).map((action) => (
                          <span key={`${artifact.id}:next:${action}`}>建议 {action}</span>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
          <div className="validation-dossier">
            <div className="channel-card-header compact">
              <ShieldCheck size={17} aria-hidden="true" />
              <h3>验证档案</h3>
              <span>{validationDossier.status}</span>
            </div>
            <div className="validation-section-grid" role="group" aria-label="验证档案分区">
              <ValidationSection title="事实" items={validationDossier.facts} sources={validationDossier.sectionSources.facts} />
              <ValidationSection
                title="证据主张"
                items={validationDossier.evidenceBackedClaims}
                sources={validationDossier.sectionSources.evidenceBackedClaims}
              />
              <ValidationSection title="AI 推断" items={validationDossier.aiInferences} sources={validationDossier.sectionSources.aiInferences} />
              <ValidationSection title="未知问题" items={validationDossier.openQuestions} sources={validationDossier.sectionSources.openQuestions} />
              <ValidationSection title="反证" items={validationDossier.counterEvidence} sources={validationDossier.sectionSources.counterEvidence} />
              <ValidationSection title="风险" items={validationDossier.risks} sources={validationDossier.sectionSources.risks} />
              <ValidationSection
                title="建议"
                items={[validationDossier.recommendation.rationale]}
                sources={validationDossier.sectionSources.recommendation}
              />
            </div>
            <div className="experiment-card-list">
              {validationDossier.experimentCards.map((card) => (
                <article className="experiment-card" key={card.id}>
                  <div>
                    <strong>{card.title}</strong>
                    <span>{card.status} · {card.successMetric}</span>
                  </div>
                  <button className="secondary-action compact" onClick={() => onQueueExperimentAction(card)} type="button">
                    加入行动队列
                  </button>
                  <p>{card.method}</p>
                </article>
              ))}
            </div>
          </div>
          <div className="research-summary">
            <div>
              <span>可行性</span>
              <strong>{researchDossier.feasibility.score}/100</strong>
            </div>
            <div>
              <span>系统建议</span>
              <strong>{researchDossier.feasibility.recommendation}</strong>
            </div>
            <div>
              <span>立项包</span>
              <strong>{researchDossier.targetProjectPackageId}</strong>
            </div>
          </div>
          <p className="body-copy">{researchDossier.feasibility.rationale}</p>
          <StructuredList
            items={[
              ['关键发现', researchDossier.keyFindings.join('；')],
              ['待证问题', researchDossier.researchQuestions.join('；')],
              ['实验建议', researchDossier.suggestedExperiments.join('；')],
            ]}
          />
          <div className="research-signal-grid">
            <section>
              <h3>内部信号</h3>
              {researchDossier.internalSignals.slice(0, 3).map((signal) => (
                <article className="smart-mini-row" key={signal.id}>
                  <strong>{signal.label}</strong>
                  <span>{signal.sourceType} · {Math.round(signal.strength * 100)}%</span>
                </article>
              ))}
            </section>
            <section>
              <h3>外部/变化信号</h3>
              {researchDossier.externalSignals.slice(0, 3).map((signal) => (
                <article className="smart-mini-row" key={signal.id}>
                  <strong>{signal.label}</strong>
                  <span>{signal.sourceType} · {Math.round(signal.strength * 100)}%</span>
                </article>
              ))}
            </section>
          </div>
          <div className="package-actions">
            <button className="secondary-action" disabled={!canCompleteResearch} onClick={onCompleteResearch} type="button">
              {canCompleteResearch ? '确认验证档案' : '验证档案已确认'}
            </button>
            <button className="secondary-action" disabled={!ideaDetail.research.canRunAiResearch} onClick={onRunAiResearch} type="button">
              运行 Agent Runtime
            </button>
          </div>
        </>
      )}

      {activeTab === 'package' && (
        <div className="idea-workspace-body">
          <StructuredList
            items={[
              ['目标立项包', researchDossier.targetProjectPackageId],
              ['是否可创建', researchDossier.projectPackageIntent.canCreateDraft ? '可以创建草案' : '仍有阻塞'],
              ['阻塞项', researchDossier.projectPackageIntent.blockers.join('；') || '无'],
            ]}
          />
          <div className="package-actions">
            <button
              className="primary-action"
              disabled={!researchDossier.projectPackageIntent.canCreateDraft}
              onClick={onOpenPackage}
              type="button"
            >
              查看立项包
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {activeTab === 'handoff' && (
        <div className="idea-workspace-body">
          <HandoffOperationTimeline timeline={handoffOperationTimeline} compact />
          <StructuredList
            items={[
              ['目标系统', handoffTargetLabel],
              ['交接状态', connectorReceipt?.status ?? handoffPayload.status],
              ['外部项目 ID', connectorReceipt?.externalProjectId ?? '待生成'],
              ['外部任务', `${handoffPayload.workItems.length} 个`],
              ['外部文档', `${handoffPayload.documents.length} 份：Pages / 需求文档 / 设计文档`],
              [
                '当前状态',
                researchDossier.projectPackageIntent.canCreateDraft ? '等待立项审批后推送' : '等待补齐立项条件',
              ],
            ]}
          />
          <div className="handoff-preview">
            {handoffPayload.documents.map((document) => (
              <article className="handoff-row" key={document.externalKey}>
                <div>
                  <strong>{document.title}</strong>
                  <span>
                    {document.kind} · {externalDocumentIdsByKey.get(document.externalKey) ?? '外部链接待生成'}
                  </span>
                </div>
                <Badge tone={externalDocumentIdsByKey.has(document.externalKey) ? 'positive' : 'accent'}>
                  {document.labels.at(-1) ?? 'document'}
                </Badge>
              </article>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'analysis' && (
        <div className="idea-workspace-body">
          <StructuredList
            items={[
              ['上线状态', productionStatusRecord.status],
              ['外部项目', productionStatusRecord.externalProjectId ?? '等待生产系统回写'],
              ['任务完成', `${productionStatusRecord.taskCompletionRate}%`],
              ['文档完成', `${productionStatusRecord.documentCompletionRate}%`],
              ['达成率', `${postLaunchAnalysis.overallAchievementRate}%`],
              ['分析结论', postLaunchAnalysis.summary],
            ]}
          />
          <div className="review-signal-list">
            {postLaunchAnalysis.metricModels.map((metric) => (
              <article className="review-signal-row" key={metric.id}>
                <div>
                  <div className="candidate-meta">
                    <Badge tone={metric.achieved ? 'positive' : 'warn'}>
                      {metric.achieved ? '已达成' : '待复盘'}
                    </Badge>
                    <Badge>{metric.eventName}</Badge>
                  </div>
                  <h3>{metric.metric}</h3>
                  <p>{metric.interpretation}</p>
                  <span>{metric.databaseTable}.{metric.databaseField}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'review' && (
        <div className="idea-workspace-body">
          <StructuredList
            items={[
              ['复盘会', reviewSession.title],
              ['复盘状态', reviewSession.status],
              ['参与者', reviewSession.participants.map((participant) => `${participant.name}(${participant.type})`).join('、')],
              ['知识包', reviewSession.knowledgeIntakePackageId],
              ['知识素材', `${reviewKnowledgeIntakePackage.artifacts.length} 条`],
              ['知识去向', reviewKnowledgeIntakePackage.targetKnowledgeBase],
            ]}
          />
          <div className="review-signal-list">
            {reviewSession.agenda.map((agenda) => (
              <article className="review-signal-row" key={agenda}>
                <div>
                  <h3>{agenda}</h3>
                  <span>{reviewSession.decisions.join('；')}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function KnowledgeSyncView({
  candidates,
  channels,
  demoToolsEnabled,
  knowledgeInteractions,
  learningEntries,
  learningSummary,
  organizationScope,
  organizationScopeLabel,
  userChannelPreferences,
  onJoinChannel,
  onLearningSync,
  onOrganizationScopeChange,
  onReview,
  onSimulateKnowledgeCallback,
  onToggleFollowChannel,
  onTogglePinChannel,
}: {
  candidates: KnowledgeCandidate[];
  channels: Channel[];
  demoToolsEnabled: boolean;
  knowledgeInteractions: KnowledgeInteractionInboxRow[];
  learningEntries: WorkOrderLearningEntry[];
  learningSummary: WorkOrderLearningSummary;
  organizationScope: OrganizationScope;
  organizationScopeLabel: string;
  userChannelPreferences: Record<string, UserChannelPreference>;
  onJoinChannel: (channelId: string) => void;
  onLearningSync: (entryId: string) => void;
  onOrganizationScopeChange: (scope: OrganizationScope) => void;
  onReview: (candidateId: string, decision: 'approve' | 'reject') => void;
  onSimulateKnowledgeCallback: () => void;
  onToggleFollowChannel: (channelId: string) => void;
  onTogglePinChannel: (channelId: string) => void;
}) {
  const temporaryCount = candidates.filter((candidate) => candidate.targetZone === '临时区').length;
  const candidateCount = candidates.filter((candidate) => candidate.targetZone === '候选区').length;
  const pendingCallbackApprovalCount = knowledgeInteractions.filter((interaction) => interaction.pendingApproval).length;
  const channelNameById = new Map(channels.map((channel) => [channel.id, channel.name]));

  return (
    <section className="content-grid two-column">
      <div className="wide">
        <OrganizationScopeBar
          channels={channels}
          entityCount={candidates.length}
          entityLabel="知识候选"
          organizationScope={organizationScope}
          organizationScopeLabel={organizationScopeLabel}
          userChannelPreferences={userChannelPreferences}
          onJoinChannel={onJoinChannel}
          onOrganizationScopeChange={onOrganizationScopeChange}
          onToggleFollowChannel={onToggleFollowChannel}
          onTogglePinChannel={onTogglePinChannel}
        />
      </div>

      <div className="panel wide">
        <PanelHeader icon={DatabaseZap} title="知识素材网关" detail="对接外部知识库" />
        <div className="knowledge-gateway-summary">
          <div>
            <span>临时区</span>
            <strong>{temporaryCount}</strong>
          </div>
          <div>
            <span>候选区</span>
            <strong>{candidateCount}</strong>
          </div>
          <div>
            <span>待回流</span>
            <strong>{learningSummary.readyToSync}</strong>
          </div>
          <div>
            <span>已同步</span>
            <strong>{learningSummary.synced}</strong>
          </div>
          <div>
            <span>回调审批</span>
            <strong>{pendingCallbackApprovalCount}</strong>
          </div>
        </div>
        <p className="body-copy">
          低风险认知变化自动同步到临时区；Idea、模式、假设和执行经验进入候选区或专题知识区，等待管理员确认。
        </p>
        {demoToolsEnabled && (
          <div className="workflow-actions">
            <button className="secondary-action" onClick={onSimulateKnowledgeCallback} type="button">
              接收示例回调
            </button>
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={DatabaseZap} title="知识平台回调收件箱" detail={`${knowledgeInteractions.length} 条`} />
        {knowledgeInteractions.length === 0 && (
          <p className="notice-text">知识管理/本体平台回传知识缺口、相似案例或本体冲突后，会在这里形成可审计记录。</p>
        )}
        <div className="learning-list">
          {knowledgeInteractions.map((interaction) => (
            <article className="learning-row" key={interaction.id}>
              <div>
                <div className="candidate-meta">
                  <Badge
                    tone={
                      interaction.severity === 'critical'
                        ? 'warn'
                        : interaction.severity === 'positive'
                          ? 'positive'
                          : interaction.severity === 'attention'
                            ? 'accent'
                            : 'neutral'
                    }
                  >
                    {interaction.callbackKind}
                  </Badge>
                  <Badge>{interaction.status}</Badge>
                  <Badge>{interaction.channelLabel}</Badge>
                  {interaction.pendingApproval && <Badge tone="warn">待审批</Badge>}
                </div>
                <h3>{interaction.summary}</h3>
                <div className="learning-meta">
                  <span>机会 {interaction.opportunityLabel}</span>
                  <span>信号 {interaction.signalCount}</span>
                  <span>本体 {interaction.ontologyRefs.length}</span>
                  <span>来源 {interaction.sourceRefs.length}</span>
                  <span>{interaction.knowledgeBaseLabel}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={FileText} title="候选知识对象" detail={`${candidates.length} 条`} />
        <div className="candidate-list">
          {candidates.map((candidate) => (
            <article className="candidate-row" key={candidate.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone={candidate.targetZone === '候选区' ? 'accent' : 'neutral'}>{candidate.targetZone}</Badge>
                  <Badge>{candidate.type}</Badge>
                  <Badge>{channelNameById.get(candidate.sourceChannelId) ?? candidate.sourceChannelId}</Badge>
                </div>
                <h3>{candidate.title}</h3>
                <p>{candidate.summary}</p>
              </div>
              <div className="confidence">
                <strong>{Math.round(candidate.confidence * 100)}%</strong>
                <span>{candidate.reviewStatus}</span>
              </div>
              {candidate.reviewStatus !== 'approved' && candidate.reviewStatus !== 'rejected' && (
                <div className="workflow-actions">
                  <button className="secondary-action" onClick={() => onReview(candidate.id, 'approve')} type="button">
                    确认
                  </button>
                  <button className="ghost-action" onClick={() => onReview(candidate.id, 'reject')} type="button">
                    驳回
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={BrainCircuit} title="执行学习回流" detail={`${learningSummary.total} 条`} />
        {learningEntries.length === 0 && (
          <p className="notice-text">完成生产工单后，系统会自动生成可写回知识库的经验、证据、风险和指标条目。</p>
        )}
        <div className="learning-list">
          {learningEntries.map((entry) => (
            <article className="learning-row" key={entry.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone="accent">{entry.targetKnowledgeZone}</Badge>
                  <Badge>{entry.type}</Badge>
                  <Badge tone={entry.syncStatus === 'synced' ? 'positive' : 'neutral'}>{entry.syncStatus}</Badge>
                </div>
                <h3>{entry.title}</h3>
                <p>{entry.summary}</p>
                <div className="learning-meta">
                  <span>制品 {entry.sourceArtifactIds.length}</span>
                  <span>置信度 {Math.round(entry.confidence * 100)}%</span>
                  <span>假设 {entry.traceability.assumptionIds.length}</span>
                  <span>风险 {entry.traceability.riskIds.length}</span>
                  <span>知识 {entry.traceability.knowledgeIds.length}</span>
                  <span>指标 {entry.traceability.successMetric ?? '无'}</span>
                </div>
                <p className="notice-text">{entry.recommendedNextAction}</p>
              </div>
              <button
                className="secondary-action"
                disabled={entry.syncStatus === 'synced'}
                onClick={() => onLearningSync(entry.id)}
                type="button"
              >
                {entry.syncStatus === 'synced' ? '已同步' : '同步知识库'}
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function LearningLoopView({
  analysisModel,
  knowledgeIntakePackage,
  promotedActionIds,
  productionStatusRecord,
  review,
  reviewBundleSource,
  reviewBundleStatus,
  reviewImpactStatus,
  reviewSession,
  onApplyLearningLoopImpact,
  onOpenKnowledge,
  onOpenWorkOrders,
  onPromoteAction,
  onRefreshPostLaunchReview,
  onSyncKnowledgeIntake,
}: {
  analysisModel: PostLaunchAnalysisModel;
  knowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  promotedActionIds: Record<string, boolean>;
  productionStatusRecord: ProductionSystemStatusRecord;
  review: LearningLoopReview;
  reviewBundleSource: 'backend' | 'local';
  reviewBundleStatus?: string;
  reviewImpactStatus?: string;
  reviewSession: PostLaunchReviewSession;
  onApplyLearningLoopImpact: () => void;
  onOpenKnowledge: () => void;
  onOpenWorkOrders: () => void;
  onPromoteAction: (actionId: string) => void;
  onRefreshPostLaunchReview: () => void;
  onSyncKnowledgeIntake: () => void;
}) {
  const metricTrackingCount = review.metricSignals.filter((signal) => signal.status === 'tracking').length;
  const statusTone: Record<LearningLoopReview['status'], 'neutral' | 'accent' | 'positive' | 'warn'> = {
    collecting: 'warn',
    ready_for_review: 'accent',
    closed_loop: 'positive',
  };

  return (
    <section className="content-grid two-column">
      <div className="panel wide">
        <PanelHeader icon={RefreshCw} title="复盘学习" detail={review.status} />
        <div className="review-summary">
          <div>
            <span>闭环状态</span>
            <strong>{review.status}</strong>
          </div>
          <div>
            <span>健康度</span>
            <strong>{review.healthScore}</strong>
          </div>
          <div>
            <span>学习同步</span>
            <strong>{review.syncedLearningEntries}/{review.totalLearningEntries}</strong>
          </div>
          <div>
            <span>指标追踪</span>
            <strong>{metricTrackingCount}/{review.metricSignals.length}</strong>
          </div>
        </div>
        <div className="review-health">
          <meter value={review.healthScore} min={0} max={100} />
          <Badge tone={statusTone[review.status]}>{review.status}</Badge>
        </div>
        <p className="body-copy">{review.narrative}</p>
        <div className="workflow-actions">
          <button className="primary-action" onClick={onRefreshPostLaunchReview} type="button">
            刷新后端复盘模型
            <RefreshCw size={16} aria-hidden="true" />
          </button>
          <button className="secondary-action" onClick={onApplyLearningLoopImpact} type="button">
            应用复盘影响
          </button>
          <button className="secondary-action" onClick={onOpenWorkOrders} type="button">
            查看生产工单
          </button>
          <button className="secondary-action" onClick={onOpenKnowledge} type="button">
            查看知识素材
          </button>
          <button className="secondary-action" onClick={onSyncKnowledgeIntake} type="button">
            同步复盘知识包
          </button>
        </div>
        <p className="notice-text">
          复盘来源：{reviewBundleSource === 'backend' ? '后端 post-launch review bundle' : '本地实时投影'}
          {reviewBundleStatus ? ` · ${reviewBundleStatus}` : ''}
          {reviewImpactStatus ? ` · ${reviewImpactStatus}` : ''}
        </p>
      </div>

      <div className="panel wide">
        <PanelHeader icon={Gauge} title="上线效果分析" detail={analysisModel.status} />
        <div className="review-summary">
          <div>
            <span>生产状态</span>
            <strong>{productionStatusRecord.status}</strong>
          </div>
          <div>
            <span>外部项目</span>
            <strong>{productionStatusRecord.externalProjectId ?? '待回写'}</strong>
          </div>
          <div>
            <span>任务完成</span>
            <strong>{productionStatusRecord.taskCompletionRate}%</strong>
          </div>
          <div>
            <span>指标达成</span>
            <strong>{analysisModel.overallAchievementRate}%</strong>
          </div>
        </div>
        <p className="body-copy">{analysisModel.summary}</p>
      </div>

      <div className="panel">
        <PanelHeader icon={DatabaseZap} title="知识库 Intake" detail={knowledgeIntakePackage.status} />
        <StructuredList
          items={[
            ['复盘会', reviewSession.title],
            ['参与者', `${reviewSession.participants.length} 位`],
            ['素材', `${knowledgeIntakePackage.artifacts.length} 条`],
            ['同步状态', review.knowledgeSync.status],
            ['目标库', review.knowledgeSync.targetZones.join('、') || '待生成'],
            ['本体更新', knowledgeIntakePackage.ontologyUpdates.join('；')],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader icon={CircleAlert} title="失败模式" detail={`${review.failurePatterns.length} 条`} />
        {review.failurePatterns.length === 0 && <p className="notice-text">当前没有发现未达成指标或失败模式。</p>}
        <div className="review-signal-list">
          {review.failurePatterns.map((pattern) => (
            <article className="review-signal-row" key={pattern.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone="warn">{pattern.severity}</Badge>
                  <Badge>{pattern.sourceRefs.length} refs</Badge>
                </div>
                <h3>{pattern.title}</h3>
                <p>{pattern.recommendedAction}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={DatabaseZap} title="可复用模式" detail={`${review.reusablePatterns.length} 条`} />
        {review.reusablePatterns.length === 0 && <p className="notice-text">同步学习条目后，这里会沉淀可复用模式。</p>}
        <div className="review-signal-list">
          {review.reusablePatterns.map((pattern) => (
            <article className="review-signal-row" key={pattern.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone="positive">{pattern.targetKnowledgeZone}</Badge>
                  <Badge>{Math.round(pattern.confidence * 100)}%</Badge>
                </div>
                <h3>{pattern.title}</h3>
                <p>{pattern.recommendedAction}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={Gauge} title="指标信号" detail={`${review.metricSignals.length} 项`} />
        <div className="review-signal-list">
          {review.metricSignals.map((signal) => (
            <article className="review-signal-row" key={signal.id}>
              <div>
                <h3>{signal.label}</h3>
                <span>置信度 {Math.round(signal.confidence * 100)}%</span>
              </div>
              <Badge tone={signal.status === 'tracking' ? 'positive' : 'warn'}>{signal.status}</Badge>
            </article>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={BrainCircuit} title="学习信号" detail={`${review.signals.length} 条`} />
        {review.signals.length === 0 && <p className="notice-text">同步执行学习后，这里会出现可复盘的信号。</p>}
        <div className="review-signal-list">
          {review.signals.map((signal) => (
            <article className="review-signal-row" key={signal.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone="accent">{signal.targetKnowledgeZone}</Badge>
                  <Badge>{Math.round(signal.confidence * 100)}%</Badge>
                </div>
                <h3>{signal.title}</h3>
                <p>{signal.recommendedNextAction}</p>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ListChecks} title="复盘行动建议" detail={`${review.suggestedActions.length} 条`} />
        {review.suggestedActions.length === 0 && (
          <p className="notice-text">当前还没有可推进的行动建议；先完成工单并同步学习条目。</p>
        )}
        <div className="review-action-list">
          {review.suggestedActions.map((action) => (
            <ReviewActionRow
              action={action}
              isPromoted={Boolean(promotedActionIds[action.id])}
              key={action.id}
              onPromoteAction={onPromoteAction}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function ReviewActionRow({
  action,
  isPromoted,
  onPromoteAction,
}: {
  action: LearningReviewAction;
  isPromoted: boolean;
  onPromoteAction: (actionId: string) => void;
}) {
  return (
    <article className="review-action-row">
      <div>
        <div className="candidate-meta">
          <Badge tone="accent">{action.priority}</Badge>
          <Badge tone={action.riskLevel === 'L0' ? 'neutral' : 'warn'}>{action.riskLevel}</Badge>
        </div>
        <h3>{action.title}</h3>
        <p>{action.rationale}</p>
      </div>
      <button
        className="secondary-action"
        disabled={isPromoted}
        onClick={() => onPromoteAction(action.id)}
        type="button"
      >
        {isPromoted ? '已进入行动队列' : '推进行动队列'}
      </button>
    </article>
  );
}

function PackageView({
  approvalGrant,
  approvalGrantStatus,
  projectPackage,
  qualityGate,
  requiresApprovalGrant,
  onApprove,
  onMintApprovalToken,
  onSubmit,
}: {
  approvalGrant?: AdminApprovalToken;
  approvalGrantStatus?: string;
  projectPackage: ReturnType<typeof buildProjectInitiationPackage>;
  qualityGate: ProjectQualityGate;
  requiresApprovalGrant: boolean;
  onApprove: () => void;
  onMintApprovalToken: () => void;
  onSubmit: () => void;
}) {
  const canApprove =
    projectPackage.status === 'pending_approval' && (!requiresApprovalGrant || Boolean(approvalGrant));

  return (
    <section className="content-grid two-column">
      <div className="panel wide">
        <PanelHeader icon={PackageCheck} title="ProjectInitiationPackage" detail={projectPackage.status} />
        <div className="package-summary">
          <div>
            <span>项目标题</span>
            <strong>{projectPackage.summary.title}</strong>
          </div>
          <div>
            <span>项目类型</span>
            <strong>{projectPackage.projectType}</strong>
          </div>
          <div>
            <span>准备度</span>
            <strong>{projectPackage.summary.readinessScore}</strong>
          </div>
        </div>
        <p className="body-copy">{projectPackage.summary.oneLiner}</p>
        <div className="package-actions">
          <button
            className="secondary-action"
            disabled={!requiresApprovalGrant || projectPackage.status !== 'pending_approval' || Boolean(approvalGrant)}
            onClick={onMintApprovalToken}
            type="button"
          >
            {approvalGrant ? '已获得频道授权' : '获取频道管理员授权'}
          </button>
          <button
            className="primary-action"
            disabled={!qualityGate.canCreateDraft || projectPackage.status !== 'draft'}
            onClick={onSubmit}
            type="button"
          >
            {projectPackage.status === 'draft' ? '提交审批' : '已提交审批'}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button
            className="secondary-action"
            disabled={!canApprove}
            onClick={onApprove}
            type="button"
          >
            {projectPackage.status === 'approved' ? '已批准' : '审批通过'}
          </button>
        </div>
        <p className="notice-text">
          审批治理：{requiresApprovalGrant ? '后端模式需要频道管理员 scoped token' : '本地模拟审批'}
          {approvalGrantStatus ? ` · ${approvalGrantStatus}` : ''}
        </p>
      </div>

      <div className="panel wide">
        <PanelHeader
          icon={qualityGate.canCreateDraft ? CheckCircle2 : CircleAlert}
          title="立项质量门"
          detail={qualityGate.canCreateDraft ? '可生成项目草案' : '需要补齐材料'}
        />
        <div className="gate-list">
          {qualityGate.checks.map((check) => (
            <div className={check.passed ? 'gate-row passed' : 'gate-row blocked'} key={check.label}>
              {check.passed ? <CheckCircle2 size={16} aria-hidden="true" /> : <CircleAlert size={16} aria-hidden="true" />}
              <span>{check.label}</span>
            </div>
          ))}
        </div>
        {qualityGate.knowledgeConflictRefs.length > 0 && (
          <p className="notice-text">
            知识冲突引用：{qualityGate.knowledgeConflictRefs.join('、')}
          </p>
        )}
      </div>

      <div className="panel">
        <PanelHeader icon={CheckCircle2} title="假设与指标" detail={`${projectPackage.assumptions.length} 个假设`} />
        <StructuredList
          items={[
            ['假设', projectPackage.assumptions.map((item) => item.statement).join('；')],
            ['指标', projectPackage.successMetrics.join('、')],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader icon={CircleAlert} title="风险与知识引用" detail={`${projectPackage.risks.length} 个风险`} />
        <StructuredList
          items={[
            ['风险', projectPackage.risks.map((item) => item.description).join('；')],
            ['知识引用', projectPackage.knowledgeLinks.map((item) => item.id).join('、')],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader
          icon={GitBranch}
          title="来源链路"
          detail={projectPackage.traceability.opportunityId ?? '未绑定机会'}
        />
        <StructuredList
          items={[
            ['Signal', projectPackage.traceability.signalIds.join('、') || '待绑定'],
            ['Opportunity', projectPackage.traceability.opportunityId ?? '待绑定'],
            ['Idea', projectPackage.traceability.ideaId],
            ['Evidence', projectPackage.traceability.evidenceRefs.join('、') || '待补充'],
            ['Agent 调研产物', projectPackage.traceability.agentResearchArtifactIds?.join('、') || '无'],
            ['Hypotheses', projectPackage.traceability.hypothesisIds.join('、') || '待补充'],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader
          icon={BrainCircuit}
          title="假设台账"
          detail={`${projectPackage.hypothesisLedger.length} 条`}
        />
        <div className="gate-list">
          {projectPackage.hypothesisLedger.map((hypothesis) => (
            <div className="gate-row passed" key={hypothesis.id}>
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                {hypothesis.statement} · {hypothesis.status}
              </span>
            </div>
          ))}
        </div>
        <p className="notice-text">
          证据图 {projectPackage.evidenceGraph.nodeRefs.length} 节点 · {projectPackage.evidenceGraph.links.length} 关系 · 决策日志{' '}
          {projectPackage.decisionLog.length} 条
        </p>
      </div>
    </section>
  );
}

const handoffStepTone: Record<ProjectHandoffOperationStepStatus, 'neutral' | 'accent' | 'positive' | 'warn'> = {
  active: 'accent',
  blocked: 'warn',
  done: 'positive',
  pending: 'neutral',
};

function HandoffOperationTimeline({
  compact = false,
  timeline,
}: {
  compact?: boolean;
  timeline: ProjectHandoffOperationTimeline;
}) {
  return (
    <div className={compact ? 'handoff-operation compact' : 'handoff-operation'}>
      <div className="handoff-operation-summary">
        <div>
          <span>自动交接链路</span>
          <strong>{timeline.currentStepLabel}</strong>
        </div>
        <Badge tone={timeline.health === 'healthy' ? 'positive' : timeline.health === 'blocked' ? 'warn' : 'accent'}>
          {timeline.completedCount}/{timeline.totalCount}
        </Badge>
      </div>
      {timeline.blocker && <p className="notice-text">{timeline.blocker}</p>}
      <div className="handoff-operation-steps">
        {timeline.steps.map((step) => (
          <article className={`handoff-operation-step ${step.status}`} key={step.key}>
            <div className="handoff-operation-marker" aria-hidden="true" />
            <div>
              <strong>{step.label}</strong>
              <span>{step.detail}</span>
              {!compact && <small>{step.evidence}</small>}
            </div>
            <Badge tone={handoffStepTone[step.status]}>
              {formatProjectHandoffOperationStepStatus(step.status)}
            </Badge>
          </article>
        ))}
      </div>
    </div>
  );
}

function PipelineView({
  activationPlan,
  adapterPayload,
  connectorJob,
  connectorReceipt,
  connectorRequest,
  connectorReadiness,
  handoffOperationTimeline,
  handoffPayload,
  handoffTargetSystem,
  onFailConnectorJob,
  onQueueConnectorJob,
  onReceiveProjectStatusCallback,
  onRetryConnectorJob,
  onRunConnectorJob,
  onTargetSystemChange,
  pipeline,
  projectPackage,
}: {
  activationPlan: ProductionActivationPlan;
  adapterPayload: ProjectManagementAdapterPayload;
  connectorJob?: ProjectManagementConnectorJob;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  connectorRequest: ProjectManagementConnectorRequest;
  connectorReadiness: ProjectManagementConnectorReadiness;
  handoffOperationTimeline: ProjectHandoffOperationTimeline;
  handoffPayload: ProjectHandoffPayload;
  handoffTargetSystem: ProjectManagementTargetSystem;
  onFailConnectorJob: () => void;
  onQueueConnectorJob: () => void;
  onReceiveProjectStatusCallback: () => void;
  onRetryConnectorJob: () => void;
  onRunConnectorJob: () => void;
  onTargetSystemChange: (targetSystem: ProjectManagementTargetSystem) => void;
  pipeline: ProductionPipeline;
  projectPackage: ProjectInitiationPackage;
}) {
  const taskCount = pipeline.workstreams.reduce((count, workstream) => count + workstream.tasks.length, 0);
  const canQueueJob = handoffPayload.status === 'ready' && !connectorJob;
  const canRunJob = connectorJob?.status === 'queued' && (connectorReadiness.canRunLive || connectorReadiness.canRunMock);
  const canSimulateJob = connectorJob?.status === 'queued' && connectorReadiness.canRunMock;
  const canRetryJob = connectorJob?.status === 'failed' && connectorJob.retryable;
  const firstAdapterItem = adapterPayload.items[0];
  const handoffButtonLabel =
    connectorJob?.status === 'succeeded'
      ? '已完成'
      : connectorJob
        ? '已入队'
        : handoffPayload.status === 'blocked'
        ? '等待审批'
        : `加入 ${adapterPayload.displayName} 队列`;

  return (
    <section className="content-grid two-column">
      <div className="panel wide">
        <PanelHeader icon={GitBranch} title="项目交接" detail={pipeline.lifecycle} />
        <div className="pipeline-summary">
          <div>
            <span>立项包</span>
            <strong>{pipeline.projectPackageId}</strong>
          </div>
          <div>
            <span>项目状态</span>
            <strong>{projectPackage.status}</strong>
          </div>
          <div>
            <span>工作流</span>
            <strong>{pipeline.workstreams.length}</strong>
          </div>
          <div>
            <span>任务</span>
            <strong>{taskCount}</strong>
          </div>
        </div>
        <p className="body-copy">
          {pipeline.projectTitle} 将被拆成研究定义、方案生产、上线学习三段，并在审批后推送到项目管理系统。
        </p>
      </div>

      <div className="panel wide">
        <PanelHeader icon={BrainCircuit} title="生产启动计划" detail={activationPlan.status} />
        <div className="activation-summary">
          <div>
            <span>L1 辅助</span>
            <strong>{activationPlan.autonomySummary.l1Assist}</strong>
          </div>
          <div>
            <span>L2 评审执行</span>
            <strong>{activationPlan.autonomySummary.l2Review}</strong>
          </div>
          <div>
            <span>L3 自主运行</span>
            <strong>{activationPlan.autonomySummary.l3Autonomous}</strong>
          </div>
          <div>
            <span>人工批准</span>
            <strong>{activationPlan.autonomySummary.humanApprovalRequired}</strong>
          </div>
        </div>
        {activationPlan.readiness.blockers.length > 0 && (
          <p className="notice-text">{activationPlan.readiness.blockers.join('；')}</p>
        )}
        <div className="activation-grid">
          <section>
            <h3>能力与本体节点</h3>
            <div className="activation-node-list">
              {activationPlan.capabilityNodes.map((node) => (
                <article className="activation-node" key={node.id}>
                  <Badge tone={node.type === 'risk_control' ? 'warn' : 'accent'}>{node.type}</Badge>
                  <div>
                    <strong>{node.label}</strong>
                    <span>{node.downstreamWorkOrderIds.length} 个下游工单 · {node.sourceRefs.join('、') || '项目定义'}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section>
            <h3>启动顺序</h3>
            <div className="activation-node-list">
              {activationPlan.launchSequence.slice(0, 5).map((step) => (
                <article className="activation-node" key={step.id}>
                  <Badge tone={step.status === 'waiting_human' || step.status === 'blocked' ? 'warn' : 'positive'}>
                    {step.status}
                  </Badge>
                  <div>
                    <strong>{step.title}</strong>
                    <span>{step.autonomyLevel} · {step.ownerRole}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={FileText} title="项目系统交接包" detail={`${adapterPayload.displayName} · ${handoffPayload.status}`} />
        <HandoffOperationTimeline timeline={handoffOperationTimeline} />
        <div className="adapter-selector" role="group" aria-label="目标项目系统">
          {handoffTargetOptions.map((option) => (
            <button
              className={handoffTargetSystem === option.key ? 'adapter-option active' : 'adapter-option'}
              key={option.key}
              onClick={() => onTargetSystemChange(option.key)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="pipeline-summary">
          <div>
            <span>目标系统</span>
            <strong>{adapterPayload.displayName}</strong>
          </div>
          <div>
            <span>外部项目键</span>
            <strong>{adapterPayload.project.key}</strong>
          </div>
          <div>
            <span>外部任务</span>
            <strong>{adapterPayload.items.length}</strong>
          </div>
          <div>
            <span>阶段门</span>
            <strong>{adapterPayload.stageGates.length}</strong>
          </div>
        </div>
        {handoffPayload.blockedReason && <p className="notice-text">{handoffPayload.blockedReason}</p>}
        <div className="adapter-fields">
          <div>
            <span>项目字段</span>
            <strong>{Object.keys(adapterPayload.project.fields).join(' / ')}</strong>
          </div>
          <div>
            <span>任务字段</span>
            <strong>{firstAdapterItem ? Object.keys(firstAdapterItem.fields).join(' / ') : '暂无'}</strong>
          </div>
          <div>
            <span>追溯链路</span>
            <strong>假设 / 风险 / 知识 / 指标</strong>
          </div>
        </div>
        <div className="connector-grid">
          <div>
            <span>连接器请求</span>
            <strong>{connectorRequest.method} {connectorRequest.endpoint}</strong>
          </div>
          <div>
            <span>幂等键</span>
            <strong>{connectorRequest.idempotencyKey}</strong>
          </div>
          <div>
            <span>作业状态</span>
            <strong>{connectorJob?.status ?? '未入队'}</strong>
          </div>
          <div>
            <span>连接器状态</span>
            <strong>{connectorReadiness.status}</strong>
          </div>
          <div>
            <span>缺失凭证</span>
            <strong>{connectorReadiness.missingSecrets.join(' / ') || '无'}</strong>
          </div>
          <div>
            <span>尝试次数</span>
            <strong>{connectorJob ? `${connectorJob.attempt}/${connectorJob.maxAttempts}` : '0/3'}</strong>
          </div>
          <div>
            <span>下次运行</span>
            <strong>{connectorJob?.nextRunAt ?? '无'}</strong>
          </div>
          <div>
            <span>回执状态</span>
            <strong>{connectorReceipt?.status ?? '等待发送'}</strong>
          </div>
          <div>
            <span>外部项目 ID</span>
            <strong>{connectorReceipt?.externalProjectId ?? '待生成'}</strong>
          </div>
        </div>
        {connectorReceipt?.errorMessage && <p className="notice-text">{connectorReceipt.errorMessage}</p>}
        <div className="handoff-preview">
          {adapterPayload.items.slice(0, 3).map((item) => (
            <article className="handoff-row" key={item.externalKey}>
              <div>
                <strong>{item.title}</strong>
                <span>{item.fields.workstream} · {item.fields.ownerRole}</span>
              </div>
              <Badge>{item.status}</Badge>
            </article>
          ))}
        </div>
        <div className="package-actions">
          <button className="primary-action" disabled={!canQueueJob} onClick={onQueueConnectorJob} type="button">
            {handoffButtonLabel}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <button className="secondary-action" disabled={!canRunJob} onClick={onRunConnectorJob} type="button">
            {connectorReadiness.canRunLive ? '运行作业' : connectorReadiness.canRunMock ? '模拟运行' : '配置后运行'}
          </button>
          <button className="ghost-action" disabled={!canSimulateJob} onClick={onFailConnectorJob} type="button">
            模拟失败
          </button>
          <button className="secondary-action" disabled={!canRetryJob} onClick={onRetryConnectorJob} type="button">
            重新排队
          </button>
          <button
            className="secondary-action"
            disabled={connectorJob?.status !== 'succeeded'}
            onClick={onReceiveProjectStatusCallback}
            type="button"
          >
            接收上线回写
          </button>
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ListChecks} title="工作流拆解" detail={`${taskCount} 个可追溯任务`} />
        <div className="pipeline-layout">
          {pipeline.workstreams.map((workstream) => (
            <article className="pipeline-workstream" key={workstream.id}>
              <div className="workstream-heading">
                <div>
                  <h3>{workstream.name}</h3>
                  <p>{workstream.objective}</p>
                </div>
                <Badge tone="accent">{workstream.tasks.length} tasks</Badge>
              </div>
              <div className="task-list">
                {workstream.tasks.map((task) => (
                  <article className="task-card" key={task.id}>
                    <div className="task-card-header">
                      <div>
                        <h4>{task.title}</h4>
                        <span>{task.ownerRole}</span>
                      </div>
                      {task.successMetric && <Badge tone="positive">{task.successMetric}</Badge>}
                    </div>
                    <p>{task.objective}</p>
                    <ul className="criteria-list">
                      {task.acceptanceCriteria.map((criterion) => (
                        <li key={criterion}>{criterion}</li>
                      ))}
                    </ul>
                    <div className="task-meta">
                      <span>假设 {task.linkedAssumptionIds.length}</span>
                      <span>风险 {task.linkedRiskIds.length}</span>
                      <span>知识 {task.linkedKnowledgeIds.length}</span>
                    </div>
                  </article>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ShieldCheck} title="阶段门" detail={`${pipeline.stageGates.length} 个控制点`} />
        <div className="stage-gate-list">
          {pipeline.stageGates.map((gate) => (
            <article className={`stage-gate-row ${gate.status}`} key={gate.id}>
              <div>
                <h3>{gate.name}</h3>
                <span>{gate.status}</span>
              </div>
              <ul>
                {gate.criteria.map((criterion) => (
                  <li key={criterion}>{criterion}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProductionWorkOrdersView({
  pipeline,
  statusFilter,
  summary,
  workOrders,
  onStatusFilterChange,
  onTransition,
}: {
  pipeline: ProductionPipeline;
  statusFilter: ProductionWorkOrderStatus | 'all';
  summary: ProductionWorkOrderSummary;
  workOrders: ProductionWorkOrder[];
  onStatusFilterChange: (status: ProductionWorkOrderStatus | 'all') => void;
  onTransition: (workOrderId: string, transition: 'approve' | 'start' | 'complete', actor: string) => void;
}) {
  return (
    <section className="content-grid two-column">
      <div className="panel wide">
        <PanelHeader icon={CheckCircle2} title="AI 执行工单" detail={pipeline.lifecycle} />
        <div className="work-order-summary">
          <div>
            <span>总数</span>
            <strong>{summary.total}</strong>
          </div>
          <div>
            <span>待批准</span>
            <strong>{summary.awaitingHuman}</strong>
          </div>
          <div>
            <span>就绪</span>
            <strong>{summary.ready}</strong>
          </div>
          <div>
            <span>运行中</span>
            <strong>{summary.running}</strong>
          </div>
          <div>
            <span>完成</span>
            <strong>{summary.completed}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>{summary.blocked}</strong>
          </div>
        </div>
        <p className="body-copy">每个工单都绑定原始任务、验收产物、知识/风险/指标追溯，便于 AI 进入执行而不是只停留在计划。</p>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ListChecks} title="工单队列" detail={statusFilter === 'all' ? '全部状态' : statusFilter} />
        <div className="segmented" role="group" aria-label="生产工单状态筛选">
          {productionWorkOrderStatusOptions.map((option) => (
            <button
              className={statusFilter === option.key ? 'segment active' : 'segment'}
              key={option.key}
              onClick={() => onStatusFilterChange(option.key)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>

        {workOrders.length === 0 && <p className="notice-text">当前筛选下没有工单。</p>}

        <div className="work-order-list">
          {workOrders.map((workOrder) => {
            const canApprove = workOrder.status === 'awaiting_human';
            const canStart = workOrder.status === 'ready';
            const canComplete = workOrder.status === 'running';

            return (
              <article className="work-order-row" key={workOrder.id}>
                <div className="work-order-heading">
                  <div>
                    <h3>{workOrder.title}</h3>
                    <p>{workOrder.workstreamName} · {workOrder.agentRole} · {workOrder.autonomyLevel}</p>
                  </div>
                  <Badge tone={workOrderTone[workOrder.status]}>{workOrder.status}</Badge>
                </div>
                {workOrder.blockedReason && <p className="notice-text">{workOrder.blockedReason}</p>}
                <p className="body-copy">{workOrder.objective}</p>
                <div className="work-order-meta">
                  <span>假设 {workOrder.linkedAssumptionIds.length}</span>
                  <span>风险 {workOrder.linkedRiskIds.length}</span>
                  <span>知识 {workOrder.linkedKnowledgeIds.length}</span>
                  <span>指标 {workOrder.successMetric ?? '无'}</span>
                  <span>人工批准 {workOrder.requiresHumanApproval ? '需要' : '不需要'}</span>
                </div>
                <div className="artifact-list">
                  {workOrder.expectedArtifacts.map((artifact) => (
                    <div className="artifact-row" key={artifact.id}>
                      <span>{artifact.title}</span>
                      <Badge tone={artifact.status === 'accepted' ? 'positive' : 'neutral'}>{artifact.status}</Badge>
                    </div>
                  ))}
                </div>
                <div className="workflow-actions work-order-actions">
                  <button
                    className="secondary-action"
                    disabled={!canApprove}
                    onClick={() => onTransition(workOrder.id, 'approve', 'project-admin')}
                    type="button"
                  >
                    批准执行
                  </button>
                  <button
                    className="secondary-action"
                    disabled={!canStart}
                    onClick={() => onTransition(workOrder.id, 'start', 'ai-worker')}
                    type="button"
                  >
                    启动
                  </button>
                  <button
                    className="primary-action"
                    disabled={!canComplete}
                    onClick={() => onTransition(workOrder.id, 'complete', 'ai-worker')}
                    type="button"
                  >
                    完成
                    <CheckCircle2 size={16} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const backendReadinessCheckLabels: Record<string, string> = {
  enterprise_rbac: '企业 RBAC',
  generic_project_management_connector: 'Generic 项目管理',
  jira_project_management_connector: 'Jira 项目管理',
  plane_project_management_connector: 'Plane 项目管理',
  resource_repository: '资源仓库',
  workspace_store: 'Workspace Store',
};

const enterpriseRoleDisplayNames: Record<EnterpriseRole, string> = {
  ai_operator: 'AI 操作员',
  auditor: '审计员',
  channel_admin: '频道管理员',
  channel_member: '频道成员',
  compliance_admin: '合规管理员',
  external_service: '外部服务账号',
  idea_owner: 'Idea Owner',
  integration_admin: '集成管理员',
  project_owner: '项目 Owner',
  tenant_owner: '租户 Owner',
  workspace_admin: '工作区管理员',
};

function SettingsView({
  apiMode,
  auditEvents,
  auditExportStatus,
  backendApiContract,
  backendHealth,
  backendReadiness,
  agentModelDryRunResults,
  agentModelProviders,
  agentModelRoutes,
  channelCanvases,
  channelLists,
  channels,
  connectorConfigs,
  connectorDefinitions,
  jiraValidationResult,
  planeValidationResult,
  roleBindings,
  serviceCredentials,
  userChannelPreferences,
  onAddExternalScannerRoleBinding,
  onAgentModelRouteChange,
  onAgentModelRouteDryRun,
  onAuditExport,
  onCreateRoleBinding,
  onDeleteRoleBinding,
  onOpenOperations,
  onToggleRoleBindingStatus,
  onUpdateJiraConnectorSettings,
  onValidateJiraConnector,
  onValidatePlaneConnector,
}: {
  apiMode: CognitiveOsApiMode;
  auditEvents: AuditEvent[];
  auditExportStatus?: string;
  backendApiContract?: CognitiveOsApiContract;
  backendHealth?: CognitiveOsBackendHealth;
  backendReadiness?: CognitiveOsBackendReadiness;
  agentModelDryRunResults: Record<string, AgentModelDryRunResult>;
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  channelCanvases: ChannelCanvas[];
  channelLists: ChannelList[];
  channels: Channel[];
  connectorConfigs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorDefinitions: ProjectManagementConnectorDefinition[];
  jiraValidationResult?: JiraConnectorValidationResult;
  planeValidationResult?: PlaneConnectorValidationResult;
  roleBindings: EnterpriseRoleBinding[];
  serviceCredentials: AgentModelServiceCredential[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  onAddExternalScannerRoleBinding: () => void;
  onAgentModelRouteChange: (route: AgentModelRoute) => void;
  onAgentModelRouteDryRun: (routeId: string) => void;
  onAuditExport: (filters?: AuditExportFilters) => void;
  onCreateRoleBinding: (binding: EnterpriseRoleBinding) => void;
  onDeleteRoleBinding: (bindingId: string) => void;
  onOpenOperations: () => void;
  onToggleRoleBindingStatus: (bindingId: string, status: RoleBindingStatus) => void;
  onUpdateJiraConnectorSettings: (settings: JiraConnectorSettings) => void;
  onValidateJiraConnector: () => void;
  onValidatePlaneConnector: () => void;
}) {
  const enabledConnectors = connectorDefinitions.filter(
    (definition) => connectorConfigs[definition.targetSystem]?.enabled,
  );
  const externalCollaborationChannels = channels.filter((channel) => channel.visibility === 'external');
  const documentChannelScopeCount = new Set(channelCanvases.map((canvas) => canvas.channelId)).size;
  const listChannelScopeCount = new Set(channelLists.map((list) => list.channelId)).size;
  const joinedChannels = channels.filter((channel) => userChannelPreferences[channel.id]?.isJoined);
  const followedChannels = channels.filter((channel) => userChannelPreferences[channel.id]?.isFollowed);
  const agentModelProviderSummary = useMemo(
    () => summarizeAgentModelProviderCatalog(agentModelProviders),
    [agentModelProviders],
  );
  const enterprisePermissionMatrix = useMemo(() => buildEnterpriseRolePermissionMatrix(), []);
  const [auditActorFilter, setAuditActorFilter] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState<AuditEvent['action'] | 'all'>('all');
  const [auditTargetTypeFilter, setAuditTargetTypeFilter] = useState<AuditEvent['targetType'] | 'all'>('all');
  const [auditFromFilter, setAuditFromFilter] = useState('');
  const [auditToFilter, setAuditToFilter] = useState('');
  const [rolePrincipalId, setRolePrincipalId] = useState('');
  const [rolePrincipalType, setRolePrincipalType] = useState<EnterprisePrincipalType>('service_account');
  const [roleValue, setRoleValue] = useState<EnterpriseRole>('integration_admin');
  const [roleScopeType, setRoleScopeType] = useState<EnterpriseScope['type']>('workspace');
  const [roleScopeId, setRoleScopeId] = useState(apiMode.workspaceId);
  const initialJiraSettings = buildJiraConnectorSettings(connectorConfigs.jira);
  const [jiraDeploymentKind, setJiraDeploymentKind] =
    useState<JiraConnectorSettings['deploymentKind']>(initialJiraSettings.deploymentKind);
  const [jiraAuthMode, setJiraAuthMode] = useState<JiraConnectorSettings['authMode']>(initialJiraSettings.authMode);
  const [jiraBaseUrlSecretRef, setJiraBaseUrlSecretRef] = useState(initialJiraSettings.secretRefs.baseUrl ?? '');
  const [jiraProjectKeySecretRef, setJiraProjectKeySecretRef] =
    useState(initialJiraSettings.secretRefs.projectKey ?? '');
  const [jiraEmailSecretRef, setJiraEmailSecretRef] = useState(initialJiraSettings.secretRefs.email ?? '');
  const [jiraApiTokenSecretRef, setJiraApiTokenSecretRef] =
    useState(initialJiraSettings.secretRefs.apiToken ?? '');
  const [jiraPatSecretRef, setJiraPatSecretRef] =
    useState(initialJiraSettings.secretRefs.personalAccessToken ?? '');
  const [jiraBearerTokenSecretRef, setJiraBearerTokenSecretRef] =
    useState(initialJiraSettings.secretRefs.bearerToken ?? '');
  const [jiraCloudIdSecretRef, setJiraCloudIdSecretRef] = useState(initialJiraSettings.secretRefs.cloudId ?? '');
  const [jiraWebhookSecretRef, setJiraWebhookSecretRef] =
    useState(initialJiraSettings.secretRefs.webhookSecret ?? '');
  const [jiraEpicIssueType, setJiraEpicIssueType] = useState(initialJiraSettings.issueTypeMap.epic);
  const [jiraWorkItemIssueType, setJiraWorkItemIssueType] = useState(initialJiraSettings.issueTypeMap.workItem);
  const [jiraSubtaskIssueType, setJiraSubtaskIssueType] = useState(initialJiraSettings.issueTypeMap.subtask);
  const [jiraEpicNameField, setJiraEpicNameField] = useState(initialJiraSettings.fieldMap.epicName ?? '');
  const [jiraEpicLinkField, setJiraEpicLinkField] = useState(initialJiraSettings.fieldMap.epicLink ?? '');
  const [jiraSourceIdField, setJiraSourceIdField] = useState(initialJiraSettings.fieldMap.sourceId ?? '');
  const [jiraTraceabilityField, setJiraTraceabilityField] = useState(initialJiraSettings.fieldMap.traceability ?? '');
  const agentModelProviderById = new Map(agentModelProviders.map((provider) => [provider.id, provider]));
  const agentModelCredentialByProviderId = new Map(serviceCredentials.map((credential) => [credential.providerId, credential]));
  const auditActionOptions = Array.from(new Set(auditEvents.map((event) => event.action))).sort();
  const auditTargetTypeOptions = Array.from(new Set(auditEvents.map((event) => event.targetType))).sort();
  const filteredAuditEvents = filterAuditEventsForExport(auditEvents, {
    action: auditActionFilter,
    actor: auditActorFilter,
    from: auditFromFilter,
    targetType: auditTargetTypeFilter,
    to: auditToFilter,
  });
  const roleOptions = enterprisePermissionMatrix.map((entry) => entry.role);
  const principalTypeOptions: EnterprisePrincipalType[] = ['user', 'group', 'service_account', 'ai_principal'];
  const scopeTypeOptions: EnterpriseScope['type'][] = ['tenant', 'workspace', 'channel', 'idea', 'project_package', 'connector'];
  const backendReadyCheckCount =
    backendReadiness?.checks.filter((check) => check.status === 'ready' || check.status === 'configured').length ?? 0;
  const updateAgentModelRoute = (route: AgentModelRoute, providerId: string) => {
    const provider = agentModelProviderById.get(providerId);
    const credential = agentModelCredentialByProviderId.get(providerId);

    onAgentModelRouteChange({
      ...route,
      credentialRef: credential?.secretRef ?? provider?.credentialHint ?? route.credentialRef,
      model: provider?.defaultModels[0] ?? route.model,
      providerId,
    });
  };
  const updateAgentModelRouteModel = (route: AgentModelRoute, model: string) => {
    onAgentModelRouteChange({
      ...route,
      model,
    });
  };
  const submitRoleBinding = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const principalId = rolePrincipalId.trim();
    const scopeId = roleScopeId.trim();
    if (!principalId || !scopeId) {
      return;
    }

    const id = `rb-${principalId}-${roleValue}-${roleScopeType}-${scopeId}`.replace(/[^a-zA-Z0-9_-]/g, '-');
    onCreateRoleBinding({
      id,
      principalId,
      principalType: rolePrincipalType,
      role: roleValue,
      scope: {
        id: scopeId,
        type: roleScopeType,
      },
      status: 'active',
      tenantId: 'tenant-acme',
      workspaceId: apiMode.workspaceId,
    });
    setRolePrincipalId('');
    setRoleScopeId(apiMode.workspaceId);
    setRoleScopeType('workspace');
  };
  const submitJiraConnection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const currentSettings = buildJiraConnectorSettings(connectorConfigs.jira);

    onUpdateJiraConnectorSettings({
      ...currentSettings,
      authMode: jiraAuthMode,
      deploymentKind: jiraDeploymentKind,
      secretRefs: {
        ...currentSettings.secretRefs,
        apiToken: jiraApiTokenSecretRef.trim(),
        baseUrl: jiraBaseUrlSecretRef.trim(),
        bearerToken: jiraBearerTokenSecretRef.trim(),
        cloudId: jiraCloudIdSecretRef.trim(),
        email: jiraEmailSecretRef.trim(),
        personalAccessToken: jiraPatSecretRef.trim(),
        projectKey: jiraProjectKeySecretRef.trim(),
        webhookSecret: jiraWebhookSecretRef.trim(),
      },
    });
  };
  const submitJiraMapping = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const currentSettings = buildJiraConnectorSettings(connectorConfigs.jira);

    onUpdateJiraConnectorSettings({
      ...currentSettings,
      fieldMap: {
        ...currentSettings.fieldMap,
        epicLink: jiraEpicLinkField.trim(),
        epicName: jiraEpicNameField.trim(),
        sourceId: jiraSourceIdField.trim(),
        traceability: jiraTraceabilityField.trim(),
      },
      issueTypeMap: {
        epic: jiraEpicIssueType.trim() || currentSettings.issueTypeMap.epic,
        subtask: jiraSubtaskIssueType.trim() || currentSettings.issueTypeMap.subtask,
        workItem: jiraWorkItemIssueType.trim() || currentSettings.issueTypeMap.workItem,
      },
    });
  };

  return (
    <section className="content-grid two-column">
      <div className="panel">
        <PanelHeader icon={Cog} title="系统设置" detail="全局配置，不继承频道对象选择" />
        <StructuredList
          items={[
            ['API 模式', apiMode.mode],
            ['Workspace', apiMode.workspaceId],
            ['后端地址', apiMode.mode === 'backend' ? apiMode.backendBaseUrl : 'localStorage mock'],
            ['频道数', `${channels.length} 个`],
            ['我的频道', `${joinedChannels.length} 个`],
            ['已关注', `${followedChannels.length} 个`],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader icon={Gauge} title="后台运营" detail="管理员运行与观测入口" />
        <StructuredList
          items={[
            ['Worker', 'backend cycle'],
            ['Connector', 'job / retry / dead-letter'],
            ['Outbox', '批次执行与审计'],
          ]}
        />
        <div className="package-actions">
          <button className="secondary-action" onClick={onOpenOperations} type="button">
            打开后台运营
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <section className="panel" aria-label="共享权限摘要">
        <PanelHeader icon={ShieldCheck} title="共享权限摘要" detail="文档、Lists 与跨频道证据边界" />
        <div className="connector-config-meta">
          <span>{`外部协作频道 ${externalCollaborationChannels.length} 个`}</span>
          <span>{`文档共享 ${documentChannelScopeCount} 个频道内可见`}</span>
          <span>{`Lists 共享 ${listChannelScopeCount} 个频道内可见`}</span>
          <span>跨频道证据审批 需要来源频道和目标频道管理员确认</span>
        </div>
        <StructuredList
          items={[
            ['外部频道默认', 'external visibility / metadata-only AI memory'],
            ['文档权限', '继承频道成员可见范围'],
            ['Lists 权限', '继承频道成员可见范围'],
            ['跨频道证据', 'AI 可发现，推荐前双管理员确认'],
          ]}
        />
      </section>

      <div className="panel">
        <PanelHeader icon={GitBranch} title="连接器配置" detail={`${enabledConnectors.length}/${connectorDefinitions.length} 已启用`} />
        <div className="connector-config-meta">
          {connectorDefinitions.map((definition) => {
            const config = connectorConfigs[definition.targetSystem];
            const jiraSettings = definition.targetSystem === 'jira' ? buildJiraConnectorSettings(config) : undefined;

            return (
              <article className="connector-config-card" key={definition.targetSystem}>
                <div>
                  <strong>{definition.displayName}</strong>
                  <span>{config?.mode ?? 'mock'} · {config?.ownerRole ?? 'platform-admin'}</span>
                  {definition.targetSystem === 'plane' && planeValidationResult && (
                    <small>
                      {planeValidationResult.status} · {planeValidationResult.errorMessage ?? planeValidationResult.validationUrl ?? planeValidationResult.checkedAt}
                    </small>
                  )}
                  {definition.targetSystem === 'jira' && (
                    <small>
                      secret://jira/base-url · secret://jira/project-key · secret://jira/api-token
                    </small>
                  )}
                  {definition.targetSystem === 'jira' && jiraValidationResult && (
                    <small>
                      · 校验 {jiraValidationResult.status} · {jiraValidationResult.errorMessage ?? jiraValidationResult.validationUrl ?? jiraValidationResult.checkedAt}
                    </small>
                  )}
                  {definition.targetSystem === 'jira' &&
                    jiraValidationResult &&
                    (jiraValidationResult.repairActions ?? []).length > 0 && (
                      <div className="connector-config-meta">
                        {(jiraValidationResult.repairActions ?? []).map((action) => (
                          <span key={action}>{action}</span>
                        ))}
                      </div>
                    )}
                  {definition.targetSystem === 'jira' && jiraSettings && (
                    <>
                      <div className="connector-config-meta">
                        <span>{jiraSettings.deploymentKind} · {jiraSettings.authMode}</span>
                        <span>Base URL {jiraSettings.secretRefs.baseUrl || '未配置'}</span>
                        <span>Project Key {jiraSettings.secretRefs.projectKey || '未配置'}</span>
                        <span>PAT {jiraSettings.secretRefs.personalAccessToken || '未配置'}</span>
                        <span>
                          Issue Types {jiraSettings.issueTypeMap.epic} / {jiraSettings.issueTypeMap.workItem} /{' '}
                          {jiraSettings.issueTypeMap.subtask}
                        </span>
                        <span>Epic Name {jiraSettings.fieldMap.epicName || '未配置'}</span>
                        <span>Epic Link {jiraSettings.fieldMap.epicLink || '未配置'}</span>
                        <span>Source {jiraSettings.fieldMap.sourceId || '未配置'}</span>
                        <span>Trace {jiraSettings.fieldMap.traceability || '未配置'}</span>
                      </div>
                      <form className="connector-config-meta" onSubmit={submitJiraConnection}>
                        <label>
                          Jira 部署类型
                          <select
                            aria-label="Jira 部署类型"
                            onChange={(event) =>
                              setJiraDeploymentKind(event.target.value as JiraConnectorSettings['deploymentKind'])
                            }
                            value={jiraDeploymentKind}
                          >
                            <option value="cloud">cloud</option>
                            <option value="data_center">data_center</option>
                          </select>
                        </label>
                        <label>
                          Jira 认证方式
                          <select
                            aria-label="Jira 认证方式"
                            onChange={(event) => setJiraAuthMode(event.target.value as JiraConnectorSettings['authMode'])}
                            value={jiraAuthMode}
                          >
                            <option value="api_token">api_token</option>
                            <option value="oauth_app">oauth_app</option>
                            <option value="pat">pat</option>
                          </select>
                        </label>
                        <label>
                          Jira Base URL Secret
                          <input
                            aria-label="Jira Base URL Secret"
                            onChange={(event) => setJiraBaseUrlSecretRef(event.target.value)}
                            type="text"
                            value={jiraBaseUrlSecretRef}
                          />
                        </label>
                        <label>
                          Jira Project Key Secret
                          <input
                            aria-label="Jira Project Key Secret"
                            onChange={(event) => setJiraProjectKeySecretRef(event.target.value)}
                            type="text"
                            value={jiraProjectKeySecretRef}
                          />
                        </label>
                        <label>
                          Jira Email Secret
                          <input
                            aria-label="Jira Email Secret"
                            onChange={(event) => setJiraEmailSecretRef(event.target.value)}
                            type="text"
                            value={jiraEmailSecretRef}
                          />
                        </label>
                        <label>
                          Jira API Token Secret
                          <input
                            aria-label="Jira API Token Secret"
                            onChange={(event) => setJiraApiTokenSecretRef(event.target.value)}
                            type="text"
                            value={jiraApiTokenSecretRef}
                          />
                        </label>
                        <label>
                          Jira PAT Secret
                          <input
                            aria-label="Jira PAT Secret"
                            onChange={(event) => setJiraPatSecretRef(event.target.value)}
                            type="text"
                            value={jiraPatSecretRef}
                          />
                        </label>
                        <label>
                          Jira OAuth Token Secret
                          <input
                            aria-label="Jira OAuth Token Secret"
                            onChange={(event) => setJiraBearerTokenSecretRef(event.target.value)}
                            type="text"
                            value={jiraBearerTokenSecretRef}
                          />
                        </label>
                        <label>
                          Jira Cloud ID Secret
                          <input
                            aria-label="Jira Cloud ID Secret"
                            onChange={(event) => setJiraCloudIdSecretRef(event.target.value)}
                            type="text"
                            value={jiraCloudIdSecretRef}
                          />
                        </label>
                        <label>
                          Jira Webhook Secret
                          <input
                            aria-label="Jira Webhook Secret"
                            onChange={(event) => setJiraWebhookSecretRef(event.target.value)}
                            type="text"
                            value={jiraWebhookSecretRef}
                          />
                        </label>
                        <button className="secondary-action" type="submit">
                          保存 Jira 连接
                        </button>
                      </form>
                      <form className="connector-config-meta" onSubmit={submitJiraMapping}>
                        <label>
                          Jira Epic 类型
                          <input
                            aria-label="Jira Epic 类型"
                            onChange={(event) => setJiraEpicIssueType(event.target.value)}
                            type="text"
                            value={jiraEpicIssueType}
                          />
                        </label>
                        <label>
                          Jira Work Item 类型
                          <input
                            aria-label="Jira Work Item 类型"
                            onChange={(event) => setJiraWorkItemIssueType(event.target.value)}
                            type="text"
                            value={jiraWorkItemIssueType}
                          />
                        </label>
                        <label>
                          Jira Sub-task 类型
                          <input
                            aria-label="Jira Sub-task 类型"
                            onChange={(event) => setJiraSubtaskIssueType(event.target.value)}
                            type="text"
                            value={jiraSubtaskIssueType}
                          />
                        </label>
                        <label>
                          Jira Epic Name 字段
                          <input
                            aria-label="Jira Epic Name 字段"
                            onChange={(event) => setJiraEpicNameField(event.target.value)}
                            type="text"
                            value={jiraEpicNameField}
                          />
                        </label>
                        <label>
                          Jira Epic Link 字段
                          <input
                            aria-label="Jira Epic Link 字段"
                            onChange={(event) => setJiraEpicLinkField(event.target.value)}
                            type="text"
                            value={jiraEpicLinkField}
                          />
                        </label>
                        <label>
                          Jira Source 字段
                          <input
                            aria-label="Jira Source 字段"
                            onChange={(event) => setJiraSourceIdField(event.target.value)}
                            type="text"
                            value={jiraSourceIdField}
                          />
                        </label>
                        <label>
                          Jira Trace 字段
                          <input
                            aria-label="Jira Trace 字段"
                            onChange={(event) => setJiraTraceabilityField(event.target.value)}
                            type="text"
                            value={jiraTraceabilityField}
                          />
                        </label>
                        <button className="secondary-action" type="submit">
                          保存 Jira 映射
                        </button>
                      </form>
                    </>
                  )}
                </div>
                <Badge tone={config?.enabled ? 'positive' : 'neutral'}>{config?.enabled ? 'enabled' : 'disabled'}</Badge>
                {definition.targetSystem === 'plane' && (
                  <button className="secondary-action" onClick={onValidatePlaneConnector} type="button">
                    测试连接
                  </button>
                )}
                {definition.targetSystem === 'jira' && (
                  <button className="secondary-action" onClick={onValidateJiraConnector} type="button">
                    测试连接
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={Activity} title="后端运行边界" detail={apiMode.mode === 'backend' ? 'Backend connected' : 'Local prototype'} />
        <StructuredList
          items={[
            ['健康状态', apiMode.mode === 'backend' ? (backendHealth?.ok ? 'healthy' : '未确认') : 'localStorage mock'],
            ['服务', backendHealth?.service ?? (apiMode.mode === 'backend' ? '等待 /api/health' : '未启用后端')],
            ['就绪状态', apiMode.mode === 'backend' ? (backendReadiness?.ok ? 'ready' : '等待 /api/readiness') : 'localStorage mock'],
            [
              '就绪检查',
              backendReadiness ? `${backendReadyCheckCount}/${backendReadiness.checks.length} ready` : '0/0 ready',
            ],
            ['API Contract', backendApiContract?.schemaVersion ?? '未加载'],
            ['Endpoint Groups', backendApiContract ? `${backendApiContract.endpointGroups.length} 组` : '0 组'],
          ]}
        />
        {backendReadiness && (
          <div className="connector-config-meta">
            {backendReadiness.checks.map((check) => (
              <span key={check.name}>
                {backendReadinessCheckLabels[check.name] ?? check.name} · {check.status}
              </span>
            ))}
          </div>
        )}
        <div className="connector-config-meta">
          {(backendApiContract?.endpointGroups ?? []).map((group) => (
            <span key={group.group}>
              {group.group} · {group.endpoints.length}
            </span>
          ))}
        </div>
      </div>

      <div className="panel">
        <PanelHeader
          icon={FileText}
          title="审计导出"
          detail={apiMode.mode === 'backend' ? 'backend audit/export' : 'localStorage mock'}
        />
        <StructuredList
          items={[
            ['当前来源', apiMode.mode === 'backend' ? '后端审计表' : '本地快照'],
            ['事件数量', `${auditEvents.length} 条`],
            ['匹配事件', `${filteredAuditEvents.length} 条`],
            ['导出格式', 'cognitive-os.audit-export.v1 / JSON'],
          ]}
        />
        <div className="settings-control-grid">
          <label className="channel-create-field">
            <span>Actor</span>
            <input
              aria-label="审计 actor 筛选"
              onChange={(event) => setAuditActorFilter(event.target.value)}
              placeholder="例如：Jira / 合规管理员"
              value={auditActorFilter}
            />
          </label>
          <label className="channel-create-field">
            <span>Action</span>
            <select
              aria-label="审计 action 筛选"
              onChange={(event) => setAuditActionFilter(event.target.value as AuditEvent['action'] | 'all')}
              value={auditActionFilter}
            >
              <option value="all">全部 action</option>
              {auditActionOptions.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>Target Type</span>
            <select
              aria-label="审计 targetType 筛选"
              onChange={(event) => setAuditTargetTypeFilter(event.target.value as AuditEvent['targetType'] | 'all')}
              value={auditTargetTypeFilter}
            >
              <option value="all">全部 targetType</option>
              {auditTargetTypeOptions.map((targetType) => (
                <option key={targetType} value={targetType}>
                  {targetType}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>From</span>
            <input
              aria-label="审计开始时间筛选"
              onChange={(event) => setAuditFromFilter(event.target.value)}
              placeholder="2026-05-25T00:00:00.000Z"
              value={auditFromFilter}
            />
          </label>
          <label className="channel-create-field">
            <span>To</span>
            <input
              aria-label="审计结束时间筛选"
              onChange={(event) => setAuditToFilter(event.target.value)}
              placeholder="2026-05-26T00:00:00.000Z"
              value={auditToFilter}
            />
          </label>
        </div>
        <div className="package-actions">
          <button
            className="secondary-action"
            onClick={() =>
              onAuditExport({
                action: auditActionFilter,
                actor: auditActorFilter,
                from: auditFromFilter,
                targetType: auditTargetTypeFilter,
                to: auditToFilter,
              })
            }
            type="button"
          >
            导出审计 JSON
          </button>
          {auditExportStatus && <Badge tone="positive">{auditExportStatus}</Badge>}
        </div>
      </div>

      <div className="panel">
        <PanelHeader icon={ShieldCheck} title="RBAC 角色绑定" detail={`${roleBindings.length} 条绑定`} />
        <form className="rbac-binding-form" onSubmit={submitRoleBinding}>
          <label className="channel-create-field">
            <span>主体 ID</span>
            <input
              aria-label="主体 ID"
              onChange={(event) => setRolePrincipalId(event.target.value)}
              placeholder="例如：svc-jira-sync"
              value={rolePrincipalId}
            />
          </label>
          <label className="channel-create-field">
            <span>主体类型</span>
            <select
              aria-label="主体类型"
              onChange={(event) => setRolePrincipalType(event.target.value as EnterprisePrincipalType)}
              value={rolePrincipalType}
            >
              {principalTypeOptions.map((principalType) => (
                <option key={principalType} value={principalType}>
                  {principalType}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>角色</span>
            <select
              aria-label="角色"
              onChange={(event) => setRoleValue(event.target.value as EnterpriseRole)}
              value={roleValue}
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {enterpriseRoleDisplayNames[role]}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>Scope 类型</span>
            <select
              aria-label="Scope 类型"
              onChange={(event) => setRoleScopeType(event.target.value as EnterpriseScope['type'])}
              value={roleScopeType}
            >
              {scopeTypeOptions.map((scopeType) => (
                <option key={scopeType} value={scopeType}>
                  {scopeType}
                </option>
              ))}
            </select>
          </label>
          <label className="channel-create-field">
            <span>Scope ID</span>
            <input
              aria-label="Scope ID"
              onChange={(event) => setRoleScopeId(event.target.value)}
              placeholder={apiMode.workspaceId}
              value={roleScopeId}
            />
          </label>
          <button className="primary-action" disabled={!rolePrincipalId.trim() || !roleScopeId.trim()} type="submit">
            创建角色绑定
          </button>
        </form>
        <div className="package-actions">
          <button className="secondary-action" onClick={onAddExternalScannerRoleBinding} type="button">
            新增服务账号绑定
          </button>
        </div>
        <div className="rbac-binding-list">
          {roleBindings.length === 0 && (
            <article className="artifact-row">
              <span>暂无角色绑定。生产环境应先配置 tenant_owner / workspace_admin。</span>
              <Badge tone="warn">empty</Badge>
            </article>
          )}
          {roleBindings.map((binding) => (
            <article className="artifact-row rbac-binding-row" key={binding.id}>
              <div>
                <strong>{binding.principalId}</strong>
                <span>
                  {binding.principalType} · {binding.scope.type}:{binding.scope.id}
                </span>
              </div>
              <div className="row-badges">
                <Badge tone={binding.role === 'external_service' ? 'positive' : 'neutral'}>{binding.role}</Badge>
                <Badge tone={(binding.status ?? 'active') === 'active' ? 'positive' : 'neutral'}>
                  {binding.status ?? 'active'}
                </Badge>
              </div>
              <div className="permission-chip-row" aria-label={`${binding.principalId} 绑定权限`}>
                {(binding.allowedActions ?? []).map((action) => (
                  <span className="allowed" key={action}>
                    {action}
                  </span>
                ))}
                {binding.allowedActions?.length ? null : <span>继承角色默认权限</span>}
              </div>
              <div className="package-actions">
                <button
                  aria-label={
                    (binding.status ?? 'active') === 'active'
                      ? `禁用 ${binding.principalId} 角色绑定`
                      : `恢复 ${binding.principalId} 角色绑定`
                  }
                  className="secondary-action"
                  onClick={() =>
                    onToggleRoleBindingStatus(binding.id, (binding.status ?? 'active') === 'active' ? 'disabled' : 'active')
                  }
                  type="button"
                >
                  {(binding.status ?? 'active') === 'active' ? '禁用' : '恢复'}
                </button>
                <button
                  aria-label={`删除 ${binding.principalId} 角色绑定`}
                  className="ghost-action"
                  onClick={() => onDeleteRoleBinding(binding.id)}
                  type="button"
                >
                  删除
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={Bot} title="AI Agent 模型配置" detail={`${agentModelProviderSummary.hostedCount} 个远程厂商 · ${agentModelProviderSummary.localCount} 个本地运行时`} />
        <div className="agent-model-summary">
          <span>OpenAI-compatible {agentModelProviderSummary.openAiCompatibleCount}</span>
          <span>密钥只保存 secret ref，不在前端明文保存</span>
          <span>敏感材料默认可切到本地模型</span>
        </div>
        <div className="agent-model-route-grid">
          {agentModelRoutes.map((route) => {
            const provider = agentModelProviderById.get(route.providerId) ?? agentModelProviders[0];
            const fallbackProvider = route.fallbackProviderId
              ? agentModelProviderById.get(route.fallbackProviderId)
              : undefined;
            const credential = agentModelCredentialByProviderId.get(route.providerId);
            const dryRun = agentModelDryRunResults[route.id];

            return (
              <article className="agent-model-route-card" key={route.agentWorkload}>
                <div className="agent-model-route-head">
                  <div>
                    <strong>{route.label}</strong>
                    <span>{route.agentWorkload}</span>
                  </div>
                  <Badge tone={provider.kind === 'local' ? 'accent' : 'positive'}>
                    {provider.kind === 'local' ? 'local' : 'hosted'}
                  </Badge>
                </div>
                <div className="agent-model-controls">
                  <label>
                    <span>模型厂商</span>
                    <select
                      aria-label={`${route.label}模型厂商`}
                      onChange={(event) => updateAgentModelRoute(route, event.target.value)}
                      value={route.providerId}
                    >
                      <optgroup label="远程托管">
                        {agentModelProviders
                          .filter((item) => item.kind === 'hosted')
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.displayName}
                            </option>
                          ))}
                      </optgroup>
                      <optgroup label="本地 / 开源运行时">
                        {agentModelProviders
                          .filter((item) => item.kind === 'local')
                          .map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.displayName}
                            </option>
                          ))}
                      </optgroup>
                    </select>
                  </label>
                  <label>
                    <span>默认模型</span>
                    <select
                      aria-label={`${route.label}默认模型`}
                      onChange={(event) => updateAgentModelRouteModel(route, event.target.value)}
                      value={route.model}
                    >
                      {provider.defaultModels.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <StructuredList
                  items={[
                    ['协议', provider.protocol],
                    ['Base URL', provider.defaultBaseUrl],
                    ['Credential', credential?.secretRef ?? route.credentialRef],
                    ['Credential 状态', credential?.status ?? 'missing'],
                    ['Fallback', fallbackProvider ? `${fallbackProvider.displayName} · ${route.fallbackModel}` : '无，保留本地私有'],
                    ['敏感审批', route.policy.requiresApprovalForSensitiveData ? '需要审批' : '本地私有免外发'],
                    ['外发数据', route.policy.allowExternalData ? '允许，遵守权限与审批' : '禁止外发'],
                    ['最近测试', dryRun ? `${dryRun.status} · ${dryRun.checkedAt}` : '未测试'],
                  ]}
                />
                <p className="agent-model-note">{provider.deploymentNote}</p>
                {dryRun?.errorMessage && <p className="notice-text">{dryRun.errorMessage}</p>}
                <div className="package-actions">
                  <button className="secondary-action" onClick={() => onAgentModelRouteDryRun(route.id)} type="button">
                    测试路由
                  </button>
                  {dryRun && <Badge tone={dryRun.status === 'ready' ? 'positive' : dryRun.status === 'failed' ? 'warn' : 'neutral'}>{dryRun.status}</Badge>}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ShieldCheck} title="治理边界" detail="频道内授权优先，全局只管理默认规则" />
        <div className="settings-grid">
          <article>
            <strong>频道管理员</strong>
            <span>负责拉人、AI 角色、知识推荐确认和高风险动作审批。</span>
          </article>
          <article>
            <strong>AI 默认身份</strong>
            <span>进入频道时默认是专家同事；可由管理员指定为调研员、观察员或执行代理。</span>
          </article>
          <article>
            <strong>跨频道引用</strong>
            <span>允许 AI 发现关联，但推荐内容必须符合权限并经过当前频道管理员确认。</span>
          </article>
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader
          icon={ShieldCheck}
          title="企业权限矩阵"
          detail={`${enterprisePermissionMatrix.length} 个角色 · 后端授权事实来源`}
        />
        <div className="enterprise-permission-grid">
          {enterprisePermissionMatrix.map((entry) => (
            <article className="enterprise-permission-card" key={entry.role}>
              <div className="enterprise-permission-head">
                <strong>{entry.role}</strong>
                <Badge tone={entry.actions.includes('rbac.manage') ? 'warn' : 'neutral'}>
                  {entry.actions.length} actions
                </Badge>
              </div>
              <div className="permission-chip-row" aria-label={`${entry.role} 权限动作`}>
                {entry.actions.map((action) => (
                  <span className="allowed" key={action}>
                    {action}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

type ChannelDirectoryFilter = 'active' | 'archived' | 'inactive' | 'all';

function ChannelManagementView({
  archiveCandidates,
  channels,
  members,
  userChannelPreferences,
  onArchiveChannel,
  onArchiveInactiveChannels,
  onCreateChannel,
  onJoinChannel,
  onOpenChannel,
  onRestoreChannel,
  onToggleFollowChannel,
}: {
  archiveCandidates: ChannelInactivityCandidate[];
  channels: Channel[];
  members: ChannelMember[];
  userChannelPreferences: Record<string, UserChannelPreference>;
  onArchiveChannel: (channelId: string) => void;
  onArchiveInactiveChannels: () => void;
  onCreateChannel: (input: {
    externalOrgRef?: string;
    group: ChannelCreationGroup;
    name: string;
    summary?: string;
  }) => void;
  onJoinChannel: (channelId: string) => void;
  onOpenChannel: (channelId: string) => void;
  onRestoreChannel: (channelId: string) => void;
  onToggleFollowChannel: (channelId: string) => void;
}) {
  const [directoryFilter, setDirectoryFilter] = useState<ChannelDirectoryFilter>('active');
  const [draftGroup, setDraftGroup] = useState<ChannelCreationGroup>('domain');
  const [draftName, setDraftName] = useState('');
  const [draftExternalOrgRef, setDraftExternalOrgRef] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const groups = buildChannelNavigationGroups(channels);
  const groupLabelByKey = new Map(channelNavigationGroupDefinitions.map((group) => [group.key, group.label]));
  const joinedCount = channels.filter((channel) => userChannelPreferences[channel.id]?.isJoined).length;
  const followedCount = channels.filter((channel) => userChannelPreferences[channel.id]?.isFollowed).length;
  const archivedCount = channels.filter((channel) => channel.status === 'Archived').length;
  const activeCount = channels.length - archivedCount;
  const archiveCandidateByChannelId = new Map(
    archiveCandidates.map((candidate) => [candidate.channel.id, candidate]),
  );
  const visibleChannels = channels.filter((channel) => {
    if (directoryFilter === 'active') {
      return channel.status !== 'Archived';
    }

    if (directoryFilter === 'archived') {
      return channel.status === 'Archived';
    }

    if (directoryFilter === 'inactive') {
      return archiveCandidateByChannelId.has(channel.id);
    }

    return true;
  });
  const trimmedDraftName = draftName.trim();
  const canCreateChannel = trimmedDraftName.length > 0;

  const handleCreateChannelSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canCreateChannel) {
      return;
    }

    onCreateChannel({
      externalOrgRef: draftGroup === 'external' ? draftExternalOrgRef.trim() || undefined : undefined,
      group: draftGroup,
      name: trimmedDraftName,
      summary: draftSummary.trim() || undefined,
    });
    setDraftExternalOrgRef('');
    setDraftName('');
    setDraftSummary('');
  };

  return (
    <section className="content-grid two-column channel-management-view" aria-label="频道管理工作台">
      <div className="panel">
        <PanelHeader icon={Cog} title="频道管理" detail="系统管理员维护入口" />
        <StructuredList
          items={[
            ['频道总数', `${channels.length} 个`],
            ['活跃频道', `${activeCount} 个`],
            ['归档频道', `${archivedCount} 个`],
            ['待自动归档', `${archiveCandidates.length} 个`],
            ['活跃领域频道', `${groups.domain.length} 个`],
            ['活跃部门频道', `${groups.department.length} 个`],
            ['已加入', `${joinedCount} 个`],
            ['已关注', `${followedCount} 个`],
          ]}
        />
      </div>

      <div className="panel">
        <PanelHeader icon={ShieldCheck} title="维护规则" detail="默认治理边界" />
        <div className="settings-grid">
          <article>
            <strong>领域频道</strong>
            <span>承载业务、产品、技术等长期主题，优先沉淀稳定知识和机会线索。</span>
          </article>
          <article>
            <strong>部门频道</strong>
            <span>承载职能团队职责、跨领域协作、审批支持和部门内治理沉淀。</span>
          </article>
          <article>
            <strong>管理动作</strong>
            <span>频道目录、成员、AI 角色、外部信息源和跨频道权限都需要可审计。</span>
          </article>
          <article>
            <strong>归档与恢复</strong>
            <span>90 天无更新或发言的频道自动归档；系统管理员可恢复全部频道，频道管理员可恢复自己管理的频道。</span>
          </article>
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={Plus} title="创建频道" detail="领域或部门工作空间" />
        <form className="channel-create-form" onSubmit={handleCreateChannelSubmit}>
          <div className="adapter-selector" role="group" aria-label="频道类型">
            <button
              className={draftGroup === 'domain' ? 'adapter-option active' : 'adapter-option'}
              onClick={() => setDraftGroup('domain')}
              type="button"
            >
              领域频道
            </button>
            <button
              className={draftGroup === 'department' ? 'adapter-option active' : 'adapter-option'}
              onClick={() => setDraftGroup('department')}
              type="button"
            >
              部门频道
            </button>
            <button
              className={draftGroup === 'external' ? 'adapter-option active' : 'adapter-option'}
              onClick={() => setDraftGroup('external')}
              type="button"
            >
              外部协作频道
            </button>
          </div>
          <div className="channel-create-grid">
            <label className="channel-create-field">
              <span>频道名称</span>
              <input
                aria-label="频道名称"
                onChange={(event) => setDraftName(event.target.value)}
                placeholder={
                  draftGroup === 'domain'
                    ? '例如：B2C业务'
                    : draftGroup === 'department'
                      ? '例如：增长策略'
                      : '例如：外部客户共创'
                }
                value={draftName}
              />
            </label>
            {draftGroup === 'external' && (
              <label className="channel-create-field">
                <span>外部组织标识</span>
                <input
                  aria-label="外部组织标识"
                  onChange={(event) => setDraftExternalOrgRef(event.target.value)}
                  placeholder="例如：customer:acme"
                  value={draftExternalOrgRef}
                />
              </label>
            )}
            <label className="channel-create-field">
              <span>频道摘要</span>
              <textarea
                aria-label="频道摘要"
                onChange={(event) => setDraftSummary(event.target.value)}
                placeholder="可留空，系统会生成默认摘要"
                rows={2}
                value={draftSummary}
              />
            </label>
          </div>
          <div className="package-actions">
            <button className="primary-action" disabled={!canCreateChannel} type="submit">
              创建并打开
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>

      <div className="panel wide">
        <PanelHeader icon={MessageSquareText} title="频道目录" detail="按频道生命周期维护" />
        <div className="directory-toolbar">
          <div className="adapter-selector" role="group" aria-label="频道目录筛选">
            {[
              { key: 'active', label: `活跃频道 ${activeCount}` },
              { key: 'archived', label: `归档频道 ${archivedCount}` },
              { key: 'inactive', label: `待自动归档 ${archiveCandidates.length}` },
              { key: 'all', label: `全部 ${channels.length}` },
            ].map((item) => (
              <button
                className={directoryFilter === item.key ? 'adapter-option active' : 'adapter-option'}
                key={item.key}
                onClick={() => setDirectoryFilter(item.key as ChannelDirectoryFilter)}
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            className="secondary-action"
            disabled={archiveCandidates.length === 0}
            onClick={onArchiveInactiveChannels}
            type="button"
          >
            <Archive size={16} aria-hidden="true" />
            自动归档检查
          </button>
        </div>
        <div className="channel-management-list">
          {visibleChannels.length === 0 && (
            <div className="empty-state">
              <strong>当前没有匹配频道</strong>
              <p>切换目录筛选后可以查看活跃、归档或待自动归档的频道。</p>
            </div>
          )}
          {visibleChannels.map((channel) => {
            const preference = userChannelPreferences[channel.id] ?? createDefaultChannelPreference(channel.id);
            const channelMembers = members.filter((member) => member.channelId === channel.id);
            const adminCount = channelMembers.filter((member) => member.isAdmin).length;
            const aiCount = channelMembers.filter((member) => member.kind === 'ai').length;
            const group = resolveChannelNavigationGroup(channel);
            const archiveCandidate = archiveCandidateByChannelId.get(channel.id);
            const isArchived = channel.status === 'Archived';

            return (
              <article className={isArchived ? 'channel-management-row archived' : 'channel-management-row'} key={channel.id}>
                <div className="channel-management-main">
                  <div className="channel-management-heading">
                    <div>
                      <h3>{channel.name}</h3>
                      <p>{channel.summary}</p>
                    </div>
                    <div className="row-badges">
                      <Badge tone={group === 'department' ? 'accent' : 'positive'}>
                        {groupLabelByKey.get(group) ?? channel.type}
                      </Badge>
                      {isArchived && <Badge tone="neutral">已归档</Badge>}
                      {archiveCandidate && <Badge tone="warn">{archiveCandidate.inactiveDays} 天未活跃</Badge>}
                    </div>
                  </div>
                  <div className="connector-job-meta">
                    <span>{channel.type}</span>
                    <span>{channel.status}</span>
                    {archiveCandidate && <span>最近活动 {archiveCandidate.lastActivityAt}</span>}
                    <span>成员 {channelMembers.length || channel.members}</span>
                    <span>管理员 {adminCount || '待指定'}</span>
                    <span>AI {aiCount}</span>
                    <span>{formatChannelPreferenceLabel(preference)}</span>
                  </div>
                </div>
                <div className="workflow-actions channel-management-actions">
                  <button className="secondary-action" disabled={isArchived} onClick={() => onOpenChannel(channel.id)} type="button">
                    打开频道
                  </button>
                  <button className="ghost-action" onClick={() => onToggleFollowChannel(channel.id)} type="button">
                    {preference.isFollowed ? '取消关注' : '关注'}
                  </button>
                  <button className="ghost-action" onClick={() => onJoinChannel(channel.id)} type="button">
                    {preference.isJoined ? '已加入' : '加入'}
                  </button>
                  {isArchived ? (
                    <button className="secondary-action" onClick={() => onRestoreChannel(channel.id)} type="button">
                      <RotateCcw size={16} aria-hidden="true" />
                      恢复频道
                    </button>
                  ) : (
                    <button className="ghost-action" onClick={() => onArchiveChannel(channel.id)} type="button">
                      <Archive size={16} aria-hidden="true" />
                      归档频道
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const workflowPayloadString = (value: unknown) =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const getWorkflowOutboxActionId = (item?: WorkflowOutboxItem) =>
  item ? workflowPayloadString(item.payload.actionId) ?? item.sourceId : undefined;

const findRelatedActionAgentRun = (items: WorkflowOutboxItem[], approvalItem?: WorkflowOutboxItem) => {
  if (!approvalItem || approvalItem.kind !== 'human_approval' || approvalItem.sourceType !== 'ActionItem') {
    return undefined;
  }

  const actionId = getWorkflowOutboxActionId(approvalItem);

  return items.find(
    (item) =>
      item.kind === 'agent_run' &&
      item.sourceType === 'ActionItem' &&
      getWorkflowOutboxActionId(item) === actionId,
  );
};

function ConnectorJobsView({
  apiMode,
  agentRoleTemplates,
  agentRuntimeRuns,
  agentTraceProjection,
  auditEvents,
  backendResourceCatalog,
  backendWorkerCycles,
  configs,
  connectorRemediationRecords,
  definitions,
  externalScannerOperations,
  innovationOperationsSource,
  operationsOverview,
  readinessByTarget,
  records,
  statusFilter,
  summary,
  connectorWorkerRuns,
  workflowOutboxItems,
  workflowOutboxSummary,
  workflowOutboxWorkerRuns,
  onDecideGovernanceApproval,
  onConnectorRemediationAction,
  onFailJob,
  onMarkConfigured,
  onOpenProjectReview,
  onOpenPipeline,
  onOutboxTransition,
  onRetryJob,
  onRunBackendWorkerCycle,
  onRunJob,
  onRunOutboxWorkerBatch,
  onResolveExternalSourcePolicy,
  onSetMode,
  onStatusFilterChange,
  onToggleEnabled,
}: {
  apiMode: CognitiveOsApiMode;
  agentRoleTemplates: AgentRoleTemplate[];
  agentRuntimeRuns: AgentRuntimeRun[];
  agentTraceProjection: AgentTraceProjection;
  auditEvents: AuditEvent[];
  backendResourceCatalog: BackendResourceDescriptor[];
  backendWorkerCycles: BackendWorkerCycleRun[];
  connectorWorkerRuns: ConnectorWorkerRun[];
  configs: Record<ProjectManagementTargetSystem, ProjectManagementConnectorConfig>;
  connectorRemediationRecords: ConnectorRemediationRecord[];
  definitions: ProjectManagementConnectorDefinition[];
  externalScannerOperations: ExternalScannerOperationsOverview;
  innovationOperationsSource: 'backend' | 'local';
  operationsOverview: WorkerOperationsOverview;
  readinessByTarget: Record<ProjectManagementTargetSystem, ProjectManagementConnectorReadiness>;
  records: ConnectorJobRecord[];
  statusFilter: ProjectManagementConnectorJobStatus | 'all';
  summary: ProjectManagementConnectorJobSummary;
  workflowOutboxItems: WorkflowOutboxItem[];
  workflowOutboxSummary: WorkflowOutboxSummary;
  workflowOutboxWorkerRuns: WorkflowOutboxWorkerRun[];
  onDecideGovernanceApproval: (
    itemId: string,
    decision: GovernanceApprovalDecision,
    rejectionReason?: string,
  ) => void;
  onConnectorRemediationAction: (
    jobId: string,
    mode: ConnectorRemediationActionOptions['mode'],
    reason?: string,
  ) => void;
  onFailJob: (jobKey: string) => void;
  onMarkConfigured: (targetSystem: ProjectManagementTargetSystem) => void;
  onOpenProjectReview: (ideaId: string) => void;
  onOpenPipeline: () => void;
  onOutboxTransition: (itemId: string, transition: WorkflowOutboxTransition, errorMessage?: string) => void;
  onRetryJob: (jobKey: string) => void;
  onRunBackendWorkerCycle: () => void;
  onRunJob: (jobKey: string) => void;
  onRunOutboxWorkerBatch: () => void;
  onResolveExternalSourcePolicy: (sourceId: string, decision: 'approve' | 'keep_blocked') => void;
  onSetMode: (targetSystem: ProjectManagementTargetSystem, mode: ProjectManagementConnectorConfig['mode']) => void;
  onStatusFilterChange: (status: ProjectManagementConnectorJobStatus | 'all') => void;
  onToggleEnabled: (targetSystem: ProjectManagementTargetSystem) => void;
}) {
  const hasJobs = summary.total > 0;
  type ApprovalRecord =
    | WorkerOperationsOverview['approvalQueue'][number]
    | WorkerOperationsOverview['approvalHistory'][number];
  const isApprovalHistoryRecord = (
    approval: ApprovalRecord,
  ): approval is WorkerOperationsOverview['approvalHistory'][number] => 'decision' in approval;
  const [selectedApprovalId, setSelectedApprovalId] = useState<string | undefined>();
  const [approvalReviewMode, setApprovalReviewMode] = useState<'inspect' | 'reject'>('inspect');
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState<string | undefined>();
  const approvalRecords = [...operationsOverview.approvalQueue, ...operationsOverview.approvalHistory];
  const selectedApproval = approvalRecords.find((approval) => approval.id === selectedApprovalId);
  const selectedApprovalHistory =
    selectedApproval && isApprovalHistoryRecord(selectedApproval) ? selectedApproval : undefined;
  const selectedApprovalOutboxItem = workflowOutboxItems.find((item) => item.id === selectedApprovalId);
  const selectedApprovalPayload = selectedApprovalOutboxItem?.payload ?? {};
  const selectedApprovalRelatedAgentRun = findRelatedActionAgentRun(workflowOutboxItems, selectedApprovalOutboxItem);
  const selectedApprovalRequestPayload =
    selectedApprovalPayload.requestPayload &&
    typeof selectedApprovalPayload.requestPayload === 'object' &&
    !Array.isArray(selectedApprovalPayload.requestPayload)
      ? selectedApprovalPayload.requestPayload
      : selectedApprovalPayload;
  const selectedApprovalIsClosed = Boolean(selectedApprovalHistory);
  const selectedApprovalOntologyRefs = Array.isArray(selectedApprovalPayload.ontologyRefs)
    ? selectedApprovalPayload.ontologyRefs.filter((ref): ref is string => typeof ref === 'string')
    : [];
  const selectedApprovalSourceRefs = Array.isArray(selectedApprovalPayload.sourceRefs)
    ? selectedApprovalPayload.sourceRefs.filter((ref): ref is string => typeof ref === 'string')
    : [];
  const selectedApprovalSignalId =
    typeof selectedApprovalPayload.signalId === 'string' ? selectedApprovalPayload.signalId : undefined;
  const selectedApprovalOpportunityId =
    typeof selectedApprovalPayload.opportunityId === 'string' ? selectedApprovalPayload.opportunityId : undefined;
  const selectedApprovalKnowledgeBaseRef =
    typeof selectedApprovalPayload.knowledgeBaseRef === 'string' ? selectedApprovalPayload.knowledgeBaseRef : undefined;
  const externalSourceGovernanceAuditEvents = auditEvents
    .filter((event) =>
      [
        'external_source.policy_approved',
        'external_source.policy_blocked',
        'external_scanner.source_blocked',
        'external_scanner.legal_review_required',
      ].includes(event.action),
    )
    .slice(0, 6);
  const recentConnectorRemediationRecords = connectorRemediationRecords.slice(0, 5);

  const openApprovalDetail = (approvalId: string, mode: 'inspect' | 'reject' = 'inspect') => {
    setSelectedApprovalId(approvalId);
    setApprovalReviewMode(mode);
    setRejectionReason('');
    setRejectionError(undefined);
  };

  const closeApprovalDetail = () => {
    setSelectedApprovalId(undefined);
    setApprovalReviewMode('inspect');
    setRejectionReason('');
    setRejectionError(undefined);
  };

  const submitApprovalDecision = (decision: GovernanceApprovalDecision) => {
    if (!selectedApproval) {
      return;
    }

    const normalizedReason = rejectionReason.trim();
    if (decision === 'reject' && !normalizedReason) {
      setRejectionError('请输入拒绝原因。');
      return;
    }

    void Promise.resolve(
      onDecideGovernanceApproval(
        selectedApproval.id,
        decision,
        decision === 'reject' ? normalizedReason : undefined,
      ),
    ).then(closeApprovalDetail);
  };

  return (
    <>
    <section className="content-grid two-column">
      <div className="panel wide">
        <PanelHeader
          icon={Gauge}
          title="后台运营总览"
          detail={apiMode.mode === 'backend' ? `后端 workspace ${apiMode.workspaceId}` : '本地模拟 workspace'}
        />
        <div className="worker-command-bar">
          <div className={`worker-health ${operationsOverview.health}`}>
            <strong>{operationsOverview.health === 'healthy' ? 'Healthy' : operationsOverview.health === 'attention' ? 'Attention' : 'Critical'}</strong>
            <span>
              待执行 {operationsOverview.pendingAutomationCount} · 到期重试 {operationsOverview.dueRetryCount} · 死信 {operationsOverview.deadLetterCount}
            </span>
          </div>
          <button className="primary-action" onClick={onRunBackendWorkerCycle} type="button">
            运行 Backend Cycle
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="connector-job-summary worker-summary">
          <div>
            <span>待执行</span>
            <strong>{operationsOverview.pendingAutomationCount}</strong>
          </div>
          <div>
            <span>到期重试</span>
            <strong>{operationsOverview.dueRetryCount}</strong>
          </div>
          <div>
            <span>死信</span>
            <strong>{operationsOverview.deadLetterCount}</strong>
          </div>
          <div>
            <span>人工介入</span>
            <strong>{operationsOverview.manualInterventionCount}</strong>
          </div>
          <div>
            <span>下次重试</span>
            <strong>{operationsOverview.nextRetryAt ?? '无'}</strong>
          </div>
          <div>
            <span>最近 Cycle</span>
            <strong>{operationsOverview.latestBackendCycle?.outboxProcessedCount ?? 0}+{operationsOverview.latestBackendCycle?.connectorProcessedCount ?? 0}</strong>
          </div>
          <div>
            <span>Outbox 队列深度</span>
            <strong>{operationsOverview.workflowWorkerDeployment.queueDepth}</strong>
          </div>
          <div>
            <span>最新 Worker</span>
            <strong>{operationsOverview.workflowWorkerDeployment.latestWorkerId ?? '无'}</strong>
          </div>
          <div>
            <span>Worker 心跳</span>
            <strong>{operationsOverview.workflowWorkerDeployment.latestHeartbeatAt ?? '无'}</strong>
          </div>
          <div>
            <span>过期 Worker</span>
            <strong>{operationsOverview.workflowWorkerDeployment.staleWorkerCount}</strong>
          </div>
          <div>
            <span>活跃 Lease</span>
            <strong>{operationsOverview.workflowWorkerDeployment.activeLeaseCount}</strong>
          </div>
          <div>
            <span>Outbox 异常批次</span>
            <strong>{operationsOverview.workflowWorkerDeployment.failedRunCount}</strong>
          </div>
          <div>
            <span>本轮重试安排</span>
            <strong>{operationsOverview.workflowWorkerDeployment.retryScheduledCount}</strong>
          </div>
          <div>
            <span>Connector Worker</span>
            <strong>{operationsOverview.connectorWorkerDeployment.latestWorkerId ?? '无'}</strong>
          </div>
          <div>
            <span>Connector Lease</span>
            <strong>{operationsOverview.connectorWorkerDeployment.activeLeaseCount}</strong>
          </div>
          <div>
            <span>Connector 异常批次</span>
            <strong>{operationsOverview.connectorWorkerDeployment.failedRunCount}</strong>
          </div>
          <div>
            <span>Connector 重试安排</span>
            <strong>{operationsOverview.connectorWorkerDeployment.retryScheduledCount}</strong>
          </div>
        </div>
        <div className="connector-job-summary worker-summary validation-action-summary">
          <div>
            <span>验证实验行动</span>
            <strong>总数 {operationsOverview.validationExperimentSummary.total}</strong>
          </div>
          <div>
            <span>待处理</span>
            <strong>待处理 {operationsOverview.validationExperimentSummary.suggested}</strong>
          </div>
          <div>
            <span>待审批</span>
            <strong>{operationsOverview.validationExperimentSummary.needsHuman}</strong>
          </div>
          <div>
            <span>运行中</span>
            <strong>{operationsOverview.validationExperimentSummary.running}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>阻塞 {operationsOverview.validationExperimentSummary.blocked}</strong>
          </div>
          <div>
            <span>完成</span>
            <strong>{operationsOverview.validationExperimentSummary.completed}</strong>
          </div>
        </div>
        <div className="connector-job-summary worker-summary validation-action-summary">
          <div>
            <span>Playbook 调研行动</span>
            <strong>调研总数 {operationsOverview.researchPlaybookTaskSummary.total}</strong>
          </div>
          <div>
            <span>调研待处理</span>
            <strong>调研待处理 {operationsOverview.researchPlaybookTaskSummary.suggested}</strong>
          </div>
          <div>
            <span>待审批</span>
            <strong>{operationsOverview.researchPlaybookTaskSummary.needsHuman}</strong>
          </div>
          <div>
            <span>运行中</span>
            <strong>{operationsOverview.researchPlaybookTaskSummary.running}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>阻塞 {operationsOverview.researchPlaybookTaskSummary.blocked}</strong>
          </div>
          <div>
            <span>完成</span>
            <strong>调研完成 {operationsOverview.researchPlaybookTaskSummary.completed}</strong>
          </div>
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={Search} title="External Scanner Service" detail="独立扫描服务运行面" />
        <div className="worker-command-bar">
          <div className={`worker-health ${externalScannerOperations.health}`}>
            <strong>
              {externalScannerOperations.health === 'healthy'
                ? 'Healthy'
                : externalScannerOperations.health === 'attention'
                  ? 'Attention'
                  : 'Critical'}
            </strong>
            <span>
              信息源 {externalScannerOperations.enabledSourceCount}/{externalScannerOperations.sourceCount} · 健康 {externalScannerOperations.healthySourceCount} · 信号 {externalScannerOperations.signalCount}
            </span>
          </div>
          <Badge tone={externalScannerHealthTone[externalScannerOperations.health]}>
            {externalScannerOperations.latestRunAt ?? '暂无扫描'}
          </Badge>
        </div>
        <div className="connector-job-summary worker-summary">
          <div>
            <span>启用源</span>
            <strong>{externalScannerOperations.enabledSourceCount}</strong>
          </div>
          <div>
            <span>健康源</span>
            <strong>{externalScannerOperations.healthySourceCount}</strong>
          </div>
          <div>
            <span>过期源</span>
            <strong>{externalScannerOperations.staleSources.length}</strong>
          </div>
          <div>
            <span>失败运行</span>
            <strong>{externalScannerOperations.failedRunCount}</strong>
          </div>
          <div>
            <span>失败 Job</span>
            <strong>{externalScannerOperations.failedJobCount}</strong>
          </div>
          <div>
            <span>待派发</span>
            <strong>{externalScannerOperations.pendingJobCount}</strong>
          </div>
          <div>
            <span>合规阻断</span>
            <strong>{externalScannerOperations.blockedSourceCount}</strong>
          </div>
          <div>
            <span>需法务复核</span>
            <strong>{externalScannerOperations.legalReviewSourceCount}</strong>
          </div>
        </div>
        <div className="failure-signal-list">
          {externalScannerOperations.recommendedActions.map((action) => (
            <article className="artifact-row" key={action}>
              <span>{action}</span>
              <Badge tone={externalScannerHealthTone[externalScannerOperations.health]}>scanner</Badge>
            </article>
          ))}
        </div>
        {externalScannerOperations.governanceSources.length > 0 && (
          <div className="scanner-governance-queue">
            <div className="subsection-heading">
              <h3>合规治理队列</h3>
              <span>批准后才允许进入独立扫描服务执行，阻断源保留审计线索。</span>
            </div>
            <div className="failure-signal-list">
              {externalScannerOperations.governanceSources.map((source) => {
                const sourcePolicyGate = source.sourcePolicyGate ?? 'approved';
                const isBlocked = sourcePolicyGate === 'blocked' || source.robotsStatus === 'disallowed';
                const isApproved = sourcePolicyGate === 'approved' && source.enabled;

                return (
                  <article className="artifact-row scanner-governance-row" key={source.id}>
                    <div>
                      <strong>{source.name}</strong>
                      <span>{source.name} · {sourcePolicyGate} · {source.enabled ? 'enabled' : 'disabled'}</span>
                      <small>{source.sourcePolicyReason ?? source.robotsStatus ?? '等待合规确认'}</small>
                    </div>
                    <div className="package-actions">
                      <button
                        aria-label={`批准 ${source.name} 扫描`}
                        className="secondary-action"
                        disabled={isApproved}
                        onClick={() => onResolveExternalSourcePolicy(source.id, 'approve')}
                        type="button"
                      >
                        批准扫描
                      </button>
                      <button
                        aria-label={`保持 ${source.name} 阻断`}
                        className="ghost-action"
                        disabled={isBlocked && !source.enabled}
                        onClick={() => onResolveExternalSourcePolicy(source.id, 'keep_blocked')}
                        type="button"
                      >
                        保持阻断
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
        {externalScannerOperations.staleSources.length > 0 && (
          <div className="connector-config-meta">
            {externalScannerOperations.staleSources.slice(0, 4).map((source) => (
              <span key={source.id}>
                {source.name} · {source.cadence} · {source.lastScannedAt ?? '未扫描'}
              </span>
            ))}
          </div>
        )}
        {externalSourceGovernanceAuditEvents.length > 0 && (
          <div className="scanner-governance-audit">
            <div className="subsection-heading">
              <h3>最近治理记录</h3>
              <span>合规批准、阻断和 blocked 入队拦截都会写入审计。</span>
            </div>
            <div className="failure-signal-list">
              {externalSourceGovernanceAuditEvents.map((event) => (
                <article className="artifact-row" key={event.id}>
                  <div>
                    <strong>{event.action}</strong>
                    <span>{event.summary}</span>
                  </div>
                  <Badge tone={event.action === 'external_source.policy_approved' ? 'positive' : 'warn'}>
                    {event.actor}
                  </Badge>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Clock} title="Backend Worker Cycle" detail={`${backendWorkerCycles.length} 次扫描`} />
        {backendWorkerCycles.length === 0 ? (
          <p className="body-copy">暂无 backend worker cycle 记录。点击运行后会记录本轮扫描的 workspace、outbox 和 connector 处理统计。</p>
        ) : (
          <div className="worker-cycle-list">
            {backendWorkerCycles.slice(0, 4).map((cycle) => (
              <article className="connector-job-row" key={cycle.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{cycle.id}</h3>
                      <p>{cycle.triggeredBy} · {cycle.startedAt}</p>
                    </div>
                    <Badge tone={cycle.connectorFailedCount > 0 ? 'warn' : 'positive'}>
                      {cycle.workspaceCount} workspace
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>Outbox {cycle.outboxProcessedCount}</span>
                    <span>Connector {cycle.connectorProcessedCount}</span>
                    <span>成功 {cycle.connectorSucceededCount}</span>
                    <span>失败 {cycle.connectorFailedCount}</span>
                    <span>完成 {cycle.completedAt}</span>
                    <span>范围 {cycle.workspaceResults.map((item) => item.workspaceId).join(' / ') || '无'}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader
          icon={PackageCheck}
          title="项目状态回写"
          detail={`${operationsOverview.projectStatusSummary.callbacksReceived} 次回写`}
        />
        <div className="connector-job-summary">
          <div>
            <span>已同步项目</span>
            <strong>{operationsOverview.projectStatusSummary.syncedProjects}</strong>
          </div>
          <div>
            <span>复盘就绪</span>
            <strong>{operationsOverview.projectStatusSummary.readyForReview}</strong>
          </div>
          <div>
            <span>阻塞/失败</span>
            <strong>{operationsOverview.projectStatusSummary.blockedOrFailed}</strong>
          </div>
          <div>
            <span>等待回写</span>
            <strong>{operationsOverview.projectStatusSummary.waitingForCallback}</strong>
          </div>
          <div>
            <span>回写超时</span>
            <strong>{operationsOverview.projectStatusSummary.callbackOverdue}</strong>
          </div>
          <div>
            <span>工单完成</span>
            <strong>
              {operationsOverview.projectStatusSummary.completedWorkOrders}/
              {operationsOverview.projectStatusSummary.totalWorkOrders}
            </strong>
          </div>
          <div>
            <span>文档同步</span>
            <strong>{operationsOverview.projectStatusSummary.documentSyncRate}%</strong>
          </div>
          <div>
            <span>最近回写</span>
            <strong>{operationsOverview.projectStatusSummary.latestCallbackAt ?? '暂无'}</strong>
          </div>
          <div>
            <span>轮询运行</span>
            <strong>{operationsOverview.projectStatusSummary.pollingRuns}</strong>
          </div>
          <div>
            <span>轮询失败</span>
            <strong>{operationsOverview.projectStatusSummary.pollingFailures}</strong>
          </div>
          <div>
            <span>最近轮询</span>
            <strong>{operationsOverview.projectStatusSummary.latestPollingRunAt ?? '暂无'}</strong>
          </div>
        </div>
        <div className="connector-job-meta">
          <span>来源 Plane / Jira / 飞书 callback / Jira polling</span>
          <span>就绪口径 外部项目 + 工单 + 文档</span>
          <span>处理角色 项目交接管理员</span>
        </div>
        {operationsOverview.projectStatusProjects.length === 0 ? (
          <p className="body-copy">暂无项目状态明细。外部项目完成同步或收到 callback 后会显示项目、工单、文档和下一步动作。</p>
        ) : (
          <div className="worker-cycle-list">
            {operationsOverview.projectStatusProjects.map((project) => (
              <article className="connector-job-row" key={project.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{project.externalProjectId ?? project.id}</h3>
                      <p>
                        {project.targetSystem} · {project.latestCallbackAt ?? '等待回写'}
                      </p>
                    </div>
                    <Badge tone={projectStatusReadinessTone[project.readiness]}>{project.readiness}</Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>状态 {project.status}</span>
                    <span>
                      工单 {project.completedWorkOrders}/{project.totalWorkOrders}
                    </span>
                    <span>文档 {project.documentSyncRate}%</span>
                    <span>{project.nextAction}</span>
                    {project.blockedReason && <span>原因 {project.blockedReason}</span>}
                  </div>
                </div>
                <div className="workflow-actions connector-job-actions">
                  <button
                    className="secondary-action"
                    disabled={!project.ideaId}
                    onClick={() => project.ideaId && onOpenProjectReview(project.ideaId)}
                    type="button"
                  >
                    打开复盘
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Gauge} title="创新运营总览" detail={operationsOverview.health} />
        <div className="connector-job-summary">
          <div>
            <span>Signals</span>
            <strong>{operationsOverview.innovationSummary.signals.total}</strong>
          </div>
          <div>
            <span>高热受限</span>
            <strong>{operationsOverview.innovationSummary.signals.restricted}</strong>
          </div>
          <div>
            <span>Opportunities</span>
            <strong>{operationsOverview.innovationSummary.opportunities.total}</strong>
          </div>
          <div>
            <span>知识交互失败</span>
            <strong>{operationsOverview.innovationSummary.knowledgeInteractions.failed}</strong>
          </div>
          <div>
            <span>AgentTrace</span>
            <strong>{operationsOverview.innovationSummary.agentTraces.total}</strong>
          </div>
        </div>
        <div className="connector-job-meta">
          <span>创新数据源 {innovationOperationsSource === 'backend' ? '后端 read model' : '本地投影'}</span>
          <span>待人审 Signal {operationsOverview.innovationSummary.signals.pendingHumanReview}</span>
          <span>可立项机会 {operationsOverview.innovationSummary.opportunities.readyForProject}</span>
          <span>项目中 {operationsOverview.innovationSummary.opportunities.inProject}</span>
          <span>复盘中 {operationsOverview.innovationSummary.opportunities.reviewing}</span>
          <span>知识待处理 {operationsOverview.innovationSummary.knowledgeInteractions.pending}</span>
          <span>Agent 高风险 {operationsOverview.innovationSummary.agentTraces.highRisk}</span>
          <span>Agent 需审批 {operationsOverview.innovationSummary.agentTraces.approvalRequired}</span>
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader
          icon={Bot}
          title="Agent Runtime Runs"
          detail={`${operationsOverview.agentRuntimeSummary.total} 次运行`}
        />
        <div className="connector-job-summary">
          <div>
            <span>成功</span>
            <strong>{operationsOverview.agentRuntimeSummary.succeeded}</strong>
          </div>
          <div>
            <span>失败</span>
            <strong>{operationsOverview.agentRuntimeSummary.failed}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>{operationsOverview.agentRuntimeSummary.blocked}</strong>
          </div>
          <div>
            <span>运行中</span>
            <strong>{operationsOverview.agentRuntimeSummary.running}</strong>
          </div>
        </div>
        <div className="connector-job-meta">
          <span>AgentTrace {agentTraceProjection.total}</span>
          <span>高风险 {agentTraceProjection.highRiskCount}</span>
          <span>需审批 {agentTraceProjection.approvalRequiredCount}</span>
          <span>角色模板 {agentRoleTemplates.length}</span>
          <span>最新 {agentTraceProjection.latestTraceId ?? '无'}</span>
        </div>
        <div className="connector-config-meta">
          {agentRoleTemplates.slice(0, 7).map((template) => (
            <span key={template.id}>
              {template.name} · {template.defaultMode} · ≤{template.maxRiskLevel}
            </span>
          ))}
        </div>
        {agentRuntimeRuns.length === 0 ? (
          <p className="body-copy">暂无 Agent Runtime 记录。AI 摘要、讨论介入和 Idea 调研会在这里形成可回放流水。</p>
        ) : (
          <div className="worker-cycle-list">
            {agentRuntimeRuns.slice(0, 4).map((run) => {
              const trace = agentTraceProjection.traces.find((item) => item.runId === run.id);

              return (
                <article className="connector-job-row" key={run.id}>
                  <div className="connector-job-main">
                    <div className="connector-job-heading">
                      <div>
                        <h3>{trace?.agentRole ?? run.taskKind}</h3>
                        <p>{run.actor} · {run.startedAt}</p>
                      </div>
                      <Badge tone={run.status === 'succeeded' ? 'positive' : run.status === 'failed' ? 'warn' : 'accent'}>
                        {run.status}
                      </Badge>
                    </div>
                    <div className="connector-job-meta">
                      <span>{run.channelId ?? run.ideaId ?? 'workspace'}</span>
                      <span>输入 {run.inputRefs.length}</span>
                      <span>输出 {run.outputRefs.length}</span>
                      {(run.researchArtifacts?.length ?? 0) > 0 && <span>产物 {run.researchArtifacts?.length}</span>}
                      <span>工具 {trace?.toolCalls.length ?? 0}</span>
                      <span>风险 {run.riskLevel}</span>
                      <span>审批 {trace?.policy.requiresApproval ? '需要' : run.approvalStatus}</span>
                      <span>{trace?.handoffMetadata.nextAction ?? '等待下一步'}</span>
                    </div>
                    {run.outputSummary && <p className="body-copy compact">{run.outputSummary}</p>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader
          icon={DatabaseZap}
          title="资源写入批次"
          detail={`${operationsOverview.resourceMutationSummary.total} 个批次`}
        />
        <div className="connector-job-summary">
          <div>
            <span>成功</span>
            <strong>{operationsOverview.resourceMutationSummary.succeeded}</strong>
          </div>
          <div>
            <span>部分成功</span>
            <strong>{operationsOverview.resourceMutationSummary.partial}</strong>
          </div>
          <div>
            <span>失败</span>
            <strong>{operationsOverview.resourceMutationSummary.failed}</strong>
          </div>
          <div>
            <span>重复命中</span>
            <strong>{operationsOverview.resourceMutationSummary.idempotentReplays}</strong>
          </div>
          <div>
            <span>最近回执</span>
            <strong>{operationsOverview.resourceMutationSummary.latestReceiptId ?? '无'}</strong>
          </div>
        </div>
        {operationsOverview.resourceMutationAuditTrail.length === 0 ? (
          <p className="body-copy">暂无资源写入批次回执。频道、成员、信息源和 connector 的资源化写入会在这里留下批次审计。</p>
        ) : (
          <div className="worker-cycle-list">
            {operationsOverview.resourceMutationAuditTrail.map((entry) => (
              <article className="connector-job-row" key={entry.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{entry.operation}</h3>
                      <p>{entry.id} · {entry.completedAt}</p>
                    </div>
                    <Badge tone={resourceMutationReceiptTone[entry.status]}>{entry.status}</Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>成功 {entry.succeededCount}</span>
                    <span>失败 {entry.failedCount}</span>
                    <span>跳过 {entry.skippedCount}</span>
                    <span>对象 {entry.affectedResourceCount}</span>
                    <span>表 {entry.affectedTables.join(' / ') || '无'}</span>
                    <span>{entry.replayLabel}</span>
                    {entry.failedStepLabel ? (
                      <span>首错 {entry.failedStepLabel}</span>
                    ) : entry.skippedStepIds.length > 0 ? (
                      <span>跳过 {entry.skippedStepIds.join(' / ')}</span>
                    ) : (
                      <span>{entry.idempotencyKey}</span>
                    )}
                  </div>
                  {entry.affectedResources.length > 0 && (
                    <div className="resource-ref-list" aria-label="受影响资源">
                      {entry.affectedResources.map((resourceRef) => (
                        <span className="source-ref-chip" key={resourceRef}>
                          {resourceRef}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader
          icon={CircleAlert}
          title="失败、重试与 Dead-letter"
          detail={`${operationsOverview.failureSignals.length} 个风险信号`}
        />
        {operationsOverview.failureSignals.length === 0 ? (
          <p className="body-copy">当前没有失败、阻塞或死信项。运营视图会在这里聚合 outbox 和 connector 的可处置信号。</p>
        ) : (
          <div className="failure-signal-list">
            {operationsOverview.failureSignals.map((signal) => (
              <article className="artifact-row" key={signal.id}>
                <div>
                  <div className="candidate-meta">
                    <Badge tone={signal.severity === 'critical' ? 'warn' : 'accent'}>{signal.severity}</Badge>
                    <Badge>{signal.source}</Badge>
                    <Badge tone={signal.retryable ? 'positive' : 'neutral'}>
                      {signal.retryable ? '可重试' : '需人工'}
                    </Badge>
                    {signal.errorClassLabel && <Badge tone="accent">{signal.errorClassLabel}</Badge>}
                    {signal.remediationLabel && <Badge tone="positive">{signal.remediationLabel}</Badge>}
                  </div>
                  <h3>{signal.label}</h3>
                  <p>{signal.reason}</p>
                  {signal.remediationDetail && <p>{signal.remediationDetail}</p>}
                  <span>
                    Owner {signal.ownerRole} · 对象 {signal.affectedObjectLabel}
                    {signal.errorCode ? ` · 错误码 ${signal.errorCode}` : ''}
                    {signal.nextRetryAt ? ` · 下次 ${signal.nextRetryAt}` : ''}
                  </span>
                </div>
                {signal.source === 'connector_job' && (
                  <div className="workflow-actions connector-job-actions">
                    <button
                      className="ghost-action"
                      onClick={() =>
                        onConnectorRemediationAction(signal.id, 'start', signal.remediationDetail ?? signal.reason)
                      }
                      type="button"
                    >
                      记录处置 {signal.id}
                    </button>
                    <button
                      className="ghost-action"
                      onClick={() =>
                        onConnectorRemediationAction(signal.id, 'resolve', signal.remediationDetail ?? signal.reason)
                      }
                      type="button"
                    >
                      标记已解决 {signal.id}
                    </button>
                    <button
                      className="secondary-action"
                      onClick={() =>
                        onConnectorRemediationAction(
                          signal.id,
                          'resolve_and_replay',
                          signal.remediationDetail ?? signal.reason,
                        )
                      }
                      type="button"
                    >
                      处置并重放 {signal.id}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
        {operationsOverview.connectorRemediationSummary.total > 0 && (
          <div className="scanner-governance-audit">
            <div className="subsection-heading">
              <h3>连接器处置概览</h3>
              <span>按状态、系统和处置类型聚合，帮助运营人员盯住未完成处置。</span>
            </div>
            <div className="connector-job-summary">
              <div>
                <span>处置总数</span>
                <strong>{operationsOverview.connectorRemediationSummary.total}</strong>
              </div>
              <div>
                <span>未解决</span>
                <strong>{operationsOverview.connectorRemediationSummary.unresolvedCount}</strong>
              </div>
              <div>
                <span>已解决</span>
                <strong>{operationsOverview.connectorRemediationSummary.byStatus.resolved}</strong>
              </div>
              <div>
                <span>已重放</span>
                <strong>{operationsOverview.connectorRemediationSummary.byStatus.replayed}</strong>
              </div>
              <div>
                <span>触发重放</span>
                <strong>{operationsOverview.connectorRemediationSummary.replayTriggeredCount}</strong>
              </div>
              <div>
                <span>重放排队</span>
                <strong>{operationsOverview.connectorRemediationSummary.replayQueuedCount}</strong>
              </div>
            </div>
            {operationsOverview.connectorRemediationSummary.unresolvedRecords.length > 0 && (
              <div className="connector-config-meta">
                {operationsOverview.connectorRemediationSummary.unresolvedRecords.map((record) => (
                  <span key={record.id}>
                    {record.jobId} · {record.remediationLabel} · {record.actor}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        {recentConnectorRemediationRecords.length > 0 && (
          <div className="scanner-governance-audit">
            <div className="subsection-heading">
              <h3>最近处置记录</h3>
              <span>连接器故障处置、重放和审计事件会保留在这里。</span>
            </div>
            <div className="failure-signal-list">
              {recentConnectorRemediationRecords.map((record) => {
                const recordAuditActions = auditEvents
                  .filter((event) => record.auditEventIds.includes(event.id))
                  .map((event) => event.action);

                return (
                  <article className="artifact-row" key={record.id}>
                    <div>
                      <strong>
                        {record.jobId} · {record.status}
                      </strong>
                      <span>
                        {record.remediationLabel} · {record.errorClassLabel} · {record.actor}
                      </span>
                      <small>{record.reason}</small>
                    </div>
                    <div className="candidate-meta">
                      <Badge tone={record.status === 'replayed' ? 'positive' : 'accent'}>
                        {record.remediationKind}
                      </Badge>
                      {recordAuditActions.map((action) => (
                        <Badge key={action} tone="neutral">
                          {action}
                        </Badge>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={ShieldCheck} title="治理与审计追踪" detail={`${operationsOverview.governanceSummary.auditTraceCount} 条审计`} />
        <div className="connector-job-summary">
          <div>
            <span>待审批</span>
            <strong>{operationsOverview.governanceSummary.approvalRequiredCount}</strong>
          </div>
          <div>
            <span>保护资源</span>
            <strong>{operationsOverview.governanceSummary.protectedResources.length}</strong>
          </div>
          <div>
            <span>最近审计</span>
            <strong>{operationsOverview.governanceSummary.recentAuditTraces.length}</strong>
          </div>
        </div>
        <div className="connector-config-meta">
          {operationsOverview.governanceSummary.protectedResources.map((resource) => (
            <span key={resource}>{resource}</span>
          ))}
        </div>
        {operationsOverview.governanceSummary.recentAuditTraces.length === 0 ? (
          <p className="body-copy">暂无审计事件。审批、立项、交接、工单和知识同步动作会进入这里。</p>
        ) : (
          <div className="failure-signal-list">
            {operationsOverview.governanceSummary.recentAuditTraces.map((trace) => (
              <article className="artifact-row" key={trace.id}>
                <span>
                  {trace.action} · {trace.targetLabel} · {trace.summary}
                </span>
                <Badge tone={trace.relatedRisk === 'high' ? 'warn' : 'accent'}>{trace.actor}</Badge>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={UserCheck} title="人工审批队列" detail={`${operationsOverview.approvalQueue.length} 个待处理请求`} />
        {operationsOverview.approvalQueue.length === 0 ? (
          <p className="body-copy">当前没有等待频道管理员处理的人工审批请求。</p>
        ) : (
          <div className="connector-job-list">
            {operationsOverview.approvalQueue.map((request) => {
              const requestOutboxItem = workflowOutboxItems.find((item) => item.id === request.id);
              const relatedAgentRun = findRelatedActionAgentRun(workflowOutboxItems, requestOutboxItem);
              const relatedAgentRunLabel =
                relatedAgentRun?.status === 'blocked'
                  ? '批准后放行 Agent Run'
                  : relatedAgentRun
                    ? `Agent Run ${relatedAgentRun.status}`
                    : undefined;

              return (
                <article className="connector-job-row" key={request.id}>
                  <div className="connector-job-main">
                    <div className="connector-job-heading">
                      <div>
                        <h3>{request.summary}</h3>
                        <p>{request.operation} · {request.sourceType} · {request.createdAt}</p>
                      </div>
                      <Badge tone={request.status === 'queued' ? 'warn' : request.status === 'failed' ? 'warn' : 'accent'}>
                        {request.status}
                      </Badge>
                    </div>
                    <div className="connector-job-meta">
                      <span>请求人 {request.requestedBy}</span>
                      <span>要求角色 {request.requiredRole}</span>
                      <span>原因 {request.reason || '等待管理员确认'}</span>
                      {relatedAgentRunLabel && <span>{relatedAgentRunLabel}</span>}
                    </div>
                  </div>
                  <div className="workflow-actions connector-job-actions">
                    <button
                      className="secondary-action"
                      onClick={() => openApprovalDetail(request.id)}
                      type="button"
                    >
                      详情
                    </button>
                    <button
                      className="primary-action"
                      onClick={() => {
                        openApprovalDetail(request.id);
                        void Promise.resolve(onDecideGovernanceApproval(request.id, 'approve')).then(closeApprovalDetail);
                      }}
                      type="button"
                    >
                      批准
                    </button>
                    <button
                      className="ghost-action"
                      onClick={() => openApprovalDetail(request.id, 'reject')}
                      type="button"
                    >
                      拒绝
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Clock} title="审批历史" detail={`${operationsOverview.approvalHistory.length} 条已处理`} />
        {operationsOverview.approvalHistory.length === 0 ? (
          <p className="body-copy">暂无已处理审批。批准或拒绝后会在这里保留处理人、处理时间和原因。</p>
        ) : (
          <div className="connector-job-list">
            {operationsOverview.approvalHistory.map((approval) => (
              <article className="connector-job-row" key={approval.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{approval.summary}</h3>
                      <p>{approval.operation} · {approval.reviewedAt}</p>
                    </div>
                    <Badge tone={approval.decision === 'approved' ? 'positive' : 'warn'}>
                      {approval.decision === 'approved' ? '已批准' : '已拒绝'}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>请求人 {approval.requestedBy}</span>
                    <span>处理人 {approval.reviewedBy}</span>
                    <span>原因 {approval.rejectionReason ?? approval.reason ?? '已确认执行'}</span>
                  </div>
                </div>
                <div className="workflow-actions connector-job-actions">
                  <button className="secondary-action" onClick={() => openApprovalDetail(approval.id)} type="button">
                    详情
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Clock} title="Connector Jobs" detail={`${summary.total} 个异步作业`} />
        <div className="connector-job-summary">
          <div>
            <span>排队</span>
            <strong>{summary.queued}</strong>
          </div>
          <div>
            <span>失败</span>
            <strong>{summary.failed}</strong>
          </div>
          <div>
            <span>可重试</span>
            <strong>{summary.retryable}</strong>
          </div>
          <div>
            <span>完成</span>
            <strong>{summary.succeeded}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>{summary.blocked}</strong>
          </div>
          <div>
            <span>死信</span>
            <strong>{summary.deadLetter}</strong>
          </div>
          <div>
            <span>下次重试</span>
            <strong>{summary.nextRetryAt ?? '无'}</strong>
          </div>
        </div>
        <p className="body-copy">
          外部项目系统的推送不再是一次性按钮，而是可观察、可重试、可审计的异步作业。
        </p>
      </div>

      <div className="panel wide">
        <PanelHeader icon={RefreshCw} title="Workflow Outbox" detail={`${workflowOutboxSummary.total} 个待处理意图`} />
        <div className="connector-job-summary">
          <div>
            <span>排队</span>
            <strong>{workflowOutboxSummary.queued}</strong>
          </div>
          <div>
            <span>运行</span>
            <strong>{workflowOutboxSummary.running}</strong>
          </div>
          <div>
            <span>完成</span>
            <strong>{workflowOutboxSummary.succeeded}</strong>
          </div>
          <div>
            <span>失败</span>
            <strong>{workflowOutboxSummary.failed}</strong>
          </div>
          <div>
            <span>阻塞</span>
            <strong>{workflowOutboxSummary.blocked}</strong>
          </div>
          <div>
            <span>死信</span>
            <strong>{workflowOutboxSummary.deadLetter}</strong>
          </div>
          <div>
            <span>可重试</span>
            <strong>{workflowOutboxSummary.retryable}</strong>
          </div>
        </div>
        <div className="workflow-actions">
          <button
            className="primary-action"
            disabled={workflowOutboxSummary.queued === 0}
            onClick={onRunOutboxWorkerBatch}
            type="button"
          >
            运行 Worker 批次
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </div>
        {workflowOutboxItems.length === 0 ? (
          <p className="body-copy">暂无待执行自动化意图。批准知识素材、立项或生产工单后会进入这里。</p>
        ) : (
          <div className="connector-job-list">
            {workflowOutboxItems.map((item) => {
              const researchTaskId = workflowPayloadString(item.payload.researchTaskId);
              const playbookId = workflowPayloadString(item.payload.playbookId);
              const skillId = workflowPayloadString(item.payload.skillId);

              return (
              <article className="connector-job-row" key={item.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{item.summary}</h3>
                      <p>{item.kind} · {item.targetSystem}</p>
                    </div>
                    <Badge tone={item.status === 'succeeded' ? 'positive' : item.status === 'failed' || item.status === 'blocked' || item.status === 'dead_letter' ? 'warn' : 'accent'}>
                      {item.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>来源 {item.sourceType}</span>
                    <span>对象 {item.sourceId}</span>
                    <span>尝试 {item.attempts}/{item.maxAttempts}</span>
                    <span>创建 {item.createdAt}</span>
                    <span>更新 {item.updatedAt}</span>
                    <span>幂等键 {item.idempotencyKey}</span>
                    <span>下次重试 {item.nextAttemptAt ?? '无'}</span>
                    <span>死信时间 {item.deadLetteredAt ?? '无'}</span>
                    {item.replayedAt && <span>重放 {item.replayedAt}</span>}
                    <span>阻塞原因 {item.blockedReason?.message ?? item.lastErrorMessage ?? '无'}</span>
                    {researchTaskId && <span>调研任务 {researchTaskId}</span>}
                    {playbookId && <span>Playbook {playbookId}</span>}
                    {skillId && <span>技能 {skillId}</span>}
                  </div>
                </div>
                <div className="workflow-actions connector-job-actions">
                  <button
                    className="secondary-action"
                    disabled={item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'start')}
                    type="button"
                  >
                    运行
                  </button>
                  <button
                    className="primary-action"
                    disabled={item.status !== 'running' && item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'succeed')}
                    type="button"
                  >
                    完成
                  </button>
                  <button
                    className="ghost-action"
                    disabled={item.status !== 'running' && item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'fail', '模拟 worker 执行失败')}
                    type="button"
                  >
                    模拟失败
                  </button>
                  <button
                    className="secondary-action"
                    disabled={item.status !== 'failed' && item.status !== 'blocked' && item.status !== 'dead_letter'}
                    onClick={() =>
                      onOutboxTransition(
                        item.id,
                        'retry',
                        item.status === 'dead_letter' ? '人工重放死信任务' : undefined,
                      )
                    }
                    type="button"
                  >
                    {item.status === 'dead_letter' ? '重放' : '重试'}
                  </button>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Activity} title="Worker 执行记录" detail={`${workflowOutboxWorkerRuns.length} 个批次`} />
        {workflowOutboxWorkerRuns.length === 0 ? (
          <p className="body-copy">暂无 worker 批次记录。运行 Workflow Outbox 批次后会在这里保留逐项回执。</p>
        ) : (
          <div className="connector-job-list">
            {workflowOutboxWorkerRuns.slice(0, 4).map((run) => (
              <article className="connector-job-row" key={run.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{run.id}</h3>
                      <p>{run.triggeredBy} · {run.startedAt}</p>
                    </div>
                    <Badge tone={run.status === 'completed' ? 'positive' : run.status === 'idle' ? 'neutral' : 'warn'}>
                      {run.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>Claim {run.claimedCount ?? run.processedCount}</span>
                    <span>处理 {run.processedCount}</span>
                    <span>成功 {run.succeededCount}</span>
                    <span>失败 {run.failedCount}</span>
                    <span>阻塞 {run.blockedCount}</span>
                    <span>死信 {run.deadLetterCount ?? 0}</span>
                    <span>重试安排 {run.retryScheduledCount ?? 0}</span>
                    <span>Worker {run.workerId ?? run.triggeredBy}</span>
                    <span>心跳 {run.heartbeatAt ?? run.completedAt}</span>
                    <span>Lease {run.leaseExpiresAt ?? '无'}</span>
                    <span>队列 {run.queueDepthAtStart ?? 0} → {run.queueDepthAtEnd ?? 0}</span>
                    <span>完成 {run.completedAt}</span>
                  </div>
                  <div className="connector-job-list">
                    {run.itemResults.map((item) => (
                      <div className="artifact-row" key={`${run.id}-${item.outboxItemId}`}>
                        <span>
                          {item.kind} · {item.sourceType} · {item.idempotencyKey}
                          {item.reasonCode ? ` · ${item.reasonCode}` : ''}
                        </span>
                        <Badge tone={item.status === 'succeeded' ? 'positive' : 'warn'}>{item.status}</Badge>
                      </div>
                    ))}
                  </div>
                  <div className="connector-job-list">
                    {run.auditTrail.slice(0, 5).map((event) => (
                      <div className="artifact-row" key={event.id}>
                        <span>
                          {event.eventType} · {event.message}
                        </span>
                        <Badge>{event.actor}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={Network} title="Connector Worker 运行记录" detail={`${connectorWorkerRuns.length} 个批次`} />
        {connectorWorkerRuns.length === 0 ? (
          <p className="body-copy">暂无 connector worker 批次记录。运行 Postgres connector worker 后会在这里保留项目管理连接器的批次回执。</p>
        ) : (
          <div className="connector-job-list">
            {connectorWorkerRuns.slice(0, 4).map((run) => (
              <article className="connector-job-row" key={run.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{run.id}</h3>
                      <p>{run.workerId} · {run.startedAt}</p>
                    </div>
                    <Badge tone={run.status === 'completed' ? 'positive' : run.status === 'idle' ? 'neutral' : 'warn'}>
                      {run.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>Claim {run.claimedCount}</span>
                    <span>处理 {run.processedCount}</span>
                    <span>成功 {run.succeededCount}</span>
                    <span>失败 {run.failedCount}</span>
                    <span>阻塞 {run.blockedCount}</span>
                    <span>死信 {run.deadLetterCount}</span>
                    <span>重试安排 {run.retryScheduledCount ?? 0}</span>
                    <span>心跳 {run.heartbeatAt ?? run.completedAt}</span>
                    <span>Lease {run.leaseExpiresAt ?? '无'}</span>
                    <span>队列 {run.queueDepthAtStart ?? 0} → {run.queueDepthAtEnd ?? 0}</span>
                  </div>
                  <div className="connector-job-list">
                    {run.jobResults.slice(0, 5).map((item) => (
                      <div className="artifact-row" key={`${run.id}-${item.jobId}`}>
                        <span>
                          {item.targetSystem} · {item.requestId}
                          {item.errorCode ? ` · ${item.errorCode}` : ''}
                        </span>
                        <Badge tone={item.status === 'succeeded' ? 'positive' : item.status === 'queued' || item.status === 'running' ? 'accent' : 'warn'}>{item.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <div className="panel wide">
        <PanelHeader icon={DatabaseZap} title="后端 API 边界" detail={`${backendResourceCatalog.length} 个资源集合`} />
        <p className="body-copy">当前 localStorage snapshot 已拆成真实后端可落库的资源集合；替换为后端时优先保持这些聚合根和命令边界。</p>
        <div className="connector-config-grid">
          {backendResourceCatalog.map((resource) => (
            <article className="connector-config-card" key={resource.key}>
              <div className="connector-config-heading">
                <div>
                  <h3>{resource.collectionName}</h3>
                  <p>{resource.aggregateRoot} · {resource.writeModel}</p>
                </div>
                <Badge tone={resource.writeModel === 'append_only_audit' ? 'accent' : resource.writeModel === 'approval_required' ? 'warn' : 'neutral'}>
                  {resource.count}
                </Badge>
              </div>
              <div className="connector-config-meta">
                <span>父级 {resource.parentKey ?? 'workspace'}</span>
                <span>列表 {resource.endpoints.list}</span>
                <span>详情 {resource.endpoints.detail ?? '无'}</span>
              </div>
              <p>{resource.persistenceNote}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ShieldCheck} title="连接器配置" detail="实时推送前置条件" />
        <div className="connector-config-grid">
          {definitions.map((definition) => {
            const config = configs[definition.targetSystem];
            const readiness = readinessByTarget[definition.targetSystem];

            return (
              <article className="connector-config-card" key={definition.targetSystem}>
                <div className="connector-config-heading">
                  <div>
                    <h3>{definition.displayName}</h3>
                    <p>{definition.authMode} · {definition.defaultEndpoint}</p>
                  </div>
                  <Badge tone={readiness.status === 'ready' ? 'positive' : readiness.status === 'mock_only' ? 'accent' : 'warn'}>
                    {readiness.status}
                  </Badge>
                </div>
                <div className="connector-config-meta">
                  <span>模式 {config.mode}</span>
                  <span>启用 {config.enabled ? '是' : '否'}</span>
                  <span>缺失 {readiness.missingSecrets.join(' / ') || '无'}</span>
                  <span>校验 {config.lastValidatedAt ?? '未校验'}</span>
                </div>
                <p>{readiness.summary}</p>
                <div className="workflow-actions connector-config-actions">
                  <button
                    className="secondary-action"
                    disabled={readiness.status === 'ready'}
                    onClick={() => onMarkConfigured(definition.targetSystem)}
                    type="button"
                  >
                    标记已配置
                  </button>
                  <button
                    className="ghost-action"
                    disabled={config.mode === 'mock'}
                    onClick={() => onSetMode(definition.targetSystem, 'mock')}
                    type="button"
                  >
                    转模拟
                  </button>
                  <button className="ghost-action" onClick={() => onToggleEnabled(definition.targetSystem)} type="button">
                    {config.enabled ? '停用' : '启用'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="panel wide">
        <PanelHeader icon={ListChecks} title="作业列表" detail={statusFilter === 'all' ? '全部状态' : statusFilter} />
        <div className="segmented" role="group" aria-label="连接器作业状态筛选">
          {connectorJobStatusOptions.map((option) => (
            <button
              className={statusFilter === option.key ? 'segment active' : 'segment'}
              key={option.key}
              onClick={() => onStatusFilterChange(option.key)}
              type="button"
            >
              {option.label}
            </button>
          ))}
        </div>

        {!hasJobs && (
          <div className="empty-state">
            <strong>暂无连接器作业</strong>
            <p>先在项目交接中把交接包加入目标项目系统队列。</p>
            <button className="primary-action" onClick={onOpenPipeline} type="button">
              打开项目交接
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {hasJobs && records.length === 0 && <p className="notice-text">当前筛选下没有作业。</p>}

        {records.length > 0 && (
          <div className="connector-job-list">
            {records.map((record) => {
              const { job, request } = record;
              const readiness = readinessByTarget[job.targetSystem];
              const canRun = job.status === 'queued' && readiness.canRunLive;
              const canSimulate = job.status === 'queued' && readiness.canRunMock;
              const canRetry = job.status === 'failed' && job.retryable;
              const canReplay = job.status === 'blocked' || job.status === 'dead_letter';
              const projectName = request?.body.project.name ?? job.adapterPayloadId;
              const targetName = request?.body.displayName ?? job.targetSystem;

              return (
                <article className="connector-job-row" key={record.key}>
                  <div className="connector-job-main">
                    <div className="connector-job-heading">
                      <div>
                        <h3>{projectName}</h3>
                        <p>{targetName} · {job.idempotencyKey}</p>
                      </div>
                      <Badge tone={connectorJobTone[job.status]}>{job.status}</Badge>
                    </div>
                    <div className="connector-job-meta">
                      <span>尝试 {job.attempt}/{job.maxAttempts}</span>
                      <span>请求 {job.requestId}</span>
                      <span>更新 {job.updatedAt}</span>
                      <span>配置 {readiness.status}</span>
                      <span>下次运行 {job.nextRunAt ?? '无'}</span>
                      {job.replayedAt && <span>重放 {job.replayedAt}</span>}
                      <span>外部项目 {job.receipt?.externalProjectId ?? '待生成'}</span>
                      <span>错误 {job.lastErrorMessage ?? '无'}</span>
                    </div>
                  </div>
                  <div className="workflow-actions connector-job-actions">
                    <button className="secondary-action" disabled={!canRun} onClick={() => onRunJob(record.key)} type="button">
                      {readiness.canRunLive ? '运行' : '配置后运行'}
                    </button>
                    <button className="ghost-action" disabled={!canSimulate} onClick={() => onFailJob(record.key)} type="button">
                      模拟失败
                    </button>
                    <button className="secondary-action" disabled={!canRetry && !canReplay} onClick={() => onRetryJob(record.key)} type="button">
                      {canReplay ? '重放' : '重试'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
    {selectedApproval && (
      <aside className="ai-event-drawer approval-detail-drawer" aria-label="审批详情">
        <div className="rail-header">
          <div className="rail-title">
            <UserCheck size={20} aria-hidden="true" />
            <div>
              <strong>审批详情</strong>
              <span>{selectedApprovalIsClosed ? '已处理审批' : '待频道管理员确认'}</span>
            </div>
          </div>
          <button className="icon-button" onClick={closeApprovalDetail} type="button" aria-label="关闭审批详情">
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <section className="rail-section">
          <h2>{selectedApproval.summary}</h2>
          <StructuredList
            items={[
              ['请求人', selectedApproval.requestedBy],
              ['要求角色', selectedApproval.requiredRole],
              ['动作', selectedApproval.operation],
              ['目标对象', `${selectedApproval.targetType ?? selectedApproval.sourceType}:${selectedApproval.targetId ?? selectedApproval.id}`],
              ['创建时间', selectedApproval.createdAt],
            ]}
          />
        </section>

        {selectedApprovalHistory && (
          <section className="rail-section">
            <h2>处理结果</h2>
            <StructuredList
              items={[
                ['结果', selectedApprovalHistory.decision === 'approved' ? '已批准' : '已拒绝'],
                ['处理人', selectedApprovalHistory.reviewedBy],
                ['处理时间', selectedApprovalHistory.reviewedAt],
                ['拒绝原因', selectedApprovalHistory.rejectionReason ?? '无'],
              ]}
            />
          </section>
        )}

        {selectedApproval.sourceType === 'KnowledgeInteractionRecord' && (
          <section className="rail-section">
            <h2>知识回调上下文</h2>
            <StructuredList
              items={[
                ['知识库引用', selectedApprovalKnowledgeBaseRef ?? 'Knowledge OS'],
                ['关联机会', selectedApprovalOpportunityId ?? '未绑定'],
                ['生成信号', selectedApprovalSignalId ?? '未生成'],
                ['本体引用', selectedApprovalOntologyRefs.join('、') || '无'],
                ['来源引用', selectedApprovalSourceRefs.join('、') || '无'],
              ]}
            />
          </section>
        )}

        {selectedApproval.sourceType === 'ActionItem' && (
          <section className="rail-section">
            <h2>行动审批上下文</h2>
            <StructuredList
              items={[
                ['风险等级', workflowPayloadString(selectedApprovalPayload.riskLevel) ?? '未标注'],
                ['优先级', workflowPayloadString(selectedApprovalPayload.priority) ?? '未标注'],
                [
                  'Agent Run',
                  selectedApprovalRelatedAgentRun?.status === 'blocked'
                    ? '批准后放行 Agent Run'
                    : selectedApprovalRelatedAgentRun
                      ? `Agent Run ${selectedApprovalRelatedAgentRun.status}`
                      : '无',
                ],
              ]}
            />
          </section>
        )}

        {!selectedApprovalIsClosed && (
          <section className="rail-section">
            <h2>{approvalReviewMode === 'reject' ? '拒绝审批' : '审批处理'}</h2>
            <label className="approval-reject-field">
              <span>拒绝原因</span>
              <textarea
                aria-label="拒绝原因"
                onChange={(event) => {
                  setRejectionReason(event.target.value);
                  setRejectionError(undefined);
                }}
                placeholder="说明拒绝原因，便于请求人和 AI 后续学习"
                rows={4}
                value={rejectionReason}
              />
            </label>
            {rejectionError && <p className="notice-text">{rejectionError}</p>}
            <div className="workflow-actions approval-detail-actions">
              <button className="primary-action" onClick={() => submitApprovalDecision('approve')} type="button">
                批准并执行
              </button>
              <button className="ghost-action" onClick={() => submitApprovalDecision('reject')} type="button">
                拒绝并关闭
              </button>
            </div>
          </section>
        )}

        <section className="rail-section">
          <h2>原始请求</h2>
          <pre className="approval-payload-preview">
            {JSON.stringify(selectedApprovalRequestPayload, null, 2)}
          </pre>
        </section>
      </aside>
    )}
    </>
  );
}

function AiRail({
  selectedChannel,
  selectedIdea,
  readiness,
  qualityGate,
  auditEvents,
  eventContext,
  onClose,
  onOpenContext,
}: {
  selectedChannel: Channel;
  selectedIdea: IdeaRecord;
  readiness: ReturnType<typeof calculateReadinessScore>;
  qualityGate: ProjectQualityGate;
  auditEvents: AuditEvent[];
  eventContext: AiEventPanelContext;
  onClose: () => void;
  onOpenContext: () => void;
}) {
  return (
    <>
      <div className="rail-header">
        <div className="rail-title">
          <Bot size={20} aria-hidden="true" />
          <div>
            <strong>AI 专家同事</strong>
            <span>事件触发面板</span>
          </div>
        </div>
        <button className="icon-button" onClick={onClose} type="button" aria-label="关闭 AI 事件面板">
          <X size={17} aria-hidden="true" />
        </button>
      </div>
      <section className="rail-section">
        <h2>触发建议</h2>
        <p>{eventContext.rationale}</p>
        <div className="ai-event-context">
          <span>{eventContext.sourceLabel}</span>
          <button className="secondary-action" onClick={onOpenContext} type="button">
            {eventContext.primaryActionLabel}
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </section>
      <section className="rail-section">
        <h2>当前上下文</h2>
        <StructuredList
          items={[
            ['频道', selectedChannel.name],
            ['AI 模式', selectedChannel.aiMode],
            ['Idea', selectedIdea.title],
            ['准备度', `${readiness.overall} · ${readiness.recommendation}`],
          ]}
        />
      </section>
      <section className="rail-section">
        <h2>质量门</h2>
        <ul className="check-list">
          {qualityGate.checks.slice(0, 3).map((check) => (
            <li key={check.label}>
              {check.passed ? <CheckCircle2 size={15} aria-hidden="true" /> : <Clock size={15} aria-hidden="true" />}
              {check.label}
            </li>
          ))}
        </ul>
      </section>
      <section className="rail-section">
        <h2>审计事件</h2>
        {auditEvents.length === 0 ? (
          <p>尚无人工确认动作。</p>
        ) : (
          <div className="audit-list">
            {auditEvents.map((event) => {
              const sourceRefs = getAuditEventSourceRefs(event);

              return (
                <article className="audit-row" key={event.id}>
                  <strong>{event.action}</strong>
                  <span>{event.summary}</span>
                  {sourceRefs.length > 0 && (
                    <div className="action-origin-chain audit-source-refs" aria-label={`审计来源 ${event.id}`}>
                      {sourceRefs.slice(0, 4).map((sourceRef) => (
                        <span className="source-ref-chip" key={sourceRef}>{sourceRef}</span>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderChannelMessageContent(content: string, mentionedMembers: ChannelMember[]): ReactNode {
  if (mentionedMembers.length === 0) {
    return content;
  }

  const mentionLabels = [...new Set(mentionedMembers.map((member) => `@${member.name}`))]
    .filter(Boolean)
    .sort((left, right) => right.length - left.length);

  if (mentionLabels.length === 0) {
    return content;
  }

  const mentionNamesByLabel = new Map(mentionedMembers.map((member) => [`@${member.name}`, member.name]));
  const mentionPattern = new RegExp(`(${mentionLabels.map(escapeRegExp).join('|')})`, 'g');

  return content.split(mentionPattern).map((part, index) => {
    const mentionName = mentionNamesByLabel.get(part);
    if (!mentionName) {
      return part;
    }

    return (
      <span className="message-mention" aria-label={`提及成员：${mentionName}`} key={`${part}-${index}`}>
        {part}
      </span>
    );
  });
}

function ChannelMessageBubble({
  isExperimentItemCreated = false,
  isMarkedForLater = false,
  isSaved = false,
  isSignalMarked = false,
  message,
  mentionedMembers = [],
  onCreateDiscussion,
  onCreateCanvasBlock,
  onCreateExperimentListItem,
  onCreateThread,
  onMarkSignal,
  onOpenSummary,
  onPin,
  onReply,
  onToggleLater,
  onToggleReaction,
  onToggleSaved,
}: {
  isExperimentItemCreated?: boolean;
  isMarkedForLater?: boolean;
  isSaved?: boolean;
  isSignalMarked?: boolean;
  message: ChannelMessage;
  mentionedMembers?: ChannelMember[];
  onCreateDiscussion?: () => void;
  onCreateCanvasBlock?: () => void;
  onCreateExperimentListItem?: () => void;
  onCreateThread?: () => void;
  onMarkSignal?: () => void;
  onOpenSummary: () => void;
  onPin?: () => void;
  onReply?: () => void;
  onToggleLater?: () => void;
  onToggleReaction?: (reactionKey: string) => void;
  onToggleSaved?: () => void;
}) {
  const createdAt = new Date(message.createdAt);
  const timeLabel = createdAt.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const canOpenSummary = message.kind === 'summary_card' || message.kind === 'ai_insight';
  const likeReactionCount = message.reactionSummary?.find((reaction) => reaction.key === 'like')?.userIds.length ?? 0;
  const hasActions =
    canOpenSummary ||
    Boolean(onCreateDiscussion) ||
    Boolean(onCreateCanvasBlock) ||
    Boolean(onCreateExperimentListItem) ||
    Boolean(onCreateThread) ||
    Boolean(onMarkSignal) ||
    Boolean(onPin) ||
    Boolean(onReply) ||
    Boolean(onToggleLater) ||
    Boolean(onToggleReaction) ||
    Boolean(onToggleSaved);

  return (
    <article
      aria-label={`频道消息：${message.content}`}
      className={message.authorKind === 'ai' ? 'message ai' : 'message'}
      role="article"
    >
      <div className={message.authorKind === 'ai' ? 'avatar ai-avatar' : 'avatar'}>{message.authorName.slice(0, 1)}</div>
      <div className="message-body">
        <div className="message-meta">
          <strong>{message.authorName}</strong>
          <span>{message.authorRole} · {timeLabel}</span>
          {message.kind !== 'message' && <Badge tone={message.authorKind === 'ai' ? 'accent' : 'neutral'}>{message.kind}</Badge>}
        </div>
        {message.replyToMessageId && (
          <div className="message-reply-preview" aria-label="引用消息">
            <strong>引用 {message.replyToAuthorName ?? '原消息'}</strong>
            {message.replyToContentPreview && <span>{message.replyToContentPreview}</span>}
          </div>
        )}
        {message.sharedPost && (
          <div className="message-shared-post" aria-label="分享帖子">
            <div>
              <Badge tone="accent">{message.sharedPost.sourceLabel ?? '分享'}</Badge>
              <strong>{message.sharedPost.title}</strong>
            </div>
            {message.sharedPost.url && (
              <a href={message.sharedPost.url} rel="noreferrer" target="_blank">
                {message.sharedPost.url}
              </a>
            )}
          </div>
        )}
        <p className="message-content">{renderChannelMessageContent(message.content, mentionedMembers)}</p>
        {hasActions && (
          <div className="message-actions">
            {canOpenSummary && (
              <button className="ghost-action" onClick={onOpenSummary} type="button">
                打开每日洞察
              </button>
            )}
            {onReply && (
              <button className="ghost-action" onClick={onReply} type="button">
                引用
              </button>
            )}
            {onCreateThread && (
              <button className="message-suite-action" onClick={onCreateThread} type="button">
                创建线程
              </button>
            )}
            {onCreateDiscussion && (
              <button className="message-suite-action" onClick={onCreateDiscussion} type="button">
                创建讨论
              </button>
            )}
            {onCreateCanvasBlock && (
              <button className="message-suite-action" onClick={onCreateCanvasBlock} type="button">
                写入文档
              </button>
            )}
            {onCreateExperimentListItem && (
              <button
                className={isExperimentItemCreated ? 'ghost-action extracted' : 'message-suite-action'}
                disabled={isExperimentItemCreated}
                onClick={onCreateExperimentListItem}
                type="button"
              >
                {isExperimentItemCreated ? '已加入全部 List' : '加入 List'}
              </button>
            )}
            {onPin && (
              <button className="message-suite-action" onClick={onPin} type="button">
                置顶
              </button>
            )}
            {onToggleReaction && (
              <button
                aria-label={`消息点赞，当前 ${likeReactionCount}`}
                className="message-reaction-action"
                onClick={() => onToggleReaction('like')}
                type="button"
              >
                {`赞 ${likeReactionCount}`}
              </button>
            )}
            {onToggleSaved && (
              <button
                className={isSaved ? 'ghost-action extracted' : 'message-suite-action'}
                onClick={onToggleSaved}
                type="button"
              >
                {isSaved ? '已收藏' : '收藏'}
              </button>
            )}
            {onToggleLater && (
              <button
                className={isMarkedForLater ? 'ghost-action extracted' : 'message-suite-action'}
                onClick={onToggleLater}
                type="button"
              >
                {isMarkedForLater ? '已稍后处理' : '稍后处理'}
              </button>
            )}
            {onMarkSignal && (
              <button
                className={isSignalMarked ? 'ghost-action extracted' : 'ghost-action'}
                disabled={isSignalMarked}
                onClick={onMarkSignal}
                type="button"
              >
                {isSignalMarked ? '已标记信号' : '标记为信号'}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function MetricBars({ dimensions }: { dimensions: ReturnType<typeof calculateReadinessScore>['dimensions'] }) {
  const rows = [
    ['证据强度', dimensions.evidenceStrength],
    ['假设可信度', dimensions.assumptionConfidence],
    ['指标清晰度', dimensions.metricClarity],
    ['风险识别', dimensions.riskReadiness],
    ['知识覆盖', dimensions.knowledgeCoverage],
    ['范围清晰', dimensions.scopeClarity],
  ] as const;

  return (
    <div className="metric-bars">
      {rows.map(([label, value]) => (
        <div className="metric-row" key={label}>
          <div>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
          <meter max="100" min="0" value={value} />
        </div>
      ))}
    </div>
  );
}

export default App;
