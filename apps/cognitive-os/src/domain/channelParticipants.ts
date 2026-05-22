import type { AuditEvent, Channel, ChannelMember, ChannelMessage } from './types';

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
  decision: 'accept' | 'reject' | 'revoke';
  member: ChannelMember;
  now: string;
}

export interface ChannelMemberRoleUpdateInput {
  actorId: string;
  actorName: string;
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

export type ChannelMemberPanelFilter = 'all' | 'human' | 'ai' | 'pending';

export interface ChannelMemberRosterSummary {
  admins: number;
  ai: number;
  humans: number;
  pending: number;
  total: number;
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

export function summarizeChannelMemberRoster(members: ChannelMember[]): ChannelMemberRosterSummary {
  return members.reduce<ChannelMemberRosterSummary>(
    (summary, member) => ({
      admins: summary.admins + (member.isAdmin ? 1 : 0),
      ai: summary.ai + (member.kind === 'ai' ? 1 : 0),
      humans: summary.humans + (member.kind === 'human' ? 1 : 0),
      pending: summary.pending + (member.invitationStatus === 'pending' ? 1 : 0),
      total: summary.total + 1,
    }),
    {
      admins: 0,
      ai: 0,
      humans: 0,
      pending: 0,
      total: 0,
    },
  );
}

export function filterChannelMembersForPanel(
  members: ChannelMember[],
  filter: ChannelMemberPanelFilter,
): ChannelMember[] {
  if (filter === 'human') {
    return members.filter((member) => member.kind === 'human');
  }

  if (filter === 'ai') {
    return members.filter((member) => member.kind === 'ai');
  }

  if (filter === 'pending') {
    return members.filter((member) => member.invitationStatus === 'pending');
  }

  return members;
}
