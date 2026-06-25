import { createChannelCanvasFromTemplate } from './channelCanvasTemplates';
import { getChannelDefaultCanvasSourceRef } from './channelDefaultCanvas';
import { buildChannelPinnedItem } from './channelPins';
import type {
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
} from './types';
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
  defaultCanvas?: ChannelCanvas;
  defaultCanvasBlocks?: ChannelCanvasBlock[];
  defaultPinnedItem?: ChannelPinnedItem;
  message: ChannelMessage;
  preference: UserChannelPreference;
}

export interface ProjectChannelCreationInput {
  actorId: string;
  actorName: string;
  existingChannels: Channel[];
  name: string;
  now: string;
  parentDomainChannelId: string;
  summary?: string;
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

function buildProjectChannelId(existingChannels: Channel[]): string {
  const nextIndex = existingChannels.filter((channel) => channel.type === '项目型').length + 1;
  let candidate = `channel-project-${nextIndex}`;
  let suffix = nextIndex;

  while (existingChannels.some((channel) => channel.id === candidate)) {
    suffix += 1;
    candidate = `channel-project-${suffix}`;
  }

  return candidate;
}

function buildDefaultProjectBrdResources({
  actorId,
  channelId,
  now,
}: {
  actorId: string;
  channelId: string;
  now: string;
}): Pick<ChannelCreationResult, 'defaultCanvas' | 'defaultCanvasBlocks' | 'defaultPinnedItem'> {
  const defaultBrd = createChannelCanvasFromTemplate({
    actorId,
    channelId,
    now,
    templateId: 'project_brd',
  });
  const defaultCanvas = defaultBrd
    ? {
        ...defaultBrd.canvas,
        sourceRefs: Array.from(new Set([...defaultBrd.canvas.sourceRefs, getChannelDefaultCanvasSourceRef(channelId)])),
      }
    : undefined;
  const defaultPinnedItem = defaultCanvas
    ? buildChannelPinnedItem({
        channelId,
        kind: 'canvas',
        label: defaultCanvas.title,
        pinnedAt: now,
        pinnedBy: actorId,
        sourceRef: `canvas:${defaultCanvas.id}`,
      })
    : undefined;

  return {
    defaultCanvas,
    defaultCanvasBlocks: defaultBrd?.blocks,
    defaultPinnedItem,
  };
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

export function createProjectChannelFromDomain({
  actorId,
  actorName,
  existingChannels,
  name,
  now,
  parentDomainChannelId,
  summary,
}: ProjectChannelCreationInput): ChannelCreationResult {
  const trimmedName = name.trim();
  if (!trimmedName) {
    throw new Error('Channel name is required.');
  }

  const channelId = buildProjectChannelId(existingChannels);
  const channel: Channel = {
    aiMode: '协作',
    defaultWorkspaceTab: 'discussion',
    id: channelId,
    members: 1,
    name: trimmedName,
    sectionIds: [parentDomainChannelId],
    status: 'Active',
    summary: summary?.trim() || `围绕${trimmedName}项目讨论、BRD、需求拆解、立项评审回执和执行协作。`,
    templateKind: 'project_handoff',
    type: '项目型',
  };
  const adminMember: ChannelMember = {
    channelId,
    id: `member-${channelId}-owner`,
    isAdmin: true,
    kind: 'human',
    name: actorName,
    presence: 'online',
    role: '项目频道创建者',
  };
  const message: ChannelMessage = {
    authorId: actorId,
    authorKind: 'human',
    authorName: actorName,
    authorRole: '项目 Owner',
    channelId,
    content: `${actorName} 从业务领域频道创建了项目频道“${trimmedName}”，项目工作将在本频道沉淀。`,
    createdAt: now,
    id: `message-${channelId}-created-${compactTimestamp(now)}`,
    kind: 'action_card',
  };
  const defaultProjectBrdResources = buildDefaultProjectBrdResources({ actorId, channelId, now });

  return {
    adminMember,
    auditEvent: {
      action: 'channel.created',
      actor: actorName,
      createdAt: now,
      id: `audit-${channelId}-created-${compactTimestamp(now)}`,
      summary: `${actorName} 创建项目频道 ${channel.name}`,
      targetId: channelId,
      targetType: 'Channel',
    },
    channel,
    ...defaultProjectBrdResources,
    message,
    preference: {
      channelId,
      isFollowed: true,
      isJoined: true,
      isPinned: false,
      lastVisitedAt: now,
    },
  };
}
