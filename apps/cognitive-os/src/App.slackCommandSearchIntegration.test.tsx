/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack command search integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-command-search-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens a Slack-style command search overlay and transfers the query into SignalHub search', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T13:00:00.000Z');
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

    await userEvent.click(await screen.findByRole('button', { name: '打开 Slack 式全局搜索' }));
    const commandDialog = await screen.findByRole('dialog', { name: 'Slack 式全局搜索' });
    await userEvent.type(within(commandDialog).getByRole('textbox', { name: 'Slack 式全局搜索输入' }), 'ROI');

    expect(within(commandDialog).getByRole('region', { name: '搜索建议' })).toBeTruthy();
    expect(within(commandDialog).getAllByRole('button', { name: /打开搜索结果/ }).length).toBeGreaterThan(0);

    await userEvent.click(within(commandDialog).getByRole('button', { name: '进入全局搜索' }));

    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    expect((within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }) as HTMLInputElement).value).toBe(
      'ROI',
    );
    expect(within(searchWorkspace).getByRole('heading', { name: '消息' })).toBeTruthy();
  }, 10000);

  it('opens from the slash keyboard shortcut and navigates to Slack-like activity', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T13:05:00.000Z');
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

    fireEvent.keyDown(window, { key: '/' });
    const commandDialog = await screen.findByRole('dialog', { name: 'Slack 式全局搜索' });
    await userEvent.click(within(commandDialog).getByRole('button', { name: /打开活动/ }));

    expect(await screen.findByRole('region', { name: 'SignalHub 收件箱' })).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Slack 式全局搜索' })).toBeNull();
  }, 10000);
});
