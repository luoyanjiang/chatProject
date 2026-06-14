import type { AuditEvent, Channel, ChannelMember, ChannelMessage } from './types';
import type { UserChannelPreference } from './workspaceNavigation';

export type ChannelCreationGroup = 'domain' | 'department' | 'external';

export interface ChannelCreationInput {
  actorId: string;
  actorName: string;
  existingChannels: Channel[];
  group: ChannelCreationGroup;
  name: string;
  now: string;
  externalOrgRef?: string;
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
  department: '部门型',
  domain: '领域型',
  external: '议题型',
};

const channelLabelByGroup: Record<ChannelCreationGroup, string> = {
  department: '部门频道',
  domain: '领域频道',
  external: '外部协作频道',
};

function buildDefaultSummary(name: string, group: ChannelCreationGroup): string {
  if (group === 'external') {
    return `围绕${name}与外部协作方进行受限沟通、证据收集和机会判断，默认仅保留元数据级 AI 记忆。`;
  }

  if (group === 'department') {
    return `围绕${name}的职责协作、跨领域支持、问题响应和部门治理进行沉淀。`;
  }

  return `围绕${name}持续沉淀讨论、外部信号、机会线索和可复用知识。`;
}

function buildChannelId(existingChannels: Channel[], group: ChannelCreationGroup): string {
  const nextIndex = existingChannels.filter((channel) => !channel.id.startsWith('channel-personal-')).length + 1;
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
  externalOrgRef,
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
    ...(group === 'external'
      ? {
          aiMemoryMode: 'metadata_only' as const,
          externalOrgRefs: [externalOrgRef?.trim() || `external:${trimmedName}`],
          retentionPolicyId: 'retention-external-metadata-only',
          roomMode: 'encrypted_metadata_only' as const,
          templateKind: 'external_customer_feedback' as const,
          visibility: 'external' as const,
        }
      : {}),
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
      action: group === 'external' ? 'channel.external_collaboration_created' : 'channel.created',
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
