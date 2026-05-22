import type { AuditEvent, Channel, ChannelMember, ChannelMessage } from './types';
import type { UserChannelPreference } from './workspaceNavigation';

export type ChannelCreationGroup = 'domain' | 'project';

export interface ChannelCreationInput {
  actorId: string;
  actorName: string;
  existingChannels: Channel[];
  group: ChannelCreationGroup;
  name: string;
  now: string;
  summary?: string;
}

export interface ChannelCreationResult {
  adminMember: ChannelMember;
  auditEvent: AuditEvent;
  channel: Channel;
  message: ChannelMessage;
  preference: UserChannelPreference;
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const channelTypeByGroup: Record<ChannelCreationGroup, Channel['type']> = {
  domain: '领域型',
  project: '项目型',
};

const channelLabelByGroup: Record<ChannelCreationGroup, string> = {
  domain: '领域频道',
  project: '项目频道',
};

function buildDefaultSummary(name: string, group: ChannelCreationGroup): string {
  if (group === 'project') {
    return `围绕${name}的目标、协作、交付、上线效果和复盘学习进行沉淀。`;
  }

  return `围绕${name}持续沉淀讨论、外部信号、机会线索和可复用知识。`;
}

function buildChannelId(existingChannels: Channel[], group: ChannelCreationGroup): string {
  const nextIndex = existingChannels.length + 1;
  let candidate = `channel-${group}-${nextIndex}`;
  let suffix = nextIndex;

  while (existingChannels.some((channel) => channel.id === candidate)) {
    suffix += 1;
    candidate = `channel-${group}-${suffix}`;
  }

  return candidate;
}

export function createChannelFromManagement({
  actorId,
  actorName,
  existingChannels,
  group,
  name,
  now,
  summary,
}: ChannelCreationInput): ChannelCreationResult {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error('Channel name is required.');
  }

  const channelId = buildChannelId(existingChannels, group);
  const channel: Channel = {
    id: channelId,
    name: trimmedName,
    type: channelTypeByGroup[group],
    status: 'Active',
    aiMode: '协作',
    members: 1,
    summary: summary?.trim() || buildDefaultSummary(trimmedName, group),
  };
  const adminMember: ChannelMember = {
    id: `member-${channelId}-owner`,
    channelId,
    name: actorName,
    kind: 'human',
    role: '频道创建者',
    presence: 'online',
    isAdmin: true,
  };
  const message: ChannelMessage = {
    id: `message-${channelId}-created-${compactTimestamp(now)}`,
    channelId,
    authorId: actorId,
    authorName: actorName,
    authorKind: 'human',
    authorRole: '频道管理员',
    content: `${actorName} 创建了${channelLabelByGroup[group]}“${trimmedName}”，频道已进入协作模式。`,
    createdAt: now,
    kind: 'action_card',
  };

  return {
    adminMember,
    auditEvent: {
      id: `audit-${channelId}-created-${compactTimestamp(now)}`,
      action: 'channel.created',
      actor: actorName,
      targetId: channelId,
      targetType: 'Channel',
      summary: `${actorName} 创建 ${channel.name}`,
      createdAt: now,
    },
    channel,
    message,
    preference: {
      channelId,
      isJoined: true,
      isFollowed: true,
      isPinned: false,
      lastVisitedAt: now,
    },
  };
}
