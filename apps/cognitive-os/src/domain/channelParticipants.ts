import type { AuditEvent, Channel, ChannelGovernancePolicy, ChannelGovernanceRole, ChannelMember, ChannelMessage } from './types';

export interface ChannelParticipantMutationInput {
  actorId: string;
  actorName: string;
  channel: Channel;
  existingMembers: ChannelMember[];
  memberName?: string;
  now: string;
  role?: string;
}

export interface AddAiRoleInput extends ChannelParticipantMutationInput {
  aiMode?: Channel['aiMode'];
  aiName?: string;
  role?: string;
}

export interface ChannelInvitationDecisionInput {
  actorId: string;
  actorName: string;
  channel: Channel;
  decision: ChannelInvitationDecision;
  member: ChannelMember;
  now: string;
}

export interface ChannelMemberRoleUpdateInput {
  actorId: string;
  actorName: string;
  aiMode?: Channel['aiMode'];
  channel: Channel;
  member: ChannelMember;
  now: string;
  role: string;
}

export interface ChannelMemberRemovalInput {
  actorId: string;
  actorName: string;
  channel: Channel;
  member: ChannelMember;
  now: string;
}

export interface ChannelParticipantMutationResult {
  auditEvent: AuditEvent;
  channel: Channel;
  member: ChannelMember;
  message: ChannelMessage;
}

export type ChannelMemberPanelFilter = 'all' | 'human' | 'ai' | 'pending' | 'external';
export type ChannelInvitationDecision = 'accept' | 'reject' | 'revoke';

export interface ChannelMemberRosterSummary {
  admins: number;
  ai: number;
  externalGuests: number;
  humans: number;
  pending: number;
  total: number;
}

export interface ChannelMemberGovernanceProfile {
  allowedActions: string[];
  approvalHint: string;
  capabilitySummary: string;
  governanceRole: ChannelGovernanceRole | 'invited_member';
  memberId: string;
  name: string;
  participationMode?: Channel['aiMode'];
  restrictedActions: string[];
  statusLabel: string;
}

export interface ChannelMemberRoleEditorModel {
  canEdit: boolean;
  currentRole: string;
  governanceImpact: string;
  options: string[];
  placeholder: string;
}

export interface ChannelAiRoleEditorModel {
  canEdit: boolean;
  currentMode: Channel['aiMode'];
  currentRole: string;
  governanceImpact: string;
  modeOptions: Channel['aiMode'][];
  roleOptions: string[];
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const countExistingMembers = (members: ChannelMember[], channelId: string, kind: ChannelMember['kind']) =>
  members.filter((member) => member.channelId === channelId && member.kind === kind).length;

const normalizeName = (name: string) => name.trim().toLocaleLowerCase();

const hasChannelMemberNamed = (members: ChannelMember[], channelId: string, name: string) =>
  members.some((member) => member.channelId === channelId && normalizeName(member.name) === normalizeName(name));

const withIncrementedMemberCount = (channel: Channel): Channel => ({
  ...channel,
  members: channel.members + 1,
});

const withDecrementedMemberCount = (channel: Channel): Channel => ({
  ...channel,
  members: Math.max(0, channel.members - 1),
});

const getExternalOrgRefForChannel = (channel: Channel) =>
  channel.visibility === 'external' ? channel.externalOrgRefs?.[0] : undefined;

export function inviteHumanMemberToChannel({
  actorId,
  actorName,
  channel,
  existingMembers,
  memberName,
  now,
  role,
}: ChannelParticipantMutationInput): ChannelParticipantMutationResult {
  const index = countExistingMembers(existingMembers, channel.id, 'human') + 1;
  const trimmedMemberName = memberName?.trim() ?? `协作成员 ${index}`;
  const trimmedRole = role?.trim() || '待确认成员';

  if (!trimmedMemberName) {
    throw new Error('Member name is required.');
  }

  if (hasChannelMemberNamed(existingMembers, channel.id, trimmedMemberName)) {
    throw new Error('Member already exists in channel.');
  }

  const member: ChannelMember = {
    id: `member-${channel.id}-human-${index}`,
    channelId: channel.id,
    externalOrgRef: getExternalOrgRefForChannel(channel),
    name: trimmedMemberName,
    kind: 'human',
    role: trimmedRole,
    presence: 'offline',
    invitationStatus: 'pending',
    invitedAt: now,
    invitedBy: actorId,
  };
  const message: ChannelMessage = {
    id: `message-${channel.id}-member-invited-${compactTimestamp(now)}`,
    channelId: channel.id,
    authorId: actorId,
    authorName: actorName,
    authorKind: 'human',
    authorRole: '频道管理员',
    content:
      trimmedRole === '待确认成员'
        ? `${actorName} 邀请了 ${member.name} 加入频道，等待本人确认。`
        : `${actorName} 邀请了 ${member.name} 以“${trimmedRole}”身份加入频道，等待本人确认。`,
    createdAt: now,
    kind: 'action_card',
  };

  return {
    auditEvent: {
      id: `audit-${member.id}-invited-${compactTimestamp(now)}`,
      action: 'channel.member_invited',
      actor: actorName,
      targetId: member.id,
      targetType: 'ChannelMember',
      summary: `${actorName} 邀请 ${member.name} 加入 ${channel.name}`,
      createdAt: now,
    },
    channel: withIncrementedMemberCount(channel),
    member,
    message,
  };
}

export function decideChannelMemberInvitation({
  actorId,
  actorName,
  channel,
  decision,
  member,
  now,
}: ChannelInvitationDecisionInput): ChannelParticipantMutationResult {
  if (member.channelId !== channel.id) {
    throw new Error('Member does not belong to channel.');
  }

  if (member.kind !== 'human') {
    throw new Error('Only human member invitations can be decided.');
  }

  if (member.invitationStatus && member.invitationStatus !== 'pending') {
    throw new Error('Member invitation is not pending.');
  }

  const accepted = decision === 'accept';
  const revoked = decision === 'revoke';
  const nextMember: ChannelMember = {
    ...member,
    invitationStatus: accepted ? 'accepted' : revoked ? 'expired' : 'rejected',
    presence: accepted ? 'online' : 'offline',
    ...(accepted ? { joinedAt: now } : revoked ? { revokedAt: now } : { rejectedAt: now }),
  };
  const actionLabel = accepted ? '接受' : revoked ? '撤回' : '拒绝';
  const auditAction = accepted
    ? 'channel.member_invitation_accepted'
    : revoked
      ? 'channel.member_invitation_revoked'
      : 'channel.member_invitation_rejected';
  const message: ChannelMessage = {
    id: `message-${channel.id}-member-invitation-${decision}-${compactTimestamp(now)}`,
    channelId: channel.id,
    authorId: actorId,
    authorName: actorName,
    authorKind: 'human',
    authorRole: member.role,
    content: revoked
      ? `${actorName} 撤回了 ${member.name} 的 ${channel.name} 频道邀请。`
      : `${actorName} ${actionLabel}了 ${channel.name} 频道邀请。`,
    createdAt: now,
    kind: 'action_card',
  };

  return {
    auditEvent: {
      id: `audit-${member.id}-invitation-${decision}-${compactTimestamp(now)}`,
      action: auditAction,
      actor: actorName,
      targetId: member.id,
      targetType: 'ChannelMember',
      summary: `${actorName} ${actionLabel} ${channel.name} 频道邀请`,
      createdAt: now,
    },
    channel,
    member: nextMember,
    message,
  };
}

export function updateChannelMemberRole({
  actorId,
  actorName,
  channel,
  member,
  now,
  role,
}: ChannelMemberRoleUpdateInput): ChannelParticipantMutationResult {
  const trimmedRole = role.trim();
  if (!trimmedRole) {
    throw new Error('Member role is required.');
  }

  if (member.channelId !== channel.id) {
    throw new Error('Member does not belong to channel.');
  }

  const nextMember: ChannelMember = {
    ...member,
    role: trimmedRole,
  };
  const message: ChannelMessage = {
    id: `message-${channel.id}-member-role-updated-${member.id}-${compactTimestamp(now)}`,
    channelId: channel.id,
    authorId: actorId,
    authorName: actorName,
    authorKind: 'human',
    authorRole: '频道管理员',
    content: `${actorName} 将 ${member.name} 的频道角色调整为“${trimmedRole}”。`,
    createdAt: now,
    kind: 'action_card',
  };

  return {
    auditEvent: {
      id: `audit-${member.id}-role-updated-${compactTimestamp(now)}`,
      action: 'channel.member_role_updated',
      actor: actorName,
      targetId: member.id,
      targetType: 'ChannelMember',
      summary: `${actorName} 调整 ${member.name} 在 ${channel.name} 的角色为 ${trimmedRole}`,
      createdAt: now,
    },
    channel,
    member: nextMember,
    message,
  };
}

export function removeChannelMemberFromChannel({
  actorId,
  actorName,
  channel,
  member,
  now,
}: ChannelMemberRemovalInput): ChannelParticipantMutationResult {
  if (member.channelId !== channel.id) {
    throw new Error('Member does not belong to channel.');
  }

  if (member.isAdmin) {
    throw new Error('Channel admins cannot be removed by this operation.');
  }

  const message: ChannelMessage = {
    id: `message-${channel.id}-member-removed-${member.id}-${compactTimestamp(now)}`,
    channelId: channel.id,
    authorId: actorId,
    authorName: actorName,
    authorKind: 'human',
    authorRole: '频道管理员',
    content: `${actorName} 将 ${member.name} 移出了 ${channel.name} 频道。`,
    createdAt: now,
    kind: 'action_card',
  };

  return {
    auditEvent: {
      id: `audit-${member.id}-removed-${compactTimestamp(now)}`,
      action: 'channel.member_removed',
      actor: actorName,
      targetId: member.id,
      targetType: 'ChannelMember',
      summary: `${actorName} 将 ${member.name} 移出 ${channel.name}`,
      createdAt: now,
    },
    channel: withDecrementedMemberCount(channel),
    member,
    message,
  };
}

export function addAiRoleToChannel({
  actorId,
  actorName,
  aiMode = '协作',
  aiName,
  channel,
  existingMembers,
  now,
  role = '研究员',
}: AddAiRoleInput): ChannelParticipantMutationResult {
  const index = countExistingMembers(existingMembers, channel.id, 'ai') + 1;
  const trimmedAiName = aiName?.trim() || `AI 研究员 ${index}`;
  const trimmedRole = role.trim() || '研究员';

  if (hasChannelMemberNamed(existingMembers, channel.id, trimmedAiName)) {
    throw new Error('Member already exists in channel.');
  }

  const member: ChannelMember = {
    id: `member-${channel.id}-ai-${index}`,
    channelId: channel.id,
    name: trimmedAiName,
    kind: 'ai',
    role: trimmedRole,
    presence: 'online',
    aiMode,
  };
  const message: ChannelMessage = {
    id: `message-${channel.id}-ai-role-added-${compactTimestamp(now)}`,
    channelId: channel.id,
    authorId: actorId,
    authorName: actorName,
    authorKind: 'human',
    authorRole: '频道管理员',
    content: `${actorName} 添加了 ${member.name}，角色为${trimmedRole}，默认以${aiMode}模式参与。`,
    createdAt: now,
    kind: 'action_card',
  };

  return {
    auditEvent: {
      id: `audit-${member.id}-added-${compactTimestamp(now)}`,
      action: 'channel.ai_role_added',
      actor: actorName,
      targetId: member.id,
      targetType: 'ChannelMember',
      summary: `${actorName} 添加 ${member.name} 到 ${channel.name}`,
      createdAt: now,
    },
    channel: withIncrementedMemberCount(channel),
    member,
    message,
  };
}

export function updateChannelAiRole({
  actorId,
  actorName,
  aiMode,
  channel,
  member,
  now,
  role,
}: ChannelMemberRoleUpdateInput): ChannelParticipantMutationResult {
  const trimmedRole = role.trim();
  if (!trimmedRole) {
    throw new Error('AI role is required.');
  }

  if (member.channelId !== channel.id) {
    throw new Error('Member does not belong to channel.');
  }

  if (member.kind !== 'ai') {
    throw new Error('Only AI roles can be updated by this operation.');
  }

  const nextAiMode = aiMode ?? member.aiMode ?? channel.aiMode;
  const nextMember: ChannelMember = {
    ...member,
    aiMode: nextAiMode,
    role: trimmedRole,
  };
  const message: ChannelMessage = {
    id: `message-${channel.id}-ai-role-updated-${member.id}-${compactTimestamp(now)}`,
    channelId: channel.id,
    authorId: actorId,
    authorName: actorName,
    authorKind: 'human',
    authorRole: '频道管理员',
    content: `${actorName} 将 ${member.name} 的 AI 角色调整为“${trimmedRole}”，参与模式为“${nextAiMode}”。`,
    createdAt: now,
    kind: 'action_card',
  };

  return {
    auditEvent: {
      id: `audit-${member.id}-ai-role-updated-${compactTimestamp(now)}`,
      action: 'channel.ai_role_updated',
      actor: actorName,
      targetId: member.id,
      targetType: 'ChannelMember',
      summary: `${actorName} 调整 ${member.name} 在 ${channel.name} 的 AI 角色为 ${trimmedRole} / ${nextAiMode}`,
      createdAt: now,
    },
    channel,
    member: nextMember,
    message,
  };
}

export function summarizeChannelMemberRoster(members: ChannelMember[]): ChannelMemberRosterSummary {
  return members.reduce<ChannelMemberRosterSummary>(
    (summary, member) => ({
      admins: summary.admins + (member.isAdmin ? 1 : 0),
      ai: summary.ai + (member.kind === 'ai' ? 1 : 0),
      externalGuests: summary.externalGuests + (member.externalOrgRef ? 1 : 0),
      humans: summary.humans + (member.kind === 'human' ? 1 : 0),
      pending: summary.pending + (member.invitationStatus === 'pending' ? 1 : 0),
      total: summary.total + 1,
    }),
    {
      admins: 0,
      ai: 0,
      externalGuests: 0,
      humans: 0,
      pending: 0,
      total: 0,
    },
  );
}

export function filterChannelMembersForPanel(
  members: ChannelMember[],
  filter: ChannelMemberPanelFilter,
  searchQuery = '',
): ChannelMember[] {
  const query = searchQuery.trim().toLocaleLowerCase();
  const filteredByType =
    filter === 'human'
      ? members.filter((member) => member.kind === 'human')
      : filter === 'ai'
        ? members.filter((member) => member.kind === 'ai')
      : filter === 'pending'
        ? members.filter((member) => member.invitationStatus === 'pending')
        : filter === 'external'
          ? members.filter((member) => member.externalOrgRef)
          : members;

  if (!query) {
    return filteredByType;
  }

  return filteredByType.filter((member) => {
    const searchableText = [
      member.name,
      member.role,
      member.kind,
      member.presence,
      member.invitationStatus,
      member.externalOrgRef,
      member.aiMode,
      member.isAdmin ? '管理员' : undefined,
    ]
      .filter((value): value is string => Boolean(value))
      .join(' ')
      .toLocaleLowerCase();

    return searchableText.includes(query);
  });
}

export function buildChannelMemberRoleEditorModel(member: ChannelMember): ChannelMemberRoleEditorModel {
  const baseOptions = ['协作成员', '产品经理', '运营协同负责人', '数据分析', '风险审查'];
  const options = baseOptions.includes(member.role) ? baseOptions : [member.role, ...baseOptions];
  const canEdit =
    member.kind === 'human' &&
    !member.isAdmin &&
    member.invitationStatus !== 'pending' &&
    member.invitationStatus !== 'rejected' &&
    member.invitationStatus !== 'expired';

  return {
    canEdit,
    currentRole: member.role,
    governanceImpact: canEdit ? '角色调整会写入频道消息和审计记录，并由频道管理员负责。' : '待确认成员接受邀请后才能调整频道角色。',
    options,
    placeholder: '输入新的频道角色',
  };
}

export function buildChannelAiRoleEditorModel(member: ChannelMember): ChannelAiRoleEditorModel {
  const baseRoleOptions = ['研究员', '增长分析', '风险审查', '主持/总结'];
  const roleOptions = baseRoleOptions.includes(member.role) ? baseRoleOptions : [member.role, ...baseRoleOptions];
  const canEdit = member.kind === 'ai';

  return {
    canEdit,
    currentMode: member.aiMode ?? '协作',
    currentRole: member.role,
    governanceImpact: canEdit
      ? 'AI 角色和参与模式调整会写入频道消息与审计记录，高风险动作仍需频道管理员审批。'
      : '只有 AI 频道成员可以调整 AI 参与模式。',
    modeOptions: ['观察', '响应', '协作', '主持'],
    roleOptions,
  };
}

const permissionActionLabels = [
  ['邀请成员', 'canInviteMembers'],
  ['管理 AI 角色', 'canManageAiRoles'],
  ['确认知识入库', 'canApproveKnowledge'],
  ['审批高风险动作', 'canApproveHighRiskActions'],
  ['提议知识候选', 'canProposeKnowledge'],
  ['确认跨频道推荐', 'canRecommendCrossChannelContent'],
] as const;

const getInvitationStatusLabel = (member: ChannelMember) => {
  if (member.invitationStatus === 'pending') {
    return '待确认邀请';
  }
  if (member.invitationStatus === 'rejected') {
    return '已拒绝邀请';
  }
  if (member.invitationStatus === 'expired') {
    return '邀请已撤回';
  }

  return '已加入';
};

export function buildChannelMemberGovernanceProfile(
  member: ChannelMember,
  policy: ChannelGovernancePolicy,
): ChannelMemberGovernanceProfile {
  const statusLabel = getInvitationStatusLabel(member);
  const adminNames = policy.admins.join('、') || '频道管理员';

  if (
    member.invitationStatus === 'pending' ||
    member.invitationStatus === 'rejected' ||
    member.invitationStatus === 'expired'
  ) {
    return {
      allowedActions: [],
      approvalHint: '接受邀请后才会出现在权限矩阵中；频道管理员可撤回邀请。',
      capabilitySummary: `${member.name} 接受邀请前不能访问本频道内容。`,
      governanceRole: 'invited_member',
      memberId: member.id,
      name: member.name,
      restrictedActions: ['查看频道内容', '参与讨论', '执行治理动作'],
      statusLabel,
    };
  }

  const permissionRow = policy.permissionMatrix.find((row) => row.memberId === member.id);
  const aiDirectoryItem = policy.aiRoleDirectory.find((role) => role.memberId === member.id);
  const governanceRole =
    permissionRow?.governanceRole ??
    (member.kind === 'ai' ? (member.role.includes('主持') ? 'ai_facilitator' : 'ai_expert_colleague') : 'channel_member');

  if (member.kind === 'ai') {
    const participationMode = aiDirectoryItem?.aiMode ?? member.aiMode ?? policy.aiParticipation.mode;
    const allowedActions = [
      aiDirectoryItem?.canObserve !== false ? '观察频道信息' : undefined,
      aiDirectoryItem?.canRespondWhenMentioned !== false ? '@ 请求时响应' : undefined,
      aiDirectoryItem?.canProactivelySuggest ? '主动提出洞察' : undefined,
      permissionRow?.canProposeKnowledge ? '提议知识候选' : undefined,
    ].filter((action): action is string => Boolean(action));

    return {
      allowedActions,
      approvalHint: `AI 角色的建议进入频道讨论，高风险动作仍需 ${adminNames} 确认。`,
      capabilitySummary: `${member.name} 以${participationMode}模式参与，建议需留痕，高风险动作需管理员审批。`,
      governanceRole,
      memberId: member.id,
      name: member.name,
      participationMode,
      restrictedActions: ['确认知识入库', '审批高风险动作', '外部系统写入'],
      statusLabel,
    };
  }

  const allowedActions = ['参与频道讨论'];
  const restrictedActions: string[] = [];
  permissionActionLabels.forEach(([label, key]) => {
    if (permissionRow?.[key]) {
      allowedActions.push(label);
    } else {
      restrictedActions.push(label);
    }
  });

  const isAdmin = governanceRole === 'channel_admin';

  return {
    allowedActions,
    approvalHint: isAdmin ? '该成员可作为审批链中的频道确认人。' : `成员变更、AI 角色、知识入库和跨频道推荐需要 ${adminNames} 确认。`,
    capabilitySummary: isAdmin
      ? `${member.name} 是频道管理员，可确认成员、AI 角色、知识推荐和高风险动作。`
      : `${member.name} 可参与讨论和提出材料，治理动作需频道管理员确认。`,
    governanceRole,
    memberId: member.id,
    name: member.name,
    restrictedActions,
    statusLabel,
  };
}
