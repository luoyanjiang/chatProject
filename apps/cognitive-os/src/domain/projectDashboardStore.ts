import { useSyncExternalStore } from 'react';
import {
  dashboardInitial,
  dashboardMemberAccent,
  type ProjectDashboardMeeting,
  type ProjectDashboardTeamMember,
} from './projectDashboardModel';

/**
 * 项目仪表盘「例会机制 / 团队成员」的可编辑覆盖层。
 *
 * 设计取舍（诚实记录）：ProjectDashboard 挂在 ChannelsView 内、切频道会被重挂，组件内 useState 会丢；
 * 因此把用户编辑放在这个模块级 store（配合 useSyncExternalStore 订阅），编辑跨频道切换仍在，
 * 会话级持有、刷新后回到 seed —— 与项目立项快照等既有「App 级 useState」编辑数据的持久度一致。
 * 未编辑过的项目 getOverride 返回 undefined，仪表盘照常用 seed 渲染。
 */

export interface ProjectDashboardOverride {
  meetings?: ProjectDashboardMeeting[];
  members?: ProjectDashboardTeamMember[];
}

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

function subscribe(listener: () => void): () => void {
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

export function setProjectDashboardMeetings(projectId: string, meetings: ProjectDashboardMeeting[]): void {
  overrides.set(projectId, { ...overrides.get(projectId), meetings });
  emit();
}

export function setProjectDashboardMembers(projectId: string, members: ProjectDashboardTeamMember[]): void {
  overrides.set(projectId, { ...overrides.get(projectId), members });
  emit();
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

/** 编辑成员字段后，同步 initial（首字母随名字变化）。 */
export function withMemberEdits(
  member: ProjectDashboardTeamMember,
  edits: Partial<Pick<ProjectDashboardTeamMember, 'name' | 'roleLabel' | 'allocationLabel'>>,
): ProjectDashboardTeamMember {
  const next = { ...member, ...edits };
  next.initial = dashboardInitial(next.name);
  return next;
}

/** 订阅覆盖层变化并读取当前项目的 override（用于组件重渲染）。 */
export function useProjectDashboardOverride(projectId: string): ProjectDashboardOverride | undefined {
  useSyncExternalStore(subscribe, getVersion, getVersion);
  return getProjectDashboardOverride(projectId);
}

/** 仅供测试：清空所有覆盖层。 */
export function resetProjectDashboardOverridesForTest(): void {
  overrides.clear();
  version = 0;
  idCounter = 0;
}
