import type { ChannelMember } from './types';

/**
 * 项目仪表盘编辑权限。基于当前 actor 的频道成员身份判定：
 * - 频道管理员（isAdmin）可编辑；
 * - 「负责人 / Owner / Lead」类角色，以及产品/项目管理/运营/数据分析等承接角色可编辑；
 * - 其余成员、AI 成员、以及邀请未接受者只读；
 * - 非频道成员（解析不到成员）只读。
 * 纯函数，便于测试与在组件层复用。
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
  const normalized = role.trim().toLocaleLowerCase();
  if (EDITOR_ROLE_EXACT.has(role.trim())) {
    return true;
  }

  return EDITOR_ROLE_KEYWORDS.some((keyword) => normalized.includes(keyword.toLocaleLowerCase()));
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
