import { describe, expect, it } from 'vitest';
import { resolveProjectDashboardEditPermission } from './projectDashboardPermission';

describe('resolveProjectDashboardEditPermission', () => {
  it('channel admins can edit', () => {
    const result = resolveProjectDashboardEditPermission({ kind: 'human', role: '协作成员', isAdmin: true });
    expect(result.canEdit).toBe(true);
    expect(result.roleLabel).toBe('频道管理员');
  });

  it('负责人 / owner-style roles can edit', () => {
    expect(resolveProjectDashboardEditPermission({ kind: 'human', role: '自营业务负责人' }).canEdit).toBe(true);
    expect(resolveProjectDashboardEditPermission({ kind: 'human', role: '产品经理' }).canEdit).toBe(true);
    expect(resolveProjectDashboardEditPermission({ kind: 'human', role: 'Project Lead' }).canEdit).toBe(true);
  });

  it('plain collaborators are read-only', () => {
    const result = resolveProjectDashboardEditPermission({ kind: 'human', role: '协作成员' });
    expect(result.canEdit).toBe(false);
    expect(result.reason).toContain('权限');
  });

  it('AI members and non-members are read-only', () => {
    expect(resolveProjectDashboardEditPermission({ kind: 'ai', role: '数据分析 AI', isAdmin: false }).canEdit).toBe(
      false,
    );
    expect(resolveProjectDashboardEditPermission(undefined).canEdit).toBe(false);
  });

  it('members with a pending invitation cannot edit yet', () => {
    const result = resolveProjectDashboardEditPermission({
      kind: 'human',
      role: '产品经理',
      invitationStatus: 'pending',
    });
    expect(result.canEdit).toBe(false);
    expect(result.reason).toContain('邀请');
  });
});
