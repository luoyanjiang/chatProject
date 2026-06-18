/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack channel more menu integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-channel-more-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens channel header more actions and routes safe actions into existing channel surfaces', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T15:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'discussion',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '更多频道操作' }));
    let moreMenu = await screen.findByRole('menu', { name: 'Slack 式频道更多操作' });
    expect(screen.queryByRole('region', { name: 'Slack 式频道更多操作' })).toBeNull();
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: /频道详情/ }));
    expect(await screen.findByRole('complementary', { name: 'Slack 式频道详情' })).toBeTruthy();
    expect(await screen.findByText('已打开 Slack 式频道详情。')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '更多频道操作' }));
    moreMenu = await screen.findByRole('menu', { name: 'Slack 式频道更多操作' });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: /通知设置/ }));
    expect(await screen.findByText(/为此频道开启通知后/)).toBeTruthy();
    expect(await screen.findByText('已打开频道通知设置提示。')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '更多频道操作' }));
    moreMenu = await screen.findByRole('menu', { name: 'Slack 式频道更多操作' });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: /复制频道链接/ }));
    expect(await screen.findByText(/已复制频道链接：signalhub:\/\/channels\/channel-sales/)).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '更多频道操作' }));
    moreMenu = await screen.findByRole('menu', { name: 'Slack 式频道更多操作' });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: /管理标签页和文件/ }));
    const tabManager = await screen.findByLabelText('频道标签页管理');

    await userEvent.click(within(tabManager).getByRole('button', { name: '打开 Canvas' }));
    expect(await screen.findByRole('region', { name: '频道文档' })).toBeTruthy();
    expect(await screen.findByText('已切换到频道 Canvas 标签页。')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '更多频道操作' }));
    moreMenu = await screen.findByRole('menu', { name: 'Slack 式频道更多操作' });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: /管理标签页和文件/ }));
    await userEvent.click(within(await screen.findByLabelText('频道标签页管理')).getByRole('button', { name: '打开文件目录' }));
    expect(await screen.findByRole('region', { name: 'Slack 式文件目录' })).toBeTruthy();
    expect(await screen.findByText('已打开频道文件目录。')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '返回讨论' }));
    await userEvent.click(screen.getByRole('button', { name: '更多频道操作' }));
    moreMenu = await screen.findByRole('menu', { name: 'Slack 式频道更多操作' });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: /离开频道/ }));
    expect(await screen.findByText('离开频道属于成员治理动作；请在参与人治理中确认。')).toBeTruthy();
  }, 10000);
});
