import type { ProjectPriorityItem } from './projectPriority';

/**
 * 项目仪表盘（项目频道「项目仪表盘」tab）领域模型。
 *
 * 口径与来源（诚实记录）：
 * - 项目名 / Owner / 业务目标 / 关键假设 直接取自项目本身的 ProjectPriorityItem（真实数据）。
 * - 关键假设的验证/证伪结论与「数据分析 · 战役达成成效盘」同源：都从 item.assumptions 起步、默认「待验证」，
 *   由上线效果回写后才落定，因此两页天然对账一致。
 * - 执行快照（总体进度、健康、里程碑状态与日期、例会机制、团队成员 roster、待办）由 ProjectDashboardSeed 提供：
 *   这些是项目基础记录里尚未承载的「执行期」信息，属本轮新建的数据源。未提供 seed 的项目走确定性兜底，
 *   如实呈现「筹备中 / 尚未登记」空态，不臆造进度或成员。
 */

export type ProjectDashboardTone = 'good' | 'warning' | 'critical' | 'neutral';
export type ProjectDashboardMilestoneStatus = 'done' | 'in_progress' | 'upcoming' | 'at_risk';
export type ProjectDashboardDueTone = 'soon' | 'overdue' | 'normal';
export type ProjectDashboardTeamKind = 'owner' | 'partner' | 'member';
export type ProjectDashboardAssumptionOutcome = 'validated' | 'invalidated' | 'pending';

export interface ProjectDashboardMilestone {
  id: string;
  title: string;
  timeframe: string;
  status: ProjectDashboardMilestoneStatus;
  statusLabel: string;
  owner: string;
  outcome: string;
}

export interface ProjectDashboardMeeting {
  id: string;
  name: string;
  cadenceLabel: string;
  durationLabel: string;
  attendeesLabel: string;
  nextLabel: string;
  agendaLabel: string;
}

export interface ProjectDashboardTeamMember {
  id: string;
  name: string;
  roleLabel: string;
  kind: ProjectDashboardTeamKind;
  allocationLabel?: string;
  initial: string;
  accent: string;
}

export interface ProjectDashboardTodo {
  id: string;
  title: string;
  meta: string;
  dueLabel: string;
  dueTone: ProjectDashboardDueTone;
}

export interface ProjectDashboardGoalMetric {
  label: string;
  targetLabel: string;
  progressPercent: number;
  measured: boolean;
}

export interface ProjectDashboardAssumption {
  statement: string;
  outcome: ProjectDashboardAssumptionOutcome;
  outcomeLabel: string;
}

export interface ProjectDashboardRelation {
  key: string;
  icon: string;
  label: string;
  hint: string;
}

export interface ProjectDashboardModel {
  projectId: string;
  channelId: string;
  title: string;
  handle: string;
  betTitle?: string;
  stageLabel: string;
  healthLabel: string;
  healthTone: ProjectDashboardTone;
  progressPercent: number;
  requirementDone: number;
  requirementTotal: number;
  targetDeltaLabel?: string;
  riskStars: number;
  riskLabel: string;
  effectLabel: string;
  effectTone: ProjectDashboardTone;
  nextCheckpointLabel: string;
  goalStatement: string;
  goalMetrics: ProjectDashboardGoalMetric[];
  assumptions: ProjectDashboardAssumption[];
  milestones: ProjectDashboardMilestone[];
  todos: ProjectDashboardTodo[];
  owner: ProjectDashboardTeamMember;
  partners: ProjectDashboardTeamMember[];
  members: ProjectDashboardTeamMember[];
  meetings: ProjectDashboardMeeting[];
  relations: ProjectDashboardRelation[];
}

/** 一个项目的「执行快照」种子（本轮新建的三块数据 + 进度/健康）。 */
export interface ProjectDashboardSeed {
  stageLabel: string;
  healthLabel: string;
  healthTone: ProjectDashboardTone;
  progressPercent: number;
  requirementDone: number;
  requirementTotal: number;
  targetDeltaLabel?: string;
  riskStars: number;
  riskLabel: string;
  effectLabel: string;
  effectTone: ProjectDashboardTone;
  nextCheckpointLabel: string;
  goalMetrics: ProjectDashboardGoalMetric[];
  assumptionOutcomes?: ProjectDashboardAssumptionOutcome[];
  milestones: Array<{
    title: string;
    timeframe: string;
    status: ProjectDashboardMilestoneStatus;
    owner: string;
    outcome: string;
  }>;
  todos: ProjectDashboardTodo[];
  partners: Array<{ name: string; roleLabel: string }>;
  members: Array<{ name: string; roleLabel: string; allocationLabel?: string }>;
  meetings: ProjectDashboardMeeting[];
}

const MILESTONE_STATUS_LABEL: Record<ProjectDashboardMilestoneStatus, string> = {
  done: '已完成',
  in_progress: '进行中',
  upcoming: '待开始',
  at_risk: '风险',
};

/** 里程碑状态标签（供 list 控件的状态列复用）。 */
export function milestoneStatusLabel(status: ProjectDashboardMilestoneStatus): string {
  return MILESTONE_STATUS_LABEL[status];
}

/** 里程碑状态下拉选项（list 控件编辑态）。 */
export const PROJECT_DASHBOARD_MILESTONE_STATUS_OPTIONS: Array<{
  value: ProjectDashboardMilestoneStatus;
  label: string;
}> = (['upcoming', 'in_progress', 'done', 'at_risk'] as const).map((value) => ({
  value,
  label: MILESTONE_STATUS_LABEL[value],
}));

/**
 * 项目仪表盘可编辑覆盖层：例会 / 团队成员 / 里程碑 / 业务目标陈述 / 目标 KR。
 * 持久化进 CognitiveOsSnapshot；均为可 JSON 序列化的纯对象。未编辑的维度留空、回落到 seed。
 */
export interface ProjectDashboardOverride {
  meetings?: ProjectDashboardMeeting[];
  members?: ProjectDashboardTeamMember[];
  milestones?: ProjectDashboardMilestone[];
  goalStatement?: string;
  goalMetrics?: ProjectDashboardGoalMetric[];
}

const ASSUMPTION_OUTCOME_LABEL: Record<ProjectDashboardAssumptionOutcome, string> = {
  validated: '已验证',
  invalidated: '已证伪',
  pending: '待验证',
};

const OWNER_ACCENT = '#5e6ad2';
const PARTNER_ACCENTS = ['#0e8f8f', '#c07f1a', '#2563eb'];
const MEMBER_ACCENTS = ['#2563eb', '#7c5cff', '#0e8f8f', '#c9382e', '#2f9e44', '#5e6ad2'];

/** 首字母头像取字（供仪表盘 roster 编辑复用）。 */
export function dashboardInitial(name: string): string {
  return name.trim().charAt(0) || '·';
}

/** 按序号取一个团队成员头像色（编辑新增成员时复用同一调色板）。 */
export function dashboardMemberAccent(index: number): string {
  return MEMBER_ACCENTS[((index % MEMBER_ACCENTS.length) + MEMBER_ACCENTS.length) % MEMBER_ACCENTS.length];
}

function initialOf(name: string): string {
  return dashboardInitial(name);
}

function toMember(
  name: string,
  roleLabel: string,
  kind: ProjectDashboardTeamKind,
  index: number,
  allocationLabel?: string,
): ProjectDashboardTeamMember {
  const accent =
    kind === 'owner'
      ? OWNER_ACCENT
      : kind === 'partner'
        ? PARTNER_ACCENTS[index % PARTNER_ACCENTS.length]
        : MEMBER_ACCENTS[index % MEMBER_ACCENTS.length];

  return {
    id: `${kind}-${index}-${name}`,
    name,
    roleLabel,
    kind,
    allocationLabel,
    initial: initialOf(name),
    accent,
  };
}

function buildRelations(betTitle?: string): ProjectDashboardRelation[] {
  const relations: ProjectDashboardRelation[] = [];

  if (betTitle) {
    relations.push({ key: 'bet', icon: '🎯', label: `必赢战役 · ${betTitle}`, hint: '对齐' });
  }

  relations.push(
    { key: 'analysis', icon: '📊', label: '数据分析 · 战役达成成效盘', hint: '成效' },
    { key: 'monitoring', icon: '🩺', label: '执行监控 · 健康台账', hint: '健康' },
    { key: 'learning', icon: '🔁', label: '复盘管理 · 四问结项复盘卡', hint: '复盘' },
  );

  return relations;
}

/**
 * 当项目没有执行快照 seed 时，从项目基础记录派生一个如实的兜底仪表盘：
 * 目标 / 假设 / Owner 用真实字段；进度与执行信息按「筹备中」空态呈现，不臆造。
 */
function deriveFallbackSeed(item: ProjectPriorityItem): ProjectDashboardSeed {
  const isApproved = item.status === 'approved';
  const fallbackMilestones = (item.milestones ?? []).slice(0, 4).map((milestone, index) => ({
    title: milestone.title,
    timeframe: milestone.timeframe,
    status: (isApproved && index === 0 ? 'in_progress' : 'upcoming') as ProjectDashboardMilestoneStatus,
    owner: milestone.owner,
    outcome: milestone.outcome,
  }));

  return {
    stageLabel: isApproved ? '待启动' : '筹备中',
    healthLabel: '未开始',
    healthTone: 'neutral',
    progressPercent: 0,
    requirementDone: 0,
    requirementTotal: 0,
    riskStars: 0,
    riskLabel: '未评估',
    effectLabel: '未开始',
    effectTone: 'neutral',
    nextCheckpointLabel: isApproved ? '待排期启动' : '待立项推进',
    goalMetrics: [],
    milestones: fallbackMilestones,
    todos: [],
    partners: [],
    members: [],
    meetings: [],
  };
}

export function buildProjectDashboardModel(
  item: ProjectPriorityItem,
  context: {
    channelId: string;
    handle: string;
    betTitle?: string;
    seed?: ProjectDashboardSeed;
  },
): ProjectDashboardModel {
  const seed = context.seed ?? deriveFallbackSeed(item);
  const assumptions: ProjectDashboardAssumption[] = item.assumptions.map((statement, index) => {
    const outcome = seed.assumptionOutcomes?.[index] ?? 'pending';

    return { statement, outcome, outcomeLabel: ASSUMPTION_OUTCOME_LABEL[outcome] };
  });

  return {
    projectId: item.id,
    channelId: context.channelId,
    title: item.title,
    handle: context.handle,
    betTitle: context.betTitle,
    stageLabel: seed.stageLabel,
    healthLabel: seed.healthLabel,
    healthTone: seed.healthTone,
    progressPercent: seed.progressPercent,
    requirementDone: seed.requirementDone,
    requirementTotal: seed.requirementTotal,
    targetDeltaLabel: seed.targetDeltaLabel,
    riskStars: seed.riskStars,
    riskLabel: seed.riskLabel,
    effectLabel: seed.effectLabel,
    effectTone: seed.effectTone,
    nextCheckpointLabel: seed.nextCheckpointLabel,
    goalStatement: item.goal,
    goalMetrics: seed.goalMetrics,
    assumptions,
    milestones: seed.milestones.map((milestone, index) => ({
      id: `milestone-${index}-${milestone.title}`,
      title: milestone.title,
      timeframe: milestone.timeframe,
      status: milestone.status,
      statusLabel: MILESTONE_STATUS_LABEL[milestone.status],
      owner: milestone.owner,
      outcome: milestone.outcome,
    })),
    todos: seed.todos,
    owner: toMember(item.owner, '项目 Owner', 'owner', 0),
    partners: seed.partners.map((partner, index) =>
      toMember(partner.name, partner.roleLabel, 'partner', index),
    ),
    members: seed.members.map((member, index) =>
      toMember(member.name, member.roleLabel, 'member', index, member.allocationLabel),
    ),
    meetings: seed.meetings,
    relations: buildRelations(context.betTitle),
  };
}

/** 汇总仪表盘顶部要用的几个数字，方便测试与复用。 */
export function summarizeProjectDashboard(model: ProjectDashboardModel): {
  milestoneDone: number;
  milestoneTotal: number;
  todoCount: number;
  teamCount: number;
  meetingCount: number;
} {
  return {
    milestoneDone: model.milestones.filter((milestone) => milestone.status === 'done').length,
    milestoneTotal: model.milestones.length,
    todoCount: model.todos.length,
    teamCount: 1 + model.partners.length + model.members.length,
    meetingCount: model.meetings.length,
  };
}
