import type { ProjectPriorityItem } from './projectPriority';
import {
  buildProjectDashboardModel,
  type ProjectDashboardModel,
  type ProjectDashboardSeed,
} from './projectDashboardModel';
import { projectChannelHandleById, projectChannelIdById } from './projectPriorityDisplayModel';

/**
 * 项目 → 承接必赢战役标题（用于仪表盘头部的战役 chip 与关联区）。
 * 仅登记已知的真实/演示对应关系；未登记的项目不显示战役 chip。
 */
const PROJECT_BET_TITLE_BY_ID: Record<string, string> = {
  'project-priority-owned-car-purchase': '做强自营收车履约效率',
};

/**
 * 各项目的「执行快照」种子（本轮新建的三块数据：例会机制 / 里程碑状态·日期 / 团队成员 roster，
 * 外加总体进度与健康）。当前只有「自营收车」是真实在执行的项目，因此只为它落一份完整快照；
 * 其余项目走确定性兜底（筹备中空态），不臆造进度或成员。
 */
export const PROJECT_DASHBOARD_SEEDS: Record<string, ProjectDashboardSeed> = {
  'project-priority-owned-car-purchase': {
    stageLabel: '上线观察',
    healthLabel: '按节奏',
    healthTone: 'good',
    progressPercent: 70,
    requirementDone: 7,
    requirementTotal: 10,
    targetDeltaLabel: '领先目标 10pts',
    riskStars: 2,
    riskLabel: '可控 · 按里程碑观察',
    effectLabel: '待回收',
    effectTone: 'warning',
    nextCheckpointLabel: '全量 + 复盘 · 2026-07',
    assumptionOutcomes: ['pending', 'pending'],
    goalMetrics: [
      { label: '有效线索响应时长', targetLabel: '目标 -30%', progressPercent: 38, measured: false },
      { label: '高价值车源处理覆盖率', targetLabel: '目标 85%', progressPercent: 52, measured: false },
      { label: '履约异常率', targetLabel: '目标 -10%', progressPercent: 30, measured: false },
    ],
    milestones: [
      {
        title: '立项通过',
        timeframe: '2026-04',
        status: 'done',
        owner: '自营业务负责人',
        outcome: '评审通过，进入排期与优先级发布。',
      },
      {
        title: 'MVP 上线（估价 + 跟进）',
        timeframe: '2026-05',
        status: 'done',
        owner: '后端 / 前端',
        outcome: '核心估价与门店跟进链路上线。',
      },
      {
        title: '灰度放量 30%',
        timeframe: '2026-06',
        status: 'in_progress',
        owner: '运营 / 数据',
        outcome: '试点门店放量，采集响应时长与覆盖率读数。',
      },
      {
        title: '全量 + 结项复盘',
        timeframe: '2026-07',
        status: 'upcoming',
        owner: '自营业务负责人 / 委员会',
        outcome: '回收效果、验证假设并进入复盘归档。',
      },
    ],
    todos: [
      {
        id: 'todo-effect',
        title: '补充上线效果读数与样本口径',
        meta: '数据分析 · 阻塞「效果回收」门禁',
        dueLabel: '本周',
        dueTone: 'soon',
      },
      {
        id: 'todo-priority',
        title: '确认剩余 3 个需求的优先级',
        meta: 'Owner · 需求 List 7/10 已完成',
        dueLabel: '逾期风险',
        dueTone: 'overdue',
      },
      {
        id: 'todo-metric',
        title: '锁定指标口径、对照组与异常剔除',
        meta: '数据 · 复盘验收前置',
        dueLabel: '本周',
        dueTone: 'soon',
      },
      {
        id: 'todo-sync',
        title: '同步评审结论与上线变更到项目频道',
        meta: '项目管理 Agent · 沟通闭环',
        dueLabel: '跟进中',
        dueTone: 'normal',
      },
    ],
    partners: [
      { name: '数据平台负责人', roleLabel: '合伙人 · 数据支撑' },
      { name: '增长负责人', roleLabel: '合伙人 · 业务增长' },
    ],
    members: [
      { name: '后端工程', roleLabel: '估价 / 跟进服务', allocationLabel: '60%' },
      { name: '前端工程', roleLabel: '门店工作台', allocationLabel: '40%' },
      { name: '数据分析', roleLabel: '效果口径 / 看板', allocationLabel: '50%' },
      { name: '产品经理', roleLabel: '需求 / 验收', allocationLabel: '35%' },
      { name: '运营', roleLabel: '门店落地', allocationLabel: '30%' },
    ],
    meetings: [
      {
        id: 'meeting-weekly',
        name: '项目周会',
        cadenceLabel: '每周一 10:00',
        durationLabel: '30 分钟',
        attendeesLabel: 'Owner + 团队成员',
        nextLabel: '下次 07-13（周一）',
        agendaLabel: '放量进度 / 阻塞',
      },
      {
        id: 'meeting-biweekly',
        name: '双周指标评审',
        cadenceLabel: '隔周三 15:00',
        durationLabel: '45 分钟',
        attendeesLabel: 'Owner + 数据分析',
        nextLabel: '下次 07-15',
        agendaLabel: '响应时长 / 覆盖率读数',
      },
      {
        id: 'meeting-monthly',
        name: '月度战役复盘',
        cadenceLabel: '每月末',
        durationLabel: '60 分钟',
        attendeesLabel: '合伙人 + 项目委员会',
        nextLabel: '下次 07-31',
        agendaLabel: '假设验证 / 效果回收',
      },
    ],
  },
};

export interface ResolveProjectDashboardOptions {
  seeds?: Record<string, ProjectDashboardSeed>;
  betTitleById?: Record<string, string>;
}

/**
 * 由「当前项目频道 id」解析出该项目的仪表盘模型。
 * 通过稳定的 projectChannelIdById 反查项目项（抵御改名/撞名），未命中项目频道返回 null。
 */
export function resolveProjectDashboardModel(
  channelId: string,
  projects: ProjectPriorityItem[],
  options: ResolveProjectDashboardOptions = {},
): ProjectDashboardModel | null {
  const project = projects.find((item) => projectChannelIdById[item.id] === channelId);

  if (!project) {
    return null;
  }

  const seeds = options.seeds ?? PROJECT_DASHBOARD_SEEDS;
  const betTitleById = options.betTitleById ?? PROJECT_BET_TITLE_BY_ID;

  return buildProjectDashboardModel(project, {
    channelId,
    handle: projectChannelHandleById[channelId] ?? project.title,
    betTitle: betTitleById[project.id],
    seed: seeds[project.id],
  });
}

/** 判断某频道是否是可展示项目仪表盘的项目频道（在 projectChannelIdById 反向表内）。 */
export function isProjectDashboardChannel(channelId: string): boolean {
  return Object.values(projectChannelIdById).includes(channelId);
}
