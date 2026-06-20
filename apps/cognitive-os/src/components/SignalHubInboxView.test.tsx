// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignalHubInboxView, type SignalHubInboxItem } from './SignalHubInboxView';

describe('SignalHubInboxView', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders a cross-channel read-state overview above inbox items', () => {
    render(
      <SignalHubInboxView
        activeFilter="all"
        handledItemIds={[]}
        items={[]}
        onFilterChange={vi.fn()}
        onMarkHandled={vi.fn()}
        readStateOverview={{
          channelSummaries: [
            {
              channelId: 'channel-followed',
              channelLabel: 'Followed',
              followedUnreadThreadCount: 1,
              latestThreadTitle: '客户回调升级',
              latestUnreadAt: '2026-06-14T10:05:00.000Z',
              unreadThreadCount: 2,
            },
          ],
          followedUnreadThreadCount: 1,
          latestUnreadAt: '2026-06-14T10:05:00.000Z',
          unreadChannelCount: 1,
          unreadThreadCount: 2,
          visibleChannelCount: 4,
        }}
      />,
    );

    const overview = screen.getByRole('region', { name: '跨频道未读总览' });
    const unreadChannelMetric = within(overview).getByText('未读频道').closest('.signalhub-read-state-card');
    const unreadThreadMetric = within(overview).getByText('未读线程').closest('.signalhub-read-state-card');
    const followedThreadMetric = within(overview).getByText('关注线程').closest('.signalhub-read-state-card');

    expect(unreadChannelMetric).toBeTruthy();
    expect(within(unreadChannelMetric as HTMLElement).getByText('1')).toBeTruthy();
    expect(unreadThreadMetric).toBeTruthy();
    expect(within(unreadThreadMetric as HTMLElement).getByText('2')).toBeTruthy();
    expect(followedThreadMetric).toBeTruthy();
    expect(within(followedThreadMetric as HTMLElement).getByText('1')).toBeTruthy();
    expect(within(overview).getByText('Followed')).toBeTruthy();
    expect(within(overview).getByText(/客户回调升级/)).toBeTruthy();
  });

  it('renders notification delivery status counts when provided', () => {
    render(
      <SignalHubInboxView
        activeFilter="all"
        handledItemIds={[]}
        items={[]}
        notificationDeliverySummary={{
          digestCount: 2,
          immediateCount: 3,
          items: [],
          latestImmediateAt: '2026-06-14T15:00:00.000Z',
          suppressedCount: 1,
          totalCount: 6,
        }}
        onFilterChange={vi.fn()}
        onMarkHandled={vi.fn()}
      />,
    );

    const delivery = screen.getByRole('region', { name: '通知投递状态' });
    expect(within(delivery).getByText('Notification delivery')).toBeTruthy();
    expect(within(delivery).getByText('即时投递')).toBeTruthy();
    expect(within(delivery).getByText('摘要投递')).toBeTruthy();
    expect(within(delivery).getByText('已抑制')).toBeTruthy();
    expect(within(delivery).getByText('最近即时')).toBeTruthy();
  });

  it('renders the unified core activity queue counts separately from the broader inbox', () => {
    const items: SignalHubInboxItem[] = [
      {
        actionLabel: '打开消息',
        channelLabel: 'Sales',
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'inbox-mention-core',
        kind: 'mention',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: '提及我',
        summary: '请确认客户续约风险。',
        title: '频道消息提及你',
      },
      {
        actionLabel: '打开线程',
        channelLabel: 'Sales',
        createdAt: '2026-06-15T09:01:00.000Z',
        id: 'inbox-thread-core',
        kind: 'thread_reply',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: '线程回复',
        summary: '线程有新的续约证据。',
        title: '线程有新回复',
      },
      {
        actionLabel: '查看审批',
        channelLabel: 'Sales',
        createdAt: '2026-06-15T09:02:00.000Z',
        id: 'inbox-workflow-approval-core',
        kind: 'workflow_approval',
        priority: 'P0',
        requiresAction: true,
        sourceLabel: '频道管理员审批',
        summary: '工作流发布需要审批。',
        title: 'Workflow 发布等待审批',
      },
      {
        actionLabel: '审核写入',
        channelLabel: 'Sales',
        createdAt: '2026-06-15T09:03:00.000Z',
        id: 'inbox-agent-core',
        kind: 'agent_request',
        priority: 'P0',
        requiresAction: true,
        sourceLabel: '文档讨论区',
        summary: 'Agent 输出等待确认。',
        title: '写入文档前需要确认',
      },
      {
        actionLabel: '打开 List',
        channelLabel: 'Sales',
        createdAt: '2026-06-15T09:04:00.000Z',
        id: 'inbox-list-non-core',
        kind: 'list_assignment',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: 'List：验证任务',
        summary: 'List 条目需要更新。',
        title: 'List 条目需要处理',
      },
      {
        actionLabel: '打开搜索',
        channelLabel: 'Sales',
        createdAt: '2026-06-15T09:05:00.000Z',
        id: 'inbox-search-subscription-roi',
        kind: 'search_subscription_result',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: '搜索订阅',
        sourceRefs: ['search-subscription:roi', 'opportunity:opp-budget-roi'],
        summary: 'ROI 预算风险 有 1 条新结果。',
        title: '搜索订阅有新结果',
      },
    ];

    render(
      <SignalHubInboxView
        activeFilter="all"
        handledItemIds={[]}
        items={items}
        onFilterChange={vi.fn()}
        onMarkHandled={vi.fn()}
      />,
    );

    const coreQueue = screen.getByRole('region', { name: '核心待处理队列' });
    expect(within(coreQueue).getByText('Activity Queue')).toBeTruthy();
    expect(within(coreQueue).getByText('5')).toBeTruthy();
    expect(within(coreQueue).getByText('提及我')).toBeTruthy();
    expect(within(coreQueue).getByText('线程回复')).toBeTruthy();
    expect(within(coreQueue).getByText('Workflow 审批')).toBeTruthy();
    expect(within(coreQueue).getByText('Agent 请求')).toBeTruthy();
    expect(within(coreQueue).getByText('搜索订阅')).toBeTruthy();
    expect(screen.getByText('搜索订阅有新结果')).toBeTruthy();
    expect(screen.getByText('opportunity:opp-budget-roi')).toBeTruthy();
  });

  it('folds source refs behind compact item metadata', () => {
    const items: SignalHubInboxItem[] = [
      {
        actionLabel: '查看修复',
        channelLabel: 'Sales',
        createdAt: '2026-06-20T10:00:00.000Z',
        id: 'inbox-connector-failure',
        kind: 'system',
        priority: 'P0',
        requiresAction: true,
        sourceLabel: '连接器失败',
        sourceRefs: ['connector:jira', 'connector-job:job-failed'],
        summary: 'Jira 同步失败。',
        title: '连接器动作失败',
      },
    ];

    render(
      <SignalHubInboxView
        activeFilter="all"
        handledItemIds={[]}
        items={items}
        onFilterChange={vi.fn()}
        onMarkHandled={vi.fn()}
      />,
    );

    const item = screen.getByText('连接器动作失败').closest('.signalhub-inbox-item') as HTMLElement;
    expect(within(item).getByText('来源 2')).toBeTruthy();
    expect(within(item).getByText('connector:jira')).toBeTruthy();
    expect(within(item).getByText('connector-job:job-failed')).toBeTruthy();
  });

  it('filters search subscription inbox items separately from system approvals', async () => {
    const onFilterChange = vi.fn();
    const onMarkHandled = vi.fn();
    const items: SignalHubInboxItem[] = [
      {
        actionLabel: '审批',
        channelLabel: 'Ops',
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'system-approval-1',
        kind: 'system',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: '系统审批',
        summary: '需要管理员确认。',
        title: '系统审批待处理',
      },
      {
        actionLabel: '打开搜索',
        channelLabel: 'Sales',
        createdAt: '2026-06-15T09:05:00.000Z',
        id: 'inbox-search-subscription-roi',
        kind: 'search_subscription_result',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: '搜索订阅',
        sourceRefs: ['search-subscription:roi'],
        summary: 'ROI 有 1 条新结果。',
        title: '搜索订阅有新结果',
      },
    ];

    const { rerender } = render(
      <SignalHubInboxView
        activeFilter="all"
        handledItemIds={[]}
        items={items}
        onFilterChange={onFilterChange}
        onMarkHandled={onMarkHandled}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '搜索订阅' }));
    expect(onFilterChange).toHaveBeenCalledWith('search_subscriptions');

    rerender(
      <SignalHubInboxView
        activeFilter="search_subscriptions"
        handledItemIds={[]}
        items={items}
        onFilterChange={onFilterChange}
        onMarkHandled={onMarkHandled}
      />,
    );

    expect(screen.getByText('搜索订阅有新结果')).toBeTruthy();
    expect(screen.queryByText('系统审批待处理')).toBeNull();
  });
});
