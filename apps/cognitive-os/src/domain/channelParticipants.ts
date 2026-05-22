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
  role?: string;
}

export interface ChannelParticipantMutationResult {
  auditEvent: AuditEvent;
  channel: Channel;
  member: ChannelMember;
  message: ChannelMessage;
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const countExistingMembers = (members: ChannelMember[], channelId: string, kind: ChannelMember['kind']) =>
  members.filter((member) => member.channelId === channelId && member.kind === kind).length;

const normalizeName = (name: string) => name.trim().toLocaleLowerCase();

const withIncrementedMemberCount = (channel: Channel): Channel => ({
  ...channel,
  members: channel.members + 1,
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

  const alreadyExists = existingMembers.some(
    (member) => member.channelId === channel.id && normalizeName(member.name) === normalizeName(trimmedMemberName),
  );
  if (alreadyExists) {
    throw new Error('Member already exists in channel.');
  }

  const member: ChannelMember = {
    id: `member-${channel.id}-human-${index}`,
    channelId: channel.id,
    name: trimmedMemberName,
    kind: 'human',
    role: trimmedRole,
    presence: 'offline',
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

export function addAiRoleToChannel({
  actorId,
  actorName,
  channel,
  existingMembers,
  now,
  role = '研究员',
}: AddAiRoleInput): ChannelParticipantMutationResult {
  const index = countExistingMembers(existingMembers, channel.id, 'ai') + 1;
  const member: ChannelMember = {
    id: `member-${channel.id}-ai-${index}`,
    channelId: channel.id,
    name: `AI 研究员 ${index}`,
    kind: 'ai',
    role,
    presence: 'online',
    aiMode: '协作',
  };
  const message: ChannelMessage = {
    id: `message-${channel.id}-ai-role-added-${compactTimestamp(now)}`,
    channelId: channel.id,
    authorId: actorId,
    authorName: actorName,
    authorKind: 'human',
    authorRole: '频道管理员',
    content: `${actorName} 添加了 ${member.name}，角色为${role}，默认以协作模式参与。`,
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
