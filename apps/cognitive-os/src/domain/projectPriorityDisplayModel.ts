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
  // 数据分析读执行数据、产出效果/偏差/趋势洞察，是执行监控与复盘之间的读数视角，复用 handoff 阶段洞察。
  analysis: ['handoff'],
  // 迭代从数据分析洞察提炼下一步动作、反哺更早阶段，是执行数据到复盘/战略之间的读数视角，复用 handoff 阶段洞察。
  iteration: ['handoff'],
  // 可行性是立项前的评估门，与总览/优先级同属组合层视角，复用 portfolio 洞察。
  feasibility: ['portfolio'],
  handoff: ['handoff'],
  intake: ['intake'],
  learning: ['learning'],
  // 执行监控叠在项目跟进之上（同源于跟进快照的健康/告警视角），复用 handoff 阶段洞察。
  monitoring: ['handoff'],
  overview: ['portfolio'],
  priority: ['portfolio'],
  // 路线图是战略拆解与可行性之间的排期视角，同属组合层，复用 portfolio 洞察。
  roadmap: ['portfolio'],
  // 战略拆解是组合层视角，复用 portfolio 洞察（与总览/优先级同源）。
  strategy: ['portfolio'],
};

export const projectChannelIdByTitle: Record<string, string> = {
  C2C专项: 'channel-project-c2c',
  DCN: 'channel-project-dcn',
  加盟商专项: 'channel-franchise',
  品类动效: 'channel-project-category-motion',
  经销模式专项: 'channel-dealer-model',
  自营收车: 'channel-project-owned-cars',
  门店销售: 'channel-store-sales',
};

// F4：把优先级项 → 项目频道 的连接从「易碎的标题字符串」升级为「稳定的项目项 id」。
// 背景（诚实记录调研结论）：demo 优先级项都由 createDemoProjectPriorityItems(hostChannelId) 生成，
// 因此它们的 item.channelId 全部等于工作台宿主频道（channel-project-management），并不指向各自的
// 侧栏项目频道；真正解析到侧栏频道的唯一来源是标题映射 projectChannelIdByTitle。标题会被改名、也可能
// 两个项目撞名，从而静默打断 BRD/跟进/频道 的交叉链接。item.id 是每个项目项已经携带的稳定且唯一的
// 标识，用它做连接键比可变的展示标题更健壮（可抵御改名与撞名）。因此这里新增以 item.id 为键的映射，
// 并把标题映射保留为「历史兜底」（立项快照派生项没有 id-map 条目，仍靠标题或自身 channelId 解析）。
export const projectChannelIdById: Record<string, string> = {
  'project-priority-c2c': 'channel-project-c2c',
  'project-priority-category-motion': 'channel-project-category-motion',
  'project-priority-dcn': 'channel-project-dcn',
  'project-priority-dealer-mode': 'channel-dealer-model',
  'project-priority-franchise': 'channel-franchise',
  'project-priority-owned-car-purchase': 'channel-project-owned-cars',
  'project-priority-store-sales': 'channel-store-sales',
};

// F4：项目频道 id → 侧栏频道 handle（频道名），仅用于「身份线索」的展示（# 频道名）。
export const projectChannelHandleById: Record<string, string> = {
  'channel-dealer-model': '经销模式专项',
  'channel-franchise': '加盟商专项',
  'channel-project-c2c': 'C2C专项',
  'channel-project-category-motion': '品类动效',
  'channel-project-dcn': 'DCN',
  'channel-project-owned-cars': '自营收车',
  'channel-store-sales': '门店销售',
};

interface ProjectChannelLinkSource {
  id?: string;
  title?: string;
  channelId?: string;
}

// F4：所有连接口径集中于此。优先稳定 id，其次历史标题映射，最后回退到项目项自身的 channelId。
export function resolveProjectChannelId(item: ProjectChannelLinkSource & { channelId: string }): string;
export function resolveProjectChannelId(item: ProjectChannelLinkSource): string | undefined;
export function resolveProjectChannelId(item: ProjectChannelLinkSource): string | undefined {
  return (
    (item.id ? projectChannelIdById[item.id] : undefined) ??
    (item.title ? projectChannelIdByTitle[item.title] : undefined) ??
    item.channelId
  );
}

// F4：解析出的项目频道 handle（频道名）。未登记的频道返回 undefined，让身份线索保持隐藏。
export const resolveProjectChannelHandle = (item: ProjectChannelLinkSource): string | undefined => {
  const channelId = resolveProjectChannelId(item);
  return channelId ? projectChannelHandleById[channelId] : undefined;
};
