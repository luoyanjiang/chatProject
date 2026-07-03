import { useMemo, useState, type CSSProperties, type ChangeEvent } from 'react';
import {
  buildProjectInitiationBrief,
  buildProjectManagementScenarioModel,
  calculateProjectPriorityScore,
  createDemoProjectPriorityItems,
  deriveProjectPriorityMatrixPoints,
  getProjectPriorityModel,
  projectManagementScenarioTabs,
  rankProjectPriorityItems,
  reviewProjectInitiationBrief,
  updateProjectPriorityItem,
  type ProjectInitiationBriefSection,
  type ProjectInitiationBriefSectionKey,
  type ProjectManagementAiInsight,
  type ProjectManagementScenarioKey,
  type ProjectPriorityFieldDefinition,
  type ProjectPriorityFieldKey,
  type ProjectPriorityItem,
  type ProjectPriorityModelId,
  type ProjectPriorityProjectTypeLabel,
  type ProjectPriorityReview,
  type ProjectPriorityReviewStatus,
  type ProjectPriorityScore,
} from '../domain/projectPriority';
import {
  buildProjectOverview,
  calculateRequirementCompletion,
  getProjectRequirementListSourceRef,
  type ProjectChannelStage,
  type ProjectInitiationSnapshot,
  type ProjectOverviewInput,
  type ProjectPriorityGrade,
  type ProjectResourcePressure,
  type ProjectRiskLevel,
} from '../domain/projectChannelGovernance';
import { buildProjectManagementActionPackets } from '../domain/projectManagementActionPackets';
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
import {
  buildProjectManagementLifecycleProjection,
  type ProjectManagementLifecycleProjectFact,
} from '../domain/projectManagementLifecycleProjection';
import { buildProjectManagementOperationalExport } from '../domain/projectManagementOperationalExport';
import type { ProjectLifecycleStage } from '../domain/projectLifecycleEvents';
import type { ChannelList, ChannelListItem, ChannelMessage, ProjectManagementTargetSystem } from '../domain/types';
import { ProjectRetrospectiveAcceptanceQueueBoard } from './project-management/ProjectRetrospectiveAcceptanceQueueBoard';
import { buildProjectRetrospectiveAcceptanceQueue } from './projectRetrospectiveAcceptanceQueueModel';
import { buildProjectRetrospectiveLearningImpactPacket } from './projectRetrospectiveLearningImpactPacketModel';
import {
  buildProjectTrackingDeliveryExecutionPacket,
  type ProjectTrackingNextAction,
  type ProjectTrackingReviewContext,
} from './projectTrackingDeliveryExecutionPacketModel';
import { ProjectExecutionWorkbench } from './project-management/ProjectExecutionWorkbench';
import { ProjectAutomationCenter } from './project-management/ProjectAutomationCenter';
import { ProjectExternalMappingPanel } from './project-management/ProjectExternalMappingPanel';
import { ProjectGovernanceCadenceBoard } from './project-management/ProjectGovernanceCadenceBoard';
import { ProjectCommitteeMeetingBoard } from './project-management/ProjectCommitteeMeetingBoard';
import { ProjectCommitteeFollowThroughBoard } from './project-management/ProjectCommitteeFollowThroughBoard';
import { ProjectCommitteeActionReceiptBoard } from './project-management/ProjectCommitteeActionReceiptBoard';
import { ProjectCommitteeEscalationPlanBoard } from './project-management/ProjectCommitteeEscalationPlanBoard';
import { ProjectCommitteeClosureEvidenceBoard } from './project-management/ProjectCommitteeClosureEvidenceBoard';
import { buildProjectExecutionModel, type ProjectExecutionWorkItem } from '../domain/projectExecutionModel';
import {
  buildProjectResourceCapacityModel,
  type ProjectResourceAllocation,
} from '../domain/projectResourceCapacity';
import { ProjectResourcePlanner } from './project-management/ProjectResourcePlanner';
import {
  buildProjectManagementSavedViews,
  type ProjectManagementSavedView,
} from '../domain/projectManagementSavedViews';
import { ProjectSavedViewBar } from './project-management/ProjectSavedViewBar';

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
  onOpenProjectChannel?: (channelId: string) => void;
  onRecordSubmittedInitiationDecision?: (
    snapshot: ProjectInitiationSnapshot,
    decision: 'approved' | 'revision_requested',
  ) => void;
  submittedInitiationReviewSignals?: Record<string, ProjectInitiationReviewDiscussionSignal>;
  onUpsertSubmittedInitiation?: (snapshot: ProjectInitiationSnapshot) => void;
  projectChannelListItems?: ChannelListItem[];
  projectChannelLists?: ChannelList[];
  selectedModelId: ProjectPriorityModelId;
  submittedInitiations?: ProjectInitiationSnapshot[];
  activeScenario?: ProjectManagementScenarioKey;
  showScenarioTabs?: boolean;
  onScenarioChange?: (scenario: ProjectManagementScenarioKey) => void;
}

const statusLabelByStatus: Record<ProjectPriorityItem['status'], string> = {
  approved: '已批准',
  deferred: '暂缓',
  draft: '草稿',
  submitted: '已提交',
};

const reviewLabelByStatus: Record<ProjectPriorityReviewStatus, string> = {
  blocked: '阻塞',
  needs_review: '需修订',
  ready: '就绪',
};

const projectStageLabelByStage: Record<ProjectChannelStage, string> = {
  brd_drafting: 'BRD 编写',
  closed: '已关闭',
  discussion: '讨论中',
  executing: '执行中',
  initiation_approved: '已立项',
  paused: '暂停',
  prioritized: '已排序',
  priority_review: '优先级评审',
  retrospective: '复盘',
  revision_requested: '退回修订',
  submitted_for_initiation: '已提交立项',
  under_committee_review: '委员会评审',
};

const projectRiskLabelByLevel: Record<ProjectRiskLevel, string> = {
  critical: '关键风险',
  normal: '正常',
  warning: '需关注',
};

const projectResourcePressureLabelByLevel: Record<ProjectResourcePressure, string> = {
  high: '高压力',
  low: '低压力',
  medium: '中压力',
};

const projectLifecycleStageLabelByStage: Record<ProjectLifecycleStage, string> = {
  approved: '立项通过',
  archived: '复盘归档',
  draft: '草稿',
  prioritized: '已发布优先级',
  rejected: '立项退回',
  retrospective: '复盘中',
  submitted: '已提交立项',
  tracking: '项目跟进',
  under_review: '评审中',
};

const projectManagementLifecycleProjectionNow = '2026-07-02T12:00:00.000Z';
const projectManagementCommitteeReceiptCheckNow = '2026-07-03T02:30:00.000Z';

const projectStatusDistributionPalette = ['#0b5cad', '#475569', '#d97706', '#2563eb', '#16a34a', '#9333ea'];

type ProjectInspectorSectionKey = 'overview' | 'score' | 'charter' | 'ai' | 'decision' | 'handoff';
type ProjectTrackingViewFilter = 'all' | 'externalJira' | 'highRisk' | 'internalList' | 'needsEffect';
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

export interface ProjectInitiationReviewDiscussionSignal {
  leadingVoteOptionLabel?: string;
  messageId: string;
  totalVotes: number;
  voteOptions?: Array<{
    label: string;
    votes: number;
  }>;
}

type ProjectInitiationReviewVoteDecision = 'approval' | 'revision' | 'tie' | 'unknown';

type ProjectPriorityPublishHistoryItem = {
  body: string;
  id: string;
  modelLabel: string;
  projectCount: number;
  sourceLabel: string;
};

type ProjectInitiationSnapshotReviewStatus =
  | 'approved'
  | 'revision_requested'
  | 'submitted'
  | 'under_review'
  | 'waiting_votes';
type ProjectLifecycleStep = {
  description: string;
  label: string;
  scenario: ProjectManagementScenarioKey;
};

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

type ProjectPriorityDecisionPacketGroup = {
  items: Array<{
    detail: string;
    label: string;
    value: string;
  }>;
  label: string;
  onAction: () => void;
  summary: string;
  tone: 'critical' | 'info' | 'success' | 'warning';
};

const projectInspectorSections: Array<{ key: ProjectInspectorSectionKey; label: string }> = [
  { key: 'overview', label: '概览' },
  { key: 'score', label: '评分' },
  { key: 'charter', label: '立项书' },
  { key: 'ai', label: 'AI评审' },
  { key: 'decision', label: '决策' },
  { key: 'handoff', label: '交接' },
];

const insightToneLabel: Record<ProjectManagementAiInsight['tone'], string> = {
  info: '提示',
  success: '就绪',
  warning: '需关注',
};

const aiInsightStagesByScenario: Record<ProjectManagementScenarioKey, ProjectManagementAiInsight['stage'][]> = {
  decision: ['decision'],
  handoff: ['handoff'],
  intake: ['intake'],
  learning: ['learning'],
  overview: ['portfolio'],
  priority: ['portfolio'],
};

const activeLifecycleLabelByScenario: Record<ProjectManagementScenarioKey, string> = {
  decision: '立项评审',
  handoff: '项目跟进',
  intake: '立项评审',
  learning: '结项复盘',
  overview: '项目总览',
  priority: '优先级排序',
};

const projectLifecycleSteps: ProjectLifecycleStep[] = [
  { description: '组织层扫描所有项目状态', label: '项目总览', scenario: 'overview' },
  { description: '机会来自领域频道讨论', label: '领域讨论', scenario: 'overview' },
  { description: 'BRD 在项目频道 Canvas 完成', label: 'BRD Canvas', scenario: 'intake' },
  { description: '评委在讨论区评论和投票', label: '立项评审', scenario: 'intake' },
  { description: '委员会校准参数并排序', label: '优先级排序', scenario: 'priority' },
  { description: '跟踪需求、风险和效果', label: '项目跟进', scenario: 'handoff' },
  { description: '结项后沉淀经验和假设', label: '结项复盘', scenario: 'learning' },
];

const initiationSnapshotReviewStatusLabel: Record<ProjectInitiationSnapshotReviewStatus, string> = {
  approved: '已进入优先级排序池',
  revision_requested: '已驳回修改',
  submitted: '已提交立项申请',
  under_review: '讨论区评审中',
  waiting_votes: '等待评委投票',
};

const approvalVoteOptionLabels = new Set(['通过', '有条件通过']);
const revisionVoteOptionLabels = new Set(['退回修改', '不通过']);

const statusByInitiationSnapshotStatus: Record<ProjectInitiationSnapshot['status'], ProjectInitiationSnapshotReviewStatus> = {
  approved_for_priority: 'approved',
  rejected: 'revision_requested',
  revision_requested: 'revision_requested',
  submitted: 'submitted',
  under_review: 'under_review',
};
const projectInitiationDecisionConfirmationPollTitle = '立项结论确认';

const getInitiationSnapshotReviewStatus = (
  snapshot: ProjectInitiationSnapshot,
  reviewStatusBySnapshotId: Record<string, ProjectInitiationSnapshotReviewStatus>,
  reviewSignalsBySnapshotId: Record<string, ProjectInitiationReviewDiscussionSignal>,
) => {
  const statusFromSnapshot = statusByInitiationSnapshotStatus[snapshot.status];

  if (statusFromSnapshot === 'approved') {
    return statusFromSnapshot;
  }

  const localStatus = reviewStatusBySnapshotId[snapshot.id] ?? statusFromSnapshot;

  if (localStatus === 'approved' || localStatus === 'revision_requested') {
    return localStatus;
  }

  const reviewSignal = reviewSignalsBySnapshotId[snapshot.id];

  if (!reviewSignal) {
    return 'submitted';
  }

  return reviewSignal.totalVotes > 0 ? 'under_review' : 'waiting_votes';
};

const getSnapshotStatusFromReviewStatus = (
  reviewStatus: ProjectInitiationSnapshotReviewStatus,
): ProjectInitiationSnapshot['status'] => {
  if (reviewStatus === 'approved') {
    return 'approved_for_priority';
  }

  if (reviewStatus === 'revision_requested') {
    return 'revision_requested';
  }

  if (reviewStatus === 'under_review') {
    return 'under_review';
  }

  return 'submitted';
};

const getReviewVoteDecision = (
  reviewSignal?: ProjectInitiationReviewDiscussionSignal,
): {
  kind: ProjectInitiationReviewVoteDecision;
  summary?: string;
} => {
  if (!reviewSignal || reviewSignal.totalVotes === 0) {
    return { kind: 'unknown' };
  }

  const votedOptions = (reviewSignal.voteOptions ?? []).filter((option) => option.votes > 0);

  if (votedOptions.length === 0) {
    return { kind: 'unknown' };
  }

  const sortedOptions = [...votedOptions].sort((left, right) => right.votes - left.votes);
  const leadingOption = sortedOptions.find((option) => option.label === reviewSignal.leadingVoteOptionLabel) ?? sortedOptions[0];
  const nextOption = sortedOptions.find((option) => option.label !== leadingOption.label);

  if (nextOption && nextOption.votes === leadingOption.votes) {
    return {
      kind: 'tie',
      summary: `投票：${leadingOption.votes} 票并列，需继续讨论`,
    };
  }

  const summary = `投票：${leadingOption.label} ${leadingOption.votes} 票领先`;

  if (approvalVoteOptionLabels.has(leadingOption.label)) {
    return { kind: 'approval', summary };
  }

  if (revisionVoteOptionLabels.has(leadingOption.label)) {
    return { kind: 'revision', summary };
  }

  return { kind: 'unknown', summary };
};

const formatReviewVoteSummary = (reviewSignal?: ProjectInitiationReviewDiscussionSignal) => {
  const voteDecision = getReviewVoteDecision(reviewSignal);

  if (!voteDecision.summary) {
    return '投票摘要：暂无投票';
  }

  return voteDecision.summary.replace(/^投票：/, '投票摘要：');
};

const buildReviewDiscussionFollowUp = (reviewSignal?: ProjectInitiationReviewDiscussionSignal) => {
  const voteDecision = getReviewVoteDecision(reviewSignal);

  if (voteDecision.kind === 'tie') {
    return '待追问：投票分歧仍未收敛，请评委在讨论区说明通过条件、资源边界和退回问题。';
  }

  if (voteDecision.kind === 'revision') {
    return '待追问：把退回原因转成项目频道可执行的补证据、改目标和调里程碑任务。';
  }

  if (voteDecision.kind === 'approval') {
    return '待追问：确认有条件通过项、资源承诺、里程碑风险和项目频道回写责任人。';
  }

  return '待追问：请评委先在讨论区完成单选投票，并补充关键意见。';
};

const buildReviewDiscussionMissingReviewerLabel = (
  snapshot: ProjectInitiationSnapshot,
  reviewSignal?: ProjectInitiationReviewDiscussionSignal,
) => {
  const missingReviewerCount = Math.max(0, snapshot.committeeReviewerIds.length - (reviewSignal?.totalVotes ?? 0));

  return `未投票 ${missingReviewerCount}`;
};

const getInitiationSnapshotSortValue = (snapshot: ProjectInitiationSnapshot) => {
  const submittedAtValue = Date.parse(snapshot.submittedAt);

  return Number.isFinite(submittedAtValue) ? submittedAtValue : 0;
};

const getInitiationVersionChainStatusLabel = (
  status: ProjectInitiationSnapshotReviewStatus,
  entryIndex: number,
) => {
  if (status === 'revision_requested') {
    return '退回';
  }

  if (status === 'approved') {
    return '通过';
  }

  if (entryIndex > 0 && (status === 'submitted' || status === 'under_review' || status === 'waiting_votes')) {
    return '再审';
  }

  if (status === 'under_review' || status === 'waiting_votes') {
    return '评审中';
  }

  return '提交';
};

const buildInitiationVersionChain = (
  snapshot: ProjectInitiationSnapshot,
  snapshots: ProjectInitiationSnapshot[],
  reviewStatusBySnapshotId: Record<string, ProjectInitiationSnapshotReviewStatus>,
  reviewSignalsBySnapshotId: Record<string, ProjectInitiationReviewDiscussionSignal>,
) => {
  const chain = snapshots
    .filter(
      (candidate) =>
        candidate.projectChannelId === snapshot.projectChannelId || candidate.projectTitle === snapshot.projectTitle,
    )
    .sort((left, right) => left.brdVersion - right.brdVersion || getInitiationSnapshotSortValue(left) - getInitiationSnapshotSortValue(right))
    .map((entry, index) => ({
      auditId: entry.auditId,
      id: entry.id,
      label: `v${entry.brdVersion} ${getInitiationVersionChainStatusLabel(
        getInitiationSnapshotReviewStatus(entry, reviewStatusBySnapshotId, reviewSignalsBySnapshotId),
        index,
      )}`,
      submittedAt: entry.submittedAt.slice(0, 10),
      version: entry.brdVersion,
    }));

  if (chain.length <= 1) {
    return undefined;
  }

  const returnedEntry = chain.find((entry) => entry.label.includes('退回')) ?? chain[0];
  const latestEntry = chain[chain.length - 1];
  const summary = latestEntry.label.includes('再审')
    ? `BRD v${returnedEntry.version} 退回后，v${latestEntry.version} 已重新进入评审线程。`
    : `BRD v${returnedEntry.version} 退回后，最新版本为 v${latestEntry.version}。`;

  return {
    entries: chain,
    summary,
  };
};

const priorityProjectTypeByInitiationType: Record<ProjectInitiationSnapshot['projectType'], ProjectPriorityProjectTypeLabel> = {
  ai_automation: 'AI自动化',
  compliance: '合规',
  data: '基建',
  infrastructure: '基建',
  operations: '规模',
  partner_customer: '规模',
  scale_growth: '规模',
  user_experience: 'UE',
};

const initiationProjectTypeByPriorityLabel: Record<
  ProjectPriorityProjectTypeLabel,
  ProjectInitiationSnapshot['projectType']
> = {
  AI自动化: 'ai_automation',
  UE: 'user_experience',
  合规: 'compliance',
  基建: 'infrastructure',
  规模: 'scale_growth',
};

const projectChannelIdByTitle: Record<string, string> = {
  C2C专项: 'channel-project-c2c',
  DCN: 'channel-project-dcn',
  加盟商专项: 'channel-franchise',
  品类动效: 'channel-project-category-motion',
  经销模式专项: 'channel-dealer-model',
  自营收车: 'channel-project-owned-cars',
  门店销售: 'channel-store-sales',
};

const formatScore = (score: number) =>
  new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: score >= 100 ? 0 : 1,
  }).format(score);

const formatInputValue = (value: number | undefined) => (typeof value === 'number' && Number.isFinite(value) ? value : '');

const formatEvaluationValue = (value: number) =>
  new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: value > 0 && value < 1 ? 2 : 1,
  }).format(value);

const formatEvaluationBreakdown = (item: ProjectPriorityItem, modelId: ProjectPriorityModelId) =>
  calculateProjectPriorityScore(item, modelId)
    .breakdown.map((part) => `${part.label} ${formatEvaluationValue(part.value)}`)
    .join(' · ');

const getCommitteeScore = (entry: { review: ProjectPriorityReview; score: ProjectPriorityScore }) => {
  const multiplierByStatus: Record<ProjectPriorityReviewStatus, number> = {
    blocked: 0.92,
    needs_review: 0.96,
    ready: 1.02,
  };

  return entry.score.score * multiplierByStatus[entry.review.status];
};

const formatCommitteeScore = (entry: { review: ProjectPriorityReview; score: ProjectPriorityScore }) =>
  formatScore(getCommitteeScore(entry));

const clampNumericFieldValue = (value: number, field: ProjectPriorityFieldDefinition) => {
  const minValue = typeof field.min === 'number' ? field.min : Number.NEGATIVE_INFINITY;
  const maxValue = typeof field.max === 'number' ? field.max : Number.POSITIVE_INFINITY;

  return Math.min(maxValue, Math.max(minValue, value));
};

const roundCommitteeValue = (value: number) => Math.round(value * 100) / 100;

const getCommitteeCalibrationValue = (field: ProjectPriorityFieldDefinition, currentValue: number | undefined) => {
  const safeCurrentValue = typeof currentValue === 'number' && Number.isFinite(currentValue) ? currentValue : field.min ?? 0;
  const deltaByField: Partial<Record<ProjectPriorityFieldKey, number>> = {
    businessValue: 8,
    confidence: 0.08,
    effort: -0.4,
    expectedBenefit: 8,
    impact: 0.7,
    implementationCost: -3,
    jobSize: -0.5,
    reach: 120,
    riskReduction: 5,
    strategicAlignment: 0.6,
    timeCriticality: 5,
  };

  return roundCommitteeValue(clampNumericFieldValue(safeCurrentValue + (deltaByField[field.key] ?? 0), field));
};

const getMatrixPointEdgeClass = (xPercent: number) => {
  if (xPercent >= 78) {
    return 'edge-right';
  }

  if (xPercent <= 22) {
    return 'edge-left';
  }

  return '';
};

const getDefaultInputsForModel = (modelId: ProjectPriorityModelId): ProjectPriorityItem['inputs'] => {
  if (modelId === 'wsjf') {
    return {
      businessValue: 40,
      jobSize: 5,
      riskReduction: 20,
      timeCriticality: 20,
    };
  }

  if (modelId === 'cost_benefit') {
    return {
      confidence: 0.7,
      expectedBenefit: 50,
      implementationCost: 30,
      strategicAlignment: 30,
    };
  }

  return {
    confidence: 0.7,
    effort: 3,
    impact: 1,
    reach: 100,
  };
};

const createPriorityItemFromInitiationSnapshot = (
  snapshot: ProjectInitiationSnapshot,
  modelId: ProjectPriorityModelId,
): ProjectPriorityItem => ({
  assumptions: ['项目管理委员会已通过立项评审，等待统一优先级定级。'],
  channelId: snapshot.projectChannelId,
  completionCriteria: '根据 BRD 快照、里程碑和委员会评审意见确认完成标准。',
  currentDataAnalysis: '来自项目频道 BRD 快照，待在优先级评审中校准数据基线。',
  evidenceRefs: [...snapshot.evidenceRefs],
  expectedOutcome: '进入项目优先级排序池，等待资源和 S/A/B/C 分级决策。',
  goal: '完成项目价值评估、资源取舍和优先级排序。',
  id: `project-priority-${snapshot.projectChannelId}`,
  implementationStrategy: '由项目频道继续完善 BRD，项目管理委员会负责价值判断和优先级决策。',
  inputs: getDefaultInputsForModel(modelId),
  marketOpportunity: '项目频道已提交立项申请，市场机会和业务证据以 BRD 快照为准。',
  modelId,
  owner: snapshot.ownerId,
  problem: '已通过立项评审，需要进入统一项目优先级模型比较。',
  projectTypes: [priorityProjectTypeByInitiationType[snapshot.projectType]],
  risks: ['优先级模型参数仍需委员会校准。', '资源估算需要与执行团队复核。'],
  scope: '以项目频道 BRD 快照和提交元数据为范围边界。',
  status: 'approved',
  strategicTarget: '项目管理委员会已批准进入优先级排序池。',
  targetUsers: snapshot.involvedDomainIds.join('、') || '相关业务领域',
  title: snapshot.projectTitle,
  userResearch: '来自项目频道讨论、BRD 和证据引用，后续继续补充用户访谈材料。',
});

const createInitiationSnapshotFromPriorityItem = (
  item: ProjectPriorityItem,
  milestones: string[] = [],
): ProjectInitiationSnapshot => {
  const submittedAt = new Date().toISOString();
  const compactSubmittedAt = submittedAt.replace(/[^a-zA-Z0-9_-]/g, '-');
  const projectChannelId = projectChannelIdByTitle[item.title] ?? item.channelId;
  const projectTypeLabel = item.projectTypes?.[0] ?? '规模';
  const evidenceRefs = Array.from(
    new Set([`channel:${projectChannelId}`, `project-priority:${item.id}`, ...item.evidenceRefs]),
  );

  return {
    auditId: `audit-initiation-${projectChannelId}-${compactSubmittedAt}`,
    brdDocumentId: `brd-${projectChannelId}`,
    brdVersion: 1,
    committeeReviewerIds: ['member-project-management-admin', 'member-pmo', 'member-tech-lead'],
    evidenceRefs,
    id: `initiation-${projectChannelId}-${compactSubmittedAt}`,
    involvedDomainIds: [item.channelId],
    milestones: milestones.length > 0 ? milestones : ['M1 方案评审', 'M2 灰度上线', 'M3 效果复盘'],
    ownerId: item.owner,
    partnerIds: ['member-product', 'member-tech-lead'],
    projectChannelId,
    projectTitle: item.title,
    projectType: initiationProjectTypeByPriorityLabel[projectTypeLabel],
    resourceEstimate: item.inputs.effort
      ? `预计 ${item.inputs.effort} person-month`
      : item.inputs.jobSize
        ? `Job size ${item.inputs.jobSize}`
        : '待委员会评审确认',
    status: 'submitted',
    submittedAt,
    submittedBy: item.owner,
  };
};

const resolveOverviewStage = (item: ProjectPriorityItem, reviewStatus: ProjectPriorityReviewStatus): ProjectChannelStage => {
  if (item.status === 'approved') {
    return 'executing';
  }

  if (item.status === 'submitted' && reviewStatus === 'ready') {
    return 'priority_review';
  }

  if (item.status === 'submitted') {
    return 'under_committee_review';
  }

  if (reviewStatus === 'needs_review') {
    return 'revision_requested';
  }

  return 'submitted_for_initiation';
};

const resolveOverviewRiskLevel = (item: ProjectPriorityItem, reviewStatus: ProjectPriorityReviewStatus): ProjectRiskLevel => {
  if (reviewStatus === 'blocked') {
    return 'critical';
  }

  if (reviewStatus === 'needs_review' || (item.risks?.length ?? 0) > 0) {
    return 'warning';
  }

  return 'normal';
};

const resolveOverviewResourcePressure = (effortAxis: number): ProjectResourcePressure => {
  if (effortAxis >= 5) {
    return 'high';
  }

  if (effortAxis >= 3) {
    return 'medium';
  }

  return 'low';
};

const resolveOverviewGrade = (rank: number): ProjectPriorityGrade => {
  if (rank <= 1) {
    return 'S';
  }

  if (rank <= 3) {
    return 'A';
  }

  if (rank <= 5) {
    return 'B';
  }

  return 'C';
};

const resolveOverviewProgress = (item: ProjectPriorityItem, reviewStatus: ProjectPriorityReviewStatus) => {
  if (item.status === 'approved') {
    return 72;
  }

  if (item.status === 'submitted' && reviewStatus === 'ready') {
    return 48;
  }

  if (item.status === 'submitted') {
    return 34;
  }

  return reviewStatus === 'ready' ? 24 : 16;
};

const resolveOverviewStageFromInitiationStatus = (
  reviewStatus: ProjectInitiationSnapshotReviewStatus,
): ProjectChannelStage => {
  if (reviewStatus === 'approved') {
    return 'initiation_approved';
  }

  if (reviewStatus === 'revision_requested') {
    return 'revision_requested';
  }

  if (reviewStatus === 'waiting_votes' || reviewStatus === 'under_review') {
    return 'under_committee_review';
  }

  return 'submitted_for_initiation';
};

const resolveOverviewProgressFromInitiationStatus = (reviewStatus: ProjectInitiationSnapshotReviewStatus) => {
  if (reviewStatus === 'approved') {
    return 52;
  }

  if (reviewStatus === 'waiting_votes' || reviewStatus === 'under_review') {
    return 35;
  }

  if (reviewStatus === 'revision_requested') {
    return 20;
  }

  return 24;
};

const resolveOverviewRiskLevelFromInitiationStatus = (
  reviewStatus: ProjectInitiationSnapshotReviewStatus,
): ProjectRiskLevel => {
  if (reviewStatus === 'revision_requested') {
    return 'critical';
  }

  if (reviewStatus === 'waiting_votes' || reviewStatus === 'under_review') {
    return 'warning';
  }

  return 'normal';
};

const resolveOverviewResourcePressureFromInitiationSnapshot = (
  snapshot: ProjectInitiationSnapshot,
): ProjectResourcePressure => {
  const normalizedEstimate = snapshot.resourceEstimate.toLowerCase();
  const numericEstimate = Number.parseFloat(normalizedEstimate.match(/\d+(?:\.\d+)?/)?.[0] ?? '');

  if (Number.isFinite(numericEstimate)) {
    if (numericEstimate >= 6) {
      return 'high';
    }

    if (numericEstimate >= 2) {
      return 'medium';
    }
  }

  if (normalizedEstimate.includes('高') || normalizedEstimate.includes('多团队')) {
    return 'high';
  }

  if (normalizedEstimate.includes('低') || normalizedEstimate.includes('轻量')) {
    return 'low';
  }

  return 'medium';
};

const resolveOverviewRiskStars = (project: ProjectOverviewInput) => {
  if (project.riskLevel === 'critical' || (project.progressPercent <= 20 && project.resourcePressure === 'high')) {
    return 5;
  }

  if (project.progressPercent <= 25) {
    return 4;
  }

  if (project.riskLevel === 'warning') {
    return project.resourcePressure === 'high' ? 4 : 3;
  }

  if (project.resourcePressure === 'high') {
    return 3;
  }

  return project.resourcePressure === 'medium' ? 2 : 1;
};

const buildOverviewRiskDetails = (project: ProjectOverviewInput) => {
  const progressDetail =
    project.progressPercent < 30
      ? `进度落后：当前进度 ${project.progressPercent}%，已低于同阶段项目的正常推进节奏，需要 Owner 在项目频道补充阻塞项、调整里程碑或申请资源协调。`
      : `进度状态：当前进度 ${project.progressPercent}%，需要持续跟踪关键里程碑和需求完成率。`;
  const ownerDetail =
    project.resourcePressure === 'high'
      ? `项目 Owner 描述：${project.title} 当前资源竞争强，研发和业务评审窗口容易互相挤压，建议委员会确认是否升级协调。`
      : `项目 Owner 描述：${project.title} 已识别阶段性风险，Owner 需要在项目频道持续更新风险说明和缓解动作。`;
  const resourceDetail =
    project.resourcePressure === 'high'
      ? '资源压力：高压力，可能影响本期可承诺范围和交付日期。'
      : `资源压力：${projectResourcePressureLabelByLevel[project.resourcePressure]}，保持例会复核即可。`;

  return [progressDetail, ownerDetail, resourceDetail];
};

type ProjectInitiationTask = {
  key: ProjectInitiationBriefSectionKey;
  title: string;
  question: string;
  recommendation: string;
  proposedValue: string;
};

type BusinessPlanExtraBlock = {
  id: string;
  title: string;
  value: string;
};

type ProjectTrackingItem = {
  brdCanvasTitle: string;
  executionSource: '内置 List' | '外接 Jira';
  id: string;
  title: string;
  owner: string;
  channelId: string;
  requirementListSummary: string;
  requirementDone: number;
  requirementTotal: number;
  requirementProgress: number;
  overdueRequirementCount: number;
  missingOwnerRequirementCount: number;
  missingPrdLinkRequirementCount: number;
  requirementGaps: ProjectRequirementGap[];
  requirementHealthSummary: string;
  workflowLabel: string;
  launchSummary: string;
  prdIssueSummary: string;
  communicationIssueSummary: string;
  riskStars: number;
  riskSummary: string;
  effectSummary: string;
  effectLink: string;
  nextCheckpoint: string;
};

type ProjectTrackingFollowUpAction = {
  draft: () => ProjectTrackingSyncDraft;
  item: ProjectTrackingItem;
  key: 'effect' | 'risk' | 'sync';
  label: string;
  summary: string;
  tone: 'critical' | 'info' | 'warning';
};

type ProjectRequirementListProgress = {
  missingOwnerRequirementCount: number;
  missingPrdLinkRequirementCount: number;
  overdueRequirementCount: number;
  requirementGaps: ProjectRequirementGap[];
  requirementHealthSummary: string;
  requirementDone: number;
  requirementProgress: number;
  requirementTotal: number;
};

type ProjectRequirementGap = {
  dueDateLabel: string;
  issues: string[];
  key: string;
  title: string;
};

type ProjectRetrospectiveViewItem = {
  aiJudgement: string;
  effectRecapConfirmation?: ProjectEffectRecapConfirmation;
  currentProjection: string;
  effectRecapLink?: string;
  effectRecapMessageId?: string;
  effectRecapSummary?: string;
  expectedMetric: string;
  hypothesisSummary: string;
  id: string;
  knowledgeProposal: string;
  knowledgeProposalConfirmation?: ProjectKnowledgeProposalConfirmation;
  knowledgeProposalMessageId?: string;
  knowledgeProposalSummary?: string;
  learningArchiveConfirmation?: ProjectLearningArchiveConfirmation;
  learningArchiveMessageId?: string;
  learningArchiveSummary?: string;
  learningAction: string;
  modelCalibration: string;
  ontocoreReturnConfirmation?: ProjectKnowledgeReturnConfirmation;
  ontocoreReturnRequestMessageId?: string;
  ontocoreReturnRequestSummary?: string;
  project: ProjectPriorityItem;
  retrospectiveNoteMessageId?: string;
  retrospectiveNoteSummary?: string;
  retrospectiveDraft: string;
  title: string;
};

type ProjectPrioritySyncReceipt = {
  actionLabel: string;
  coordinationConfirmationLabel?: string;
  coordinationConfirmationVoteCount?: number;
  hasBroadcast: boolean;
  projectChannelId: string;
  projectTitle: string;
  statusLabel: string;
  tone: 'confirmed' | 'conflict' | 'coordination' | 'pending';
  voteCount: number;
};

type ProjectEffectRecap = {
  link?: string;
  messageId: string;
  projectTitle: string;
  summary: string;
};

type ProjectEffectRecapConfirmation = {
  actionLabel: string;
  messageId: string;
  projectTitle: string;
  statusLabel: string;
  voteCount: number;
};

type ProjectRetrospectiveNoteRecap = {
  messageId: string;
  projectTitle: string;
  summary: string;
};

type ProjectKnowledgeProposalRecap = {
  messageId: string;
  projectTitle: string;
  summary: string;
};

type ProjectKnowledgeProposalConfirmation = {
  actionLabel: string;
  messageId: string;
  projectTitle: string;
  statusLabel: string;
  voteCount: number;
};

type ProjectOntoCoreReturnRequestRecap = {
  messageId: string;
  projectTitle: string;
  summary: string;
};

type ProjectLearningArchiveRecap = {
  messageId: string;
  projectTitle: string;
  summary: string;
};

type ProjectLearningArchiveConfirmation = {
  actionLabel: string;
  messageId: string;
  projectTitle: string;
  statusLabel: string;
  voteCount: number;
};

type ProjectKnowledgeReturnConfirmation = {
  actionLabel: string;
  messageId: string;
  projectTitle: string;
  statusLabel: string;
  voteCount: number;
};

export interface ProjectPriorityAnnouncementDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectOntoCoreReturnRequestDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectKnowledgeProposalDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectKnowledgeProposalFollowUpDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectEffectRecapFollowUpDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectKnowledgeReturnFollowUpDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectLearningArchiveDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectLearningArchiveFollowUpDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectTrackingSyncDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectRetrospectiveNoteDraft {
  body: string;
  documentPlacement?: {
    channelId: string;
    documentTitle: string;
    locationLabel: string;
  };
  sourceLabel: string;
  sourceRefs: string[];
}

const hasBriefText = (value: string | undefined, minLength = 30) => (value ?? '').trim().length >= minLength;

const buildProjectInitiationTask = (item: ProjectPriorityItem): ProjectInitiationTask => {
  if (!hasBriefText(item.marketOpportunity, 30)) {
    return {
      key: 'marketOpportunity',
      title: '补齐市场机会证据',
      question: '这个项目为什么现在值得立项？需要把市场窗口、业务机会和不做的代价说清楚。',
      recommendation: 'AI 建议先从频道讨论、渠道变化和客户体验缺口中提炼一个可评审的机会判断。',
      proposedValue: `${item.title} 的市场机会来自当前业务窗口、渠道效率和客户体验共同变化：如果继续依赖人工判断，机会会被低价值事项稀释；若在本季度立项，可优先捕捉高价值需求并降低协同成本。`,
    };
  }

  if (!hasBriefText(item.userResearch, 30)) {
    return {
      key: 'userResearch',
      title: '补齐用户调研证据',
      question: '谁被这个问题影响？他们的真实痛点来自访谈、反馈还是一线观察？',
      recommendation: 'AI 建议把目标用户、访谈结论和一线反馈压缩成一段可追溯的需求证据。',
      proposedValue: `AI 汇总频道讨论、运营反馈和一线访谈后认为，${item.targetUsers || '目标用户'} 的核心诉求是更快识别高价值对象、减少重复沟通，并在评审前获得清晰的取舍依据。`,
    };
  }

  if (!hasBriefText(item.currentDataAnalysis, 30)) {
    return {
      key: 'currentDataAnalysis',
      title: '补齐当前数据基线',
      question: '当前规模、转化、效率或风险基线是什么？没有数字就不能进入优先级评审。',
      recommendation: 'AI 建议提取影响规模、当前问题强度和后续追踪指标，先形成最小可评审基线。',
      proposedValue: `当前基线显示该项目预计覆盖 ${Math.round(calculateProjectPriorityScore(item).valueAxis || 100)} 个影响单位，完成标准为「${item.completionCriteria || item.goal}」。AI 建议在评审池持续追踪覆盖量、转化率、处理时长和异常率。`,
    };
  }

  if (!hasBriefText(item.scope, 24)) {
    return {
      key: 'scope',
      title: '补齐范围边界',
      question: '这次到底做什么、不做什么、依赖谁？先把边界收住，避免评审时范围漂移。',
      recommendation: 'AI 建议把立项范围限制在证据聚合、优先级判断和最小验证闭环，执行排期交给 DeliveryHub。',
      proposedValue: `本次范围聚焦 ${item.targetUsers || '目标用户'} 的关键流程、证据聚合、优先级排序和最小可验证闭环；暂不扩展到完整执行排期、绩效结算或跨系统最终权限变更。`,
    };
  }

  return {
    key: 'acceptance',
    title: '立项材料可进入评审池',
    question: '市场机会、用户证据、数据基线和范围边界已经补齐，可以提交到评审池。',
    recommendation: 'AI 建议进入评审池，由管理者基于统一优先级模型判断排序和资源取舍。',
    proposedValue: '',
  };
};

const projectTrackingReferenceDateMs = Date.parse('2026-07-01T00:00:00.000Z');

const getListFieldText = (item: ChannelListItem, fieldAliases: string[]) => {
  for (const alias of fieldAliases) {
    const value = item.fieldValues[alias];

    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }

    if (typeof value === 'boolean') {
      return String(value);
    }
  }

  return '';
};

const parseListDateValue = (value: string) => {
  if (!value) {
    return undefined;
  }

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : undefined;
};

const isOpenRequirementListItem = (item: ChannelListItem) => item.status !== 'done' && item.status !== 'archived';

const hasMissingRequirementOwner = (item: ChannelListItem) =>
  [
    ['产品经理', '产品负责人', 'PM', 'productManager'],
    ['开发负责人', '研发负责人', 'Dev Owner', 'developmentOwner', 'developerOwner'],
    ['测试负责人', 'QA负责人', 'QA Owner', 'testOwner', 'qaOwner'],
  ].some((aliases) => !getListFieldText(item, aliases));

const buildRequirementHealthSummary = (
  overdueRequirementCount: number,
  missingOwnerRequirementCount: number,
  missingPrdLinkRequirementCount: number,
) => {
  const issueParts = [
    overdueRequirementCount > 0 ? `逾期 ${overdueRequirementCount}` : undefined,
    missingOwnerRequirementCount > 0 ? `负责人缺失 ${missingOwnerRequirementCount}` : undefined,
    missingPrdLinkRequirementCount > 0 ? `PRD 缺失 ${missingPrdLinkRequirementCount}` : undefined,
  ].filter((part): part is string => Boolean(part));

  if (issueParts.length === 0) {
    return '需求 List 健康：未发现逾期、负责人或 PRD 链接缺口。';
  }

  return `需求 List 健康：${issueParts.join('、')}。`;
};

const deriveRequirementListProgress = (
  projectChannelId: string,
  lists: ChannelList[],
  listItems: ChannelListItem[],
): ProjectRequirementListProgress | undefined => {
  const requirementSourceRef = getProjectRequirementListSourceRef(projectChannelId);
  const requirementList = lists.find(
    (list) =>
      list.channelId === projectChannelId &&
      list.status === 'active' &&
      list.sourceRefs.includes(requirementSourceRef),
  );

  if (!requirementList) {
    return undefined;
  }

  const requirementItems = listItems.filter((item) => item.listId === requirementList.id);
  const openRequirementItems = requirementItems.filter(isOpenRequirementListItem);
  const overdueRequirementItems = openRequirementItems.filter((item) => {
    const dueDate = parseListDateValue(
      getListFieldText(item, ['完成日期', '截止日期', 'dueDate', 'endDate', 'completionDate', 'targetDate']),
    );

    return typeof dueDate === 'number' && dueDate < projectTrackingReferenceDateMs;
  });
  const overdueRequirementCount = overdueRequirementItems.length;
  const missingOwnerRequirementCount = openRequirementItems.filter(hasMissingRequirementOwner).length;
  const missingPrdLinkRequirementCount = openRequirementItems.filter(
    (item) =>
      !getListFieldText(item, [
        '需求文档链接',
        'PRD链接',
        'PRD Link',
        'prdLink',
        'documentLink',
        'requirementDocumentLink',
      ]),
  ).length;
  const requirementGaps = openRequirementItems
    .map((item): ProjectRequirementGap | undefined => {
      const dueDateLabel = getListFieldText(item, [
        '完成日期',
        '截止日期',
        'dueDate',
        'endDate',
        'completionDate',
        'targetDate',
      ]);
      const dueDate = parseListDateValue(dueDateLabel);
      const issues = [
        typeof dueDate === 'number' && dueDate < projectTrackingReferenceDateMs ? '逾期' : undefined,
        hasMissingRequirementOwner(item) ? '负责人缺失' : undefined,
        !getListFieldText(item, [
          '需求文档链接',
          'PRD链接',
          'PRD Link',
          'prdLink',
          'documentLink',
          'requirementDocumentLink',
        ])
          ? 'PRD 缺失'
          : undefined,
      ].filter((issue): issue is string => Boolean(issue));

      if (issues.length === 0) {
        return undefined;
      }

      return {
        dueDateLabel: dueDateLabel || '未设置完成日期',
        issues,
        key: getListFieldText(item, ['Key', 'key', '需求 Key', 'requirementKey']) || item.id,
        title: getListFieldText(item, ['标题', 'title', '需求标题', 'name']) || item.title,
      };
    })
    .filter((gap): gap is ProjectRequirementGap => Boolean(gap));
  const completion = calculateRequirementCompletion(
    requirementItems.map((item) => ({
      key: String(item.fieldValues.key ?? item.id),
      status: item.status,
    })),
  );

  return {
    missingOwnerRequirementCount,
    missingPrdLinkRequirementCount,
    overdueRequirementCount,
    requirementGaps,
    requirementHealthSummary: buildRequirementHealthSummary(
      overdueRequirementCount,
      missingOwnerRequirementCount,
      missingPrdLinkRequirementCount,
    ),
    requirementDone: completion.completed,
    requirementProgress: completion.percent,
    requirementTotal: completion.total,
  };
};

const deriveProjectTrackingMetrics = (
  item: ProjectPriorityItem,
  score: ProjectPriorityScore,
  review: ProjectPriorityReview,
  requirementListProgress?: ProjectRequirementListProgress,
): ProjectTrackingItem => {
  const fallbackRequirementTotal = item.projectTypes?.includes('基建') ? 8 : 10;
  const baseProgress = item.title.includes('DCN') ? 0.58 : item.title.includes('品类') ? 0.64 : 0.72;
  const fallbackRequirementDone = Math.min(
    fallbackRequirementTotal,
    Math.max(1, Math.round(fallbackRequirementTotal * baseProgress)),
  );
  const requirementDone = requirementListProgress?.requirementDone ?? fallbackRequirementDone;
  const requirementTotal = requirementListProgress?.requirementTotal ?? fallbackRequirementTotal;
  const requirementProgress =
    requirementListProgress?.requirementProgress ??
    Math.round((fallbackRequirementDone / fallbackRequirementTotal) * 100);
  const overdueRequirementCount = requirementListProgress?.overdueRequirementCount ?? 0;
  const missingOwnerRequirementCount = requirementListProgress?.missingOwnerRequirementCount ?? 0;
  const missingPrdLinkRequirementCount = requirementListProgress?.missingPrdLinkRequirementCount ?? 0;
  const requirementGaps = requirementListProgress?.requirementGaps ?? [];
  const requirementHealthSummary =
    requirementListProgress?.requirementHealthSummary ??
    buildRequirementHealthSummary(overdueRequirementCount, missingOwnerRequirementCount, missingPrdLinkRequirementCount);
  const hasRequirementHealthIssues =
    overdueRequirementCount > 0 || missingOwnerRequirementCount > 0 || missingPrdLinkRequirementCount > 0;
  const unresolvedIssueCount = Math.max(1, review.findings.length + (item.risks?.length ? 1 : 0));
  const executionSource = item.projectTypes?.includes('基建') || item.title.includes('DCN') ? '外接 Jira' : '内置 List';
  const riskStars = Math.min(
    5,
    Math.max(
      1,
      review.status === 'blocked'
        ? 5
        : review.status === 'needs_review'
          ? 4
          : score.effortAxis >= 5 || unresolvedIssueCount >= 3
            ? 4
            : unresolvedIssueCount >= 2
              ? 3
              : 2,
    ),
  );

  return {
    brdCanvasTitle: `${item.title} 业务需求文档`,
    executionSource,
    id: item.id,
    title: item.title,
    owner: item.owner,
    channelId: projectChannelIdByTitle[item.title] ?? item.channelId,
    requirementListSummary: `需求 List 字段：Key、标题、PRD 链接、负责人、状态。${requirementListProgress ? ` ${requirementHealthSummary}` : ''}`,
    requirementDone,
    requirementTotal,
    requirementProgress,
    overdueRequirementCount,
    missingOwnerRequirementCount,
    missingPrdLinkRequirementCount,
    requirementGaps,
    requirementHealthSummary,
    workflowLabel: executionSource === '外接 Jira' ? '租户统一工作流：Jira 项目交付' : '租户统一工作流：项目需求交付',
    launchSummary:
      requirementDone >= requirementTotal
        ? `${item.title} 已完成本期需求验收，进入上线效果观察。`
        : `${item.title} 已完成 ${requirementDone} 个需求交付或验收，剩余 ${requirementTotal - requirementDone} 个需求需要 Owner 在项目频道确认优先级。`,
    prdIssueSummary:
      hasRequirementHealthIssues
        ? requirementHealthSummary
        : review.findings.length > 0
        ? `PRD 仍需处理：${review.findings.slice(0, 2).map((finding) => finding.title).join('、')}。`
        : 'PRD 核心范围、完成标准和验收口径已可支持项目跟进。',
    communicationIssueSummary:
      item.evidenceRefs.length >= 2
        ? '项目频道已有讨论、文档和证据引用，需继续同步评审结论和上线变更。'
        : '沟通证据偏少，建议 Owner 补充项目频道讨论纪要和关键决策链接。',
    riskStars,
    riskSummary:
      item.risks && item.risks.length > 0
        ? item.risks.join('；')
        : riskStars >= 4
          ? 'AI 识别到交付不确定性，需要补齐风险说明。'
          : '当前风险可控，继续按里程碑观察。',
    effectSummary: `待项目 Owner 或成员补充上线效果。AI 将对比「${item.completionCriteria || item.goal}」与实际上线数据，生成扩量、修正或关闭建议。`,
    effectLink: `https://analytics.signalhub.local/projects/${encodeURIComponent(item.id)}`,
    nextCheckpoint: requirementProgress >= 80 ? '复盘准备' : requirementProgress >= 60 ? '上线观察' : '需求推进',
  };
};

const findInitiationSnapshotForTrackingItem = (
  item: ProjectTrackingItem,
  snapshots: ProjectInitiationSnapshot[],
) =>
  snapshots.find(
    (snapshot) =>
      snapshot.projectTitle === item.title ||
      snapshot.projectChannelId === item.channelId ||
      snapshot.projectChannelId === projectChannelIdByTitle[item.title],
  );

function getLeadingPollOption(message?: ChannelMessage) {
  return message?.poll
    ? [...message.poll.options]
        .filter((option) => option.voterIds.length > 0)
        .sort((left, right) => right.voterIds.length - left.voterIds.length)[0]
    : undefined;
}

const getProjectInitiationDecisionConfirmationStatus = (
  item: ProjectTrackingItem,
  allChannelMessages: ChannelMessage[],
): Pick<ProjectTrackingReviewContext, 'decisionConfirmationLabel' | 'decisionConfirmationVoteCount'> => {
  const latestDecisionConfirmationMessage = allChannelMessages
    .filter(
      (message) =>
        message.channelId === item.channelId &&
        message.poll?.title === projectInitiationDecisionConfirmationPollTitle &&
        message.content.startsWith('立项评审结论同步：'),
    )
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0];

  if (!latestDecisionConfirmationMessage) {
    return {};
  }

  const leadingOption = getLeadingPollOption(latestDecisionConfirmationMessage);

  return {
    decisionConfirmationLabel: leadingOption?.label ?? '待项目确认',
    decisionConfirmationVoteCount: leadingOption?.voterIds.length ?? 0,
  };
};

const getProjectInitiationRevisionConfirmationLabel = (
  snapshot: ProjectInitiationSnapshot,
  allChannelMessages: ChannelMessage[],
) => {
  const latestDecisionConfirmationMessage = allChannelMessages
    .filter(
      (message) =>
        message.channelId === snapshot.projectChannelId &&
        message.poll?.title === projectInitiationDecisionConfirmationPollTitle &&
        message.content.startsWith('立项评审结论同步：'),
    )
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0];
  const leadingOption = getLeadingPollOption(latestDecisionConfirmationMessage);

  if (!leadingOption) {
    return '项目频道回写：待项目 Owner 确认';
  }

  return `项目频道回写：${leadingOption.label} · ${leadingOption.voterIds.length} 票`;
};

const buildProjectTrackingReviewContext = (
  item: ProjectTrackingItem,
  snapshots: ProjectInitiationSnapshot[],
  reviewStatusBySnapshotId: Record<string, ProjectInitiationSnapshotReviewStatus>,
  reviewSignalsBySnapshotId: Record<string, ProjectInitiationReviewDiscussionSignal>,
  allChannelMessages: ChannelMessage[],
): ProjectTrackingReviewContext | undefined => {
  const snapshot = findInitiationSnapshotForTrackingItem(item, snapshots);

  if (!snapshot) {
    return undefined;
  }

  const reviewStatus = getInitiationSnapshotReviewStatus(snapshot, reviewStatusBySnapshotId, reviewSignalsBySnapshotId);
  const brdLabel = `BRD：${snapshot.brdDocumentId} v${snapshot.brdVersion}`;
  const milestoneLabel =
    snapshot.milestones.length > 0
      ? `里程碑：${snapshot.milestones.slice(0, 2).join('、')}`
      : '里程碑：等待项目频道补齐';

  return {
    brdLabel,
    ...getProjectInitiationDecisionConfirmationStatus(item, allChannelMessages),
    decisionLabel: reviewStatus === 'approved' ? '委员会结论：通过' : `委员会结论：${initiationSnapshotReviewStatusLabel[reviewStatus]}`,
    milestoneLabel,
    voteSummary: formatReviewVoteSummary(reviewSignalsBySnapshotId[snapshot.id]),
  };
};

const getAnalysisLinkLines = (effectLink: string) => {
  const normalizedEffectLink = effectLink.trim();

  return normalizedEffectLink ? [`分析链接：${normalizedEffectLink}`] : [];
};

const buildProjectTrackingSyncDraft = (
  item: ProjectTrackingItem,
  effectSummary: string,
  effectLink: string,
  reviewContext?: ProjectTrackingReviewContext,
): ProjectTrackingSyncDraft => {
  const normalizedEffectLink = effectLink.trim();

  return {
    body: [
      `项目跟进同步：${item.title}`,
      '',
      '执行来源',
      `当前执行源：${item.executionSource}`,
      item.workflowLabel,
      item.requirementListSummary,
      `BRD Canvas：${item.brdCanvasTitle}`,
      '',
      '需求完成',
      `需求 ${item.requirementDone}/${item.requirementTotal}，完成度 ${item.requirementProgress}%。下一检查点：${item.nextCheckpoint}。`,
      '',
      '上线内容',
      item.launchSummary,
      '',
      'PRD / 沟通问题',
      item.prdIssueSummary,
      item.communicationIssueSummary,
      '',
      '风险评估',
      item.riskSummary,
      '',
      '效果回收',
      effectSummary,
      ...getAnalysisLinkLines(effectLink),
      '',
      '立项评审来源',
      reviewContext
        ? `${reviewContext.decisionLabel}；${reviewContext.voteSummary}；${reviewContext.milestoneLabel}`
        : '暂无已关联的立项评审线程，请 Owner 在项目频道补充评审来源。',
    ].join('\n'),
    sourceLabel: `项目跟进 · ${item.title}`,
    sourceRefs: Array.from(
      new Set(
        [
          `project-tracking:${item.id}`,
          `project:${item.id}`,
          `channel:${item.channelId}`,
          `execution:${item.executionSource}`,
          item.brdCanvasTitle,
          normalizedEffectLink,
          reviewContext?.brdLabel,
          reviewContext?.decisionLabel,
        ].filter((sourceRef): sourceRef is string => Boolean(sourceRef)),
      ),
    ),
  };
};

const buildProjectTrackingRiskDiscussionDraft = (
  item: ProjectTrackingItem,
  reviewContext?: ProjectTrackingReviewContext,
  ownerRiskNote?: string,
): ProjectTrackingSyncDraft => ({
  body: [
    `项目风险处理：${item.title}`,
    '',
    '风险评估',
    item.riskSummary,
    `风险星级：${item.riskStars}/5。`,
    ...(ownerRiskNote?.trim()
      ? [
          '',
          'Owner 风险描述',
          ownerRiskNote.trim(),
        ]
      : []),
    '',
    'AI 建议',
    item.riskStars >= 4
      ? '建议 PMO 立即拉齐 Owner、资源负责人和依赖方，确认范围收缩、里程碑调整或资源补位。'
      : '建议项目 Owner 在项目频道补充风险事实、影响范围和下一次检查时间，PMO 观察即可。',
    '',
    '处理动作',
    `1. Owner 在项目频道更新风险说明和缓解动作。`,
    `2. 关联 ${item.brdCanvasTitle} 与需求 List，确认是否影响 ${item.workflowLabel.replace('租户统一工作流：', '')}。`,
    '3. 下次项目管理会复核风险星级和资源压力。',
    '',
    '立项评审来源',
    reviewContext
      ? `${reviewContext.decisionLabel}；${reviewContext.voteSummary}；${reviewContext.milestoneLabel}`
      : '暂无已关联的立项评审线程，请 Owner 在项目频道补充评审来源。',
  ].join('\n'),
  sourceLabel: `项目风险处理 · ${item.title}`,
  sourceRefs: Array.from(
    new Set(
      [
        `project-risk:${item.id}`,
        `project:${item.id}`,
        `channel:${item.channelId}`,
        `risk-stars:${item.riskStars}`,
        item.brdCanvasTitle,
        reviewContext?.decisionLabel,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef)),
    ),
  ),
});

const buildProjectTrackingEffectRecapDraft = (
  item: ProjectTrackingItem,
  effectSummary: string,
  effectLink: string,
): ProjectTrackingSyncDraft => {
  const normalizedEffectLink = effectLink.trim();

  return {
    body: [
      `项目效果回收：${item.title}`,
      '',
      '效果内容',
      effectSummary,
      ...getAnalysisLinkLines(effectLink),
      '',
      '对比目标',
      item.launchSummary,
      '',
      '复盘建议',
      `AI 建议在复盘管理中对比「需求 ${item.requirementDone}/${item.requirementTotal}」和实际上线指标，判断是否扩量、修正或关闭项目。`,
      `若效果仍不稳定，先回到 ${item.brdCanvasTitle} 补充假设证据，再进入复盘会。`,
    ].join('\n'),
    sourceLabel: `项目效果回收 · ${item.title}`,
    sourceRefs: Array.from(
      new Set(
        [
          `project-effect:${item.id}`,
          `project:${item.id}`,
          `channel:${item.channelId}`,
          item.brdCanvasTitle,
          normalizedEffectLink,
        ].filter((sourceRef): sourceRef is string => Boolean(sourceRef)),
      ),
    ),
  };
};

const getProjectTrackingNextAction = (
  item: ProjectTrackingItem,
  hasRecordedEffectSummary: boolean,
): ProjectTrackingNextAction => {
  if (item.riskStars >= 4) {
    return {
      key: 'risk',
      label: '生成风险处理讨论',
      summary: `${item.riskStars} 星风险，先把范围、资源和里程碑放回项目频道讨论。`,
    };
  }

  if (!hasRecordedEffectSummary) {
    return {
      key: 'effect',
      label: '生成效果回收同步',
      summary: '项目已进入上线观察，优先把 Owner 的效果内容和分析链接同步回项目频道。',
    };
  }

  return {
    key: 'sync',
    label: '生成跟进同步',
    summary: '需求、风险和效果已有基础信息，可生成一次面向项目频道的跟进同步。',
  };
};

const isPlaceholderProjectEffectSummary = (summary: string) =>
  summary.trim().startsWith('待项目 Owner') || summary.trim().startsWith('待项目成员');

const buildProjectTrackingCommandModel = (
  item: ProjectTrackingItem,
  effectSummary: string,
  effectLink: string,
  nextAction: ProjectTrackingNextAction,
  reviewContext?: ProjectTrackingReviewContext,
  savedRiskNote?: string,
) => {
  const remainingRequirementCount = Math.max(0, item.requirementTotal - item.requirementDone);
  const hasRecordedEffect = effectSummary.trim().length > 0 && !isPlaceholderProjectEffectSummary(effectSummary);
  const hasEffectLink = effectLink.trim().length > 0;
  const statusLabel =
    item.riskStars >= 4
      ? '需要 PMO 协调'
      : item.requirementProgress >= 80 && hasRecordedEffect
        ? '复盘准备'
        : item.nextCheckpoint;
  const statusDetail =
    item.riskStars >= 4
      ? '风险等级较高，优先协调范围、资源和里程碑。'
      : item.requirementProgress >= 80
        ? '需求接近完成，重点补齐效果证据并准备复盘。'
        : '需求仍在推进，PMO 重点观察完成度、风险和效果回收。';
  const ownerRiskNote = savedRiskNote?.trim() || '等待 Owner 补充风险描述或确认当前无新增风险。';

  return {
    actionRows: [
      {
        detail: nextAction.summary,
        label: '下一步动作',
        value: nextAction.label,
      },
      {
        detail: '生成项目频道同步，保留需求、风险、上线和效果证据。',
        label: '跟进同步',
        value: item.requirementProgress >= 80 || hasRecordedEffect ? '建议生成' : '按需生成',
      },
      {
        detail: item.riskStars >= 4 ? item.riskSummary : '风险低于 4 星时保持观察，必要时由 Owner 补充风险描述。',
        label: '风险处理讨论',
        value: item.riskStars >= 4 ? '优先' : '观察',
      },
      {
        detail: hasRecordedEffect ? effectSummary : '等待 Owner 填写效果内容并同步到项目频道。',
        label: '效果回收同步',
        value: hasRecordedEffect ? '可同步' : '待补充',
      },
      {
        detail: item.requirementProgress >= 80 ? '可准备复盘材料和上线效果验证。' : '继续完成剩余需求后再进入复盘准备。',
        label: '复盘准备',
        value: item.requirementProgress >= 80 ? '已接近' : '未到达',
      },
    ],
    gateRows: [
      {
        detail: `${item.requirementProgress}% 完成，需求 ${item.requirementDone}/${item.requirementTotal}。`,
        label: '需求门禁',
        value: item.requirementProgress >= 80 ? '接近完成' : '推进中',
      },
      {
        detail: `需求 ${item.requirementDone}/${item.requirementTotal}，剩余 ${remainingRequirementCount}。`,
        label: '需求完成',
        value: `${item.requirementDone}/${item.requirementTotal}`,
      },
      {
        detail: '按需求 List 状态实时计算。',
        label: '剩余需求',
        value: String(remainingRequirementCount),
      },
      {
        detail: item.overdueRequirementCount > 0 ? '存在逾期未完成需求。' : '未发现逾期未完成需求。',
        label: '逾期需求',
        value: String(item.overdueRequirementCount),
      },
      {
        detail: item.missingOwnerRequirementCount > 0 ? '存在未完成需求缺少负责人。' : '未完成需求已有负责人字段。',
        label: 'Owner 缺口',
        value: String(item.missingOwnerRequirementCount),
      },
      {
        detail: item.missingPrdLinkRequirementCount > 0 ? '存在未完成需求缺少 PRD 链接。' : '未完成需求已有 PRD 链接。',
        label: 'PRD 缺口',
        value: String(item.missingPrdLinkRequirementCount),
      },
      {
        detail: item.riskSummary,
        label: '风险门禁',
        value: item.riskStars >= 4 ? '需协调' : '可控',
      },
      {
        detail: '一星低风险，五星高风险。',
        label: '风险星级',
        value: `${item.riskStars}/5`,
      },
      {
        detail: ownerRiskNote,
        label: 'Owner 风险',
        value: savedRiskNote?.trim() ? '已补充' : '待补充',
      },
      {
        detail: item.communicationIssueSummary,
        label: '沟通问题',
        value: item.communicationIssueSummary.includes('偏少') ? '待补证' : '有上下文',
      },
      {
        detail: item.launchSummary,
        label: '上线门禁',
        value: item.requirementDone >= item.requirementTotal ? '已验收' : '交付中',
      },
      {
        detail: item.launchSummary,
        label: '上线内容',
        value: item.requirementDone >= item.requirementTotal ? '本期完成' : '阶段完成',
      },
      {
        detail: hasRecordedEffect ? effectSummary : '等待 Owner 或成员补充上线效果。',
        label: '效果回收',
        value: hasRecordedEffect ? '已填写' : '待填写',
      },
      {
        detail: hasEffectLink ? effectLink.trim() : '需要补充分析链接。',
        label: '分析链接',
        value: hasEffectLink ? '已配置' : '待补链接',
      },
    ],
    sourceRows: [
      {
        detail: `当前执行源：${item.executionSource}`,
        label: '执行真相',
        value: item.executionSource,
      },
      {
        detail: item.executionSource === '内置 List' ? item.requirementListSummary : item.workflowLabel,
        label: '内置 List',
        value: item.executionSource === '内置 List' ? '使用中' : '非当前源',
      },
      {
        detail: item.workflowLabel,
        label: '租户工作流',
        value: item.workflowLabel.replace(/^租户统一工作流：/, ''),
      },
      {
        detail: reviewContext?.voteSummary ?? '等待项目频道确认评审结论或资源承诺。',
        label: '立项结论',
        value: reviewContext?.decisionLabel ?? '待频道确认',
      },
    ],
    statusDetail,
    statusLabel,
  };
};

const stripProjectMessageMarkupToText = (content: string) =>
  content
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

const extractProjectMessageSection = (content: string, sectionTitle: string) => {
  const lines = stripProjectMessageMarkupToText(content).split(/\r?\n/);
  const sectionIndex = lines.findIndex((line) => line.trim() === sectionTitle);

  if (sectionIndex < 0) {
    return undefined;
  }

  const sectionLines: string[] = [];

  for (const line of lines.slice(sectionIndex + 1)) {
    const trimmedLine = line.trim();
    if (trimmedLine.startsWith('分析链接：') && sectionLines.length > 0) {
      break;
    }

    const isNextSection =
      trimmedLine.length > 0 &&
      !trimmedLine.startsWith('http') &&
      /^[^\s：:]{2,12}[：:]?$/.test(trimmedLine);

    if (isNextSection && sectionLines.length > 0) {
      break;
    }

    sectionLines.push(line);
  }

  return sectionLines.join('\n').trim() || undefined;
};

const extractProjectEffectRecap = (message: ChannelMessage): ProjectEffectRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目效果回收：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary = extractProjectMessageSection(normalizedContent, '效果内容');

  if (!summary) {
    return undefined;
  }

  return {
    link: normalizedContent.match(/^分析链接：(.+)$/m)?.[1]?.trim(),
    messageId: message.id,
    projectTitle,
    summary,
  };
};

const projectEffectRecapSyncPollTitle = '效果回收确认';
const projectEffectRecapConfirmationActionByLabel: Record<string, string> = {
  数据需补充: 'PMO 暂缓复盘定稿，回到项目频道补充数据证据和分析链接。',
  效果已确认: '项目频道已确认上线效果，可继续生成复盘文档和知识提案。',
  需要复盘讨论: '项目频道请求复盘讨论，PMO 应组织 Owner、成员和相关评审人收敛口径。',
};

const extractProjectEffectRecapConfirmation = (
  message: ChannelMessage,
): ProjectEffectRecapConfirmation | undefined => {
  if (message.poll?.title !== projectEffectRecapSyncPollTitle) {
    return undefined;
  }

  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目效果回收(?:追问)?：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const leadingOption = getLeadingPollOption(message);
  const statusLabel = leadingOption?.label ?? '待项目确认';
  const voteCount = leadingOption?.voterIds.length ?? 0;

  return {
    actionLabel:
      projectEffectRecapConfirmationActionByLabel[statusLabel] ?? '等待项目 Owner 确认效果口径和证据是否充分。',
    messageId: message.id,
    projectTitle,
    statusLabel,
    voteCount,
  };
};

const extractProjectRetrospectiveNoteRecap = (message: ChannelMessage): ProjectRetrospectiveNoteRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目复盘(?:文档)?：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary =
    extractProjectMessageSection(normalizedContent, '项目管理 Agent 初步复盘材料') ??
    extractProjectMessageSection(normalizedContent, 'AI 复盘草案');

  if (!summary) {
    return undefined;
  }

  return {
    messageId: message.id,
    projectTitle,
    summary,
  };
};

const extractProjectKnowledgeProposalRecap = (message: ChannelMessage): ProjectKnowledgeProposalRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目知识提案：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary = extractProjectMessageSection(normalizedContent, '知识回流建议');

  if (!summary) {
    return undefined;
  }

  return {
    messageId: message.id,
    projectTitle,
    summary,
  };
};

const projectKnowledgeProposalSyncPollTitle = '知识提案确认';
const projectKnowledgeProposalConfirmationActionByLabel: Record<string, string> = {
  有异议: '项目频道存在异议，PMO 应先收敛候选知识口径，再提交 OntoCore。',
  确认可回流: '项目频道已确认知识提案可回流，可继续生成 OntoCore 回流请求。',
  补充证据: 'PMO 暂缓 OntoCore 回流，回到项目频道补充证据、上线效果或数据分析。',
};

const extractProjectKnowledgeProposalConfirmation = (
  message: ChannelMessage,
): ProjectKnowledgeProposalConfirmation | undefined => {
  if (message.poll?.title !== projectKnowledgeProposalSyncPollTitle) {
    return undefined;
  }

  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^知识提案(?:追问)?同步：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const leadingOption = getLeadingPollOption(message);
  const statusLabel = leadingOption?.label ?? '待项目确认';
  const voteCount = leadingOption?.voterIds.length ?? 0;

  return {
    actionLabel:
      projectKnowledgeProposalConfirmationActionByLabel[statusLabel] ?? '等待项目 Owner 确认知识提案是否可回流。',
    messageId: message.id,
    projectTitle,
    statusLabel,
    voteCount,
  };
};

const extractProjectOntoCoreReturnRequestRecap = (
  message: ChannelMessage,
): ProjectOntoCoreReturnRequestRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^OntoCore 知识回流请求：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary = extractProjectMessageSection(normalizedContent, '候选知识');

  if (!summary) {
    return undefined;
  }

  return {
    messageId: message.id,
    projectTitle,
    summary,
  };
};

const extractProjectLearningArchiveRecap = (message: ChannelMessage): ProjectLearningArchiveRecap | undefined => {
  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^项目学习归档：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const summary = extractProjectMessageSection(normalizedContent, '知识回流结论');

  if (!summary) {
    return undefined;
  }

  return {
    messageId: message.id,
    projectTitle,
    summary,
  };
};

const projectLearningArchiveSyncPollTitle = '学习归档确认';
const projectLearningArchiveConfirmationActionByLabel: Record<string, string> = {
  不适用: '项目频道认为该归档暂不适用，PMO 应回到项目频道说明适用边界。',
  已归档: '项目频道已确认学习归档进入后续项目上下文，可作为相似项目证据引用。',
  需要补充: '项目频道需要继续补充归档材料，PMO 应追踪补齐链接、效果或适用范围。',
};

const extractProjectLearningArchiveConfirmation = (
  message: ChannelMessage,
): ProjectLearningArchiveConfirmation | undefined => {
  if (message.poll?.title !== projectLearningArchiveSyncPollTitle) {
    return undefined;
  }

  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^学习归档(?:追问)?同步：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const leadingOption = getLeadingPollOption(message);
  const statusLabel = leadingOption?.label ?? '待项目确认';
  const voteCount = leadingOption?.voterIds.length ?? 0;

  return {
    actionLabel:
      projectLearningArchiveConfirmationActionByLabel[statusLabel] ?? '等待项目 Owner 确认学习归档是否进入项目频道上下文。',
    messageId: message.id,
    projectTitle,
    statusLabel,
    voteCount,
  };
};

const projectOntoCoreReturnSyncPollTitle = '知识回流确认';
const projectOntoCoreReturnConfirmationActionByLabel: Record<string, string> = {
  有异议: '项目频道存在异议，PMO 应回到项目频道收敛争议后更新回流请求。',
  确认准确: '项目 Owner 已确认候选知识、证据和模型校准建议准确，可继续等待 OntoCore 审核入库。',
  补充证据: '项目频道正在补充证据，PMO 暂缓入库确认并追踪新增材料。',
};

const extractProjectKnowledgeReturnConfirmation = (
  message: ChannelMessage,
): ProjectKnowledgeReturnConfirmation | undefined => {
  if (message.poll?.title !== projectOntoCoreReturnSyncPollTitle) {
    return undefined;
  }

  const normalizedContent = stripProjectMessageMarkupToText(message.content);
  const projectTitle = normalizedContent.match(/^知识回流(?:追问)?同步：(.+)$/m)?.[1]?.trim();

  if (!projectTitle) {
    return undefined;
  }

  const leadingOption = getLeadingPollOption(message);
  const statusLabel = leadingOption?.label ?? '待项目确认';
  const voteCount = leadingOption?.voterIds.length ?? 0;

  return {
    actionLabel:
      projectOntoCoreReturnConfirmationActionByLabel[statusLabel] ?? '等待项目 Owner 确认候选知识是否准确。',
    messageId: message.id,
    projectTitle,
    statusLabel,
    voteCount,
  };
};

const buildLatestProjectEffectRecapByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectEffectRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectEffectRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

const buildLatestProjectEffectRecapConfirmationByTitle = (messages: ChannelMessage[]) => {
  const confirmationByTitle = new Map<string, ProjectEffectRecapConfirmation>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const confirmation = extractProjectEffectRecapConfirmation(message);

    if (confirmation) {
      confirmationByTitle.set(confirmation.projectTitle, confirmation);
    }
  }

  return confirmationByTitle;
};

const buildLatestProjectRetrospectiveNoteByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectRetrospectiveNoteRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectRetrospectiveNoteRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

const buildLatestProjectKnowledgeProposalByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectKnowledgeProposalRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectKnowledgeProposalRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

const buildLatestProjectKnowledgeProposalConfirmationByTitle = (messages: ChannelMessage[]) => {
  const confirmationByTitle = new Map<string, ProjectKnowledgeProposalConfirmation>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const confirmation = extractProjectKnowledgeProposalConfirmation(message);

    if (confirmation) {
      confirmationByTitle.set(confirmation.projectTitle, confirmation);
    }
  }

  return confirmationByTitle;
};

const buildLatestProjectOntoCoreReturnRequestByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectOntoCoreReturnRequestRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectOntoCoreReturnRequestRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

const buildLatestProjectLearningArchiveByTitle = (messages: ChannelMessage[]) => {
  const recapByTitle = new Map<string, ProjectLearningArchiveRecap>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const recap = extractProjectLearningArchiveRecap(message);

    if (recap) {
      recapByTitle.set(recap.projectTitle, recap);
    }
  }

  return recapByTitle;
};

const buildLatestProjectLearningArchiveConfirmationByTitle = (messages: ChannelMessage[]) => {
  const confirmationByTitle = new Map<string, ProjectLearningArchiveConfirmation>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const confirmation = extractProjectLearningArchiveConfirmation(message);

    if (confirmation) {
      confirmationByTitle.set(confirmation.projectTitle, confirmation);
    }
  }

  return confirmationByTitle;
};

const buildLatestProjectKnowledgeReturnConfirmationByTitle = (messages: ChannelMessage[]) => {
  const confirmationByTitle = new Map<string, ProjectKnowledgeReturnConfirmation>();

  for (const message of [...messages].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt))) {
    const confirmation = extractProjectKnowledgeReturnConfirmation(message);

    if (confirmation) {
      confirmationByTitle.set(confirmation.projectTitle, confirmation);
    }
  }

  return confirmationByTitle;
};

const buildProjectPriorityAnnouncementDraft = (
  rankedEntries: Array<{
    item: ProjectPriorityItem;
    rank: number;
    review: ProjectPriorityReview;
    score: ProjectPriorityScore;
  }>,
  modelLabel: string,
): ProjectPriorityAnnouncementDraft => {
  const gradedEntries = rankedEntries.map((entry) => ({
    ...entry,
    grade: resolveOverviewGrade(entry.rank),
  }));
  const sGradeEntries = gradedEntries.filter((entry) => entry.grade === 'S');
  const readyEntries = gradedEntries.filter((entry) => entry.review.status === 'ready').slice(0, 5);
  const revisionEntries = gradedEntries.filter((entry) => entry.review.status !== 'ready').slice(0, 3);
  const formatEntryLine = (entry: (typeof gradedEntries)[number]) =>
    `#${entry.rank} ${entry.item.title} · ${entry.grade}级 · 委员会分 ${formatCommitteeScore(entry)} · ${statusLabelByStatus[entry.item.status]} · ${reviewLabelByStatus[entry.review.status]}`;

  return {
    body: [
      '项目优先级发布',
      '',
      `评估模型：${modelLabel}`,
      '',
      'S级项目',
      sGradeEntries.length > 0
        ? sGradeEntries.map(formatEntryLine).join('\n')
        : '本轮暂无 S级项目，委员会需继续校准参数和资源约束。',
      '',
      '本轮优先保障',
      readyEntries.map(formatEntryLine).join('\n'),
      '',
      '需要补充后再排序',
      revisionEntries.length > 0
        ? revisionEntries.map((entry) => `#${entry.rank} ${entry.item.title} · ${entry.review.nextAction}`).join('\n')
        : '暂无需要退回补充的项目。',
      '',
      '发布说明',
      '请各领域频道基于本次排序调整本周讨论、BRD 补充和资源承诺；项目执行细节仍回到各自项目频道或外部项目系统维护。',
    ].join('\n'),
    sourceLabel: `项目优先级排序 · ${modelLabel}`,
    sourceRefs: Array.from(
      new Set([
        'project-priority-ranking',
        `project-priority-model:${modelLabel}`,
        ...rankedEntries.flatMap((entry) => [
          `project:${entry.item.id}`,
          `project-priority-rank:${entry.rank}:${entry.item.id}`,
          ...entry.item.evidenceRefs,
        ]),
      ]),
    ),
  };
};

const buildProjectRetrospectiveViewItems = (
  items: ProjectPriorityItem[],
  outcomeLearning: Array<{
    id: string;
    title: string;
    expectedMetric: string;
    currentProjection: string;
    aiRetrospectiveDraft: string;
  }>,
  modelLabel: string,
  effectRecapByTitle: Map<string, ProjectEffectRecap>,
  effectRecapConfirmationByTitle: Map<string, ProjectEffectRecapConfirmation>,
  retrospectiveNoteByTitle: Map<string, ProjectRetrospectiveNoteRecap>,
  knowledgeProposalByTitle: Map<string, ProjectKnowledgeProposalRecap>,
  knowledgeProposalConfirmationByTitle: Map<string, ProjectKnowledgeProposalConfirmation>,
  ontocoreReturnRequestByTitle: Map<string, ProjectOntoCoreReturnRequestRecap>,
  ontocoreReturnConfirmationByTitle: Map<string, ProjectKnowledgeReturnConfirmation>,
  learningArchiveByTitle: Map<string, ProjectLearningArchiveRecap>,
  learningArchiveConfirmationByTitle: Map<string, ProjectLearningArchiveConfirmation>,
): ProjectRetrospectiveViewItem[] =>
  outcomeLearning
    .map((learningItem): ProjectRetrospectiveViewItem | undefined => {
      const project = items.find((item) => item.id === learningItem.id);

      if (!project) {
        return undefined;
      }

      const firstAssumption = project.assumptions.find((assumption) => assumption.trim().length > 0);
      const hypothesisSummary = firstAssumption
        ? `核心假设：${firstAssumption}`
        : `核心假设：等待 ${project.owner} 在项目频道补充。`;
      const hasEvidence = project.evidenceRefs.length > 0;
      const riskSummary =
        project.risks && project.risks.length > 0
          ? `需复核风险：${project.risks.slice(0, 2).join('、')}`
          : '风险记录较少，复盘时重点确认是否遗漏交付约束。';
      const effectRecap = effectRecapByTitle.get(project.title);
      const effectRecapConfirmation = effectRecapConfirmationByTitle.get(project.title);
      const hasEffectRecap = Boolean(effectRecap?.summary);
      const retrospectiveNote = retrospectiveNoteByTitle.get(project.title);
      const hasRetrospectiveNote = Boolean(retrospectiveNote?.summary);
      const knowledgeProposal = knowledgeProposalByTitle.get(project.title);
      const hasKnowledgeProposal = Boolean(knowledgeProposal?.summary);
      const knowledgeProposalConfirmation = knowledgeProposalConfirmationByTitle.get(project.title);
      const ontocoreReturnRequest = ontocoreReturnRequestByTitle.get(project.title);
      const hasOntoCoreReturnRequest = Boolean(ontocoreReturnRequest?.summary);
      const ontocoreReturnConfirmation = ontocoreReturnConfirmationByTitle.get(project.title);
      const learningArchive = learningArchiveByTitle.get(project.title);
      const hasLearningArchive = Boolean(learningArchive?.summary);
      const learningArchiveConfirmation = learningArchiveConfirmationByTitle.get(project.title);
      let aiJudgement = hasLearningArchive
        ? '学习已归档'
        : hasOntoCoreReturnRequest
        ? '已请求 OntoCore 回流'
        : hasKnowledgeProposal
          ? '已提交知识提案'
          : hasRetrospectiveNote
            ? '已沉淀复盘'
            : hasEffectRecap
              ? '已回收效果'
              : hasEvidence
                ? '可生成学习提案'
                : '需补效果证据';
      let learningAction = hasLearningArchive
        ? '完成学习回流'
        : hasOntoCoreReturnRequest
        ? getProjectKnowledgeReturnLearningAction(ontocoreReturnConfirmation)
        : hasKnowledgeProposal
          ? '等待项目频道确认'
          : hasRetrospectiveNote
            ? '已沉淀纪要'
            : hasEffectRecap || hasEvidence
              ? '生成知识提案'
              : '补齐效果证据';

      if (!hasLearningArchive) {
        if (effectRecapConfirmation?.statusLabel === '数据需补充') {
          aiJudgement = '效果待补证';
          learningAction = '回项目频道补证';
        } else if (effectRecapConfirmation?.statusLabel === '需要复盘讨论') {
          aiJudgement = '需复盘讨论';
          learningAction = '组织复盘讨论';
        }

        if (knowledgeProposalConfirmation?.statusLabel === '补充证据') {
          aiJudgement = '知识待补证';
          learningAction = '知识提案待补证';
        } else if (knowledgeProposalConfirmation?.statusLabel === '有异议') {
          aiJudgement = '知识有异议';
          learningAction = '收敛知识口径';
        } else if (
          knowledgeProposalConfirmation?.statusLabel === '确认可回流' &&
          hasKnowledgeProposal &&
          !hasOntoCoreReturnRequest
        ) {
          aiJudgement = '项目确认可回流';
          learningAction = '生成 OntoCore 请求';
        }
      }

      if (learningArchiveConfirmation?.statusLabel === '已归档') {
        aiJudgement = '学习已确认';
        learningAction = '项目频道已归档';
      } else if (learningArchiveConfirmation?.statusLabel === '需要补充') {
        aiJudgement = '归档待补充';
        learningAction = '补齐归档材料';
      } else if (learningArchiveConfirmation?.statusLabel === '不适用') {
        aiJudgement = '归档不适用';
        learningAction = '说明适用边界';
      }

      return {
        aiJudgement,
        currentProjection: effectRecap?.summary ?? learningItem.currentProjection,
        effectRecapConfirmation,
        effectRecapLink: effectRecap?.link,
        effectRecapMessageId: effectRecap?.messageId,
        effectRecapSummary: effectRecap?.summary,
        expectedMetric: learningItem.expectedMetric,
        hypothesisSummary,
        id: learningItem.id,
        knowledgeProposal: `将「${project.title}」的目标、证据、实际结果和风险处理沉淀为知识提案，回流到项目频道与 OntoCore 候选知识。`,
        knowledgeProposalConfirmation,
        knowledgeProposalMessageId: knowledgeProposal?.messageId,
        knowledgeProposalSummary: knowledgeProposal?.summary,
        learningArchiveConfirmation,
        learningArchiveMessageId: learningArchive?.messageId,
        learningArchiveSummary: learningArchive?.summary,
        learningAction,
        modelCalibration: `根据实际收益、投入偏差和证据强度，建议校准下一轮 ${modelLabel} 的信心与投入参数。`,
        ontocoreReturnConfirmation,
        ontocoreReturnRequestMessageId: ontocoreReturnRequest?.messageId,
        ontocoreReturnRequestSummary: ontocoreReturnRequest?.summary,
        project,
        retrospectiveNoteMessageId: retrospectiveNote?.messageId,
        retrospectiveNoteSummary: retrospectiveNote?.summary,
        retrospectiveDraft: `${learningItem.aiRetrospectiveDraft} ${
          effectRecap ? '已收到最近效果回收，优先结合下方实证更新假设判断。' : riskSummary
        }`,
        title: learningItem.title,
      };
    })
    .filter((item): item is ProjectRetrospectiveViewItem => Boolean(item));

const getProjectKnowledgeReturnLearningAction = (confirmation?: ProjectKnowledgeReturnConfirmation) => {
  if (!confirmation || confirmation.statusLabel === '待项目确认') {
    return '等待项目频道确认';
  }

  if (confirmation.statusLabel === '确认准确') {
    return '项目频道已确认';
  }

  return `项目频道${confirmation.statusLabel}`;
};

const getProjectRetrospectiveRecommendedEntryLabel = (item: ProjectRetrospectiveViewItem) => {
  if (item.learningArchiveConfirmation?.statusLabel === '已归档') {
    return '查看学习归档';
  }

  if (item.effectRecapConfirmation && item.effectRecapConfirmation.statusLabel !== '效果已确认') {
    return '生成效果回收追问';
  }

  if (item.knowledgeProposalConfirmation && item.knowledgeProposalConfirmation.statusLabel !== '确认可回流') {
    return '生成知识提案追问';
  }

  if (item.ontocoreReturnConfirmation && item.ontocoreReturnConfirmation.statusLabel !== '确认准确') {
    return '生成回流追问';
  }

  if (item.ontocoreReturnConfirmation?.statusLabel === '确认准确' && !item.learningArchiveSummary) {
    return '生成学习归档';
  }

  if (item.knowledgeProposalSummary && item.knowledgeProposalConfirmation?.statusLabel === '确认可回流') {
    return '生成 OntoCore 回流请求';
  }

  if (item.learningAction === '生成知识提案') {
    return '生成知识提案';
  }

  return '生成项目频道复盘文档';
};

const buildProjectRetrospectiveAcceptanceQueueInput = (item: ProjectRetrospectiveViewItem) => ({
  aiJudgement: item.aiJudgement,
  channelId: getProjectRetrospectiveChannelId(item),
  currentProjection: item.currentProjection,
  effectRecapConfirmation: item.effectRecapConfirmation,
  effectRecapSummary: item.effectRecapSummary,
  expectedMetric: item.expectedMetric,
  hypothesisSummary: item.hypothesisSummary,
  knowledgeProposal: item.knowledgeProposal,
  knowledgeProposalConfirmation: item.knowledgeProposalConfirmation,
  knowledgeProposalSummary: item.knowledgeProposalSummary,
  learningAction: item.learningAction,
  learningArchiveConfirmation: item.learningArchiveConfirmation,
  learningArchiveSummary: item.learningArchiveSummary,
  modelCalibration: item.modelCalibration,
  ontocoreReturnConfirmation: item.ontocoreReturnConfirmation,
  ontocoreReturnRequestSummary: item.ontocoreReturnRequestSummary,
  owner: item.project.owner,
  project: {
    evidenceRefs: item.project.evidenceRefs,
    implementationStrategy: item.project.implementationStrategy,
    nonGoals: item.project.nonGoals,
    risks: item.project.risks,
    scope: item.project.scope,
  },
  retrospectiveNoteSummary: item.retrospectiveNoteSummary,
  title: item.title,
});

const buildProjectRetrospectiveAcceptanceModel = (item: ProjectRetrospectiveViewItem) => {
  const hasRetrospectiveDocument = Boolean(item.retrospectiveNoteSummary || item.learningArchiveSummary);
  const hasEffectEvidence = Boolean(item.effectRecapSummary);
  const isEffectBlocked =
    item.effectRecapConfirmation?.statusLabel === '数据需补充' ||
    item.effectRecapConfirmation?.statusLabel === '需要复盘讨论';
  const isEffectConfirmed = item.effectRecapConfirmation?.statusLabel === '效果已确认';
  const hasProjectConfirmation = Boolean(
    isEffectConfirmed ||
      item.knowledgeProposalConfirmation?.statusLabel === '确认可回流' ||
      item.ontocoreReturnConfirmation?.statusLabel === '确认准确' ||
      item.learningArchiveConfirmation?.statusLabel === '已归档',
  );
  const projectRiskLessons = (item.project.risks ?? []).filter((risk) => risk.trim().length > 0);
  const hasRiskLesson = projectRiskLessons.length > 0;
  const isArchived = item.learningArchiveConfirmation?.statusLabel === '已归档';
  const statusLabel = isArchived
    ? '已验收归档'
    : isEffectBlocked
      ? '暂缓验收'
      : !hasRetrospectiveDocument
        ? '待项目频道复盘文档'
        : !hasEffectEvidence
          ? '待上线效果数据'
          : '可进入验收';
  const statusDetail = isArchived
    ? '项目频道已确认学习归档，管理频道只保留经验收集与模型校准线索。'
    : isEffectBlocked
      ? item.effectRecapConfirmation?.actionLabel ?? '项目频道需要补齐效果证据或组织复盘讨论。'
      : !hasRetrospectiveDocument
        ? '先由项目管理 Agent 把 BRD、讨论、需求和策略整理成项目频道 Canvas 复盘文档。'
        : !hasEffectEvidence
          ? '等待 Owner 补充上线效果数据、分析链接和样本口径。'
          : '复盘材料、效果证据和学习回流线索已具备，可以进入 PMO 验收。';

  return {
    dataNeeds: [
      {
        detail: item.effectRecapLink ? `已关联分析链接：${item.effectRecapLink}` : '需要 Owner 补充指标口径、样本范围和分析链接。',
        label: '上线效果数据',
      },
      {
        detail: `${item.currentProjection}；验收时对齐需求 List 完成明细和上线范围。`,
        label: '需求 List 完成明细',
      },
      {
        detail: `复核 ${getProjectRetrospectiveChannelId(item)} 中的关键讨论、评审追问、风险描述和决策记录。`,
        label: '关键讨论与决策',
      },
    ],
    gates: [
      {
        detail: hasRetrospectiveDocument
          ? '已发现项目频道复盘材料，可作为验收入口。'
          : '等待项目频道 Canvas 复盘文档生成或更新。',
        label: '复盘文档',
        statusLabel: hasRetrospectiveDocument ? '已满足' : '待补齐',
      },
      {
        detail: hasEffectEvidence ? item.currentProjection : '需要补齐上线效果、分析链接和口径说明。',
        label: '效果证据',
        statusLabel: hasEffectEvidence ? '已满足' : '待补齐',
      },
      {
        detail: item.hypothesisSummary,
        label: '假设验证',
        statusLabel: item.hypothesisSummary.includes('等待') ? '待补齐' : '已满足',
      },
      {
        detail: `对照 ${item.expectedMetric}`,
        label: '需求完成',
        statusLabel: item.currentProjection.includes('等待') ? '待补齐' : '已满足',
      },
      {
        detail: hasRiskLesson ? projectRiskLessons.slice(0, 2).join('；') : '风险记录较少，复盘验收时确认是否遗漏风险。',
        label: '风险处理',
        statusLabel: hasRiskLesson ? '已满足' : '待复核',
      },
      {
        detail: hasProjectConfirmation ? '项目频道已有确认或归档投票，可进入管理侧验收。' : '等待项目频道确认效果、知识或学习归档。',
        label: '项目频道确认',
        statusLabel: hasProjectConfirmation ? '已满足' : '待确认',
      },
    ],
    governanceActions: [
      {
        detail: hasRetrospectiveDocument && hasEffectEvidence ? 'PMO 可验收复盘文档和证据完整性。' : '等待文档和效果证据补齐后再验收。',
        label: '验收复盘',
      },
      {
        detail: isEffectBlocked ? statusDetail : '如证据不足，退回项目频道补证，不在管理频道重写复盘正文。',
        label: '退回补证',
      },
      {
        detail: item.knowledgeProposalSummary ? '已形成知识提案，等待确认回流。' : '从复盘文档中抽取可复用经验、反例和适用边界。',
        label: '收集经验',
      },
      {
        detail: item.modelCalibration,
        label: '纳入模型校准',
      },
    ],
    lessons: [
      {
        detail:
          item.project.implementationStrategy ||
          item.project.scope ||
          '等待项目频道复盘文档补齐实际策略、范围取舍和关键路径。',
        label: '可复用策略',
      },
      {
        detail: hasRiskLesson ? projectRiskLessons.slice(0, 2).join('；') : '风险记录较少，需要在验收时确认是否有被低估的依赖。',
        label: '风险教训',
      },
      {
        detail: `${item.currentProjection}；同步检查 PRD 变更、需求拆解和沟通成本。`,
        label: '需求/PRD 教训',
      },
      {
        detail: item.modelCalibration,
        label: '模型校准建议',
      },
    ],
    returnTargets: [
      {
        detail: item.knowledgeProposalSummary ?? item.knowledgeProposal,
        label: 'OntoCore 候选知识',
      },
      {
        detail: '进入同类项目的 BRD 模板提示、风险提醒和优先级模型校准上下文。',
        label: '后续项目上下文',
      },
    ],
    statusDetail,
    statusLabel,
  };
};

const getProjectRetrospectiveResearchSummary = (project: ProjectPriorityItem) =>
  [
    project.marketOpportunity,
    project.marketResearch,
    project.userResearch,
    project.userInterviewSummary,
    project.currentDataAnalysis,
    project.competitorResearch,
  ]
    .filter((value): value is string => Boolean(value?.trim()))
    .slice(0, 3)
    .join('\n') || '待从项目频道讨论、调研文档、数据分析和竞对调研中补齐证据。';

const getProjectRetrospectiveChannelId = (item: ProjectRetrospectiveViewItem) =>
  projectChannelIdByTitle[item.title] ?? item.project.channelId;

const buildProjectRetrospectiveDocumentSources = (item: ProjectRetrospectiveViewItem) => [
  {
    label: 'BRD 目标',
    value: item.project.goal || item.project.expectedOutcome,
  },
  {
    label: '调研证据',
    value: getProjectRetrospectiveResearchSummary(item.project),
  },
  {
    label: '核心假设',
    value: item.project.assumptions.length > 0 ? item.project.assumptions.join('；') : item.hypothesisSummary,
  },
  {
    label: '过程讨论',
    value: `结合 ${getProjectRetrospectiveChannelId(item)} 中的项目讨论、评审追问、风险描述和效果回收确认。`,
  },
  {
    label: '已实现需求',
    value: `${item.currentProjection}；对照预期指标：${item.expectedMetric}`,
  },
  {
    label: '采取策略',
    value: item.project.implementationStrategy || item.project.scope || '待项目 Owner 补充实际执行策略和范围取舍。',
  },
];

const buildProjectRetrospectiveFrameworkSuggestions = (item: ProjectRetrospectiveViewItem) => [
  {
    label: '复盘人',
    value: `${item.project.owner}、产品负责人、研发负责人、数据分析、PMO、项目管理 Agent`,
  },
  {
    label: '重点复盘内容',
    value: '目标达成、假设成立度、需求完成质量、策略取舍、风险处理、上线效果和可复用经验。',
  },
  {
    label: '要准备的数据',
    value: 'BRD、项目频道讨论、需求 List 完成明细、上线效果指标、分析链接、风险和决策记录。',
  },
];

type ProjectRetrospectiveMaterialPacketGroup = {
  label: string;
  summary: string;
  items: Array<{
    label: string;
    value: string;
  }>;
};

const buildProjectRetrospectiveMaterialPacket = (
  item: ProjectRetrospectiveViewItem,
): ProjectRetrospectiveMaterialPacketGroup[] => {
  const project = item.project;
  const review = reviewProjectInitiationBrief(project);
  const model = getProjectPriorityModel(project.modelId);
  const score = calculateProjectPriorityScore(project, project.modelId);
  const researchSummary = getProjectRetrospectiveResearchSummary(project);
  const riskSummary =
    project.risks && project.risks.length > 0
      ? project.risks.slice(0, 2).join('；')
      : '风险记录较少，复盘时需要确认是否遗漏进度、资源或外部依赖。';
  const milestoneSummary =
    project.milestones && project.milestones.length > 0
      ? project.milestones
          .slice(0, 2)
          .map((milestone) => `${milestone.timeframe} ${milestone.title}`)
          .join('；')
      : '等待 Owner 补充里程碑承诺和验收窗口。';
  const confirmationSummary =
    item.effectRecapConfirmation?.statusLabel ??
    item.knowledgeProposalConfirmation?.statusLabel ??
    item.ontocoreReturnConfirmation?.statusLabel ??
    '等待项目频道确认效果、知识或学习归档。';
  const pendingQuestions = [
    !item.effectRecapSummary ? '上线效果样本、分析链接和指标口径' : undefined,
    item.hypothesisSummary.includes('等待') ? '核心假设证据' : undefined,
    project.risks && project.risks.length > 0 ? undefined : '风险是否被低估',
  ].filter((question): question is string => Boolean(question));

  return [
    {
      items: [
        { label: 'BRD 目标', value: project.goal || project.expectedOutcome },
        { label: '战略支撑', value: project.strategicTarget || project.expectedOutcome },
        { label: '调研证据', value: researchSummary },
        {
          label: '核心假设',
          value: project.assumptions.length > 0 ? project.assumptions.join('；') : item.hypothesisSummary,
        },
      ],
      label: '立项与证据',
      summary: '从项目 BRD 和频道证据抽取复盘基线。',
    },
    {
      items: [
        { label: '评审追问', value: review.nextAction },
        {
          label: '优先级模型',
          value: `${model.shortLabel} · AI 建议分 ${Math.round(score.score)}，用于对比委员会当时的资源取舍。`,
        },
        { label: '资源承诺', value: milestoneSummary },
        { label: '决策结论', value: `${confirmationSummary}；复盘时只验收结论和证据，不重写项目事实。` },
      ],
      label: '评审与优先级',
      summary: '保留当时为什么立项、为什么排这个优先级。',
    },
    {
      items: [
        { label: '已实现需求', value: `${item.currentProjection}；对照 ${item.expectedMetric}` },
        { label: '范围变化', value: project.scope || project.nonGoals || '等待项目频道复盘文档补齐范围变化。' },
        {
          label: '采取策略',
          value: project.implementationStrategy || '等待项目 Owner 补充实际策略、取舍和关键路径。',
        },
        { label: '上线内容', value: item.effectRecapSummary || item.currentProjection },
      ],
      label: '执行与范围',
      summary: '把需求完成、实际策略和上线内容放在同一判断口径里。',
    },
    {
      items: [
        { label: '效果指标', value: `${item.expectedMetric}；当前结果：${item.currentProjection}` },
        { label: '分析链接', value: item.effectRecapLink || '等待 Owner 补充分析链接或效果看板。' },
        { label: '风险处理', value: riskSummary },
        {
          label: '沟通问题',
          value: `复核 ${getProjectRetrospectiveChannelId(item)} 的关键讨论、评审追问、风险描述和决策记录。`,
        },
      ],
      label: '效果与风险',
      summary: '复盘重点放在事实证据、风险处理和沟通成本。',
    },
    {
      items: [
        { label: '复盘人', value: `${project.owner}、产品负责人、研发负责人、数据分析、PMO、项目管理 Agent` },
        {
          label: '重点复盘内容',
          value: '目标达成、假设成立度、需求完成质量、策略取舍、风险处理、上线效果和可复用经验。',
        },
        {
          label: '准备数据',
          value: 'BRD、项目频道讨论、需求 List 完成明细、上线效果指标、分析链接、风险和决策记录。',
        },
        {
          label: '待确认问题',
          value:
            pendingQuestions.length > 0
              ? pendingQuestions.join('；')
              : '确认学习归档范围、适用边界和下一轮优先级模型校准口径。',
        },
      ],
      label: '复盘会议准备',
      summary: '让复盘会议聚焦少量待确认问题，而不是重新阅读全部材料。',
    },
  ];
};

const buildProjectRetrospectiveNoteDraft = (item: ProjectRetrospectiveViewItem): ProjectRetrospectiveNoteDraft => ({
  body: [
    `项目复盘文档：${item.title}`,
    '',
    '文档位置',
    '项目频道文档',
    '',
    '项目管理 Agent 初步复盘材料',
    item.retrospectiveDraft,
    '',
    '复盘材料包',
    ...buildProjectRetrospectiveMaterialPacket(item).flatMap((group) => [
      group.label,
      group.summary,
      ...group.items.flatMap((packetItem) => [packetItem.label, packetItem.value]),
      '',
    ]),
    '材料来源',
    ...buildProjectRetrospectiveDocumentSources(item).flatMap((source) => [source.label, source.value, '']),
    '复盘框架建议',
    ...buildProjectRetrospectiveFrameworkSuggestions(item).flatMap((suggestion) => [
      suggestion.label,
      suggestion.value,
      '',
    ]),
    ...(item.effectRecapSummary
      ? ['最近效果回收', item.effectRecapSummary, ...(item.effectRecapLink ? [`分析链接：${item.effectRecapLink}`] : []), '']
      : []),
    ...(item.effectRecapConfirmation
      ? [
          '项目频道效果回收确认',
          `${item.effectRecapConfirmation.statusLabel} · ${item.effectRecapConfirmation.voteCount} 票`,
          item.effectRecapConfirmation.actionLabel,
          '',
        ]
      : []),
    '假设验证',
    item.hypothesisSummary,
    `预期指标：${item.expectedMetric}`,
    `当前结果：${item.currentProjection}`,
    '',
    '知识回流建议',
    item.knowledgeProposal,
    '',
    '下一轮模型校准',
    item.modelCalibration,
  ].join('\n'),
  documentPlacement: {
    channelId: getProjectRetrospectiveChannelId(item),
    documentTitle: `${item.title} 复盘文档`,
    locationLabel: '项目频道文档',
  },
  sourceLabel: `项目频道复盘文档 · ${item.title}`,
  sourceRefs: Array.from(
    new Set([
      `project-retrospective:${item.id}`,
      `project-retrospective-document:${getProjectRetrospectiveChannelId(item)}`,
      `project:${item.id}`,
      `channel:${getProjectRetrospectiveChannelId(item)}`,
      item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
      item.effectRecapConfirmation ? `message:${item.effectRecapConfirmation.messageId}` : undefined,
      item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
      item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
      item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
      item.effectRecapLink,
      ...item.project.evidenceRefs,
    ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
  ),
});

const buildProjectKnowledgeProposalDraft = (item: ProjectRetrospectiveViewItem): ProjectKnowledgeProposalDraft => ({
  body: [
    `项目知识提案：${item.title}`,
    '',
    '知识回流建议',
    item.knowledgeProposal,
    '',
    '复盘依据',
    item.retrospectiveNoteSummary ?? item.retrospectiveDraft,
    '',
    ...(item.effectRecapSummary ? ['效果证据', item.effectRecapSummary, ''] : []),
    '假设验证',
    item.hypothesisSummary,
    `预期指标：${item.expectedMetric}`,
    `当前结果：${item.currentProjection}`,
    '',
    '模型校准建议',
    item.modelCalibration,
    '',
    '下一步',
    '提交 OntoCore 候选知识，并同步项目频道 Owner 确认是否纳入后续策略和优先级模型校准。',
  ].join('\n'),
  sourceLabel: `项目知识提案 · ${item.title}`,
  sourceRefs: Array.from(
    new Set([
      `project-knowledge-proposal:${item.id}`,
      `project:${item.id}`,
      `channel:${item.project.channelId}`,
      item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
      item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
      item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
      item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
      item.effectRecapLink,
      ...item.project.evidenceRefs,
    ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
  ),
});

const buildProjectEffectRecapFollowUpDraft = (
  item: ProjectRetrospectiveViewItem,
): ProjectEffectRecapFollowUpDraft => {
  const confirmation = item.effectRecapConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';
  const actionLine = confirmation?.actionLabel ?? '等待项目 Owner 确认效果口径和证据是否充分。';

  return {
    body: [
      `项目效果回收追问：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      actionLine,
      '',
      '需要补充',
      confirmation?.statusLabel === '需要复盘讨论'
        ? '请项目 Owner 召集项目成员补充争议口径、用户反馈、上线范围变化和需要 PMO 参与判断的问题。'
        : '请项目 Owner 补充数据证据、分析链接、样本口径和上线范围说明，避免复盘结论基于不完整数据定稿。',
      '',
      '效果证据',
      item.effectRecapSummary ?? item.currentProjection,
      ...(item.effectRecapLink ? [`分析链接：${item.effectRecapLink}`] : []),
      '',
      'PMO 下一步',
      '项目频道补齐证据并重新确认后，PMO 再生成项目频道复盘文档、知识提案和模型校准建议。',
    ].join('\n'),
    sourceLabel: `效果回收追问 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-effect-recap-follow-up:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
        item.effectRecapLink,
        ...item.project.evidenceRefs,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

const buildOntoCoreReturnRequestDraft = (item: ProjectRetrospectiveViewItem): ProjectOntoCoreReturnRequestDraft => ({
  body: [
    `OntoCore 知识回流请求：${item.title}`,
    '',
    '候选知识',
    item.knowledgeProposalSummary ?? item.knowledgeProposal,
    '',
    '来源知识提案',
    item.knowledgeProposalSummary ?? '等待项目管理委员会补齐知识提案摘要。',
    '',
    ...(item.knowledgeProposalConfirmation
      ? [
          '项目频道知识提案确认',
          `${item.knowledgeProposalConfirmation.statusLabel} · ${item.knowledgeProposalConfirmation.voteCount} 票`,
          item.knowledgeProposalConfirmation.actionLabel,
          '',
        ]
      : []),
    '复盘依据',
    item.retrospectiveNoteSummary ?? item.retrospectiveDraft,
    '',
    ...(item.effectRecapSummary ? ['效果证据', item.effectRecapSummary, ''] : []),
    '模型校准建议',
    item.modelCalibration,
    '',
    '治理说明',
    'SignalHub 仅提交候选知识、证据引用和模型校准建议；正式入库、本体归属、权限和长期记忆由 OntoCore 审核确认。',
  ].join('\n'),
  sourceLabel: `OntoCore 知识回流 · ${item.title}`,
  sourceRefs: Array.from(
    new Set([
      `ontocore-return-request:${item.id}`,
      `project:${item.id}`,
      `channel:${item.project.channelId}`,
      item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
      item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
      item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
      item.knowledgeProposalConfirmation ? `message:${item.knowledgeProposalConfirmation.messageId}` : undefined,
      item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
      item.effectRecapLink,
      ...item.project.evidenceRefs,
    ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
  ),
});

const buildProjectKnowledgeProposalFollowUpDraft = (
  item: ProjectRetrospectiveViewItem,
): ProjectKnowledgeProposalFollowUpDraft => {
  const confirmation = item.knowledgeProposalConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';
  const actionLine = confirmation?.actionLabel ?? '等待项目 Owner 确认知识提案是否可回流。';

  return {
    body: [
      `知识提案追问：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      actionLine,
      '',
      '需要补充',
      confirmation?.statusLabel === '有异议'
        ? '请项目 Owner 和成员说明哪些经验、证据或模型校准建议不准确，并给出可替换表述。'
        : '请项目 Owner 补充上线效果、数据分析或用户反馈，说明该经验是否可被项目管理委员会提交 OntoCore。',
      '',
      '知识提案',
      item.knowledgeProposalSummary ?? item.knowledgeProposal,
      '',
      'PMO 下一步',
      '补齐后由项目管理频道更新知识提案，并同步项目频道重新确认。',
    ].join('\n'),
    sourceLabel: `知识提案追问 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-knowledge-proposal-follow-up:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
        item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
        item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
        item.effectRecapLink,
        ...item.project.evidenceRefs,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

const buildProjectKnowledgeReturnFollowUpDraft = (
  item: ProjectRetrospectiveViewItem,
): ProjectKnowledgeReturnFollowUpDraft => {
  const confirmation = item.ontocoreReturnConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';
  const actionLine = confirmation?.actionLabel ?? '等待项目 Owner 确认候选知识是否准确。';

  return {
    body: [
      `知识回流追问：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      actionLine,
      '',
      '需要补充',
      confirmation?.statusLabel === '有异议'
        ? '请项目 Owner 和项目成员说明哪些候选知识、证据或模型校准建议不准确，并给出可替换表述。'
        : '请项目 Owner 补充可被 OntoCore 审核的证据链接、上线效果、用户反馈或数据分析结论。',
      '',
      '候选知识',
      item.ontocoreReturnRequestSummary ?? item.knowledgeProposalSummary ?? item.knowledgeProposal,
      '',
      'PMO 下一步',
      '补齐后由项目管理频道更新 OntoCore 回流请求，并同步项目频道重新确认。',
    ].join('\n'),
    sourceLabel: `知识回流追问 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-knowledge-return-follow-up:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
        item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

const buildProjectLearningArchiveDraft = (item: ProjectRetrospectiveViewItem): ProjectLearningArchiveDraft => {
  const confirmation = item.ontocoreReturnConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';

  return {
    body: [
      `项目学习归档：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      confirmation?.actionLabel ?? '等待项目 Owner 确认候选知识是否准确。',
      '',
      '知识回流结论',
      '候选知识已由项目频道确认准确，可作为 OntoCore 候选知识、项目复盘资产和下一轮优先级模型校准依据。',
      '',
      '候选知识',
      item.ontocoreReturnRequestSummary ?? item.knowledgeProposalSummary ?? item.knowledgeProposal,
      '',
      '后续模型校准',
      item.modelCalibration,
      '',
      '项目频道同步',
      '同步给项目频道，Owner 和成员可在后续项目立项、需求拆解和复盘时引用这次学习结果。',
    ].join('\n'),
    sourceLabel: `学习归档 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-learning-archive:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
        item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
        item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
        item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
        item.effectRecapLink,
        ...item.project.evidenceRefs,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

const buildProjectLearningArchiveFollowUpDraft = (
  item: ProjectRetrospectiveViewItem,
): ProjectLearningArchiveFollowUpDraft => {
  const confirmation = item.learningArchiveConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';
  const actionLine = confirmation?.actionLabel ?? '等待项目频道确认学习归档是否进入后续项目上下文。';

  return {
    body: [
      `学习归档追问：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      actionLine,
      '',
      '需要补充',
      confirmation?.statusLabel === '不适用'
        ? '请项目 Owner 说明这份学习归档不适用于哪些后续场景，并给出可保留、需删除或需改写的边界。'
        : '请项目 Owner 补充归档材料、效果链接、适用范围和可引用限制，帮助 PMO 判断是否可进入后续项目上下文。',
      '',
      '学习归档',
      item.learningArchiveSummary ?? item.ontocoreReturnRequestSummary ?? item.knowledgeProposalSummary ?? item.knowledgeProposal,
      '',
      'PMO 下一步',
      '补齐后由项目管理频道更新学习归档，并同步项目频道重新确认。',
    ].join('\n'),
    sourceLabel: `学习归档追问 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-learning-archive-follow-up:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.learningArchiveMessageId ? `message:${item.learningArchiveMessageId}` : undefined,
        item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
        item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
        item.effectRecapLink,
        ...item.project.evidenceRefs,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

const projectPrioritySyncPollTitle = '优先级同步确认';
const projectPmoCoordinationSyncPollTitle = 'PMO 协调确认';
const prioritySyncReceiptToneByLabel: Record<string, ProjectPrioritySyncReceipt['tone']> = {
  已确认资源: 'confirmed',
  资源有冲突: 'conflict',
  '需要 PMO 协调': 'coordination',
};
const prioritySyncReceiptActionByLabel: Record<string, string> = {
  已确认资源: '无需 PMO 动作，继续按项目频道节奏推进。',
  资源有冲突: 'PMO 协调资源冲突，确认是否调整人力或里程碑。',
  '需要 PMO 协调': 'PMO 协调跨项目依赖、范围取舍或外部系统同步。',
};

const getProjectPmoCoordinationConfirmationStatus = (
  message?: ChannelMessage,
): Pick<ProjectPrioritySyncReceipt, 'coordinationConfirmationLabel' | 'coordinationConfirmationVoteCount'> => {
  if (!message?.poll || message.poll.title !== projectPmoCoordinationSyncPollTitle) {
    return {};
  }

  const leadingOption = getLeadingPollOption(message);

  return {
    coordinationConfirmationLabel: leadingOption?.label ?? '待项目确认',
    coordinationConfirmationVoteCount: leadingOption?.voterIds.length ?? 0,
  };
};

const getPrioritySyncReceiptStatus = (message?: ChannelMessage): Omit<ProjectPrioritySyncReceipt, 'projectChannelId' | 'projectTitle'> => {
  if (!message?.poll || message.poll.title !== projectPrioritySyncPollTitle) {
    return {
      actionLabel: '等待项目频道 Owner 回执。',
      hasBroadcast: Boolean(message),
      statusLabel: '待确认',
      tone: 'pending',
      voteCount: 0,
    };
  }

  const leadingOption = getLeadingPollOption(message);

  if (!leadingOption) {
    return {
      actionLabel: '等待项目频道 Owner 回执。',
      hasBroadcast: true,
      statusLabel: '待确认',
      tone: 'pending',
      voteCount: 0,
    };
  }

  return {
    actionLabel: prioritySyncReceiptActionByLabel[leadingOption.label] ?? 'PMO 查看项目频道确认后续动作。',
    hasBroadcast: true,
    statusLabel: leadingOption.label,
    tone: prioritySyncReceiptToneByLabel[leadingOption.label] ?? 'pending',
    voteCount: leadingOption.voterIds.length,
  };
};

const buildProjectPrioritySyncReceipts = (
  trackingItems: ProjectTrackingItem[],
  allChannelMessages: ChannelMessage[],
): ProjectPrioritySyncReceipt[] =>
  trackingItems.map((item) => {
    const latestSyncMessage = allChannelMessages
      .filter(
        (message) =>
          message.channelId === item.channelId &&
          message.poll?.title === projectPrioritySyncPollTitle &&
          message.content.startsWith('项目优先级接收：'),
      )
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0];
    const latestPmoCoordinationMessage = allChannelMessages
      .filter(
        (message) =>
          message.channelId === item.channelId &&
          message.poll?.title === projectPmoCoordinationSyncPollTitle &&
          message.content.startsWith('PMO 协调同步：'),
      )
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0];
    const status = getPrioritySyncReceiptStatus(latestSyncMessage);
    const coordinationConfirmation = getProjectPmoCoordinationConfirmationStatus(latestPmoCoordinationMessage);

    return {
      ...status,
      ...coordinationConfirmation,
      projectChannelId: item.channelId,
      projectTitle: item.title,
    };
  });

const buildProjectPrioritySyncCoordinationDraft = (
  receipt: ProjectPrioritySyncReceipt,
): ProjectTrackingSyncDraft => ({
  body: [
    `PMO 协调：${receipt.projectTitle}`,
    '',
    '项目优先级同步回执',
    `回执状态：${receipt.statusLabel}${receipt.voteCount > 0 ? `（${receipt.voteCount} 票）` : ''}`,
    `建议动作：${receipt.actionLabel}`,
    ...(receipt.coordinationConfirmationLabel
      ? [
          '',
          `PMO 协调确认：${receipt.coordinationConfirmationLabel}${
            receipt.coordinationConfirmationVoteCount ? `（${receipt.coordinationConfirmationVoteCount} 票）` : ''
          }`,
        ]
      : []),
    '',
    '协调事项',
    '- 确认本周资源承诺是否需要调整。',
    '- 判断里程碑、范围或人力是否需要重新取舍。',
    '- 将 PMO 结论同步回项目频道，并指定后续负责人。',
  ].join('\n'),
  sourceLabel: `优先级同步回执 · ${receipt.projectTitle}`,
  sourceRefs: [
    `project-priority-sync-receipt:${receipt.projectChannelId}`,
    `project-priority-broadcast:${receipt.projectChannelId}`,
    `channel:${receipt.projectChannelId}`,
  ],
});

const buildProjectPriorityReceiptFollowUpDraft = (
  receipt: ProjectPrioritySyncReceipt,
): ProjectTrackingSyncDraft => ({
  body: [
    `项目优先级回执追问：${receipt.projectTitle}`,
    '',
    '当前状态',
    `回执状态：${receipt.statusLabel}${receipt.voteCount > 0 ? `（${receipt.voteCount} 票）` : ''}`,
    receipt.hasBroadcast ? '来源：项目频道已有同步投票。' : '来源：本轮发布后尚未收到项目频道回执。',
    '',
    '需要项目 Owner 确认',
    '1. 是否接受本轮项目优先级和资源承诺。',
    '2. 是否存在资源冲突、依赖阻塞或里程碑风险。',
    '3. 如需 PMO 协调，请在讨论区单选投票中选择对应选项并补充说明。',
    '',
    'PMO 建议',
    '若 1 个工作日内仍无回执，项目管理委员会应在周会中点名确认，避免已发布优先级无法落到项目频道。',
  ].join('\n'),
  sourceLabel: `优先级回执追问 · ${receipt.projectTitle}`,
  sourceRefs: [
    `project-priority-receipt-follow-up:${receipt.projectChannelId}`,
    `project-priority-broadcast:${receipt.projectChannelId}`,
    `channel:${receipt.projectChannelId}`,
  ],
});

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
  onRecordSubmittedInitiationDecision,
  submittedInitiationReviewSignals = {},
  onUpsertSubmittedInitiation,
  projectChannelListItems = [],
  projectChannelLists = [],
  onScenarioChange,
  selectedModelId,
  showScenarioTabs = true,
  submittedInitiations = [],
}: ProjectPriorityWorkbenchProps) {
  const isProjectManagementChannel = channelId === 'channel-project-management';
  const [items, setItems] = useState<ProjectPriorityItem[]>(() => createDemoProjectPriorityItems(channelId));
  const [selectedProjectId, setSelectedProjectId] = useState(() => createDemoProjectPriorityItems(channelId)[0].id);
  const [selectedTrackingProjectId, setSelectedTrackingProjectId] = useState<string | undefined>();
  const [projectTrackingViewFilter, setProjectTrackingViewFilter] = useState<ProjectTrackingViewFilter>('all');
  const [projectOverviewSavedViewFilter, setProjectOverviewSavedViewFilter] =
    useState<ProjectOverviewSavedViewFilter>('all');
  const [uncontrolledActiveScenario, setUncontrolledActiveScenario] = useState<ProjectManagementScenarioKey>(() =>
    isProjectManagementChannel ? 'overview' : 'priority',
  );
  const activeScenario = controlledActiveScenario ?? uncontrolledActiveScenario;
  const [selectedOverviewProjectChannelId, setSelectedOverviewProjectChannelId] = useState<string | undefined>();
  const [activeInspectorSection, setActiveInspectorSection] = useState<ProjectInspectorSectionKey>('overview');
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
  const [localReviewVoteBySnapshotId, setLocalReviewVoteBySnapshotId] = useState<Record<string, string>>({});
  const [syncedReviewVoteBySnapshotId, setSyncedReviewVoteBySnapshotId] = useState<Record<string, string>>({});
  const [priorityPublishHistory, setPriorityPublishHistory] = useState<ProjectPriorityPublishHistoryItem[]>([]);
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
      items.flatMap((item) => [item.channelId, projectChannelIdByTitle[item.title] ?? item.channelId, item.title]),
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

    return [...items, ...approvedSnapshotItems];
  }, [
    allSubmittedInitiations,
    items,
    selectedModelId,
    submittedInitiationReviewSignals,
    submittedInitiationReviewStatusById,
  ]);
  const rankedItems = useMemo(() => rankProjectPriorityItems(priorityItems, selectedModelId), [priorityItems, selectedModelId]);
  const matrixPoints = useMemo(
    () => deriveProjectPriorityMatrixPoints(priorityItems, selectedModelId),
    [priorityItems, selectedModelId],
  );
  const scenarioModel = useMemo(
    () => buildProjectManagementScenarioModel(priorityItems, selectedModelId),
    [priorityItems, selectedModelId],
  );
  const overviewItems = useMemo(
    () => {
      const rankedOverviewItems = rankedItems.map((entry) => ({
        executionMode: 'signalhub_basic' as const,
        grade: resolveOverviewGrade(entry.rank),
        progressPercent: resolveOverviewProgress(entry.item, entry.review.status),
        projectChannelId: projectChannelIdByTitle[entry.item.title] ?? entry.item.channelId,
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
  const projectTrackingItems = useMemo(
    () => {
      const rankedTrackingItems = rankedItems
        .filter((entry) => entry.item.status === 'approved')
        .map((entry) => {
          const projectChannelId = projectChannelIdByTitle[entry.item.title] ?? entry.item.channelId;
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
          const projectChannelId = projectChannelIdByTitle[item.title] ?? item.channelId;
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
  const projectExecutionWorkItems = useMemo(
    (): ProjectExecutionWorkItem[] =>
      projectTrackingItems.flatMap((project): ProjectExecutionWorkItem[] => {
        const trackingEffectSummary = trackingEffectSummaryByProjectId[project.id] ?? project.effectSummary;
        const hasRecordedEffect =
          trackingEffectSummary.trim().length > 0 && !isPlaceholderProjectEffectSummary(trackingEffectSummary);
        const requirementStatus: ProjectExecutionWorkItem['status'] =
          project.requirementProgress >= 100 ? 'done' : project.riskStars >= 4 ? 'blocked' : 'in_progress';

        return [
          {
            assigneeId: project.owner,
            blockedReason: requirementStatus === 'blocked' ? project.riskSummary : undefined,
            completedAt: requirementStatus === 'done' ? projectManagementLifecycleProjectionNow : undefined,
            dependsOn: [],
            dueDate: project.requirementProgress >= 80 ? '2026-07-22' : '2026-07-15',
            externalRef: project.executionSource,
            id: `${project.id}-requirement-1`,
            kind: 'requirement',
            ownerId: project.owner,
            parentId: undefined,
            priority: project.riskStars >= 4 ? 'P0' : 'P1',
            projectId: project.id,
            projectTitle: project.title,
            sourceRefs: [`project:${project.id}`, `channel:${project.channelId}`],
            startDate: '2026-07-08',
            status: requirementStatus,
            title: `${project.title} 核心需求验收`,
            workflowStateId: requirementStatus,
          },
          {
            assigneeId: project.owner,
            blockedReason: undefined,
            completedAt: hasRecordedEffect ? projectManagementLifecycleProjectionNow : undefined,
            dependsOn: [`${project.id}-requirement-1`],
            dueDate: '2026-07-25',
            externalRef: project.effectLink || undefined,
            id: `${project.id}-story-1`,
            kind: 'story',
            ownerId: project.owner,
            parentId: `${project.id}-requirement-1`,
            priority: 'P2',
            projectId: project.id,
            projectTitle: project.title,
            sourceRefs: [`project:${project.id}`, `channel:${project.channelId}`],
            startDate: '2026-07-18',
            status: hasRecordedEffect ? 'done' : 'not_started',
            title: `${project.title} 上线效果回收`,
            workflowStateId: hasRecordedEffect ? 'done' : 'not_started',
          },
        ];
      }),
    [projectTrackingItems, trackingEffectSummaryByProjectId],
  );
  const projectExecutionModel = useMemo(
    () =>
      buildProjectExecutionModel({
        now: projectManagementLifecycleProjectionNow,
        workItems: projectExecutionWorkItems,
      }),
    [projectExecutionWorkItems],
  );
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
  const selectedOverviewProject = useMemo(
    () => overviewItems.find((project) => project.projectChannelId === selectedOverviewProjectChannelId),
    [overviewItems, selectedOverviewProjectChannelId],
  );
  const selectedTrackingItem = useMemo(
    () => projectTrackingItems.find((item) => item.id === selectedTrackingProjectId),
    [projectTrackingItems, selectedTrackingProjectId],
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
  const visibleProjectInspectorSections = isProjectManagementChannel
    ? projectInspectorSections.filter((section) => section.key !== 'charter')
    : projectInspectorSections;
  const shouldShowProjectInspector = !isProjectManagementChannel || activeScenario === 'priority';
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
  const selectedPriorityInitiationSnapshot = selectedItem
    ? allSubmittedInitiations.find(
        (snapshot) =>
          snapshot.projectTitle === selectedItem.title ||
          snapshot.projectChannelId === selectedItem.channelId ||
          snapshot.projectChannelId === projectChannelIdByTitle[selectedItem.title],
      )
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
    ],
  );
  const projectManagementLifecycleFacts = useMemo((): ProjectManagementLifecycleProjectFact[] => {
    const snapshotByProjectKey = new Map<string, ProjectInitiationSnapshot>();
    for (const snapshot of allSubmittedInitiations) {
      snapshotByProjectKey.set(snapshot.projectChannelId, snapshot);
      snapshotByProjectKey.set(snapshot.projectTitle, snapshot);
    }

    return priorityItems.map((item) => {
      const projectChannelId = projectChannelIdByTitle[item.title] ?? item.channelId;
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

  const handleCreateProject = () => {
    const projectId = `project-priority-new-${createCounter}`;
    const nextProject: ProjectPriorityItem = {
      id: projectId,
      channelId,
      title: `新项目立项 ${createCounter}`,
      owner: '待分配',
      status: 'draft',
      modelId: selectedModelId,
      projectTypes: ['规模'],
      strategicTarget: '',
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
    setSelectedProjectId(projectId);
    setUncontrolledActiveScenario('intake');
    onScenarioChange?.('intake');
    setActiveInspectorSection('overview');
    setActiveBriefSection('marketOpportunity');
    setActiveBusinessPlanExtraBlockId(undefined);
    setIsBusinessPlanWindowOpen(false);
    setCreateCounter((current) => current + 1);
  };

  const handleOpenProjectChannel = (projectTitle: string, fallbackChannelId?: string) => {
    const projectChannelId = projectChannelIdByTitle[projectTitle] ?? fallbackChannelId;

    if (!projectChannelId) {
      return;
    }

    onOpenProjectChannel?.(projectChannelId);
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
                evidenceRefs: Array.from(new Set([...item.evidenceRefs, ...snapshot.evidenceRefs])),
                projectTypes: approvedItem.projectTypes,
                status: 'approved',
              })
            : item,
        );
      }

      return [approvedItem, ...currentItems];
    });
    setSelectedProjectId(approvedProjectId);
    setSelectedTrackingProjectId(approvedProjectId);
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

  const buildReviewSignalWithLocalVote = (snapshotId: string): ProjectInitiationReviewDiscussionSignal | undefined => {
    const baseSignal = submittedInitiationReviewSignals[snapshotId];
    const localVoteLabel = localReviewVoteBySnapshotId[snapshotId];

    if (!baseSignal && !localVoteLabel) {
      return undefined;
    }

    const optionLabels = ['通过', '有条件通过', '退回修改', '不通过'];
    const optionByLabel = new Map(
      (baseSignal?.voteOptions ?? []).map((option) => [option.label, { ...option }]),
    );

    for (const label of optionLabels) {
      if (!optionByLabel.has(label)) {
        optionByLabel.set(label, { label, votes: 0 });
      }
    }

    if (localVoteLabel) {
      const option = optionByLabel.get(localVoteLabel) ?? { label: localVoteLabel, votes: 0 };
      optionByLabel.set(localVoteLabel, { ...option, votes: option.votes + 1 });
    }

    const voteOptions = Array.from(optionByLabel.values()).sort(
      (left, right) => optionLabels.indexOf(left.label) - optionLabels.indexOf(right.label),
    );
    const leadingOption = [...voteOptions].sort((left, right) => right.votes - left.votes)[0];

    return {
      leadingVoteOptionLabel: leadingOption?.votes ? leadingOption.label : undefined,
      messageId: baseSignal?.messageId ?? `local-review-${snapshotId}`,
      totalVotes: voteOptions.reduce((total, option) => total + option.votes, 0),
      voteOptions,
    };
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
              const reviewSignal = buildReviewSignalWithLocalVote(snapshot.id);
              const localReviewVoteLabel = localReviewVoteBySnapshotId[snapshot.id];
              const syncedReviewVoteLabel = syncedReviewVoteBySnapshotId[snapshot.id];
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
                          onClick={() => {
                            setLocalReviewVoteBySnapshotId((current) => ({
                              ...current,
                              [snapshot.id]: option.label,
                            }));
                            setSyncedReviewVoteBySnapshotId((current) => {
                              if (current[snapshot.id] === option.label) {
                                return current;
                              }

                              const next = { ...current };
                              delete next[snapshot.id];
                              return next;
                            });
                          }}
                          type="button"
                        >
                          <span>{option.label}</span>
                          <strong>{option.votes}</strong>
                        </button>
                      ))}
                    </div>
                    {localReviewVoteLabel ? (
                      <div className="project-initiation-review-sync">
                        <span className="project-initiation-review-my-vote">我的投票：{localReviewVoteLabel}</span>
                        <button
                          className="secondary-action compact"
                          onClick={() =>
                            setSyncedReviewVoteBySnapshotId((current) => ({
                              ...current,
                              [snapshot.id]: localReviewVoteLabel,
                            }))
                          }
                          type="button"
                        >
                          同步我的投票到讨论区
                        </button>
                        {syncedReviewVoteLabel === localReviewVoteLabel ? (
                          <span
                            aria-label="评审投票同步状态"
                            className="project-initiation-review-sync-status"
                            role="status"
                          >
                            投票已同步到讨论区
                          </span>
                        ) : null}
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

  const handleSelectScenario = (scenario: ProjectManagementScenarioKey) => {
    setUncontrolledActiveScenario(scenario);
    onScenarioChange?.(scenario);

    if (scenario === 'intake') {
      const isSelectedInIntakeQueue = scenarioModel.intakeQueue.some((item) => item.id === selectedProjectId);

      if (!isSelectedInIntakeQueue && preferredIntakeItem) {
        setSelectedProjectId(preferredIntakeItem.id);
      }
    }
  };

  const buildPriorityDecisionPacketGroups = (): ProjectPriorityDecisionPacketGroup[] => {
    const readyEntries = rankedItems.filter((entry) => entry.review.status === 'ready');
    const revisionEntries = rankedItems.filter((entry) => entry.review.status === 'needs_review' || entry.review.status === 'blocked');
    const topCalibrationGap = priorityCalibrationGaps[0];
    const committeeScores = rankedItems.map((entry) => getCommitteeScore(entry));
    const committeeAverageScore =
      committeeScores.reduce((total, score) => total + score, 0) / Math.max(committeeScores.length, 1);
    const highValueLowEffortCount = matrixPoints.filter((point) => point.yPercent >= 60 && point.xPercent <= 55).length;
    const sGradeCandidateCount = rankedItems.filter((entry) => entry.rank <= 2 && entry.review.status === 'ready').length;
    const deferredCandidateCount = rankedItems.filter(
      (entry) => entry.review.status !== 'ready' || entry.score.effortAxis >= 5,
    ).length;
    const resourceConflictCount = prioritySyncConflictCount + prioritySyncCoordinationCount;
    const needsEffectCount = projectTrackingItems.filter((item) => {
      const summary = trackingEffectSummaryByProjectId[item.id] ?? item.effectSummary;

      return summary.trim().length === 0 || isPlaceholderProjectEffectSummary(summary);
    }).length;
    const retrospectiveCandidateCount = retrospectiveItems.filter(
      (item) => getProjectRetrospectiveRecommendedEntryLabel(item) === '生成项目频道复盘文档',
    ).length;
    const modelReturnCount = retrospectiveItems.filter(
      (item) =>
        item.ontocoreReturnConfirmation?.statusLabel === '确认准确' ||
        item.learningArchiveConfirmation?.statusLabel === '已归档',
    ).length;
    const focusCalibrationEntry = topCalibrationGap?.entry ?? rankedItems[0];
    const handleOpenCalibration = () => {
      if (focusCalibrationEntry) {
        setSelectedProjectId(focusCalibrationEntry.item.id);
      }

      setActiveInspectorSection('score');
    };
    const handleOpenDecision = () => {
      if (rankedItems[0]) {
        setSelectedProjectId(rankedItems[0].item.id);
      }

      setActiveInspectorSection('decision');
    };

    return [
      {
        items: [
          {
            detail: `${selectedModel.label} 由频道治理配置，本页只展示本轮模型结果。`,
            label: '评估模型',
            value: selectedModel.shortLabel,
          },
          {
            detail: '材料和 AI 评审均可进入排序讨论的项目数。',
            label: '可排序项目',
            value: `${readyEntries.length}`,
          },
          {
            detail: '需要回到项目频道补齐 BRD、证据或边界的项目数。',
            label: '证据缺口',
            value: `${revisionEntries.length}`,
          },
          {
            detail: 'AI 评审状态为就绪，可作为委员会讨论基线。',
            label: 'AI 就绪',
            value: `${readyEntries.length}/${rankedItems.length}`,
          },
        ],
        label: '模型与证据',
        onAction: () => setActiveInspectorSection('ai'),
        summary: '先确认本轮排序使用的模型、证据和 AI 评审边界。',
        tone: revisionEntries.length > 0 ? 'warning' : 'success',
      },
      {
        items: [
          {
            detail: 'AI 建议分和委员会分差异最大的项目数，优先逐项校准参数。',
            label: '校准分歧',
            value: `${priorityCalibrationGaps.length}`,
          },
          {
            detail: topCalibrationGap ? `${topCalibrationGap.entry.item.title} 差异 ${formatScore(topCalibrationGap.difference)}` : '暂无明显分歧。',
            label: '最大分歧',
            value: topCalibrationGap ? formatScore(topCalibrationGap.difference) : '0',
          },
          {
            detail: '委员会所有项目打分均值，用于识别整体偏严或偏松。',
            label: '委员会均值',
            value: formatScore(committeeAverageScore),
          },
          {
            detail: '非就绪或分歧明显的项目需要在会中复核参数。',
            label: '需要复核',
            value: `${revisionEntries.length + priorityCalibrationGaps.length}`,
          },
        ],
        label: '委员会校准',
        onAction: handleOpenCalibration,
        summary: '把讨论集中在分歧最大的项目和参数上。',
        tone: priorityCalibrationGaps.length > 0 ? 'warning' : 'success',
      },
      {
        items: [
          {
            detail: '默认取排名前二且评审就绪的项目作为 S 级候选。',
            label: 'S级候选',
            value: `${sGradeCandidateCount}`,
          },
          {
            detail: '矩阵里价值高、投入相对低的优先保障项目。',
            label: '高价值低投入',
            value: `${highValueLowEffortCount}`,
          },
          {
            detail: '高投入或仍需修订的项目，会中要决定暂缓、缩范围或拆验证。',
            label: '暂缓候选',
            value: `${deferredCandidateCount}`,
          },
          {
            detail: '来自项目频道优先级发布回执的资源冲突和协调请求。',
            label: '资源冲突',
            value: `${resourceConflictCount}`,
          },
        ],
        label: '组合取舍',
        onAction: handleOpenDecision,
        summary: '从单项目打分进入组合层面的资源取舍。',
        tone: deferredCandidateCount > 0 || resourceConflictCount > 0 ? 'warning' : 'success',
      },
      {
        items: [
          {
            detail: '本轮公告会包含的排序项目数。',
            label: '发布项目数',
            value: `${rankedItems.length}`,
          },
          {
            detail: '发布后等待项目频道确认资源承诺的回执数。',
            label: '待回执',
            value: `${prioritySyncPendingCount}`,
          },
          {
            detail: '项目频道已反馈资源冲突的回执数。',
            label: '冲突回执',
            value: `${prioritySyncConflictCount}`,
          },
          {
            detail: '需要 PMO 协调资源、范围或时间窗口的频道回执。',
            label: 'PMO 协调',
            value: `${prioritySyncCoordinationCount}`,
          },
        ],
        label: '发布准备',
        onAction: () => setActiveInspectorSection('decision'),
        summary: '发布前确认公告范围、回执状态和协调责任。',
        tone: resourceConflictCount > 0 || prioritySyncPendingCount > 0 ? 'warning' : 'info',
      },
      {
        items: [
          {
            detail: '已经进入项目跟进的立项项目数。',
            label: '跟进项目',
            value: `${projectTrackingItems.length}`,
          },
          {
            detail: '需要 Owner 补充上线效果、分析链接或样本口径。',
            label: '待效果回收',
            value: `${needsEffectCount}`,
          },
          {
            detail: '需要生成项目频道复盘文档或准备复盘验收的项目。',
            label: '复盘候选',
            value: `${retrospectiveCandidateCount}`,
          },
          {
            detail: '已经确认可回流或归档，可用于下一轮模型校准。',
            label: '模型回写',
            value: `${modelReturnCount}`,
          },
        ],
        label: '会后跟进',
        onAction: () => handleSelectScenario('handoff'),
        summary: '把排序结论接到跟进、效果和复盘闭环。',
        tone: needsEffectCount > 0 || retrospectiveCandidateCount > 0 ? 'warning' : 'info',
      },
    ];
  };

  const renderProjectLifecycleSpine = () => {
    if (!isProjectManagementChannel) {
      return null;
    }

    const activeLifecycleLabel = activeLifecycleLabelByScenario[activeScenario];

    return (
      <nav aria-label="项目生命周期动线" className="project-lifecycle-spine">
        {projectLifecycleSteps.map((step, index) => (
          <button
            aria-current={activeLifecycleLabel === step.label ? 'step' : undefined}
            aria-label={`生命周期阶段：${step.label}`}
            key={step.label}
            onClick={() => handleSelectScenario(step.scenario)}
            type="button"
          >
            <span>{index + 1}</span>
            <strong>{step.label}</strong>
            <small>{step.description}</small>
          </button>
        ))}
      </nav>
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
    const resourceEntries = (['high', 'medium', 'low'] as ProjectResourcePressure[]).map((pressure) => ({
      count: projectOverview.resourcePressure[pressure],
      key: pressure,
      label: projectResourcePressureLabelByLevel[pressure],
    }));
    const riskEntries = (['critical', 'warning', 'normal'] as ProjectRiskLevel[]).map((riskLevel) => ({
      count: overviewItems.filter((project) => project.riskLevel === riskLevel).length,
      key: riskLevel,
      label: projectRiskLabelByLevel[riskLevel],
    }));
    const maxResourceCount = Math.max(1, ...resourceEntries.map((entry) => entry.count));
    const maxRiskCount = Math.max(1, ...riskEntries.map((entry) => entry.count));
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
      overviewItems.filter((project) => matchesOverviewSavedView(project, projectOverviewSavedViewFilter)),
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

      if (selectedOverviewProject && !matchesOverviewSavedView(selectedOverviewProject, filter)) {
        setSelectedOverviewProjectChannelId(undefined);
      }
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
            <p>集中查看已立项项目状态、S级项目进展、风险警示和资源压力；项目细节回到各自项目频道处理。</p>
          </div>
        </div>
        <div className="project-management-overview-grid">
          <article>
            <span>已立项项目</span>
            <strong>{projectOverview.projectCount}</strong>
            <small>包含立项池、优先级排序和执行中的项目。</small>
          </article>
          <article>
            <span>风险警示</span>
            <strong>{projectOverview.riskCount}</strong>
            <small>由 AI 结合材料质量、评审状态和风险字段辅助识别。</small>
          </article>
          <article>
            <span>资源压力</span>
            <strong>{projectOverview.resourcePressure.high}</strong>
            <small>
              高 {projectOverview.resourcePressure.high} · 中 {projectOverview.resourcePressure.medium} · 低{' '}
              {projectOverview.resourcePressure.low}
            </small>
          </article>
        </div>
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
        <section aria-label="风险警示图" className="project-management-overview-chart">
          <div>
            <h3>风险警示</h3>
            <span>把需要委员会或 Owner 处理的问题集中暴露。</span>
          </div>
          <div className="project-management-chart-bars">
            {riskEntries.map((entry) => (
              <div aria-label={`${entry.label} ${entry.count} 个项目`} className={`risk-${entry.key}`} key={entry.key}>
                <span>{entry.label}</span>
                <i>
                  <b style={{ width: `${Math.max(8, (entry.count / maxRiskCount) * 100)}%` }} />
                </i>
                <strong>{entry.count}</strong>
              </div>
            ))}
          </div>
        </section>
        <section aria-label="资源压力图" className="project-management-overview-chart">
          <div>
            <h3>资源压力</h3>
            <span>用于判断本期资源是否被高优项目挤占。</span>
          </div>
          <div className="project-management-chart-bars">
            {resourceEntries.map((entry) => (
              <div aria-label={`${entry.label} ${entry.count} 个项目`} className={`pressure-${entry.key}`} key={entry.key}>
                <span>{entry.label}</span>
                <i>
                  <b style={{ width: `${Math.max(8, (entry.count / maxResourceCount) * 100)}%` }} />
                </i>
                <strong>{entry.count}</strong>
              </div>
            ))}
          </div>
        </section>
        <section aria-label="项目组合表" className="project-management-overview-table-section">
          <div>
            <h3>S级项目进展 / 项目组合表</h3>
            <span>进度条、风险星级和资源压力合并扫描；点击项目名称查看风险内容。</span>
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
            <table aria-label="项目组合表">
              <thead>
                <tr>
                  <th>项目</th>
                  <th>阶段</th>
                  <th>进度</th>
                  <th>风险等级</th>
                  <th>资源压力</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleOverviewItems.map((project) => (
                  <tr key={project.projectChannelId}>
                    <td>
                      <button
                        aria-label={`查看项目详情：${project.title}`}
                        className="project-management-project-link"
                        onClick={() => setSelectedOverviewProjectChannelId(project.projectChannelId)}
                        type="button"
                      >
                        <strong>{project.title}</strong>
                        {project.grade === 'S' ? <span>S级</span> : null}
                      </button>
                    </td>
                    <td>{projectStageLabelByStage[project.stage]}</td>
                    <td>
                      <span className="project-progress-cell">
                        <i aria-label={`${project.title} 进度 ${project.progressPercent}%`}>
                          <b style={{ width: `${project.progressPercent}%` }} />
                        </i>
                        <span>{project.progressPercent}%</span>
                      </span>
                    </td>
                    <td>{renderOverviewRiskStars(project)}</td>
                    <td>{projectResourcePressureLabelByLevel[project.resourcePressure]}</td>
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
                ))}
              </tbody>
            </table>
            {selectedOverviewProject ? (
              <aside aria-label="项目总览详情" className="project-management-overview-detail">
                <div>
                  <span>
                    {selectedOverviewProject.grade}级 · {projectStageLabelByStage[selectedOverviewProject.stage]}
                  </span>
                  <h3>{selectedOverviewProject.title}</h3>
                </div>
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
                <button
                  aria-label={`从项目详情打开项目频道：${selectedOverviewProject.title}`}
                  className="primary-action compact"
                  onClick={() => handleOpenProjectChannel(selectedOverviewProject.title, selectedOverviewProject.projectChannelId)}
                  type="button"
                >
                  打开项目频道
                </button>
                <button
                  aria-label="关闭项目总览详情"
                  className="secondary-action compact"
                  onClick={() => setSelectedOverviewProjectChannelId(undefined)}
                  type="button"
                >
                  关闭详情
                </button>
              </aside>
            ) : null}
          </div>
        </section>
      </section>
    );
  };

  const renderScenarioPanel = () => {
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
                      onClick={() => setSelectedProjectId(item.id)}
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
              <button className="secondary-action project-intake-create-button" onClick={handleCreateProject} type="button">
                新建立项
              </button>
            </aside>
            <section aria-label="当前立项任务" className="project-initiation-current-task">
              <div className="project-initiation-task-meta">
                <span>{selectedItem.title}</span>
                <strong>{selectedPrecheck?.benefit.score ?? selectedInitiationReview?.readinessScore ?? 0}</strong>
              </div>
              {selectedPrecheck ? (
                <div className="project-initiation-detail-scroll">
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
                  <article className="project-initiation-ai-suggestion">
                    <span>当前 AI 协作任务</span>
                    <h3>{selectedInitiationTask?.title ?? '等待选择项目'}</h3>
                    <p>{selectedInitiationTask?.question ?? '选择一个候选项目后，AI 会指出下一步要补齐的证据。'}</p>
                    <small>{selectedInitiationTask?.recommendation}</small>
                    {selectedInitiationTask?.proposedValue ? <small>{selectedInitiationTask.proposedValue}</small> : null}
                  </article>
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
                </div>
              ) : (
                <div className="project-initiation-task-copy">
                  <span>{selectedItem.title}</span>
                  <h3>{selectedInitiationTask?.title ?? '等待选择项目'}</h3>
                  <p>{selectedInitiationTask?.question ?? '选择一个候选项目后，AI 会指出下一步要补齐的证据。'}</p>
                </div>
              )}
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
          </section>
        </section>
      );
    }

    if (activeScenario === 'decision') {
      return (
        <section className="project-management-scenario-panel">
          <div className="project-priority-section-heading">
            <div>
              <h3>决策准备</h3>
              <p>把可评审项目压缩成会议可读的决策摘要，保留评分、证据和需要追问的问题。</p>
            </div>
          </div>
          <div className="project-management-queue">
            {scenarioModel.decisionQueue.map((item) => (
              <button
                className={item.id === selectedItem.id ? 'project-management-queue-row selected' : 'project-management-queue-row'}
                key={item.id}
                onClick={() => setSelectedProjectId(item.id)}
                type="button"
              >
                <span>#{item.rank} · {formatScore(item.score)}</span>
                <strong>{item.title}</strong>
                <small>{item.decisionBrief}</small>
                <small>{item.reviewerQuestion}</small>
              </button>
            ))}
          </div>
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
        documentCount: selectedTrackingItem ? 2 : projectTrackingItems.length,
        itemCount: selectedTrackingItem
          ? selectedTrackingItem.requirementTotal
          : projectTrackingItems.reduce((total, item) => total + item.requirementTotal, 0),
        projectName: selectedTrackingItem?.title ?? '项目跟进池',
        sourceRefs: selectedTrackingItem
          ? [
              `channel:${selectedTrackingItem.channelId}`,
              `canvas:${selectedTrackingItem.id}:brd`,
              `list:${selectedTrackingItem.id}:requirements`,
            ]
          : ['project-management:tracking-pool', 'project-management:execution-config'],
      };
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

        if (selectedTrackingItem && !matchesProjectTrackingFilter(selectedTrackingItem, nextFilter)) {
          setSelectedTrackingProjectId(undefined);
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
        setSelectedProjectId(item.id);
        setSelectedTrackingProjectId(item.id);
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

      return (
        <section aria-label="项目跟进看板" className="project-management-scenario-panel project-tracking-board">
          <div className="project-priority-section-heading">
            <div>
              <h3>项目跟进</h3>
              <p>批准后跟进需求完成、上线内容、PRD/沟通问题、风险和效果回收；执行真相仍由项目频道或外部项目系统维护。</p>
            </div>
          </div>
          <div className="project-tracking-summary-strip">
            <article>
              <span>已立项跟进</span>
              <strong>{projectTrackingItems.length}</strong>
              <small>仅统计已通过立项评审的项目。</small>
            </article>
            <article>
              <span>需求完成均值</span>
              <strong>{Math.round(averageRequirementProgress)}%</strong>
              <small>按项目需求完成数 / 总需求数汇总。</small>
            </article>
            <article>
              <span>高风险项目</span>
              <strong>{highRiskCount}</strong>
              <small>4 星及以上需要委员会或资源协调。</small>
            </article>
            <article>
              <span>效果已回收</span>
              <strong>{effectReadyCount}</strong>
              <small>Owner 或成员已填写效果内容。</small>
            </article>
          </div>
          <ProjectExecutionWorkbench
            model={projectExecutionModel}
            onOpenProjectChannel={(projectId) => {
              const project = projectTrackingItems.find((item) => item.id === projectId);
              if (project) {
                handleOpenProjectChannel(project.title, project.channelId);
              }
            }}
          />
          <ProjectResourcePlanner model={projectResourceCapacityModel} />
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
          {projectTrackingFollowUpActions.length > 0 ? (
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
          {visiblePrioritySyncReceipts.length > 0 ? (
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
          {projectTrackingItems.length > 0 ? (
            <div className={`project-tracking-layout${selectedTrackingItem ? ' with-detail' : ''}`}>
              <section aria-label="项目跟进列表" className="project-tracking-table-section">
                {filteredProjectTrackingItems.length > 0 ? (
                  <table aria-label="项目跟进项目表">
                    <thead>
                      <tr>
                        <th>项目</th>
                        <th>执行来源</th>
                        <th>需求完成</th>
                        <th>上线内容</th>
                        <th>PRD/沟通问题</th>
                        <th>风险</th>
                        <th>效果回收</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProjectTrackingItems.map((trackingItem) => {
                        const effectSummary = resolveRecordedTrackingEffectSummary(trackingItem);
                        const isSelected = selectedTrackingItem?.id === trackingItem.id;

                        return (
                          <tr className={isSelected ? 'selected' : undefined} key={trackingItem.id}>
                            <td>
                              <button
                                aria-label={`查看项目跟进：${trackingItem.title}`}
                                className="project-management-project-link"
                                onClick={() => handleOpenProjectTrackingItem(trackingItem)}
                                type="button"
                              >
                                <strong>{trackingItem.title}</strong>
                                <span>{trackingItem.nextCheckpoint}</span>
                              </button>
                            </td>
                            <td>
                              <span className="project-tracking-source-badge">{trackingItem.executionSource}</span>
                            </td>
                            <td>
                              <span className="project-progress-cell">
                                <i aria-label={`${trackingItem.title} 需求完成 ${trackingItem.requirementProgress}%`}>
                                  <b style={{ width: `${trackingItem.requirementProgress}%` }} />
                                </i>
                                <span>
                                  需求 {trackingItem.requirementDone}/{trackingItem.requirementTotal}
                                </span>
                              </span>
                            </td>
                            <td>{trackingItem.launchSummary}</td>
                            <td>
                              <span className="project-tracking-issue-cell">
                                <strong>PRD</strong>
                                <span>{trackingItem.prdIssueSummary}</span>
                                <strong>沟通</strong>
                                <span>{trackingItem.communicationIssueSummary}</span>
                              </span>
                            </td>
                            <td>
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
                            </td>
                            <td>{effectSummary ? '已填写' : '待填写'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : (
                  <div className="project-tracking-empty" role="status">
                    当前筛选下暂无项目。
                  </div>
                )}
              </section>
              {selectedTrackingItem ? (
                <aside aria-label="项目跟进详情" className="project-tracking-detail">
                  <div className="project-tracking-detail-heading">
                    <div>
                      <span>{selectedTrackingItem.owner}</span>
                      <h3>{selectedTrackingItem.title}</h3>
                    </div>
                    <div>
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
                      <button
                        aria-label="关闭项目跟进详情"
                        className="secondary-action compact"
                        onClick={() => setSelectedTrackingProjectId(undefined)}
                        type="button"
                      >
                        关闭
                      </button>
                    </div>
                  </div>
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
                              <div key={row.label}>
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
                              <div key={row.label}>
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
                              <div key={row.label}>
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
                  {selectedTrackingDeliveryExecutionPacket.length > 0 ? (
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
                                onClick={() => setSelectedTrackingProjectId(selectedTrackingItem.id)}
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
                  {selectedTrackingHealthCards.length > 0 ? (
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
                  {selectedTrackingReviewContext ? (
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
                </aside>
              ) : null}
            </div>
          ) : (
            <div className="project-tracking-empty" role="status">
              暂无已通过立项评审的项目。项目通过立项后会自动进入这里。
            </div>
          )}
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
                          onClick={() => setSelectedProjectId(item.id)}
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
            <aside aria-label="项目复盘详情" className="project-retrospective-detail">
              <div className="project-tracking-detail-heading">
                <div>
                  <span>{selectedRetrospectiveItem.project.owner}</span>
                  <h3>{selectedRetrospectiveItem.title}</h3>
                </div>
                <div>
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
                </div>
              </div>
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
            </aside>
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
      <section aria-label="项目优先级工作台" className="project-priority-workbench empty">
        <p>当前频道还没有项目立项草案。</p>
        <button onClick={handleCreateProject} type="button">
          新建立项
        </button>
      </section>
    );
  }

  return (
    <section aria-label="项目优先级工作台" className="project-priority-workbench">
      <div className="project-management-scenario-shell">
        <div className="project-management-summary-strip" aria-label="项目组合摘要">
          <span>项目 {scenarioModel.summary.total}</span>
          <span>可评审 {scenarioModel.summary.readyForReview}</span>
          <span>待修订 {scenarioModel.summary.blockedOrNeedsRevision}</span>
          <span>已批准 {scenarioModel.summary.approved}</span>
          <span>{scenarioModel.summary.resourcePressureLabel}</span>
        </div>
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
        <section aria-label="AI 项目组合洞察" className="project-management-ai-insights">
          {focusedAiInsights.map((insight) => (
            <article className={`project-management-ai-line ${insight.tone}`} key={insight.id}>
              <span>{insightToneLabel[insight.tone]}</span>
              <strong>{insight.title}</strong>
              <p>{insight.detail}</p>
            </article>
          ))}
        </section>
      </div>
      <div className={shouldShowProjectInspector ? 'project-priority-layout' : 'project-priority-layout scenario-expanded'}>
        <main className="project-priority-main">
          {activeScenario === 'priority' ? (
            <section aria-label="优先级评审会议工作台" className="project-priority-meeting-workspace">
              <section className="project-priority-panel project-priority-table-panel">
                <div className="project-priority-section-heading">
                  <div>
                    <h3>优先级排序</h3>
                    <p>委员会确认参数后发布排序，其他频道从讨论区接收最新优先级和资源取舍。</p>
                  </div>
                  <button
                    className="primary-action compact"
                    onClick={handlePublishProjectPriorityAnnouncement}
                    type="button"
                  >
                    发布排序
                  </button>
                </div>
                <section aria-label="项目优先级决策包" className="project-priority-decision-packet">
                  <div className="project-priority-decision-packet-heading">
                    <div>
                      <h3>项目优先级决策包</h3>
                      <span>20 项会前检查，聚焦模型、校准、组合、发布和会后跟进。</span>
                    </div>
                  </div>
                  <div className="project-priority-decision-packet-grid">
                    {buildPriorityDecisionPacketGroups().map((group) => (
                      <article aria-label={group.label} className={`tone-${group.tone}`} key={group.label}>
                        <div className="project-priority-decision-packet-card-heading">
                          <div>
                            <span>{group.label}</span>
                            <small>{group.summary}</small>
                          </div>
                          <button
                            aria-label={`处理：${group.label}`}
                            className="secondary-action compact"
                            onClick={group.onAction}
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
                <section aria-label="委员会校准分歧" className="project-priority-calibration-queue">
                  <div className="project-priority-calibration-queue-heading">
                    <span>校准分歧</span>
                    <strong>{priorityCalibrationGaps.length}</strong>
                    <small>优先讨论 AI 建议分和委员会分差异最大的项目。</small>
                  </div>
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
                          onClick={() => setSelectedProjectId(entry.item.id)}
                          type="button"
                        >
                          讨论校准
                        </button>
                      </article>
                    ))}
                  </div>
                </section>
                <section aria-label="优先级发布向导" className="project-priority-publish-guide">
                  <div className="project-priority-publish-guide-heading">
                    <span>发布闭环</span>
                    <strong>{rankedItems.length} 个项目</strong>
                    <small>发布后由项目频道用讨论区回执确认资源承诺。</small>
                  </div>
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
                {priorityPublishHistory.length > 0 ? (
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
                ) : null}
                <div className="project-priority-table-scroll">
                  <table aria-label="项目优先级表" className="project-priority-table">
                    <thead>
                      <tr>
                        <th>排名</th>
                        <th>项目</th>
                        <th>评估值</th>
                        <th>AI 建议分</th>
                        <th>委员会分</th>
                        <th>状态</th>
                        <th>评审</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rankedItems.map((entry) => (
                        <tr className={entry.item.id === selectedItem.id ? 'selected' : undefined} key={entry.item.id}>
                          <td>#{entry.rank}</td>
                          <td>
                            <button
                              aria-label={`选择项目：${entry.item.title}`}
                              onClick={() => setSelectedProjectId(entry.item.id)}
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
                            </button>
                          </td>
                          <td className="project-priority-evaluation-values">
                            {formatEvaluationBreakdown(entry.item, selectedModelId)}
                          </td>
                          <td>{formatScore(entry.score.score)}</td>
                          <td>{formatCommitteeScore(entry)}</td>
                          <td>{statusLabelByStatus[entry.item.status]}</td>
                          <td>
                            <span className={`project-priority-review-pill ${entry.review.status}`}>
                              {reviewLabelByStatus[entry.review.status]}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button
                  aria-label="新建立项"
                  className="project-priority-create-fab"
                  onClick={handleCreateProject}
                  type="button"
                >
                  + 新建立项
                </button>
              </section>

              <section aria-label="项目优先级矩阵" className="project-priority-panel project-priority-matrix-panel">
                <div className="project-priority-section-heading">
                  <div>
                    <h3>二象限 / 四象限判断图</h3>
                    <p>点击项目名称即可打开右侧详情；Y 轴代表价值，X 轴代表投入。</p>
                  </div>
                </div>
                <div className="project-priority-matrix">
                  <span className="project-priority-quadrant top-left">高价值 / 低投入</span>
                  <span className="project-priority-quadrant top-right">高价值 / 高投入</span>
                  <span className="project-priority-quadrant bottom-left">低投入补强</span>
                  <span className="project-priority-quadrant bottom-right">暂缓或重构</span>
                  <span className="project-priority-axis y">Value / impact / delay cost</span>
                  <span className="project-priority-axis x">Effort / cost / job size</span>
                  {matrixPoints.map((point) => (
                    <button
                      aria-label={`矩阵选择项目：${point.label}`}
                      className={`project-priority-matrix-point ${point.reviewStatus} ${getMatrixPointEdgeClass(point.xPercent)} ${
                        point.id === selectedItem.id ? 'selected' : ''
                      }`}
                      key={point.id}
                      onClick={() => setSelectedProjectId(point.id)}
                      style={{
                        bottom: `${point.yPercent}%`,
                        left: `${point.xPercent}%`,
                      }}
                      type="button"
                    >
                      <span aria-hidden="true" />
                      <strong>{point.label}</strong>
                    </button>
                  ))}
                </div>
              </section>
            </section>
          ) : (
            renderScenarioPanel()
          )}
        </main>

        {shouldShowProjectInspector ? (
          <aside aria-label="项目优先级详情" className="project-priority-inspector">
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
