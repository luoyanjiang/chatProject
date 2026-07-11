import { describe, expect, it } from 'vitest';
import {
  channelGovernanceEntry,
  channelLifecycleStages,
  channelTools,
  channelWorkspaceTabs,
  createAllOrganizationScope,
  createFollowedOrganizationScope,
  createJoinedOrganizationScope,
  createSourceChannelOrganizationScope,
  buildChannelScopeOptions,
  describeOrganizationScope,
  filterRowsByOrganizationScope,
  primaryWorkspaceItems,
  isChannelWorkspaceView,
  resolveChannelDefaultWorkspaceTab,
  resolvePrimaryWorkspaceFromView,
  resolveChannelTabFromSmartLink,
  resolveChannelTabFromView,
  resolveSmartLinkForChannelTab,
  resolveWorkspaceViewForChannelTab,
} from './workspaceNavigation';

describe('workspace navigation model', () => {
  it('keeps primary navigation focused on channels, direct messages, Huddles, Directory, inbox, search, opportunities, agents, and bottom settings', () => {
    expect(primaryWorkspaceItems.map((item) => item.label)).toEqual([
      '频道',
      '私信',
      '抱团',
      '目录',
      '收件箱',
      '搜索',
      '机会雷达',
      'Agent',
      '设置',
    ]);
    expect(primaryWorkspaceItems.map((item) => item.key)).toEqual([
      'channels',
      'dms',
      'huddles',
      'directory',
      'inbox',
      'search',
      'opportunities',
      'agents',
      'settings',
    ]);
    expect(resolvePrimaryWorkspaceFromView('channels')).toBe('channels');
    expect(resolvePrimaryWorkspaceFromView('dms')).toBe('dms');
    expect(resolvePrimaryWorkspaceFromView('huddles')).toBe('huddles');
    expect(resolvePrimaryWorkspaceFromView('directory')).toBe('directory');
    expect(resolvePrimaryWorkspaceFromView('inbox')).toBe('inbox');
    expect(resolvePrimaryWorkspaceFromView('search')).toBe('search');
    expect(resolvePrimaryWorkspaceFromView('radar')).toBe('opportunities');
    expect(resolvePrimaryWorkspaceFromView('agents')).toBe('agents');
    expect(resolvePrimaryWorkspaceFromView('package')).toBe('channels');
    expect(resolvePrimaryWorkspaceFromView('pipeline')).toBe('channels');
    expect(resolvePrimaryWorkspaceFromView('channelManagement')).toBe('channels');
    expect(resolvePrimaryWorkspaceFromView('jobs')).toBe('settings');
    expect(resolvePrimaryWorkspaceFromView('settings')).toBe('settings');
  });

  it('separates channel tools, lifecycle stages, and governance entry', () => {
    expect(channelTools.map((item) => item.label)).toEqual(['文档', 'Lists']);
    expect(channelLifecycleStages.map((item) => item.label)).toEqual([
      '每日洞察',
      '项目优先级',
      'Idea 池',
      '可行性验证',
      '立项包',
      '项目交接',
      '生产工单',
      '复盘学习',
      '知识资产',
    ]);
    expect(channelGovernanceEntry.label).toBe('频道治理');

    expect(channelLifecycleStages.map((item) => item.label)).not.toContain('文档');
    expect(channelLifecycleStages.map((item) => item.label)).not.toContain('Lists');
    expect(channelLifecycleStages.map((item) => item.label)).not.toContain('频道治理');
    expect(channelLifecycleStages.map((item) => item.label)).not.toContain('工作台');
    expect(channelTools.map((item) => item.label)).not.toContain('工作台');
    expect(channelTools.every((item) => item.view === 'channels')).toBe(true);
  });

  it('keeps a compatibility list for resolving channel surfaces', () => {
    expect(channelWorkspaceTabs.map((item) => item.label)).toEqual([
      '工作台',
      '项目仪表盘',
      '讨论',
      '每日洞察',
      '文档',
      'Lists',
      '日历',
      '项目优先级',
      'Idea 池',
      '可行性验证',
      '立项包',
      '项目交接',
      '生产工单',
      '复盘学习',
      '知识资产',
      '频道治理',
    ]);

    expect(channelWorkspaceTabs.map((item) => item.view)).toEqual([
      'channels',
      'channels',
      'channels',
      'channels',
      'channels',
      'channels',
      'channels',
      'channels',
      'ideas',
      'ideas',
      'package',
      'pipeline',
      'workOrders',
      'review',
      'knowledge',
      'channels',
    ]);

    expect(resolveWorkspaceViewForChannelTab('workbench')).toBe('channels');
    expect(resolveWorkspaceViewForChannelTab('package')).toBe('package');
    expect(resolveWorkspaceViewForChannelTab('handoff')).toBe('pipeline');
    expect(resolveWorkspaceViewForChannelTab('workOrders')).toBe('workOrders');
    expect(resolveChannelTabFromView('channels')).toBe('discussion');
  });

  it('resolves configurable channel default pages with a project management fallback', () => {
    expect(resolveChannelDefaultWorkspaceTab({ id: 'channel-project-management', type: '项目型' })).toBe('priority');
    expect(
      resolveChannelDefaultWorkspaceTab({
        defaultWorkspaceTab: 'discussion',
        id: 'channel-project-management',
        type: '项目型',
      }),
    ).toBe('discussion');
    expect(resolveChannelDefaultWorkspaceTab({ id: 'channel-sales', type: '领域型' })).toBe('discussion');
    expect(resolveChannelDefaultWorkspaceTab({ defaultWorkspaceTab: 'summary', id: 'channel-sales', type: '领域型' })).toBe(
      'summary',
    );
    expect(resolveChannelDefaultWorkspaceTab({ defaultWorkspaceTab: 'summary', id: 'channel-franchise', type: '项目型' })).toBe(
      'discussion',
    );
  });

  it('maps legacy channel views and smart links into the channel workspace tab strip', () => {
    expect(isChannelWorkspaceView('diff')).toBe(true);
    expect(isChannelWorkspaceView('radar')).toBe(false);
    expect(isChannelWorkspaceView('knowledge')).toBe(false);
    expect(resolveChannelTabFromView('package')).toBe('package');
    expect(resolveChannelTabFromView('pipeline')).toBe('handoff');
    expect(resolveChannelTabFromView('workOrders')).toBe('workOrders');
    expect(resolveChannelTabFromSmartLink('governance')).toBe('governance');
    expect(resolveSmartLinkForChannelTab('ideas')).toBeUndefined();
    expect(resolveSmartLinkForChannelTab('knowledge')).toBe('knowledge');
  });

  it('keeps organization scope explicit instead of inheriting the last selected channel', () => {
    const channels = [
      { id: 'channel-sales', name: '中型客户转化' },
      { id: 'channel-customer-insight', name: '客户洞察' },
    ];
    const rows = [
      { id: 'idea-sales', sourceChannelId: 'channel-sales' },
      { id: 'idea-insight', sourceChannelId: 'channel-customer-insight' },
    ];

    expect(describeOrganizationScope(createAllOrganizationScope(), channels)).toBe('全部频道');
    expect(
      describeOrganizationScope(createSourceChannelOrganizationScope('channel-sales'), channels),
    ).toBe('来源频道：中型客户转化');
    expect(filterRowsByOrganizationScope(rows, createAllOrganizationScope()).map((row) => row.id)).toEqual([
      'idea-sales',
      'idea-insight',
    ]);
    expect(
      filterRowsByOrganizationScope(rows, createSourceChannelOrganizationScope('channel-customer-insight')).map(
        (row) => row.id,
      ),
    ).toEqual(['idea-insight']);
  });

  it('filters organization assets by joined and followed channel scopes', () => {
    const rows = [
      { id: 'idea-sales', sourceChannelId: 'channel-sales' },
      { id: 'idea-insight', sourceChannelId: 'channel-customer-insight' },
      { id: 'idea-review', sourceChannelId: 'channel-review' },
    ];
    const preferences = {
      'channel-sales': {
        channelId: 'channel-sales',
        isJoined: true,
        isFollowed: false,
        isPinned: true,
      },
      'channel-customer-insight': {
        channelId: 'channel-customer-insight',
        isJoined: false,
        isFollowed: true,
        isPinned: false,
      },
    };

    expect(filterRowsByOrganizationScope(rows, createJoinedOrganizationScope(), preferences).map((row) => row.id)).toEqual([
      'idea-sales',
    ]);
    expect(
      filterRowsByOrganizationScope(rows, createFollowedOrganizationScope(), preferences).map((row) => row.id),
    ).toEqual(['idea-insight']);
  });

  it('prioritizes pinned, joined, followed, and recently visited channels before the rest', () => {
    const channels = [
      { id: 'channel-review', name: 'Q2 销售实验复盘' },
      { id: 'channel-sales', name: '中型客户转化' },
      { id: 'channel-customer-insight', name: '客户洞察' },
      { id: 'channel-market', name: '市场信号' },
    ];
    const preferences = {
      'channel-customer-insight': {
        channelId: 'channel-customer-insight',
        isJoined: false,
        isFollowed: true,
        isPinned: false,
      },
      'channel-market': {
        channelId: 'channel-market',
        isJoined: false,
        isFollowed: false,
        isPinned: false,
        lastVisitedAt: '2026-05-21T08:00:00.000Z',
      },
      'channel-sales': {
        channelId: 'channel-sales',
        isJoined: true,
        isFollowed: false,
        isPinned: true,
        lastVisitedAt: '2026-05-21T07:00:00.000Z',
      },
    };

    expect(buildChannelScopeOptions(channels, preferences).map((option) => option.channel.id)).toEqual([
      'channel-sales',
      'channel-customer-insight',
      'channel-market',
      'channel-review',
    ]);
    expect(
      buildChannelScopeOptions(channels, preferences, { searchQuery: '客户' }).map((option) => option.channel.id),
    ).toEqual(['channel-sales', 'channel-customer-insight']);
    expect(buildChannelScopeOptions(channels, preferences, { limit: 2 }).map((option) => option.channel.id)).toEqual([
      'channel-sales',
      'channel-customer-insight',
    ]);
  });
});
