import { describe, expect, it } from 'vitest';
import type { ChannelMember } from './types';
import {
  buildDirectMessageConversations,
  buildSidebarDirectMessageEntries,
  createOutgoingDirectMessageRecord,
  selectConversationDirectMessages,
  type DirectMessageRecord,
} from './directMessageConversations';

const members: ChannelMember[] = [
  {
    id: 'member-ai-host',
    channelId: 'channel-sales',
    name: '讨论主持 AI',
    kind: 'ai',
    role: '讨论主持',
    presence: 'online',
  },
  {
    id: 'member-sales-owner',
    channelId: 'channel-sales',
    name: '销售负责人',
    kind: 'human',
    role: '频道管理员',
    presence: 'online',
  },
  {
    id: 'member-product-owner',
    channelId: 'channel-sales',
    name: '产品经理',
    kind: 'human',
    role: '产品负责人',
    presence: 'online',
  },
];

describe('directMessageConversations', () => {
  it('从频道成员构建私信会话（AI / 人 / 小组）', () => {
    const conversations = buildDirectMessageConversations(members, 'channel-sales');

    expect(conversations.map((conversation) => conversation.kind)).toEqual(['ai', 'human', 'group']);
    expect(conversations[0].participants[0]?.kind).toBe('ai');
    expect(conversations[1].title).toBe('销售负责人');
  });

  it('侧栏私信条目给含 Agent 成员的会话打 ✦ 徽标', () => {
    const entries = buildSidebarDirectMessageEntries(members, 'channel-sales');

    expect(entries.length).toBeGreaterThan(0);
    const aiEntry = entries.find((entry) => entry.title === '通用 AI');
    expect(aiEntry?.hasAgent).toBe(true);

    const humanEntry = entries.find((entry) => entry.title === '销售负责人');
    expect(humanEntry?.hasAgent).toBe(false);
  });
});

const dmRecord = (overrides: Partial<DirectMessageRecord>): DirectMessageRecord => ({
  id: 'r1',
  conversationId: 'dm-human-sales',
  channelId: 'channel-sales',
  authorKind: 'human',
  authorName: '我',
  authorRole: '当前用户',
  content: 'hi',
  createdAt: '2026-07-13T00:00:00.000Z',
  ...overrides,
});

describe('selectConversationDirectMessages', () => {
  it('只取匹配 (channelId, conversationId) 的记录，并按 createdAt 升序', () => {
    const records = [
      dmRecord({ id: 'b', createdAt: '2026-07-13T00:02:00.000Z', content: '第二' }),
      dmRecord({ id: 'a', createdAt: '2026-07-13T00:01:00.000Z', content: '第一' }),
      dmRecord({ id: 'other-conv', conversationId: 'dm-general-ai' }),
      dmRecord({ id: 'other-chan', channelId: 'channel-x' }),
    ];
    const entries = selectConversationDirectMessages(records, 'channel-sales', 'dm-human-sales');
    expect(entries.map((entry) => entry.id)).toEqual(['a', 'b']);
    expect(entries.map((entry) => entry.content)).toEqual(['第一', '第二']);
  });

  it('无匹配时返回空数组', () => {
    expect(selectConversationDirectMessages([dmRecord({})], 'channel-x', 'dm-x')).toEqual([]);
  });
});

describe('createOutgoingDirectMessageRecord', () => {
  it('构造当前用户的私信记录，字段齐全', () => {
    expect(
      createOutgoingDirectMessageRecord({
        channelId: 'channel-sales',
        conversationId: 'dm-human-sales',
        content: '预算口径先私下对齐',
        createdAt: '2026-07-13T01:00:00.000Z',
        id: 'dm-x',
      }),
    ).toEqual({
      id: 'dm-x',
      conversationId: 'dm-human-sales',
      channelId: 'channel-sales',
      authorKind: 'human',
      authorName: '我',
      authorRole: '当前用户',
      content: '预算口径先私下对齐',
      createdAt: '2026-07-13T01:00:00.000Z',
    });
  });
});
