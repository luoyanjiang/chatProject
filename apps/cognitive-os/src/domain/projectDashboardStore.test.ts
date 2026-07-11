import { beforeEach, describe, expect, it } from 'vitest';
import {
  createProjectDashboardMeeting,
  createProjectDashboardMember,
  getProjectDashboardOverride,
  resetProjectDashboardOverridesForTest,
  setProjectDashboardMeetings,
  setProjectDashboardMembers,
  withMemberEdits,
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
});
