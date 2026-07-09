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
          project: [
            {
              channelId: 'channel-project-management',
              id: 'nav-channel-project-management',
              label: '项目管理',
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
        channelTreeExpansion={{ department: true, domain: true, personal: true, project: true }}
        isCollapsed={false}
        selectedChannelId="channel-sales"
        onChannelSelect={vi.fn()}
        onChannelTreeBranchToggle={vi.fn()}
        onCollapseToggle={vi.fn()}
        onOpenAssistant={vi.fn()}
        onOpenChannelManagement={vi.fn()}
        onPrimaryWorkspaceSelect={vi.fn()}
      />,
    );

    const channelTree = screen.getByRole('navigation', { name: '频道树状导航' });

    expect(within(channelTree).getByRole('button', { name: 'B2C业务' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: /项目频道/ })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '项目管理' })).toBeTruthy();
    expect(within(channelTree).getAllByRole('button', { name: '个人频道' }).length).toBeGreaterThanOrEqual(2);
    expect(within(channelTree).getByLabelText('B2C业务 未读 2 条线程').textContent).toBe('2');
  });

  it('shows a visible expand affordance when the sidebar is collapsed', () => {
    render(
      <AppSidebar
        activePrimaryWorkspace="channels"
        channelNavigationGroup="domain"
        channelNavigationTree={{
          department: [],
          domain: [],
          personal: [],
          project: [],
        }}
        channelTreeExpansion={{ department: true, domain: true, personal: true, project: true }}
        isCollapsed
        selectedChannelId="channel-sales"
        onChannelSelect={vi.fn()}
        onChannelTreeBranchToggle={vi.fn()}
        onCollapseToggle={vi.fn()}
        onOpenAssistant={vi.fn()}
        onOpenChannelManagement={vi.fn()}
        onPrimaryWorkspaceSelect={vi.fn()}
      />,
    );

    const sidebar = screen.getAllByRole('complementary', { name: '主导航' }).at(-1);
    if (!sidebar) {
      throw new Error('Expected collapsed sidebar to be rendered');
    }
    expect(within(sidebar).getByText('SignalHub')).toBeTruthy();
    expect(within(sidebar).getByRole('button', { name: '展开主导航' }).textContent).toContain('展开');
  });
});
