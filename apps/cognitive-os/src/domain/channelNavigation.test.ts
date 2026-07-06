import { describe, expect, it } from 'vitest';
import { channels } from './sampleData';
import type { ChannelThread } from './types';
import {
  buildChannelNavigationGroups,
  buildChannelNavigationTree,
  channelNavigationGroups,
  defaultChannelTreeExpansion,
  resolveChannelNavigationGroup,
  toggleChannelTreeGroup,
} from './channelNavigation';

describe('channel navigation grouping', () => {
  it('builds the requested tree navigation under the channel root', () => {
    expect(channelNavigationGroups.map((group) => group.label)).toEqual([
      '领域频道',
      '项目频道',
      '部门频道',
      '个人频道',
      '频道管理',
    ]);
    expect(resolveChannelNavigationGroup(channels[0])).toBe('domain');

    const groups = buildChannelNavigationGroups(channels);

    expect(groups.domain.map((channel) => channel.id)).toEqual([
      'channel-sales',
      'channel-owned',
      'channel-c2b',
      'channel-project-owned-cars',
      'channel-project-category-motion',
      'channel-project-dcn',
      'channel-store-sales',
      'channel-franchise',
      'channel-dealer-model',
      'channel-project-c2c',
    ]);
    expect(groups.project.map((channel) => channel.id)).toEqual(['channel-project-management']);
    expect(groups.department.map((channel) => channel.id)).toEqual([
      'channel-tech',
      'channel-llm',
      'channel-customer-insight',
      'channel-review',
    ]);
    expect(groups.personal.map((channel) => channel.id)).toEqual(['channel-personal-member-sales-owner']);
    expect(groups.management).toEqual([]);
  });

  it('keeps channel tree groups expanded by default and toggles each branch independently', () => {
    expect(defaultChannelTreeExpansion).toEqual({
      department: true,
      domain: true,
      personal: true,
      project: true,
    });

    expect(toggleChannelTreeGroup(defaultChannelTreeExpansion, 'domain')).toEqual({
      department: true,
      domain: false,
      personal: true,
      project: true,
    });
    expect(toggleChannelTreeGroup(defaultChannelTreeExpansion, 'department')).toEqual({
      department: false,
      domain: true,
      personal: true,
      project: true,
    });
    expect(toggleChannelTreeGroup(defaultChannelTreeExpansion, 'personal')).toEqual({
      department: true,
      domain: true,
      personal: false,
      project: true,
    });
    expect(toggleChannelTreeGroup(defaultChannelTreeExpansion, 'project')).toEqual({
      department: true,
      domain: true,
      personal: true,
      project: false,
    });
  });

  it('keeps archived channels out of the active navigation tree', () => {
    const groups = buildChannelNavigationGroups([
      ...channels,
      {
        ...channels[0],
        id: 'channel-archived-b2c',
        name: '归档 B2C',
        status: 'Archived',
      },
    ]);

    expect(groups.domain.map((channel) => channel.id)).not.toContain('channel-archived-b2c');
    expect(groups.department.every((channel) => channel.status !== 'Archived')).toBe(true);
  });

  it('adds actor-scoped unread badges to channel tree nodes without duplicating counts on child shortcuts', () => {
    const threads: ChannelThread[] = [
      {
        id: 'thread-sales-roi',
        channelId: 'channel-sales',
        rootMessageId: 'message-sales-roi',
        participantIds: ['member-sales-owner'],
        followerIds: ['member-sales-owner'],
        replyCount: 2,
        unreadByUserIds: ['member-sales-owner'],
        status: 'active',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-06-14T09:00:00.000Z',
        updatedAt: '2026-06-14T09:05:00.000Z',
      },
      {
        id: 'thread-sales-budget',
        channelId: 'channel-sales',
        rootMessageId: 'message-sales-budget',
        participantIds: ['member-sales-owner'],
        followerIds: [],
        replyCount: 1,
        unreadByUserIds: ['member-sales-owner'],
        status: 'active',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-06-14T09:10:00.000Z',
        updatedAt: '2026-06-14T09:12:00.000Z',
      },
      {
        id: 'thread-sales-archived',
        channelId: 'channel-sales',
        rootMessageId: 'message-sales-archived',
        participantIds: ['member-sales-owner'],
        followerIds: [],
        replyCount: 1,
        unreadByUserIds: ['member-sales-owner'],
        status: 'archived',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-06-14T09:20:00.000Z',
        updatedAt: '2026-06-14T09:25:00.000Z',
      },
      {
        id: 'thread-other-actor',
        channelId: 'channel-owned',
        rootMessageId: 'message-owned',
        participantIds: ['member-owned-owner'],
        followerIds: [],
        replyCount: 1,
        unreadByUserIds: ['member-owned-owner'],
        status: 'active',
        linkedSignalIds: [],
        linkedIdeaIds: [],
        createdAt: '2026-06-14T09:30:00.000Z',
        updatedAt: '2026-06-14T09:35:00.000Z',
      },
    ];

    const tree = buildChannelNavigationTree(channels, {
      activeActorId: 'member-sales-owner',
      threads,
    });

    expect(tree.personal.map((node) => node.label)).toEqual(['个人频道']);
    const salesNode = tree.domain.find((node) => node.channelId === 'channel-sales');
    const ownedNode = tree.domain.find((node) => node.channelId === 'channel-owned');
    const c2bNode = tree.domain.find((node) => node.channelId === 'channel-c2b');
    const domainTopLevelLabels = tree.domain.map((node) => node.label);
    const projectNodeLabels = tree.project.map((node) => node.label);

    expect(salesNode?.unreadBadgeCount).toBe(2);
    expect(salesNode?.children?.map((node) => node.label)).toEqual(['门店销售']);
    expect(ownedNode?.children?.map((node) => node.label)).toEqual(['自营收车', '加盟商专项']);
    expect(c2bNode?.children?.map((node) => node.label)).toEqual(['经销模式专项', 'C2C专项']);
    expect(domainTopLevelLabels).toEqual(['B2C业务', '自营业务', 'C2B业务', '品类动效', 'DCN']);
    expect(ownedNode?.unreadBadgeCount).toBeUndefined();
    expect(projectNodeLabels).toEqual([
      '战略拆解',
      '路线图',
      '可行性',
      '项目总览',
      '优先级管理',
      '立项管理',
      '项目跟进',
      '执行监控',
      '数据分析',
      '迭代',
      '复盘管理',
    ]);
    expect(tree.project.map((node) => node.channelId)).toEqual([
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
      'channel-project-management',
    ]);
    expect(tree.project.map((node) => node.projectManagementScenario)).toEqual([
      'strategy',
      'roadmap',
      'feasibility',
      'overview',
      'priority',
      'intake',
      'handoff',
      'monitoring',
      'analysis',
      'iteration',
      'learning',
    ]);
    expect(tree.project.map((node) => node.projectManagementScenarioGroup)).toEqual([
      'strategy',
      'strategy',
      'strategy',
      'portfolio',
      'portfolio',
      'portfolio',
      'execution',
      'execution',
      'execution',
      'execution',
      'retrospective',
    ]);
  });
});
