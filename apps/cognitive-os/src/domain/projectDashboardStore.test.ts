import { beforeEach, describe, expect, it } from 'vitest';
import {
  createProjectDashboardGoalMetric,
  createProjectDashboardMeeting,
  createProjectDashboardMember,
  createProjectDashboardMilestone,
  getAllProjectDashboardOverrides,
  getProjectDashboardOverride,
  hydrateProjectDashboardOverrides,
  resetProjectDashboardOverridesForTest,
  setProjectDashboardGoalMetrics,
  setProjectDashboardGoalStatement,
  setProjectDashboardMeetings,
  setProjectDashboardMembers,
  setProjectDashboardMilestones,
  withMemberEdits,
  withMilestoneEdits,
} from './projectDashboardStore';

describe('projectDashboardStore', () => {
  beforeEach(() => {
    resetProjectDashboardOverridesForTest();
  });

  it('returns undefined until a project is edited', () => {
    expect(getProjectDashboardOverride('p1')).toBeUndefined();
  });

  it('stores meetings and members independently per project', () => {
    const meeting = createProjectDashboardMeeting();
    setProjectDashboardMeetings('p1', [meeting]);
    const member = createProjectDashboardMember(0);
    setProjectDashboardMembers('p1', [member]);

    const override = getProjectDashboardOverride('p1');
    expect(override?.meetings).toHaveLength(1);
    expect(override?.members).toHaveLength(1);
    // editing one project does not leak into another
    expect(getProjectDashboardOverride('p2')).toBeUndefined();
  });

  it('creates new items with unique ids and a member avatar accent', () => {
    const m1 = createProjectDashboardMeeting();
    const m2 = createProjectDashboardMeeting();
    expect(m1.id).not.toBe(m2.id);

    const member = createProjectDashboardMember(2);
    expect(member.kind).toBe('member');
    expect(member.initial).toBe('新');
    expect(member.accent).toMatch(/^#/);
  });

  it('syncs the avatar initial when the member name is edited', () => {
    const member = createProjectDashboardMember(0);
    const edited = withMemberEdits(member, { name: '张三', roleLabel: '后端' });
    expect(edited.name).toBe('张三');
    expect(edited.initial).toBe('张');
    expect(edited.roleLabel).toBe('后端');
    // original is untouched (pure update)
    expect(member.name).toBe('新成员');
  });

  it('allows clearing the allocation label', () => {
    const member = createProjectDashboardMember(0);
    const edited = withMemberEdits(member, { allocationLabel: undefined });
    expect(edited.allocationLabel).toBeUndefined();
  });

  it('stores milestones, goal statement and goal metrics on the same override', () => {
    setProjectDashboardMilestones('p1', [createProjectDashboardMilestone()]);
    setProjectDashboardGoalStatement('p1', 'Q3 目标：响应时长 -30%');
    setProjectDashboardGoalMetrics('p1', [createProjectDashboardGoalMetric()]);

    const override = getProjectDashboardOverride('p1');
    expect(override?.milestones).toHaveLength(1);
    expect(override?.goalStatement).toBe('Q3 目标：响应时长 -30%');
    expect(override?.goalMetrics).toHaveLength(1);
  });

  it('new milestones default to 待开始 and metrics to un-measured', () => {
    const milestone = createProjectDashboardMilestone();
    expect(milestone.status).toBe('upcoming');
    expect(milestone.statusLabel).toBe('待开始');

    const metric = createProjectDashboardGoalMetric();
    expect(metric.measured).toBe(false);
  });

  it('syncs milestone status label when the status changes', () => {
    const milestone = createProjectDashboardMilestone();
    const edited = withMilestoneEdits(milestone, { status: 'done', title: '灰度放量' });
    expect(edited.status).toBe('done');
    expect(edited.statusLabel).toBe('已完成');
    expect(edited.title).toBe('灰度放量');
  });

  it('hydrates from and exports back to a persisted record (localStorage snapshot bridge)', () => {
    setProjectDashboardGoalStatement('p1', '原始目标');
    const exported = getAllProjectDashboardOverrides();
    expect(exported.p1.goalStatement).toBe('原始目标');

    // simulate reload: clear + hydrate from persisted snapshot
    resetProjectDashboardOverridesForTest();
    expect(getProjectDashboardOverride('p1')).toBeUndefined();
    hydrateProjectDashboardOverrides(exported);
    expect(getProjectDashboardOverride('p1')?.goalStatement).toBe('原始目标');
  });
});
