/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack channel notification menu integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-channel-notification-menu-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens channel notification preferences with mute and frequency choices', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T15:00:00.000Z');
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

    await userEvent.click(await screen.findByRole('button', { name: '通知提醒' }));
    const notificationMenu = await screen.findByRole('region', { name: 'Slack 式频道通知菜单' });
    expect(within(notificationMenu).getByText(/为此频道开启通知后/)).toBeTruthy();
    expect(within(notificationMenu).getByRole('button', { name: '所有新消息' })).toBeTruthy();
    expect(within(notificationMenu).getByRole('button', { name: '仅提及和关键词' })).toBeTruthy();
    expect(within(notificationMenu).getByRole('button', { name: '静音此频道' })).toBeTruthy();

    await userEvent.click(within(notificationMenu).getByRole('button', { name: '仅提及和关键词' }));
    expect(within(notificationMenu).getByText('已将频道通知设置为仅提及和关键词。')).toBeTruthy();

    await userEvent.click(within(notificationMenu).getByRole('button', { name: '静音此频道' }));
    expect(within(notificationMenu).getByText('已静音此频道；你仍可在收件箱查看重要事项。')).toBeTruthy();

    await userEvent.click(within(notificationMenu).getByRole('button', { name: '关闭频道通知菜单' }));
    expect(screen.queryByRole('region', { name: 'Slack 式频道通知菜单' })).toBeNull();
  }, 10000);
});
