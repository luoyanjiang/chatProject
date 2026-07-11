import type { ChannelGovernancePolicy, ChannelMember } from './types';

/**
 * 项目仪表盘编辑权限。判定收敛在此，并接进频道治理策略统一管理：
 * - 频道治理面板的「成员权限矩阵」新增「仪表盘编辑」列（canEditProjectDashboard），
 *   作为集中授权来源；仪表盘优先按治理矩阵判定当前 actor 是否可编辑。
 * - 授权规则：频道管理员（isAdmin）可编辑；负责人 / Owner / Lead 类角色，以及
 *   产品 / 项目管理 / 运营 / 数据分析等承接角色可编辑；其余成员、AI 成员、邀请未接受者只读。
 * 纯函数，便于测试与在选择器 / 组件层复用。
 */

export interface ProjectDashboardEditPermission {
  canEdit: boolean;
  roleLabel: string;
  reason: string;
}

const EDITOR_ROLE_KEYWORDS = ['负责人', 'owner', 'lead', '主管'];
const EDITOR_ROLE_EXACT = new Set([
  '产品经理',
  '项目管理',
  '项目管理 Agent',
  '运营协同负责人',
  '运营',
  '数据分析',
  '风险审查',
]);

const BLOCKING_INVITATION_STATUSES = new Set(['pending', 'rejected', 'expired']);

function hasEditorRole(role: string): boolean {
  const trimmed = role.trim();
  if (EDITOR_ROLE_EXACT.has(trimmed)) {
    return true;
  }

  const normalized = trimmed.toLocaleLowerCase();
  return EDITOR_ROLE_KEYWORDS.some((keyword) => normalized.includes(keyword.toLocaleLowerCase()));
}

/**
 * 授权核心（供治理矩阵与仪表盘复用）：给定成员的 kind/role/isAdmin/邀请态，是否可编辑仪表盘。
 * 用宽松入参，避免耦合具体成员类型。
 */
export function canRoleEditProjectDashboard(input: {
  kind: string;
  role: string;
  isAdmin?: boolean;
  invitationStatus?: string;
}): boolean {
  if (input.kind !== 'human') {
    return false;
  }

  if (input.invitationStatus && BLOCKING_INVITATION_STATUSES.has(input.invitationStatus)) {
    return false;
  }

  if (input.isAdmin) {
    return true;
  }

  return hasEditorRole(input.role);
}

export function resolveProjectDashboardEditPermission(
  actor?: Pick<ChannelMember, 'kind' | 'role' | 'isAdmin' | 'invitationStatus'>,
): ProjectDashboardEditPermission {
  if (!actor) {
    return { canEdit: false, roleLabel: '访客', reason: '仅项目团队成员与频道管理员可编辑' };
  }

  if (actor.kind !== 'human') {
    return { canEdit: false, roleLabel: actor.role || 'AI 成员', reason: 'AI 成员不可直接编辑仪表盘' };
  }

  if (actor.invitationStatus && BLOCKING_INVITATION_STATUSES.has(actor.invitationStatus)) {
    return { canEdit: false, roleLabel: actor.role || '成员', reason: '成员邀请待确认，暂不可编辑' };
  }

  if (actor.isAdmin) {
    return { canEdit: true, roleLabel: '频道管理员', reason: '频道管理员可编辑' };
  }

  if (actor.role && hasEditorRole(actor.role)) {
    return { canEdit: true, roleLabel: actor.role, reason: `${actor.role} 可编辑` };
  }

  return { canEdit: false, roleLabel: actor.role || '协作成员', reason: '需频道管理员或项目负责人权限' };
}

const GOVERNANCE_ROLE_LABEL: Record<string, string> = {
  channel_admin: '频道管理员',
  channel_member: '协作成员',
  ai_facilitator: 'AI 主持',
  ai_expert_colleague: 'AI 专家',
};

/**
 * 接治理面板：优先按频道治理策略的成员权限矩阵判定当前 actor 是否可编辑仪表盘；
 * 矩阵中查不到该成员时，回退到基于成员身份的判定。
 */
export function resolveProjectDashboardEditPermissionFromPolicy(
  policy: Pick<ChannelGovernancePolicy, 'permissionMatrix'> | undefined,
  actorId: string,
  fallbackActor?: Pick<ChannelMember, 'kind' | 'role' | 'isAdmin' | 'invitationStatus'>,
): ProjectDashboardEditPermission {
  const row = policy?.permissionMatrix.find((candidate) => candidate.memberId === actorId);

  if (row) {
    const roleLabel = GOVERNANCE_ROLE_LABEL[row.governanceRole] ?? row.name;

    return row.canEditProjectDashboard
      ? { canEdit: true, roleLabel, reason: '频道治理面板已授予仪表盘编辑权限' }
      : { canEdit: false, roleLabel, reason: '频道治理面板未授予仪表盘编辑权限' };
  }

  return resolveProjectDashboardEditPermission(fallbackActor);
}
