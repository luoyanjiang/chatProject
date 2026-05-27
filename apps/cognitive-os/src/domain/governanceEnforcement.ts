import type { ChannelGovernanceRole, ChannelMember, RiskLevel } from './types';

export type GovernanceProtectedOperation =
  | 'channel_knowledge_packet_review'
  | 'channel_idea_candidate_review'
  | 'idea_owner_assignment'
  | 'channel_member_invite'
  | 'channel_member_manage'
  | 'channel_ai_role_manage'
  | 'high_risk_action_decision';

export type GovernanceRequiredRole = 'channel_admin' | 'approval_operator';

export interface GovernanceEnforcementRequest {
  operation: GovernanceProtectedOperation;
  actor: string;
  channelMembers: ChannelMember[];
  channelId?: string;
  riskLevel?: RiskLevel;
}

export interface GovernanceEnforcementDecision {
  allowed: boolean;
  operation: GovernanceProtectedOperation;
  actor: string;
  actorRole: ChannelGovernanceRole | 'approval_operator' | 'unknown';
  requiredRole: GovernanceRequiredRole;
  requiredApproval: boolean;
  reason: string;
}

const privilegedApprovalActors = new Set(['channel-admin', 'project-admin', 'knowledge-admin', 'platform-admin']);
const highRiskLevels = new Set<RiskLevel>(['L2', 'L3', 'L4']);

const findActorMember = (members: ChannelMember[], actor: string, channelId?: string) =>
  members.find(
    (member) =>
      (!channelId || member.channelId === channelId) &&
      (member.id === actor || member.name === actor || member.role === actor),
  );

const resolveActorRole = (
  members: ChannelMember[],
  actor: string,
  channelId?: string,
): GovernanceEnforcementDecision['actorRole'] => {
  if (privilegedApprovalActors.has(actor)) {
    return 'approval_operator';
  }

  const member = findActorMember(members, actor, channelId);

  if (!member) {
    return 'unknown';
  }

  if (member.kind === 'ai') {
    return member.role.includes('主持') ? 'ai_facilitator' : 'ai_expert_colleague';
  }

  return member.isAdmin ? 'channel_admin' : 'channel_member';
};

const isChannelAdmin = (members: ChannelMember[], actor: string, channelId?: string) => {
  if (actor === 'channel-admin' || actor === 'platform-admin') {
    return true;
  }

  const member = findActorMember(members, actor, channelId);

  return !!member && member.kind === 'human' && !!member.isAdmin;
};

const isApprovalOperator = (members: ChannelMember[], actor: string) =>
  privilegedApprovalActors.has(actor) ||
  members.some((member) => member.kind === 'human' && member.isAdmin && (member.id === actor || member.name === actor));

export function evaluateGovernanceEnforcement({
  actor,
  channelId,
  channelMembers,
  operation,
  riskLevel,
}: GovernanceEnforcementRequest): GovernanceEnforcementDecision {
  const actorRole = resolveActorRole(channelMembers, actor, channelId);

  if (
    operation === 'channel_knowledge_packet_review' ||
    operation === 'channel_idea_candidate_review' ||
    operation === 'idea_owner_assignment'
  ) {
    const allowed = isChannelAdmin(channelMembers, actor, channelId);

    return {
      allowed,
      operation,
      actor,
      actorRole,
      requiredRole: 'channel_admin',
      requiredApproval: true,
      reason: allowed
        ? '频道管理员已确认频道级知识、Idea 推荐或 Owner 指派。'
        : '频道级知识、Idea 推荐和 Owner 指派必须由本频道管理员确认。',
    };
  }

  if (
    operation === 'channel_member_invite' ||
    operation === 'channel_member_manage' ||
    operation === 'channel_ai_role_manage'
  ) {
    const allowed = isChannelAdmin(channelMembers, actor, channelId);

    return {
      allowed,
      operation,
      actor,
      actorRole,
      requiredRole: 'channel_admin',
      requiredApproval: true,
      reason: allowed
        ? '频道成员与 AI 角色治理已由本频道管理员确认。'
        : '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
    };
  }

  const requiresApproval = riskLevel ? highRiskLevels.has(riskLevel) : true;
  const allowed = !requiresApproval || isApprovalOperator(channelMembers, actor);

  return {
    allowed,
    operation,
    actor,
    actorRole,
    requiredRole: 'approval_operator',
    requiredApproval: requiresApproval,
    reason: allowed
      ? requiresApproval
        ? `${riskLevel ?? '高风险'} 动作已由具备审批权限的角色确认。`
        : `${riskLevel ?? '低风险'} 动作可直接执行并留痕。`
      : `${riskLevel ?? '高风险'} 动作需要频道管理员、项目管理员或平台管理员审批。`,
  };
}
