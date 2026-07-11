import { Fragment, useMemo, useReducer, useState, type CSSProperties, type ChangeEvent, type ReactNode } from 'react';
import {
  buildProjectInitiationBrief,
  buildProjectManagementScenarioModel,
  calculateProjectPriorityScore,
  createDemoProjectPriorityItems,
  defaultProjectPriorityWeights,
  getProjectPriorityModel,
  orderProjectPriorityEntriesForFocus,
  projectManagementScenarioTabs,
  projectPriorityModels,
  rankProjectPriorityItems,
  reviewProjectInitiationBrief,
  shouldShowProjectLifecycleSpineForScenario,
  updateProjectPriorityItem,
  WEIGHTED_MODEL_VALUE_DRIVERS,
  type ProjectInitiationBriefSection,
  type ProjectInitiationBriefSectionKey,
  type ProjectManagementScenarioKey,
  type ProjectPriorityFieldDefinition,
  type ProjectPriorityFieldKey,
  type ProjectPriorityItem,
  type ProjectPriorityModelId,
  type ProjectPriorityWeights,
  type RankedProjectPriorityItem,
} from '../domain/projectPriority';
import {
  buildDefaultProjectBrdDocument,
  buildProjectOverview,
  createProjectInitiationSnapshot,
  type ProjectChannelStage,
  type ProjectInitiationSnapshot,
  type ProjectOverviewInput,
  type ProjectPriorityGrade,
  type ProjectResourcePressure,
  type ProjectRiskLevel,
} from '../domain/projectChannelGovernance';
import {
  buildInitiationBrdDraftFromFeasibility,
  deriveFeasibilityAssessment,
  type FeasibilitySubject,
} from '../domain/feasibilityAssessmentModel';
import {
  feasibilityGateStatusLabel,
  resolveFeasibilityGateStatus,
  summarizeFeasibilityGate,
  type FeasibilityGateDecision,
} from '../domain/feasibilityGateModel';
import { buildProjectManagementActionPackets } from '../domain/projectManagementActionPackets';
import {
  persistProjectManagementDarkPreference,
  readProjectManagementDarkPreference,
} from '../domain/projectManagementDarkThemePreference';
import { buildProjectManagementAgentQueue } from '../domain/projectManagementAgentQueue';
import {
  buildProjectManagementAutomationPreview,
  type ProjectManagementAutomationRule,
} from '../domain/projectManagementAutomation';
import { buildProjectManagementCommitteeActionReceipts } from '../domain/projectManagementCommitteeActionReceipts';
import { buildProjectManagementCommitteeClosureEvidence } from '../domain/projectManagementCommitteeClosureEvidence';
import { buildProjectManagementCommitteeEscalationPlan } from '../domain/projectManagementCommitteeEscalationPlan';
import { buildProjectManagementCommitteeFollowThrough } from '../domain/projectManagementCommitteeFollowThrough';
import { buildProjectManagementCommitteeMeeting } from '../domain/projectManagementCommitteeMeeting';
import { validateProjectManagementExternalMapping } from '../domain/projectManagementExternalMapping';
import { buildProjectManagementGovernanceCadence } from '../domain/projectManagementGovernanceCadence';
import { buildPortfolioHealthDimensions } from '../domain/portfolioHealthModel';
import {
  buildStrategyBetRollup,
  summarizeStrategyBetRollup,
} from '../domain/strategyBetRollupModel';
import {
  countProjectsLinkedToBet,
  linkProjectToBet,
  selectProjectsLinkedToBet,
} from '../domain/projectStrategyLinkModel';
import {
  buildProjectManagementLifecycleProjection,
  type ProjectManagementLifecycleProjectFact,
} from '../domain/projectManagementLifecycleProjection';
import { buildProjectManagementOperationalExport } from '../domain/projectManagementOperationalExport';
import type { ProjectLifecycleStage } from '../domain/projectLifecycleEvents';
import {
  createStrategyStatement,
  deriveStrategyBets,
  summarizeStrategyCoverage,
} from '../domain/strategyDecompositionModel';
import { projectSnapshotOpportunitiesForStrategy } from '../domain/strategyDecompositionSelectors';
import { deriveRoadmap, summarizeRoadmap } from '../domain/strategyRoadmapModel';
import {
  deriveExecutionMonitor,
  EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT,
  summarizeExecutionMonitor,
} from '../domain/executionMonitorModel';
import { deriveDataAnalysis } from '../domain/dataAnalysisModel';
import {
  deriveWinBattleAchievements,
  summarizeWinBattleAchievements,
  type WinBattleBetDescriptor,
  type WinBattleProjectAchievement,
} from '../domain/winBattleAchievementModel';
import { buildWinBattleDemoProjects } from '../domain/winBattleDemoFixture';
import { deriveIterationProposals, summarizeIterations } from '../domain/iterationModel';
import { ideas as demoIdeaRecords } from '../domain/sampleData';
import type {
  ChannelList,
  ChannelListItem,
  ChannelMessage,
  FeasibilityAssessment,
  FeasibilityRecommendation,
  FeasibilitySubjectKind,
  IdeaRecord,
  IterationProposal,
  IterationProposalKind,
  Opportunity,
  ProjectExecutionHealth,
  ProjectExecutionHealthStatus,
  ProjectManagementTargetSystem,
  StrategyBet,
  StrategyBetStatus,
} from '../domain/types';
import type { ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';
import { ProjectRetrospectiveAcceptanceQueueBoard } from './project-management/ProjectRetrospectiveAcceptanceQueueBoard';
import { buildProjectRetrospectiveAcceptanceQueue } from './projectRetrospectiveAcceptanceQueueModel';
import { buildProjectRetrospectiveLearningImpactPacket } from './projectRetrospectiveLearningImpactPacketModel';
import { buildProjectTrackingDeliveryExecutionPacket } from './projectTrackingDeliveryExecutionPacketModel';
import { ProjectAutomationCenter } from './project-management/ProjectAutomationCenter';
import { ProjectExternalMappingPanel } from './project-management/ProjectExternalMappingPanel';
import { ProjectGovernanceCadenceBoard } from './project-management/ProjectGovernanceCadenceBoard';
import { ProjectCommitteeMeetingBoard } from './project-management/ProjectCommitteeMeetingBoard';
import { ProjectCommitteeFollowThroughBoard } from './project-management/ProjectCommitteeFollowThroughBoard';
import { ProjectCommitteeActionReceiptBoard } from './project-management/ProjectCommitteeActionReceiptBoard';
import { ProjectCommitteeEscalationPlanBoard } from './project-management/ProjectCommitteeEscalationPlanBoard';
import { ProjectCommitteeClosureEvidenceBoard } from './project-management/ProjectCommitteeClosureEvidenceBoard';
import {
  buildProjectResourceCapacityModel,
  type ProjectResourceAllocation,
} from '../domain/projectResourceCapacity';
import {
  buildProjectTeamResourceMatrix,
  type ProjectTeamAllocation,
} from '../domain/projectTeamResourceMatrix';
import {
  buildProjectTrackingKanban,
  buildProjectTrackingTimeline,
  projectTrackingStageLabel,
} from '../domain/projectTrackingBoardViews';
import { buildProjectTrackingAttentionGroups } from '../domain/projectTrackingAttentionGroups';
import { GanttChart } from './gantt/GanttChart';
import { RoadmapLanes } from './RoadmapLanes';
import {
  ROADMAP_GANTT_LEGEND,
  ROADMAP_GANTT_TONE_COLORS,
  buildRoadmapGanttModel,
} from '../domain/strategyRoadmapGanttModel';
import { ProjectResourcePlanner } from './project-management/ProjectResourcePlanner';
import {
  buildProjectManagementSavedViews,
  type ProjectManagementSavedView,
} from '../domain/projectManagementSavedViews';
import { ProjectSavedViewBar } from './project-management/ProjectSavedViewBar';
import {
  aiInsightStagesByScenario,
  insightToneLabel,
  projectInspectorSections,
  projectLifecycleStageLabelByStage,
  projectManagementCommitteeReceiptCheckNow,
  projectManagementLifecycleProjectionNow,
  projectResourcePressureLabelByLevel,
  projectRiskLabelByLevel,
  projectStageLabelByStage,
  projectStatusDistributionPalette,
  resolveProjectChannelHandle,
  resolveProjectChannelId,
  reviewLabelByStatus,
  statusLabelByStatus,
  type ProjectInspectorSectionKey,
} from '../domain/projectPriorityDisplayModel';
import {
  buildProjectLifecycleSpineFilterSummary,
  countProjectLifecycleSpineStageProjects,
  matchesProjectLifecycleSpineFilter,
  projectLifecycleSpineStages,
  resolveProjectLifecycleSpineNodeStates,
  toggleProjectLifecycleSpineFilter,
  type ProjectLifecycleSpineStageKey,
} from '../domain/projectPrioritySpineFilterModel';
import {
  formatEvaluationBreakdown,
  formatEvaluationValue,
  formatInputValue,
  formatScore,
  getCommitteeCalibrationValue,
  getCommitteeScore,
  getDefaultInputsForModel,
} from '../domain/projectPriorityCommitteeScoreModel';
import {
  buildInitiationVersionChain,
  buildProjectInitiationTask,
  buildReviewDiscussionFollowUp,
  buildReviewDiscussionMissingReviewerLabel,
  createInitiationSnapshotFromPriorityItem,
  createPriorityItemFromInitiationSnapshot,
  formatReviewVoteSummary,
  getInitiationSnapshotReviewStatus,
  getProjectInitiationRevisionConfirmationLabel,
  getReviewVoteDecision,
  getSnapshotStatusFromReviewStatus,
  initiationSnapshotReviewStatusLabel,
  type ProjectInitiationReviewDiscussionSignal,
  type ProjectInitiationSnapshotReviewStatus,
} from '../domain/projectPriorityInitiationReviewModel';
import {
  buildProjectPriorityReviewDrawerComments,
  buildProjectPriorityReviewDrawerScoreDetail,
  buildProjectPriorityReviewDrawerVoteSummary,
  initialProjectPriorityReviewDrawerState,
  reduceProjectPriorityReviewDrawer,
} from '../domain/projectPriorityReviewDrawerModel';
import { ProjectReviewVoteDrawer } from './project-management/ProjectReviewVoteDrawer';
import { ProjectQuadrantChart } from './project-management/ProjectQuadrantChart';
import { buildProjectQuadrantChartModel } from '../domain/projectQuadrantChartModel';
import {
  buildOverviewRiskDetails,
  resolveOverviewGrade,
  resolveOverviewProgress,
  resolveOverviewProgressFromInitiationStatus,
  resolveOverviewResourcePressure,
  resolveOverviewResourcePressureFromInitiationSnapshot,
  resolveOverviewRiskLevel,
  resolveOverviewRiskLevelFromInitiationStatus,
  resolveOverviewRiskStars,
  resolveOverviewStage,
  resolveOverviewStageFromInitiationStatus,
} from '../domain/projectPriorityOverviewModel';
import {
  buildLatestProjectEffectRecapByTitle,
  buildLatestProjectEffectRecapConfirmationByTitle,
  buildLatestProjectKnowledgeProposalByTitle,
  buildLatestProjectKnowledgeProposalConfirmationByTitle,
  buildLatestProjectKnowledgeReturnConfirmationByTitle,
  buildLatestProjectLearningArchiveByTitle,
  buildLatestProjectLearningArchiveConfirmationByTitle,
  buildLatestProjectOntoCoreReturnRequestByTitle,
  buildLatestProjectRetrospectiveNoteByTitle,
} from '../domain/projectPriorityMessageModel';
import {
  buildProjectTrackingCommandModel,
  buildProjectTrackingEffectRecapDraft,
  buildProjectTrackingReviewContext,
  buildProjectTrackingRiskDiscussionDraft,
  buildProjectTrackingSyncDraft,
  deriveProjectTrackingMetrics,
  deriveRequirementListProgress,
  getProjectTrackingNextAction,
  isPlaceholderProjectEffectSummary,
  type ProjectTrackingFollowUpAction,
  type ProjectTrackingItem,
  type ProjectTrackingSyncDraft,
} from '../domain/projectPriorityTrackingModel';
import {
  buildOntoCoreReturnRequestDraft,
  buildProjectEffectRecapFollowUpDraft,
  buildProjectKnowledgeProposalDraft,
  buildProjectKnowledgeProposalFollowUpDraft,
  buildProjectKnowledgeReturnFollowUpDraft,
  buildProjectLearningArchiveDraft,
  buildProjectLearningArchiveFollowUpDraft,
  buildProjectRetrospectiveAcceptanceModel,
  buildProjectRetrospectiveAcceptanceQueueInput,
  buildProjectRetrospectiveDocumentSources,
  buildProjectRetrospectiveFrameworkSuggestions,
  buildProjectRetrospectiveMaterialPacket,
  buildProjectRetrospectiveNoteDraft,
  buildProjectRetrospectiveViewItems,
  getProjectRetrospectiveRecommendedEntryLabel,
  type ProjectEffectRecapFollowUpDraft,
  type ProjectKnowledgeProposalDraft,
  type ProjectKnowledgeProposalFollowUpDraft,
  type ProjectKnowledgeReturnFollowUpDraft,
  type ProjectLearningArchiveDraft,
  type ProjectLearningArchiveFollowUpDraft,
  type ProjectOntoCoreReturnRequestDraft,
  type ProjectRetrospectiveNoteDraft,
  type ProjectRetrospectiveViewItem,
} from '../domain/projectPriorityRetrospectiveModel';
import {
  buildProjectPriorityAnnouncementDraft,
  buildProjectPriorityReceiptFollowUpDraft,
  buildProjectPrioritySyncCoordinationDraft,
  buildProjectPrioritySyncReceipts,
  type ProjectPriorityAnnouncementDraft,
  type ProjectPriorityPublishHistoryItem,
} from '../domain/projectPrioritySyncModel';
import {
  buildProjectRetrospectiveGuidedFlow,
  projectRetrospectiveConfidenceBandLabel,
} from '../domain/projectRetrospectiveGuidedFlowModel';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import type { DocumentAgentBusinessContext } from '../domain/documentAgentBusinessContext';
import {
  deriveScenarioAdviceSources,
  type ScenarioAdviceInput,
  type ScenarioAdviceSource,
} from '../domain/scenarioAdvice';
import { useProjectScenarioAdvice, type ScenarioAdviceState } from './useProjectScenarioAdvice';

export type { ProjectInitiationReviewDiscussionSignal } from '../domain/projectPriorityInitiationReviewModel';
export type {
  ProjectEffectRecapFollowUpDraft,
  ProjectKnowledgeProposalDraft,
  ProjectKnowledgeProposalFollowUpDraft,
  ProjectKnowledgeReturnFollowUpDraft,
  ProjectLearningArchiveDraft,
  ProjectLearningArchiveFollowUpDraft,
  ProjectOntoCoreReturnRequestDraft,
  ProjectRetrospectiveNoteDraft,
} from '../domain/projectPriorityRetrospectiveModel';
export type { ProjectPriorityAnnouncementDraft } from '../domain/projectPrioritySyncModel';
export type { ProjectTrackingSyncDraft } from '../domain/projectPriorityTrackingModel';

interface ProjectPriorityWorkbenchProps {
  allChannelMessages?: ChannelMessage[];
  channelId: string;
  channelName: string;
  onDraftProjectPriorityAnnouncement?: (draft: ProjectPriorityAnnouncementDraft) => void;
  onDraftProjectTrackingSync?: (draft: ProjectTrackingSyncDraft) => void;
  onDraftProjectRetrospectiveNote?: (draft: ProjectRetrospectiveNoteDraft) => void;
  onDraftProjectKnowledgeProposal?: (draft: ProjectKnowledgeProposalDraft) => void;
  onDraftProjectKnowledgeProposalFollowUp?: (draft: ProjectKnowledgeProposalFollowUpDraft) => void;
  onDraftProjectEffectRecapFollowUp?: (draft: ProjectEffectRecapFollowUpDraft) => void;
  onDraftProjectKnowledgeReturnFollowUp?: (draft: ProjectKnowledgeReturnFollowUpDraft) => void;
  onDraftProjectLearningArchive?: (draft: ProjectLearningArchiveDraft) => void;
  onDraftProjectLearningArchiveFollowUp?: (draft: ProjectLearningArchiveFollowUpDraft) => void;
  onDraftOntoCoreReturnRequest?: (draft: ProjectOntoCoreReturnRequestDraft) => void;
  onOpenInitiationReviewDiscussion?: (snapshot: ProjectInitiationSnapshot) => void;
  onOpenProjectChannel?: (channelId: string, tab?: ChannelWorkspaceTabKey) => void;
  onCastReviewVote?: (snapshot: ProjectInitiationSnapshot, optionLabel: string) => void;
  onRecordSubmittedInitiationDecision?: (
    snapshot: ProjectInitiationSnapshot,
    decision: 'approved' | 'revision_requested',
  ) => void;
  submittedInitiationReviewSignals?: Record<string, ProjectInitiationReviewDiscussionSignal>;
  onUpsertSubmittedInitiation?: (snapshot: ProjectInitiationSnapshot) => void;
  projectChannelListItems?: ChannelListItem[];
  projectChannelLists?: ChannelList[];
  /**
   * 战略层实时机会（由 App 快照 opportunityRows 经 AppChannelsRoute → ChannelsView 注入）。
   * 战略拆解 / 覆盖摘要 / 可行性 / 路线图 均以此为数据源；为空数组（或未注入）时回退到 demo 机会集，
   * 保留 demo 故事与既有测试 / 截图。
   */
  strategyLiveOpportunities?: Opportunity[];
  /**
   * 战略层实时想法（由 App 快照 ideaRows 经 AppChannelsRoute → ChannelsView 注入）。
   * 为空数组（或未注入）时回退到 demo 想法集（sampleData ideas），保留 demo 故事与既有测试 / 截图。
   */
  strategyLiveIdeas?: IdeaRecord[];
  selectedModelId: ProjectPriorityModelId;
  /** ⑤：就近在「优先级管理」场景切换评分框架时回调（与频道治理面板共用 App 的同一状态）。 */
  onSelectedModelIdChange?: (modelId: ProjectPriorityModelId) => void;
  submittedInitiations?: ProjectInitiationSnapshot[];
  activeScenario?: ProjectManagementScenarioKey;
  showScenarioTabs?: boolean;
  onScenarioChange?: (scenario: ProjectManagementScenarioKey) => void;
  // F3：与 activeScenario 同款「受控/非受控」写法，让选中的项目可从 App 提升，
  // 从而跨越 ChannelsView（以 channel.id 为 key）的重挂而不丢失。
  selectedProjectId?: string;
  onSelectedProjectIdChange?: (projectId: string) => void;
  /**
   * 战略层「AI 建议」命令 API（复用文档 Agent 的同一后端命令客户端 generateScenarioAdvice）。
   * 缺省 / 未配置真实模型时，各场景的「AI 建议」优雅回退到本地规则建议（诚实标注「原型模式」）。
   */
  scenarioAdviceApi?: Pick<CognitiveOsBackendCommandApi, 'generateScenarioAdvice'>;
  /** G3 业务上下文回喂包（优先级/证据/OntoCore/复盘）；有值时随「AI 建议」请求发给真实模型。 */
  businessContext?: DocumentAgentBusinessContext;
}

type ProjectTrackingViewFilter = 'all' | 'externalJira' | 'highRisk' | 'internalList' | 'needsEffect';
// #10：项目跟进的子节点视图——概览(协调) / 看板(阶段) / 时间线 / 资源(团队×项目二维表) / 列表(在管项目)。
type ProjectTrackingTabKey = 'overview' | 'kanban' | 'timeline' | 'resource' | 'list';
type ProjectOverviewSavedViewFilter = ProjectManagementSavedView['filterKey'];
type ProjectExecutionSystemKey = 'external' | 'internalList' | 'jira';

const projectExecutionSystemMappingValuesByKey: Record<ProjectExecutionSystemKey, Record<string, string | undefined>> = {
  external: {
    documentUrl: 'feishu_document_url',
    owner: 'owner',
    spaceId: 'signalhub_project_space',
  },
  internalList: {
    documentUrl: 'requirement_doc_url',
    key: 'list_key',
    owner: 'owner',
    status: 'status',
    title: 'title',
  },
  jira: {
    epicLink: 'customfield_10014',
    owner: 'assignee',
    sourceId: 'customfield_12001',
  },
};

const resolveProjectExecutionTargetSystem = (
  executionSystem: ProjectExecutionSystemKey,
): ProjectManagementTargetSystem =>
  executionSystem === 'jira' ? 'jira' : executionSystem === 'external' ? 'feishu' : 'generic';

type ProjectOverviewActionRadarGroup = {
  items: Array<{
    detail: string;
    label: string;
    value: string;
  }>;
  label: string;
  scenario: ProjectManagementScenarioKey;
  summary: string;
  tone: 'critical' | 'info' | 'success' | 'warning';
};

type ProjectPriorityMeetingGroupKey = 'calibration' | 'history' | 'publish';

type BusinessPlanExtraBlock = {
  id: string;
  title: string;
  value: string;
};

// F10 数据来源（诚实记录）：战略拆解需要「自底向上」的机会/想法作为关联对象。真实的 Opportunity /
// IdeaRecord 现已从 App 层（useAppSnapshotState.opportunityRows / ideaRows → AppChannelsRoute →
// ChannelsView → 工作台 strategyLiveOpportunities / strategyLiveIdeas props）串接进来，作为战略层的首选数据源。
// 下面这组「与既有 demo 项目主题同源」的演示机会集 + sampleData 的 demo 想法（ideas）保留为 FALLBACK：
// 仅当注入的实时数组为空（或未注入，如既有单测 / 截图直接渲染工作台）时才启用，以保留 demo 故事与既有测试。
// 领域模型 strategyDecompositionModel 不变——这是数据源 / prop 串接改动，非模型改动。
const STRATEGY_DECOMPOSITION_DEMO_NOW = '2026-07-05T00:00:00.000Z';
const STRATEGY_DECOMPOSITION_DEMO_PERIOD = '2026 Q3';
const STRATEGY_DECOMPOSITION_DEMO_STATEMENT =
  '做强自营收车履约效率，提升门店销售转化，建立数据协同网络支撑复盘，沉淀行业化 ROI 证明材料支撑预算审批';

const makeStrategyDemoOpportunity = (
  overrides: Partial<Opportunity> & Pick<Opportunity, 'id' | 'title' | 'summary' | 'businessImpact'>,
): Opportunity => ({
  status: 'triaged',
  ownerRole: '频道管理员',
  channelIds: ['channel-project-management'],
  signalIds: [],
  sourceRefs: [],
  evidenceRefs: [],
  ontologyRefs: [],
  relatedIdeaIds: [],
  hypothesisIds: [],
  knowledgeInteractionIds: [],
  heatScore: 60,
  evidenceStrength: 0.6,
  knowledgeSupport: 0.6,
  riskLevel: 'L1',
  createdAt: STRATEGY_DECOMPOSITION_DEMO_NOW,
  updatedAt: STRATEGY_DECOMPOSITION_DEMO_NOW,
  ...overrides,
});

const strategyDecompositionDemoOpportunities: Opportunity[] = [
  makeStrategyDemoOpportunity({
    id: 'opp-owned-car-fulfillment',
    title: '自营收车高价值车源履约机会',
    summary: '收车线索响应慢，需要按车源价值处理',
    businessImpact: 82,
    heatScore: 88,
  }),
  makeStrategyDemoOpportunity({
    id: 'opp-owned-car-pricing',
    title: '自营收车估价一致性机会',
    summary: '估价口径不一致影响收车履约效率',
    businessImpact: 63,
    heatScore: 66,
  }),
  makeStrategyDemoOpportunity({
    id: 'opp-store-sales-conversion',
    title: '门店销售转化提升机会',
    summary: '门店销售转化率低迷，缺少统一跟进',
    businessImpact: 74,
    heatScore: 72,
  }),
  makeStrategyDemoOpportunity({
    id: 'opp-data-network-metric',
    title: '数据协同网络口径机会',
    summary: '复盘取数困难，缺少统一事件口径',
    businessImpact: 68,
    heatScore: 61,
  }),
  makeStrategyDemoOpportunity({
    id: 'opp-budget-roi',
    title: '中型客户预算审批 ROI 证明机会',
    summary: '客户 champion 缺少内部审批材料',
    businessImpact: 71,
    heatScore: 70,
  }),
  makeStrategyDemoOpportunity({
    id: 'opp-loyalty-orphan',
    title: '会员复购忠诚度机会',
    summary: '会员复购率下滑，缺乏运营抓手',
    businessImpact: 55,
    heatScore: 52,
  }),
];

const strategyDecompositionDemoIdeas: IdeaRecord[] = demoIdeaRecords;

const strategyBetStatusLabel: Record<StrategyBetStatus, string> = {
  committed: '必赢',
  parked: '暂缓',
  proposed: '候选',
};

// 可行性评估门（F11 · 立项前）。数据来源（诚实记录）：候选与 S1 战略拆解同源——由固定战略语句派生的
// 必赢战役（已承诺战役候选）+ effectiveStrategyIdeas 的想法（已验证想法候选），关联机会取
// effectiveStrategyOpportunities（实时机会 / 想法优先，空时回退 demo），因此注入实时数据后候选自动继承。
// 无需改动纯领域模型 feasibilityAssessmentModel。
// go → 生成立项 BRD 草案：把四维评估经既有 buildInitiationBrdDraftFromFeasibility →
// buildDefaultProjectBrdDocument → createProjectInitiationSnapshot 落成真实立项快照，并走与画布/优先级
// 提交同一条持久化通道 onUpsertSubmittedInitiation（→ App 的 projectInitiationSnapshots → 立项审核池）。
// 已知缺口（诚实记录）：候选尚未绑定各自的专属项目频道，故已承诺战役候选的快照 projectChannelId 落在
// 当前项目管理频道；后续切片补齐候选 → 专属频道后即可去掉该兜底。
const FEASIBILITY_DRAFT_ACTOR_ID = 'member-project-management-admin';

const feasibilitySubjectKindLabel: Record<FeasibilitySubjectKind, string> = {
  idea: '已验证想法',
  strategy_bet: '已承诺战役',
  opportunity: '机会',
};

const feasibilityRecommendationLabel: Record<FeasibilityRecommendation, string> = {
  go: '建议立项',
  hold: '暂缓',
  no_go: '不建议',
};

const feasibilityDimensionOrder: Array<{ key: keyof FeasibilityAssessment['dimensions']; label: string }> = [
  { key: 'market', label: '市场' },
  { key: 'tech', label: '技术' },
  { key: 'resource', label: '资源' },
  { key: 'risk', label: '风险' },
];

// 可行性闸门看板：按 go / hold / no-go 建议把候选归入 建议立项 / 暂缓 / 不建议 三闸列。
const feasibilityGateColumns: Array<{ key: FeasibilityRecommendation; label: string }> = [
  { key: 'go', label: '建议立项' },
  { key: 'hold', label: '暂缓' },
  { key: 'no_go', label: '不建议' },
];

// 四维评分条着色分档：≥70 达标（绿）/ 50-69 中等（蓝）/ <50 偏低（琥珀），与卡片综合结论对齐。
const feasibilityDimensionTier = (score: number): 'hi' | 'md' | 'lo' =>
  score >= 70 ? 'hi' : score >= 50 ? 'md' : 'lo';

// 立项管理「就绪度闸门 + 证据清单」：八项立项证据（与 describeMissingProjectFields 的 key 对齐，作为「还差什么」的权威判据）。
// 缺失时给一句可执行的补齐指引；已具备时预览当前内容。纯 UI 常量，不改判据。
const INTAKE_READINESS_FIELDS: Array<{ key: string; hint: string; preview: (item: ProjectPriorityItem) => string }> = [
  { hint: '补市场机会与量级（≥30 字，含来源）', key: '市场机会', preview: (item) => item.marketOpportunity ?? '' },
  { hint: '补 5+ 目标用户访谈 / 可用性证据', key: '用户调研', preview: (item) => item.userResearch ?? '' },
  { hint: '固定当前数据基线与可度量口径（含数字）', key: '当前数据分析', preview: (item) => item.currentDataAnalysis ?? '' },
  { hint: '把问题讲清（≥20 字）', key: '问题定义', preview: (item) => item.problem },
  { hint: '目标写成可度量指标（含数字）', key: '目标指标', preview: (item) => item.goal },
  {
    hint: '列出可验证的核心假设',
    key: '核心假设',
    preview: (item) => item.assumptions.filter((assumption) => assumption.trim().length > 0).join('；'),
  },
  { hint: '完成标准写成可度量口径（含数字）', key: '完成标准', preview: (item) => item.completionCriteria },
  { hint: '从讨论 / Canvas / List / 调研补证据引用', key: '证据引用', preview: (item) => item.evidenceRefs.join('、') },
];

// 项目总览「承接必赢战役」列：demo 项目与必赢战役主题同源时的默认承接关系（按标题匹配当前派生的战役）。
// 仅当项目未显式关联战役时作为默认生效，可被人工「关联战役」覆盖改写；让战略→组合的落地/缺口在组合表一眼可见。
const OVERVIEW_DEFAULT_PROJECT_BET_TITLES: Record<string, string> = {
  自营收车: '做强自营收车履约效率',
  门店销售: '提升门店销售转化',
  DCN: '建立数据协同网络支撑复盘',
};

// 项目总览组合表切面：把原先并列的「风险 / 资源」两张条形图并入同一张表的可切换视角（分布沿用状态分布图）。
type ProjectOverviewFacetKey = 'risk' | 'resource' | 'progress' | 'distribution';
const projectOverviewFacets: Array<{ key: ProjectOverviewFacetKey; label: string }> = [
  { key: 'distribution', label: '分布' },
  { key: 'risk', label: '风险' },
  { key: 'resource', label: '资源' },
  { key: 'progress', label: '进度' },
];

const executionHealthStatusLabel: Record<ProjectExecutionHealthStatus, string> = {
  on_track: '按节奏',
  at_risk: '偏离风险',
  blocked: '受阻',
};

const winBattleAssumptionLabel: Record<'validated' | 'invalidated' | 'pending', string> = {
  validated: '已验证',
  invalidated: '已证伪',
  pending: '待验证',
};

const iterationKindLabel: Record<IterationProposalKind, string> = {
  adjust_bet: '调整战役',
  spawn_idea: '复制打法',
  escalate_risk: '升级风险',
  archive_learning: '归档复盘',
};

interface FeasibilityCandidate {
  subject: FeasibilitySubject;
  assessment: FeasibilityAssessment;
}

interface ProjectDetailRailProps {
  ariaLabel: string;
  className: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  channelHandle?: string;
  headerActions?: ReactNode;
  onClose?: () => void;
  closeAriaLabel?: string;
  children: ReactNode;
}

// F5：统一“点选一行 → 右侧详情栏”的呈现骨架。各子视图（项目总览 / 项目跟进 / 项目复盘）
// 的详情内容天然不同，但容器、标题头（眉标 + 标题 + 频道 handle）与「关闭详情」关闭件
// 应当保持一致，避免同一手势在不同视图里得到外观各异的详情、破坏跨视图的肌肉记忆。
function ProjectDetailRail({
  ariaLabel,
  className,
  eyebrow,
  title,
  channelHandle,
  headerActions,
  onClose,
  closeAriaLabel,
  children,
}: ProjectDetailRailProps) {
  const hasActions = Boolean(headerActions) || Boolean(onClose);

  return (
    <aside aria-label={ariaLabel} className={`project-detail-rail ${className}`} data-testid="project-detail-rail">
      <header className="project-detail-rail-heading">
        <div className="project-detail-rail-heading-main">
          {eyebrow != null ? <span className="project-detail-rail-eyebrow">{eyebrow}</span> : null}
          <h3>{title}</h3>
          {channelHandle ? (
            <small
              className="project-priority-channel-handle project-detail-rail-handle"
              title={`项目频道：# ${channelHandle}`}
            >
              {`# ${channelHandle}`}
            </small>
          ) : null}
        </div>
        {hasActions ? (
          <div className="project-detail-rail-heading-actions">
            {headerActions}
            {onClose ? (
              <button
                aria-label={closeAriaLabel}
                className="project-detail-rail-close secondary-action compact"
                onClick={onClose}
                type="button"
              >
                关闭详情
              </button>
            ) : null}
          </div>
        ) : null}
      </header>
      {children}
    </aside>
  );
}

/**
 * 战略层「AI 建议」的共用展示件（战略拆解 / 可行性 / 迭代 三场景一致，放在各自 ProjectDetailRail 内）。
 * 附加在确定性结论之上的咨询层：确定性模型输出仍是主内容，这里只展示补充建议 + 诚实的来源标签
 * （真实模型 vs 原型模式本地规则）。未请求时只显示按钮，保留缺省行为。
 */
function ScenarioAdvicePanel({
  onDismiss,
  onRequest,
  sources = [],
  state,
  testId,
}: {
  onDismiss: () => void;
  onRequest: () => void;
  sources?: ScenarioAdviceSource[];
  state?: ScenarioAdviceState;
  testId: string;
}) {
  const status = state?.status;
  const buttonLabel = status === 'generating' ? '生成中…' : status === 'ready' ? '重新生成 AI 建议' : '获取 AI 建议';
  const adviceLines =
    status === 'ready' && state?.advice ? state.advice.split('\n').filter((line) => line.trim().length > 0) : [];

  return (
    <section aria-label="AI 建议" className="project-scenario-advice" data-testid={testId}>
      <div className="project-scenario-advice-head">
        <span className="project-scenario-advice-eyebrow">AI 建议</span>
        <button
          className="secondary-action compact"
          disabled={status === 'generating'}
          onClick={onRequest}
          type="button"
        >
          {buttonLabel}
        </button>
        {status === 'ready' ? (
          <button className="secondary-action compact" onClick={onDismiss} type="button">
            收起
          </button>
        ) : null}
      </div>
      {status === 'generating' ? (
        <p className="project-scenario-advice-status">正在基于确定性结论生成补充建议…</p>
      ) : null}
      {status === 'ready' && state ? (
        <div className="project-scenario-advice-body">
          <p
            className={`project-scenario-advice-source ${state.source === 'model' ? 'is-model' : 'is-local'}`}
            data-source={state.source}
          >
            {state.sourceLabel}
          </p>
          {adviceLines.map((line, index) => (
            <p className="project-scenario-advice-line" key={`${testId}-advice-line-${index}`}>
              {line}
            </p>
          ))}
          {sources.length > 0 ? (
            <div
              aria-label="AI 建议溯源引用"
              className="project-scenario-advice-sources"
              data-testid={`${testId}-sources`}
            >
              <span className="project-scenario-advice-sources-eyebrow">
                溯源引用 · 建议依据的确定性结论（{sources.length}）
              </span>
              <ul>
                {sources.map((source, index) => (
                  <li key={`${testId}-source-${index}`}>
                    <strong>{source.title}</strong>
                    {source.metrics.length > 0 ? <span>{source.metrics.join(' · ')}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
      <p className="project-scenario-advice-hint">
        AI 建议是对上方确定性结论的补充咨询层，主内容仍以模型结论为准。
      </p>
    </section>
  );
}

/** 详情指标卡语气：待办/缺口/高风险=需关注(critical/warning)，已完成=positive，其余中性。
 *  让「哪些要跟进 / 要关注」在一堆指标里一眼可辨。 */
function trackingTileTone(label: string, value: string): 'critical' | 'warning' | 'positive' | 'neutral' {
  const v = (value ?? '').trim();
  if (/需协调|优先|高风险/.test(v)) return 'critical';
  if (label === '风险星级' && Number.parseInt(v, 10) >= 4) return 'critical';
  if (/待补充|待填写|待补链接|待补证|未到达|待确认|待频道确认/.test(v)) return 'warning';
  if ((label === '逾期需求' || label.includes('缺口')) && Number.parseInt(v, 10) > 0) return 'warning';
  if (/^已|可同步|建议生成|接近完成|本期完成|已验收|有上下文/.test(v)) return 'positive';
  return 'neutral';
}

export function ProjectPriorityWorkbench({
  activeScenario: controlledActiveScenario,
  allChannelMessages = [],
  channelId,
  onDraftProjectPriorityAnnouncement,
  onDraftProjectTrackingSync,
  onDraftProjectRetrospectiveNote,
  onDraftProjectKnowledgeProposal,
  onDraftProjectKnowledgeProposalFollowUp,
  onDraftProjectEffectRecapFollowUp,
  onDraftProjectKnowledgeReturnFollowUp,
  onDraftProjectLearningArchive,
  onDraftProjectLearningArchiveFollowUp,
  onDraftOntoCoreReturnRequest,
  onOpenInitiationReviewDiscussion,
  onOpenProjectChannel,
  onCastReviewVote,
  onRecordSubmittedInitiationDecision,
  submittedInitiationReviewSignals = {},
  onUpsertSubmittedInitiation,
  projectChannelListItems = [],
  projectChannelLists = [],
  strategyLiveOpportunities = [],
  strategyLiveIdeas = [],
  onScenarioChange,
  selectedProjectId: controlledSelectedProjectId,
  onSelectedProjectIdChange,
  selectedModelId,
  onSelectedModelIdChange,
  showScenarioTabs = true,
  submittedInitiations = [],
  scenarioAdviceApi,
  businessContext,
}: ProjectPriorityWorkbenchProps) {
  const isProjectManagementChannel = channelId === 'channel-project-management';
  // 战略层「AI 建议」：三场景（战略拆解 / 可行性 / 迭代）共用的按场景状态机。
  // 未注入 scenarioAdviceApi / 未配置真实模型时优雅回退到本地规则建议（诚实标注「原型模式」）。
  const { adviceByScenario, dismissScenarioAdvice, requestScenarioAdvice } = useProjectScenarioAdvice({
    scenarioAdviceApi,
  });
  const [items, setItems] = useState<ProjectPriorityItem[]>(() => createDemoProjectPriorityItems(channelId));
  // 项目 → 战略/必赢战役 的关联覆盖（单一事实源，覆盖任意项目：本地新建、demo、以及晋升自立项快照的项目）。
  const [projectStrategyLinkOverrides, setProjectStrategyLinkOverrides] = useState<
    Record<string, { linkedBetId?: string; linkedStrategyId?: string }>
  >({});
  const [uncontrolledSelectedProjectId, setUncontrolledSelectedProjectId] = useState(
    () => createDemoProjectPriorityItems(channelId)[0].id,
  );
  // F3：与 activeScenario 同款受控/非受控。App 可从外部提升该选择，使其跨越 ChannelsView 重挂存活。
  const selectedProjectId = controlledSelectedProjectId ?? uncontrolledSelectedProjectId;
  // F2：项目跟进 / 项目总览 的详情是否被手动收起。默认收起（等价于旧的“未选中”态），
  // 一旦用户选中任意项目（selectProject）即展开，从而让选择在五个子视图之间自动带过来。
  const [isTrackingDetailDismissed, setIsTrackingDetailDismissed] = useState(true);
  const [isMonitoringDetailDismissed, setIsMonitoringDetailDismissed] = useState(true);
  const [isAnalysisDetailDismissed, setIsAnalysisDetailDismissed] = useState(true);
  const [selectedWinBattleProjectId, setSelectedWinBattleProjectId] = useState<string | undefined>(undefined);
  const [isIterationDetailDismissed, setIsIterationDetailDismissed] = useState(true);
  const [selectedIterationProposalId, setSelectedIterationProposalId] = useState<string | undefined>(undefined);
  const [projectTrackingViewFilter, setProjectTrackingViewFilter] = useState<ProjectTrackingViewFilter>('all');
  const [projectOverviewSavedViewFilter, setProjectOverviewSavedViewFilter] =
    useState<ProjectOverviewSavedViewFilter>('all');
  // ⑩：迭代提案同一份数据的列表(分诊，默认) ↔ 表格(批量扫描)视图，与执行监控同款开关。
  const [iterationView, setIterationView] = useState<'list' | 'table'>('list');
  // ⑦：项目跟进同一份数据的表格(批量扫描，默认——保留既有密表) ↔ 列表(窄屏分诊卡)视图。
  const [projectTrackingView, setProjectTrackingView] = useState<'list' | 'table'>('table');
  // #10：项目跟进重设计——把原先一条长滚动的板块拆成子节点 tab（列表默认，PMO 的在管项目工作视图）。
  const [projectTrackingTab, setProjectTrackingTab] = useState<ProjectTrackingTabKey>('list');
  // 项目跟进详情抽屉：Linear 主从式（左属性栏 + 右主内容）。繁杂门禁/交付/健康指标默认收进「更多」，
  // 主视图只保留重点：推荐动作 + 进展 + 需关注 + 风险/效果表单，符合「不摊大饼、突出重点」。
  const [showAllTrackingMetrics, setShowAllTrackingMetrics] = useState(false);
  // #10：资源（团队视角）二维表的选定周期，默认最近一周；可选周期由排期数据派生。
  const [projectTrackingResourcePeriod, setProjectTrackingResourcePeriod] = useState<string>('2026-W28');
  // ④⑤⑧：优先级表排序视图——「排名」（委员会权威名次）↔「Focus」（Linear 式「现在最该动手」：就绪优先）。
  const [priorityFocusView, setPriorityFocusView] = useState(false);
  // 生命周期动线 / AI 组合洞察：默认展开（不丢默认可见性），用户可自行收起；
  // 跟进（handoff）页内容优先——默认收成细条把项目跟进内容顶到首屏（见下方按场景折算）。
  // null = 未手动切换（跟随场景默认），true/false = 用户显式覆盖。
  const [lifecycleSpineOverride, setLifecycleSpineOverride] = useState<boolean | null>(null);
  const [aiInsightsOverride, setAiInsightsOverride] = useState<boolean | null>(null);
  // P2 折叠式精简：优先级右栏详情**默认展开**（评分编辑等功能常在），用户可收起换整宽排名表。
  const [isInspectorExpanded, setIsInspectorExpanded] = useState(true);
  // 深色主题：opt-in 开关，仅作用于本工作台容器（data-theme="dark"），偏好存 localStorage。
  const [isWorkbenchDark, setIsWorkbenchDark] = useState<boolean>(() =>
    readProjectManagementDarkPreference(),
  );
  const handleToggleWorkbenchDark = () => {
    setIsWorkbenchDark((current) => {
      const next = !current;
      persistProjectManagementDarkPreference(next);
      return next;
    });
  };
  // ⑤：「加权评分」框架的可编辑权重（场景本地态）。非加权模型忽略权重，故对其它框架无影响；
  // 缺省等权（全 1），与不传权重时行为一致。权重进入统一的 rankedItems，排名表和矩阵随之一起变。
  const [priorityWeights, setPriorityWeights] = useState<ProjectPriorityWeights>(() =>
    defaultProjectPriorityWeights('weighted'),
  );
  const [uncontrolledActiveScenario, setUncontrolledActiveScenario] = useState<ProjectManagementScenarioKey>(() =>
    isProjectManagementChannel ? 'overview' : 'priority',
  );
  const activeScenario = controlledActiveScenario ?? uncontrolledActiveScenario;
  // 内容优先：跟进（handoff）页把通用生命周期动线 / AI 组合洞察默认收成细条，
  // 把「项目跟进」本身的内容顶到首屏（去掉顶部大留白）；其他场景默认展开不变。
  // 用户一旦手动切换（override 非 null）则按用户意图，不再跟随场景默认。
  const isContentFirstScenario = activeScenario === 'handoff';
  const isLifecycleSpineExpanded = lifecycleSpineOverride ?? !isContentFirstScenario;
  const isAiInsightsExpanded = aiInsightsOverride ?? !isContentFirstScenario;
  const [isOverviewDetailDismissed, setIsOverviewDetailDismissed] = useState(true);
  // #5：项目总览默认只答「组合健康 + 现在该关注谁」；PMO 雷达 / 治理节奏 / 会前议程等一大批治理看板
  // 收进这个默认折叠、按需展开的「治理与运营工具」抽屉，避免把整屏铺平成一堆并列长条。
  const [isOverviewGovernanceExpanded, setIsOverviewGovernanceExpanded] = useState(false);
  // 组合表切面：把原先「风险 / 资源」两张条形图并进同一张表的可切换视角（风险切面默认，最可操作）。
  const [overviewFacet, setOverviewFacet] = useState<ProjectOverviewFacetKey>('risk');
  // 立项详情：过程目标 / 里程碑 / BRD 质量 / 决策信息汇总 收进默认折叠的「立项材料明细」抽屉，突出就绪闸门 + 证据清单。
  const [isIntakeMaterialExpanded, setIsIntakeMaterialExpanded] = useState(false);
  // F2：仅用于「项目总览里没有对应优先级项（例如尚未通过评审的立项快照）」的兜底展示。
  // 有对应优先级项时统一以 selectedProjectId 派生总览频道；选中真实项目会清空该兜底。
  const [selectedOverviewFallbackChannelId, setSelectedOverviewFallbackChannelId] = useState<string | undefined>();
  // F2：统一选择入口——所有“选中某个项目”的动作都走这里，写入统一的 selectedProjectId，
  // 并展开各子视图详情、清空总览兜底，从而在 优先级/立项/跟进/总览/矩阵 间共享同一选择。
  const selectProject = (projectId: string) => {
    // 同 activeScenario：受控时也同步维护非受控态，并把变化冒泡给 App（F3）。
    setUncontrolledSelectedProjectId(projectId);
    onSelectedProjectIdChange?.(projectId);
    setIsTrackingDetailDismissed(false);
    setIsOverviewDetailDismissed(false);
    setSelectedOverviewFallbackChannelId(undefined);
  };
  const [activeInspectorSection, setActiveInspectorSection] = useState<ProjectInspectorSectionKey>('overview');
  // 战略拆解（top-down）：可编辑的战略语句、选中的必赢战役、以及用户对战役状态的本地覆盖。
  const [strategyStatementDraft, setStrategyStatementDraft] = useState(STRATEGY_DECOMPOSITION_DEMO_STATEMENT);
  const [selectedStrategyBetId, setSelectedStrategyBetId] = useState<string | undefined>();
  const [strategyBetStatusOverrides, setStrategyBetStatusOverrides] = useState<Record<string, StrategyBetStatus>>({});
  // 战略语句默认收成一行（内容优先），点「编辑战略」展开输入框。
  const [isStrategyStatementEditing, setIsStrategyStatementEditing] = useState(false);
  // 路线图（排期）：选中的路线图战役（用于共享详情栏 F5）。
  const [selectedRoadmapBetId, setSelectedRoadmapBetId] = useState<string | undefined>();
  // 路线图视图：季度泳道（可改期编辑）↔ 甘特·周（日历时间轴 + 依赖连线，只读概览）。
  const [roadmapView, setRoadmapView] = useState<'lanes' | 'gantt'>('lanes');
  // ②：人工改期覆盖（betId → 目标周期）。就近在泳道上把战役改到别的周期；破坏依赖顺序时该战役转红。
  const [roadmapPeriodOverrides, setRoadmapPeriodOverrides] = useState<Record<string, string>>({});
  // 可行性评估门（F11）：选中的候选，以及已生成立项 BRD 草案的候选 → 快照 id 映射（避免重复播种）。
  const [selectedFeasibilityCandidateId, setSelectedFeasibilityCandidateId] = useState<string | undefined>();
  const [feasibilityBrdDraftStatusById, setFeasibilityBrdDraftStatusById] = useState<Record<string, string>>({});
  // P2-③：显式 stage-gate——评审人对每个候选记录的人工闸门决策（通过门/暂缓/否决），独立于 AI 建议。
  const [feasibilityGateDecisions, setFeasibilityGateDecisions] = useState<Record<string, FeasibilityGateDecision>>({});
  const [activeBriefSection, setActiveBriefSection] = useState<ProjectInitiationBriefSectionKey>('marketOpportunity');
  const [isBusinessPlanWindowOpen, setIsBusinessPlanWindowOpen] = useState(false);
  const [activeBusinessPlanExtraBlockId, setActiveBusinessPlanExtraBlockId] = useState<string | undefined>();
  const [businessPlanExtraBlocksByProjectId, setBusinessPlanExtraBlocksByProjectId] = useState<
    Record<string, BusinessPlanExtraBlock[]>
  >({});
  const [trackingEffectSummaryByProjectId, setTrackingEffectSummaryByProjectId] = useState<Record<string, string>>({});
  const [trackingEffectLinkByProjectId, setTrackingEffectLinkByProjectId] = useState<Record<string, string>>({});
  const [trackingOwnerRiskNoteByProjectId, setTrackingOwnerRiskNoteByProjectId] = useState<Record<string, string>>({});
  const [savedTrackingRiskNoteByProjectId, setSavedTrackingRiskNoteByProjectId] = useState<Record<string, string>>({});
  const [selectedExecutionSystem, setSelectedExecutionSystem] = useState<ProjectExecutionSystemKey>('internalList');
  const [priorityPublishHistory, setPriorityPublishHistory] = useState<ProjectPriorityPublishHistoryItem[]>([]);
  const [expandedPriorityPacketProjectId, setExpandedPriorityPacketProjectId] = useState<string | undefined>();
  const [spineStageFilter, setSpineStageFilter] = useState<ProjectLifecycleSpineStageKey | undefined>();
  const [reviewDrawerState, dispatchReviewDrawer] = useReducer(
    reduceProjectPriorityReviewDrawer,
    initialProjectPriorityReviewDrawerState,
  );
  const [expandedPriorityMeetingGroups, setExpandedPriorityMeetingGroups] = useState<
    Partial<Record<ProjectPriorityMeetingGroupKey, boolean>>
  >({});
  const [receiptFollowUpStatusByProjectChannelId, setReceiptFollowUpStatusByProjectChannelId] = useState<
    Record<string, string>
  >({});
  const [trackingNextActionStatusByProjectId, setTrackingNextActionStatusByProjectId] = useState<Record<string, string>>({});
  const [retrospectiveNextActionStatusByProjectId, setRetrospectiveNextActionStatusByProjectId] =
    useState<Record<string, string>>({});
  const [reviewPoolSubmissionById, setReviewPoolSubmissionById] = useState<Record<string, boolean>>({});
  const [localSubmittedInitiations, setLocalSubmittedInitiations] = useState<ProjectInitiationSnapshot[]>([]);
  const [submittedInitiationReviewStatusById, setSubmittedInitiationReviewStatusById] = useState<
    Record<string, ProjectInitiationSnapshotReviewStatus>
  >({});
  const [createCounter, setCreateCounter] = useState(1);
  const allSubmittedInitiations = useMemo(() => {
    const snapshotsById = new Map<string, ProjectInitiationSnapshot>();

    for (const snapshot of [...submittedInitiations, ...localSubmittedInitiations]) {
      snapshotsById.set(snapshot.id, snapshot);
    }

    return Array.from(snapshotsById.values());
  }, [localSubmittedInitiations, submittedInitiations]);
  const priorityItems = useMemo(() => {
    const existingProjectKeys = new Set(
      items.flatMap((item) => [item.channelId, resolveProjectChannelId(item), item.title]),
    );
    const approvedSnapshotItems = allSubmittedInitiations
      .filter(
        (snapshot) =>
          getInitiationSnapshotReviewStatus(
            snapshot,
            submittedInitiationReviewStatusById,
            submittedInitiationReviewSignals,
          ) === 'approved',
      )
      .filter((snapshot) => !existingProjectKeys.has(snapshot.projectChannelId) && !existingProjectKeys.has(snapshot.projectTitle))
      .map((snapshot) => createPriorityItemFromInitiationSnapshot(snapshot, selectedModelId));

    // 应用项目 → 战略/战役关联覆盖（覆盖优先于项目自带的 linkedBetId，支持事后改关联与解除关联）。
    return [...items, ...approvedSnapshotItems].map((item) => {
      const override = projectStrategyLinkOverrides[item.id];
      return override
        ? { ...item, linkedBetId: override.linkedBetId, linkedStrategyId: override.linkedStrategyId }
        : item;
    });
  }, [
    allSubmittedInitiations,
    items,
    projectStrategyLinkOverrides,
    selectedModelId,
    submittedInitiationReviewSignals,
    submittedInitiationReviewStatusById,
  ]);
  // ⑤：权重只对加权模型生效（其它框架忽略）；进入这一个 rankedItems，让排名表、矩阵、总览/跟进的
  // 排名交叉引用（F9 口径）全都用同一份加权结果，保持一致。
  const activePriorityWeights = selectedModelId === 'weighted' ? priorityWeights : undefined;
  const rankedItems = useMemo(
    () => rankProjectPriorityItems(priorityItems, selectedModelId, activePriorityWeights),
    [priorityItems, selectedModelId, activePriorityWeights],
  );
  const projectQuadrantChartModel = useMemo(
    () => buildProjectQuadrantChartModel(rankedItems, selectedModelId),
    [rankedItems, selectedModelId],
  );
  const scenarioModel = useMemo(
    () => buildProjectManagementScenarioModel(priorityItems, selectedModelId),
    [priorityItems, selectedModelId],
  );
  // 战略拆解派生（全部来自纯领域模型 strategyDecompositionModel，可判定、可重放）。
  // 数据源（诚实记录）：优先用 App 快照注入的实时机会 / 想法（strategyLiveOpportunities /
  // strategyLiveIdeas，源自 useAppSnapshotState 的 opportunityRows / ideaRows），使战略层反映真实工作区数据。
  // 兜底：任一实时数组为空（或未注入，如既有单测 / 截图直接渲染工作台时）即回退到对应的 demo 集
  // （strategyDecompositionDemoOpportunities / strategyDecompositionDemoIdeas），保留 demo 故事与既有测试。
  // 两侧独立兜底：不因某一侧为空而丢弃另一侧的实时数据。
  // 机会经 projectSnapshotOpportunitiesForStrategy 归一化：App 快照的实时机会 businessImpact 走 0–1 区间，
  // 而战略 / 可行性模型按 0–100 解读，故先把 0–1 放大到 0–100（demo 机会已是 0–100，原样透传），
  // 使实时机会能被领域模型正确消费——这是数据形状适配，非领域模型改动。
  const effectiveStrategyOpportunities = useMemo(
    () =>
      projectSnapshotOpportunitiesForStrategy(
        strategyLiveOpportunities.length > 0 ? strategyLiveOpportunities : strategyDecompositionDemoOpportunities,
      ),
    [strategyLiveOpportunities],
  );
  const effectiveStrategyIdeas = useMemo(
    () => (strategyLiveIdeas.length > 0 ? strategyLiveIdeas : strategyDecompositionDemoIdeas),
    [strategyLiveIdeas],
  );
  const strategyStatement = useMemo(
    () =>
      createStrategyStatement({
        period: STRATEGY_DECOMPOSITION_DEMO_PERIOD,
        statement: strategyStatementDraft,
        now: STRATEGY_DECOMPOSITION_DEMO_NOW,
      }),
    [strategyStatementDraft],
  );
  const strategyBets = useMemo(
    () =>
      deriveStrategyBets({
        strategy: strategyStatement,
        opportunities: effectiveStrategyOpportunities,
        ideas: effectiveStrategyIdeas,
        now: STRATEGY_DECOMPOSITION_DEMO_NOW,
      }),
    [strategyStatement, effectiveStrategyOpportunities, effectiveStrategyIdeas],
  );
  const strategyCoverage = useMemo(
    () => summarizeStrategyCoverage(strategyBets, effectiveStrategyOpportunities),
    [strategyBets, effectiveStrategyOpportunities],
  );
  // 总览「承接必赢战役」：把主题同源的 demo 项目挂到对应战役（仅当项目未显式关联时生效）。这一份带默认承接的
  // 项目列表同时喂给组合表列与「必赢战役覆盖」的项目计数，保证列与 roll-up 口径一致（F9）。
  const priorityItemsWithBetLinks = useMemo(() => {
    const betByTitle = new Map(strategyBets.map((bet) => [bet.title, bet]));
    return priorityItems.map((item) => {
      if (item.linkedBetId) {
        return item;
      }
      const defaultBetTitle = OVERVIEW_DEFAULT_PROJECT_BET_TITLES[item.title];
      const defaultBet = defaultBetTitle ? betByTitle.get(defaultBetTitle) : undefined;
      return defaultBet ? { ...item, linkedBetId: defaultBet.id, linkedStrategyId: defaultBet.strategyId } : item;
    });
  }, [priorityItems, strategyBets]);
  const overviewBetByChannelId = useMemo(() => {
    const betById = new Map(strategyBets.map((bet) => [bet.id, bet]));
    const map = new Map<string, StrategyBet>();
    for (const item of priorityItemsWithBetLinks) {
      const channelId = resolveProjectChannelId(item);
      if (channelId && item.linkedBetId && !map.has(channelId)) {
        const bet = betById.get(item.linkedBetId);
        if (bet) {
          map.set(channelId, bet);
        }
      }
    }
    return map;
  }, [priorityItemsWithBetLinks, strategyBets]);
  const strategyOpportunityById = useMemo(
    () => new Map(effectiveStrategyOpportunities.map((opportunity) => [opportunity.id, opportunity])),
    [effectiveStrategyOpportunities],
  );
  const strategyIdeaById = useMemo(
    () => new Map(effectiveStrategyIdeas.map((idea) => [idea.id, idea])),
    [effectiveStrategyIdeas],
  );
  const selectedStrategyBet = useMemo(
    () => strategyBets.find((bet) => bet.id === selectedStrategyBetId),
    [strategyBets, selectedStrategyBetId],
  );
  const resolveStrategyBetStatus = (betId: string, derivedStatus: StrategyBetStatus): StrategyBetStatus =>
    strategyBetStatusOverrides[betId] ?? derivedStatus;
  // 路线图排期（F12）：把 S1 战略拆解派生的同一批必赢战役经纯领域模型 deriveRoadmap 排进季度泳道并推导依赖。
  // 数据来源（诚实记录）：战役由固定战略语句 + effectiveStrategyOpportunities / effectiveStrategyIdeas 派生
  //（实时机会 / 想法优先，空时回退 demo），因此路线图排的正是战略拆解页展示的那批战役——注入实时数据后自动继承。
  // committed/parked 是战略页的本地覆盖，路线图按派生快照（对齐分 / 覆盖 / 状态）确定排期，保持可判定、可重放。
  const roadmapItems = useMemo(
    () =>
      deriveRoadmap({
        bets: strategyBets,
        now: STRATEGY_DECOMPOSITION_DEMO_NOW,
        periodOverrides: roadmapPeriodOverrides,
      }),
    [strategyBets, roadmapPeriodOverrides],
  );
  const roadmapSummary = useMemo(() => summarizeRoadmap(roadmapItems), [roadmapItems]);
  const roadmapItemByBetId = useMemo(
    () => new Map(roadmapItems.map((item) => [item.betId, item])),
    [roadmapItems],
  );
  const strategyBetById = useMemo(() => new Map(strategyBets.map((bet) => [bet.id, bet])), [strategyBets]);
  const roadmapLanes = useMemo(
    () =>
      roadmapSummary.periods.map((entry) => ({
        period: entry.period,
        count: entry.count,
        items: roadmapItems.filter((item) => item.period === entry.period),
      })),
    [roadmapItems, roadmapSummary],
  );
  const selectedRoadmapItem = useMemo(
    () => roadmapItems.find((item) => item.betId === selectedRoadmapBetId),
    [roadmapItems, selectedRoadmapBetId],
  );
  // 可行性候选（F11）：已承诺战役（来自战略拆解派生的必赢战役）+ 已验证想法（demo 想法），
  // 每个候选经纯领域模型 deriveFeasibilityAssessment 折算成四维评估（可判定、可重放）。
  const feasibilityCandidates = useMemo<FeasibilityCandidate[]>(() => {
    const betCandidates = strategyBets.map<FeasibilityCandidate>((bet) => {
      const subject: FeasibilitySubject = {
        id: bet.id,
        kind: 'strategy_bet',
        title: bet.title,
        summary: bet.objective,
        channelId,
      };

      return {
        subject,
        assessment: deriveFeasibilityAssessment({
          subject,
          linkedOpportunities: bet.linkedOpportunityIds
            .map((opportunityId) => strategyOpportunityById.get(opportunityId))
            .filter((opportunity): opportunity is Opportunity => Boolean(opportunity)),
          linkedIdeas: bet.linkedIdeaIds
            .map((ideaId) => strategyIdeaById.get(ideaId))
            .filter((idea): idea is IdeaRecord => Boolean(idea)),
          now: STRATEGY_DECOMPOSITION_DEMO_NOW,
        }),
      };
    });

    const ideaCandidates = effectiveStrategyIdeas.map<FeasibilityCandidate>((idea) => {
      const subject: FeasibilitySubject = {
        id: idea.id,
        kind: 'idea',
        title: idea.title,
        summary: idea.summary,
        channelId: idea.sourceChannelId,
      };

      return {
        subject,
        assessment: deriveFeasibilityAssessment({
          subject,
          linkedOpportunities: effectiveStrategyOpportunities.filter((opportunity) =>
            opportunity.relatedIdeaIds.includes(idea.id),
          ),
          linkedIdeas: [idea],
          now: STRATEGY_DECOMPOSITION_DEMO_NOW,
        }),
      };
    });

    return [...betCandidates, ...ideaCandidates];
  }, [channelId, effectiveStrategyIdeas, effectiveStrategyOpportunities, strategyBets, strategyIdeaById, strategyOpportunityById]);
  const selectedFeasibilityCandidate = useMemo(
    () => feasibilityCandidates.find((candidate) => candidate.subject.id === selectedFeasibilityCandidateId),
    [feasibilityCandidates, selectedFeasibilityCandidateId],
  );
  const overviewItems = useMemo(
    () => {
      const rankedOverviewItems = rankedItems.map((entry) => ({
        executionMode: 'signalhub_basic' as const,
        grade: resolveOverviewGrade(entry.rank),
        progressPercent: resolveOverviewProgress(entry.item, entry.review.status),
        projectChannelId: resolveProjectChannelId(entry.item),
        resourcePressure: resolveOverviewResourcePressure(entry.score.effortAxis),
        riskLevel: resolveOverviewRiskLevel(entry.item, entry.review.status),
        stage: resolveOverviewStage(entry.item, entry.review.status),
        title: entry.item.title,
      }));
      const rankedProjectChannelIds = new Set(rankedOverviewItems.map((project) => project.projectChannelId));
      const submittedOverviewItems = allSubmittedInitiations
        .filter((snapshot) => !rankedProjectChannelIds.has(snapshot.projectChannelId))
        .map((snapshot) => {
          const reviewStatus = getInitiationSnapshotReviewStatus(
            snapshot,
            submittedInitiationReviewStatusById,
            submittedInitiationReviewSignals,
          );

          return {
            executionMode: 'signalhub_basic' as const,
            grade: 'B' as ProjectPriorityGrade,
            progressPercent: resolveOverviewProgressFromInitiationStatus(reviewStatus),
            projectChannelId: snapshot.projectChannelId,
            resourcePressure: resolveOverviewResourcePressureFromInitiationSnapshot(snapshot),
            riskLevel: resolveOverviewRiskLevelFromInitiationStatus(reviewStatus),
            stage: resolveOverviewStageFromInitiationStatus(reviewStatus),
            title: snapshot.projectTitle,
          };
        });

      return [...rankedOverviewItems, ...submittedOverviewItems];
    },
    [allSubmittedInitiations, rankedItems, submittedInitiationReviewSignals, submittedInitiationReviewStatusById],
  );
  const projectOverview = useMemo(() => buildProjectOverview(overviewItems), [overviewItems]);
  // F9：优先级管理是「排序」的唯一真相来源。这里从与优先级视图完全相同的 rankedItems 派生
  // 「频道 → 权威 rank」映射（不另行计算排序），供项目总览交叉引用其规范优先级排名。
  const priorityRankByChannelId = useMemo(() => {
    const rankByChannelId: Record<string, number> = {};
    for (const entry of rankedItems) {
      const channelId = resolveProjectChannelId(entry.item);
      if (channelId && !(channelId in rankByChannelId)) {
        rankByChannelId[channelId] = entry.rank;
      }
    }
    return rankByChannelId;
  }, [rankedItems]);
  const projectTrackingItems = useMemo(
    () => {
      const rankedTrackingItems = rankedItems
        .filter((entry) => entry.item.status === 'approved')
        .map((entry) => {
          const projectChannelId = resolveProjectChannelId(entry.item);
          return deriveProjectTrackingMetrics(
            entry.item,
            entry.score,
            entry.review,
            deriveRequirementListProgress(projectChannelId, projectChannelLists, projectChannelListItems),
          );
        });
      const rankedTrackingChannelIds = new Set(rankedTrackingItems.map((item) => item.channelId));
      const approvedSnapshotTrackingItems = allSubmittedInitiations
        .filter(
          (snapshot) =>
            getInitiationSnapshotReviewStatus(
              snapshot,
              submittedInitiationReviewStatusById,
              submittedInitiationReviewSignals,
            ) === 'approved',
        )
        .filter((snapshot) => !rankedTrackingChannelIds.has(snapshot.projectChannelId))
        .map((snapshot) => {
          const item = createPriorityItemFromInitiationSnapshot(snapshot, selectedModelId);
          const projectChannelId = resolveProjectChannelId(item);
          return deriveProjectTrackingMetrics(
            item,
            calculateProjectPriorityScore(item, selectedModelId),
            reviewProjectInitiationBrief(item),
            deriveRequirementListProgress(projectChannelId, projectChannelLists, projectChannelListItems),
          );
        });

      return [...rankedTrackingItems, ...approvedSnapshotTrackingItems];
    },
    [
      allSubmittedInitiations,
      projectChannelListItems,
      projectChannelLists,
      rankedItems,
      selectedModelId,
      submittedInitiationReviewSignals,
      submittedInitiationReviewStatusById,
    ],
  );
  // #10：原「执行工作台」（ProjectExecutionWorkbench）列表已从项目跟进移除——其执行工作项信息与新的
  // 看板/时间线视图、执行监控健康列表重复。执行真相仍由项目频道或外部系统维护。
  const projectResourceAllocations = useMemo(
    (): ProjectResourceAllocation[] =>
      projectTrackingItems.flatMap((project, index) => {
        const isProtectedProject = index === 0;
        const memberId = index % 2 === 0 ? 'member-dev-a' : 'member-dev-b';
        const memberName = index % 2 === 0 ? '研发 A' : '研发 B';

        return [
          {
            allocationPercent: isProtectedProject ? 60 : project.riskStars >= 4 ? 55 : 40,
            memberId,
            memberName,
            projectGrade: isProtectedProject ? 'S' : project.riskStars >= 4 ? 'A' : 'B',
            projectId: project.id,
            projectTitle: project.title,
            role: '开发负责人',
            week: '2026-W28',
          },
          {
            allocationPercent: project.requirementProgress < 60 ? 35 : 20,
            memberId: project.owner,
            memberName: project.owner,
            projectGrade: isProtectedProject ? 'S' : project.riskStars >= 4 ? 'A' : 'B',
            projectId: project.id,
            projectTitle: project.title,
            role: '项目 Owner',
            week: '2026-W28',
          },
        ];
      }),
    [projectTrackingItems],
  );
  const projectResourceCapacityModel = useMemo(
    () =>
      buildProjectResourceCapacityModel({
        allocations: projectResourceAllocations,
        capacityPercent: 100,
      }),
    [projectResourceAllocations],
  );
  // #10 资源（团队视角）：从在管项目确定性推导「团队 × 项目 × 周期」示例排期（非伪造 AI，标注为示例）。
  // 团队 id 稳定复用于多个项目，故某团队被摊到的各项目投入可按列相加，超阈值即排期超载风险。
  const projectTeamAllocations = useMemo((): ProjectTeamAllocation[] => {
    const periods = ['2026-W28', '2026-W29', '2026-W30'];

    return projectTrackingItems.flatMap((project, index) =>
      periods.flatMap((period, weekOffset) => {
        const isProtected = index === 0;
        const highRisk = project.riskStars >= 4;
        const early = project.requirementProgress < 60;
        const nearDone = project.requirementProgress >= 80;
        // 交付推进中研发/测试此消彼长，产品前重后轻，运营在上线观察期升温——示例排期，仅供资源协调参考。
        const teamCells = [
          { teamId: 'team-dev', teamName: '研发', allocationPercent: Math.max(0, (isProtected ? 55 : highRisk ? 48 : 40) - weekOffset * 6) },
          { teamId: 'team-product', teamName: '产品', allocationPercent: Math.max(0, (early ? 30 : 18) - weekOffset * 4) },
          { teamId: 'team-qa', teamName: '测试', allocationPercent: Math.min(60, (nearDone ? 28 : early ? 8 : 16) + weekOffset * 6) },
          { teamId: 'team-design', teamName: '设计', allocationPercent: index % 2 === 0 ? Math.max(0, 14 - weekOffset * 4) : Math.max(0, 8 - weekOffset * 3) },
          { teamId: 'team-ops', teamName: '运营', allocationPercent: Math.min(50, (nearDone ? 22 : 6) + weekOffset * 5) },
        ];

        return teamCells
          .filter((cell) => cell.allocationPercent > 0)
          .map((cell) => ({
            period,
            projectId: project.id,
            projectTitle: project.title,
            teamId: cell.teamId,
            teamName: cell.teamName,
            allocationPercent: cell.allocationPercent,
          }));
      }),
    );
  }, [projectTrackingItems]);
  const projectTeamResourcePeriods = useMemo(
    () => Array.from(new Set(projectTeamAllocations.map((allocation) => allocation.period))).sort(),
    [projectTeamAllocations],
  );
  const prioritySyncReceipts = useMemo(
    () => buildProjectPrioritySyncReceipts(projectTrackingItems, allChannelMessages),
    [allChannelMessages, projectTrackingItems],
  );
  const hasLocalPriorityBroadcast = priorityPublishHistory.length > 0;
  const visiblePrioritySyncReceipts = prioritySyncReceipts.filter(
    (receipt) => receipt.hasBroadcast || hasLocalPriorityBroadcast,
  );
  const prioritySyncConfirmedCount = visiblePrioritySyncReceipts.filter((receipt) => receipt.tone === 'confirmed').length;
  const prioritySyncConflictCount = visiblePrioritySyncReceipts.filter((receipt) => receipt.tone === 'conflict').length;
  const prioritySyncCoordinationCount = visiblePrioritySyncReceipts.filter(
    (receipt) => receipt.tone === 'coordination',
  ).length;
  const prioritySyncPendingCount = visiblePrioritySyncReceipts.filter((receipt) => receipt.tone === 'pending').length;
  const prioritySyncAttentionReceipts = visiblePrioritySyncReceipts.filter(
    (receipt) => receipt.tone === 'conflict' || receipt.tone === 'coordination' || receipt.tone === 'pending',
  );
  // F2：统一选择——把 selectedProjectId 映射到项目总览所用的 channelId（与 overviewItems 的
  // projectChannelId 采用同一口径），从而“选优先级项 → 总览自动定位到它的频道”。
  const selectedProjectOverviewChannelId = useMemo(() => {
    const item = priorityItems.find((entry) => entry.id === selectedProjectId);
    return item ? resolveProjectChannelId(item) : undefined;
  }, [priorityItems, selectedProjectId]);
  const selectedOverviewProject = useMemo(() => {
    if (isOverviewDetailDismissed) {
      return undefined;
    }
    // 兜底 channelId 优先（用于没有对应优先级项的总览条目）；否则用统一选择派生的频道。
    const overviewChannelId = selectedOverviewFallbackChannelId ?? selectedProjectOverviewChannelId;
    return overviewChannelId
      ? overviewItems.find((project) => project.projectChannelId === overviewChannelId)
      : undefined;
  }, [isOverviewDetailDismissed, overviewItems, selectedOverviewFallbackChannelId, selectedProjectOverviewChannelId]);
  const selectedTrackingItem = useMemo(
    () => (isTrackingDetailDismissed ? undefined : projectTrackingItems.find((item) => item.id === selectedProjectId)),
    [isTrackingDetailDismissed, projectTrackingItems, selectedProjectId],
  );
  const selectedTrackingReviewContext = selectedTrackingItem
    ? buildProjectTrackingReviewContext(
        selectedTrackingItem,
        allSubmittedInitiations,
        submittedInitiationReviewStatusById,
        submittedInitiationReviewSignals,
        allChannelMessages,
      )
    : undefined;
  // 执行监控（F13）：在「项目跟进」派生的同一批 projectTrackingItems（真实工作台数据，非 demo）之上，
  // 经纯领域模型 deriveExecutionMonitor 折算出健康度 / 进度偏差 / 告警。与战略层不同，这里的输入是实时跟进快照。
  const executionHealthList = useMemo(
    () => deriveExecutionMonitor({ trackingItems: projectTrackingItems, now: projectManagementLifecycleProjectionNow }),
    [projectTrackingItems],
  );
  const executionMonitorSummary = useMemo(() => summarizeExecutionMonitor(executionHealthList), [executionHealthList]);
  const selectedExecutionHealth = useMemo(
    () =>
      isMonitoringDetailDismissed
        ? undefined
        : executionHealthList.find((health) => health.projectId === selectedProjectId),
    [executionHealthList, isMonitoringDetailDismissed, selectedProjectId],
  );
  // 数据分析（E2）：读同一批实时执行健康 + 项目跟进（真实工作台数据，非 demo），经纯领域模型
  // deriveDataAnalysis 读出效果 / 偏差 / 风险 / 组合趋势洞察，回答「数据说明了什么？」。
  const dataAnalysisInsights = useMemo(
    () =>
      deriveDataAnalysis({
        executionHealth: executionHealthList,
        trackingItems: projectTrackingItems,
        now: projectManagementLifecycleProjectionNow,
      }),
    [executionHealthList, projectTrackingItems],
  );
  // 数据分析 · 战役达成成效盘：把在执行项目按承接的必赢战役归组，逐项目算「数据效果 / 业务目标达成 /
  // 假设验证证伪」。真实来源＝战役关联（linkedBetId）+ 效果（effectSummary）+ 目标/假设文本；业务目标数值达成
  // 与假设验证状态工作台模型上没有字段，用 winBattleDemoFixture 的演示项目补齐（isDemo=true，UI 打「演示」标），
  // 真实在执行项目（如自营收车，尚未回收效果）按诚实的「进行中 / 待验证」呈现。
  const winBattleAchievements = useMemo(() => {
    const priorityById = new Map(priorityItemsWithBetLinks.map((item) => [item.id, item]));
    const betIdByTitle = new Map(strategyBets.map((bet) => [bet.title, bet.id]));

    const realProjects = projectTrackingItems.flatMap<WinBattleProjectAchievement>((tracking) => {
      const priority = priorityById.get(tracking.id);
      const betId = priority?.linkedBetId;

      if (!betId) {
        return [];
      }

      const effectRecovered = !isPlaceholderProjectEffectSummary(tracking.effectSummary);
      const deliveryPercent = tracking.requirementProgress;

      return [
        {
          projectId: tracking.id,
          betId,
          title: tracking.title,
          owner: tracking.owner,
          isDemo: false,
          requirementDone: tracking.requirementDone,
          requirementTotal: tracking.requirementTotal,
          riskStars: tracking.riskStars,
          effectRecovered,
          effectSummary: tracking.effectSummary,
          evidenceRefs: priority?.evidenceRefs ?? [],
          goal: {
            goalLabel: priority?.goal?.trim() || '待补充业务目标',
            targetLabel: effectRecovered ? '已回收' : '待回收',
            actualLabel: effectRecovered ? '效果已回收' : '效果未回收',
            achievedPercent: null,
            deliveryPercent,
            status: effectRecovered ? 'achieved' : 'pending',
            statusLabel: effectRecovered ? '效果已回收' : `交付 ${deliveryPercent}% · 效果未回收`,
          },
          assumptions: (priority?.assumptions ?? []).map((statement) => ({
            statement,
            outcome: 'pending' as const,
            note: '待项目上线后由效果数据验证。',
          })),
        },
      ];
    });

    const bets: WinBattleBetDescriptor[] = strategyBets.map((bet) => ({
      id: bet.id,
      title: bet.title,
      objective: bet.objective,
      strategyLabel: bet.objective,
      alignmentScore: bet.alignmentScore,
    }));

    return deriveWinBattleAchievements(
      [...realProjects, ...buildWinBattleDemoProjects(betIdByTitle)],
      bets,
    );
  }, [priorityItemsWithBetLinks, projectTrackingItems, strategyBets]);
  const winBattleSummary = useMemo(
    () => summarizeWinBattleAchievements(winBattleAchievements),
    [winBattleAchievements],
  );
  const selectedWinBattleContext = useMemo(() => {
    const achievement =
      isAnalysisDetailDismissed || !selectedWinBattleProjectId
        ? undefined
        : winBattleAchievements.find((entry) =>
            entry.projects.some((project) => project.projectId === selectedWinBattleProjectId),
          );
    const project = achievement?.projects.find((entry) => entry.projectId === selectedWinBattleProjectId);

    return achievement && project ? { achievement, project } : undefined;
  }, [isAnalysisDetailDismissed, selectedWinBattleProjectId, winBattleAchievements]);
  // 迭代（E3 · 闭环）：读同一批实时执行健康 + 数据分析洞察（真实工作台数据，非 demo），经纯领域模型
  // deriveIterationProposals 折算出「反哺飞轮更早阶段」的迭代提案，回答「下一步怎么调？」。
  const iterationProposals = useMemo(
    () =>
      deriveIterationProposals({
        insights: dataAnalysisInsights,
        executionHealth: executionHealthList,
        now: projectManagementLifecycleProjectionNow,
      }),
    [dataAnalysisInsights, executionHealthList],
  );
  const iterationSummary = useMemo(() => summarizeIterations(iterationProposals), [iterationProposals]);
  const selectedIterationProposal = useMemo(
    () =>
      isIterationDetailDismissed
        ? undefined
        : iterationProposals.find((proposal) => proposal.id === selectedIterationProposalId),
    [iterationProposals, isIterationDetailDismissed, selectedIterationProposalId],
  );
  const visibleProjectInspectorSections = isProjectManagementChannel
    ? projectInspectorSections.filter((section) => section.key !== 'charter')
    : projectInspectorSections;
  const shouldShowProjectInspector = !isProjectManagementChannel || activeScenario === 'priority';
  // P2 折叠式：仅优先级场景允许把右栏收起换整宽排名表（默认展开）。
  const isPriorityInspectorCollapsed =
    shouldShowProjectInspector && activeScenario === 'priority' && !isInspectorExpanded;
  const focusedAiInsights = useMemo(() => {
    const activeStages = aiInsightStagesByScenario[activeScenario];
    const focusedInsights = scenarioModel.aiInsights.filter((insight) => activeStages.includes(insight.stage));

    return focusedInsights.length > 0
      ? focusedInsights
      : scenarioModel.aiInsights.filter((insight) => insight.stage === 'portfolio');
  }, [activeScenario, scenarioModel.aiInsights]);
  const preferredIntakeItem =
    scenarioModel.intakeQueue.find((item) => item.reviewStatus === 'ready') ?? scenarioModel.intakeQueue[0];
  const shouldUsePreferredIntakeItem =
    activeScenario === 'intake' &&
    Boolean(preferredIntakeItem) &&
    !reviewPoolSubmissionById[selectedProjectId] &&
    !scenarioModel.intakeQueue.some((item) => item.id === selectedProjectId);
  const effectiveSelectedProjectId = shouldUsePreferredIntakeItem ? preferredIntakeItem?.id : selectedProjectId;
  const selectedEntry = rankedItems.find((entry) => entry.item.id === effectiveSelectedProjectId) ?? rankedItems[0];
  const selectedItem = selectedEntry?.item;
  const selectedModel = getProjectPriorityModel(selectedModelId);
  const selectedScore = selectedItem ? calculateProjectPriorityScore(selectedItem, selectedModelId) : undefined;
  const findInitiationSnapshotForPriorityItem = (item: ProjectPriorityItem) =>
    allSubmittedInitiations.find(
      (snapshot) =>
        snapshot.projectTitle === item.title ||
        snapshot.projectChannelId === item.channelId ||
        snapshot.projectChannelId === resolveProjectChannelId(item),
    );
  const selectedPriorityInitiationSnapshot = selectedItem
    ? findInitiationSnapshotForPriorityItem(selectedItem)
    : undefined;
  const selectedPriorityInitiationStatus = selectedPriorityInitiationSnapshot
    ? getInitiationSnapshotReviewStatus(
        selectedPriorityInitiationSnapshot,
        submittedInitiationReviewStatusById,
        submittedInitiationReviewSignals,
      )
    : undefined;
  const selectedInitiationReview = selectedItem ? reviewProjectInitiationBrief(selectedItem) : undefined;
  const selectedInitiationBrief = selectedItem ? buildProjectInitiationBrief(selectedItem) : undefined;
  const selectedInitiationTask = selectedItem ? buildProjectInitiationTask(selectedItem) : undefined;
  const selectedDecisionItem = scenarioModel.decisionQueue.find((item) => item.id === selectedItem?.id);
  const selectedHandoffItem = scenarioModel.handoffReadiness.find((item) => item.id === selectedItem?.id);
  const selectedIntakeItem = scenarioModel.intakeQueue.find((item) => item.id === selectedItem?.id);
  const selectedPrecheck = selectedIntakeItem?.precheck;
  const priorityCalibrationGaps = useMemo(
    () =>
      rankedItems
        .map((entry) => {
          const committeeScore = getCommitteeScore(entry);
          return {
            committeeScore,
            difference: Math.abs(committeeScore - entry.score.score),
            entry,
          };
        })
        .sort((left, right) => right.difference - left.difference)
        .slice(0, 3),
    [rankedItems],
  );
  const latestEffectRecapByTitle = useMemo(
    () => buildLatestProjectEffectRecapByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const latestEffectRecapConfirmationByTitle = useMemo(
    () => buildLatestProjectEffectRecapConfirmationByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const latestRetrospectiveNoteByTitle = useMemo(
    () => buildLatestProjectRetrospectiveNoteByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const latestKnowledgeProposalByTitle = useMemo(
    () => buildLatestProjectKnowledgeProposalByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const latestKnowledgeProposalConfirmationByTitle = useMemo(
    () => buildLatestProjectKnowledgeProposalConfirmationByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const latestOntoCoreReturnRequestByTitle = useMemo(
    () => buildLatestProjectOntoCoreReturnRequestByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const latestOntoCoreReturnConfirmationByTitle = useMemo(
    () => buildLatestProjectKnowledgeReturnConfirmationByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const latestLearningArchiveByTitle = useMemo(
    () => buildLatestProjectLearningArchiveByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const latestLearningArchiveConfirmationByTitle = useMemo(
    () => buildLatestProjectLearningArchiveConfirmationByTitle(allChannelMessages),
    [allChannelMessages],
  );
  const retrospectiveItems = useMemo(
    () =>
      buildProjectRetrospectiveViewItems(
        items,
        scenarioModel.outcomeLearning,
        selectedModel.shortLabel,
        latestEffectRecapByTitle,
        latestEffectRecapConfirmationByTitle,
        latestRetrospectiveNoteByTitle,
        latestKnowledgeProposalByTitle,
        latestKnowledgeProposalConfirmationByTitle,
        latestOntoCoreReturnRequestByTitle,
        latestOntoCoreReturnConfirmationByTitle,
        latestLearningArchiveByTitle,
        latestLearningArchiveConfirmationByTitle,
        trackingEffectSummaryByProjectId,
      ),
    [
      items,
      latestLearningArchiveConfirmationByTitle,
      latestLearningArchiveByTitle,
      latestOntoCoreReturnConfirmationByTitle,
      latestEffectRecapConfirmationByTitle,
      latestEffectRecapByTitle,
      latestKnowledgeProposalConfirmationByTitle,
      latestKnowledgeProposalByTitle,
      latestOntoCoreReturnRequestByTitle,
      latestRetrospectiveNoteByTitle,
      scenarioModel.outcomeLearning,
      selectedModel.shortLabel,
      trackingEffectSummaryByProjectId,
    ],
  );
  const projectManagementLifecycleFacts = useMemo((): ProjectManagementLifecycleProjectFact[] => {
    const snapshotByProjectKey = new Map<string, ProjectInitiationSnapshot>();
    for (const snapshot of allSubmittedInitiations) {
      snapshotByProjectKey.set(snapshot.projectChannelId, snapshot);
      snapshotByProjectKey.set(snapshot.projectTitle, snapshot);
    }

    return priorityItems.map((item) => {
      const projectChannelId = resolveProjectChannelId(item);
      const snapshot = snapshotByProjectKey.get(projectChannelId) ?? snapshotByProjectKey.get(item.title);
      const reviewStatus = snapshot
        ? getInitiationSnapshotReviewStatus(
            snapshot,
            submittedInitiationReviewStatusById,
            submittedInitiationReviewSignals,
          )
        : undefined;
      const rankedEntry = rankedItems.find((entry) => entry.item.id === item.id);
      const trackingItem = projectTrackingItems.find(
        (candidate) => candidate.id === item.id || candidate.title === item.title || candidate.channelId === projectChannelId,
      );
      const retrospectiveItem = retrospectiveItems.find(
        (candidate) => candidate.id === item.id || candidate.title === item.title,
      );
      const trackingEffectSummary = trackingItem
        ? trackingEffectSummaryByProjectId[trackingItem.id] ?? trackingItem.effectSummary
        : '';
      const hasTrackingEffect =
        trackingEffectSummary.trim().length > 0 && !isPlaceholderProjectEffectSummary(trackingEffectSummary);
      const sourceRefs = Array.from(
        new Set([
          `project:${item.id}`,
          `channel:${projectChannelId}`,
          ...(snapshot?.evidenceRefs ?? []),
          ...item.evidenceRefs,
          retrospectiveItem?.effectRecapMessageId ? `message:${retrospectiveItem.effectRecapMessageId}` : undefined,
          retrospectiveItem?.knowledgeProposalMessageId
            ? `message:${retrospectiveItem.knowledgeProposalMessageId}`
            : undefined,
        ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
      );
      const isRejected =
        reviewStatus === 'revision_requested' ||
        (!snapshot && item.status !== 'approved' && rankedEntry?.review.status === 'needs_review');

      return {
        approvedAt:
          item.status === 'approved' || reviewStatus === 'approved'
            ? snapshot?.submittedAt ?? '2026-07-02T09:00:00.000Z'
            : undefined,
        archivedAt: retrospectiveItem?.learningArchiveConfirmation?.statusLabel === '已归档'
          ? '2026-07-02T11:30:00.000Z'
          : undefined,
        channelId: projectChannelId,
        id: item.id,
        ownerId: item.owner,
        priorityPublishedAt:
          item.status === 'approved' || typeof rankedEntry?.rank === 'number'
            ? '2026-07-02T10:00:00.000Z'
            : undefined,
        priorityRank: rankedEntry?.rank,
        projectTitle: item.title,
        rejectedAt: isRejected ? snapshot?.submittedAt ?? '2026-07-02T09:30:00.000Z' : undefined,
        rejectionReason: isRejected ? rankedEntry?.review.findings[0]?.guidance ?? '需要补齐 BRD、证据或范围边界。' : undefined,
        retrospective: retrospectiveItem
          ? {
              hasEffectEvidence: Boolean(retrospectiveItem.effectRecapSummary),
              hasKnowledgeProposal: Boolean(retrospectiveItem.knowledgeProposalSummary),
              isArchived: retrospectiveItem.learningArchiveConfirmation?.statusLabel === '已归档',
            }
          : undefined,
        reviewStartedAt:
          reviewStatus === 'under_review' || reviewStatus === 'waiting_votes'
            ? snapshot?.submittedAt ?? '2026-07-02T08:30:00.000Z'
            : undefined,
        sourceRefs,
        submittedAt: snapshot?.submittedAt ?? '2026-07-02T08:00:00.000Z',
        tracking: trackingItem
          ? {
              effectRecorded: hasTrackingEffect,
              progressPercent: trackingItem.requirementProgress,
              requirementDone: trackingItem.requirementDone,
              requirementTotal: trackingItem.requirementTotal,
              riskStars: trackingItem.riskStars,
            }
          : undefined,
      };
    });
  }, [
    allSubmittedInitiations,
    priorityItems,
    projectTrackingItems,
    rankedItems,
    retrospectiveItems,
    submittedInitiationReviewSignals,
    submittedInitiationReviewStatusById,
    trackingEffectSummaryByProjectId,
  ]);
  const projectManagementLifecycleProjection = useMemo(
    () =>
      buildProjectManagementLifecycleProjection({
        now: projectManagementLifecycleProjectionNow,
        projects: projectManagementLifecycleFacts,
      }),
    [projectManagementLifecycleFacts],
  );
  const lifecycleStageByProjectKey = useMemo(() => {
    const stageByKey = new Map<string, ProjectLifecycleStage>();

    for (const project of projectManagementLifecycleProjection.projects) {
      stageByKey.set(project.id, project.currentStage);
      stageByKey.set(project.projectTitle, project.currentStage);
      stageByKey.set(project.channelId, project.currentStage);
    }

    return stageByKey;
  }, [projectManagementLifecycleProjection]);
  const spineFilteredRankedItems = useMemo(
    () =>
      spineStageFilter
        ? rankedItems.filter((entry) =>
            matchesProjectLifecycleSpineFilter(spineStageFilter, lifecycleStageByProjectKey.get(entry.item.id)),
          )
        : rankedItems,
    [lifecycleStageByProjectKey, rankedItems, spineStageFilter],
  );
  // ④⑤⑧ Focus 视图：只重排呈现顺序（就绪优先），每行仍显示其权威名次 rank（F9）。
  const displayedRankedItems = useMemo(
    () => (priorityFocusView ? orderProjectPriorityEntriesForFocus(spineFilteredRankedItems) : spineFilteredRankedItems),
    [priorityFocusView, spineFilteredRankedItems],
  );
  // A · 分歧决策台：AI↔委员会 对比条按当前视图最大分归一化；分歧最大的项目（与「校准分歧」同判据）行内标红。
  const priorityCompareMaxScore = Math.max(
    1,
    ...displayedRankedItems.map((entry) => Math.max(entry.score.score, getCommitteeScore(entry))),
  );
  const priorityActiveCalibrationGaps = priorityCalibrationGaps.filter((gap) => gap.difference > 0);
  const priorityCalibrationGapIds = new Set(priorityActiveCalibrationGaps.map((gap) => gap.entry.item.id));
  const projectManagementAgentQueue = useMemo(
    () =>
      buildProjectManagementAgentQueue({
        now: projectManagementLifecycleProjectionNow,
        projects: projectManagementLifecycleFacts,
      }),
    [projectManagementLifecycleFacts],
  );
  const projectManagementActionPackets = useMemo(
    () =>
      buildProjectManagementActionPackets({
        actorId: 'member-pmo',
        agentQueueItems: projectManagementAgentQueue.items,
        attentionItems: projectManagementLifecycleProjection.attentionQueue,
        now: projectManagementLifecycleProjectionNow,
      }),
    [projectManagementAgentQueue.items, projectManagementLifecycleProjection.attentionQueue],
  );
  const projectManagementAutomationRules = useMemo(
    (): ProjectManagementAutomationRule[] => [
      {
        actionTarget: 'project_management_committee',
        enabled: true,
        id: 'rule-high-risk-review',
        name: '高风险进入委员会协调',
        triggerKind: 'risk_coordination',
      },
      {
        actionTarget: 'project_channel',
        enabled: true,
        id: 'rule-project-channel-follow-up',
        name: '项目频道补齐跟进',
        triggerKind: 'project_channel_follow_up',
      },
      {
        actionTarget: 'ontocore_learning',
        enabled: true,
        id: 'rule-retrospective-learning',
        name: '复盘知识回流',
        triggerKind: 'retrospective_learning_handoff',
      },
    ],
    [],
  );
  const projectManagementAutomationPreview = useMemo(
    () =>
      buildProjectManagementAutomationPreview({
        actionPackets: projectManagementActionPackets.packets,
        rules: projectManagementAutomationRules,
      }),
    [projectManagementActionPackets.packets, projectManagementAutomationRules],
  );
  const projectManagementOperationalExport = useMemo(
    () =>
      buildProjectManagementOperationalExport({
        actionPackets: projectManagementActionPackets.packets,
        actorId: 'member-pmo',
        agentQueue: projectManagementAgentQueue,
        lifecycleProjection: projectManagementLifecycleProjection,
        now: projectManagementLifecycleProjectionNow,
        workspaceId: 'default',
      }),
    [projectManagementActionPackets.packets, projectManagementAgentQueue, projectManagementLifecycleProjection],
  );
  const selectedRetrospectiveItem =
    retrospectiveItems.find((item) => item.id === selectedItem?.id) ?? retrospectiveItems[0];
  const isSelectedRetrospectiveEffectBlocked =
    selectedRetrospectiveItem?.effectRecapConfirmation?.statusLabel === '数据需补充' ||
    selectedRetrospectiveItem?.effectRecapConfirmation?.statusLabel === '需要复盘讨论';
  const isSelectedRetrospectiveClosed =
    selectedRetrospectiveItem?.learningArchiveConfirmation?.statusLabel === '已归档';
  const selectedBusinessPlanExtraBlocks = selectedItem ? businessPlanExtraBlocksByProjectId[selectedItem.id] ?? [] : [];

  const patchSelectedProject = (
    patch: Partial<Omit<ProjectPriorityItem, 'inputs'>> & {
      inputs?: Partial<Record<ProjectPriorityFieldKey, number | undefined>>;
    },
  ) => {
    if (!selectedItem) {
      return;
    }

    setItems((currentItems) =>
      currentItems.map((item) => (item.id === selectedItem.id ? updateProjectPriorityItem(item, patch) : item)),
    );
  };

  const handleNumericInputChange = (field: ProjectPriorityFieldKey) => (event: ChangeEvent<HTMLInputElement>) => {
    const rawValue = event.currentTarget.value;

    patchSelectedProject({
      inputs: {
        [field]: rawValue === '' ? undefined : Number(rawValue),
      },
    });
  };

  const handleApplyCommitteeCalibration = (field: ProjectPriorityFieldDefinition) => {
    patchSelectedProject({
      inputs: {
        [field.key]: getCommitteeCalibrationValue(field, selectedItem?.inputs[field.key]),
      },
    });
  };

  const patchBriefSectionValue = (section: ProjectInitiationBriefSection, value: string) => {
    if (section.key === 'marketOpportunity') {
      patchSelectedProject({ marketOpportunity: value });
    } else if (section.key === 'userResearch') {
      patchSelectedProject({ userResearch: value });
    } else if (section.key === 'currentDataAnalysis') {
      patchSelectedProject({ currentDataAnalysis: value });
    } else if (section.key === 'problem') {
      patchSelectedProject({ problem: value });
    } else if (section.key === 'businessGoal') {
      patchSelectedProject({ goal: value });
    } else if (section.key === 'scope') {
      patchSelectedProject({ scope: value });
    } else if (section.key === 'assumptions') {
      patchSelectedProject({
        assumptions: value
          .split('\n')
          .map((assumption) => assumption.trim())
          .filter(Boolean),
      });
    } else if (section.key === 'risks') {
      patchSelectedProject({
        risks: value
          .split('\n')
          .map((risk) => risk.trim())
          .filter(Boolean),
      });
    } else if (section.key === 'acceptance') {
      patchSelectedProject({ completionCriteria: value });
    }
  };

  const handleSelectBriefSection = (sectionKey: ProjectInitiationBriefSectionKey) => {
    setActiveBriefSection(sectionKey);
    setActiveBusinessPlanExtraBlockId(undefined);
  };

  const handleOpenBusinessPlan = () => {
    setIsBusinessPlanWindowOpen(true);
    setActiveBusinessPlanExtraBlockId(undefined);
  };

  const handleCloseBusinessPlan = () => {
    setIsBusinessPlanWindowOpen(false);
    setActiveBusinessPlanExtraBlockId(undefined);
  };

  const handleAddBusinessPlanBlock = () => {
    if (!selectedItem) {
      return;
    }

    const nextIndex = selectedBusinessPlanExtraBlocks.length + 1;
    const nextBlock: BusinessPlanExtraBlock = {
      id: `${selectedItem.id}-business-plan-extra-${nextIndex}`,
      title: `补充说明 ${nextIndex}`,
      value: '',
    };

    setBusinessPlanExtraBlocksByProjectId((current) => ({
      ...current,
      [selectedItem.id]: [...(current[selectedItem.id] ?? []), nextBlock],
    }));
    setActiveBusinessPlanExtraBlockId(nextBlock.id);
  };

  const handleBusinessPlanExtraBlockValueChange = (blockId: string, value: string) => {
    if (!selectedItem) {
      return;
    }

    setBusinessPlanExtraBlocksByProjectId((current) => ({
      ...current,
      [selectedItem.id]: (current[selectedItem.id] ?? []).map((block) =>
        block.id === blockId ? { ...block, value } : block,
      ),
    }));
  };

  const handleCreateProject = (strategyLink?: { betId?: string; betTitle?: string; strategyId?: string }) => {
    const projectId = `project-priority-new-${createCounter}`;
    const nextProject: ProjectPriorityItem = {
      id: projectId,
      channelId,
      title: strategyLink?.betTitle ? `${strategyLink.betTitle}｜新项目 ${createCounter}` : `新项目立项 ${createCounter}`,
      owner: '待分配',
      status: 'draft',
      modelId: selectedModelId,
      projectTypes: ['规模'],
      // 自上而下创建：把战役标题回填为战略目标文案，并写入 linkedBetId / linkedStrategyId 建立结构化链接。
      strategicTarget: strategyLink?.betTitle ?? '',
      ...(strategyLink?.betId ? { linkedBetId: strategyLink.betId } : {}),
      ...(strategyLink?.strategyId ? { linkedStrategyId: strategyLink.strategyId } : {}),
      marketOpportunity: '',
      userResearch: '',
      currentDataAnalysis: '',
      problem: '',
      goal: '',
      targetUsers: '',
      expectedOutcome: '',
      scope: '',
      nonGoals: '',
      assumptions: [],
      implementationStrategy: '',
      completionCriteria: '',
      risks: [],
      evidenceRefs: [],
      inputs: getDefaultInputsForModel(selectedModelId),
    };

    setItems((currentItems) => [nextProject, ...currentItems]);
    selectProject(projectId);
    setUncontrolledActiveScenario('intake');
    onScenarioChange?.('intake');
    setActiveInspectorSection('overview');
    setActiveBriefSection('marketOpportunity');
    setActiveBusinessPlanExtraBlockId(undefined);
    setIsBusinessPlanWindowOpen(false);
    setCreateCounter((current) => current + 1);
  };

  // 把已有项目关联到某个必赢战役（或战略、或解除），写入关联覆盖（对任意项目生效）。
  const handleLinkProjectToBet = (projectId: string, betId: string) => {
    const bet = strategyBets.find((candidate) => candidate.id === betId);
    if (!bet) {
      return;
    }

    setProjectStrategyLinkOverrides((current) => {
      const currentItem = priorityItems.find((item) => item.id === projectId);
      const linked = currentItem
        ? linkProjectToBet(currentItem, bet)
        : { linkedBetId: bet.id, linkedStrategyId: bet.strategyId };

      return { ...current, [projectId]: { linkedBetId: linked.linkedBetId, linkedStrategyId: linked.linkedStrategyId } };
    });
  };

  const handleUnlinkProjectStrategy = (projectId: string) => {
    setProjectStrategyLinkOverrides((current) => ({ ...current, [projectId]: {} }));
  };

  const handleOpenProjectChannel = (
    projectTitle: string,
    fallbackChannelId?: string,
    tab?: ChannelWorkspaceTabKey,
  ) => {
    const projectChannelId = resolveProjectChannelId({ title: projectTitle, channelId: fallbackChannelId });

    if (!projectChannelId) {
      return;
    }

    // 仅在明确指定目标 tab 时透传，避免改变既有单参调用点的行为（默认仍落文档/canvas）。
    if (tab) {
      onOpenProjectChannel?.(projectChannelId, tab);
    } else {
      onOpenProjectChannel?.(projectChannelId);
    }
  };

  const handleReviewSubmittedInitiation = (
    snapshot: ProjectInitiationSnapshot,
    reviewStatus: ProjectInitiationSnapshotReviewStatus,
  ) => {
    setSubmittedInitiationReviewStatusById((current) => ({
      ...current,
      [snapshot.id]: reviewStatus,
    }));
    const snapshotStatus = getSnapshotStatusFromReviewStatus(reviewStatus);

    onUpsertSubmittedInitiation?.({
      ...snapshot,
      status: snapshotStatus,
    });
    if (reviewStatus === 'approved' || reviewStatus === 'revision_requested') {
      onRecordSubmittedInitiationDecision?.(snapshot, reviewStatus);
    }
    setLocalSubmittedInitiations((current) =>
      current.map((item) =>
        item.id === snapshot.id
          ? {
              ...item,
              status: snapshotStatus,
            }
          : item,
      ),
    );

    if (reviewStatus !== 'approved') {
      return;
    }

    const approvedItem = createPriorityItemFromInitiationSnapshot(snapshot, selectedModelId);
    const existingItem = items.find(
      (item) => item.channelId === snapshot.projectChannelId || item.title === snapshot.projectTitle,
    );
    const approvedProjectId = existingItem?.id ?? approvedItem.id;

    setItems((currentItems) => {
      const currentExistingItem = currentItems.find(
        (item) => item.channelId === snapshot.projectChannelId || item.title === snapshot.projectTitle,
      );

      if (currentExistingItem) {
        return currentItems.map((item) =>
          item.id === currentExistingItem.id
            ? updateProjectPriorityItem(item, {
                // ⑥：合并已有项目项时也保留原立项的证据 + 反向链接，并记下来源立项 id，保证晋升无损可溯源。
                evidenceRefs: Array.from(
                  new Set([...item.evidenceRefs, ...snapshot.evidenceRefs, `initiation:${snapshot.id}`]),
                ),
                projectTypes: approvedItem.projectTypes,
                sourceInitiationId: snapshot.id,
                status: 'approved',
              })
            : item,
        );
      }

      return [approvedItem, ...currentItems];
    });
    selectProject(approvedProjectId);
    setUncontrolledActiveScenario('handoff');
    onScenarioChange?.('handoff');
  };

  const handleStartSubmittedInitiationReview = (snapshot: ProjectInitiationSnapshot) => {
    setSubmittedInitiationReviewStatusById((current) => ({
      ...current,
      [snapshot.id]: 'submitted',
    }));
    setLocalSubmittedInitiations((current) =>
      current.map((item) => (item.id === snapshot.id ? { ...item, status: 'submitted' } : item)),
    );
    onUpsertSubmittedInitiation?.({ ...snapshot, status: 'submitted' });
    onOpenInitiationReviewDiscussion?.({ ...snapshot, status: 'submitted' });
  };

  /**
   * 我的投票（intake 评审线程工作卡与评审抽屉共用）：落评审消息 poll 的 voterIds
   * （走后端 patch + 审计双写，享离线持久化）。真值直接读持久 poll 派生的评审信号，
   * 不再叠加组件本地态。
   */
  const handleCastReviewVote = (snapshotId: string, optionLabel: string) => {
    const snapshot = allSubmittedInitiations.find((entry) => entry.id === snapshotId);

    if (!snapshot) {
      return;
    }

    onCastReviewVote?.(snapshot, optionLabel);
  };

  const reviewDrawerEntry = reviewDrawerState.openProjectId
    ? rankedItems.find((entry) => entry.item.id === reviewDrawerState.openProjectId)
    : undefined;
  const reviewDrawerSnapshot = reviewDrawerEntry ? findInitiationSnapshotForPriorityItem(reviewDrawerEntry.item) : undefined;
  const isReviewDrawerOpen = activeScenario === 'priority' && Boolean(reviewDrawerEntry && reviewDrawerSnapshot);

  const handleOpenPriorityReviewDrawer = (entry: RankedProjectPriorityItem) => {
    dispatchReviewDrawer({ projectId: entry.item.id, type: 'open' });
    selectProject(entry.item.id);
  };

  const handleClosePriorityReviewDrawer = () => {
    dispatchReviewDrawer({ type: 'close' });
  };

  /** 抽屉内「进入完整评审讨论 / 去讨论区追问」：沿用原评审直达语义跳 intake 评审讨论详情。 */
  const handleOpenFullReviewDiscussionFromDrawer = () => {
    if (!reviewDrawerSnapshot) {
      return;
    }

    handleStartSubmittedInitiationReview(reviewDrawerSnapshot);
    dispatchReviewDrawer({ type: 'close' });
  };

  const renderPriorityReviewVoteDrawer = () => {
    if (!reviewDrawerEntry || !reviewDrawerSnapshot) {
      return null;
    }

    const reviewSignal = submittedInitiationReviewSignals[reviewDrawerSnapshot.id];

    return (
      <ProjectReviewVoteDrawer
        comments={buildProjectPriorityReviewDrawerComments(reviewDrawerSnapshot, allChannelMessages)}
        followUpDraft={buildReviewDiscussionFollowUp(reviewSignal)}
        myVoteLabel={reviewSignal?.myVoteOptionLabel}
        onCastVote={(optionLabel) => handleCastReviewVote(reviewDrawerSnapshot.id, optionLabel)}
        onClose={handleClosePriorityReviewDrawer}
        onOpenBrd={() =>
          handleOpenProjectChannel(reviewDrawerEntry.item.title, reviewDrawerEntry.item.channelId, 'canvas')
        }
        onOpenFullReviewDiscussion={handleOpenFullReviewDiscussionFromDrawer}
        onOpenProjectChannel={() =>
          handleOpenProjectChannel(reviewDrawerEntry.item.title, reviewDrawerEntry.item.channelId, 'discussion')
        }
        scoreDetail={buildProjectPriorityReviewDrawerScoreDetail(
          reviewDrawerEntry,
          selectedModelId,
          scenarioModel.decisionQueue.find((item) => item.id === reviewDrawerEntry.item.id),
        )}
        snapshot={reviewDrawerSnapshot}
        voteSummary={buildProjectPriorityReviewDrawerVoteSummary(reviewDrawerSnapshot, reviewSignal)}
      />
    );
  };

  const handlePublishProjectPriorityAnnouncement = () => {
    const draft = buildProjectPriorityAnnouncementDraft(rankedItems, selectedModel.label);

    setPriorityPublishHistory((current) => [
      {
        body: draft.body,
        id: `priority-publish-${Date.now()}`,
        modelLabel: selectedModel.label,
        projectCount: rankedItems.length,
        sourceLabel: draft.sourceLabel,
      },
      ...current,
    ]);
    onDraftProjectPriorityAnnouncement?.(draft);
  };

  const renderSubmittedInitiationSnapshots = () => {
    const submittedInitiationsById = new Map<string, ProjectInitiationSnapshot>();

    for (const snapshot of [...localSubmittedInitiations, ...submittedInitiations]) {
      submittedInitiationsById.set(snapshot.id, snapshot);
    }

    const visibleSubmittedInitiations = Array.from(submittedInitiationsById.values()).filter(
      (snapshot) =>
        getInitiationSnapshotReviewStatus(
          snapshot,
          submittedInitiationReviewStatusById,
          submittedInitiationReviewSignals,
        ) !== 'approved',
    );

    if (!isProjectManagementChannel || visibleSubmittedInitiations.length === 0) {
      return null;
    }

    return (
      <section aria-label="项目频道提交快照" className="project-initiation-submission-strip">
        <div>
          <span>项目频道提交</span>
          <strong>{visibleSubmittedInitiations.length}</strong>
          <small>评审意见、追问和投票在讨论区线程完成；这里仅记录委员会结论。</small>
        </div>
        <div className="project-initiation-submission-list">
          {visibleSubmittedInitiations.map((snapshot) => (
            (() => {
              const reviewStatus = getInitiationSnapshotReviewStatus(
                snapshot,
                submittedInitiationReviewStatusById,
                submittedInitiationReviewSignals,
              );
              const reviewSignal = submittedInitiationReviewSignals[snapshot.id];
              const myReviewVoteLabel = reviewSignal?.myVoteOptionLabel;
              const reviewVoteDecision = getReviewVoteDecision(reviewSignal);
              const canRecordReviewDecision = reviewStatus === 'under_review';
              const canRecordApprovalDecision =
                canRecordReviewDecision &&
                (reviewVoteDecision.kind === 'approval' || reviewVoteDecision.kind === 'unknown');
              const canRecordRevisionDecision =
                canRecordReviewDecision &&
                (reviewVoteDecision.kind === 'revision' || reviewVoteDecision.kind === 'unknown');
              const reviewDiscussionLabel =
                reviewStatus === 'submitted'
                  ? '待发起'
                  : reviewStatus === 'waiting_votes'
                    ? '等待投票'
                    : reviewStatus === 'under_review'
                      ? '讨论中'
                      : reviewStatus === 'revision_requested'
                        ? '退回修改'
                        : '已归档';
              const committeeRecordLabel =
                reviewStatus === 'revision_requested'
                  ? '已记录退回'
                  : reviewStatus === 'under_review'
                    ? '待记录结论'
                    : reviewStatus === 'waiting_votes'
                      ? '等待投票完成'
                      : '待讨论';
              const reviewVoteFlowLabel = reviewVoteDecision.summary
                ? reviewVoteDecision.summary.replace(/^投票：/, '')
                : '未投票';
              const reviewVoteOptions = reviewSignal?.voteOptions ?? [
                { label: '通过', votes: 0 },
                { label: '有条件通过', votes: 0 },
                { label: '退回修改', votes: 0 },
                { label: '不通过', votes: 0 },
              ];
              const reviewMissingReviewerCount = Math.max(
                0,
                snapshot.committeeReviewerIds.length - (reviewSignal?.totalVotes ?? 0),
              );
              const reviewNextAction =
                reviewStatus === 'submitted'
                  ? {
                      label: '进入评审讨论',
                      summary: '先在讨论区发起评审线程，让评委评论、追问和投票。',
                    }
                  : reviewStatus === 'waiting_votes'
                    ? {
                        label: '等待投票完成',
                        summary: `还有 ${reviewMissingReviewerCount} 位评委未投票，先回到讨论区追问。`,
                      }
                    : reviewStatus === 'under_review' && canRecordApprovalDecision
                      ? {
                          label: '记录通过',
                          summary: '讨论区投票已收敛为通过，可由 PMO 记录委员会结论并进入项目跟进。',
                        }
                      : reviewStatus === 'under_review' && canRecordRevisionDecision
                        ? {
                            label: '记录退回',
                            summary: '讨论区投票倾向退回，记录后回到项目频道补材料。',
                          }
                        : reviewStatus === 'revision_requested'
                          ? {
                              label: '回到修订',
                              summary: '项目 Owner 需要回到项目频道更新 BRD 后再次提交。',
                            }
                          : undefined;
              const handleExecuteReviewNextAction = () => {
                if (!reviewNextAction) {
                  return;
                }

                if (reviewNextAction.label === '进入评审讨论') {
                  handleStartSubmittedInitiationReview(snapshot);
                } else if (reviewNextAction.label === '记录通过') {
                  handleReviewSubmittedInitiation(snapshot, 'approved');
                } else if (reviewNextAction.label === '记录退回') {
                  handleReviewSubmittedInitiation(snapshot, 'revision_requested');
                } else {
                  handleOpenProjectChannel(snapshot.projectTitle, snapshot.projectChannelId);
                }
              };

              return (
                <article key={snapshot.id}>
                  <div>
                    <strong>{snapshot.projectTitle}</strong>
                    <span>{initiationSnapshotReviewStatusLabel[reviewStatus]}</span>
                  </div>
                  <small>
                    Owner {snapshot.ownerId} · {snapshot.submittedAt.slice(0, 10)}
                  </small>
                  {reviewVoteDecision.summary ? <small>{reviewVoteDecision.summary}</small> : null}
                  <section
                    aria-label={`立项流转联动：${snapshot.projectTitle}`}
                    className="project-initiation-flow-linkage"
                  >
                    <article aria-label="流转节点：项目频道">
                      <span>项目频道</span>
                      <strong>{snapshot.projectChannelId}</strong>
                      <small>讨论、BRD 和补充材料源头</small>
                      <button
                        aria-label={`从流转打开项目频道：${snapshot.projectTitle}`}
                        className="secondary-action compact"
                        onClick={() => handleOpenProjectChannel(snapshot.projectTitle, snapshot.projectChannelId)}
                        type="button"
                      >
                        打开
                      </button>
                    </article>
                    <article aria-label="流转节点：BRD Canvas">
                      <span>BRD Canvas</span>
                      <strong>
                        {snapshot.brdDocumentId} v{snapshot.brdVersion}
                      </strong>
                      <small>{snapshot.evidenceRefs.length} 条证据引用</small>
                    </article>
                    <article aria-label="流转节点：评审讨论">
                      <span>评审讨论</span>
                      <strong>{reviewDiscussionLabel}</strong>
                      <small>{snapshot.committeeReviewerIds.length} 位评委</small>
                      <button
                        aria-label={`从流转进入评审讨论：${snapshot.projectTitle}`}
                        className="secondary-action compact"
                        onClick={() => handleStartSubmittedInitiationReview(snapshot)}
                        type="button"
                      >
                        进入
                      </button>
                    </article>
                    <article aria-label="流转节点：投票结论">
                      <span>投票结论</span>
                      <strong>{reviewVoteFlowLabel}</strong>
                      <small>{reviewSignal?.totalVotes ?? 0} 票</small>
                    </article>
                    <article aria-label="流转节点：委员会记录">
                      <span>委员会记录</span>
                      <strong>{committeeRecordLabel}</strong>
                      <small>记录后同步到优先级池或退回项目频道</small>
                      {reviewStatus === 'waiting_votes' || reviewStatus === 'under_review' ? (
                        <div className="project-initiation-flow-node-actions">
                          <button
                            aria-label={`从流转记录通过：${snapshot.projectTitle}`}
                            className="primary-action compact"
                            disabled={!canRecordApprovalDecision}
                            onClick={() => handleReviewSubmittedInitiation(snapshot, 'approved')}
                            type="button"
                          >
                            通过
                          </button>
                          <button
                            aria-label={`从流转记录退回：${snapshot.projectTitle}`}
                            className="secondary-action compact"
                            disabled={!canRecordRevisionDecision}
                            onClick={() => handleReviewSubmittedInitiation(snapshot, 'revision_requested')}
                            type="button"
                          >
                            退回
                          </button>
                        </div>
                      ) : null}
                    </article>
                  </section>
                  <section
                    aria-label={`评审讨论摘要：${snapshot.projectTitle}`}
                    className="project-initiation-review-summary"
                  >
                    <div>
                      <span>评委意见摘要</span>
                      <strong>{formatReviewVoteSummary(reviewSignal)}</strong>
                    </div>
                    <div>
                      <span>
                        {buildReviewDiscussionMissingReviewerLabel(snapshot, reviewSignal)}
                      </span>
                      <small>{buildReviewDiscussionFollowUp(reviewSignal)}</small>
                    </div>
                  </section>
                  {reviewNextAction ? (
                    <section
                      aria-label={`评审下一步：${snapshot.projectTitle}`}
                      className="project-initiation-review-next-action"
                    >
                      <article>
                        <span>推荐动作</span>
                        <strong>{reviewNextAction.label}</strong>
                        <small>{reviewNextAction.summary}</small>
                      </article>
                      <article>
                        <span>讨论来源</span>
                        <strong>{formatReviewVoteSummary(reviewSignal)}</strong>
                        <small>{buildReviewDiscussionMissingReviewerLabel(snapshot, reviewSignal)}</small>
                        {reviewNextAction.label === '等待投票完成' ? (
                          <button
                            aria-label={`执行评审下一步：${reviewNextAction.label}`}
                            className="secondary-action compact"
                            onClick={() => handleStartSubmittedInitiationReview(snapshot)}
                            type="button"
                          >
                            回到讨论
                          </button>
                        ) : (
                          <button
                            aria-label={`执行评审下一步：${reviewNextAction.label}`}
                            className="secondary-action compact"
                            disabled={
                              reviewNextAction.label === '记录通过'
                                ? !canRecordApprovalDecision
                                : reviewNextAction.label === '记录退回'
                                  ? !canRecordRevisionDecision
                                  : false
                            }
                            onClick={handleExecuteReviewNextAction}
                            type="button"
                          >
                            执行
                          </button>
                        )}
                      </article>
                    </section>
                  ) : null}
                  <section
                    aria-label={`评审线程工作卡：${snapshot.projectTitle}`}
                    className="project-initiation-review-work-card"
                  >
                    <div className="project-initiation-review-work-card-heading">
                      <div>
                        <span>讨论区单选投票</span>
                        <strong>{reviewVoteDecision.summary ? `评审结论：${reviewVoteDecision.summary}` : '等待评委表态'}</strong>
                      </div>
                      <span>未投票 {reviewMissingReviewerCount}</span>
                    </div>
                    <div className="project-initiation-review-vote-options">
                      {reviewVoteOptions.map((option) => (
                        <button
                          aria-label={`投票选项：${option.label} ${option.votes} 票`}
                          className={option.label === reviewSignal?.leadingVoteOptionLabel ? 'selected' : undefined}
                          key={option.label}
                          onClick={() => handleCastReviewVote(snapshot.id, option.label)}
                          type="button"
                        >
                          <span>{option.label}</span>
                          <strong>{option.votes}</strong>
                        </button>
                      ))}
                    </div>
                    {myReviewVoteLabel ? (
                      <div className="project-initiation-review-sync">
                        <span className="project-initiation-review-my-vote">我的投票：{myReviewVoteLabel}</span>
                        <span
                          aria-label="评审投票同步状态"
                          className="project-initiation-review-sync-status"
                          role="status"
                        >
                          投票已落讨论区 poll
                        </span>
                      </div>
                    ) : null}
                    <div className="project-initiation-review-minutes">
                      <article>
                        <span>AI 评审纪要草稿</span>
                        <p>
                          {snapshot.projectTitle} 当前{formatReviewVoteSummary(reviewSignal)}；
                          {buildReviewDiscussionFollowUp(reviewSignal)}
                        </p>
                      </article>
                      <article>
                        <span>结论回写项目频道</span>
                        <p>
                          讨论区形成结论后，PMO 可记录通过或退回，并同步到 {snapshot.projectChannelId} 的项目频道。
                        </p>
                      </article>
                    </div>
                  </section>
                  {(() => {
                    const versionChain = buildInitiationVersionChain(
                      snapshot,
                      visibleSubmittedInitiations,
                      submittedInitiationReviewStatusById,
                      submittedInitiationReviewSignals,
                    );

                    return versionChain && snapshot.id === versionChain.entries[versionChain.entries.length - 1]?.id ? (
                      <section
                        aria-label={`BRD 版本链：${snapshot.projectTitle}`}
                        className="project-initiation-version-chain"
                      >
                        <div>
                          <span>BRD 版本链</span>
                          <strong>{versionChain.summary}</strong>
                        </div>
                        <ol>
                          {versionChain.entries.map((entry) => (
                            <li key={entry.id}>
                              <strong>{entry.label}</strong>
                              <span>{entry.submittedAt}</span>
                              <small>{entry.auditId}</small>
                            </li>
                          ))}
                        </ol>
                      </section>
                    ) : null;
                  })()}
                  {reviewStatus === 'revision_requested' ? (
                    <section
                      aria-label={`退回修订闭环：${snapshot.projectTitle}`}
                      className="project-initiation-revision-loop"
                    >
                      <div className="project-initiation-revision-loop-summary">
                        <span>退回修订闭环</span>
                        <strong>委员会结论：退回修改</strong>
                        <small>{reviewVoteDecision.summary ?? '投票：暂无投票'}</small>
                      </div>
                      <div className="project-initiation-revision-loop-status">
                        <span>{getProjectInitiationRevisionConfirmationLabel(snapshot, allChannelMessages)}</span>
                        <span>
                          BRD：{snapshot.brdDocumentId} v{snapshot.brdVersion}
                        </span>
                        <span>审计：{snapshot.auditId}</span>
                      </div>
                      <ul>
                        <li>补齐市场机会、用户调研或数据分析证据</li>
                        <li>修正目标收益、完成标准和核心假设</li>
                        <li>更新里程碑计划、资源估算和风险说明</li>
                      </ul>
                      <div className="project-initiation-revision-loop-actions">
                        <button
                          aria-label={`回到项目频道修订：${snapshot.projectTitle}`}
                          className="secondary-action compact"
                          onClick={() => handleOpenProjectChannel(snapshot.projectTitle, snapshot.projectChannelId)}
                          type="button"
                        >
                          回到项目频道修订
                        </button>
                        <button
                          aria-label={`重新进入评审线程：${snapshot.projectTitle}`}
                          className="primary-action compact"
                          onClick={() => handleStartSubmittedInitiationReview(snapshot)}
                          type="button"
                        >
                          重新进入评审线程
                        </button>
                      </div>
                    </section>
                  ) : null}
                  <div className="project-initiation-submission-actions">
                    <button
                      aria-label={
                        reviewStatus === 'revision_requested'
                          ? `回到项目频道修改：${snapshot.projectTitle}`
                          : `打开项目频道：${snapshot.projectTitle}`
                      }
                      className="secondary-action compact"
                      onClick={() => handleOpenProjectChannel(snapshot.projectTitle, snapshot.projectChannelId)}
                      type="button"
                    >
                      {reviewStatus === 'revision_requested' ? '修改材料' : '打开项目频道'}
                    </button>
                    {reviewStatus === 'revision_requested' ? (
                      <button
                        aria-label={`重新发起评审：${snapshot.projectTitle}`}
                        className="primary-action compact"
                        onClick={() => handleStartSubmittedInitiationReview(snapshot)}
                        type="button"
                      >
                        重新评审
                      </button>
                    ) : null}
                    {reviewStatus === 'submitted' ? (
                      <button
                        aria-label={`进入评审讨论：${snapshot.projectTitle}`}
                        className="primary-action compact"
                        onClick={() => handleStartSubmittedInitiationReview(snapshot)}
                        type="button"
                      >
                        进入评审讨论
                      </button>
                    ) : null}
                    {reviewStatus === 'waiting_votes' || reviewStatus === 'under_review' ? (
                      <>
                        <button
                          aria-label={`进入评审讨论：${snapshot.projectTitle}`}
                          className="secondary-action compact"
                          onClick={() => handleStartSubmittedInitiationReview(snapshot)}
                          type="button"
                        >
                          回到讨论
                        </button>
                        <button
                          aria-label={`记录讨论区通过结论：${snapshot.projectTitle}`}
                          className="primary-action compact"
                          disabled={!canRecordApprovalDecision}
                          onClick={() => handleReviewSubmittedInitiation(snapshot, 'approved')}
                          type="button"
                        >
                          记录通过
                        </button>
                        <button
                          aria-label={`记录讨论区退回结论：${snapshot.projectTitle}`}
                          className="secondary-action compact"
                          disabled={!canRecordRevisionDecision}
                          onClick={() => handleReviewSubmittedInitiation(snapshot, 'revision_requested')}
                          type="button"
                        >
                          记录退回
                        </button>
                      </>
                    ) : null}
                  </div>
                </article>
              );
            })()
          ))}
        </div>
      </section>
    );
  };

  const handleApplyCurrentInitiationSuggestion = () => {
    if (!selectedItem || !selectedInitiationTask || selectedInitiationTask.key === 'acceptance') {
      return;
    }

    const patch: Partial<ProjectPriorityItem> = {
      evidenceRefs: Array.from(
        new Set([...selectedItem.evidenceRefs, `channel:${selectedItem.channelId}`, `ai-brief:${selectedItem.id}`]),
      ),
    };

    if (selectedInitiationTask.key === 'marketOpportunity') {
      patch.marketOpportunity = selectedInitiationTask.proposedValue;
    } else if (selectedInitiationTask.key === 'userResearch') {
      patch.userResearch = selectedInitiationTask.proposedValue;
    } else if (selectedInitiationTask.key === 'currentDataAnalysis') {
      patch.currentDataAnalysis = selectedInitiationTask.proposedValue;
    } else if (selectedInitiationTask.key === 'scope') {
      patch.scope = selectedInitiationTask.proposedValue;
      patch.nonGoals =
        selectedItem.nonGoals ||
        '不在立项阶段承诺完整交付排期，不替代 DeliveryHub 的项目执行真相，不绕过频道治理审批。';
      patch.risks =
        selectedItem.risks && selectedItem.risks.length > 0
          ? selectedItem.risks
          : ['证据样本可能偏向近期高频反馈。', '实现成本需要工程负责人二次校准。', '核心指标需要在评审后绑定真实数据源。'];
    }

    handleSelectBriefSection(selectedInitiationTask.key);
    patchSelectedProject(patch);
  };

  const handleSubmitToReviewPool = () => {
    if (!selectedItem || selectedInitiationReview?.status !== 'ready') {
      return;
    }

    const snapshot: ProjectInitiationSnapshot = {
      ...createInitiationSnapshotFromPriorityItem(
        selectedItem,
        selectedPrecheck?.milestones.map((milestone) => `${milestone.timeframe} ${milestone.title}`),
      ),
      status: 'submitted',
    };

    patchSelectedProject({ status: 'submitted' });
    setReviewPoolSubmissionById((current) => ({
      ...current,
      [selectedItem.id]: true,
    }));
    setLocalSubmittedInitiations((current) =>
      current.some((item) => item.id === snapshot.id) ? current : [snapshot, ...current],
    );
    setSubmittedInitiationReviewStatusById((current) => ({
      ...current,
      [snapshot.id]: 'submitted',
    }));
    onUpsertSubmittedInitiation?.(snapshot);
    onOpenInitiationReviewDiscussion?.(snapshot);
  };

  // 可行性 go → 生成立项 BRD 草案（F11 最高价值桥接）：把四维评估经既有构建器折成真实立项快照，
  // 走与画布/优先级提交同一条持久化通道（onUpsertSubmittedInitiation），落进立项审核池。不新建平行管线。
  const handleGenerateInitiationBrdDraftFromFeasibility = (candidate: FeasibilityCandidate) => {
    if (candidate.assessment.recommendation !== 'go' || !onUpsertSubmittedInitiation) {
      return;
    }

    const draftChannelId = candidate.subject.channelId ?? channelId;
    const now = new Date().toISOString();
    const draft = buildInitiationBrdDraftFromFeasibility({
      assessment: candidate.assessment,
      subject: candidate.subject,
      channelId: draftChannelId,
      actorId: FEASIBILITY_DRAFT_ACTOR_ID,
      now,
    });
    const brd = buildDefaultProjectBrdDocument({
      channelId: draft.channelId,
      createdAt: draft.createdAt,
      projectTitle: draft.projectTitle,
      sectionContent: draft.sectionContent,
      sourceRefs: draft.sourceRefs,
    });
    const snapshot = createProjectInitiationSnapshot({
      brd,
      committeeReviewerIds: ['member-project-management-admin', 'member-pmo', 'member-tech-lead'],
      involvedDomainIds: [draft.channelId],
      milestones: ['M1 方案与四维基线评审', 'M2 灰度验证', 'M3 效果复盘'],
      now,
      ownerId: FEASIBILITY_DRAFT_ACTOR_ID,
      partnerIds: ['member-product', 'member-tech-lead'],
      projectType: 'scale_growth',
      resourceEstimate: `可行性综合评分 ${candidate.assessment.overallScore}，待委员会评审校准资源估算`,
      submittedBy: FEASIBILITY_DRAFT_ACTOR_ID,
    });

    setLocalSubmittedInitiations((current) =>
      current.some((item) => item.id === snapshot.id) ? current : [snapshot, ...current],
    );
    setSubmittedInitiationReviewStatusById((current) => ({
      ...current,
      [snapshot.id]: 'submitted',
    }));
    setFeasibilityBrdDraftStatusById((current) => ({ ...current, [candidate.subject.id]: snapshot.id }));
    // P2-③：生成立项 BRD 即等于评审人在门上放行，把该候选的人工闸门决策标记为「已通过门」。
    setFeasibilityGateDecisions((current) => ({ ...current, [candidate.subject.id]: 'approved' }));
    onUpsertSubmittedInitiation(snapshot);
  };

  const handleSelectScenario = (scenario: ProjectManagementScenarioKey) => {
    setUncontrolledActiveScenario(scenario);
    onScenarioChange?.(scenario);

    if (scenario === 'intake') {
      const isSelectedInIntakeQueue = scenarioModel.intakeQueue.some((item) => item.id === selectedProjectId);

      if (!isSelectedInIntakeQueue && preferredIntakeItem) {
        selectProject(preferredIntakeItem.id);
      }
    }
  };

  // 空态引导（NN/g：说清为什么空 + 给出下一步动作 + 不留死路）。空态给一个真实可点的下一步——
  // 下游场景缺原料时跳到上游场景（handleSelectScenario），筛选无结果时清空筛选——都复用既有机制，不伪造内容。
  const renderScenarioEmptyState = (options: {
    ctaLabel?: string;
    hint: string;
    onCta?: () => void;
    title: string;
  }) => (
    <div className="project-scenario-empty" role="status">
      <strong>{options.title}</strong>
      <p>{options.hint}</p>
      {options.ctaLabel && options.onCta ? (
        <button className="secondary-action compact" onClick={options.onCta} type="button">
          {options.ctaLabel}
        </button>
      ) : null}
    </div>
  );

  const togglePriorityPacket = (projectId: string) => {
    setExpandedPriorityPacketProjectId((current) => (current === projectId ? undefined : projectId));
    selectProject(projectId);
  };

  const togglePriorityMeetingGroup = (groupKey: ProjectPriorityMeetingGroupKey) => {
    setExpandedPriorityMeetingGroups((current) => ({ ...current, [groupKey]: !current[groupKey] }));
  };

  const renderPriorityMeetingGroup = (options: {
    content: ReactNode;
    count: number;
    groupKey: ProjectPriorityMeetingGroupKey;
    label: string;
    summary: string;
  }) => {
    const isExpanded = Boolean(expandedPriorityMeetingGroups[options.groupKey]);

    return (
      <section className="project-priority-collapsible-group" key={options.groupKey}>
        <button
          aria-expanded={isExpanded}
          aria-label={`折叠分组：${options.label}`}
          onClick={() => togglePriorityMeetingGroup(options.groupKey)}
          type="button"
        >
          <span aria-hidden="true">{isExpanded ? '▾' : '▸'}</span>
          <strong>{options.label}</strong>
          <span className="project-priority-collapsible-count">{options.count}</span>
          <small>{options.summary}</small>
        </button>
        {isExpanded ? <div className="project-priority-collapsible-group-body">{options.content}</div> : null}
      </section>
    );
  };

  const renderProjectLifecycleSpine = () => {
    // 战略层三页（战略拆解/路线图/可行性）此时还没有具体项目，项目生命周期动线在这里没有对象，
    // 属于噪音——只在非战略场景（组合/执行/复盘）展示。
    if (!isProjectManagementChannel || !shouldShowProjectLifecycleSpineForScenario(activeScenario)) {
      return null;
    }

    const { stageCounts } = projectManagementLifecycleProjection;
    const nodeStates = resolveProjectLifecycleSpineNodeStates(stageCounts);
    const spineFilterSummary = buildProjectLifecycleSpineFilterSummary(spineStageFilter, stageCounts);

    return (
      <div
        className={
          isLifecycleSpineExpanded
            ? 'project-lifecycle-spine-shell expanded'
            : 'project-lifecycle-spine-shell collapsed'
        }
      >
        <button
          aria-expanded={isLifecycleSpineExpanded}
          aria-label={isLifecycleSpineExpanded ? '收起项目生命周期动线' : '展开项目生命周期动线'}
          className="project-lifecycle-spine-toggle"
          onClick={() => setLifecycleSpineOverride(!isLifecycleSpineExpanded)}
          type="button"
        >
          <span aria-hidden="true">{isLifecycleSpineExpanded ? '▾' : '▸'}</span>
          项目生命周期动线
          {spineFilterSummary && !isLifecycleSpineExpanded ? (
            <em className="project-lifecycle-spine-toggle-filter">{spineFilterSummary}</em>
          ) : null}
        </button>
        {isLifecycleSpineExpanded ? (
          <>
            <nav aria-label="项目生命周期动线" className="project-lifecycle-spine">
              {projectLifecycleSpineStages.map((stage) => (
                <button
                  aria-label={`按生命周期阶段过滤：${stage.label}`}
                  aria-pressed={spineStageFilter === stage.key}
                  className={`spine-${nodeStates[stage.key]}`}
                  key={stage.key}
                  onClick={() => setSpineStageFilter((current) => toggleProjectLifecycleSpineFilter(current, stage.key))}
                  type="button"
                >
                  <span>{countProjectLifecycleSpineStageProjects(stage.key, stageCounts)}</span>
                  <strong>{stage.label}</strong>
                  <small>{stage.description}</small>
                </button>
              ))}
            </nav>
            {spineFilterSummary ? (
              <div className="project-lifecycle-spine-filter-bar" role="status">
                <span>{spineFilterSummary}</span>
                <button aria-label="清除生命周期阶段过滤" onClick={() => setSpineStageFilter(undefined)} type="button">
                  清除过滤
                </button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    );
  };

  const renderBusinessPlanCanvas = () => {
    if (!selectedInitiationBrief) {
      return null;
    }

    const activeExtraBlock = selectedBusinessPlanExtraBlocks.find((block) => block.id === activeBusinessPlanExtraBlockId);
    const activeSection = activeExtraBlock
      ? undefined
      : selectedInitiationBrief.sections.find((section) => section.key === activeBriefSection) ?? selectedInitiationBrief.sections[0];

    return (
      <section aria-label="业务方案画布" className="project-business-plan-canvas">
        <div className="project-business-plan-canvas-header">
          <div>
            <span>画布模板</span>
            <h3>业务需求文档</h3>
            <p>固定模板块不可删除；逐块补齐后进入 AI 评审和项目优先级排序。</p>
          </div>
          <button className="secondary-action" onClick={handleAddBusinessPlanBlock} type="button">
            新增补充块
          </button>
        </div>
        <div className="project-brief-status-strip">
          <span>BRD {selectedInitiationBrief.readinessScore}%</span>
          <span>{selectedInitiationReview?.status === 'ready' ? '可评审' : '补证据中'}</span>
        </div>
        <div className="project-business-plan-canvas-grid">
          <div className="project-business-plan-block-rail" aria-label="业务方案模板块">
            <div className="project-business-plan-lock-note">
              <strong>固定块</strong>
              <span>模板章节只能编辑，不可删除。</span>
            </div>
            {selectedInitiationBrief.sections.map((section) => (
              <button
                aria-label={`编辑${section.label}`}
                className={
                  !activeExtraBlock && section.key === activeSection?.key
                    ? 'project-business-plan-block selected'
                    : 'project-business-plan-block'
                }
                key={section.key}
                onClick={() => handleSelectBriefSection(section.key)}
                type="button"
              >
                <strong>{section.label}</strong>
                <span>{section.value.startsWith('待补充') ? '待补充' : '已生成'}</span>
              </button>
            ))}
            {selectedBusinessPlanExtraBlocks.length > 0 ? (
              <div className="project-business-plan-extra-blocks">
                <span>新增块</span>
                {selectedBusinessPlanExtraBlocks.map((block) => (
                  <button
                    aria-label={`编辑${block.title}`}
                    className={
                      block.id === activeExtraBlock?.id
                        ? 'project-business-plan-block selected custom'
                        : 'project-business-plan-block custom'
                    }
                    key={block.id}
                    onClick={() => setActiveBusinessPlanExtraBlockId(block.id)}
                    type="button"
                  >
                    <strong>{block.title}</strong>
                    <span>{block.value.trim() ? '已填写' : '待补充'}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <article aria-label="业务方案块编辑" className="project-business-plan-editor">
            {activeExtraBlock ? (
              <>
                <div className="project-business-plan-editor-heading">
                  <span>新增块</span>
                  <strong>{activeExtraBlock.title}</strong>
                </div>
                <label>
                  {activeExtraBlock.title}
                  <textarea
                    aria-label={activeExtraBlock.title}
                    onChange={(event) => handleBusinessPlanExtraBlockValueChange(activeExtraBlock.id, event.currentTarget.value)}
                    placeholder="补充特殊约束、评审问题、备选方案或业务例外。"
                    value={activeExtraBlock.value}
                  />
                </label>
              </>
            ) : activeSection ? (
              <>
                <div className="project-business-plan-editor-heading">
                  <span>{activeSection.aiPrompt}</span>
                  <strong>{activeSection.label}</strong>
                </div>
                <label>
                  {activeSection.label}
                  <textarea
                    aria-label={activeSection.label}
                    value={activeSection.value}
                    onChange={(event) => patchBriefSectionValue(activeSection, event.currentTarget.value)}
                  />
                </label>
              </>
            ) : null}
          </article>
        </div>
        <div className="project-priority-guided-list">
          <article>
            <strong>AI 评审状态</strong>
            <span>
              {selectedInitiationReview?.nextAction} · BRD {selectedInitiationBrief.readinessScore}%
            </span>
          </article>
        </div>
      </section>
    );
  };

  const renderBusinessPlanWindow = () => {
    if (!isBusinessPlanWindowOpen || !selectedItem || !selectedInitiationBrief) {
      return null;
    }

    return (
      <div className="project-business-plan-window-backdrop" role="presentation">
        <section
          aria-label={`${selectedItem.title} 业务方案 Canvas`}
          aria-modal="true"
          className="project-business-plan-window"
          role="dialog"
        >
          <div className="project-business-plan-window-header">
            <div>
              <span>Project document canvas</span>
              <h2>{selectedItem.title} 业务方案</h2>
              <p>在独立 Canvas 窗口里编辑业务需求文档；立项池继续保留判断和评审入口。</p>
            </div>
            <button
              aria-label="关闭业务方案 Canvas"
              className="icon-button"
              onClick={handleCloseBusinessPlan}
              type="button"
            >
              X
            </button>
          </div>
          {renderBusinessPlanCanvas()}
        </section>
      </div>
    );
  };

  const renderProjectOverviewPanel = () => {
    const statusEntries = Object.entries(projectOverview.statusDistribution).filter(([, count]) => count > 0);
    const riskEntries = (['critical', 'warning', 'normal'] as ProjectRiskLevel[]).map((riskLevel) => ({
      count: overviewItems.filter((project) => project.riskLevel === riskLevel).length,
      key: riskLevel,
      label: projectRiskLabelByLevel[riskLevel],
    }));
    let distributionCursor = 0;
    const distributionSegments = statusEntries.map(([stage, count], index) => {
      const start = distributionCursor;
      const end = distributionCursor + (count / Math.max(1, projectOverview.projectCount)) * 100;
      distributionCursor = end;

      return {
        color: projectStatusDistributionPalette[index % projectStatusDistributionPalette.length],
        count,
        end,
        label: projectStageLabelByStage[stage as ProjectChannelStage],
        stage,
        start,
      };
    });
    const distributionStyle: CSSProperties = {
      background:
        distributionSegments.length > 0
          ? `conic-gradient(${distributionSegments
              .map((segment) => `${segment.color} ${segment.start}% ${segment.end}%`)
              .join(', ')})`
          : '#e2e8f0',
    };
    const distributionLabel = `项目状态分布：${distributionSegments
      .map((segment) => `${segment.label} ${segment.count} 个项目`)
      .join('，')}`;
    // #5「现在该关注谁」：直接用生命周期投影的全量注意队列（立项被退回 / 高风险 / 缺效果证据 /
    // 知识待回流），按 critical→warning→info 已排好序。空队列即组合健康，给一句安心话，而不是空看板。
    const overviewAttentionItems = projectManagementLifecycleProjection.attentionQueue;
    const overviewChannelByProjectId = new Map(
      projectManagementLifecycleProjection.projects.map((project) => [project.id, project.channelId]),
    );
    // #5「组合健康」一句话答案：把在管项目、需关注数、S 级、资源压力压成一条摘要，替代原先并列的三块指标卡。
    const overviewHealthTone = overviewAttentionItems.some((item) => item.tone === 'critical')
      ? 'critical'
      : overviewAttentionItems.length > 0
        ? 'warning'
        : 'healthy';
    // 需关注收成一行 banner（Design C）：每个受关注项目只出现一次，避免与下方组合表的项目行重复；
    // 详情（原因 / 下一步）保留在悬浮提示里，点项目名直达项目频道处理。
    const overviewAttentionProjects: typeof overviewAttentionItems = [];
    const overviewAttentionSeen = new Set<string>();
    for (const item of overviewAttentionItems) {
      if (!overviewAttentionSeen.has(item.projectId)) {
        overviewAttentionSeen.add(item.projectId);
        overviewAttentionProjects.push(item);
      }
    }
    const renderOverviewRiskStars = (project: ProjectOverviewInput) => {
      const starCount = resolveOverviewRiskStars(project);

      return (
        <span
          aria-label={`${project.title} 风险等级 ${starCount} 星`}
          className={`project-risk-stars level-${starCount}`}
        >
          {Array.from({ length: 5 }).map((_, index) => (
            <span aria-hidden="true" className={index < starCount ? 'active' : undefined} key={index}>
              ★
            </span>
          ))}
        </span>
      );
    };
    const selectedOverviewInitiationSnapshot = selectedOverviewProject
      ? allSubmittedInitiations.find(
          (snapshot) =>
            snapshot.projectTitle === selectedOverviewProject.title ||
            snapshot.projectChannelId === selectedOverviewProject.projectChannelId,
        )
      : undefined;
    const selectedOverviewInitiationStatus = selectedOverviewInitiationSnapshot
      ? getInitiationSnapshotReviewStatus(
          selectedOverviewInitiationSnapshot,
          submittedInitiationReviewStatusById,
          submittedInitiationReviewSignals,
        )
      : undefined;
    const matchesOverviewSavedView = (project: ProjectOverviewInput, filter: ProjectOverviewSavedViewFilter) => {
      switch (filter) {
        case 'blocked':
          return project.riskLevel !== 'normal' || resolveOverviewRiskStars(project) >= 4;
        case 'pending_review':
          return project.stage === 'submitted_for_initiation' || project.stage === 'under_committee_review';
        case 'resource_conflicts':
          return project.resourcePressure === 'high';
        case 'mine':
          return true;
        case 'all':
        default:
          return true;
      }
    };
    const sortOverviewItemsForSavedView = (
      projects: ProjectOverviewInput[],
      filter: ProjectOverviewSavedViewFilter,
    ) => {
      if (filter === 'pending_review') {
        return [...projects].sort((left, right) =>
          projectStageLabelByStage[left.stage].localeCompare(projectStageLabelByStage[right.stage], 'zh-CN'),
        );
      }

      if (filter === 'resource_conflicts') {
        const pressureWeight: Record<ProjectResourcePressure, number> = { high: 3, low: 1, medium: 2 };

        return [...projects].sort(
          (left, right) =>
            pressureWeight[right.resourcePressure] - pressureWeight[left.resourcePressure] ||
            right.progressPercent - left.progressPercent,
        );
      }

      if (filter === 'blocked') {
        return [...projects].sort((left, right) => resolveOverviewRiskStars(right) - resolveOverviewRiskStars(left));
      }

      return projects;
    };
    const visibleOverviewItems = sortOverviewItemsForSavedView(
      overviewItems.filter(
        (project) =>
          matchesOverviewSavedView(project, projectOverviewSavedViewFilter) &&
          matchesProjectLifecycleSpineFilter(
            spineStageFilter,
            lifecycleStageByProjectKey.get(project.projectChannelId) ?? lifecycleStageByProjectKey.get(project.title),
          ),
      ),
      projectOverviewSavedViewFilter,
    );
    const overviewSavedViews = buildProjectManagementSavedViews({
      counts: {
        blocked: overviewItems.filter((project) => matchesOverviewSavedView(project, 'blocked')).length,
        myProjects: projectTrackingItems.length,
        pendingReview: overviewItems.filter((project) => matchesOverviewSavedView(project, 'pending_review')).length,
        resourceConflicts: projectResourceCapacityModel.conflicts.length,
        total: overviewItems.length,
      },
      role: 'pmo',
    });
    const activeOverviewSavedViewLabel =
      overviewSavedViews.find((view) => view.filterKey === projectOverviewSavedViewFilter)?.label ?? '全部项目';
    const handleSelectOverviewSavedView = (viewId: string) => {
      const filter = overviewSavedViews.find((view) => view.id === viewId)?.filterKey ?? 'all';
      setProjectOverviewSavedViewFilter(filter);

      // F2：选择本身仍统一保存在 selectedProjectId，这里仅在被筛掉时收起总览详情（不清空全局选择）。
      if (selectedOverviewProject && !matchesOverviewSavedView(selectedOverviewProject, filter)) {
        setIsOverviewDetailDismissed(true);
      }
    };
    // F2：总览行 → 统一选择。命中优先级项则写入 selectedProjectId；否则（例如尚未通过评审的
    // 立项快照，没有对应优先级项）优雅兜底，仅按 channelId 展示其总览详情，不影响其它视图选择。
    const handleSelectOverviewProject = (project: ProjectOverviewInput) => {
      const matchingPriorityItem = priorityItems.find(
        (item) =>
          resolveProjectChannelId(item) === project.projectChannelId || item.title === project.title,
      );

      if (matchingPriorityItem) {
        selectProject(matchingPriorityItem.id);
        return;
      }

      setSelectedOverviewFallbackChannelId(project.projectChannelId);
      setIsOverviewDetailDismissed(false);
    };
    // F9：从总览交叉跳转到优先级管理（排序的唯一真相来源）。先做统一选择，再复用既有场景切换，
    // 使优先级视图定位到同一项目，避免「两个视图各说各的 top 项目」。
    const handleViewOverviewRankInPriority = (project: ProjectOverviewInput) => {
      handleSelectOverviewProject(project);
      handleSelectScenario('priority');
    };
    const submittedReviewStatuses = allSubmittedInitiations.map((snapshot) =>
      getInitiationSnapshotReviewStatus(
        snapshot,
        submittedInitiationReviewStatusById,
        submittedInitiationReviewSignals,
      ),
    );
    const highRiskStarCount = overviewItems.filter((project) => resolveOverviewRiskStars(project) >= 4).length;
    const progressBehindCount = overviewItems.filter((project) => project.progressPercent < 30).length;
    const intakeEvidenceGapCount = scenarioModel.intakeQueue.filter((item) => item.reviewStatus !== 'ready').length;
    const brdGapCount = scenarioModel.intakeQueue.reduce((total, item) => total + item.missingFields.length, 0);
    const pendingReviewCount =
      scenarioModel.intakeQueue.filter((item) => item.reviewStatus === 'ready').length +
      submittedReviewStatuses.filter((status) => status === 'submitted' || status === 'waiting_votes').length;
    const votingPendingCount = submittedReviewStatuses.filter(
      (status) => status === 'waiting_votes' || status === 'under_review',
    ).length;
    const readyForPriorityCount = rankedItems.filter(
      (entry) => entry.review.status === 'ready' && entry.item.status !== 'approved',
    ).length;
    const sGradeCount = overviewItems.filter((project) => project.grade === 'S').length;
    const averageRequirementProgress = Math.round(
      projectTrackingItems.reduce((total, item) => total + item.requirementProgress, 0) /
        Math.max(projectTrackingItems.length, 1),
    );
    // 组合表切面：把当前可见项目按选中切面（风险/资源/进度）再排序；分布切面保留 saved-view 顺序。
    const overviewPressureWeight: Record<ProjectResourcePressure, number> = { high: 3, medium: 2, low: 1 };
    const facetSortedOverviewItems =
      overviewFacet === 'risk'
        ? [...visibleOverviewItems].sort((a, b) => resolveOverviewRiskStars(b) - resolveOverviewRiskStars(a))
        : overviewFacet === 'resource'
          ? [...visibleOverviewItems].sort(
              (a, b) =>
                overviewPressureWeight[b.resourcePressure] - overviewPressureWeight[a.resourcePressure] ||
                b.progressPercent - a.progressPercent,
            )
          : overviewFacet === 'progress'
            ? [...visibleOverviewItems].sort((a, b) => a.progressPercent - b.progressPercent)
            : visibleOverviewItems;
    // 切面摘要：一句话给出该视角的关键计数（替代原先并列的风险 / 资源两张条形图）。
    const criticalRiskCount = riskEntries.find((entry) => entry.key === 'critical')?.count ?? 0;
    const warningRiskCount = riskEntries.find((entry) => entry.key === 'warning')?.count ?? 0;
    const overviewFacetSummary: { chips: Array<{ label: string; hot?: boolean }>; note: string } =
      overviewFacet === 'risk'
        ? {
            chips: [
              { hot: highRiskStarCount > 0, label: `高风险星级 ${highRiskStarCount}` },
              { label: `风险预警 ${warningRiskCount}` },
              { label: `阻塞级 ${criticalRiskCount}` },
            ],
            note: '表按风险等级降序',
          }
        : overviewFacet === 'resource'
          ? {
              chips: [
                { hot: projectOverview.resourcePressure.high > 0, label: `高压力 ${projectOverview.resourcePressure.high}` },
                { label: `中压力 ${projectOverview.resourcePressure.medium}` },
                { label: `低压力 ${projectOverview.resourcePressure.low}` },
              ],
              note: '表按资源压力降序',
            }
          : overviewFacet === 'progress'
            ? {
                chips: [
                  { hot: progressBehindCount > 0, label: `进度落后 ${progressBehindCount}` },
                  { label: `组合均值 ${averageRequirementProgress}%` },
                ],
                note: '表按进度升序（最落后在前）',
              }
            : {
                chips: distributionSegments.map((segment) => ({ label: `${segment.label} ${segment.count}` })),
                note: '按生命周期阶段聚合',
              };
    const hasRecordedTrackingEffect = (item: ProjectTrackingItem) => {
      const summary = trackingEffectSummaryByProjectId[item.id] ?? item.effectSummary;

      return summary.trim().length > 0 && !isPlaceholderProjectEffectSummary(summary);
    };
    const trackingNeedsEffectCount = projectTrackingItems.filter((item) => !hasRecordedTrackingEffect(item)).length;
    const trackingMissingOwnerCount = projectTrackingItems.reduce(
      (total, item) => total + item.missingOwnerRequirementCount,
      0,
    );
    const trackingMissingPrdCount = projectTrackingItems.reduce(
      (total, item) => total + item.missingPrdLinkRequirementCount,
      0,
    );
    const retrospectiveReadyCount = retrospectiveItems.filter(
      (item) => getProjectRetrospectiveRecommendedEntryLabel(item) === '生成项目频道复盘文档',
    ).length;
    const retrospectiveEffectBlockedCount = retrospectiveItems.filter(
      (item) =>
        !item.effectRecapSummary ||
        item.effectRecapConfirmation?.statusLabel === '数据需补充' ||
        item.effectRecapConfirmation?.statusLabel === '需要复盘讨论',
    ).length;
    const retrospectiveKnowledgePendingCount = retrospectiveItems.filter(
      (item) =>
        !item.knowledgeProposalSummary ||
        item.knowledgeProposalConfirmation?.statusLabel === '补充证据' ||
        item.knowledgeProposalConfirmation?.statusLabel === '有异议',
    ).length;
    const learningArchivedCount = retrospectiveItems.filter(
      (item) => item.learningArchiveConfirmation?.statusLabel === '已归档',
    ).length;
    // ④：把已算好的计数折算成一组命名健康维度（进度/风险/资源/材料/评审），每个可下钻。
    const portfolioHealthDimensions = buildPortfolioHealthDimensions({
      averageRequirementProgress,
      highRiskProjects: highRiskStarCount,
      resourceHighPressure: projectOverview.resourcePressure.high,
      resourceConflicts: projectResourceCapacityModel.conflicts.length,
      brdGapCount,
      intakeEvidenceGaps: intakeEvidenceGapCount,
      pendingReviews: pendingReviewCount,
      votingPending: votingPendingCount,
    });
    // ①：把必赢战役卷成「战略 → 组合」spine——每支战役的对齐 / 覆盖 / 健康，让 ④ 能 roll-up 到 ① 产出的战役。
    const strategyBetRollup = buildStrategyBetRollup(strategyBets);
    const strategyBetRollupSummary = summarizeStrategyBetRollup(strategyBetRollup);
    const overviewActionRadarGroups: ProjectOverviewActionRadarGroup[] = [
      {
        items: [
          {
            detail: '来自项目风险等级、材料质量和生命周期阶段。',
            label: '关键风险',
            value: `${projectOverview.riskCount}`,
          },
          {
            detail: '四星以上项目需要 PMO 或 Owner 主动确认风险处理口径。',
            label: '高风险星级',
            value: `${highRiskStarCount}`,
          },
          {
            detail: '进度低于 30% 的项目需要确认阻塞项、范围或里程碑。',
            label: '进度落后',
            value: `${progressBehindCount}`,
          },
          {
            detail: '高资源压力项目会挤占本期研发、评审或运营窗口。',
            label: '高资源压力',
            value: `${projectOverview.resourcePressure.high}`,
          },
        ],
        label: '风险与资源',
        scenario: 'handoff',
        summary: '先处理会影响承诺和组织资源的项目。',
        tone: highRiskStarCount > 0 || projectOverview.resourcePressure.high > 0 ? 'warning' : 'success',
      },
      {
        items: [
          {
            detail: '包括已补齐材料的立项任务和等待评委表态的提案。',
            label: '待评审立项',
            value: `${pendingReviewCount}`,
          },
          {
            detail: 'AI 判断仍需补齐市场机会、用户证据、数据基线或范围边界。',
            label: '补证项目',
            value: `${intakeEvidenceGapCount}`,
          },
          {
            detail: '讨论区评审线程已经存在，但投票尚未形成明确结论。',
            label: '投票待收敛',
            value: `${votingPendingCount}`,
          },
          {
            detail: '立项材料缺口总数，回到项目频道 Canvas 补齐。',
            label: 'BRD 缺口',
            value: `${brdGapCount}`,
          },
        ],
        label: '立项评审',
        scenario: 'intake',
        summary: '把立项推进留在讨论区和项目频道里完成。',
        tone: intakeEvidenceGapCount > 0 || votingPendingCount > 0 ? 'warning' : 'info',
      },
      {
        items: [
          {
            detail: '本轮可进入统一模型比较、等待委员会排序的项目。',
            label: '待排序项目',
            value: `${readyForPriorityCount}`,
          },
          {
            detail: 'S 级项目需要优先保障资源、节奏和跨频道同步。',
            label: 'S级保障',
            value: `${sGradeCount}`,
          },
          {
            detail: 'AI 建议分和委员会分差异最大的校准点。',
            label: '模型校准',
            value: `${priorityCalibrationGaps.length}`,
          },
          {
            detail: '优先级发布后仍有资源冲突、待确认或需协调的频道回执。',
            label: '发布回执',
            value: `${prioritySyncAttentionReceipts.length}`,
          },
        ],
        label: '优先级决策',
        scenario: 'priority',
        summary: '帮助委员会从评分转向资源取舍。',
        tone: priorityCalibrationGaps.length > 0 || prioritySyncAttentionReceipts.length > 0 ? 'warning' : 'success',
      },
      {
        items: [
          {
            detail: '已立项项目需求完成度均值，来源于内置 List 或外部执行系统。',
            label: '需求推进',
            value: `${averageRequirementProgress}%`,
          },
          {
            detail: '需要 Owner 补充上线效果、分析链接或样本口径。',
            label: '待效果回收',
            value: `${trackingNeedsEffectCount}`,
          },
          {
            detail: '未完成需求缺负责人会影响责任闭环。',
            label: 'Owner 缺口',
            value: `${trackingMissingOwnerCount}`,
          },
          {
            detail: '未完成需求缺 PRD 链接会影响范围和验收口径。',
            label: 'PRD 缺口',
            value: `${trackingMissingPrdCount}`,
          },
        ],
        label: '交付跟进',
        scenario: 'handoff',
        summary: '从组合视角看需求、风险和效果是否闭环。',
        tone: trackingNeedsEffectCount > 0 || trackingMissingOwnerCount > 0 || trackingMissingPrdCount > 0 ? 'warning' : 'success',
      },
      {
        items: [
          {
            detail: '需要生成项目频道 Canvas 复盘文档的候选项目。',
            label: '复盘准备',
            value: `${retrospectiveReadyCount}`,
          },
          {
            detail: '上线效果证据不足或项目频道要求复盘讨论。',
            label: '效果待补证',
            value: `${retrospectiveEffectBlockedCount}`,
          },
          {
            detail: '知识提案尚未形成或仍等待项目频道确认。',
            label: '知识待回流',
            value: `${retrospectiveKnowledgePendingCount}`,
          },
          {
            detail: '已经由项目频道确认并沉淀为后续项目上下文。',
            label: '学习归档',
            value: `${learningArchivedCount}`,
          },
        ],
        label: '复盘学习',
        scenario: 'learning',
        summary: '把上线结果转成经验、知识和模型校准输入。',
        tone: retrospectiveEffectBlockedCount > 0 || retrospectiveKnowledgePendingCount > 0 ? 'warning' : 'info',
      },
    ];
    const lifecycleStageEntries = (Object.entries(projectManagementLifecycleProjection.stageCounts) as Array<
      [ProjectLifecycleStage, number]
    >).filter(([, count]) => count > 0);
    const p1AttentionItems = projectManagementLifecycleProjection.attentionQueue.slice(0, 3);
    const p1AgentTasks = projectManagementAgentQueue.items.slice(0, 3);
    const primaryAgentTask = p1AgentTasks[0];
    const p2ActionPackets = projectManagementActionPackets.packets.slice(0, 3);
    const p2PrimaryActionPacket = p2ActionPackets[0];
    const overviewExecutionTargetSystem = resolveProjectExecutionTargetSystem(selectedExecutionSystem);
    const overviewExecutionMappingValidation = validateProjectManagementExternalMapping({
      mapping: projectExecutionSystemMappingValuesByKey[selectedExecutionSystem],
      targetSystem: overviewExecutionTargetSystem,
    });
    const projectGovernanceCadence = buildProjectManagementGovernanceCadence({
      counts: {
        actionPacketsRequiringApproval: projectManagementActionPackets.summary.requiresApproval,
        automationConfirmations: projectManagementAutomationPreview.summary.requiresApproval,
        averageRequirementProgress,
        brdGapCount,
        highRiskProjects: highRiskStarCount,
        intakeEvidenceGaps: intakeEvidenceGapCount,
        learningArchived: learningArchivedCount,
        mappingMissingFields: overviewExecutionMappingValidation.missingFields.length,
        pendingInitiationReviews: pendingReviewCount,
        priorityCalibrationGaps: priorityCalibrationGaps.length,
        publishReceiptsAttention: prioritySyncAttentionReceipts.length,
        readyForPriority: readyForPriorityCount,
        resourceConflicts: projectResourceCapacityModel.conflicts.length,
        retrospectiveEffectBlocked: retrospectiveEffectBlockedCount,
        retrospectiveKnowledgePending: retrospectiveKnowledgePendingCount,
        retrospectiveReady: retrospectiveReadyCount,
        sGradeProjects: sGradeCount,
        trackingMissingOwners: trackingMissingOwnerCount,
        trackingMissingPrd: trackingMissingPrdCount,
        trackingNeedsEffect: trackingNeedsEffectCount,
        votingPending: votingPendingCount,
      },
      mappingStatus: overviewExecutionMappingValidation.status,
      now: projectManagementLifecycleProjectionNow,
      sourceRefs: [
        'project-management:overview',
        `execution-system:${overviewExecutionTargetSystem}`,
        ...projectManagementOperationalExport.audit.sourceRefs.slice(0, 6),
      ],
    });
    const projectCommitteeMeeting = buildProjectManagementCommitteeMeeting({
      cadence: projectGovernanceCadence,
      committeeName: '项目管理委员会',
      facilitatorId: 'member-pmo',
      now: projectManagementLifecycleProjectionNow,
    });
    const projectCommitteeFollowThrough = buildProjectManagementCommitteeFollowThrough({
      meeting: projectCommitteeMeeting,
      now: projectManagementLifecycleProjectionNow,
      publishedBy: 'member-pmo',
    });
    const projectCommitteeActionReceipts = buildProjectManagementCommitteeActionReceipts({
      followThrough: projectCommitteeFollowThrough,
      now: projectManagementCommitteeReceiptCheckNow,
    });
    const projectCommitteeEscalationPlan = buildProjectManagementCommitteeEscalationPlan({
      actionReceipts: projectCommitteeActionReceipts,
      generatedBy: 'member-pmo',
      now: projectManagementCommitteeReceiptCheckNow,
    });
    const projectCommitteeClosureEvidence = buildProjectManagementCommitteeClosureEvidence({
      escalationPlan: projectCommitteeEscalationPlan,
      generatedBy: 'member-pmo',
      now: projectManagementCommitteeReceiptCheckNow,
    });

    return (
      <section aria-label="项目组合总览" className="project-management-scenario-panel project-management-overview">
        <div className="project-priority-section-heading">
          <div>
            <h3>项目总览</h3>
            <p>一屏先答两个问题：组合健康吗、现在该关注谁；治理看板收进下方按需展开的工具抽屉。</p>
          </div>
        </div>
        <section
          aria-label="组合健康"
          className={`project-management-overview-scorecard tone-${overviewHealthTone}`}
        >
          <div className="project-management-overview-scorecard-verdict">
            <strong>{overviewHealthTone === 'healthy' ? projectOverview.projectCount : overviewAttentionItems.length}</strong>
            <p className="project-management-overview-scorecard-headline">
              {overviewHealthTone === 'healthy'
                ? `组合健康：${projectOverview.projectCount} 个在管项目，暂无需要 PMO 立即介入的异常。`
                : `${overviewAttentionItems.length} 个项目需关注：先处理下方「需关注」清单，再看组合明细。`}
            </p>
            <dl className="project-management-overview-scorecard-metrics">
              <div>
                <dt>在管项目</dt>
                <dd>{projectOverview.projectCount}</dd>
              </div>
              <div className={overviewAttentionItems.length > 0 ? 'is-attention' : undefined}>
                <dt>需关注</dt>
                <dd>{overviewAttentionItems.length}</dd>
              </div>
              <div>
                <dt>风险警示</dt>
                <dd>{projectOverview.riskCount}</dd>
              </div>
              <div>
                <dt>资源高压</dt>
                <dd>{projectOverview.resourcePressure.high}</dd>
              </div>
            </dl>
          </div>
          <div aria-label="健康维度" className="project-management-overview-scorecard-dims" role="group">
            {portfolioHealthDimensions.map((dimension) => {
              const label =
                dimension.key === 'schedule' ? `${dimension.label} ${dimension.count}%` : `${dimension.label} ${dimension.count}`;

              return dimension.status === 'good' ? (
                <span
                  className={`project-management-overview-scorecard-dim status-${dimension.status}`}
                  key={dimension.key}
                  title={dimension.reason}
                >
                  {label}
                </span>
              ) : (
                <button
                  aria-label={`下钻健康维度：${dimension.label}（${dimension.reason}）`}
                  className={`project-management-overview-scorecard-dim status-${dimension.status} actionable`}
                  key={dimension.key}
                  onClick={() => handleSelectScenario(dimension.drillScenario)}
                  title={dimension.reason}
                  type="button"
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>
        <section aria-label="需关注" className={`project-management-overview-attention-banner tone-${overviewHealthTone}`}>
          {overviewAttentionProjects.length > 0 ? (
            <>
              <span aria-hidden="true" className="project-management-overview-attention-icon">
                !
              </span>
              <strong>{overviewAttentionProjects.length} 个项目需关注</strong>
              <span className="project-management-overview-attention-names">
                {overviewAttentionProjects.map((item) => {
                  const channelId = overviewChannelByProjectId.get(item.projectId);
                  const hint = `${item.reason} → ${item.nextAction}`;

                  return channelId ? (
                    <button
                      aria-label={`从需关注打开项目频道：${item.projectTitle}`}
                      className={`project-management-overview-attention-chip tone-${item.tone}`}
                      key={`${item.projectId}-${item.reasonCode}`}
                      onClick={() => handleOpenProjectChannel(item.projectTitle, channelId)}
                      title={hint}
                      type="button"
                    >
                      {item.projectTitle}
                    </button>
                  ) : (
                    <span
                      className={`project-management-overview-attention-chip is-static tone-${item.tone}`}
                      key={`${item.projectId}-${item.reasonCode}`}
                      title={hint}
                    >
                      {item.projectTitle}
                    </span>
                  );
                })}
              </span>
              <small>悬浮看原因 / 下一步，点项目名直达频道处理；明细见下方组合表。</small>
            </>
          ) : (
            <p className="project-management-overview-attention-empty">
              当前组合健康，无需要 PMO 立即处理的生命周期异常；可直接浏览下方项目组合表。
            </p>
          )}
        </section>
        {strategyBetRollup.length > 0 ? (
          <section aria-label="必赢战役覆盖" className="project-management-overview-bet-rollup">
            <div className="project-management-overview-bet-rollup-heading">
              <h4>必赢战役覆盖</h4>
              <span>
                {strategyBetRollupSummary.totalBets} 支战役 · 强 {strategyBetRollupSummary.strongBets} · 孤儿{' '}
                {strategyBetRollupSummary.weakBets} · 覆盖机会 {strategyBetRollupSummary.totalLinkedOpportunities}
              </span>
            </div>
            <div className="project-management-overview-bet-rollup-grid">
              {strategyBetRollup.map((bet) => (
                <button
                  aria-label={`到战略拆解查看必赢战役：${bet.title}`}
                  className={`project-management-overview-bet-card health-${bet.health}`}
                  key={bet.betId}
                  onClick={() => handleSelectScenario('strategy')}
                  type="button"
                >
                  <strong>{bet.title}</strong>
                  <span className="project-management-overview-bet-meta">
                    对齐 {bet.alignmentScore} · 机会 {bet.linkedOpportunityCount} · 想法 {bet.linkedIdeaCount} · 项目{' '}
                    {countProjectsLinkedToBet(priorityItemsWithBetLinks, bet.betId)}
                  </span>
                  <span className={`project-management-overview-bet-health health-${bet.health}`}>
                    {bet.health === 'strong' ? '强' : bet.health === 'weak' ? '孤儿' : '中'}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ) : null}
        <section className="project-priority-collapsible-group project-management-overview-governance">
          <button
            aria-expanded={isOverviewGovernanceExpanded}
            aria-label="治理与运营工具"
            onClick={() => setIsOverviewGovernanceExpanded((current) => !current)}
            type="button"
          >
            <span aria-hidden="true">{isOverviewGovernanceExpanded ? '▾' : '▸'}</span>
            <strong>治理与运营工具</strong>
            <small>PMO 行动雷达、治理节奏、会前议程、动作包与自动化等例会工具，按需展开。</small>
          </button>
          {isOverviewGovernanceExpanded ? (
            <div className="project-priority-collapsible-group-body">
        <section aria-label="PMO 总览行动雷达" className="project-management-overview-action-radar">
          <div className="project-management-overview-action-radar-heading">
            <div>
              <h3>PMO 总览行动雷达</h3>
              <span>20 项例会前扫描，按风险、立项、排序、交付和复盘聚合。</span>
            </div>
          </div>
          <div className="project-management-overview-action-radar-grid">
            {overviewActionRadarGroups.map((group) => (
              <article aria-label={group.label} className={`tone-${group.tone}`} key={group.label}>
                <div className="project-management-overview-action-radar-card-heading">
                  <div>
                    <span>{group.label}</span>
                    <small>{group.summary}</small>
                  </div>
                  <button
                    aria-label={`处理：${group.label}`}
                    className="secondary-action compact"
                    onClick={() => handleSelectScenario(group.scenario)}
                    type="button"
                  >
                    处理
                  </button>
                </div>
                <dl>
                  {group.items.map((item) => (
                    <div key={item.label}>
                      <dt>{item.label}</dt>
                      <dd>
                        <strong>{item.value}</strong>
                        <small>{item.detail}</small>
                      </dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        </section>
        <ProjectGovernanceCadenceBoard
          cadence={projectGovernanceCadence}
          onOpenScenario={(scenario) => handleSelectScenario(scenario as ProjectManagementScenarioKey)}
        />
        <ProjectCommitteeMeetingBoard
          meeting={projectCommitteeMeeting}
          onOpenScenario={(scenario) => handleSelectScenario(scenario as ProjectManagementScenarioKey)}
        />
        <ProjectCommitteeFollowThroughBoard
          followThrough={projectCommitteeFollowThrough}
          onOpenScenario={(scenario) => handleSelectScenario(scenario)}
        />
        <ProjectCommitteeActionReceiptBoard
          receipts={projectCommitteeActionReceipts}
          onOpenScenario={(scenario) => handleSelectScenario(scenario)}
        />
        <ProjectCommitteeEscalationPlanBoard
          plan={projectCommitteeEscalationPlan}
          onOpenScenario={(scenario) => handleSelectScenario(scenario)}
        />
        <ProjectCommitteeClosureEvidenceBoard
          closure={projectCommitteeClosureEvidence}
          onOpenScenario={(scenario) => handleSelectScenario(scenario)}
        />
        <section aria-label="项目 P1 闭环" className="project-management-p1-loop">
          <div className="project-management-p1-loop-heading">
            <div>
              <h3>项目 P1 闭环</h3>
              <span>用生命周期事件和 Agent 队列串起立项、排序、跟进和复盘。</span>
            </div>
            <strong>{projectManagementAgentQueue.summary.total} 个 Agent 任务</strong>
          </div>
          <div className="project-management-p1-loop-grid">
            <section aria-label="生命周期计数">
              <span>生命周期计数</span>
              <div className="project-management-p1-stage-list">
                {lifecycleStageEntries.map(([stage, count]) => (
                  <article key={stage}>
                    <strong>{projectLifecycleStageLabelByStage[stage]}</strong>
                    <em>{count}</em>
                  </article>
                ))}
              </div>
            </section>
            <section aria-label="P1 注意队列">
              <span>P1 注意队列</span>
              <div className="project-management-p1-attention-list">
                {p1AttentionItems.length > 0 ? (
                  p1AttentionItems.map((item) => (
                    <article className={`tone-${item.tone}`} key={`${item.projectId}-${item.reasonCode}`}>
                      <strong>{item.projectTitle}</strong>
                      <em>{item.reason}</em>
                      <small>{item.nextAction}</small>
                    </article>
                  ))
                ) : (
                  <p>当前无需要 PMO 立即处理的生命周期异常。</p>
                )}
              </div>
            </section>
            <section aria-label="项目管理 Agent 任务队列">
              <span>项目管理 Agent 任务队列</span>
              <div className="project-management-p1-agent-list">
                {p1AgentTasks.length > 0 ? (
                  p1AgentTasks.map((task) => (
                    <article key={task.id}>
                      <strong>{task.projectTitle}</strong>
                      <em>{task.task}</em>
                      <small>{task.expectedHumanConfirmation}</small>
                    </article>
                  ))
                ) : (
                  <p>当前没有待运行的项目管理 Agent 任务。</p>
                )}
              </div>
              {primaryAgentTask ? (
                <div className="project-management-p1-agent-preview">
                  <strong>来源引用</strong>
                  <span>{primaryAgentTask.agentInput.sourceRefs.slice(0, 3).join('、')}</span>
                </div>
              ) : null}
            </section>
          </div>
        </section>
        <section aria-label="项目 P2 运营交接" className="project-management-p2-handoff">
          <div className="project-management-p2-handoff-heading">
            <div>
              <h3>项目 P2 运营交接</h3>
              <span>把 Agent 建议转成受控动作包、审批入口和运营导出快照。</span>
            </div>
            <strong>{projectManagementActionPackets.summary.requiresApproval} 个需审批</strong>
          </div>
          <div className="project-management-p2-handoff-grid">
            <section aria-label="动作包摘要">
              <span>动作包摘要</span>
              <dl className="project-management-p2-metrics">
                <div>
                  <dt>动作包</dt>
                  <dd>{projectManagementActionPackets.summary.total}</dd>
                </div>
                <div>
                  <dt>高风险</dt>
                  <dd>{projectManagementActionPackets.summary.highRisk}</dd>
                </div>
                <div>
                  <dt>需审批</dt>
                  <dd>{projectManagementActionPackets.summary.requiresApproval}</dd>
                </div>
              </dl>
              <small>
                委员会 {projectManagementActionPackets.summary.byTarget.project_management_committee} · 项目频道{' '}
                {projectManagementActionPackets.summary.byTarget.project_channel} · 知识回流{' '}
                {projectManagementActionPackets.summary.byTarget.ontocore_learning}
              </small>
            </section>
            <section aria-label="受控动作包">
              <span>受控动作包</span>
              <div className="project-management-p2-action-list">
                {p2ActionPackets.length > 0 ? (
                  p2ActionPackets.map((packet) => (
                    <article className={`risk-${packet.riskLevel}`} key={packet.id}>
                      <div>
                        <strong>{packet.projectTitle}</strong>
                        <em>{packet.suggestedCommand.type}</em>
                      </div>
                      <small>{packet.approvalPolicy}</small>
                    </article>
                  ))
                ) : (
                  <p>当前没有需要交接的受控动作包。</p>
                )}
              </div>
              {p2PrimaryActionPacket ? (
                <div className="project-management-p2-source-preview">
                  <strong>来源引用</strong>
                  <span>{p2PrimaryActionPacket.sourceRefs.slice(0, 3).join('、')}</span>
                </div>
              ) : null}
            </section>
            <section aria-label="运营导出快照">
              <span>运营导出快照</span>
              <article className="project-management-p2-export-card">
                <strong>{projectManagementOperationalExport.id}</strong>
                <small>
                  审计幂等键 {projectManagementOperationalExport.audit.idempotencyKey.slice(0, 76)}
                  {projectManagementOperationalExport.audit.idempotencyKey.length > 76 ? '...' : ''}
                </small>
                <em>
                  来源引用 {projectManagementOperationalExport.audit.sourceRefs.length} · 已脱敏{' '}
                  {projectManagementOperationalExport.audit.redactions.join(' / ')}
                </em>
              </article>
            </section>
          </div>
        </section>
        <ProjectAutomationCenter
          preview={projectManagementAutomationPreview}
          rules={projectManagementAutomationRules}
        />
            </div>
          ) : null}
        </section>
        <section aria-label="项目状态分布图" className="project-management-overview-chart project-management-distribution-section">
          <div>
            <h3>项目状态分布</h3>
            <span>按项目生命周期阶段聚合，用于例会前扫描。</span>
          </div>
          <div className="project-management-distribution">
            <div
              aria-label={distributionLabel || '项目状态分布：暂无项目'}
              className="project-management-distribution-visual"
              role="img"
              style={distributionStyle}
            >
              <span>{projectOverview.projectCount}</span>
            </div>
            <div className="project-management-distribution-legend">
              {distributionSegments.map((segment) => (
                <div aria-label={`${segment.label} ${segment.count} 个项目`} key={segment.stage}>
                  <i aria-hidden="true" style={{ background: segment.color }} />
                  <span>{segment.label}</span>
                  <strong>{segment.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section aria-label="项目组合表" className="project-management-overview-table-section">
          <div>
            <h3>项目组合表</h3>
            <span>
              一张表按切面扫描：切换「分布 / 风险 / 资源 / 进度」即重排并高亮对应列；「承接必赢战役」列把每个项目接回战略层。排序权威以「优先级管理」为准。
            </span>
          </div>
          <div aria-label="组合表切面" className="project-management-overview-facets" role="group">
            {projectOverviewFacets.map((facet) => (
              <button
                aria-label={`按切面查看组合表：${facet.label}`}
                aria-pressed={overviewFacet === facet.key}
                className={overviewFacet === facet.key ? 'is-active' : undefined}
                key={facet.key}
                onClick={() => setOverviewFacet(facet.key)}
                type="button"
              >
                {facet.label}
              </button>
            ))}
            <span className="project-management-overview-facet-note">{overviewFacetSummary.note}</span>
          </div>
          <div className="project-management-overview-facet-summary">
            {overviewFacetSummary.chips.map((chip) => (
              <span className={chip.hot ? 'hot' : undefined} key={chip.label}>
                {chip.label}
              </span>
            ))}
          </div>
          <ProjectSavedViewBar
            activeViewId={
              overviewSavedViews.find((view) => view.filterKey === projectOverviewSavedViewFilter)?.id ?? 'pmo-all'
            }
            ariaLabel="项目总览保存视图"
            buttonLabelPrefix="保存视图"
            currentLabel={activeOverviewSavedViewLabel}
            onSelectView={handleSelectOverviewSavedView}
            views={overviewSavedViews}
          />
          <div
            className={`project-management-overview-portfolio${selectedOverviewProject ? ' with-detail' : ''}`}
          >
            <table aria-label="项目组合表" className={`facet-${overviewFacet}`}>
              <thead>
                <tr>
                  <th>项目</th>
                  <th>承接必赢战役</th>
                  <th>优先级</th>
                  <th>阶段</th>
                  <th className={overviewFacet === 'progress' ? 'facet-col' : undefined}>进度</th>
                  <th className={overviewFacet === 'risk' ? 'facet-col' : undefined}>风险等级</th>
                  <th className={overviewFacet === 'resource' ? 'facet-col' : undefined}>资源压力</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {facetSortedOverviewItems.map((project) => {
                  // F9：交叉引用优先级管理的权威排名（同一 rankProjectPriorityItems 结果）。
                  const priorityRank = priorityRankByChannelId[project.projectChannelId];
                  // 承接必赢战役：把项目接回战略层（linkedBetId 或 demo 默认承接）。
                  const linkedBet = overviewBetByChannelId.get(project.projectChannelId);

                  return (
                  <tr key={project.projectChannelId}>
                    <td>
                      <button
                        aria-label={`查看项目详情：${project.title}`}
                        className="project-management-project-link"
                        onClick={() => handleSelectOverviewProject(project)}
                        type="button"
                      >
                        <strong>{project.title}</strong>
                        {project.grade === 'S' ? <span>S级</span> : null}
                      </button>
                    </td>
                    <td className="project-management-overview-bet-cell">
                      {linkedBet ? (
                        <button
                          aria-label={`到战略拆解查看承接战役：${linkedBet.title}`}
                          className="project-management-overview-bet-link"
                          onClick={() => handleSelectScenario('strategy')}
                          title={linkedBet.title}
                          type="button"
                        >
                          {linkedBet.title}
                        </button>
                      ) : (
                        <span className="project-management-overview-bet-none" title="尚未承接任何必赢战役">
                          未承接
                        </span>
                      )}
                    </td>
                    <td className="project-management-overview-rank-cell">
                      {typeof priorityRank === 'number' ? (
                        <button
                          aria-label={`在优先级管理查看排序：${project.title}`}
                          className="project-management-overview-rank-link"
                          onClick={() => handleViewOverviewRankInPriority(project)}
                          title="优先级管理是排序的唯一真相来源，点击查看完整排序。"
                          type="button"
                        >
                          #{priorityRank}
                        </button>
                      ) : (
                        <span className="project-management-overview-rank-empty" title="尚未进入优先级排序">
                          —
                        </span>
                      )}
                    </td>
                    <td>{projectStageLabelByStage[project.stage]}</td>
                    <td className={overviewFacet === 'progress' ? 'facet-col' : undefined}>
                      <span className="project-progress-cell">
                        <i aria-label={`${project.title} 进度 ${project.progressPercent}%`}>
                          <b style={{ width: `${project.progressPercent}%` }} />
                        </i>
                        <span>{project.progressPercent}%</span>
                      </span>
                    </td>
                    <td className={overviewFacet === 'risk' ? 'facet-col' : undefined}>{renderOverviewRiskStars(project)}</td>
                    <td className={overviewFacet === 'resource' ? 'facet-col' : undefined}>
                      {projectResourcePressureLabelByLevel[project.resourcePressure]}
                    </td>
                    <td>
                      <button
                        aria-label={`从项目组合表打开项目频道：${project.title}`}
                        className="secondary-action compact"
                        onClick={() => handleOpenProjectChannel(project.title, project.projectChannelId)}
                        type="button"
                      >
                        打开
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
            {selectedOverviewProject ? (
              <ProjectDetailRail
                ariaLabel="项目总览详情"
                channelHandle={resolveProjectChannelHandle({
                  channelId: selectedOverviewProject.projectChannelId,
                  title: selectedOverviewProject.title,
                })}
                className="project-management-overview-detail"
                closeAriaLabel="关闭项目总览详情"
                eyebrow={`${selectedOverviewProject.grade}级 · ${projectStageLabelByStage[selectedOverviewProject.stage]}`}
                headerActions={
                  <button
                    aria-label={`从项目详情打开项目频道：${selectedOverviewProject.title}`}
                    className="primary-action compact"
                    onClick={() =>
                      handleOpenProjectChannel(selectedOverviewProject.title, selectedOverviewProject.projectChannelId)
                    }
                    type="button"
                  >
                    打开项目频道
                  </button>
                }
                onClose={() => setIsOverviewDetailDismissed(true)}
                title={selectedOverviewProject.title}
              >
                {typeof priorityRankByChannelId[selectedOverviewProject.projectChannelId] === 'number' ? (
                  <section aria-label="总览优先级排名" className="project-management-overview-priority-rank">
                    <div>
                      <span>优先级排名</span>
                      <strong>#{priorityRankByChannelId[selectedOverviewProject.projectChannelId]}</strong>
                    </div>
                    <small>排序以优先级管理为准，此处仅交叉引用其权威排名。</small>
                    <button
                      aria-label="在优先级管理查看排序"
                      className="secondary-action compact"
                      onClick={() => handleViewOverviewRankInPriority(selectedOverviewProject)}
                      type="button"
                    >
                      在优先级管理查看排序
                    </button>
                  </section>
                ) : null}
                {selectedOverviewInitiationSnapshot && selectedOverviewInitiationStatus ? (
                  <section aria-label="总览立项来源" className="project-management-overview-source">
                    <h4>立项来源</h4>
                    <p>状态：{projectStageLabelByStage[resolveOverviewStageFromInitiationStatus(selectedOverviewInitiationStatus)]}</p>
                    <p>{formatReviewVoteSummary(submittedInitiationReviewSignals[selectedOverviewInitiationSnapshot.id])}</p>
                    <small>
                      BRD：{selectedOverviewInitiationSnapshot.brdDocumentId} v
                      {selectedOverviewInitiationSnapshot.brdVersion}
                    </small>
                    <small>审计：{selectedOverviewInitiationSnapshot.auditId}</small>
                    <button
                      aria-label={`从总览进入评审讨论：${selectedOverviewInitiationSnapshot.projectTitle}`}
                      className="secondary-action compact"
                      onClick={() => handleStartSubmittedInitiationReview(selectedOverviewInitiationSnapshot)}
                      type="button"
                    >
                      进入评审讨论
                    </button>
                  </section>
                ) : null}
                <section>
                  <h4>风险内容描述</h4>
                  <div>
                    {buildOverviewRiskDetails(selectedOverviewProject).map((detail) => (
                      <p key={detail}>{detail}</p>
                    ))}
                  </div>
                </section>
              </ProjectDetailRail>
            ) : null}
          </div>
        </section>
      </section>
    );
  };

  const renderStrategyDecompositionPanel = () => {
    const coveragePercent = Math.round(strategyCoverage.coverageRatio * 100);
    // 承诺看板：把必赢战役按状态分成 候选 / 必赢 / 暂缓 三列（战役编号在全量列表里稳定）。
    const strategyBetNumberById = new Map(strategyBets.map((bet, index) => [bet.id, index + 1]));
    const strategyKanbanColumns = (
      [
        { key: 'proposed', label: '候选', hint: '待承诺，先补齐关联再决定' },
        { key: 'committed', label: '必赢', hint: '本季度承诺打赢' },
        { key: 'parked', label: '暂缓', hint: '本季度不打' },
      ] as const
    ).map((column) => ({
      ...column,
      bets: strategyBets.filter((bet) => resolveStrategyBetStatus(bet.id, bet.status) === column.key),
    }));
    const selectedBetStatus = selectedStrategyBet
      ? resolveStrategyBetStatus(selectedStrategyBet.id, selectedStrategyBet.status)
      : undefined;
    const selectedLinkedOpportunities = selectedStrategyBet
      ? selectedStrategyBet.linkedOpportunityIds
          .map((opportunityId) => strategyOpportunityById.get(opportunityId))
          .filter((opportunity): opportunity is Opportunity => Boolean(opportunity))
      : [];
    const selectedLinkedIdeas = selectedStrategyBet
      ? selectedStrategyBet.linkedIdeaIds
          .map((ideaId) => strategyIdeaById.get(ideaId))
          .filter((idea): idea is IdeaRecord => Boolean(idea))
      : [];
    // 「AI 建议」输入：把战略拆解的确定性结论（必赢战役 + 覆盖摘要）序列化为有界建议输入。
    const strategyAdviceInput: ScenarioAdviceInput | undefined = selectedStrategyBet
      ? {
          contextSummary: `战略「${strategyStatement.statement}」拆成 ${strategyBets.length} 支必赢战役；机会覆盖 ${strategyCoverage.coveredCount}/${strategyCoverage.totalOpportunities}（${coveragePercent}%），孤儿机会 ${strategyCoverage.orphanCount} 条。当前聚焦：${selectedStrategyBet.title}。`,
          items: strategyBets.map((bet) => ({
            detail: bet.objective,
            metrics: [...bet.successMetrics, `对齐分 ${bet.alignmentScore}`],
            title: bet.title,
          })),
          scenario: 'strategy',
          ...(businessContext ? { businessContext } : {}),
        }
      : undefined;

    return (
      <section aria-label="战略拆解工作台" className="project-management-scenario-panel project-strategy-decomposition">
        <section aria-label="战略输入" className="project-strategy-input">
          <div className="project-strategy-statement-bar">
            <div className="project-strategy-statement-main">
              <span className="project-strategy-eyebrow">本季度战略 · {strategyStatement.period}</span>
              <p className="project-strategy-statement-text">{strategyStatementDraft.trim() || '（未填写战略，点右侧编辑）'}</p>
            </div>
            <button
              aria-expanded={isStrategyStatementEditing}
              aria-label={isStrategyStatementEditing ? '收起战略编辑' : '编辑战略'}
              className="secondary-action compact"
              onClick={() => setIsStrategyStatementEditing((value) => !value)}
              type="button"
            >
              {isStrategyStatementEditing ? '收起' : '✎ 编辑战略'}
            </button>
          </div>
          <textarea
            aria-label="本季度战略 / OKR"
            className={isStrategyStatementEditing ? 'project-strategy-textarea' : 'sr-only'}
            onChange={(event) => setStrategyStatementDraft(event.target.value)}
            rows={3}
            value={strategyStatementDraft}
          />
        </section>

        <div className="project-strategy-body">
          <section aria-label="必赢战役" className="project-strategy-bets">
            <div aria-label="战略覆盖摘要" className="project-strategy-coverage" role="group">
              <div aria-hidden="true" className="project-strategy-coverage-bar">
                <i style={{ width: `${coveragePercent}%` }} />
              </div>
              <span>机会 {strategyCoverage.totalOpportunities}</span>
              <span>已覆盖 {strategyCoverage.coveredCount}</span>
              <span className={strategyCoverage.orphanCount > 0 ? 'warning' : undefined}>
                孤儿 {strategyCoverage.orphanCount}
              </span>
              <span>覆盖率 {coveragePercent}%</span>
              <span>战役 {strategyBets.length}</span>
            </div>
            {strategyBets.length === 0 ? (
              <p className="project-strategy-empty">先输入一句战略，AI 会把它拆成必赢战役并关联机会。</p>
            ) : (
              <div className="project-strategy-kanban">
                {strategyKanbanColumns.map((column) => (
                  <div className={`project-strategy-kanban-column status-${column.key}`} key={column.key}>
                    <header className="project-strategy-kanban-heading">
                      <span className="project-strategy-kanban-title">
                        <i aria-hidden="true" className={`project-strategy-kanban-dot ${column.key}`} />
                        {column.label}
                      </span>
                      <span className="project-strategy-kanban-count">{column.bets.length}</span>
                    </header>
                    <div className="project-strategy-kanban-cards">
                      {column.bets.length === 0 ? (
                        <p className="project-strategy-kanban-empty">{column.hint}</p>
                      ) : (
                        column.bets.map((bet) => {
                          const linkedOpportunities = bet.linkedOpportunityIds
                            .map((opportunityId) => strategyOpportunityById.get(opportunityId))
                            .filter((opportunity): opportunity is Opportunity => Boolean(opportunity));
                          const linkedIdeas = bet.linkedIdeaIds
                            .map((ideaId) => strategyIdeaById.get(ideaId))
                            .filter((idea): idea is IdeaRecord => Boolean(idea));
                          const unbacked = linkedOpportunities.length === 0 && linkedIdeas.length === 0;

                          return (
                            <article
                              className={`project-strategy-kanban-card${
                                bet.id === selectedStrategyBetId ? ' selected' : ''
                              }${unbacked ? ' unbacked' : ''}`}
                              key={bet.id}
                            >
                              <button
                                aria-label={`选择必赢战役：${bet.title}`}
                                className="project-strategy-kanban-card-main"
                                onClick={() => setSelectedStrategyBetId(bet.id)}
                                type="button"
                              >
                                <span className="project-strategy-kanban-card-n">
                                  战役 {strategyBetNumberById.get(bet.id)}
                                </span>
                                <strong>{bet.title}</strong>
                                <div className="project-strategy-bet-links">
                                  {linkedOpportunities.map((opportunity) => (
                                    <span className="project-intake-tag" key={opportunity.id} title={opportunity.summary}>
                                      机会 · {opportunity.title}
                                    </span>
                                  ))}
                                  {linkedIdeas.map((idea) => (
                                    <span className="project-intake-tag" key={idea.id} title={idea.summary}>
                                      想法 · {idea.title}
                                    </span>
                                  ))}
                                  {unbacked ? <span className="project-intake-tag warning">暂无关联</span> : null}
                                </div>
                              </button>
                              <div className="project-strategy-kanban-card-foot">
                                <span className="project-strategy-kanban-align">对齐 {bet.alignmentScore}</span>
                                <div className="project-strategy-kanban-moves">
                                  {column.key !== 'committed' ? (
                                    <button
                                      aria-label={`标记必赢：${bet.title}`}
                                      className="ghost-action compact"
                                      onClick={() =>
                                        setStrategyBetStatusOverrides((current) => ({ ...current, [bet.id]: 'committed' }))
                                      }
                                      type="button"
                                    >
                                      标记必赢
                                    </button>
                                  ) : null}
                                  {column.key !== 'parked' ? (
                                    <button
                                      aria-label={`暂缓战役：${bet.title}`}
                                      className="ghost-action compact"
                                      onClick={() =>
                                        setStrategyBetStatusOverrides((current) => ({ ...current, [bet.id]: 'parked' }))
                                      }
                                      type="button"
                                    >
                                      暂缓
                                    </button>
                                  ) : null}
                                  {column.key !== 'proposed' ? (
                                    <button
                                      aria-label={`恢复候选：${bet.title}`}
                                      className="ghost-action compact"
                                      onClick={() =>
                                        setStrategyBetStatusOverrides((current) => ({ ...current, [bet.id]: 'proposed' }))
                                      }
                                      type="button"
                                    >
                                      恢复候选
                                    </button>
                                  ) : null}
                                </div>
                              </div>
                            </article>
                          );
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {selectedStrategyBet && selectedBetStatus ? (
            <ProjectDetailRail
              ariaLabel="必赢战役详情"
              className="project-strategy-detail"
              closeAriaLabel="关闭必赢战役详情"
              eyebrow="必赢战役"
              onClose={() => setSelectedStrategyBetId(undefined)}
              title={selectedStrategyBet.title}
            >
              <div className="project-strategy-detail-body">
                <p className="project-strategy-detail-objective">{selectedStrategyBet.objective}</p>
                <div className="project-strategy-detail-meta">
                  <span>对齐分 {selectedStrategyBet.alignmentScore}</span>
                  <span className={`project-strategy-status ${selectedBetStatus}`}>
                    {strategyBetStatusLabel[selectedBetStatus]}
                  </span>
                </div>
                <section aria-label="成功指标">
                  <h4>成功指标</h4>
                  <ul>
                    {selectedStrategyBet.successMetrics.map((metric) => (
                      <li key={metric}>{metric}</li>
                    ))}
                  </ul>
                </section>
                <section aria-label="关联机会">
                  <h4>关联机会（{selectedLinkedOpportunities.length}）</h4>
                  {selectedLinkedOpportunities.length > 0 ? (
                    <ul>
                      {selectedLinkedOpportunities.map((opportunity) => (
                        <li key={opportunity.id}>
                          <strong>{opportunity.title}</strong>
                          <small>
                            业务影响 {opportunity.businessImpact}
                            {opportunity.businessImpact >= 60 ? ' · 强机会' : ''}
                          </small>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>暂无关联机会，属待补齐的战役。</p>
                  )}
                </section>
                <section aria-label="关联想法">
                  <h4>关联想法（{selectedLinkedIdeas.length}）</h4>
                  {selectedLinkedIdeas.length > 0 ? (
                    <ul>
                      {selectedLinkedIdeas.map((idea) => (
                        <li key={idea.id}>
                          <strong>{idea.title}</strong>
                          <small>{idea.status}</small>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>暂无关联想法。</p>
                  )}
                </section>
                {(() => {
                  // 战略 → 组合：在此战役下自上而下新建项目，或查看已挂在该战役下的项目。
                  const linkedProjects = selectProjectsLinkedToBet(priorityItems, selectedStrategyBet.id);

                  return (
                    <section aria-label="关联项目" className="project-strategy-linked-projects">
                      <div className="project-strategy-linked-projects-head">
                        <h4>关联项目（{linkedProjects.length}）</h4>
                        <button
                          aria-label={`在此战役下新建项目：${selectedStrategyBet.title}`}
                          className="secondary-action compact"
                          onClick={() =>
                            handleCreateProject({
                              betId: selectedStrategyBet.id,
                              betTitle: selectedStrategyBet.title,
                              strategyId: selectedStrategyBet.strategyId,
                            })
                          }
                          type="button"
                        >
                          在此战役下新建项目
                        </button>
                      </div>
                      {linkedProjects.length > 0 ? (
                        <ul>
                          {linkedProjects.map((project) => (
                            <li key={project.id}>
                              <button
                                aria-label={`查看关联项目：${project.title}`}
                                className="project-management-project-link"
                                onClick={() => {
                                  selectProject(project.id);
                                  handleSelectScenario('priority');
                                }}
                                type="button"
                              >
                                {project.title}
                              </button>
                              <small>{statusLabelByStatus[project.status]}</small>
                              <button
                                aria-label={`解除关联：${project.title}`}
                                className="ghost-action compact"
                                onClick={() => handleUnlinkProjectStrategy(project.id)}
                                type="button"
                              >
                                解除
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>暂无关联项目。用上方按钮在此战役下新建一个，或用下方下拉把已有项目关联进来。</p>
                      )}
                      <label className="project-strategy-attach-project">
                        <span>关联已有项目</span>
                        <select
                          aria-label={`关联已有项目到战役：${selectedStrategyBet.title}`}
                          onChange={(event) => {
                            const projectId = event.target.value;
                            if (projectId) {
                              handleLinkProjectToBet(projectId, selectedStrategyBet.id);
                              event.target.value = '';
                            }
                          }}
                          value=""
                        >
                          <option value="">选择项目…</option>
                          {priorityItems
                            .filter((project) => project.linkedBetId !== selectedStrategyBet.id)
                            .map((project) => (
                              <option key={project.id} value={project.id}>
                                {project.title}
                              </option>
                            ))}
                        </select>
                      </label>
                    </section>
                  );
                })()}
                <p className="project-strategy-detail-hint">
                  用上方「在讨论区追问 AI」把该战役的机会取舍带入讨论区评审。
                </p>
                <ScenarioAdvicePanel
                  onDismiss={() => dismissScenarioAdvice('strategy')}
                  onRequest={() => strategyAdviceInput && requestScenarioAdvice(strategyAdviceInput)}
                  sources={strategyAdviceInput ? deriveScenarioAdviceSources(strategyAdviceInput) : []}
                  state={adviceByScenario.strategy}
                  testId="scenario-advice-strategy"
                />
              </div>
            </ProjectDetailRail>
          ) : null}
        </div>
      </section>
    );
  };

  const renderRoadmapPanel = () => {
    const selectedBet = selectedRoadmapItem ? strategyBetById.get(selectedRoadmapItem.betId) : undefined;
    const selectedStatus = selectedBet ? resolveStrategyBetStatus(selectedBet.id, selectedBet.status) : undefined;
    const selectedDependencies = selectedRoadmapItem
      ? selectedRoadmapItem.dependencyBetIds
          .map((dependencyBetId) => roadmapItemByBetId.get(dependencyBetId))
          .filter((item): item is (typeof roadmapItems)[number] => Boolean(item))
      : [];
    // 甘特视图：把路线图战役折算成周区间 + 依赖边（复用 GanttChart）。
    const roadmapGantt = buildRoadmapGanttModel({
      alignmentByBetId: Object.fromEntries(strategyBets.map((bet) => [bet.id, bet.alignmentScore])),
      items: roadmapItems,
      linkedOpportunityCountByBetId: Object.fromEntries(
        strategyBets.map((bet) => [bet.id, bet.linkedOpportunityIds.length]),
      ),
      nowIso: projectManagementLifecycleProjectionNow,
      onSelectBet: setSelectedRoadmapBetId,
      periods: roadmapSummary.periods.map((entry) => entry.period),
      selectedBetId: selectedRoadmapBetId,
      statementPeriod: strategyStatement.period,
    });

    return (
      <section aria-label="路线图工作台" className="project-management-scenario-panel project-roadmap">
        <section aria-label="路线图说明" className="project-roadmap-intro">
          <div className="project-roadmap-intro-heading">
            <div className="project-strategy-input-heading">
              <h3>这些战役怎么排期、依赖是什么？</h3>
              <p>
                把战略拆解派生的必赢战役按战略对齐与依赖排布：对齐更高、更地基的战役更靠前，依赖只指向更靠前的战役（被依赖者绝不晚于依赖者）。
              </p>
            </div>
            <div aria-label="路线图视图" className="project-roadmap-viewswitch" role="tablist">
              {(
                [
                  { key: 'lanes', label: '季度泳道' },
                  { key: 'gantt', label: '甘特 · 周' },
                ] as const
              ).map((view) => (
                <button
                  aria-selected={roadmapView === view.key}
                  className={roadmapView === view.key ? 'active' : undefined}
                  key={view.key}
                  onClick={() => setRoadmapView(view.key)}
                  role="tab"
                  type="button"
                >
                  {view.label}
                </button>
              ))}
            </div>
          </div>
          <div aria-label="路线图排期摘要" className="project-roadmap-summary" role="group">
            {roadmapSummary.periods.map((entry) => (
              <span key={entry.period}>
                {entry.period} {entry.count}
              </span>
            ))}
            <span className={roadmapSummary.totalDependencyEdges > 0 ? 'warning' : undefined}>
              依赖 {roadmapSummary.totalDependencyEdges} 条
            </span>
            <span className={roadmapSummary.scheduleRiskCount > 0 ? 'warning' : undefined}>
              排期风险 {roadmapSummary.scheduleRiskCount}
            </span>
          </div>
        </section>

        {roadmapSummary.scheduleRiskCount > 0 ? (
          <div aria-label="路线图排期风险" className="project-roadmap-risk-banner" role="status">
            <strong>排期风险 {roadmapSummary.scheduleRiskCount}</strong>
            <span>有战役被改到早于其依赖（或地基战役被推迟），排期顺序被破坏——红色卡片需回调周期。</span>
          </div>
        ) : null}

        <div className="project-roadmap-body">
          {roadmapItems.length === 0 ? (
            <section aria-label="季度泳道" className="project-roadmap-lanes">
              {renderScenarioEmptyState({
                ctaLabel: '去战略拆解拆战役',
                hint: '先在战略拆解里拆出必赢战役，路线图会把它们排进季度泳道。',
                onCta: () => handleSelectScenario('strategy'),
                title: '路线图还空着',
              })}
            </section>
          ) : roadmapView === 'gantt' ? (
            <section aria-label="路线图甘特" className="project-roadmap-gantt-view">
              <GanttChart
                ariaLabel="路线图甘特"
                legend={ROADMAP_GANTT_LEGEND}
                months={roadmapGantt.months}
                rows={roadmapGantt.rows}
                toneColors={ROADMAP_GANTT_TONE_COLORS}
                todayWeek={roadmapGantt.todayWeek}
                weekCount={roadmapGantt.weekCount}
                weekLabel={(index) => `W${roadmapGantt.baseWeekNumber + index}`}
              />
            </section>
          ) : (
            <RoadmapLanes
              lanes={roadmapLanes.map((lane) => ({
                count: lane.count,
                period: lane.period,
                cards: lane.items.map((item) => {
                  const bet = strategyBetById.get(item.betId);
                  const status = bet ? resolveStrategyBetStatus(bet.id, bet.status) : 'proposed';
                  return {
                    alignment: bet?.alignmentScore ?? 0,
                    betId: item.betId,
                    dependencyBetIds: item.dependencyBetIds.filter((betId) => roadmapItemByBetId.has(betId)),
                    dependencyTitles: item.dependencyBetIds
                      .map((dependencyBetId) => roadmapItemByBetId.get(dependencyBetId)?.betTitle)
                      .filter((title): title is string => Boolean(title)),
                    isAtRisk: item.scheduleStatus === 'at_risk',
                    isManuallyScheduled: item.isManuallyScheduled,
                    laneOrder: item.laneOrder,
                    opportunityCount: bet?.linkedOpportunityIds.length ?? 0,
                    period: item.period,
                    statusKey: status,
                    statusLabel: strategyBetStatusLabel[status],
                    title: item.betTitle,
                  };
                }),
              }))}
              onReschedule={(betId, period) =>
                setRoadmapPeriodOverrides((current) => ({ ...current, [betId]: period }))
              }
              onSelect={setSelectedRoadmapBetId}
              periods={roadmapSummary.periods.map((entry) => entry.period)}
              selectedBetId={selectedRoadmapBetId}
            />
          )}

          {selectedRoadmapItem && selectedBet && selectedStatus ? (
            <ProjectDetailRail
              ariaLabel="路线图战役详情"
              className="project-roadmap-detail"
              closeAriaLabel="关闭路线图战役详情"
              eyebrow={`${selectedRoadmapItem.period} · 泳道位 ${selectedRoadmapItem.laneOrder + 1}`}
              onClose={() => setSelectedRoadmapBetId(undefined)}
              title={selectedRoadmapItem.betTitle}
            >
              <div className="project-roadmap-detail-body">
                <div className="project-strategy-detail-meta">
                  <span>对齐分 {selectedBet.alignmentScore}</span>
                  <span>关联机会 {selectedBet.linkedOpportunityIds.length}</span>
                  <span className={`project-strategy-status ${selectedStatus}`}>
                    {strategyBetStatusLabel[selectedStatus]}
                  </span>
                </div>
                <p className="project-roadmap-detail-rationale">{selectedRoadmapItem.rationale}</p>
                <section aria-label="依赖战役">
                  <h4>依赖战役（{selectedDependencies.length}）</h4>
                  {selectedDependencies.length > 0 ? (
                    <ul>
                      {selectedDependencies.map((dependency) => (
                        <li key={dependency.id}>
                          <strong>{dependency.betTitle}</strong>
                          <small>{dependency.period}</small>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>无前置依赖，属地基级战役，可最先启动。</p>
                  )}
                </section>
                <p className="project-strategy-detail-hint">
                  用上方「在讨论区追问 AI」把该战役的排期与依赖取舍带入讨论区评审。
                </p>
              </div>
            </ProjectDetailRail>
          ) : null}
        </div>
      </section>
    );
  };

  const renderFeasibilityPanel = () => {
    const goCount = feasibilityCandidates.filter((candidate) => candidate.assessment.recommendation === 'go').length;
    // P2-③：人工闸门决策汇总（独立于 AI 建议），供门摘要与每候选状态使用。
    const feasibilityGateSummary = summarizeFeasibilityGate(
      feasibilityCandidates.map((candidate) => ({
        candidateId: candidate.subject.id,
        decision: feasibilityGateDecisions[candidate.subject.id],
      })),
    );
    // 「AI 建议」输入：把四维可行性评分 + go/hold/no-go 结论序列化为有界建议输入。
    const feasibilityAdviceInput: ScenarioAdviceInput | undefined = selectedFeasibilityCandidate
      ? {
          contextSummary: `${feasibilityCandidates.length} 个候选，${goCount} 个建议立项。当前聚焦：${selectedFeasibilityCandidate.subject.title}。`,
          items: feasibilityCandidates.map(({ assessment, subject }) => ({
            detail: `${feasibilityRecommendationLabel[assessment.recommendation]}，综合评分 ${assessment.overallScore}`,
            metrics: feasibilityDimensionOrder.map(({ key, label }) => `${label} ${assessment.dimensions[key].score}`),
            title: subject.title,
          })),
          scenario: 'feasibility',
          ...(businessContext ? { businessContext } : {}),
        }
      : undefined;

    return (
      <section aria-label="可行性评估工作台" className="project-management-scenario-panel project-feasibility-gate">
        <section aria-label="可行性说明" className="project-feasibility-intro">
          <div className="project-strategy-input-heading">
            <h3>这个候选值不值得立项？</h3>
            <p>
              对已验证想法 / 已承诺战役做市场·技术·资源·风险四维可行性评估，给出 go / hold / no-go
              建议；对 go 候选可一键「生成立项 BRD 草案」，接入既有立项 → 评审 → 优先级链路。
            </p>
          </div>
          <div aria-label="可行性摘要" className="project-feasibility-summary" role="group">
            <span>候选 {feasibilityCandidates.length}</span>
            <span className={goCount > 0 ? 'success' : undefined}>建议立项 {goCount}</span>
            <span className={feasibilityGateSummary.approved > 0 ? 'success' : undefined}>
              已过门 {feasibilityGateSummary.approved}
            </span>
            <span className={feasibilityGateSummary.pending > 0 ? 'warning' : undefined}>
              待过门 {feasibilityGateSummary.pending}
            </span>
          </div>
        </section>

        <div className="project-feasibility-body">
          <section aria-label="候选评估" className="project-feasibility-candidates">
            {feasibilityCandidates.length === 0 ? (
              renderScenarioEmptyState({
                ctaLabel: '去战略拆解',
                hint: '先在战略拆解中拆出必赢战役或补齐已验证想法，它们会进入这里排优先级。',
                onCta: () => handleSelectScenario('strategy'),
                title: '还没有可排序的候选',
              })
            ) : (
              <div className="project-feasibility-board">
                {feasibilityGateColumns.map((column) => {
                  const columnCandidates = feasibilityCandidates.filter(
                    (candidate) => candidate.assessment.recommendation === column.key,
                  );

                  return (
                    <div className={`project-feasibility-col col-${column.key}`} key={column.key}>
                      <div className="project-feasibility-colhd">
                        <span className="project-feasibility-colhd-title">
                          <span aria-hidden="true" className="project-feasibility-coldot" />
                          {column.label}
                        </span>
                        <span className="project-feasibility-colhd-count">{columnCandidates.length}</span>
                      </div>
                      {columnCandidates.length === 0 ? (
                        <p className="project-feasibility-col-empty">本闸暂无候选</p>
                      ) : (
                        columnCandidates.map((candidate) => {
                          const { assessment, subject } = candidate;
                          const { recommendation } = assessment;
                          const draftedSnapshotId = feasibilityBrdDraftStatusById[subject.id];
                          const gateStatus = resolveFeasibilityGateStatus(feasibilityGateDecisions[subject.id]);

                          return (
                            <article
                              className={
                                subject.id === selectedFeasibilityCandidateId
                                  ? 'project-feasibility-card selected'
                                  : 'project-feasibility-card'
                              }
                              key={subject.id}
                            >
                              <button
                                aria-label={`选择可行性候选：${subject.title}`}
                                className="project-feasibility-card-main"
                                onClick={() => setSelectedFeasibilityCandidateId(subject.id)}
                                type="button"
                              >
                                <div className="project-feasibility-card-head">
                                  <strong>{subject.title}</strong>
                                  <b className={`project-feasibility-card-score ${recommendation}`}>
                                    {assessment.overallScore}
                                  </b>
                                </div>
                                <span className="project-feasibility-card-kind">
                                  {feasibilitySubjectKindLabel[subject.kind]}
                                </span>
                                <div
                                  aria-label={`四维评估：${subject.title}`}
                                  className="project-feasibility-dimensions"
                                  role="group"
                                >
                                  {feasibilityDimensionOrder.map(({ key, label }) => {
                                    const dimension = assessment.dimensions[key];
                                    const tier = feasibilityDimensionTier(dimension.score);

                                    return (
                                      <span
                                        className={`project-feasibility-dimension tier-${tier}`}
                                        key={key}
                                        title={dimension.rationale}
                                      >
                                        <em>{label}</em>
                                        <span aria-hidden="true" className="project-feasibility-dimension-bar">
                                          <span style={{ width: `${dimension.score}%` }} />
                                        </span>
                                        <b>{dimension.score}</b>
                                      </span>
                                    );
                                  })}
                                </div>
                                <span
                                  aria-label={`建议：${feasibilityRecommendationLabel[recommendation]}`}
                                  className="sr-only"
                                />
                              </button>
                              <div className="project-feasibility-card-foot">
                                {recommendation === 'go' ? (
                                  <button
                                    aria-label={`生成立项 BRD 草案：${subject.title}`}
                                    className="primary-action compact"
                                    disabled={Boolean(draftedSnapshotId) || !onUpsertSubmittedInitiation}
                                    onClick={() => handleGenerateInitiationBrdDraftFromFeasibility(candidate)}
                                    type="button"
                                  >
                                    {draftedSnapshotId ? '已生成立项 BRD 草案' : '生成立项 BRD 草案'}
                                  </button>
                                ) : (
                                  <span className="project-feasibility-card-hint">
                                    {recommendation === 'hold' ? '补齐证据后再评估' : '本轮不建议立项'}
                                  </span>
                                )}
                              </div>
                              <div
                                aria-label={`可行性闸门：${subject.title}`}
                                className="project-feasibility-gate-decision"
                              >
                                <span className={`project-feasibility-gate-status gate-${gateStatus}`}>
                                  门：{feasibilityGateStatusLabel[gateStatus]}
                                </span>
                                {(['approved', 'held', 'rejected'] as const).map((decision) => (
                                  <button
                                    aria-label={`${feasibilityGateStatusLabel[decision]}：${subject.title}`}
                                    aria-pressed={gateStatus === decision}
                                    className="secondary-action compact"
                                    key={decision}
                                    onClick={() =>
                                      setFeasibilityGateDecisions((current) => ({
                                        ...current,
                                        [subject.id]: decision,
                                      }))
                                    }
                                    type="button"
                                  >
                                    {decision === 'approved' ? '通过门' : decision === 'held' ? '暂缓' : '否决'}
                                  </button>
                                ))}
                              </div>
                            </article>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {selectedFeasibilityCandidate ? (
            <ProjectDetailRail
              ariaLabel="可行性候选详情"
              className="project-feasibility-detail"
              closeAriaLabel="关闭可行性候选详情"
              eyebrow={feasibilitySubjectKindLabel[selectedFeasibilityCandidate.subject.kind]}
              onClose={() => setSelectedFeasibilityCandidateId(undefined)}
              title={selectedFeasibilityCandidate.subject.title}
            >
              <div className="project-feasibility-detail-body">
                <div className="project-strategy-detail-meta">
                  <span>综合评分 {selectedFeasibilityCandidate.assessment.overallScore}</span>
                  <span
                    className={`project-feasibility-recommendation ${selectedFeasibilityCandidate.assessment.recommendation}`}
                  >
                    {feasibilityRecommendationLabel[selectedFeasibilityCandidate.assessment.recommendation]}
                  </span>
                </div>
                {feasibilityDimensionOrder.map(({ key, label }) => {
                  const dimension = selectedFeasibilityCandidate.assessment.dimensions[key];

                  return (
                    <section aria-label={`${label}维度`} key={key}>
                      <h4>
                        {label} · {dimension.score}
                      </h4>
                      <p>{dimension.rationale}</p>
                      <div className="project-feasibility-signal-chips">
                        {dimension.signals.map((signal) => (
                          <span className="project-intake-tag" key={signal}>
                            {signal}
                          </span>
                        ))}
                      </div>
                    </section>
                  );
                })}
                {selectedFeasibilityCandidate.assessment.recommendation === 'go' ? (
                  <p className="project-strategy-detail-hint">
                    用「生成立项 BRD 草案」把四维评估落成立项 BRD 并进入立项审核池；或用上方「在讨论区追问 AI」把取舍带入讨论区。
                  </p>
                ) : (
                  <p className="project-strategy-detail-hint">
                    当前建议为
                    {feasibilityRecommendationLabel[selectedFeasibilityCandidate.assessment.recommendation]}
                    ，先补齐证据/资源或降低风险后再评估立项。
                  </p>
                )}
                <ScenarioAdvicePanel
                  onDismiss={() => dismissScenarioAdvice('feasibility')}
                  onRequest={() => feasibilityAdviceInput && requestScenarioAdvice(feasibilityAdviceInput)}
                  sources={feasibilityAdviceInput ? deriveScenarioAdviceSources(feasibilityAdviceInput) : []}
                  state={adviceByScenario.feasibility}
                  testId="scenario-advice-feasibility"
                />
              </div>
            </ProjectDetailRail>
          ) : null}
        </div>
      </section>
    );
  };

  const handleOpenExecutionHealthItem = (health: ProjectExecutionHealth) => {
    // F2：统一选择入口——写入统一的 selectedProjectId，让选择在各子视图之间自动带过来。
    selectProject(health.projectId);
    setIsMonitoringDetailDismissed(false);
  };

  // 台账行「点开/收起」：已展开的当前行再点一次收起，否则选中并展开该行的健康明细。
  const toggleExecutionHealthItem = (health: ProjectExecutionHealth) => {
    if (health.projectId === selectedExecutionHealth?.projectId && !isMonitoringDetailDismissed) {
      setIsMonitoringDetailDismissed(true);
      return;
    }

    handleOpenExecutionHealthItem(health);
  };

  const renderExecutionMonitoringPanel = () => {
    const selectedMonitorTrackingItem = selectedExecutionHealth
      ? projectTrackingItems.find((item) => item.id === selectedExecutionHealth.projectId)
      : undefined;
    // #10：租户级「执行系统配置 / 映射」从项目跟进迁到执行监控——执行系统是执行侧的租户设置，归属这里更自然。
    const executionSystemOptions: Array<{
      description: string;
      key: ProjectExecutionSystemKey;
      label: string;
      title: string;
    }> = [
      {
        description: '适合轻量项目、需求拆解和项目频道内协作。',
        key: 'internalList',
        label: 'SignalHub 内置 List',
        title: '租户执行源',
      },
      {
        description: '适合研发交付真相在外部系统维护的项目。',
        key: 'jira',
        label: 'Jira',
        title: '外部连接器',
      },
      {
        description: '管理员可配置 Feishu、Linear 或 Generic Adapter。',
        key: 'external',
        label: '外部项目管理系统',
        title: '可扩展模式',
      },
    ];
    const selectedExecutionSystemOption =
      executionSystemOptions.find((option) => option.key === selectedExecutionSystem) ?? executionSystemOptions[0];
    const selectedExecutionTargetSystem = resolveProjectExecutionTargetSystem(selectedExecutionSystem);
    const executionSystemMappingValidation = validateProjectManagementExternalMapping({
      mapping: projectExecutionSystemMappingValuesByKey[selectedExecutionSystem],
      targetSystem: selectedExecutionTargetSystem,
    });
    const executionSystemDryRunSummary = {
      documentCount: selectedMonitorTrackingItem ? 2 : projectTrackingItems.length,
      itemCount: selectedMonitorTrackingItem
        ? selectedMonitorTrackingItem.requirementTotal
        : projectTrackingItems.reduce((total, item) => total + item.requirementTotal, 0),
      projectName: selectedMonitorTrackingItem?.title ?? '执行监控池',
      sourceRefs: selectedMonitorTrackingItem
        ? [
            `channel:${selectedMonitorTrackingItem.channelId}`,
            `canvas:${selectedMonitorTrackingItem.id}:brd`,
            `list:${selectedMonitorTrackingItem.id}:requirements`,
          ]
        : ['project-management:execution-pool', 'project-management:execution-config'],
    };

    return (
      <section aria-label="执行监控工作台" className="project-management-scenario-panel project-execution-monitor">
        <section aria-label="执行监控说明" className="project-execution-monitor-intro">
          <div className="project-strategy-input-heading">
            <h3>执行监控 · 健康台账</h3>
            <p>
              一行一个在执行项目，列出阶段 · 健康 · 进度对目标 · 风险 · 资源使用；点开任意行内联展开该项目的进展 /
              风险 / 问题描述。数据来自项目跟进的实时快照。
            </p>
          </div>
          <div aria-label="执行监控摘要" className="project-execution-monitor-summary" role="group">
            <span>在执行 {executionMonitorSummary.total}</span>
            <span className="on_track">按节奏 {executionMonitorSummary.onTrack}</span>
            <span
              aria-hidden="true"
              className="project-execution-monitor-summary-bar"
            >
              <i
                className="on_track"
                style={{
                  width: `${
                    executionMonitorSummary.total > 0
                      ? (executionMonitorSummary.onTrack / executionMonitorSummary.total) * 100
                      : 0
                  }%`,
                }}
              />
              <i
                className="at_risk"
                style={{
                  width: `${
                    executionMonitorSummary.total > 0
                      ? (executionMonitorSummary.atRisk / executionMonitorSummary.total) * 100
                      : 0
                  }%`,
                }}
              />
              <i
                className="blocked"
                style={{
                  width: `${
                    executionMonitorSummary.total > 0
                      ? (executionMonitorSummary.blocked / executionMonitorSummary.total) * 100
                      : 0
                  }%`,
                }}
              />
            </span>
            <span className={executionMonitorSummary.atRisk > 0 ? 'at_risk' : undefined}>
              偏离风险 {executionMonitorSummary.atRisk}
            </span>
            <span className={executionMonitorSummary.blocked > 0 ? 'blocked' : undefined}>
              受阻 {executionMonitorSummary.blocked}
            </span>
            <span className={executionMonitorSummary.atRiskOrBlockedCount > 0 ? 'warning' : undefined}>
              需关注 {executionMonitorSummary.atRiskOrBlockedCount}
            </span>
          </div>
        </section>

        <details className="project-execution-system-config-shell">
          <summary>租户执行系统配置与映射</summary>
          <section aria-label="执行系统配置" className="project-tracking-execution-config">
            {executionSystemOptions.map((option) => (
              <button
                aria-label={`选择执行系统：${option.label}`}
                aria-pressed={selectedExecutionSystem === option.key}
                key={option.key}
                onClick={() => setSelectedExecutionSystem(option.key)}
                type="button"
              >
                <span>{option.title}</span>
                <strong>{option.label}</strong>
                <small>{option.description}</small>
              </button>
            ))}
          </section>
          <ProjectExternalMappingPanel
            dryRunSummary={executionSystemDryRunSummary}
            targetSystem={selectedExecutionTargetSystem}
            validation={executionSystemMappingValidation}
          />
          <section aria-label="执行配置影响" className="project-tracking-execution-impact">
            <article>
              <span>租户默认</span>
              <strong>当前默认执行系统：{selectedExecutionSystemOption.label}</strong>
              <small>
                {selectedExecutionSystem === 'jira'
                  ? '新通过立项项目将默认创建 Jira 对接任务。'
                  : selectedExecutionSystem === 'external'
                    ? '新通过立项项目将默认进入外部项目系统同步队列。'
                    : '新通过立项项目将默认使用 SignalHub 内置 List 承接需求。'}
              </small>
            </article>
            <article>
              <span>跟进事实</span>
              <strong>执行来源不被覆盖</strong>
              <small>项目跟进列表会继续显示真实执行来源，避免把租户默认配置误当成项目事实。</small>
            </article>
          </section>
        </details>

        <div className="project-execution-monitor-body">
          {executionHealthList.length === 0 ? (
            renderScenarioEmptyState({
              ctaLabel: '去项目跟进推进',
              hint: '先在项目跟进里推进已批准的项目，这里会自动跟上它们的健康度、数据与迭代信号。',
              onCta: () => handleSelectScenario('handoff'),
              title: '还没有在执行的项目',
            })
          ) : (
            <div className="project-execution-ledger-scroll">
              <table aria-label="执行监控表" className="project-execution-ledger">
                <thead>
                  <tr>
                    <th>项目</th>
                    <th>阶段</th>
                    <th>健康</th>
                    <th>进度对目标</th>
                    <th className="num">风险</th>
                    <th>资源使用</th>
                    <th className="num">告警</th>
                  </tr>
                </thead>
                <tbody>
                  {executionHealthList.map((health) => {
                    const track = projectTrackingItems.find((item) => item.id === health.projectId);
                    const isExpanded =
                      health.projectId === selectedExecutionHealth?.projectId && !isMonitoringDetailDismissed;
                    const gap = health.progressPercent - EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT;
                    const gapLabel = gap > 0 ? `+${gap}pts` : gap < 0 ? `${gap}pts` : '达标';
                    const remaining = track ? Math.max(track.requirementTotal - track.requirementDone, 0) : 0;

                    return (
                      <Fragment key={health.projectId}>
                        <tr className={isExpanded ? 'project-execution-ledger-row expanded' : 'project-execution-ledger-row'}>
                          <td className="project-execution-ledger-name">
                            <button
                              aria-expanded={isExpanded}
                              aria-label={`查看执行监控：${health.title}`}
                              className="project-management-project-link"
                              onClick={() => toggleExecutionHealthItem(health)}
                              type="button"
                            >
                              <span aria-hidden="true" className="project-execution-ledger-caret">
                                {isExpanded ? '▾' : '▸'}
                              </span>
                              <span className="project-execution-ledger-name-body">
                                <strong>{health.title}</strong>
                                <small>
                                  {health.owner}
                                  {track ? ` · ${track.executionSource}` : ''}
                                </small>
                              </span>
                            </button>
                          </td>
                          <td>
                            <span className="project-execution-stage-badge">{health.nextCheckpoint}</span>
                          </td>
                          <td>
                            <span className={`project-execution-health-badge ${health.healthStatus}`}>
                              {executionHealthStatusLabel[health.healthStatus]}
                            </span>
                          </td>
                          <td>
                            <div className="project-execution-ledger-progress">
                              <span aria-hidden="true" className="project-execution-ledger-track">
                                <i style={{ width: `${health.progressPercent}%` }} />
                                <b style={{ left: `${EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT}%` }} />
                              </span>
                              <span className={gap >= 0 ? 'project-execution-ledger-gap ahead' : 'project-execution-ledger-gap behind'}>
                                {health.progressPercent}% · {gapLabel}
                              </span>
                            </div>
                          </td>
                          <td className="num">{health.riskLevel}★</td>
                          <td className="project-execution-ledger-resource">
                            {track ? `1 Owner · 需求 ${track.requirementTotal}/在途 ${remaining}` : '1 Owner'}
                          </td>
                          <td className="num">{health.alerts.length > 0 ? `${health.alerts.length} 项` : '—'}</td>
                        </tr>
                        {isExpanded && track ? (
                          <tr className="project-execution-ledger-detail">
                            <td colSpan={7}>
                              <div className="project-execution-detail-grid">
                                <section aria-label={`进展描述：${health.title}`} className="project-execution-detail-sec full">
                                  <h4>
                                    进展描述
                                    <span className="project-execution-detail-pill ok">{health.nextCheckpoint}</span>
                                  </h4>
                                  <p>{track.launchSummary}</p>
                                  <p className="muted">{health.progressVsTargetLabel}</p>
                                </section>
                                <section aria-label={`风险描述：${health.title}`} className="project-execution-detail-sec">
                                  <h4>
                                    风险描述
                                    <span className="project-execution-detail-pill mut">{health.riskLevel}★</span>
                                  </h4>
                                  <p>{track.riskSummary}</p>
                                </section>
                                <section aria-label={`资源使用：${health.title}`} className="project-execution-detail-sec">
                                  <h4>
                                    资源使用
                                    <span className="project-execution-detail-pill amb">承接口径</span>
                                  </h4>
                                  <dl className="project-execution-resource-grid">
                                    <div>
                                      <dt>Owner</dt>
                                      <dd>{health.owner}</dd>
                                    </div>
                                    <div>
                                      <dt>执行载体</dt>
                                      <dd>{track.executionSource}</dd>
                                    </div>
                                    <div>
                                      <dt>需求规模</dt>
                                      <dd>
                                        {track.requirementTotal} · 在途 {remaining}
                                      </dd>
                                    </div>
                                  </dl>
                                  <small>数据模型暂无人力 / 工时字段，按 Owner + 执行载体 + 需求规模呈现承接口径。</small>
                                </section>
                                <section aria-label={`问题描述：${health.title}`} className="project-execution-detail-sec full">
                                  <h4>
                                    问题描述
                                    {health.alerts.length > 0 ? (
                                      <span className="project-execution-detail-pill warn">{health.alerts.length} 告警</span>
                                    ) : null}
                                  </h4>
                                  <p>
                                    <span className="project-execution-detail-lead">PRD</span>
                                    {track.prdIssueSummary}
                                  </p>
                                  <p>
                                    <span className="project-execution-detail-lead">沟通</span>
                                    {track.communicationIssueSummary}
                                  </p>
                                  {health.alerts.length > 0 ? (
                                    <ul className="project-execution-monitor-alerts">
                                      {health.alerts.map((alert) => (
                                        <li key={alert}>{alert}</li>
                                      ))}
                                    </ul>
                                  ) : null}
                                </section>
                                <div className="project-execution-detail-actions">
                                  <button
                                    aria-label={`打开项目频道：${health.title}`}
                                    className="secondary-action compact"
                                    onClick={() => handleOpenProjectChannel(health.title, track.channelId)}
                                    type="button"
                                  >
                                    打开项目频道
                                  </button>
                                  <button
                                    aria-label={`打开需求 List：${health.title}`}
                                    className="secondary-action compact"
                                    onClick={() => handleOpenProjectChannel(health.title, track.channelId)}
                                    type="button"
                                  >
                                    需求 List
                                  </button>
                                  <span className="project-execution-detail-hint">
                                    用上方「在讨论区追问 AI」把该项目的健康与偏差带回项目频道跟进（复用项目跟进同步草稿，不伪造 AI）。
                                  </span>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    );
  };

  const handleOpenWinBattleProject = (project: WinBattleProjectAchievement) => {
    // F2：真实项目写入统一 selectedProjectId 让选择跨视图带过来；演示项目 id 非真实频道，不污染统一选择。
    if (!project.isDemo) {
      selectProject(project.projectId);
    }
    setSelectedWinBattleProjectId(project.projectId);
    setIsAnalysisDetailDismissed(false);
  };

  const renderWinBattleGoalBar = (goal: WinBattleProjectAchievement['goal']) => {
    const tone = goal.status === 'achieved' ? 'good' : goal.status === 'behind' ? 'behind' : 'mid';
    const width = goal.achievedPercent ?? goal.deliveryPercent;

    return (
      <div className="project-winbattle-goal">
        <div className="project-winbattle-goal-label">目标：{goal.goalLabel}</div>
        <div aria-hidden="true" className={`project-winbattle-goal-track ${tone}`}>
          <i style={{ width: `${Math.max(0, Math.min(100, width))}%` }} />
        </div>
        <span className={`project-winbattle-goal-status ${tone}`}>{goal.statusLabel}</span>
      </div>
    );
  };

  const renderWinBattleAssumptionCounts = (assumptions: WinBattleProjectAchievement['assumptions']) => {
    const validated = assumptions.filter((entry) => entry.outcome === 'validated').length;
    const invalidated = assumptions.filter((entry) => entry.outcome === 'invalidated').length;
    const pending = assumptions.filter((entry) => entry.outcome === 'pending').length;

    return (
      <div className="project-winbattle-assumption-counts">
        {validated > 0 ? <b className="validated">验证 {validated}</b> : null}
        {invalidated > 0 ? <b className="invalidated">证伪 {invalidated}</b> : null}
        {pending > 0 ? <b className="pending">待验证 {pending}</b> : null}
        {assumptions.length === 0 ? <b className="pending">暂无假设</b> : null}
      </div>
    );
  };

  const renderDataAnalysisPanel = () => {
    const selectedWinBattleTrackingItem = selectedWinBattleContext
      ? projectTrackingItems.find((item) => item.id === selectedWinBattleContext.project.projectId)
      : undefined;

    return (
      <section aria-label="数据分析工作台" className="project-management-scenario-panel project-winbattle">
        <section aria-label="数据分析说明" className="project-winbattle-intro">
          <div className="project-strategy-input-heading">
            <h3>数据分析 · 战役达成成效盘</h3>
            <p>
              站在必赢战役达成的角度看每个项目：数据效果、业务目标达成进展、假设验证 / 证伪了多少。项目按承接的必赢战役归组，向上汇总到战役达成。
            </p>
          </div>
          <div aria-label="数据分析摘要" className="project-winbattle-summary" role="group">
            <span>必赢战役 {winBattleSummary.betCount}</span>
            <span>在推进项目 {winBattleSummary.projectCount}</span>
            <span className="good">效果已回收 {winBattleSummary.effectRecoveredCount}</span>
            <span className="good">假设验证 {winBattleSummary.assumptionCounts.validated}</span>
            <span className={winBattleSummary.assumptionCounts.invalidated > 0 ? 'bad' : undefined}>
              证伪 {winBattleSummary.assumptionCounts.invalidated}
            </span>
            <span>待验证 {winBattleSummary.assumptionCounts.pending}</span>
            {winBattleSummary.demoProjectCount > 0 ? (
              <span className="demo">含 {winBattleSummary.demoProjectCount} 个演示项目（标注 演示）</span>
            ) : null}
          </div>
        </section>

        <div className="project-winbattle-body">
          <section aria-label="战役达成列表" className="project-winbattle-list">
            {winBattleAchievements.length === 0 ? (
              renderScenarioEmptyState({
                ctaLabel: '去项目跟进推进',
                hint: '先在项目跟进里推进已批准、已关联必赢战役的项目，这里会按战役汇总它们的数据效果与达成。',
                onCta: () => handleSelectScenario('handoff'),
                title: '还没有承接战役的在推进项目',
              })
            ) : (
              winBattleAchievements.map((achievement) => (
                <section
                  aria-label={`战役达成：${achievement.betTitle}`}
                  className="project-winbattle-bet"
                  key={achievement.betId}
                >
                  <header className="project-winbattle-bet-head">
                    <span aria-hidden="true" className="project-winbattle-bet-dot" />
                    <div className="project-winbattle-bet-title">
                      <strong>{achievement.betTitle}</strong>
                      <span>
                        {achievement.objective} · 承接 {achievement.projectCount} 项目 · 对齐分{' '}
                        {achievement.alignmentScore}
                      </span>
                    </div>
                    <div className="project-winbattle-bet-roll">
                      <span className="project-winbattle-bet-goal">目标达成 {achievement.goalStatusLabel}</span>
                      {renderWinBattleAssumptionCounts(achievement.projects.flatMap((project) => project.assumptions))}
                    </div>
                  </header>
                  <div className="project-winbattle-table-scroll">
                    <table aria-label={`战役项目成效：${achievement.betTitle}`} className="project-winbattle-table">
                      <thead>
                        <tr>
                          <th>项目</th>
                          <th>数据效果</th>
                          <th>业务目标达成进展</th>
                          <th>假设验证</th>
                        </tr>
                      </thead>
                      <tbody>
                        {achievement.projects.map((project) => (
                          <tr
                            className={
                              project.projectId === selectedWinBattleContext?.project.projectId ? 'selected' : undefined
                            }
                            key={project.projectId}
                          >
                            <td className="project-winbattle-name">
                              <button
                                aria-label={`查看项目成效：${project.title}`}
                                className="project-management-project-link"
                                onClick={() => handleOpenWinBattleProject(project)}
                                type="button"
                              >
                                <span>
                                  {project.title}
                                  {project.isDemo ? <em className="project-winbattle-demo">演示</em> : null}
                                </span>
                                <small>
                                  {project.owner} · 交付 {project.requirementDone}/{project.requirementTotal}
                                </small>
                              </button>
                            </td>
                            <td className="project-winbattle-effect">
                              {project.effectRecovered ? (
                                <span className="ok">✓ 效果已回收</span>
                              ) : (
                                <span className="wait">效果待回收</span>
                              )}
                              <p>{project.effectSummary}</p>
                            </td>
                            <td>{renderWinBattleGoalBar(project.goal)}</td>
                            <td>{renderWinBattleAssumptionCounts(project.assumptions)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))
            )}
          </section>

          {selectedWinBattleContext ? (
            <ProjectDetailRail
              ariaLabel="项目成效详情"
              channelHandle={
                selectedWinBattleTrackingItem
                  ? resolveProjectChannelHandle({
                      channelId: selectedWinBattleTrackingItem.channelId,
                      id: selectedWinBattleTrackingItem.id,
                      title: selectedWinBattleTrackingItem.title,
                    })
                  : undefined
              }
              className="project-winbattle-detail"
              closeAriaLabel="关闭项目成效详情"
              eyebrow={`必赢战役 · ${selectedWinBattleContext.achievement.betTitle}`}
              onClose={() => setIsAnalysisDetailDismissed(true)}
              title={selectedWinBattleContext.project.title}
            >
              <div className="project-winbattle-detail-body">
                <div className="project-winbattle-detail-meta">
                  {selectedWinBattleContext.project.isDemo ? (
                    <span className="project-winbattle-demo">演示</span>
                  ) : null}
                  <span>
                    {selectedWinBattleContext.project.owner} · 交付 {selectedWinBattleContext.project.requirementDone}/
                    {selectedWinBattleContext.project.requirementTotal}
                  </span>
                </div>
                <section aria-label="业务目标达成进展" className="project-winbattle-detail-goal">
                  <h4>业务目标达成进展</h4>
                  {selectedWinBattleContext.project.goal.achievedPercent !== null ? (
                    <strong className="project-winbattle-detail-big">
                      {selectedWinBattleContext.project.goal.actualLabel}
                      <small> / 目标 {selectedWinBattleContext.project.goal.targetLabel}</small>
                    </strong>
                  ) : (
                    <strong className="project-winbattle-detail-big wait">
                      {selectedWinBattleContext.project.goal.actualLabel}
                    </strong>
                  )}
                  {renderWinBattleGoalBar(selectedWinBattleContext.project.goal)}
                </section>
                <section aria-label="数据效果" className="project-winbattle-detail-effect">
                  <h4>数据效果</h4>
                  <p>{selectedWinBattleContext.project.effectSummary}</p>
                  {selectedWinBattleContext.project.evidenceRefs.length > 0 ? (
                    <small>证据：{selectedWinBattleContext.project.evidenceRefs.join('、')}</small>
                  ) : null}
                </section>
                <section aria-label="假设验证台账" className="project-winbattle-ledger">
                  <div className="project-winbattle-ledger-head">
                    <h4>假设验证台账</h4>
                    {renderWinBattleAssumptionCounts(selectedWinBattleContext.project.assumptions)}
                  </div>
                  {selectedWinBattleContext.project.assumptions.length === 0 ? (
                    <p className="project-winbattle-ledger-empty">该项目尚未登记核心假设。</p>
                  ) : (
                    <ul>
                      {selectedWinBattleContext.project.assumptions.map((assumption) => (
                        <li className={assumption.outcome} key={assumption.statement}>
                          <span aria-hidden="true" className="project-winbattle-ledger-icon">
                            {assumption.outcome === 'validated' ? '✓' : assumption.outcome === 'invalidated' ? '✗' : '·'}
                          </span>
                          <div>
                            <strong>{assumption.statement}</strong>
                            <p>{assumption.note}</p>
                          </div>
                          <span className="project-winbattle-ledger-status">
                            {winBattleAssumptionLabel[assumption.outcome]}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
                <p className="project-strategy-detail-hint">
                  用上方「在讨论区追问 AI」把该项目对战役的达成与假设结论带回项目频道（复用项目跟进同步草稿，不伪造 AI）。
                </p>
              </div>
            </ProjectDetailRail>
          ) : null}
        </div>
      </section>
    );
  };

  const handleOpenIterationProposal = (proposal: IterationProposal) => {
    // F2：统一选择入口——写入统一的 selectedProjectId，让选择在各子视图之间自动带过来。
    selectProject(proposal.sourceProjectId);
    setSelectedIterationProposalId(proposal.id);
    setIsIterationDetailDismissed(false);
  };

  // 闭环动作（loop-close）：把每条迭代提案接回一个既有的真实机制，反哺飞轮更早阶段——
  // adjust_bet 回到战略拆解（与 F9 交叉跳转同款 handleSelectScenario / 受控 onScenarioChange）；
  // spawn_idea 反哺立项管理、archive_learning 去复盘管理（同样是既有场景切换）；
  // escalate_risk 复用项目跟进同步草稿的真实 onDraftProjectTrackingSync 下游。全程无伪造 AI、无空动作。
  const resolveIterationLoopClose = (
    proposal: IterationProposal,
  ): { disabled: boolean; disabledReason?: string; label: string; run?: () => void } => {
    if (proposal.kind === 'adjust_bet') {
      return {
        disabled: false,
        label: '回到战略拆解',
        run: () => {
          selectProject(proposal.sourceProjectId);
          handleSelectScenario('strategy');
        },
      };
    }

    if (proposal.kind === 'spawn_idea') {
      return {
        disabled: false,
        label: '反哺立项',
        run: () => {
          selectProject(proposal.sourceProjectId);
          handleSelectScenario('intake');
        },
      };
    }

    if (proposal.kind === 'archive_learning') {
      return {
        disabled: false,
        label: '去复盘归档',
        run: () => {
          selectProject(proposal.sourceProjectId);
          handleSelectScenario('learning');
        },
      };
    }

    // escalate_risk：回到项目跟进升级风险 → 复用真实的项目跟进同步草稿下游（同源 handler，无伪造 AI）。
    const trackingItemForEscalation = projectTrackingItems.find((item) => item.id === proposal.sourceProjectId);

    if (!onDraftProjectTrackingSync || !trackingItemForEscalation) {
      return { disabled: true, disabledReason: '暂无可同步的项目跟进项，无法回到项目跟进升级风险。', label: '回到项目跟进' };
    }

    return {
      disabled: false,
      label: '回到项目跟进',
      run: () => {
        selectProject(proposal.sourceProjectId);
        onDraftProjectTrackingSync(
          buildProjectTrackingSyncDraft(
            trackingItemForEscalation,
            trackingItemForEscalation.effectSummary,
            trackingItemForEscalation.effectLink,
            undefined,
          ),
        );
      },
    };
  };

  const renderIterationPanel = () => {
    const selectedProposalTrackingItem = selectedIterationProposal
      ? projectTrackingItems.find((item) => item.id === selectedIterationProposal.sourceProjectId)
      : undefined;
    const selectedProposalLoopClose = selectedIterationProposal
      ? resolveIterationLoopClose(selectedIterationProposal)
      : undefined;
    // 「AI 建议」输入：把迭代提案（数据分析 + 执行健康折算）序列化为有界建议输入。
    const iterationAdviceInput: ScenarioAdviceInput | undefined = selectedIterationProposal
      ? {
          contextSummary: `${iterationSummary.total} 条迭代提案，其中 ${iterationSummary.actionableCount} 条可执行。当前聚焦：${selectedIterationProposal.title}。`,
          items: iterationProposals.map((proposal) => ({
            detail: proposal.rationale,
            metrics: [`优先级 ${proposal.priority}`, proposal.targetHint],
            title: proposal.title,
          })),
          scenario: 'iteration',
          ...(businessContext ? { businessContext } : {}),
        }
      : undefined;

    return (
      <section aria-label="迭代工作台" className="project-management-scenario-panel project-iteration">
        <section aria-label="迭代说明" className="project-iteration-intro">
          <div className="project-strategy-input-heading">
            <h3>下一步怎么调？</h3>
            <p>
              读同一批数据分析洞察（效果 / 偏差 / 风险 / 趋势）与执行健康，折算出可判定的迭代提案——
              调整战役、复制打法 / 新 Idea、升级风险、归档复盘，每条都反哺飞轮更早阶段，闭合下一轮。
              全部由执行数据模板化派生，不伪造结论。数据来自项目跟进的实时快照。
            </p>
          </div>
          <div aria-label="迭代摘要" className="project-iteration-summary" role="group">
            <span>提案 {iterationSummary.total}</span>
            <span className="adjust_bet">调整战役 {iterationSummary.countByKind.adjust_bet}</span>
            <span className="escalate_risk">升级风险 {iterationSummary.countByKind.escalate_risk}</span>
            <span className="spawn_idea">复制打法 {iterationSummary.countByKind.spawn_idea}</span>
            <span className="archive_learning">归档复盘 {iterationSummary.countByKind.archive_learning}</span>
            <span className={iterationSummary.actionableCount > 0 ? 'warning' : undefined}>
              可执行 {iterationSummary.actionableCount}
            </span>
          </div>
          <div aria-label="迭代视图" className="project-execution-monitor-viewswitch" role="tablist">
            {(['list', 'table'] as const).map((mode) => (
              <button
                aria-selected={iterationView === mode}
                className={iterationView === mode ? 'active' : undefined}
                key={mode}
                onClick={() => setIterationView(mode)}
                role="tab"
                type="button"
              >
                {mode === 'list' ? '列表' : '表格'}
              </button>
            ))}
          </div>
        </section>

        <div className="project-iteration-body">
          <section aria-label="迭代提案列表" className="project-iteration-list">
            {iterationProposals.length === 0 ? (
              renderScenarioEmptyState({
                ctaLabel: '去项目跟进推进',
                hint: '先在项目跟进里推进已批准的项目，这里会自动跟上它们的健康度、数据与迭代信号。',
                onCta: () => handleSelectScenario('handoff'),
                title: '还没有在执行的项目',
              })
            ) : iterationView === 'table' ? (
              <div className="project-execution-monitor-table-scroll">
                <table aria-label="迭代提案表" className="project-execution-monitor-table">
                  <thead>
                    <tr>
                      <th>类型</th>
                      <th>提案</th>
                      <th>理由</th>
                      <th>目标</th>
                      <th>优先级</th>
                      <th>闭环</th>
                    </tr>
                  </thead>
                  <tbody>
                    {iterationProposals.map((proposal) => {
                      const loopClose = resolveIterationLoopClose(proposal);

                      return (
                        <tr
                          className={proposal.id === selectedIterationProposal?.id ? 'selected' : undefined}
                          key={proposal.id}
                        >
                          <td>
                            <span className={`project-iteration-badge ${proposal.kind}`}>
                              {iterationKindLabel[proposal.kind]}
                            </span>
                          </td>
                          <td>
                            <button
                              aria-label={`查看迭代提案：${proposal.title}`}
                              className="project-management-project-link"
                              onClick={() => handleOpenIterationProposal(proposal)}
                              type="button"
                            >
                              {proposal.title}
                            </button>
                          </td>
                          <td>{proposal.rationale}</td>
                          <td>{proposal.targetHint}</td>
                          <td>{proposal.priority}</td>
                          <td>
                            <button
                              aria-label={`${loopClose.label}：${proposal.title}`}
                              className="secondary-action compact"
                              disabled={loopClose.disabled}
                              onClick={loopClose.run}
                              title={loopClose.disabledReason}
                              type="button"
                            >
                              {loopClose.label}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="project-management-queue">
                {iterationProposals.map((proposal) => {
                  const loopClose = resolveIterationLoopClose(proposal);

                  return (
                    <article
                      className={
                        proposal.id === selectedIterationProposal?.id
                          ? 'project-management-queue-row selected'
                          : 'project-management-queue-row'
                      }
                      key={proposal.id}
                    >
                      <button
                        aria-label={`查看迭代提案：${proposal.title}`}
                        className="project-management-queue-row-main"
                        onClick={() => handleOpenIterationProposal(proposal)}
                        type="button"
                      >
                        <div className="project-intake-card-title">
                          <span className={`project-iteration-badge ${proposal.kind}`}>
                            {iterationKindLabel[proposal.kind]}
                          </span>
                          <strong>{proposal.title}</strong>
                        </div>
                        <p className="project-iteration-rationale">{proposal.rationale}</p>
                        <div className="project-iteration-meta">
                          <span className="project-iteration-target">{proposal.targetHint}</span>
                          <span
                            className="project-data-insight-strength"
                            aria-label={`优先级 ${proposal.priority}`}
                          >
                            <span>优先级</span>
                            <i>
                              <b style={{ width: `${proposal.priority}%` }} />
                            </i>
                            <em>{proposal.priority}</em>
                          </span>
                        </div>
                      </button>
                      <button
                        aria-label={`${loopClose.label}：${proposal.title}`}
                        className="secondary-action compact"
                        disabled={loopClose.disabled}
                        onClick={loopClose.run}
                        title={loopClose.disabledReason}
                        type="button"
                      >
                        {loopClose.label}
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {selectedIterationProposal && selectedProposalLoopClose ? (
            <ProjectDetailRail
              ariaLabel="迭代提案详情"
              channelHandle={
                selectedProposalTrackingItem
                  ? resolveProjectChannelHandle({
                      channelId: selectedProposalTrackingItem.channelId,
                      id: selectedProposalTrackingItem.id,
                      title: selectedProposalTrackingItem.title,
                    })
                  : undefined
              }
              className="project-iteration-detail"
              closeAriaLabel="关闭迭代提案详情"
              eyebrow={iterationKindLabel[selectedIterationProposal.kind]}
              onClose={() => setIsIterationDetailDismissed(true)}
              title={selectedIterationProposal.title}
            >
              <div className="project-iteration-detail-body">
                <div className="project-strategy-detail-meta">
                  <span className={`project-iteration-badge ${selectedIterationProposal.kind}`}>
                    {iterationKindLabel[selectedIterationProposal.kind]}
                  </span>
                  <span>{selectedIterationProposal.targetHint}</span>
                </div>
                <div
                  className="project-data-insight-strength"
                  aria-label={`优先级 ${selectedIterationProposal.priority}`}
                >
                  <span>优先级</span>
                  <i>
                    <b style={{ width: `${selectedIterationProposal.priority}%` }} />
                  </i>
                  <em>{selectedIterationProposal.priority}</em>
                </div>
                <section aria-label="迭代理由">
                  <h4>为什么这么调</h4>
                  <p>{selectedIterationProposal.rationale}</p>
                </section>
                <button
                  aria-label={`${selectedProposalLoopClose.label}：${selectedIterationProposal.title}`}
                  className="primary-action compact"
                  disabled={selectedProposalLoopClose.disabled}
                  onClick={selectedProposalLoopClose.run}
                  title={selectedProposalLoopClose.disabledReason}
                  type="button"
                >
                  {selectedProposalLoopClose.label}
                </button>
                <p className="project-strategy-detail-hint">
                  「{selectedProposalLoopClose.label}」把该提案接回既有机制反哺更早阶段；或用上方「在讨论区追问 AI」把读数带回项目频道（复用项目跟进同步草稿，不伪造 AI）。
                </p>
                <ScenarioAdvicePanel
                  onDismiss={() => dismissScenarioAdvice('iteration')}
                  onRequest={() => iterationAdviceInput && requestScenarioAdvice(iterationAdviceInput)}
                  sources={iterationAdviceInput ? deriveScenarioAdviceSources(iterationAdviceInput) : []}
                  state={adviceByScenario.iteration}
                  testId="scenario-advice-iteration"
                />
              </div>
            </ProjectDetailRail>
          ) : null}
        </div>
      </section>
    );
  };

  const renderScenarioPanel = () => {
    if (activeScenario === 'strategy') {
      return renderStrategyDecompositionPanel();
    }

    if (activeScenario === 'roadmap') {
      return renderRoadmapPanel();
    }

    if (activeScenario === 'feasibility') {
      return renderFeasibilityPanel();
    }

    if (activeScenario === 'monitoring') {
      return renderExecutionMonitoringPanel();
    }

    if (activeScenario === 'analysis') {
      return renderDataAnalysisPanel();
    }

    if (activeScenario === 'iteration') {
      return renderIterationPanel();
    }

    if (!selectedItem) {
      return null;
    }

    if (activeScenario === 'overview') {
      return renderProjectOverviewPanel();
    }

    if (activeScenario === 'intake') {
      const isReadyForReviewPool = selectedInitiationReview?.status === 'ready';
      const isSubmittedToReviewPool = Boolean(selectedItem && reviewPoolSubmissionById[selectedItem.id]);
      const reviewDiscussionReadinessId = selectedItem ? `review-discussion-readiness-${selectedItem.id}` : undefined;
      const reviewDiscussionReadinessMessage = isSubmittedToReviewPool
        ? '已进入评审池，可在讨论区继续评审。'
        : isReadyForReviewPool
          ? '材料已补齐，可以发起评审讨论。'
          : selectedInitiationTask
            ? `发起前需补齐：${selectedInitiationTask.title}。请先采纳 AI 建议，或打开项目频道完善材料。`
            : '选择一个立项项目后，AI 会判断是否可以发起评审讨论。';
      const isReviewDiscussionDisabled = !isReadyForReviewPool || isSubmittedToReviewPool;

      return (
        <section aria-label="立项审核池" className="project-management-scenario-panel">
          <div className="project-strategy-input-heading">
            <h3>立项管理 · 就绪度闸门 + 证据清单</h3>
            <p>
              一屏答：过没过预审门（就绪分 + 一键提交）→ 八项立项证据逐项核对（差什么、怎么补）→ 过程目标 / 里程碑 / BRD
              收进抽屉。
            </p>
          </div>
          {renderSubmittedInitiationSnapshots()}
          <section aria-label="AI 立项协作台" className="project-initiation-copilot">
            <aside aria-label="AI 预审队列" className="project-initiation-candidate-rail">
              <div>
                <span>AI 预审</span>
                <strong>{scenarioModel.intakeQueue.length}</strong>
              </div>
              <div className="project-management-queue compact">
                {scenarioModel.intakeQueue.map((item) => (
                  <article
                    className={
                      item.id === selectedItem.id ? 'project-management-queue-row selected' : 'project-management-queue-row'
                    }
                    key={item.id}
                  >
                    <button
                      aria-label={`选择立项项目：${item.title}`}
                      className="project-management-queue-row-main"
                      onClick={() => selectProject(item.id)}
                      type="button"
                    >
                      <div className="project-intake-card-title">
                        <span>{reviewLabelByStatus[item.reviewStatus]}</span>
                        <strong>{item.title}</strong>
                      </div>
                      <div className="project-intake-tags">
                        {item.precheck.projectTypeLabels.map((label) => (
                          <span className="project-intake-tag" key={label}>
                            {label}
                          </span>
                        ))}
                        {item.precheck.riskFlags.slice(0, 2).map((flag) => (
                          <span className="project-intake-tag warning" key={flag}>
                            {flag}
                          </span>
                        ))}
                      </div>
                      <small>{item.precheck.decisionSummary}</small>
                      <div className="project-intake-benefit">
                        <span>{item.precheck.benefit.expression}</span>
                        <i>
                          <b style={{ width: `${item.precheck.benefit.score}%` }} />
                        </i>
                      </div>
                    </button>
                    <button
                      aria-label={`从立项池打开项目频道：${item.title}`}
                      className="secondary-action compact"
                      onClick={() =>
                        handleOpenProjectChannel(item.title, items.find((project) => project.id === item.id)?.channelId)
                      }
                      type="button"
                    >
                      打开项目频道
                    </button>
                  </article>
                ))}
              </div>
              <button className="secondary-action project-intake-create-button" onClick={() => handleCreateProject()} type="button">
                新建立项
              </button>
            </aside>
            <section aria-label="当前立项任务" className="project-initiation-current-task">
              <div className="project-initiation-task-meta">
                <span>{selectedItem.title}</span>
                <small>{selectedPrecheck?.benefit.expression ?? ''}</small>
              </div>
              {selectedPrecheck ? (
                <div className="project-initiation-detail-scroll">
                  {(() => {
                    // A · 就绪度闸门 + B · 八项立项证据清单（真实 missingFields 判据）。
                    const missing = selectedIntakeItem?.missingFields ?? [];
                    const isReady = selectedIntakeItem?.reviewStatus === 'ready';
                    const readinessScore = selectedInitiationReview?.readinessScore ?? selectedPrecheck.benefit.score;
                    const presentCount = INTAKE_READINESS_FIELDS.filter((field) => !missing.includes(field.key)).length;

                    return (
                      <>
                        <div className={`project-initiation-gate ${isReady ? 'ready' : 'blocked'}`}>
                          <div className="project-initiation-gate-verdict">
                            <strong>
                              {isReady ? '✓ 就绪 · 材料可进入评审池' : `⏸ 阻塞 · 还差 ${missing.length} 项证据`}
                            </strong>
                            <span>
                              {selectedItem.title} · {selectedPrecheck.projectTypeLabels.join('·')}
                            </span>
                          </div>
                          <div className="project-initiation-gate-score">
                            <b>{readinessScore}</b>
                            <span>就绪分</span>
                          </div>
                        </div>
                        <div className="project-initiation-assess-line">
                          <span className="project-initiation-assess-lb">AI 评估</span>
                          <span
                            className={`project-initiation-assess-chip ${
                              selectedPrecheck.strategicSupport.levelLabel === '高' ||
                              selectedPrecheck.strategicSupport.levelLabel === '中高'
                                ? 'hi'
                                : 'mid'
                            }`}
                          >
                            战略支撑 {selectedPrecheck.strategicSupport.levelLabel} · 对齐
                            {selectedPrecheck.strategicSupport.strategyScore}/业绩
                            {selectedPrecheck.strategicSupport.performanceScore}
                          </span>
                          <span
                            className={`project-initiation-assess-chip ${
                              selectedPrecheck.evidenceSupport.levelLabel === '强' ? 'hi' : 'mid'
                            }`}
                          >
                            假设证据 {selectedPrecheck.evidenceSupport.levelLabel}
                          </span>
                          {selectedPrecheck.riskFlags.map((flag) => (
                            <span className="project-initiation-assess-risk" key={flag}>
                              ⚠ {flag}
                            </span>
                          ))}
                        </div>
                        <section aria-label="立项证据清单" className="project-initiation-checklist">
                          <div className="project-initiation-checklist-head">
                            <span>立项证据清单</span>
                            <strong>
                              {presentCount}/{INTAKE_READINESS_FIELDS.length} 齐备
                            </strong>
                          </div>
                          <ul>
                            {INTAKE_READINESS_FIELDS.map((field) => {
                              const isMissing = missing.includes(field.key);
                              const preview = field.preview(selectedItem).trim();

                              return (
                                <li className={isMissing ? 'missing' : 'present'} key={field.key}>
                                  <span aria-hidden="true" className="project-initiation-checklist-icon">
                                    {isMissing ? '✕' : '✓'}
                                  </span>
                                  <div className="project-initiation-checklist-body">
                                    <strong>{field.key}</strong>
                                    {isMissing ? (
                                      <span className="project-initiation-checklist-fix">→ {field.hint}</span>
                                    ) : preview ? (
                                      <p>{preview.length > 82 ? `${preview.slice(0, 82)}…` : preview}</p>
                                    ) : null}
                                  </div>
                                  <span className="project-initiation-checklist-status">
                                    {isMissing ? '缺失' : '已具备'}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </section>
                      </>
                    );
                  })()}
                  <article className="project-initiation-ai-suggestion">
                    <span>当前 AI 协作任务</span>
                    <h3>{selectedInitiationTask?.title ?? '等待选择项目'}</h3>
                    <p>{selectedInitiationTask?.question ?? '选择一个候选项目后，AI 会指出下一步要补齐的证据。'}</p>
                    <small>{selectedInitiationTask?.recommendation}</small>
                    {selectedInitiationTask?.proposedValue ? <small>{selectedInitiationTask.proposedValue}</small> : null}
                  </article>
                  <button
                    aria-expanded={isIntakeMaterialExpanded}
                    aria-label="立项材料明细"
                    className="project-initiation-material-toggle"
                    onClick={() => setIsIntakeMaterialExpanded((current) => !current)}
                    type="button"
                  >
                    <span aria-hidden="true">{isIntakeMaterialExpanded ? '▾' : '▸'}</span>
                    <strong>立项材料明细</strong>
                    <small>过程目标 · 里程碑计划 · BRD Canvas 质量 · 决策信息汇总，按需展开</small>
                  </button>
                  {isIntakeMaterialExpanded ? (
                    <>
                      <article className="project-initiation-precheck-summary">
                        <span>AI 立项摘要</span>
                        <strong>{selectedPrecheck.recommendedGate}</strong>
                        <p>{selectedPrecheck.decisionSummary}</p>
                      </article>
                      <div className="project-initiation-assessment-grid">
                        <article>
                          <div>
                            <span>战略 / 业绩支撑</span>
                            <strong>{selectedPrecheck.strategicSupport.levelLabel}</strong>
                          </div>
                          <p>{selectedPrecheck.strategicSupport.summary}</p>
                          <dl>
                            <div>
                              <dt>战略对齐</dt>
                              <dd>{selectedPrecheck.strategicSupport.strategyScore}</dd>
                            </div>
                            <div>
                              <dt>业绩贡献</dt>
                              <dd>{selectedPrecheck.strategicSupport.performanceScore}</dd>
                            </div>
                          </dl>
                        </article>
                        <article>
                          <div>
                            <span>假设支撑证据</span>
                            <strong>{selectedPrecheck.evidenceSupport.levelLabel}</strong>
                          </div>
                          <p>{selectedPrecheck.evidenceSupport.summary}</p>
                          <dl>
                            <div>
                              <dt>数据分析</dt>
                              <dd>{selectedPrecheck.evidenceSupport.dataAnalysisLabel}</dd>
                            </div>
                            <div>
                              <dt>市场调研</dt>
                              <dd>{selectedPrecheck.evidenceSupport.marketResearchLabel}</dd>
                            </div>
                            <div>
                              <dt>用户访谈</dt>
                              <dd>{selectedPrecheck.evidenceSupport.userInterviewLabel}</dd>
                            </div>
                            <div>
                              <dt>竞对调研</dt>
                              <dd>{selectedPrecheck.evidenceSupport.competitorResearchLabel}</dd>
                            </div>
                          </dl>
                        </article>
                      </div>
                      <section className="project-initiation-roadmap">
                        <div>
                          <h3>过程目标</h3>
                          <span>AI 根据项目类型生成，可编辑</span>
                        </div>
                        <ol>
                          {selectedPrecheck.processGoals.map((goal) => (
                            <li key={`${goal.stage}-${goal.label}`}>
                              <strong>{goal.stage}</strong>
                              <span>{goal.objective}</span>
                              <em>{goal.label}</em>
                            </li>
                          ))}
                        </ol>
                      </section>
                      <section className="project-initiation-roadmap">
                        <div>
                          <h3>里程碑计划</h3>
                          <span>下滑区域，可继续展开原始证据</span>
                        </div>
                        <ol>
                          {selectedPrecheck.milestones.map((milestone) => (
                            <li key={`${milestone.timeframe}-${milestone.title}`}>
                              <strong>{milestone.timeframe}</strong>
                              <span>
                                {milestone.title}：{milestone.outcome}
                              </span>
                              <em>{milestone.owner}</em>
                            </li>
                          ))}
                        </ol>
                      </section>
                    </>
                  ) : null}
                </div>
              ) : (
                <div className="project-initiation-task-copy">
                  <span>{selectedItem.title}</span>
                  <h3>{selectedInitiationTask?.title ?? '等待选择项目'}</h3>
                  <p>{selectedInitiationTask?.question ?? '选择一个候选项目后，AI 会指出下一步要补齐的证据。'}</p>
                </div>
              )}
              {isIntakeMaterialExpanded ? (
              <section aria-label="BRD Canvas AI 提案质量" className="project-initiation-brd-quality">
                <div className="project-initiation-brd-quality-heading">
                  <div>
                    <span>固定 Canvas 模板块</span>
                    <strong>{selectedInitiationReview?.readinessScore ?? selectedPrecheck?.benefit.score ?? 0}</strong>
                  </div>
                  <small>项目频道文档承载原文，立项池只汇总质量和补写建议。</small>
                </div>
                <div className="project-initiation-brd-quality-modules">
                  {['市场机会', '用户问题', '战略支撑', '假设证据', '过程目标', '里程碑计划', '完成标准'].map(
                    (moduleName) => (
                      <span key={moduleName}>{moduleName}</span>
                    ),
                  )}
                </div>
                <div className="project-initiation-brd-quality-actions">
                  <article>
                    <span>AI 补写建议</span>
                    <p>{selectedInitiationTask?.recommendation ?? '材料已较完整，建议评委围绕参数取舍进行讨论。'}</p>
                  </article>
                  <article>
                    <span>证据引用</span>
                    <p>
                      {selectedItem.evidenceRefs.length > 0
                        ? selectedItem.evidenceRefs.slice(0, 3).join('、')
                        : '需要从项目频道讨论、Canvas、List 或调研材料补充引用。'}
                    </p>
                  </article>
                </div>
              </section>
              ) : null}
              <div className="project-initiation-actions">
                <button
                  className="secondary-action"
                  disabled={!selectedInitiationTask || selectedInitiationTask.key === 'acceptance'}
                  onClick={handleApplyCurrentInitiationSuggestion}
                  type="button"
                >
                  采纳 AI 建议
                </button>
                <button
                  aria-label={`打开项目频道：${selectedItem.title}`}
                  className="secondary-action"
                  onClick={() => handleOpenProjectChannel(selectedItem.title, selectedItem.channelId)}
                  type="button"
                >
                  打开项目频道
                </button>
                <button
                  className="primary-action"
                  aria-describedby={reviewDiscussionReadinessId}
                  disabled={isReviewDiscussionDisabled}
                  onClick={handleSubmitToReviewPool}
                  title={reviewDiscussionReadinessMessage}
                  type="button"
                >
                  发起评审讨论
                </button>
                <span
                  aria-label="评审讨论准备状态"
                  className={isReadyForReviewPool ? 'project-initiation-readiness ready' : 'project-initiation-readiness'}
                  id={reviewDiscussionReadinessId}
                  role="status"
                >
                  {reviewDiscussionReadinessMessage}
                </span>
              </div>
              {isSubmittedToReviewPool ? <strong className="project-initiation-submitted">已进入评审池</strong> : null}
            </section>
            {isIntakeMaterialExpanded ? (
            <aside aria-label="决策信息汇总" className="project-initiation-decision-rail">
              <>
                <div className="project-initiation-decision-heading">
                  <div>
                    <span>Decision context</span>
                    <h3>决策信息汇总</h3>
                  </div>
                  <strong>{selectedPrecheck?.benefit.expression ?? '待评估'}</strong>
                </div>
                <section>
                  <h4>重要决策信息</h4>
                  <article>
                    <strong>战略目标</strong>
                    <span>{selectedItem.strategicTarget || selectedItem.goal || '待补充战略或业绩目标支撑。'}</span>
                  </article>
                  <article>
                    <strong>当前数据</strong>
                    <span>{selectedItem.currentDataAnalysis || '已有部分业务数据线索，仍需补齐可引用的当前基线。'}</span>
                  </article>
                  <article>
                    <strong>用户访谈</strong>
                    <span>{selectedItem.userInterviewSummary || selectedItem.userResearch || '建议补齐 5-8 个目标用户访谈。'}</span>
                  </article>
                </section>
                <section>
                  <h4>风险标记</h4>
                  {(selectedPrecheck?.riskFlags ?? ['待 AI 识别风险']).map((risk) => (
                    <article className="warning" key={risk}>
                      <strong>{risk}</strong>
                      <span>{risk === '假设弱' ? '收益来自当前推断，缺少完整前后对照证据。' : selectedPrecheck?.recommendedGate}</span>
                    </article>
                  ))}
                </section>
                <section>
                  <h4>类型与收益口径</h4>
                  <div className="project-initiation-type-grid">
                    <span>
                      主类型
                      <strong>{selectedPrecheck?.projectTypeLabels[0] ?? '待定'}</strong>
                    </span>
                    <span>
                      收益表达
                      <strong>{selectedPrecheck?.benefit.levelLabel ?? '待评估'}</strong>
                    </span>
                    <span>
                      释放周期
                      <strong>{selectedPrecheck?.benefit.timeframeLabel ?? '待评估'}</strong>
                    </span>
                    <span>
                      证据强度
                      <strong>{selectedPrecheck?.evidenceSupport.levelLabel ?? '待评估'}</strong>
                    </span>
                  </div>
                </section>
              </>
            </aside>
            ) : null}
          </section>
        </section>
      );
    }

    if (activeScenario === 'handoff') {
      const resolveRecordedTrackingEffectSummary = (item: ProjectTrackingItem) =>
        (trackingEffectSummaryByProjectId[item.id] ?? '').trim();
      const matchesProjectTrackingFilter = (item: ProjectTrackingItem, filter: ProjectTrackingViewFilter) => {
        switch (filter) {
          case 'externalJira':
            return item.executionSource === '外接 Jira';
          case 'highRisk':
            return item.riskStars >= 4;
          case 'internalList':
            return item.executionSource === '内置 List';
          case 'needsEffect':
            return !resolveRecordedTrackingEffectSummary(item);
          case 'all':
          default:
            return true;
        }
      };
      const averageRequirementProgress =
        projectTrackingItems.reduce((total, item) => total + item.requirementProgress, 0) /
        Math.max(projectTrackingItems.length, 1);
      const highRiskCount = projectTrackingItems.filter((item) => item.riskStars >= 4).length;
      const effectReadyCount = projectTrackingItems.filter((item) => resolveRecordedTrackingEffectSummary(item)).length;
      // #10：执行系统配置 / 映射已迁到「执行监控」场景（项目跟进不再承载租户级执行系统设置）。
      const resourcePressureItems = projectTrackingItems
        .map((item) => ({
          item,
          pressureScore:
            item.riskStars * 18 +
            Math.max(0, item.requirementTotal - item.requirementDone) * 4 +
            item.overdueRequirementCount * 12 +
            item.missingOwnerRequirementCount * 8,
        }))
        .sort((left, right) => right.pressureScore - left.pressureScore)
        .slice(0, 4);
      const trackingFilterOptions: Array<{ key: ProjectTrackingViewFilter; label: string; count: number }> = [
        { key: 'all', label: '全部', count: projectTrackingItems.length },
        { key: 'highRisk', label: '高风险', count: highRiskCount },
        {
          key: 'needsEffect',
          label: '待效果',
          count: projectTrackingItems.filter((item) => !resolveRecordedTrackingEffectSummary(item)).length,
        },
        {
          key: 'internalList',
          label: '内置 List',
          count: projectTrackingItems.filter((item) => item.executionSource === '内置 List').length,
        },
        {
          key: 'externalJira',
          label: '外接 Jira',
          count: projectTrackingItems.filter((item) => item.executionSource === '外接 Jira').length,
        },
      ];
      const filteredProjectTrackingItems = projectTrackingItems.filter((item) =>
        matchesProjectTrackingFilter(item, projectTrackingViewFilter),
      );
      const handleSelectProjectTrackingViewFilter = (nextFilter: ProjectTrackingViewFilter) => {
        setProjectTrackingViewFilter(nextFilter);

        // F2：选择统一在 selectedProjectId，这里仅在被筛掉时收起跟进详情（不清空全局选择）。
        if (selectedTrackingItem && !matchesProjectTrackingFilter(selectedTrackingItem, nextFilter)) {
          setIsTrackingDetailDismissed(true);
        }
      };
      const resolveTrackingReviewContext = (item: ProjectTrackingItem) =>
        buildProjectTrackingReviewContext(
          item,
          allSubmittedInitiations,
          submittedInitiationReviewStatusById,
          submittedInitiationReviewSignals,
          allChannelMessages,
        );
      const handleOpenProjectTrackingItem = (item: ProjectTrackingItem) => {
        selectProject(item.id);
      };
      const highRiskTrackingItem = projectTrackingItems.find((item) => item.riskStars >= 4);
      const needsEffectTrackingItem = projectTrackingItems.find((item) => !resolveRecordedTrackingEffectSummary(item));
      const externalTrackingItem = projectTrackingItems.find((item) => item.executionSource === '外接 Jira');
      const projectTrackingFollowUpActions: ProjectTrackingFollowUpAction[] = [
        ...(highRiskTrackingItem
          ? [
              {
                draft: () =>
                  buildProjectTrackingRiskDiscussionDraft(
                    highRiskTrackingItem,
                    resolveTrackingReviewContext(highRiskTrackingItem),
                  ),
                item: highRiskTrackingItem,
                key: 'risk' as const,
                label: '高风险协调',
                summary: `${highRiskTrackingItem.riskStars}星 · ${highRiskTrackingItem.riskSummary}`,
                tone: 'critical' as const,
              },
            ]
          : []),
        ...(needsEffectTrackingItem
          ? [
              {
                draft: () =>
                  buildProjectTrackingEffectRecapDraft(
                    needsEffectTrackingItem,
                    trackingEffectSummaryByProjectId[needsEffectTrackingItem.id] ?? needsEffectTrackingItem.effectSummary,
                    trackingEffectLinkByProjectId[needsEffectTrackingItem.id] ?? needsEffectTrackingItem.effectLink,
                  ),
                item: needsEffectTrackingItem,
                key: 'effect' as const,
                label: '效果回收',
                summary: `${needsEffectTrackingItem.nextCheckpoint} · 等待 Owner 填写上线效果和分析链接`,
                tone: 'warning' as const,
              },
            ]
          : []),
        ...(externalTrackingItem
          ? [
              {
                draft: () =>
                  buildProjectTrackingSyncDraft(
                    externalTrackingItem,
                    trackingEffectSummaryByProjectId[externalTrackingItem.id] ?? externalTrackingItem.effectSummary,
                    trackingEffectLinkByProjectId[externalTrackingItem.id] ?? externalTrackingItem.effectLink,
                    resolveTrackingReviewContext(externalTrackingItem),
                  ),
                item: externalTrackingItem,
                key: 'sync' as const,
                label: '外部同步',
                summary: `${externalTrackingItem.executionSource} · ${externalTrackingItem.workflowLabel}`,
                tone: 'info' as const,
              },
            ]
          : []),
      ];
      const selectedTrackingEffectSummary = selectedTrackingItem
        ? trackingEffectSummaryByProjectId[selectedTrackingItem.id] ?? selectedTrackingItem.effectSummary
        : '';
      const selectedTrackingEffectLink = selectedTrackingItem
        ? trackingEffectLinkByProjectId[selectedTrackingItem.id] ?? selectedTrackingItem.effectLink
        : '';
      const selectedTrackingEffectLinkHref = selectedTrackingEffectLink.trim();
      const selectedTrackingOwnerRiskNote = selectedTrackingItem
        ? trackingOwnerRiskNoteByProjectId[selectedTrackingItem.id] ?? ''
        : '';
      const savedSelectedTrackingRiskNote = selectedTrackingItem
        ? savedTrackingRiskNoteByProjectId[selectedTrackingItem.id] ?? ''
        : '';
      const hasSelectedTrackingRecordedEffect = selectedTrackingItem
        ? Boolean((trackingEffectSummaryByProjectId[selectedTrackingItem.id] ?? '').trim())
        : false;
      const selectedTrackingNextAction = selectedTrackingItem
        ? getProjectTrackingNextAction(selectedTrackingItem, hasSelectedTrackingRecordedEffect)
        : undefined;
      const selectedTrackingNextActionStatus = selectedTrackingItem
        ? trackingNextActionStatusByProjectId[selectedTrackingItem.id]
        : undefined;
      const selectedTrackingCommandModel =
        selectedTrackingItem && selectedTrackingNextAction
          ? buildProjectTrackingCommandModel(
              selectedTrackingItem,
              selectedTrackingEffectSummary,
              selectedTrackingEffectLink,
              selectedTrackingNextAction,
              selectedTrackingReviewContext,
              savedSelectedTrackingRiskNote,
            )
          : undefined;
      const selectedTrackingDeliveryExecutionPacket =
        selectedTrackingItem && selectedTrackingNextAction
          ? buildProjectTrackingDeliveryExecutionPacket(
              selectedTrackingItem,
              selectedTrackingEffectSummary,
              selectedTrackingEffectLink,
              selectedTrackingNextAction,
              selectedTrackingReviewContext,
              savedSelectedTrackingRiskNote,
            )
          : [];
      const selectedTrackingHealthCards = selectedTrackingItem
        ? [
            {
              label: '当前阶段',
              value: selectedTrackingItem.nextCheckpoint,
              hint: '由需求完成率和上线观察阶段推断。',
            },
            {
              label: '执行源',
              value: selectedTrackingItem.executionSource,
              hint: selectedTrackingItem.executionSource === '外接 Jira' ? '管理员已配置外部系统。' : '使用租户内置 List。',
            },
            {
              label: '需求完成',
              value: `${selectedTrackingItem.requirementDone}/${selectedTrackingItem.requirementTotal}`,
              hint: `${selectedTrackingItem.requirementProgress}% 完成。`,
            },
            {
              label: '剩余需求',
              value: String(Math.max(0, selectedTrackingItem.requirementTotal - selectedTrackingItem.requirementDone)),
              hint: '按需求 List 完成状态计算。',
            },
            {
              label: '逾期需求',
              value: String(selectedTrackingItem.overdueRequirementCount),
              hint:
                selectedTrackingItem.overdueRequirementCount > 0
                  ? '未完成需求的完成日期已超过当前 PMO 检查日。'
                  : '未发现逾期未完成需求。',
            },
            {
              label: '负责人缺失',
              value: String(selectedTrackingItem.missingOwnerRequirementCount),
              hint:
                selectedTrackingItem.missingOwnerRequirementCount > 0
                  ? '未完成需求缺少产品、开发或测试负责人。'
                  : '未完成需求已有负责人字段。',
            },
            {
              label: 'PRD 缺失',
              value: String(selectedTrackingItem.missingPrdLinkRequirementCount),
              hint:
                selectedTrackingItem.missingPrdLinkRequirementCount > 0
                  ? '未完成需求缺少业务需求文档或 PRD 链接。'
                  : '未完成需求已有 PRD 链接。',
            },
            {
              label: '风险星级',
              value: `${selectedTrackingItem.riskStars}/5`,
              hint: selectedTrackingItem.riskStars >= 4 ? '需要 PMO 介入。' : 'Owner 持续跟进。',
            },
            {
              label: '风险处置',
              value: selectedTrackingItem.riskStars >= 4 ? '需协调' : '跟进中',
              hint: selectedTrackingItem.riskSummary,
            },
            {
              label: 'PRD状态',
              value: selectedTrackingItem.prdIssueSummary.includes('仍需') ? '待处理' : '可跟进',
              hint: selectedTrackingItem.prdIssueSummary,
            },
            {
              label: '沟通状态',
              value: selectedTrackingItem.communicationIssueSummary.includes('偏少') ? '待补证' : '有上下文',
              hint: selectedTrackingItem.communicationIssueSummary,
            },
            {
              label: '效果状态',
              value: selectedTrackingEffectSummary.trim() ? '已回收' : '待回收',
              hint: selectedTrackingEffectSummary,
            },
            {
              label: '分析链接',
              value: selectedTrackingEffectLinkHref ? '已配置' : '待补链接',
              hint: selectedTrackingEffectLinkHref || 'Owner 需要补充效果分析链接。',
            },
            {
              label: '下次检查点',
              value: selectedTrackingItem.nextCheckpoint,
              hint: '用于 PMO 周会快速筛选。',
            },
            {
              label: 'PMO动作',
              value: selectedTrackingItem.riskStars >= 4 ? '风险讨论' : '跟进同步',
              hint: selectedTrackingItem.riskStars >= 4 ? '优先生成风险处理讨论。' : '可生成跟进同步。',
            },
            {
              label: 'Owner',
              value: selectedTrackingItem.owner,
              hint: '项目频道第一责任人。',
            },
            {
              label: '项目频道',
              value: selectedTrackingItem.title,
              hint: selectedTrackingItem.channelId,
            },
            {
              label: 'BRD Canvas',
              value: selectedTrackingItem.brdCanvasTitle,
              hint: '项目频道置顶业务需求文档。',
            },
            {
              label: '需求 List',
              value: '租户模板',
              hint: selectedTrackingItem.requirementListSummary,
            },
            {
              label: '工作流',
              value: selectedTrackingItem.workflowLabel,
              hint: '需求和开发故事使用统一状态流转。',
            },
            {
              label: '证据引用',
              value: `${selectedItem.evidenceRefs.length} 条`,
              hint: selectedItem.evidenceRefs.length > 0 ? selectedItem.evidenceRefs.slice(0, 2).join('、') : '待补证据。',
            },
            {
              label: '上线摘要',
              value: selectedTrackingItem.requirementDone >= selectedTrackingItem.requirementTotal ? '已验收' : '交付中',
              hint: selectedTrackingItem.launchSummary,
            },
            {
              label: '同步状态',
              value: selectedTrackingReviewContext?.decisionConfirmationLabel ?? '待频道确认',
              hint: selectedTrackingReviewContext?.voteSummary ?? '等待项目频道确认评审结论或资源承诺。',
            },
          ]
        : [];
      const handleDraftSelectedTrackingSync = () => {
        if (!selectedTrackingItem) {
          return;
        }

        onDraftProjectTrackingSync?.(
          buildProjectTrackingSyncDraft(
            selectedTrackingItem,
            selectedTrackingEffectSummary,
            selectedTrackingEffectLink,
            selectedTrackingReviewContext,
          ),
        );
      };
      const handleDraftSelectedRiskDiscussion = () => {
        if (!selectedTrackingItem) {
          return;
        }

        onDraftProjectTrackingSync?.(
          buildProjectTrackingRiskDiscussionDraft(
            selectedTrackingItem,
            selectedTrackingReviewContext,
            savedSelectedTrackingRiskNote || selectedTrackingOwnerRiskNote,
          ),
        );
      };
      const handleDraftSelectedEffectRecap = () => {
        if (!selectedTrackingItem) {
          return;
        }

        onDraftProjectTrackingSync?.(
          buildProjectTrackingEffectRecapDraft(
            selectedTrackingItem,
            selectedTrackingEffectSummary,
            selectedTrackingEffectLink,
          ),
        );
      };
      const handleExecuteSelectedTrackingNextAction = () => {
        if (!selectedTrackingItem || !selectedTrackingNextAction) {
          return;
        }

        if (selectedTrackingNextAction.key === 'risk') {
          onDraftProjectTrackingSync?.(
            buildProjectTrackingRiskDiscussionDraft(
              selectedTrackingItem,
              selectedTrackingReviewContext,
              savedSelectedTrackingRiskNote || selectedTrackingOwnerRiskNote,
            ),
          );
        } else if (selectedTrackingNextAction.key === 'effect') {
          onDraftProjectTrackingSync?.(
            buildProjectTrackingEffectRecapDraft(
              selectedTrackingItem,
              selectedTrackingEffectSummary,
              selectedTrackingEffectLink,
            ),
          );
        } else {
          onDraftProjectTrackingSync?.(
            buildProjectTrackingSyncDraft(
              selectedTrackingItem,
              selectedTrackingEffectSummary,
              selectedTrackingEffectLink,
              selectedTrackingReviewContext,
            ),
          );
        }

        setTrackingNextActionStatusByProjectId((current) => ({
          ...current,
          [selectedTrackingItem.id]: `已生成项目跟进下一步：${selectedTrackingNextAction.label}`,
        }));
      };
      const handleSaveSelectedTrackingRiskNote = () => {
        if (!selectedTrackingItem) {
          return;
        }

        setSavedTrackingRiskNoteByProjectId((current) => ({
          ...current,
          [selectedTrackingItem.id]: selectedTrackingOwnerRiskNote.trim(),
        }));
      };
      // #10 看板 / 时间线：用确定性阶段把在管项目分列 / 排线（效果是否已回收复用同一判定）。
      const hasRecordedTrackingEffect = (item: ProjectTrackingItem) =>
        Boolean(resolveRecordedTrackingEffectSummary(item));
      const projectTrackingKanbanColumns = buildProjectTrackingKanban(projectTrackingItems, hasRecordedTrackingEffect);
      const projectTrackingTimelineEntries = buildProjectTrackingTimeline(
        projectTrackingItems,
        hasRecordedTrackingEffect,
      );
      // 列表页概览密表：把（筛选后的）在跟进项目按「需处理度」动态分组，重点浮到最上。
      const projectTrackingAttentionGroups = buildProjectTrackingAttentionGroups(
        filteredProjectTrackingItems,
        hasRecordedTrackingEffect,
      );
      // #10 资源（团队视角）：选定周期的团队 × 项目二维矩阵，团队列合计 >90% 记超载风险。
      const activeResourcePeriod = projectTeamResourcePeriods.includes(projectTrackingResourcePeriod)
        ? projectTrackingResourcePeriod
        : projectTeamResourcePeriods[0] ?? projectTrackingResourcePeriod;
      const projectTeamResourceMatrix = buildProjectTeamResourceMatrix({
        allocations: projectTeamAllocations,
        period: activeResourcePeriod,
        riskThresholdPercent: 90,
      });
      const projectTrackingTabs: Array<{ key: ProjectTrackingTabKey; label: string }> = [
        { key: 'overview', label: '概览' },
        { key: 'kanban', label: '看板' },
        { key: 'timeline', label: '时间线' },
        { key: 'resource', label: '资源' },
        { key: 'list', label: '列表' },
      ];

      return (
        <section aria-label="项目跟进看板" className="project-management-scenario-panel project-tracking-board">
          <div className="project-priority-section-heading">
            <div>
              <h3>项目跟进</h3>
              <p className="project-tracking-heading-metrics">
                {projectTrackingItems.length} 项跟进 · 需求完成均值 {Math.round(averageRequirementProgress)}% · 高风险{' '}
                {highRiskCount} · 效果已回收 {effectReadyCount}
              </p>
            </div>
            <div aria-label="项目跟进视图分区" className="project-tracking-tabs" role="tablist">
              {projectTrackingTabs.map((tab) => (
                <button
                  aria-selected={projectTrackingTab === tab.key}
                  className={projectTrackingTab === tab.key ? 'active' : undefined}
                  key={tab.key}
                  onClick={() => setProjectTrackingTab(tab.key)}
                  role="tab"
                  type="button"
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
          {projectTrackingTab === 'kanban' ? (
            <section aria-label="项目跟进看板视图" className="project-tracking-kanban">
              {projectTrackingKanbanColumns.map((column) => (
                <div
                  aria-label={`看板列：${column.label}`}
                  className={`project-tracking-kanban-column stage-${column.key}`}
                  key={column.key}
                >
                  <header>
                    <div>
                      <span>{column.label}</span>
                      <strong>{column.cards.length}</strong>
                    </div>
                    <small>{column.hint}</small>
                  </header>
                  <div className="project-tracking-kanban-cards">
                    {column.cards.length === 0 ? (
                      <p className="project-tracking-board-empty">本列暂无项目。</p>
                    ) : (
                      column.cards.map((card) => (
                        <button
                          aria-label={`查看项目跟进：${card.item.title}`}
                          className="project-tracking-kanban-card"
                          key={card.item.id}
                          onClick={() => handleOpenProjectTrackingItem(card.item)}
                          type="button"
                        >
                          <span className="project-tracking-source-badge">{card.item.executionSource}</span>
                          <strong>{card.item.title}</strong>
                          <small>
                            需求 {card.item.requirementDone}/{card.item.requirementTotal} · 风险 {card.item.riskStars}★
                          </small>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </section>
          ) : null}
          {projectTrackingTab === 'timeline' ? (
            <section aria-label="项目跟进时间线视图" className="project-tracking-timeline">
              {projectTrackingTimelineEntries.length === 0 ? (
                <p className="project-tracking-board-empty">暂无在跟进的项目。</p>
              ) : (
                <ol className="project-tracking-timeline-track">
                  {projectTrackingTimelineEntries.map((entry) => (
                    <li className={`project-tracking-timeline-entry stage-${entry.stage}`} key={entry.item.id}>
                      <div aria-hidden="true" className="project-tracking-timeline-marker">
                        {entry.order + 1}
                      </div>
                      <button
                        aria-label={`查看项目跟进：${entry.item.title}`}
                        className="project-tracking-timeline-card"
                        onClick={() => handleOpenProjectTrackingItem(entry.item)}
                        type="button"
                      >
                        <div className="project-tracking-timeline-card-head">
                          <span className="project-tracking-timeline-stage">{projectTrackingStageLabel(entry.stage)}</span>
                          <strong>{entry.item.title}</strong>
                        </div>
                        <div className="project-tracking-timeline-progress">
                          <i aria-hidden="true">
                            <b style={{ width: `${entry.item.requirementProgress}%` }} />
                          </i>
                          <small>
                            需求 {entry.item.requirementDone}/{entry.item.requirementTotal} · {entry.item.nextCheckpoint}
                          </small>
                        </div>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ) : null}
          {projectTrackingTab === 'resource' ? (
            <section aria-label="资源排期（团队视角）" className="project-tracking-resource">
              <div className="project-tracking-resource-toolbar">
                <div>
                  <h4>资源排期（团队视角）</h4>
                  <p>
                    行=项目、列=团队，单元格为该团队本周期投入百分比；团队列合计超 90% 记超载风险（示例排期，仅供资源协调参考）。
                  </p>
                </div>
                <label aria-label="选择资源周期" className="project-tracking-resource-period">
                  周期
                  <select
                    onChange={(event) => setProjectTrackingResourcePeriod(event.currentTarget.value)}
                    value={activeResourcePeriod}
                  >
                    {projectTeamResourcePeriods.map((period) => (
                      <option key={period} value={period}>
                        {period}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="project-tracking-resource-summary">
                <article>
                  <span>周期</span>
                  <strong>{projectTeamResourceMatrix.period}</strong>
                  <small>选定的资源排期窗口。</small>
                </article>
                <article>
                  <span>参与团队</span>
                  <strong>{projectTeamResourceMatrix.teamCount}</strong>
                  <small>本周期有投入的团队数。</small>
                </article>
                <article className={projectTeamResourceMatrix.atRiskTeamCount > 0 ? 'tone-critical' : undefined}>
                  <span>超载团队</span>
                  <strong>{projectTeamResourceMatrix.atRiskTeamCount}</strong>
                  <small>合计投入超 90% 的团队。</small>
                </article>
              </div>
              {projectTeamResourceMatrix.rows.length === 0 ? (
                <p className="project-tracking-board-empty">该周期暂无排期数据。</p>
              ) : (
                <div className="project-tracking-resource-matrix-scroll">
                  <table aria-label="团队资源投入矩阵">
                    <thead>
                      <tr>
                        <th scope="col">项目＼团队</th>
                        {projectTeamResourceMatrix.teams.map((team) => (
                          <th
                            aria-label={`团队 ${team.teamName} 合计 ${team.totalPercent}%${team.isAtRisk ? '，超载风险' : ''}`}
                            className={team.isAtRisk ? 'at-risk' : undefined}
                            key={team.teamId}
                            scope="col"
                          >
                            <span>{team.teamName}</span>
                            <small>
                              {team.totalPercent}%{team.isAtRisk ? ' · 超载' : ''}
                            </small>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {projectTeamResourceMatrix.rows.map((row) => (
                        <tr key={row.projectId}>
                          <th scope="row">{row.projectTitle}</th>
                          {row.cells.map((cell) => {
                            const team = projectTeamResourceMatrix.teams.find(
                              (candidate) => candidate.teamId === cell.teamId,
                            );

                            return (
                              <td
                                aria-label={`${row.projectTitle} · ${team?.teamName ?? cell.teamId}：${cell.allocationPercent}%`}
                                className={`${
                                  cell.hasAllocation ? `heat-${Math.min(4, Math.floor(cell.allocationPercent / 15))}` : 'heat-empty'
                                }${team?.isAtRisk ? ' col-at-risk' : ''}`}
                                key={cell.teamId}
                              >
                                {cell.hasAllocation ? `${cell.allocationPercent}%` : '—'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <section aria-label="资源压力热力图" className="project-tracking-resource-heatmap">
                <div className="project-tracking-resource-heatmap-heading">
                  <span>研发 / Owner 压力</span>
                  <strong>{highRiskCount}</strong>
                  <small>4 星以上风险</small>
                </div>
                <div className="project-tracking-resource-heatmap-grid">
                  {resourcePressureItems.map(({ item, pressureScore }) => (
                    <button
                      aria-label={`查看资源压力项目：${item.title}`}
                      className={`level-${item.riskStars}`}
                      key={item.id}
                      onClick={() => handleOpenProjectTrackingItem(item)}
                      type="button"
                    >
                      <strong>{item.title}</strong>
                      <span>{item.executionSource}</span>
                      <small>
                        压力 {Math.min(99, Math.round(pressureScore))} · 需求 {item.requirementDone}/{item.requirementTotal}
                      </small>
                    </button>
                  ))}
                </div>
              </section>
              <ProjectResourcePlanner model={projectResourceCapacityModel} />
            </section>
          ) : null}
          {projectTrackingTab === 'overview' && projectTrackingFollowUpActions.length > 0 ? (
            <section aria-label="PMO 跟进待办" className="project-tracking-follow-up-queue">
              <div className="project-tracking-follow-up-heading">
                <span>PMO 待办</span>
                <strong>{projectTrackingFollowUpActions.length}</strong>
                <small>优先处理风险、效果和外部系统同步。</small>
              </div>
              <div className="project-tracking-follow-up-list">
                {projectTrackingFollowUpActions.map((action) => (
                  <article
                    aria-label={`跟进待办：${action.label}`}
                    className={`tone-${action.tone}`}
                    key={action.key}
                  >
                    <span>{action.label}</span>
                    <strong>{action.item.title}</strong>
                    <small>{action.summary}</small>
                    <div>
                      <button
                        aria-label={`查看待办项目：${action.label} ${action.item.title}`}
                        className="secondary-action compact"
                        onClick={() => handleOpenProjectTrackingItem(action.item)}
                        type="button"
                      >
                        查看
                      </button>
                      {onDraftProjectTrackingSync ? (
                        <button
                          aria-label={`生成待办草稿：${action.label} ${action.item.title}`}
                          className="secondary-action compact"
                          onClick={() => onDraftProjectTrackingSync(action.draft())}
                          type="button"
                        >
                          生成草稿
                        </button>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
          {projectTrackingTab === 'overview' && visiblePrioritySyncReceipts.length > 0 ? (
            <section aria-label="频道公告回执" className="project-priority-sync-receipts-shell">
              <div aria-label="优先级同步回执" className="project-priority-sync-receipts" role="region">
                <div className="project-priority-sync-receipt-metrics">
                  <article aria-label="同步回执指标：已确认">
                    <span>已确认</span>
                    <strong>{prioritySyncConfirmedCount}</strong>
                    <small>项目频道已确认资源。</small>
                  </article>
                  <article aria-label="同步回执指标：冲突项目">
                    <span>冲突项目</span>
                    <strong>{prioritySyncConflictCount}</strong>
                    <small>需要 PMO 判断资源取舍。</small>
                  </article>
                  <article aria-label="同步回执指标：待协调">
                    <span>待协调</span>
                    <strong>{prioritySyncCoordinationCount}</strong>
                    <small>等待 PMO 介入依赖或范围。</small>
                  </article>
                  <article aria-label="同步回执指标：待确认">
                    <span>待确认项目</span>
                    <strong>{prioritySyncPendingCount}</strong>
                    <small>等待项目频道 Owner 回执。</small>
                  </article>
                </div>
                <div className="project-priority-sync-receipt-list">
                  {prioritySyncAttentionReceipts.length > 0 ? (
                    prioritySyncAttentionReceipts.map((receipt) => (
                      <article
                        aria-label={`回执项目：${receipt.projectTitle}`}
                        className={`tone-${receipt.tone}`}
                        key={receipt.projectChannelId}
                      >
                        <strong>{receipt.projectTitle}</strong>
                        <span>{receipt.statusLabel}</span>
                        <em>{receipt.hasBroadcast ? '频道投票回执' : '本轮发布待回执'}</em>
                        <small>
                          {receipt.actionLabel}
                          {receipt.voteCount > 0 ? ` · ${receipt.voteCount} 票` : ''}
                          {receipt.coordinationConfirmationLabel ? (
                            <>
                              <br />
                              <span aria-hidden="true" className="sr-only">
                                PMO 协调确认
                              </span>
                              {`PMO 协调确认：${receipt.coordinationConfirmationLabel}`}
                              {(receipt.coordinationConfirmationVoteCount ?? 0) > 0
                                ? ` · ${receipt.coordinationConfirmationVoteCount} 票`
                                : ''}
                            </>
                          ) : null}
                        </small>
                        <div className="project-priority-sync-receipt-actions">
                          <button
                            aria-label={`打开项目频道：${receipt.projectTitle}`}
                            className="secondary-action compact"
                            onClick={() => handleOpenProjectChannel(receipt.projectTitle, receipt.projectChannelId)}
                            type="button"
                          >
                            打开项目频道
                          </button>
                          {onDraftProjectTrackingSync && receipt.tone === 'pending' ? (
                            <button
                              aria-label={`生成回执追问：${receipt.projectTitle}`}
                              className="secondary-action compact"
                              onClick={() => {
                                onDraftProjectTrackingSync(buildProjectPriorityReceiptFollowUpDraft(receipt));
                                setReceiptFollowUpStatusByProjectChannelId((current) => ({
                                  ...current,
                                  [receipt.projectChannelId]: `回执追问已生成：${receipt.projectTitle}`,
                                }));
                              }}
                              type="button"
                            >
                              追问
                            </button>
                          ) : null}
                          {onDraftProjectTrackingSync ? (
                            <button
                              aria-label={`生成 PMO 协调：${receipt.projectTitle}`}
                              className="secondary-action compact"
                              onClick={() =>
                                onDraftProjectTrackingSync(buildProjectPrioritySyncCoordinationDraft(receipt))
                              }
                              type="button"
                            >
                              生成协调
                            </button>
                          ) : null}
                        </div>
                        {receiptFollowUpStatusByProjectChannelId[receipt.projectChannelId] ? (
                          <span
                            aria-label={`回执追问状态：${receipt.projectTitle}`}
                            className="project-tracking-save-status"
                            role="status"
                          >
                            {receiptFollowUpStatusByProjectChannelId[receipt.projectChannelId]}
                          </span>
                        ) : null}
                      </article>
                    ))
                  ) : (
                    <p>全部项目频道已确认本轮资源承诺。</p>
                  )}
                </div>
              </div>
            </section>
          ) : null}
          {projectTrackingTab === 'list' && projectTrackingItems.length > 0 ? (
            <div className="project-tracking-layout">
              <div className="project-tracking-view-controls">
                <div aria-label="项目跟进视图筛选" className="project-tracking-view-filters" role="toolbar">
                  {trackingFilterOptions.map((filter) => (
                    <button
                      aria-label={`筛选项目跟进：${filter.label}，${filter.count} 项`}
                      aria-pressed={projectTrackingViewFilter === filter.key}
                      key={filter.key}
                      onClick={() => handleSelectProjectTrackingViewFilter(filter.key)}
                      type="button"
                    >
                      <span>{filter.label}</span>
                      <strong>{filter.count}</strong>
                    </button>
                  ))}
                </div>
                <div aria-label="项目跟进视图" className="project-execution-monitor-viewswitch" role="tablist">
                  {(['table', 'list'] as const).map((mode) => (
                    <button
                      aria-selected={projectTrackingView === mode}
                      className={projectTrackingView === mode ? 'active' : undefined}
                      key={mode}
                      onClick={() => setProjectTrackingView(mode)}
                      role="tab"
                      type="button"
                    >
                      {mode === 'list' ? '列表' : '表格'}
                    </button>
                  ))}
                </div>
              </div>
              <section aria-label="项目跟进列表" className="project-tracking-table-section">
                {filteredProjectTrackingItems.length === 0 ? (
                  renderScenarioEmptyState({
                    ctaLabel: '查看全部项目',
                    hint: `「${
                      trackingFilterOptions.find((option) => option.key === projectTrackingViewFilter)?.label ??
                      projectTrackingViewFilter
                    }」筛选下暂无项目。清空筛选看全部在跟进的项目。`,
                    onCta: () => handleSelectProjectTrackingViewFilter('all'),
                    title: '当前筛选没有匹配项目',
                  })
                ) : projectTrackingView === 'list' ? (
                  <div className="project-management-queue">
                    {filteredProjectTrackingItems.map((trackingItem) => {
                      const effectSummary = resolveRecordedTrackingEffectSummary(trackingItem);
                      const isSelected = selectedTrackingItem?.id === trackingItem.id;

                      return (
                        <article
                          className={
                            isSelected ? 'project-management-queue-row selected' : 'project-management-queue-row'
                          }
                          key={trackingItem.id}
                        >
                          <button
                            aria-label={`查看项目跟进：${trackingItem.title}`}
                            className="project-management-queue-row-main"
                            onClick={() => handleOpenProjectTrackingItem(trackingItem)}
                            type="button"
                          >
                            <div className="project-intake-card-title">
                              <span className="project-tracking-source-badge">{trackingItem.executionSource}</span>
                              <strong>{trackingItem.title}</strong>
                            </div>
                            <div className="project-execution-monitor-row-meta">
                              <span>
                                需求 {trackingItem.requirementDone}/{trackingItem.requirementTotal}
                              </span>
                              <span
                                aria-label={`${trackingItem.title} 风险 ${trackingItem.riskStars} 星`}
                                className={`project-risk-stars level-${trackingItem.riskStars}`}
                              >
                                {Array.from({ length: 5 }).map((_, index) => (
                                  <span
                                    aria-hidden="true"
                                    className={index < trackingItem.riskStars ? 'active' : undefined}
                                    key={index}
                                  >
                                    ★
                                  </span>
                                ))}
                              </span>
                              <span>{effectSummary ? '效果已填写' : '效果待填写'}</span>
                            </div>
                            <p className="project-iteration-rationale">{trackingItem.launchSummary}</p>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <table aria-label="项目跟进项目表" className="project-tracking-signal-table">
                    <thead>
                      <tr>
                        <th>项目</th>
                        <th>阶段</th>
                        <th>需求完成</th>
                        <th>风险</th>
                        <th>待办</th>
                        <th>效果</th>
                      </tr>
                    </thead>
                    {projectTrackingAttentionGroups.map((group) => (
                      <tbody className={`project-tracking-signal-group group-${group.key}`} key={group.key}>
                        <tr className="project-tracking-signal-group-heading">
                          <td colSpan={6}>
                            <span className="project-tracking-signal-group-label">
                              {group.label}
                              <em>{group.rows.length}</em>
                            </span>
                            <span className="project-tracking-signal-group-hint">{group.hint}</span>
                          </td>
                        </tr>
                        {group.rows.map(({ item, rowTone, stageLabel, todoLabel, todoTone, effectLabel, effectTone }) => {
                          const isSelected = selectedTrackingItem?.id === item.id;

                          return (
                            <tr
                              className={`project-tracking-signal-row tone-${rowTone}${isSelected ? ' selected' : ''}`}
                              key={item.id}
                            >
                              <td>
                                <button
                                  aria-label={`查看项目跟进：${item.title}`}
                                  className="project-management-project-link"
                                  onClick={() => handleOpenProjectTrackingItem(item)}
                                  type="button"
                                >
                                  <strong>{item.title}</strong>
                                  <span>
                                    <span className="project-tracking-source-badge">{item.executionSource}</span>
                                    {item.owner}
                                  </span>
                                </button>
                              </td>
                              <td>
                                <span className="project-tracking-signal-stage">{stageLabel}</span>
                              </td>
                              <td>
                                <span className="project-progress-cell">
                                  <i aria-label={`${item.title} 需求完成 ${item.requirementProgress}%`}>
                                    <b style={{ width: `${item.requirementProgress}%` }} />
                                  </i>
                                  <span>
                                    {item.requirementDone}/{item.requirementTotal}
                                  </span>
                                </span>
                              </td>
                              <td>
                                <span
                                  aria-label={`${item.title} 风险 ${item.riskStars} 星`}
                                  className={`project-risk-stars level-${item.riskStars}`}
                                >
                                  {Array.from({ length: 5 }).map((_, index) => (
                                    <span
                                      aria-hidden="true"
                                      className={index < item.riskStars ? 'active' : undefined}
                                      key={index}
                                    >
                                      ★
                                    </span>
                                  ))}
                                </span>
                              </td>
                              <td>
                                <span className={`project-tracking-signal-todo tone-${todoTone}`}>{todoLabel}</span>
                              </td>
                              <td>
                                <span className={`project-tracking-signal-effect tone-${effectTone}`}>{effectLabel}</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    ))}
                  </table>
                )}
              </section>
            </div>
          ) : null}
          {projectTrackingItems.length === 0
            ? renderScenarioEmptyState({
                ctaLabel: '去立项管理评审',
                hint: '项目通过立项评审后会自动进入这里跟进。先去立项管理把材料补齐并提交评审。',
                onCta: () => handleSelectScenario('intake'),
                title: '还没有已通过立项的项目',
              })
            : null}
          {selectedTrackingItem ? (
            <>
              <div
                aria-hidden="true"
                className="project-tracking-detail-scrim"
                onClick={() => setIsTrackingDetailDismissed(true)}
              />
                <ProjectDetailRail
                  ariaLabel="项目跟进详情"
                  channelHandle={resolveProjectChannelHandle({
                    channelId: selectedTrackingItem.channelId,
                    id: selectedTrackingItem.id,
                    title: selectedTrackingItem.title,
                  })}
                  className="project-tracking-detail project-tracking-detail-drawer"
                  closeAriaLabel="关闭项目跟进详情"
                  eyebrow={selectedTrackingItem.owner}
                  headerActions={
                    <>
                      <button
                        aria-label={`打开项目频道：${selectedTrackingItem.title}`}
                        className="secondary-action compact"
                        onClick={() => handleOpenProjectChannel(selectedTrackingItem.title, selectedTrackingItem.channelId)}
                        type="button"
                      >
                        打开项目频道
                      </button>
                      <button
                        className="primary-action compact"
                        onClick={handleDraftSelectedTrackingSync}
                        type="button"
                      >
                        生成跟进同步
                      </button>
                    </>
                  }
                  onClose={() => setIsTrackingDetailDismissed(true)}
                  title={selectedTrackingItem.title}
                >
                  <div className="project-tracking-detail-split">
                    <aside aria-label="项目属性" className="project-tracking-detail-props">
                      <div className="project-tracking-prop-group">状态</div>
                      <div className="project-tracking-prop">
                        <span>阶段</span>
                        <b className="project-tracking-prop-pill stage">{selectedTrackingItem.nextCheckpoint}</b>
                      </div>
                      <div className="project-tracking-prop">
                        <span>需求完成</span>
                        <b>
                          {selectedTrackingItem.requirementDone}/{selectedTrackingItem.requirementTotal}
                        </b>
                      </div>
                      <div className="project-tracking-prop">
                        <span>风险</span>
                        <b
                          className={
                            selectedTrackingItem.riskStars >= 4
                              ? 'project-tracking-prop-pill warn'
                              : 'project-tracking-prop-pill ok'
                          }
                        >
                          {selectedTrackingItem.riskStars}/5
                        </b>
                      </div>
                      <div className="project-tracking-prop-group">责任 &amp; 来源</div>
                      <div className="project-tracking-prop">
                        <span>Owner</span>
                        <b>{selectedTrackingItem.owner}</b>
                      </div>
                      <div className="project-tracking-prop">
                        <span>执行源</span>
                        <b>{selectedTrackingItem.executionSource}</b>
                      </div>
                      {selectedTrackingCommandModel
                        ? (() => {
                            const todos = selectedTrackingCommandModel.gateRows.filter((row) => {
                              const t = trackingTileTone(row.label, row.value);
                              return t === 'warning' || t === 'critical';
                            });
                            return todos.length > 0 ? (
                              <>
                                <div className="project-tracking-prop-group">待办 {todos.length}</div>
                                {todos.map((row) => (
                                  <div className="project-tracking-prop" key={row.label}>
                                    <span>{row.label}</span>
                                    <b className="project-tracking-prop-pill warn">{row.value}</b>
                                  </div>
                                ))}
                              </>
                            ) : null;
                          })()
                        : null}
                    </aside>
                    <div className="project-tracking-detail-main">
                  {selectedTrackingNextAction ? (
                    <section aria-label="项目跟进下一步" className="project-tracking-next-action">
                      <article>
                        <span>推荐动作</span>
                        <strong>{selectedTrackingNextAction.label}</strong>
                        <small>{selectedTrackingNextAction.summary}</small>
                      </article>
                      <article>
                        <span>执行范围</span>
                        <strong>{selectedTrackingItem.nextCheckpoint}</strong>
                        <small>
                          复用项目频道、BRD Canvas、需求 List 和评审来源，不在项目管理频道重新平铺材料。
                        </small>
                        {onDraftProjectTrackingSync ? (
                          <button
                            aria-label={`执行项目跟进下一步：${selectedTrackingNextAction.label}`}
                            className="secondary-action compact"
                            onClick={handleExecuteSelectedTrackingNextAction}
                            type="button"
                          >
                            执行
                          </button>
                        ) : null}
                        {selectedTrackingNextActionStatus ? (
                          <span
                            aria-label="项目跟进下一步执行状态"
                            className="project-tracking-save-status"
                            role="status"
                          >
                            {selectedTrackingNextActionStatus}
                          </span>
                        ) : null}
                      </article>
                    </section>
                  ) : null}
                  {selectedTrackingCommandModel ? (
                    <button
                      aria-expanded={showAllTrackingMetrics}
                      className="project-tracking-more-metrics"
                      onClick={() => setShowAllTrackingMetrics((value) => !value)}
                      type="button"
                    >
                      {showAllTrackingMetrics ? '▾ 收起全部指标' : '▸ 更多指标（门禁 / 交付 / 健康摘要）'}
                    </button>
                  ) : null}
                  {showAllTrackingMetrics && selectedTrackingCommandModel ? (
                    <section aria-label="项目跟进控制台" className="project-tracking-command-board">
                      <div className="project-tracking-command-heading">
                        <div>
                          <span>控制状态</span>
                          <strong>{selectedTrackingCommandModel.statusLabel}</strong>
                        </div>
                        <small>{selectedTrackingCommandModel.statusDetail}</small>
                      </div>
                      <div className="project-tracking-command-grid">
                        <article aria-label="执行真相与评审来源">
                          <span>执行真相</span>
                          <dl>
                            {selectedTrackingCommandModel.sourceRows.map((row) => (
                              <div className={`tone-${trackingTileTone(row.label, row.value)}`} key={row.label}>
                                <dt>{row.label}</dt>
                                <dd>
                                  <strong>{row.value}</strong>
                                  <small>{row.detail}</small>
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </article>
                        <article aria-label="需求与风险门禁">
                          <span>需求门禁</span>
                          <dl>
                            {selectedTrackingCommandModel.gateRows.map((row) => (
                              <div className={`tone-${trackingTileTone(row.label, row.value)}`} key={row.label}>
                                <dt>{row.label}</dt>
                                <dd>
                                  <strong>{row.value}</strong>
                                  <small>{row.detail}</small>
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </article>
                        <article aria-label="跟进动作建议">
                          <span>下一步动作</span>
                          <dl>
                            {selectedTrackingCommandModel.actionRows.map((row) => (
                              <div className={`tone-${trackingTileTone(row.label, row.value)}`} key={row.label}>
                                <dt>{row.label}</dt>
                                <dd>
                                  <strong>{row.value}</strong>
                                  <small>{row.detail}</small>
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </article>
                      </div>
                    </section>
                  ) : null}
                  {showAllTrackingMetrics && selectedTrackingDeliveryExecutionPacket.length > 0 ? (
                    <section aria-label="项目交付执行包" className="project-tracking-delivery-packet">
                      <div className="project-tracking-delivery-packet-heading">
                        <div>
                          <h4>项目交付执行包</h4>
                          <span>20 项执行检查，聚合需求、责任、流程、上线风险和复盘准备。</span>
                        </div>
                      </div>
                      <div className="project-tracking-delivery-packet-grid">
                        {selectedTrackingDeliveryExecutionPacket.map((group) => (
                          <article aria-label={group.label} className={`tone-${group.tone}`} key={group.label}>
                            <div className="project-tracking-delivery-packet-card-heading">
                              <div>
                                <span>{group.label}</span>
                                <small>{group.summary}</small>
                              </div>
                              <button
                                aria-label={`处理：${group.label}`}
                                className="secondary-action compact"
                                onClick={() => selectProject(selectedTrackingItem.id)}
                                type="button"
                              >
                                处理
                              </button>
                            </div>
                            <dl>
                              {group.items.map((packetItem) => (
                                <div key={packetItem.label}>
                                  <dt>{packetItem.label}</dt>
                                  <dd>
                                    <strong>{packetItem.value}</strong>
                                    <small>{packetItem.detail}</small>
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </article>
                        ))}
                      </div>
                    </section>
                  ) : null}
                  {showAllTrackingMetrics && selectedTrackingHealthCards.length > 0 ? (
                    <section aria-label="项目健康摘要" className="project-tracking-health-grid">
                      {selectedTrackingHealthCards.map((card) => (
                        <article aria-label={`健康摘要：${card.label}`} key={card.label}>
                          <span>{card.label}</span>
                          <strong>{card.value}</strong>
                          <small>{card.hint}</small>
                        </article>
                      ))}
                    </section>
                  ) : null}
                  {showAllTrackingMetrics && selectedTrackingReviewContext ? (
                    <section aria-label="立项评审来源" className="project-tracking-review-context">
                      <h4>立项评审来源</h4>
                      <p>{selectedTrackingReviewContext.decisionLabel}</p>
                      <p>{selectedTrackingReviewContext.voteSummary}</p>
                      {selectedTrackingReviewContext.decisionConfirmationLabel ? (
                        <p>
                          结论确认：{selectedTrackingReviewContext.decisionConfirmationLabel}
                          {(selectedTrackingReviewContext.decisionConfirmationVoteCount ?? 0) > 0
                            ? ` · ${selectedTrackingReviewContext.decisionConfirmationVoteCount} 票`
                            : ''}
                        </p>
                      ) : null}
                      <small>{selectedTrackingReviewContext.brdLabel}</small>
                      <small>{selectedTrackingReviewContext.milestoneLabel}</small>
                    </section>
                  ) : null}
                  {selectedTrackingItem ? (
                  <section aria-label="项目工作入口" className="project-tracking-execution-surface">
                    <div>
                      <h4>项目工作入口</h4>
                      <p>当前执行源：{selectedTrackingItem.executionSource}</p>
                      <p>{selectedTrackingItem.workflowLabel}</p>
                      <p>{selectedTrackingItem.requirementListSummary}</p>
                    </div>
                    <div className="project-tracking-execution-actions">
                      <button
                        aria-label={`打开需求 List：${selectedTrackingItem.title}`}
                        className="secondary-action compact"
                        onClick={() => handleOpenProjectChannel(selectedTrackingItem.title, selectedTrackingItem.channelId)}
                        type="button"
                      >
                        需求 List
                      </button>
                      <button
                        aria-label={`打开 BRD Canvas：${selectedTrackingItem.title}`}
                        className="secondary-action compact"
                        onClick={() => handleOpenProjectChannel(selectedTrackingItem.title, selectedTrackingItem.channelId)}
                        type="button"
                      >
                        BRD Canvas
                      </button>
                      <button
                        aria-label={`回到项目讨论：${selectedTrackingItem.title}`}
                        className="secondary-action compact"
                        onClick={() => handleOpenProjectChannel(selectedTrackingItem.title, selectedTrackingItem.channelId)}
                        type="button"
                      >
                        项目讨论
                      </button>
                    </div>
                  </section>
                  ) : null}
                  {selectedTrackingItem ? (
                  <>
                  <section aria-label="需求完成进展">
                    <h4>需求完成进展</h4>
                    <div className="project-tracking-progress-large">
                      <i aria-label={`${selectedTrackingItem.title} 需求完成 ${selectedTrackingItem.requirementProgress}%`}>
                        <b style={{ width: `${selectedTrackingItem.requirementProgress}%` }} />
                      </i>
                      <span>
                        需求 {selectedTrackingItem.requirementDone}/{selectedTrackingItem.requirementTotal}
                      </span>
                    </div>
                  </section>
                  {selectedTrackingItem.requirementGaps.length > 0 ? (
                    <section aria-label="需求风险清单" className="project-tracking-requirement-gaps">
                      <h4>需求风险清单</h4>
                      <div>
                        {selectedTrackingItem.requirementGaps.map((gap) => (
                          <article key={gap.key}>
                            <div>
                              <strong>{gap.key}</strong>
                              <span>{gap.title}</span>
                              <small>{gap.dueDateLabel}</small>
                            </div>
                            <div>
                              {gap.issues.map((issue) => (
                                <span key={issue}>{issue}</span>
                              ))}
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  ) : null}
                  <section aria-label="上线内容总结">
                    <h4>上线内容总结</h4>
                    <p>{selectedTrackingItem.launchSummary}</p>
                  </section>
                  <section aria-label="问题汇总">
                    <h4>PRD / 沟通问题</h4>
                    <p>{selectedTrackingItem.prdIssueSummary}</p>
                    <p>{selectedTrackingItem.communicationIssueSummary}</p>
                  </section>
                  </>
                  ) : null}
                  {selectedTrackingItem ? (
                  <>
                  <section aria-label="风险评估">
                    <h4>风险评估</h4>
                    <p>{selectedTrackingItem.riskSummary}</p>
                    {savedSelectedTrackingRiskNote ? (
                      <p aria-label="已保存 Owner 风险描述">已保存：{savedSelectedTrackingRiskNote}</p>
                    ) : null}
                    <label className="project-tracking-risk-note">
                      Owner 风险描述
                      <textarea
                        aria-label="Owner 风险描述"
                        onChange={(event) => {
                          const nextRiskNote = event.currentTarget.value;

                          setTrackingOwnerRiskNoteByProjectId((current) => ({
                            ...current,
                            [selectedTrackingItem.id]: nextRiskNote,
                          }));
                        }}
                        value={selectedTrackingOwnerRiskNote}
                      />
                    </label>
                    <span aria-label="跟进详情保存状态" className="project-tracking-save-status" role="status">
                      {savedSelectedTrackingRiskNote ? '跟进详情已保存' : '等待保存风险描述'}
                    </span>
                    <div className="project-tracking-inline-actions">
                      <button className="secondary-action compact" onClick={handleSaveSelectedTrackingRiskNote} type="button">
                        保存跟进详情
                      </button>
                    </div>
                    {onDraftProjectTrackingSync ? (
                      <div className="project-tracking-inline-actions">
                        <button
                          className="secondary-action compact"
                          onClick={handleDraftSelectedRiskDiscussion}
                          type="button"
                        >
                          生成风险处理讨论
                        </button>
                      </div>
                    ) : null}
                  </section>
                  <section aria-label="效果总结" className="project-tracking-effect-form">
                    <h4>效果总结</h4>
                    <label>
                      分析链接
                      <input
                        aria-label="效果分析链接"
                        onChange={(event) => {
                          const nextEffectLink = event.currentTarget.value;

                          setTrackingEffectLinkByProjectId((current) => ({
                            ...current,
                            [selectedTrackingItem.id]: nextEffectLink,
                          }));
                        }}
                        value={selectedTrackingEffectLink}
                      />
                    </label>
                    {selectedTrackingEffectLinkHref ? (
                      <a href={selectedTrackingEffectLinkHref} rel="noreferrer" target="_blank">
                        查看分析链接
                      </a>
                    ) : null}
                    <label>
                      效果内容
                      <textarea
                        aria-label="效果内容总结"
                        onChange={(event) => {
                          const nextEffectSummary = event.currentTarget.value;

                          setTrackingEffectSummaryByProjectId((current) => ({
                            ...current,
                            [selectedTrackingItem.id]: nextEffectSummary,
                          }));
                        }}
                        value={selectedTrackingEffectSummary}
                      />
                    </label>
                    {onDraftProjectTrackingSync ? (
                      <div className="project-tracking-inline-actions">
                        <button
                          className="secondary-action compact"
                          onClick={handleDraftSelectedEffectRecap}
                          type="button"
                        >
                          生成效果回收同步
                        </button>
                      </div>
                    ) : null}
                  </section>
                  </>
                  ) : null}
                    </div>
                  </div>
                </ProjectDetailRail>
            </>
          ) : null}
        </section>
      );
    }

    const readyKnowledgeProposalCount = retrospectiveItems.filter((item) => item.learningAction === '生成知识提案').length;
    const confirmedLearningArchiveCount = retrospectiveItems.filter(
      (item) => item.learningArchiveConfirmation?.statusLabel === '已归档',
    ).length;
    const selectedRetrospectiveRecommendedEntryLabel = selectedRetrospectiveItem
      ? getProjectRetrospectiveRecommendedEntryLabel(selectedRetrospectiveItem)
      : '';
    const selectedRetrospectiveLearningImpactPacket = selectedRetrospectiveItem
      ? buildProjectRetrospectiveLearningImpactPacket(
          selectedRetrospectiveItem,
          selectedRetrospectiveRecommendedEntryLabel,
        )
      : [];
    const selectedRetrospectiveAcceptanceQueue = selectedRetrospectiveItem
      ? buildProjectRetrospectiveAcceptanceQueue({
          generatedBy: 'project-management-agent',
          item: buildProjectRetrospectiveAcceptanceQueueInput(selectedRetrospectiveItem),
          now: projectManagementCommitteeReceiptCheckNow,
          recommendedEntryLabel: selectedRetrospectiveRecommendedEntryLabel,
        })
      : undefined;
    const handleExecuteRetrospectiveNextAction = (item: ProjectRetrospectiveViewItem) => {
      const recommendedEntryLabel = getProjectRetrospectiveRecommendedEntryLabel(item);

      setRetrospectiveNextActionStatusByProjectId((current) => ({
        ...current,
        [item.id]: `已生成复盘下一步：${recommendedEntryLabel}`,
      }));

      if (recommendedEntryLabel === '生成效果回收追问') {
        onDraftProjectEffectRecapFollowUp?.(buildProjectEffectRecapFollowUpDraft(item));
        return;
      }

      if (recommendedEntryLabel === '生成知识提案追问') {
        onDraftProjectKnowledgeProposalFollowUp?.(buildProjectKnowledgeProposalFollowUpDraft(item));
        return;
      }

      if (recommendedEntryLabel === '生成回流追问') {
        onDraftProjectKnowledgeReturnFollowUp?.(buildProjectKnowledgeReturnFollowUpDraft(item));
        return;
      }

      if (recommendedEntryLabel === '生成学习归档') {
        onDraftProjectLearningArchive?.(buildProjectLearningArchiveDraft(item));
        return;
      }

      if (recommendedEntryLabel === '生成 OntoCore 回流请求') {
        onDraftOntoCoreReturnRequest?.(buildOntoCoreReturnRequestDraft(item));
        return;
      }

      if (recommendedEntryLabel === '生成知识提案') {
        onDraftProjectKnowledgeProposal?.(buildProjectKnowledgeProposalDraft(item));
        return;
      }

      if (recommendedEntryLabel === '查看学习归档') {
        handleOpenProjectChannel(item.title, item.project.channelId);
        return;
      }

      onDraftProjectRetrospectiveNote?.(buildProjectRetrospectiveNoteDraft(item));
    };

    return (
      <section
        aria-label="项目复盘工作台"
        className="project-management-scenario-panel project-retrospective-workbench"
      >
        <div className="project-priority-section-heading">
          <div>
            <h3>复盘管理</h3>
            <p>围绕上线结果、假设验证、知识回流和下一轮优先级模型校准组织结项复盘。</p>
          </div>
        </div>
        <div className="project-tracking-summary-strip">
          <article>
            <span>复盘验收</span>
            <strong>{retrospectiveItems.length}</strong>
            <small>只验收项目频道复盘文档、证据和结论。</small>
          </article>
          <article>
            <span>经验教训</span>
            <strong>{readyKnowledgeProposalCount}</strong>
            <small>从已验收复盘中收集可复用经验。</small>
          </article>
          <article>
            <span>学习闭环</span>
            <strong>{confirmedLearningArchiveCount}</strong>
            <small>项目频道确认归档，可进入后续项目上下文。</small>
          </article>
        </div>
        <div className={`project-retrospective-layout${selectedRetrospectiveItem ? ' with-detail' : ''}`}>
          <section aria-label="项目复盘候选列表" className="project-retrospective-table-section">
            <table aria-label="项目复盘候选表">
              <thead>
                <tr>
                  <th>项目</th>
                  <th>预期指标</th>
                  <th>当前结果</th>
                  <th>AI判断</th>
                  <th>学习回流</th>
                </tr>
              </thead>
              <tbody>
                {retrospectiveItems.map((item) => {
                  const isSelected = selectedRetrospectiveItem?.id === item.id;

                  return (
                    <tr className={isSelected ? 'selected' : undefined} key={item.id}>
                      <td>
                        <button
                          aria-label={`查看项目复盘：${item.title}`}
                          className="project-management-project-link"
                          onClick={() => selectProject(item.id)}
                          type="button"
                        >
                          <strong>{item.title}</strong>
                          <span>{item.project.owner}</span>
                        </button>
                      </td>
                      <td>{item.expectedMetric}</td>
                      <td>{item.currentProjection}</td>
                      <td>{item.aiJudgement}</td>
                      <td>{item.learningAction}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          {selectedRetrospectiveItem ? (
            <ProjectDetailRail
              ariaLabel="项目复盘详情"
              channelHandle={resolveProjectChannelHandle({
                channelId: selectedRetrospectiveItem.project.channelId,
                id: selectedRetrospectiveItem.id,
                title: selectedRetrospectiveItem.title,
              })}
              className="project-retrospective-detail"
              eyebrow={selectedRetrospectiveItem.project.owner}
              headerActions={
                <>
                  <button
                    aria-label={`打开项目频道：${selectedRetrospectiveItem.title}`}
                    className="secondary-action compact"
                    onClick={() =>
                      handleOpenProjectChannel(
                        selectedRetrospectiveItem.title,
                        selectedRetrospectiveItem.project.channelId,
                      )
                    }
                    type="button"
                  >
                    打开项目频道
                  </button>
                  {isSelectedRetrospectiveClosed ? (
                    <span className="project-management-status-pill success">已完成学习闭环</span>
                  ) : (
                    <>
                      <button
                        className="primary-action compact"
                        onClick={() =>
                          onDraftProjectRetrospectiveNote?.(buildProjectRetrospectiveNoteDraft(selectedRetrospectiveItem))
                        }
                        type="button"
                      >
                        生成项目频道复盘文档
                      </button>
                      {!isSelectedRetrospectiveEffectBlocked ? (
                        <button
                          className="secondary-action compact"
                          onClick={() =>
                            onDraftProjectKnowledgeProposal?.(buildProjectKnowledgeProposalDraft(selectedRetrospectiveItem))
                          }
                          type="button"
                        >
                          生成知识提案
                        </button>
                      ) : null}
                      {selectedRetrospectiveItem.knowledgeProposalSummary &&
                      selectedRetrospectiveItem.knowledgeProposalConfirmation?.statusLabel === '确认可回流' ? (
                        <button
                          className="secondary-action compact"
                          onClick={() =>
                            onDraftOntoCoreReturnRequest?.(buildOntoCoreReturnRequestDraft(selectedRetrospectiveItem))
                          }
                          type="button"
                        >
                          生成 OntoCore 回流请求
                        </button>
                      ) : null}
                    </>
                  )}
                </>
              }
              title={selectedRetrospectiveItem.title}
            >
              <section aria-label="复盘下一步" className="project-retrospective-next-action">
                <article>
                  <span>当前动作</span>
                  <strong>{selectedRetrospectiveItem.learningAction}</strong>
                  <small>{selectedRetrospectiveItem.aiJudgement}</small>
                </article>
                <article>
                  <span>推荐入口</span>
                  {(() => {
                    const recommendedEntryLabel =
                      getProjectRetrospectiveRecommendedEntryLabel(selectedRetrospectiveItem);
                    const retrospectiveNextActionStatus =
                      retrospectiveNextActionStatusByProjectId[selectedRetrospectiveItem.id];

                    return (
                      <>
                        <strong>{recommendedEntryLabel}</strong>
                        <small>先由项目频道确认事实，再生成可回流的复盘资产。</small>
                        <button
                          aria-label={`执行复盘下一步：${recommendedEntryLabel}`}
                          className="secondary-action compact"
                          onClick={() => handleExecuteRetrospectiveNextAction(selectedRetrospectiveItem)}
                          type="button"
                        >
                          执行
                        </button>
                        {retrospectiveNextActionStatus ? (
                          <span
                            aria-label="复盘下一步执行状态"
                            className="project-tracking-save-status"
                            role="status"
                          >
                            {retrospectiveNextActionStatus}
                          </span>
                        ) : null}
                      </>
                    );
                  })()}
                  </article>
                </section>
                {(() => {
                  // R2-5：Parabol 式分阶段引导复盘 + Tability 式信心分——都从既有确定性状态派生，不伪造进度/自评。
                  const guidedFlow = buildProjectRetrospectiveGuidedFlow({
                    effectRecapConfirmationStatusLabel: selectedRetrospectiveItem.effectRecapConfirmation?.statusLabel,
                    effectRecapSummary: selectedRetrospectiveItem.effectRecapSummary,
                    knowledgeProposalConfirmationStatusLabel:
                      selectedRetrospectiveItem.knowledgeProposalConfirmation?.statusLabel,
                    knowledgeProposalSummary: selectedRetrospectiveItem.knowledgeProposalSummary,
                    learningArchiveConfirmationStatusLabel:
                      selectedRetrospectiveItem.learningArchiveConfirmation?.statusLabel,
                  });
                  const bandLabel = projectRetrospectiveConfidenceBandLabel(guidedFlow.confidenceBand);

                  return (
                    <section aria-label="复盘引导流程" className="project-retrospective-guided-flow">
                      <div className="project-retrospective-guided-flow-head">
                        <span className="project-retrospective-guided-flow-progress">
                          引导复盘 · {guidedFlow.completedPhaseCount}/{guidedFlow.totalPhaseCount} 阶段
                        </span>
                        <span
                          aria-label={`复盘信心分 ${guidedFlow.confidenceScore}，${bandLabel}`}
                          className={`project-retrospective-confidence ${guidedFlow.confidenceBand}`}
                        >
                          信心分 {guidedFlow.confidenceScore} · {bandLabel}
                        </span>
                      </div>
                      <ol className="project-retrospective-phase-stepper">
                        {guidedFlow.phases.map((phase, index) => (
                          <li className={`project-retrospective-phase ${phase.status}`} key={phase.key}>
                            <span className="project-retrospective-phase-index" aria-hidden="true">
                              {phase.status === 'done' ? '✓' : index + 1}
                            </span>
                            <div className="project-retrospective-phase-body">
                              <strong>{phase.label}</strong>
                              <span>{phase.detail}</span>
                            </div>
                          </li>
                        ))}
                      </ol>
                      <p className="project-retrospective-confidence-reason">
                        信心分据复盘完成度派生（非人工/AI 自评）：{guidedFlow.confidenceReason}
                      </p>
                    </section>
                  );
                })()}
                {selectedRetrospectiveAcceptanceQueue ? (
                  <ProjectRetrospectiveAcceptanceQueueBoard
                    onExecuteItem={() => handleExecuteRetrospectiveNextAction(selectedRetrospectiveItem)}
                    queue={selectedRetrospectiveAcceptanceQueue}
                  />
                ) : null}
              {(() => {
                const acceptanceModel = buildProjectRetrospectiveAcceptanceModel(selectedRetrospectiveItem);

                return (
                  <section aria-label="复盘验收控制台" className="project-retrospective-acceptance-board">
                    <div className="project-retrospective-acceptance-heading">
                      <div>
                        <span>验收状态</span>
                        <strong>{acceptanceModel.statusLabel}</strong>
                      </div>
                      <small>{acceptanceModel.statusDetail}</small>
                    </div>
                    <div className="project-retrospective-acceptance-grid">
                      <article aria-label="复盘验收门禁">
                        <span>验收门禁</span>
                        <ul>
                          {acceptanceModel.gates.map((gate) => (
                            <li key={gate.label}>
                              <strong>{gate.label}</strong>
                              <em>{gate.statusLabel}</em>
                              <small>{gate.detail}</small>
                            </li>
                          ))}
                        </ul>
                      </article>
                      <article aria-label="经验教训收集">
                        <span>经验教训</span>
                        <dl>
                          {acceptanceModel.lessons.map((lesson) => (
                            <div key={lesson.label}>
                              <dt>{lesson.label}</dt>
                              <dd>{lesson.detail}</dd>
                            </div>
                          ))}
                        </dl>
                      </article>
                      <article aria-label="复盘治理动作">
                        <span>治理动作</span>
                        <dl>
                          {acceptanceModel.governanceActions.map((action) => (
                            <div key={action.label}>
                              <dt>{action.label}</dt>
                              <dd>{action.detail}</dd>
                            </div>
                          ))}
                        </dl>
                      </article>
                      <article aria-label="数据与回流准备">
                        <span>数据准备</span>
                        <dl>
                          {acceptanceModel.dataNeeds.map((dataNeed) => (
                            <div key={dataNeed.label}>
                              <dt>{dataNeed.label}</dt>
                              <dd>{dataNeed.detail}</dd>
                            </div>
                          ))}
                          {acceptanceModel.returnTargets.map((target) => (
                            <div key={target.label}>
                              <dt>{target.label}</dt>
                              <dd>{target.detail}</dd>
                            </div>
                          ))}
                        </dl>
                      </article>
                    </div>
                  </section>
                );
              })()}
              <section aria-label="项目复盘材料包" className="project-retrospective-material-packet">
                <div className="project-retrospective-material-packet-heading">
                  <div>
                    <h4>项目复盘材料包</h4>
                    <p>把 BRD、评审、交付、效果和会议准备收拢成项目频道 Canvas 文档初稿。</p>
                  </div>
                  <span>20 项</span>
                </div>
                <div className="project-retrospective-material-packet-grid">
                  {buildProjectRetrospectiveMaterialPacket(selectedRetrospectiveItem).map((group) => (
                    <article aria-label={group.label} key={group.label}>
                      <div>
                        <span>{group.label}</span>
                        <small>{group.summary}</small>
                      </div>
                      <dl>
                        {group.items.map((packetItem) => (
                          <div key={packetItem.label}>
                            <dt>{packetItem.label}</dt>
                            <dd>{packetItem.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </article>
                  ))}
                </div>
              </section>
              <section aria-label="项目频道复盘文档准备" className="project-retrospective-document-prep">
                <div className="project-retrospective-document-prep-heading">
                  <div>
                    <h4>项目频道复盘文档准备</h4>
                    <p>项目管理 Agent 先整理 BRD、讨论、需求、策略和效果，文档落到项目频道文档下。</p>
                  </div>
                  <span>项目频道文档</span>
                </div>
                <div className="project-retrospective-document-prep-grid">
                  <article>
                    <span>材料来源</span>
                    <dl>
                      {buildProjectRetrospectiveDocumentSources(selectedRetrospectiveItem).map((source) => (
                        <div key={source.label}>
                          <dt>{source.label}</dt>
                          <dd>{source.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </article>
                  <article>
                    <span>复盘框架建议</span>
                    <dl>
                      {buildProjectRetrospectiveFrameworkSuggestions(selectedRetrospectiveItem).map((suggestion) => (
                        <div key={suggestion.label}>
                          <dt>{suggestion.label}</dt>
                          <dd>{suggestion.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </article>
                </div>
              </section>
              <section aria-label="AI 复盘草案">
                <h4>AI 复盘草案</h4>
                <p>{selectedRetrospectiveItem.retrospectiveDraft}</p>
              </section>
              <section aria-label="复盘学习闭环" className="project-retrospective-learning-loop">
                <div className="project-retrospective-learning-loop-heading">
                  <div>
                    <span>学习流转</span>
                    <strong>{selectedRetrospectiveItem.learningAction}</strong>
                  </div>
                  <small>先由项目频道确认事实，再把候选知识回流到 OntoCore。</small>
                </div>
                <ol>
                  {['效果证据', '假设验证', '知识提案', 'OntoCore 回流', '学习归档'].map((step, index) => (
                    <li key={step}>
                      <span>{index + 1}</span>
                      <strong>{step}</strong>
                    </li>
                  ))}
                </ol>
                <div className="project-retrospective-learning-loop-summary">
                  <article>
                    <span>假设验证结论</span>
                    <p>{selectedRetrospectiveItem.hypothesisSummary}</p>
                  </article>
                  <article>
                    <span>模型校准建议</span>
                    <p>{selectedRetrospectiveItem.modelCalibration}</p>
                  </article>
                </div>
              </section>
              {selectedRetrospectiveLearningImpactPacket.length > 0 ? (
                <section aria-label="组织学习影响包" className="project-retrospective-learning-impact-packet">
                  <div className="project-retrospective-learning-impact-heading">
                    <div>
                      <h4>组织学习影响包</h4>
                      <p>把复盘验收结果转成 Signal、Opportunity、Idea、知识回流和模型校准输入。</p>
                    </div>
                    <span>20 项</span>
                  </div>
                  <div className="project-retrospective-learning-impact-grid">
                    {selectedRetrospectiveLearningImpactPacket.map((group) => (
                      <article aria-label={group.label} className={`tone-${group.tone}`} key={group.label}>
                        <div className="project-retrospective-learning-impact-card-heading">
                          <div>
                            <span>{group.label}</span>
                            <small>{group.summary}</small>
                          </div>
                          <button
                            aria-label={`处理：${group.label}`}
                            className="secondary-action compact"
                            onClick={() => handleExecuteRetrospectiveNextAction(selectedRetrospectiveItem)}
                            type="button"
                          >
                            处理
                          </button>
                        </div>
                        <dl>
                          {group.items.map((impactItem) => (
                            <div key={impactItem.label}>
                              <dt>{impactItem.label}</dt>
                              <dd>
                                <strong>{impactItem.value}</strong>
                                <small>{impactItem.detail}</small>
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </article>
                    ))}
                  </div>
                </section>
              ) : null}
              {selectedRetrospectiveItem.effectRecapSummary ? (
                <section aria-label="最近效果回收">
                  <h4>最近效果回收</h4>
                  <p>{selectedRetrospectiveItem.effectRecapSummary}</p>
                  {selectedRetrospectiveItem.effectRecapLink ? (
                    <a href={selectedRetrospectiveItem.effectRecapLink} rel="noreferrer" target="_blank">
                      查看分析链接
                    </a>
                  ) : null}
                </section>
              ) : null}
              {selectedRetrospectiveItem.effectRecapConfirmation ? (
                <section aria-label="项目频道效果回收确认">
                  <h4>项目频道效果回收确认</h4>
                  <p>
                    {selectedRetrospectiveItem.effectRecapConfirmation.statusLabel} ·{' '}
                    {selectedRetrospectiveItem.effectRecapConfirmation.voteCount} 票
                  </p>
                  <small>{selectedRetrospectiveItem.effectRecapConfirmation.actionLabel}</small>
                  {onDraftProjectEffectRecapFollowUp &&
                  selectedRetrospectiveItem.effectRecapConfirmation.statusLabel !== '效果已确认' ? (
                    <div className="project-tracking-inline-actions">
                      <button
                        aria-label={`生成效果回收追问：${selectedRetrospectiveItem.title}`}
                        className="secondary-action compact"
                        onClick={() =>
                          onDraftProjectEffectRecapFollowUp(
                            buildProjectEffectRecapFollowUpDraft(selectedRetrospectiveItem),
                          )
                        }
                        type="button"
                      >
                        生成效果回收追问
                      </button>
                    </div>
                  ) : null}
                </section>
              ) : null}
              {selectedRetrospectiveItem.retrospectiveNoteSummary ? (
                <section aria-label="最近复盘材料">
                  <h4>最近复盘材料</h4>
                  <p>{selectedRetrospectiveItem.retrospectiveNoteSummary}</p>
                </section>
              ) : null}
              {selectedRetrospectiveItem.knowledgeProposalSummary ? (
                <section aria-label="最近知识提案">
                  <h4>最近知识提案</h4>
                  <p>{selectedRetrospectiveItem.knowledgeProposalSummary}</p>
                  {selectedRetrospectiveItem.knowledgeProposalConfirmation?.statusLabel !== '确认可回流' ? (
                    <small>等待项目频道确认可回流后，再生成 OntoCore 回流请求。</small>
                  ) : null}
                </section>
              ) : null}
              {selectedRetrospectiveItem.knowledgeProposalConfirmation ? (
                <section aria-label="项目频道知识提案确认">
                  <h4>项目频道知识提案确认</h4>
                  <p>
                    {selectedRetrospectiveItem.knowledgeProposalConfirmation.statusLabel} ·{' '}
                    {selectedRetrospectiveItem.knowledgeProposalConfirmation.voteCount} 票
                  </p>
                  <small>{selectedRetrospectiveItem.knowledgeProposalConfirmation.actionLabel}</small>
                  {onDraftProjectKnowledgeProposalFollowUp &&
                  selectedRetrospectiveItem.knowledgeProposalConfirmation.statusLabel !== '确认可回流' ? (
                    <div className="project-tracking-inline-actions">
                      <button
                        aria-label={`生成知识提案追问：${selectedRetrospectiveItem.title}`}
                        className="secondary-action compact"
                        onClick={() =>
                          onDraftProjectKnowledgeProposalFollowUp(
                            buildProjectKnowledgeProposalFollowUpDraft(selectedRetrospectiveItem),
                          )
                        }
                        type="button"
                      >
                        生成知识提案追问
                      </button>
                    </div>
                  ) : null}
                </section>
              ) : null}
              {selectedRetrospectiveItem.ontocoreReturnRequestSummary ? (
                <section aria-label="最近 OntoCore 回流请求">
                  <h4>最近 OntoCore 回流请求</h4>
                  <p>{selectedRetrospectiveItem.ontocoreReturnRequestSummary}</p>
                </section>
              ) : null}
              {selectedRetrospectiveItem.ontocoreReturnConfirmation ? (
                <section aria-label="项目频道知识回流确认">
                  <h4>项目频道知识回流确认</h4>
                  <p>
                    {selectedRetrospectiveItem.ontocoreReturnConfirmation.statusLabel} ·{' '}
                    {selectedRetrospectiveItem.ontocoreReturnConfirmation.voteCount} 票
                  </p>
                  <small>{selectedRetrospectiveItem.ontocoreReturnConfirmation.actionLabel}</small>
                  {onDraftProjectKnowledgeReturnFollowUp &&
                  selectedRetrospectiveItem.ontocoreReturnConfirmation.statusLabel !== '确认准确' ? (
                    <div className="project-tracking-inline-actions">
                      <button
                        aria-label={`生成回流追问：${selectedRetrospectiveItem.title}`}
                        className="secondary-action compact"
                        onClick={() =>
                          onDraftProjectKnowledgeReturnFollowUp(
                            buildProjectKnowledgeReturnFollowUpDraft(selectedRetrospectiveItem),
                          )
                        }
                        type="button"
                      >
                        生成回流追问
                      </button>
                    </div>
                  ) : null}
                  {onDraftProjectLearningArchive &&
                  selectedRetrospectiveItem.ontocoreReturnConfirmation.statusLabel === '确认准确' &&
                  !selectedRetrospectiveItem.learningArchiveSummary ? (
                    <div className="project-tracking-inline-actions">
                      <button
                        aria-label={`生成学习归档：${selectedRetrospectiveItem.title}`}
                        className="secondary-action compact"
                        onClick={() =>
                          onDraftProjectLearningArchive(buildProjectLearningArchiveDraft(selectedRetrospectiveItem))
                        }
                        type="button"
                      >
                        生成学习归档
                      </button>
                    </div>
                  ) : null}
                </section>
              ) : null}
              {selectedRetrospectiveItem.ontocoreReturnConfirmation?.statusLabel === '确认准确' ? (
                <section aria-label="OntoCore 学习提案与模型校准" className="project-retrospective-calibration-return">
                  <h4>OntoCore 学习提案与模型校准</h4>
                  <p>
                    候选知识已由项目频道确认，可作为 OntoCore 候选知识、后续相似项目证据和下一轮优先级模型校准输入。
                  </p>
                  <small>模型校准回写：{selectedRetrospectiveItem.modelCalibration}</small>
                </section>
              ) : null}
              {selectedRetrospectiveItem.learningArchiveSummary ? (
                <section aria-label="最近学习归档">
                  <h4>最近学习归档</h4>
                  <p>{selectedRetrospectiveItem.learningArchiveSummary}</p>
                </section>
              ) : null}
              {selectedRetrospectiveItem.learningArchiveConfirmation ? (
                <section aria-label="项目频道学习归档确认">
                  <h4>项目频道学习归档确认</h4>
                  <p>
                    {selectedRetrospectiveItem.learningArchiveConfirmation.statusLabel} ·{' '}
                    {selectedRetrospectiveItem.learningArchiveConfirmation.voteCount} 票
                  </p>
                  <small>{selectedRetrospectiveItem.learningArchiveConfirmation.actionLabel}</small>
                  {onDraftProjectLearningArchiveFollowUp &&
                  selectedRetrospectiveItem.learningArchiveConfirmation.statusLabel !== '已归档' ? (
                    <div className="project-tracking-inline-actions">
                      <button
                        aria-label={`生成学习归档追问：${selectedRetrospectiveItem.title}`}
                        className="secondary-action compact"
                        onClick={() =>
                          onDraftProjectLearningArchiveFollowUp(
                            buildProjectLearningArchiveFollowUpDraft(selectedRetrospectiveItem),
                          )
                        }
                        type="button"
                      >
                        生成学习归档追问
                      </button>
                    </div>
                  ) : null}
                </section>
              ) : null}
              <section aria-label="假设验证">
                <h4>假设验证</h4>
                <p>{selectedRetrospectiveItem.hypothesisSummary}</p>
                <small>{selectedRetrospectiveItem.expectedMetric}</small>
              </section>
              <section aria-label="知识回流建议">
                <h4>知识回流建议</h4>
                <p>{selectedRetrospectiveItem.knowledgeProposal}</p>
              </section>
              <section aria-label="下一轮模型校准">
                <h4>下一轮模型校准</h4>
                <p>{selectedRetrospectiveItem.modelCalibration}</p>
              </section>
            </ProjectDetailRail>
          ) : null}
        </div>
      </section>
    );
  };

  const renderInspectorSection = () => {
    if (!selectedEntry || !selectedItem || !selectedScore) {
      return null;
    }

    if (activeInspectorSection === 'score') {
      return (
        <section className="project-priority-inspector-section">
          <h3>模型字段</h3>
          <div className="project-priority-score-card">
            <span>Live score</span>
            <strong aria-label="当前优先级分数">{formatScore(selectedScore.score)}</strong>
            <small>{selectedScore.formulaLabel}</small>
          </div>
          {selectedItem.sourceInitiationId ? (
            <p aria-label="晋升来源" className="project-priority-provenance">
              来自立项 <code>{selectedItem.sourceInitiationId}</code> · 无损晋升（保留原评审证据与反向链接）
            </p>
          ) : null}
          <div className="project-priority-input-grid">
            {selectedModel.fields.map((field) => (
              <label key={field.key}>
                {field.label}
                <input
                  aria-label={field.label}
                  min={field.min}
                  max={field.max}
                  step={field.key === 'confidence' ? 0.01 : 0.1}
                  type="number"
                  value={formatInputValue(selectedItem.inputs[field.key])}
                  onChange={handleNumericInputChange(field.key)}
                />
                {field.unit ? <small>{field.unit}</small> : null}
              </label>
            ))}
          </div>
          <section aria-label="委员会参数校准" className="project-priority-calibration-panel">
            <div>
              <h4>委员会参数校准</h4>
              <span>AI 建议值 + 委员会均值，可逐项应用。</span>
            </div>
            <div className="project-priority-calibration-grid">
              {selectedModel.fields.map((field) => {
                const committeeValue = getCommitteeCalibrationValue(field, selectedItem.inputs[field.key]);

                return (
                  <article key={field.key}>
                    <div>
                      <strong>{field.label}</strong>
                      <span>均值 {formatEvaluationValue(committeeValue)}</span>
                    </div>
                    <small>AI 建议先以委员会均值校准，再进入排序讨论。</small>
                    <button
                      aria-label={`应用委员会均值：${field.label}`}
                      className="secondary-action compact"
                      onClick={() => handleApplyCommitteeCalibration(field)}
                      type="button"
                    >
                      应用均值
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        </section>
      );
    }

    if (activeInspectorSection === 'charter') {
      return (
        <section className="project-priority-inspector-section project-business-plan-launch">
          <h3>业务需求文档</h3>
          <p>业务方案在独立 Canvas 窗口中编辑；固定模板块不可删除，可逐块补齐或新增补充块。</p>
          <div className="project-priority-guided-list">
            <article>
              <strong>文档状态</strong>
              <span>
                {selectedInitiationReview?.nextAction} · BRD {selectedInitiationBrief?.readinessScore ?? 0}%
              </span>
            </article>
          </div>
          <button className="primary-action compact" onClick={handleOpenBusinessPlan} type="button">
            打开业务方案 Canvas
          </button>
        </section>
      );
    }

    if (activeInspectorSection === 'ai') {
      return (
        <section className="project-priority-inspector-section">
          <h3>本地 AI 评审</h3>
          <p>{selectedEntry.review.nextAction}</p>
          <div className="project-priority-review-list">
            {selectedEntry.review.findings.length > 0 ? (
              selectedEntry.review.findings.map((finding) => (
                <article className={`project-priority-review-item ${finding.severity}`} key={`${finding.field}-${finding.title}`}>
                  <strong>{finding.title}</strong>
                  <span>{finding.guidance}</span>
                </article>
              ))
            ) : (
              <article className="project-priority-review-item info">
                <strong>暂无阻塞项</strong>
                <span>当前立项材料可以进入管理者排序讨论。</span>
              </article>
            )}
          </div>
        </section>
      );
    }

    if (activeInspectorSection === 'decision') {
      return (
        <section className="project-priority-inspector-section">
          <h3>决策</h3>
          <div className="project-priority-guided-list">
            <article>
              <strong>决策摘要</strong>
              <span>{selectedDecisionItem?.decisionBrief ?? '该项目需要先补齐材料，再进入决策准备。'}</span>
            </article>
            <article>
              <strong>评审追问</strong>
              <span>{selectedDecisionItem?.reviewerQuestion ?? '请先完成 AI 评审和评分字段确认。'}</span>
            </article>
          </div>
        </section>
      );
    }

    if (activeInspectorSection === 'handoff') {
      return (
        <section className="project-priority-inspector-section">
          <h3>交接</h3>
          <div className="project-priority-guided-list">
            <article>
              <strong>交接状态</strong>
              <span>{selectedHandoffItem?.packageStatus ?? '等待进入交接准备队列'}</span>
            </article>
            <article>
              <strong>下一步</strong>
              <span>{selectedHandoffItem?.nextAction ?? '先完成优先级评审和决策记录。'}</span>
            </article>
          </div>
        </section>
      );
    }

    return (
      <section className="project-priority-inspector-section">
        <div className="project-priority-inspector-heading">
          <span>Selected project</span>
          <strong>#{selectedEntry.rank}</strong>
          {resolveProjectChannelHandle(selectedEntry.item) ? (
            <small
              className="project-priority-channel-handle"
              title={`项目频道：# ${resolveProjectChannelHandle(selectedEntry.item)}`}
            >
              {`# ${resolveProjectChannelHandle(selectedEntry.item)}`}
            </small>
          ) : null}
        </div>
        <label>
          项目名称
          <input
            aria-label="项目名称"
            value={selectedItem.title}
            onChange={(event) => patchSelectedProject({ title: event.currentTarget.value })}
          />
        </label>
        <label>
          负责人
          <input
            aria-label="负责人"
            value={selectedItem.owner}
            onChange={(event) => patchSelectedProject({ owner: event.currentTarget.value })}
          />
        </label>
        <div className="project-priority-score-card">
          <span>Live score</span>
          <strong aria-label="当前优先级分数">{formatScore(selectedScore.score)}</strong>
          <small>{selectedScore.formulaLabel}</small>
        </div>
        {selectedPriorityInitiationSnapshot && selectedPriorityInitiationStatus ? (
          <section aria-label="优先级立项来源" className="project-priority-initiation-source">
            <h3>立项来源</h3>
            <p>
              委员会结论：
              {selectedPriorityInitiationStatus === 'approved'
                ? '通过'
                : initiationSnapshotReviewStatusLabel[selectedPriorityInitiationStatus]}
            </p>
            <p>{formatReviewVoteSummary(submittedInitiationReviewSignals[selectedPriorityInitiationSnapshot.id])}</p>
            <small>
              BRD：{selectedPriorityInitiationSnapshot.brdDocumentId} v
              {selectedPriorityInitiationSnapshot.brdVersion}
            </small>
            <small>审计：{selectedPriorityInitiationSnapshot.auditId}</small>
            <div className="project-priority-initiation-source-actions">
              <button
                aria-label={`从优先级详情进入评审讨论：${selectedPriorityInitiationSnapshot.projectTitle}`}
                className="secondary-action compact"
                onClick={() => handleStartSubmittedInitiationReview(selectedPriorityInitiationSnapshot)}
                type="button"
              >
                评审讨论
              </button>
              <button
                aria-label={`从优先级详情打开项目频道：${selectedPriorityInitiationSnapshot.projectTitle}`}
                className="secondary-action compact"
                onClick={() =>
                  handleOpenProjectChannel(
                    selectedPriorityInitiationSnapshot.projectTitle,
                    selectedPriorityInitiationSnapshot.projectChannelId,
                  )
                }
                type="button"
              >
                项目频道
              </button>
            </div>
          </section>
        ) : null}
      </section>
    );
  };

  if (!selectedEntry || !selectedItem || !selectedScore) {
    return (
      <section
        aria-label="项目优先级工作台"
        className="project-priority-workbench empty"
        data-theme={isWorkbenchDark ? 'dark' : undefined}
      >
        <p>当前频道还没有项目立项草案。</p>
        <button onClick={() => handleCreateProject()} type="button">
          新建立项
        </button>
      </section>
    );
  }

  // F6：把只读的「AI 项目组合洞察」升级为跨场景一致的「在讨论区追问 AI」入口。
  // 每个场景都复用它既有的真实 build*Draft + onDraftProject* 下游（与散落各处的一次性按钮同源），
  // 不新增 AI 引擎、也不伪造任何 AI 文本；草稿内容全部来自既有洞察数据与既有 build*Draft 助手。
  // 立项场景没有对应的既有讨论草稿下游，因此显式禁用并给出原因，而非静默 no-op 或编造 AI 回复。
  const focusedAiAssistInsight = focusedAiInsights[0];
  const resolveFocusedAiAssist = (): { disabled: boolean; disabledReason?: string; run?: () => void } => {
    if (!focusedAiAssistInsight) {
      return { disabled: true, disabledReason: '暂无可追问的 AI 洞察。' };
    }

    // 战略拆解/路线图/可行性与总览/优先级同属组合层视角，复用既有的优先级公告草稿下游（真实 handler，无伪造 AI）。
    if (
      activeScenario === 'priority' ||
      activeScenario === 'overview' ||
      activeScenario === 'strategy' ||
      activeScenario === 'roadmap' ||
      activeScenario === 'feasibility'
    ) {
      if (!onDraftProjectPriorityAnnouncement || rankedItems.length === 0) {
        return { disabled: true, disabledReason: '暂无可发布的优先级排序，无法在讨论区追问 AI。' };
      }

      return {
        disabled: false,
        run: () =>
          onDraftProjectPriorityAnnouncement(buildProjectPriorityAnnouncementDraft(rankedItems, selectedModel.label)),
      };
    }

    if (activeScenario === 'handoff') {
      const trackingItemForAssist = selectedTrackingItem ?? projectTrackingItems[0];

      if (!onDraftProjectTrackingSync || !trackingItemForAssist) {
        return { disabled: true, disabledReason: '暂无可跟进的项目，无法在讨论区追问 AI。' };
      }

      return {
        disabled: false,
        run: () =>
          onDraftProjectTrackingSync(
            buildProjectTrackingSyncDraft(
              trackingItemForAssist,
              trackingItemForAssist.effectSummary,
              trackingItemForAssist.effectLink,
              selectedTrackingItem?.id === trackingItemForAssist.id ? selectedTrackingReviewContext : undefined,
            ),
          ),
      };
    }

    // 执行监控叠在项目跟进之上，复用其真实的项目跟进同步草稿下游（同源 handler，无伪造 AI）。
    if (activeScenario === 'monitoring') {
      const trackingItemForAssist =
        projectTrackingItems.find((item) => item.id === selectedProjectId) ?? projectTrackingItems[0];

      if (!onDraftProjectTrackingSync || !trackingItemForAssist) {
        return { disabled: true, disabledReason: '暂无可监控的项目，无法在讨论区追问 AI。' };
      }

      return {
        disabled: false,
        run: () =>
          onDraftProjectTrackingSync(
            buildProjectTrackingSyncDraft(
              trackingItemForAssist,
              trackingItemForAssist.effectSummary,
              trackingItemForAssist.effectLink,
              undefined,
            ),
          ),
      };
    }

    // 数据分析读执行数据、产出效果/偏差/趋势读数，复用同源的项目跟进同步草稿下游（无伪造 AI）。
    if (activeScenario === 'analysis') {
      const trackingItemForAssist =
        projectTrackingItems.find((item) => item.id === selectedProjectId) ?? projectTrackingItems[0];

      if (!onDraftProjectTrackingSync || !trackingItemForAssist) {
        return { disabled: true, disabledReason: '暂无可分析的项目，无法在讨论区追问 AI。' };
      }

      return {
        disabled: false,
        run: () =>
          onDraftProjectTrackingSync(
            buildProjectTrackingSyncDraft(
              trackingItemForAssist,
              trackingItemForAssist.effectSummary,
              trackingItemForAssist.effectLink,
              undefined,
            ),
          ),
      };
    }

    // 迭代从数据分析洞察提炼下一步动作，复用同源的项目跟进同步草稿下游（无伪造 AI）。
    if (activeScenario === 'iteration') {
      const trackingItemForAssist =
        projectTrackingItems.find((item) => item.id === selectedProjectId) ?? projectTrackingItems[0];

      if (!onDraftProjectTrackingSync || !trackingItemForAssist) {
        return { disabled: true, disabledReason: '暂无可迭代的项目，无法在讨论区追问 AI。' };
      }

      return {
        disabled: false,
        run: () =>
          onDraftProjectTrackingSync(
            buildProjectTrackingSyncDraft(
              trackingItemForAssist,
              trackingItemForAssist.effectSummary,
              trackingItemForAssist.effectLink,
              undefined,
            ),
          ),
      };
    }

    if (activeScenario === 'learning') {
      if (!onDraftProjectRetrospectiveNote || !selectedRetrospectiveItem) {
        return { disabled: true, disabledReason: '暂无可复盘的项目，无法在讨论区追问 AI。' };
      }

      return {
        disabled: false,
        run: () => onDraftProjectRetrospectiveNote(buildProjectRetrospectiveNoteDraft(selectedRetrospectiveItem)),
      };
    }

    // intake：立项材料在下方 AI 预审队列内补齐并提交评审，没有独立的讨论区追问下游 → 显式禁用并说明。
    return {
      disabled: true,
      disabledReason: '立项材料在下方预审队列内补齐并提交评审，暂无独立的讨论区追问入口。',
    };
  };
  const focusedAiAssist = resolveFocusedAiAssist();

  return (
    <section
      aria-label="项目优先级工作台"
      className="project-priority-workbench"
      data-theme={isWorkbenchDark ? 'dark' : undefined}
    >
      <div className="project-management-scenario-shell">
        <div className="project-management-summary-strip" aria-label="项目组合摘要">
          <span>项目 {scenarioModel.summary.total}</span>
          <span>可评审 {scenarioModel.summary.readyForReview}</span>
          <span>待修订 {scenarioModel.summary.blockedOrNeedsRevision}</span>
          <span>已批准 {scenarioModel.summary.approved}</span>
          <span>{scenarioModel.summary.resourcePressureLabel}</span>
          <button
            aria-label={isWorkbenchDark ? '切换到浅色主题' : '切换到深色主题'}
            aria-pressed={isWorkbenchDark}
            className="project-management-theme-toggle"
            onClick={handleToggleWorkbenchDark}
            title={isWorkbenchDark ? '切换到浅色主题' : '切换到深色主题'}
            type="button"
          >
            {isWorkbenchDark ? '☀ 浅色' : '☾ 深色'}
          </button>
        </div>
        {/*
          飞轮阶段分组（战略/组合/执行/复盘）只落在主导航侧栏。此处是紧凑的 role="tablist" 等宽网格
          （repeat(5, 1fr) 中 11 个标签自动折行），阶段边界 3/3/4/1 与 5 列网格并不对齐；且在 tablist 中
          插入非 tab 的分组小标题属于可访问性反模式。因此按任务约定保留扁平标签，不在此分组。
        */}
        {showScenarioTabs ? (
          <div aria-label="项目管理场景" className="project-management-scenario-tabs" role="tablist">
            {projectManagementScenarioTabs.map((scenario) => (
              <button
                aria-label={scenario.label}
                aria-selected={activeScenario === scenario.key}
                key={scenario.key}
                onClick={() => handleSelectScenario(scenario.key)}
                role="tab"
                type="button"
              >
                <strong>{scenario.label}</strong>
                <span>{scenario.description}</span>
              </button>
            ))}
          </div>
        ) : null}
        {renderProjectLifecycleSpine()}
        <section
          aria-label="AI 项目组合洞察"
          className={
            isAiInsightsExpanded
              ? 'project-management-ai-insights expanded'
              : 'project-management-ai-insights collapsed'
          }
        >
          <button
            aria-expanded={isAiInsightsExpanded}
            aria-label={isAiInsightsExpanded ? '收起 AI 组合洞察' : '展开 AI 组合洞察'}
            className="project-management-ai-insights-toggle"
            onClick={() => setAiInsightsOverride(!isAiInsightsExpanded)}
            type="button"
          >
            <span aria-hidden="true">{isAiInsightsExpanded ? '▾' : '▸'}</span>
            AI 组合洞察
            {!isAiInsightsExpanded && focusedAiInsights.length > 0 ? (
              <em className="project-management-ai-insights-toggle-count">{focusedAiInsights.length}</em>
            ) : null}
          </button>
          {isAiInsightsExpanded ? (
            <>
              {focusedAiInsights.map((insight) => (
                <article className={`project-management-ai-line ${insight.tone}`} key={insight.id}>
                  <span>{insightToneLabel[insight.tone]}</span>
                  <strong>{insight.title}</strong>
                  <p>{insight.detail}</p>
                </article>
              ))}
              <div className="project-management-ai-assist">
                <button
                  className="secondary-action compact"
                  disabled={focusedAiAssist.disabled}
                  onClick={focusedAiAssist.run}
                  title={focusedAiAssist.disabledReason}
                  type="button"
                >
                  在讨论区追问 AI
                </button>
                {focusedAiAssist.disabled && focusedAiAssist.disabledReason ? (
                  <p className="project-management-ai-assist-reason">{focusedAiAssist.disabledReason}</p>
                ) : null}
              </div>
            </>
          ) : null}
        </section>
      </div>
      <div
        className={
          isReviewDrawerOpen
            ? 'project-priority-layout review-drawer-open'
            : shouldShowProjectInspector && !isPriorityInspectorCollapsed
              ? 'project-priority-layout'
              : 'project-priority-layout scenario-expanded'
        }
      >
        <main className="project-priority-main">
          {activeScenario === 'priority' ? (
            <section aria-label="优先级评审会议工作台" className="project-priority-meeting-workspace">
              <section className="project-priority-panel project-priority-table-panel">
                <div className="project-priority-section-heading">
                  <div>
                    <h3>优先级排序</h3>
                    <p>委员会确认参数后发布排序，其他频道从讨论区接收最新优先级和资源取舍。</p>
                  </div>
                  <div className="project-priority-section-heading-actions">
                    {isPriorityInspectorCollapsed ? (
                      <button
                        className="secondary-action compact"
                        onClick={() => setIsInspectorExpanded(true)}
                        type="button"
                      >
                        展开详情栏
                      </button>
                    ) : null}
                    <button
                      className="primary-action compact"
                      onClick={handlePublishProjectPriorityAnnouncement}
                      type="button"
                    >
                      发布排序
                    </button>
                  </div>
                </div>
                <div className="project-priority-framework-bar" aria-label="评分框架">
                  <label className="project-priority-framework-select">
                    <span>评分框架</span>
                    <select
                      aria-label="选择评分框架"
                      disabled={!onSelectedModelIdChange}
                      onChange={(event) =>
                        onSelectedModelIdChange?.(event.currentTarget.value as ProjectPriorityModelId)
                      }
                      value={selectedModelId}
                    >
                      {projectPriorityModels.map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.label}
                        </option>
                      ))}
                    </select>
                    <small>{getProjectPriorityModel(selectedModelId).formulaLabel}</small>
                  </label>
                  {selectedModelId === 'weighted' ? (
                    <div className="project-priority-weight-editor" aria-label="加权评分权重">
                      {WEIGHTED_MODEL_VALUE_DRIVERS.map((key) => {
                        const field = getProjectPriorityModel('weighted').fields.find((candidate) => candidate.key === key);

                        return (
                          <label className="project-priority-weight-field" key={key}>
                            <span>{field?.label ?? key}</span>
                            <input
                              aria-label={`权重：${field?.label ?? key}`}
                              min={0}
                              onChange={(event) => {
                                const next = Number(event.currentTarget.value);
                                setPriorityWeights((current) => ({
                                  ...current,
                                  [key]: Number.isFinite(next) && next >= 0 ? next : 0,
                                }));
                              }}
                              step={0.5}
                              type="number"
                              value={priorityWeights[key] ?? 1}
                            />
                          </label>
                        );
                      })}
                      <button
                        className="secondary-action compact"
                        onClick={() => setPriorityWeights(defaultProjectPriorityWeights('weighted'))}
                        type="button"
                      >
                        重置权重
                      </button>
                    </div>
                  ) : null}
                </div>
                <div aria-label="优先级排序视图" className="project-priority-sort-switch" role="tablist">
                  {([false, true] as const).map((focus) => (
                    <button
                      aria-selected={priorityFocusView === focus}
                      className={priorityFocusView === focus ? 'active' : undefined}
                      key={String(focus)}
                      onClick={() => setPriorityFocusView(focus)}
                      role="tab"
                      type="button"
                    >
                      {focus ? 'Focus · 现在最该动手' : '排名 · 委员会名次'}
                    </button>
                  ))}
                </div>
                {priorityActiveCalibrationGaps.length > 0 ? (
                  <div aria-label="待校准提示" className="project-priority-calibration-callout" role="note">
                    <span aria-hidden="true" className="project-priority-calibration-callout-icon">
                      ⚖
                    </span>
                    <p>
                      <strong>{priorityActiveCalibrationGaps.length} 项待校准</strong> —{' '}
                      {priorityActiveCalibrationGaps.map((gap, index) => {
                        const delta = Math.round(gap.committeeScore) - Math.round(gap.entry.score.score);

                        return (
                          <Fragment key={gap.entry.item.id}>
                            {index > 0 ? '、' : ''}
                            {gap.entry.item.title}（委员会{delta > 0 ? '上调 +' : '下调 −'}
                            {Math.abs(delta)}）
                          </Fragment>
                        );
                      })}
                      ，AI 与委员会分歧最大，先讨论这几项再发布。
                    </p>
                  </div>
                ) : null}
                <div className="project-priority-table-scroll">
                  <table aria-label="项目优先级表" className="project-priority-table">
                    <thead>
                      <tr>
                        <th>排名</th>
                        <th>项目</th>
                        <th>AI 建议分 ↔ 委员会分</th>
                        <th>校准</th>
                        <th>状态</th>
                        <th>评审</th>
                        <th>直达</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayedRankedItems.length === 0 ? (
                        <tr className="project-priority-empty-row">
                          <td colSpan={7}>当前阶段没有匹配的项目，清除过滤后可查看全部排序。</td>
                        </tr>
                      ) : null}
                      {displayedRankedItems.map((entry) => {
                        const isPacketExpanded = expandedPriorityPacketProjectId === entry.item.id;
                        const initiationSnapshot = findInitiationSnapshotForPriorityItem(entry.item);
                        const committeeScore = getCommitteeScore(entry);
                        // A · 分歧决策台：委员会分与 AI 分之差（用与对比条同一口径的四舍五入值，避免 769−754 显示为 15.1）
                        // + 是否为分歧最大项（行内标红、行首讨论）。
                        const calibrationDelta = Math.round(committeeScore) - Math.round(entry.score.score);
                        const isCalibrationGap = priorityCalibrationGapIds.has(entry.item.id);
                        // F4：解析出的项目频道 handle，作为「此行 = 侧栏该频道」的身份线索。
                        const projectChannelHandle = resolveProjectChannelHandle(entry.item);
                        const rowClassName = [
                          entry.item.id === selectedItem.id ? 'selected' : '',
                          isCalibrationGap ? 'diverge' : '',
                        ]
                          .filter(Boolean)
                          .join(' ');

                        return (
                          <Fragment key={entry.item.id}>
                            <tr
                              className={rowClassName || undefined}
                              onClick={() => togglePriorityPacket(entry.item.id)}
                            >
                              <td className="project-priority-rank-cell">
                                <button
                                  aria-expanded={isPacketExpanded}
                                  aria-label={`展开决策包：${entry.item.title}`}
                                  className="project-priority-packet-toggle"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    togglePriorityPacket(entry.item.id);
                                  }}
                                  type="button"
                                >
                                  <span aria-hidden="true">{isPacketExpanded ? '▾' : '▸'}</span>#{entry.rank}
                                </button>
                              </td>
                              <td>
                                <button
                                  aria-label={`选择项目：${entry.item.title}`}
                                  onClick={() => selectProject(entry.item.id)}
                                  type="button"
                                >
                                  <strong>{entry.item.title}</strong>
                                  {entry.item.projectTypes && entry.item.projectTypes.length > 0 ? (
                                    <span className="project-priority-project-types">
                                      {entry.item.projectTypes.map((projectType) => (
                                        <em key={projectType}>{projectType}</em>
                                      ))}
                                    </span>
                                  ) : null}
                                  <small>{entry.item.owner}</small>
                                  {projectChannelHandle ? (
                                    <small
                                      className="project-priority-channel-handle"
                                      title={`项目频道：# ${projectChannelHandle}`}
                                    >
                                      {`# ${projectChannelHandle}`}
                                    </small>
                                  ) : null}
                                  <small className="project-priority-rice-line">
                                    {formatEvaluationBreakdown(entry.item, selectedModelId)}
                                  </small>
                                </button>
                              </td>
                              <td className="project-priority-compare-cell">
                                <span className="project-priority-compare" aria-hidden="true">
                                  <span className="project-priority-compare-row ai">
                                    <em>AI</em>
                                    <i>
                                      <b style={{ width: `${(entry.score.score / priorityCompareMaxScore) * 100}%` }} />
                                    </i>
                                    <strong>{formatScore(entry.score.score)}</strong>
                                  </span>
                                  <span className="project-priority-compare-row committee">
                                    <em>委员会</em>
                                    <i>
                                      <b style={{ width: `${(committeeScore / priorityCompareMaxScore) * 100}%` }} />
                                    </i>
                                    <strong>{formatScore(committeeScore)}</strong>
                                  </span>
                                </span>
                                <span className="sr-only">
                                  AI 建议分 {formatScore(entry.score.score)}，委员会分 {formatScore(committeeScore)}
                                </span>
                              </td>
                              <td className="project-priority-calibration-cell">
                                <span
                                  aria-label={`校准分差：${calibrationDelta > 0 ? '委员会上调' : calibrationDelta < 0 ? '委员会下调' : '一致'} ${Math.abs(calibrationDelta)}`}
                                  className={`project-priority-delta ${calibrationDelta > 0 ? 'up' : calibrationDelta < 0 ? 'down' : 'flat'}`}
                                >
                                  {calibrationDelta > 0 ? '+' : calibrationDelta < 0 ? '−' : '±'}
                                  {Math.abs(calibrationDelta)}
                                </span>
                              </td>
                              <td>{statusLabelByStatus[entry.item.status]}</td>
                              <td>
                                <span className={`project-priority-review-pill ${entry.review.status}`}>
                                  {reviewLabelByStatus[entry.review.status]}
                                </span>
                              </td>
                              <td className="project-priority-quick-links">
                                <button
                                  aria-label={`从排序表打开 BRD：${entry.item.title}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleOpenProjectChannel(entry.item.title, entry.item.channelId, 'canvas');
                                  }}
                                  type="button"
                                >
                                  BRD
                                </button>
                                <button
                                  aria-label={`从排序表进入评审讨论：${entry.item.title}`}
                                  disabled={!initiationSnapshot}
                                  onClick={(event) => {
                                    event.stopPropagation();

                                    if (initiationSnapshot) {
                                      handleOpenPriorityReviewDrawer(entry);
                                    }
                                  }}
                                  title={initiationSnapshot ? undefined : '暂无立项评审线程，先在项目频道提交立项。'}
                                  type="button"
                                >
                                  评审
                                </button>
                                <button
                                  aria-label={`从排序表打开项目频道：${entry.item.title}`}
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleOpenProjectChannel(entry.item.title, entry.item.channelId, 'discussion');
                                  }}
                                  type="button"
                                >
                                  频道
                                </button>
                              </td>
                            </tr>
                            {isPacketExpanded ? (
                              <tr className="project-priority-packet-row">
                                <td colSpan={7}>
                                  <section
                                    aria-label={`决策包：${entry.item.title}`}
                                    className="project-priority-inline-packet"
                                  >
                                    <div className="project-priority-inline-packet-grid">
                                      <div className="project-priority-inline-packet-block">
                                        <h4>{selectedModel.shortLabel} 明细</h4>
                                        <dl>
                                          {entry.score.breakdown.map((part) => (
                                            <div key={part.label}>
                                              <dt>{part.label}</dt>
                                              <dd>{formatEvaluationValue(part.value)}</dd>
                                            </div>
                                          ))}
                                          <div>
                                            <dt>AI 建议分</dt>
                                            <dd>{formatScore(entry.score.score)}</dd>
                                          </div>
                                          <div>
                                            <dt>委员会分</dt>
                                            <dd>{formatScore(committeeScore)}</dd>
                                          </div>
                                          <div>
                                            <dt>分差</dt>
                                            <dd>{formatScore(Math.abs(committeeScore - entry.score.score))}</dd>
                                          </div>
                                        </dl>
                                      </div>
                                      <div className="project-priority-inline-packet-block">
                                        <h4>负责人 / 风险</h4>
                                        <p>负责人：{entry.item.owner}</p>
                                        {entry.item.risks && entry.item.risks.length > 0 ? (
                                          <ul>
                                            {entry.item.risks.slice(0, 3).map((risk) => (
                                              <li key={risk}>{risk}</li>
                                            ))}
                                          </ul>
                                        ) : (
                                          <p>暂无已登记风险，会中确认是否遗漏交付约束。</p>
                                        )}
                                      </div>
                                      <div className="project-priority-inline-packet-block">
                                        <h4>下一步</h4>
                                        <p>{entry.review.nextAction}</p>
                                        <p>
                                          {initiationSnapshot
                                            ? `BRD：${initiationSnapshot.brdDocumentId} v${initiationSnapshot.brdVersion}`
                                            : 'BRD 快照未提交，先在项目频道完善立项材料。'}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="project-priority-inline-packet-actions">
                                      <button
                                        aria-label={`从决策包打开 BRD：${entry.item.title}`}
                                        onClick={() =>
                                          handleOpenProjectChannel(entry.item.title, entry.item.channelId, 'canvas')
                                        }
                                        type="button"
                                      >
                                        打开 BRD
                                      </button>
                                      <button
                                        aria-label={`从决策包进入评审讨论：${entry.item.title}`}
                                        disabled={!initiationSnapshot}
                                        onClick={() => {
                                          if (initiationSnapshot) {
                                            handleOpenPriorityReviewDrawer(entry);
                                          }
                                        }}
                                        title={
                                          initiationSnapshot ? undefined : '暂无立项评审线程，先在项目频道提交立项。'
                                        }
                                        type="button"
                                      >
                                        评审讨论
                                      </button>
                                      <button
                                        aria-label={`从决策包打开项目频道：${entry.item.title}`}
                                        onClick={() =>
                                          handleOpenProjectChannel(entry.item.title, entry.item.channelId, 'discussion')
                                        }
                                        type="button"
                                      >
                                        项目频道
                                      </button>
                                    </div>
                                  </section>
                                </td>
                              </tr>
                            ) : null}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {renderPriorityMeetingGroup({
                  content: (
                    <section aria-label="委员会校准分歧" className="project-priority-calibration-queue">
                      <div className="project-priority-calibration-queue-list">
                        {priorityCalibrationGaps.map(({ committeeScore, difference, entry }) => (
                          <article aria-label={`校准分歧：${entry.item.title}`} key={entry.item.id}>
                            <div>
                              <h4>{entry.item.title}</h4>
                              <span>{reviewLabelByStatus[entry.review.status]}</span>
                            </div>
                            <dl>
                              <div>
                                <dt>AI</dt>
                                <dd>{formatScore(entry.score.score)}</dd>
                              </div>
                              <div>
                                <dt>委员会</dt>
                                <dd>{formatScore(committeeScore)}</dd>
                              </div>
                              <div>
                                <dt>差异</dt>
                                <dd>{formatScore(difference)}</dd>
                              </div>
                            </dl>
                            <button
                              aria-label={`讨论校准分歧：${entry.item.title}`}
                              className="secondary-action compact"
                              onClick={() => selectProject(entry.item.id)}
                              type="button"
                            >
                              讨论校准
                            </button>
                          </article>
                        ))}
                      </div>
                    </section>
                  ),
                  count: priorityCalibrationGaps.length,
                  groupKey: 'calibration',
                  label: '校准分歧',
                  summary: '优先讨论 AI 建议分和委员会分差异最大的项目。',
                })}
                {renderPriorityMeetingGroup({
                  content: (
                    <section aria-label="优先级发布向导" className="project-priority-publish-guide">
                      <ol>
                        {['排序校准', '生成公告', '同步项目频道', '回执确认', 'PMO 协调'].map((step, index) => (
                          <li key={step}>
                            <span>{index + 1}</span>
                            <strong>{step}</strong>
                          </li>
                        ))}
                      </ol>
                      <button
                        aria-label="发布项目优先级公告"
                        className="primary-action compact"
                        onClick={handlePublishProjectPriorityAnnouncement}
                        type="button"
                      >
                        发布项目优先级公告
                      </button>
                    </section>
                  ),
                  count: rankedItems.length,
                  groupKey: 'publish',
                  label: '发布闭环',
                  summary: '发布后由项目频道用讨论区回执确认资源承诺。',
                })}
                {priorityPublishHistory.length > 0
                  ? renderPriorityMeetingGroup({
                      content: (
                        <section aria-label="优先级发布回看" className="project-priority-publish-history">
                          <div>
                            <span>最近发布</span>
                            <strong>{priorityPublishHistory[0]?.modelLabel}</strong>
                            <small>{priorityPublishHistory[0]?.projectCount} 个项目</small>
                            <span>等待频道回执</span>
                            <button
                              className="secondary-action compact"
                              onClick={() => {
                                setUncontrolledActiveScenario('handoff');
                                onScenarioChange?.('handoff');
                              }}
                              type="button"
                            >
                              查看频道回执
                            </button>
                          </div>
                          <article>
                            <span>{priorityPublishHistory[0]?.sourceLabel}</span>
                            <p>{priorityPublishHistory[0]?.body.split('\n').slice(0, 4).join(' ')}</p>
                          </article>
                        </section>
                      ),
                      count: priorityPublishHistory.length,
                      groupKey: 'history',
                      label: '发布回看',
                      summary: '回看最近一次发布的公告内容和回执状态。',
                    })
                  : null}
                <button
                  aria-label="新建立项"
                  className="project-priority-create-fab"
                  onClick={() => handleCreateProject()}
                  type="button"
                >
                  + 新建立项
                </button>
              </section>

              <section aria-label="项目优先级矩阵" className="project-priority-panel project-priority-matrix-panel">
                <div className="project-priority-section-heading">
                  <div>
                    <h3>四象限判断图（价值 × 成本）</h3>
                    <p>纵轴价值、横轴成本；象限底色提示决策取向，虚线为可调阈值；点击落点打开右侧详情。</p>
                  </div>
                </div>
                <ProjectQuadrantChart
                  model={projectQuadrantChartModel}
                  onSelectProject={selectProject}
                  selectedProjectId={selectedItem.id}
                />
              </section>
            </section>
          ) : (
            renderScenarioPanel()
          )}
        </main>

        {isReviewDrawerOpen ? (
          renderPriorityReviewVoteDrawer()
        ) : shouldShowProjectInspector && !isPriorityInspectorCollapsed ? (
          <aside aria-label="项目优先级详情" className="project-priority-inspector">
            {activeScenario === 'priority' ? (
              <div className="project-priority-inspector-toolbar">
                <button
                  aria-label="收起项目详情栏"
                  className="project-priority-inspector-collapse"
                  onClick={() => setIsInspectorExpanded(false)}
                  type="button"
                >
                  收起 ⇥
                </button>
              </div>
            ) : null}
            <div aria-label="项目详情分区" className="project-priority-inspector-tabs" role="tablist">
              {visibleProjectInspectorSections.map((section) => (
                <button
                  aria-label={section.label}
                  aria-selected={activeInspectorSection === section.key}
                  key={section.key}
                  onClick={() => setActiveInspectorSection(section.key)}
                  role="tab"
                  type="button"
                >
                  {section.label}
                </button>
              ))}
            </div>
            {renderInspectorSection()}
          </aside>
        ) : null}
      </div>
      {isProjectManagementChannel ? null : renderBusinessPlanWindow()}
    </section>
  );
}
