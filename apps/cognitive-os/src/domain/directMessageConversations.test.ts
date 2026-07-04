import { describe, expect, it } from 'vitest';
import type { ChannelMember } from './types';
import {
  buildDirectMessageConversations,
  buildSidebarDirectMessageEntries,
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
