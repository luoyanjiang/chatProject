import type {
  ProjectManagementAiInsight,
  ProjectManagementScenarioKey,
  ProjectPriorityItem,
  ProjectPriorityReviewStatus,
} from './projectPriority';
import type { ProjectChannelStage, ProjectResourcePressure, ProjectRiskLevel } from './projectChannelGovernance';
import type { ProjectLifecycleStage } from './projectLifecycleEvents';

export const statusLabelByStatus: Record<ProjectPriorityItem['status'], string> = {
  approved: '已批准',
  deferred: '暂缓',
  draft: '草稿',
  submitted: '已提交',
};

export const reviewLabelByStatus: Record<ProjectPriorityReviewStatus, string> = {
  blocked: '阻塞',
  needs_review: '需修订',
  ready: '就绪',
};

export const projectStageLabelByStage: Record<ProjectChannelStage, string> = {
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

export const projectRiskLabelByLevel: Record<ProjectRiskLevel, string> = {
  critical: '关键风险',
  normal: '正常',
  warning: '需关注',
};

export const projectResourcePressureLabelByLevel: Record<ProjectResourcePressure, string> = {
  high: '高压力',
  low: '低压力',
  medium: '中压力',
};

export const projectLifecycleStageLabelByStage: Record<ProjectLifecycleStage, string> = {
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

export const projectManagementLifecycleProjectionNow = '2026-07-02T12:00:00.000Z';
export const projectManagementCommitteeReceiptCheckNow = '2026-07-03T02:30:00.000Z';

export const projectStatusDistributionPalette = ['#0b5cad', '#475569', '#d97706', '#2563eb', '#16a34a', '#9333ea'];

export type ProjectInspectorSectionKey = 'overview' | 'score' | 'charter' | 'ai' | 'decision' | 'handoff';

export type ProjectLifecycleStep = {
  description: string;
  label: string;
  scenario: ProjectManagementScenarioKey;
};

export const projectInspectorSections: Array<{ key: ProjectInspectorSectionKey; label: string }> = [
  { key: 'overview', label: '概览' },
  { key: 'score', label: '评分' },
  { key: 'charter', label: '立项书' },
  { key: 'ai', label: 'AI评审' },
  { key: 'decision', label: '决策' },
  { key: 'handoff', label: '交接' },
];

export const insightToneLabel: Record<ProjectManagementAiInsight['tone'], string> = {
  info: '提示',
  success: '就绪',
  warning: '需关注',
};

export const aiInsightStagesByScenario: Record<ProjectManagementScenarioKey, ProjectManagementAiInsight['stage'][]> = {
  decision: ['decision'],
  handoff: ['handoff'],
  intake: ['intake'],
  learning: ['learning'],
  overview: ['portfolio'],
  priority: ['portfolio'],
};

export const activeLifecycleLabelByScenario: Record<ProjectManagementScenarioKey, string> = {
  decision: '立项评审',
  handoff: '项目跟进',
  intake: '立项评审',
  learning: '结项复盘',
  overview: '项目总览',
  priority: '优先级排序',
};

export const projectLifecycleSteps: ProjectLifecycleStep[] = [
  { description: '组织层扫描所有项目状态', label: '项目总览', scenario: 'overview' },
  { description: '机会来自领域频道讨论', label: '领域讨论', scenario: 'overview' },
  { description: 'BRD 在项目频道 Canvas 完成', label: 'BRD Canvas', scenario: 'intake' },
  { description: '评委在讨论区评论和投票', label: '立项评审', scenario: 'intake' },
  { description: '委员会校准参数并排序', label: '优先级排序', scenario: 'priority' },
  { description: '跟踪需求、风险和效果', label: '项目跟进', scenario: 'handoff' },
  { description: '结项后沉淀经验和假设', label: '结项复盘', scenario: 'learning' },
];

export const projectChannelIdByTitle: Record<string, string> = {
  C2C专项: 'channel-project-c2c',
  DCN: 'channel-project-dcn',
  加盟商专项: 'channel-franchise',
  品类动效: 'channel-project-category-motion',
  经销模式专项: 'channel-dealer-model',
  自营收车: 'channel-project-owned-cars',
  门店销售: 'channel-store-sales',
};
