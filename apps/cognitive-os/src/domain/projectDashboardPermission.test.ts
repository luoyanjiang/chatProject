import { describe, expect, it } from 'vitest';
import type { ChannelPermissionMatrixRow } from './types';
import {
  resolveProjectDashboardEditPermission,
  resolveProjectDashboardEditPermissionFromPolicy,
} from './projectDashboardPermission';

function buildMatrixRow(overrides: Partial<ChannelPermissionMatrixRow>): ChannelPermissionMatrixRow {
  return {
    memberId: 'member-1',
    name: '成员一',
    kind: 'human',
    governanceRole: 'channel_member',
    canInviteMembers: false,
    canManageAiRoles: false,
    canApproveKnowledge: false,
    canApproveHighRiskActions: false,
    canProposeKnowledge: false,
    canRecommendCrossChannelContent: false,
    canEditProjectDashboard: false,
    ...overrides,
  };
}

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

describe('resolveProjectDashboardEditPermissionFromPolicy', () => {
  it('grants edit when the governance matrix row allows it', () => {
    const policy = {
      permissionMatrix: [
        buildMatrixRow({ memberId: 'member-owner', governanceRole: 'channel_admin', canEditProjectDashboard: true }),
      ],
    };
    const result = resolveProjectDashboardEditPermissionFromPolicy(policy, 'member-owner');
    expect(result.canEdit).toBe(true);
    expect(result.roleLabel).toBe('频道管理员');
    expect(result.reason).toContain('已授予');
  });

  it('denies edit when the matrix row withholds the permission, ignoring the member role', () => {
    const policy = {
      permissionMatrix: [buildMatrixRow({ memberId: 'member-owner', canEditProjectDashboard: false })],
    };
    // 治理矩阵是权威来源：即便回退身份是负责人，矩阵未授予也应只读。
    const result = resolveProjectDashboardEditPermissionFromPolicy(policy, 'member-owner', {
      kind: 'human',
      role: '自营业务负责人',
    });
    expect(result.canEdit).toBe(false);
    expect(result.reason).toContain('未授予');
  });

  it('falls back to member-based resolution when the actor is not in the matrix', () => {
    const policy = { permissionMatrix: [buildMatrixRow({ memberId: 'someone-else' })] };
    const granted = resolveProjectDashboardEditPermissionFromPolicy(policy, 'member-owner', {
      kind: 'human',
      role: '产品经理',
    });
    expect(granted.canEdit).toBe(true);

    const denied = resolveProjectDashboardEditPermissionFromPolicy(policy, 'member-owner', {
      kind: 'human',
      role: '协作成员',
    });
    expect(denied.canEdit).toBe(false);
  });
});
