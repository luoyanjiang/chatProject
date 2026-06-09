/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack help menu integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-help-menu-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens a Slack-style help menu with docs contact and shortcut resources', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T14:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          activeChannelTab: 'discussion',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开 AI 助手' }));
    expect(await screen.findByRole('region', { name: 'Slackbot AI 助手' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '打开帮助菜单' }));
    const helpMenu = await screen.findByRole('region', { name: 'Slack 式帮助菜单' });
    expect(screen.queryByRole('region', { name: 'Slackbot AI 助手' })).toBeNull();
    expect(within(helpMenu).getByRole('button', { name: '查看 SignalHub 指南' })).toBeTruthy();
    expect(within(helpMenu).getByRole('button', { name: '联系工作区管理员' })).toBeTruthy();
    expect(within(helpMenu).getByRole('button', { name: '查看键盘快捷键' })).toBeTruthy();

    await userEvent.click(within(helpMenu).getByRole('button', { name: '查看键盘快捷键' }));
    const shortcuts = await within(helpMenu).findByRole('region', { name: '键盘快捷键' });
    expect(within(shortcuts).getByText('打开搜索')).toBeTruthy();
    expect(within(shortcuts).getByText('关闭弹层')).toBeTruthy();
    expect(within(shortcuts).getByText('查看最近位置')).toBeTruthy();

    await userEvent.click(within(helpMenu).getByRole('button', { name: '联系工作区管理员' }));
    expect(within(helpMenu).getByText('已准备联系工作区管理员的请求。')).toBeTruthy();
  }, 10000);
});
