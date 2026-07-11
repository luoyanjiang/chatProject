import { useSyncExternalStore } from 'react';
import {
  dashboardInitial,
  dashboardMemberAccent,
  milestoneStatusLabel,
  type ProjectDashboardGoalMetric,
  type ProjectDashboardMeeting,
  type ProjectDashboardMilestone,
  type ProjectDashboardOverride,
  type ProjectDashboardTeamMember,
} from './projectDashboardModel';

export type { ProjectDashboardOverride } from './projectDashboardModel';

/**
 * 项目仪表盘可编辑覆盖层（例会 / 团队成员 / 里程碑 / 业务目标）的运行时 store。
 *
 * 设计取舍（诚实记录）：ProjectDashboard 挂在 ChannelsView 内、切频道会被重挂，组件内 useState 会丢；
 * 因此把用户编辑放在这个模块级 store（配合 useSyncExternalStore 订阅）。App 侧再把它与 localStorage
 * 快照层（CognitiveOsSnapshot.projectDashboardOverrides）做双向桥接：加载时 hydrate、变更时回写持久化，
 * 因此编辑既跨频道切换保留、也跨刷新保留。未编辑过的项目 getOverride 返回 undefined，仪表盘用 seed 渲染。
 */

const overrides = new Map<string, ProjectDashboardOverride>();
const listeners = new Set<() => void>();
let version = 0;
let idCounter = 0;

function emit() {
  version += 1;
  for (const listener of listeners) {
    listener();
  }
}

/** 订阅覆盖层变化（App 侧用来回写快照；组件侧经 useSyncExternalStore 使用）。 */
export function subscribeProjectDashboardOverrides(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getVersion(): number {
  return version;
}

export function getProjectDashboardOverride(projectId: string): ProjectDashboardOverride | undefined {
  return overrides.get(projectId);
}

/** 全部覆盖层的快照（回写进 CognitiveOsSnapshot 用）。 */
export function getAllProjectDashboardOverrides(): Record<string, ProjectDashboardOverride> {
  return Object.fromEntries(overrides.entries());
}

/** 由持久化快照灌入覆盖层（App 加载后调用一次）。不触发回写监听（此时尚未订阅回写）。 */
export function hydrateProjectDashboardOverrides(record: Record<string, ProjectDashboardOverride>): void {
  overrides.clear();
  for (const [projectId, override] of Object.entries(record ?? {})) {
    overrides.set(projectId, override);
  }
  emit();
}

function patch(projectId: string, next: ProjectDashboardOverride): void {
  overrides.set(projectId, { ...overrides.get(projectId), ...next });
  emit();
}

export function setProjectDashboardMeetings(projectId: string, meetings: ProjectDashboardMeeting[]): void {
  patch(projectId, { meetings });
}

export function setProjectDashboardMembers(projectId: string, members: ProjectDashboardTeamMember[]): void {
  patch(projectId, { members });
}

export function setProjectDashboardMilestones(projectId: string, milestones: ProjectDashboardMilestone[]): void {
  patch(projectId, { milestones });
}

export function setProjectDashboardGoalStatement(projectId: string, goalStatement: string): void {
  patch(projectId, { goalStatement });
}

export function setProjectDashboardGoalMetrics(projectId: string, goalMetrics: ProjectDashboardGoalMetric[]): void {
  patch(projectId, { goalMetrics });
}

/** 生成一个空白例会（供「添加例会」使用），带唯一 id。 */
export function createProjectDashboardMeeting(): ProjectDashboardMeeting {
  idCounter += 1;

  return {
    id: `meeting-new-${idCounter}`,
    name: '新例会',
    cadenceLabel: '每周一 10:00',
    durationLabel: '30 分钟',
    attendeesLabel: 'Owner + 团队成员',
    nextLabel: '待定',
    agendaLabel: '待定',
  };
}

/** 生成一个新团队成员（供「添加成员」使用），头像色按现有成员数取。 */
export function createProjectDashboardMember(existingCount: number): ProjectDashboardTeamMember {
  idCounter += 1;
  const name = '新成员';

  return {
    id: `member-new-${idCounter}`,
    name,
    roleLabel: '待补充',
    kind: 'member',
    allocationLabel: undefined,
    initial: dashboardInitial(name),
    accent: dashboardMemberAccent(existingCount),
  };
}

/** 生成一个新里程碑（供 list 控件「添加里程碑」使用），默认「待开始」。 */
export function createProjectDashboardMilestone(): ProjectDashboardMilestone {
  idCounter += 1;

  return {
    id: `milestone-new-${idCounter}`,
    title: '新里程碑',
    timeframe: '待定',
    status: 'upcoming',
    statusLabel: milestoneStatusLabel('upcoming'),
    owner: '待指派',
    outcome: '',
  };
}

/** 生成一个新目标 KR（供「添加指标」使用）。 */
export function createProjectDashboardGoalMetric(): ProjectDashboardGoalMetric {
  return {
    label: '新指标',
    targetLabel: '目标 —',
    progressPercent: 0,
    measured: false,
  };
}

/** 编辑成员字段后，同步 initial（首字母随名字变化）。 */
export function withMemberEdits(
  member: ProjectDashboardTeamMember,
  edits: Partial<Pick<ProjectDashboardTeamMember, 'name' | 'roleLabel' | 'allocationLabel'>>,
): ProjectDashboardTeamMember {
  const next = { ...member, ...edits };
  next.initial = dashboardInitial(next.name);
  return next;
}

/** 编辑里程碑字段后，若改了 status 则同步 statusLabel。 */
export function withMilestoneEdits(
  milestone: ProjectDashboardMilestone,
  edits: Partial<Pick<ProjectDashboardMilestone, 'title' | 'timeframe' | 'owner' | 'outcome' | 'status'>>,
): ProjectDashboardMilestone {
  const next = { ...milestone, ...edits };
  if (edits.status) {
    next.statusLabel = milestoneStatusLabel(edits.status);
  }
  return next;
}

/** 订阅覆盖层变化并读取当前项目的 override（用于组件重渲染）。 */
export function useProjectDashboardOverride(projectId: string): ProjectDashboardOverride | undefined {
  useSyncExternalStore(subscribeProjectDashboardOverrides, getVersion, getVersion);
  return getProjectDashboardOverride(projectId);
}

/** 仅供测试：清空所有覆盖层。 */
export function resetProjectDashboardOverridesForTest(): void {
  overrides.clear();
  version = 0;
  idCounter = 0;
}
