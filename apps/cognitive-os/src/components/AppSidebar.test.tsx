// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppSidebar } from './AppSidebar';

describe('AppSidebar', () => {
  it('renders channel unread badges without changing the channel button name', () => {
    render(
      <AppSidebar
        activePrimaryWorkspace="channels"
        channelNavigationGroup="domain"
        channelNavigationTree={{
          department: [],
          domain: [
            {
              channelId: 'channel-sales',
              id: 'nav-channel-sales',
              label: 'B2C业务',
              unreadBadgeCount: 2,
            },
          ],
          personal: [
            {
              channelId: 'channel-personal-member-sales-owner',
              id: 'nav-channel-personal-member-sales-owner',
              label: '个人频道',
            },
          ],
        }}
        channelTreeExpansion={{ department: true, domain: true, personal: true }}
        selectedChannelId="channel-sales"
        onChannelSelect={vi.fn()}
        onChannelTreeBranchToggle={vi.fn()}
        onOpenChannelManagement={vi.fn()}
        onPrimaryWorkspaceSelect={vi.fn()}
      />,
    );

    const channelTree = screen.getByRole('navigation', { name: '频道树状导航' });

    expect(within(channelTree).getByRole('button', { name: 'B2C业务' })).toBeTruthy();
    expect(within(channelTree).getAllByRole('button', { name: '个人频道' }).length).toBeGreaterThanOrEqual(2);
    expect(within(channelTree).getByLabelText('B2C业务 未读 2 条线程').textContent).toBe('2');
  });
});
