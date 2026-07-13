import type { ChannelMember, ChannelParticipantKind } from './types';

export interface DirectMessageEntry {
  id: string;
  authorKind: ChannelParticipantKind;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
}

export interface DirectMessageConversation {
  id: string;
  description: string;
  kind: 'ai' | 'group' | 'human';
  participants: ChannelMember[];
  seedMessages: DirectMessageEntry[];
  title: string;
}

/**
 * 已落库的私信消息（Phase 2a）。此前私信是纯组件态、刷新即丢；现改为进 CognitiveOsSnapshot
 * 持久化（local 模式落 localStorage、backend 模式落 Postgres 快照），跨刷新不丢。
 * 会话从频道成员派生，故按 (channelId, conversationId) 归属。
 */
export interface DirectMessageRecord {
  id: string;
  conversationId: string;
  channelId: string;
  authorKind: ChannelParticipantKind;
  authorName: string;
  authorRole: string;
  content: string;
  createdAt: string;
}

/** 取某频道上下文下某会话的已落库消息，转成视图用的 DirectMessageEntry（按 createdAt 升序）。 */
export function selectConversationDirectMessages(
  records: DirectMessageRecord[],
  channelId: string,
  conversationId: string,
): DirectMessageEntry[] {
  return records
    .filter((record) => record.channelId === channelId && record.conversationId === conversationId)
    .slice()
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))
    .map(({ id, authorKind, authorName, authorRole, content, createdAt }) => ({
      id,
      authorKind,
      authorName,
      authorRole,
      content,
      createdAt,
    }));
}

/** 构造一条「我」发出的私信记录（当前用户），createdAt/id 由调用方给定以便可测。 */
export function createOutgoingDirectMessageRecord(params: {
  channelId: string;
  conversationId: string;
  content: string;
  createdAt: string;
  id: string;
}): DirectMessageRecord {
  return {
    id: params.id,
    conversationId: params.conversationId,
    channelId: params.channelId,
    authorKind: 'human',
    authorName: '我',
    authorRole: '当前用户',
    content: params.content,
    createdAt: params.createdAt,
  };
}

/**
 * 私信会话演示数据从频道成员派生（迁自 SignalHubDirectMessagesView，供私信视图与侧栏私信区共用）。
 */
export function buildDirectMessageConversations(
  members: ChannelMember[],
  selectedChannelId: string,
): DirectMessageConversation[] {
  const selectedMembers = members.filter((member) => member.channelId === selectedChannelId);
  const humans = selectedMembers.filter((member) => member.kind === 'human');
  const aiMembers = selectedMembers.filter((member) => member.kind === 'ai');
  const generalAi = aiMembers.find((member) => member.name.includes('讨论主持')) ?? aiMembers[0];
  const salesOwner = humans.find((member) => member.name.includes('销售')) ?? humans[0];
  const productOwner = humans.find((member) => member.name.includes('产品')) ?? humans[1] ?? humans[0];
  const customerSuccess = humans.find((member) => member.name.includes('客户')) ?? humans[2] ?? humans[0];
  const groupParticipants = [salesOwner, productOwner, customerSuccess].filter(
    (member, index, list): member is ChannelMember =>
      Boolean(member) && list.findIndex((item) => item?.id === member.id) === index,
  );

  return [
    {
      id: 'dm-general-ai',
      title: '通用 AI',
      kind: 'ai',
      description: '先私聊整理问题、补证据和生成草稿，再决定是否转入频道。',
      participants: generalAi ? [generalAi] : [],
      seedMessages: [
        {
          id: 'dm-general-ai-seed-1',
          authorKind: 'ai',
          authorName: '通用 AI',
          authorRole: '默认协作助手',
          content: '我可以先在私信里帮你整理上下文，确认后再写入频道、文档或 List。',
          createdAt: '2026-05-24T08:12:00.000Z',
        },
      ],
    },
    {
      id: 'dm-human-sales',
      title: salesOwner?.name ?? '销售负责人',
      kind: 'human',
      description: '和关键成员快速对齐口径，减少频道内来回确认。',
      participants: salesOwner ? [salesOwner] : [],
      seedMessages: [
        {
          id: 'dm-human-sales-seed-1',
          authorKind: 'human',
          authorName: salesOwner?.name ?? '销售负责人',
          authorRole: salesOwner?.role ?? '频道成员',
          content: 'ROI 材料先私下确认预算委员会口径，再同步到 B2C 频道会更清楚。',
          createdAt: '2026-05-24T08:18:00.000Z',
        },
      ],
    },
    {
      id: 'dm-group-product',
      title: '产品协作小组',
      kind: 'group',
      description: '小范围协作组，适合先分工、澄清事实，再把结论回流频道。',
      participants: groupParticipants,
      seedMessages: [
        {
          id: 'dm-group-product-seed-1',
          authorKind: 'human',
          authorName: productOwner?.name ?? '产品经理',
          authorRole: productOwner?.role ?? '产品负责人',
          content: '我们先把 ROI 一页纸拆成目标用户、关键证据和预算会表述三段。',
          createdAt: '2026-05-24T08:21:00.000Z',
        },
        {
          id: 'dm-group-product-seed-2',
          authorKind: 'ai',
          authorName: '通用 AI',
          authorRole: '协作助手',
          content: '建议私聊确认后转发到当前频道，保留决策来源，避免结论散在私聊里。',
          createdAt: '2026-05-24T08:23:00.000Z',
        },
      ],
    },
  ];
}

export interface SidebarDirectMessageEntry {
  id: string;
  title: string;
  /** 会话内含 AI Agent 成员时展示 ✦ 徽标。 */
  hasAgent: boolean;
}

export function buildSidebarDirectMessageEntries(
  members: ChannelMember[],
  selectedChannelId: string,
): SidebarDirectMessageEntry[] {
  return buildDirectMessageConversations(members, selectedChannelId).map((conversation) => ({
    id: conversation.id,
    title: conversation.title,
    hasAgent:
      conversation.kind === 'ai' || conversation.participants.some((participant) => participant.kind === 'ai'),
  }));
}
