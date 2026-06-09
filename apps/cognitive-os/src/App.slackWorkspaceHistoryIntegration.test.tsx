/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack workspace history integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workspace-history-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('navigates back forward and through a Slack-style recent location menu', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T11:00:00.000Z');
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

    expect(await screen.findByRole('heading', { name: 'B2C业务' })).toBeTruthy();
    expect((screen.getByRole('button', { name: '后退' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: '前进' }) as HTMLButtonElement).disabled).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    expect(await screen.findByRole('region', { name: 'SignalHub 收件箱' })).toBeTruthy();
    expect((screen.getByRole('button', { name: '后退' }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button', { name: '前进' }) as HTMLButtonElement).disabled).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: '后退' }));
    expect(await screen.findByRole('heading', { name: 'B2C业务' })).toBeTruthy();
    expect((screen.getByRole('button', { name: '前进' }) as HTMLButtonElement).disabled).toBe(false);

    await userEvent.click(screen.getByRole('button', { name: '前进' }));
    expect(await screen.findByRole('region', { name: 'SignalHub 收件箱' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '打开最近位置' }));
    const historyMenu = await screen.findByRole('region', { name: 'Slack 式最近位置' });
    expect(within(historyMenu).getByRole('button', { name: '打开最近位置：收件箱' })).toBeTruthy();
    expect(within(historyMenu).getByRole('button', { name: '打开最近位置：B2C业务 / 讨论' })).toBeTruthy();

    await userEvent.click(within(historyMenu).getByRole('button', { name: '打开最近位置：B2C业务 / 讨论' }));
    expect(await screen.findByRole('heading', { name: 'B2C业务' })).toBeTruthy();
  }, 10000);
});
