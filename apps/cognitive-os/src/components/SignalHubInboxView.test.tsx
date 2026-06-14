// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SignalHubInboxView } from './SignalHubInboxView';

describe('SignalHubInboxView', () => {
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
});
