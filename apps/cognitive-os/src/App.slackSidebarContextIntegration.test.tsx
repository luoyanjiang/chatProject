/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack sidebar context menu integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-sidebar-context-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens Slack-style sidebar menus for channels and channel groups without replacing channel tree state', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T15:30:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });

    fireEvent.contextMenu(within(channelTree).getByRole('button', { name: 'B2C业务' }));
    let sidebarMenu = await screen.findByRole('region', { name: 'Slack 式侧栏菜单' });
    expect(within(sidebarMenu).getByText('B2C业务')).toBeTruthy();
    expect(within(sidebarMenu).getByRole('menuitem', { name: /打开频道/ })).toBeTruthy();
    expect(within(sidebarMenu).getByRole('menuitem', { name: /移动到分组/ })).toBeTruthy();

    await userEvent.click(within(sidebarMenu).getByRole('menuitem', { name: /复制链接/ }));
    expect((await screen.findByRole('status', { name: '侧栏操作状态' })).textContent).toContain(
      '已复制频道链接：signalhub://channels/channel-sales',
    );

    await userEvent.click(within(channelTree).getByRole('button', { name: '自营收车 侧栏更多操作' }));
    sidebarMenu = await screen.findByRole('region', { name: 'Slack 式侧栏菜单' });
    await userEvent.click(within(sidebarMenu).getByRole('menuitem', { name: /打开频道/ }));
    expect((await screen.findByRole('status', { name: '侧栏操作状态' })).textContent).toContain('已打开频道：自营收车');

    await userEvent.click(within(channelTree).getByLabelText('领域分组更多操作'));
    sidebarMenu = await screen.findByRole('region', { name: 'Slack 式侧栏菜单' });
    expect(within(sidebarMenu).getByText('领域频道')).toBeTruthy();
    await userEvent.click(within(sidebarMenu).getByRole('menuitem', { name: /折叠分组/ }));

    await waitFor(() => {
      expect(within(channelTree).queryByRole('button', { name: 'B2C业务' })).toBeNull();
    });
    expect((await screen.findByRole('status', { name: '侧栏操作状态' })).textContent).toContain('已折叠领域频道。');

    await userEvent.click(within(channelTree).getByLabelText('领域分组更多操作'));
    sidebarMenu = await screen.findByRole('region', { name: 'Slack 式侧栏菜单' });
    await userEvent.click(within(sidebarMenu).getByRole('menuitem', { name: /展开分组/ }));

    expect(await within(channelTree).findByRole('button', { name: 'B2C业务' })).toBeTruthy();
    expect((await screen.findByRole('status', { name: '侧栏操作状态' })).textContent).toContain('已展开领域频道。');
  }, 10000);
});
