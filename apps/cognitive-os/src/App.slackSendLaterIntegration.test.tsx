/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const getComposerText = (element: HTMLElement) => element.textContent ?? '';

describe('App Slack send later composer integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-10T10:00:00.000Z'));
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-send-later-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('schedules a draft from the composer without sending it into the channel stream', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T10:00:00.000Z');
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
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    const composerInput = await screen.findByLabelText('频道消息输入');
    const scheduledContent = '明天上午同步 ROI 证明材料。';
    await user.type(composerInput, scheduledContent);
    await user.click(screen.getByRole('button', { name: '稍后安排' }));

    const sendLaterPanel = await screen.findByRole('region', { name: 'Slack 式稍后发送' });
    expect(within(sendLaterPanel).getByRole('heading', { name: '稍后发送' })).toBeTruthy();
    expect((within(sendLaterPanel).getByLabelText('稍后发送日期') as HTMLInputElement).value).toBe('2026-06-11');
    expect((within(sendLaterPanel).getByLabelText('稍后发送时间') as HTMLInputElement).value).toBe('09:00');
    await user.click(within(sendLaterPanel).getByRole('button', { name: '明天 09:00' }));
    await user.click(within(sendLaterPanel).getByRole('button', { name: '安排发送' }));

    expect(getComposerText(composerInput)).toBe('');
    const scheduledList = await screen.findByRole('region', { name: '已安排消息' });
    expect(within(scheduledList).getByText(scheduledContent)).toBeTruthy();
    expect(within(scheduledList).getByText('明天 09:00')).toBeTruthy();
    expect(screen.queryByRole('article', { name: `频道消息：${scheduledContent}` })).toBeNull();

    await user.click(within(scheduledList).getByRole('button', { name: `取消安排：${scheduledContent}` }));
    expect(screen.queryByRole('region', { name: '已安排消息' })).toBeNull();
  }, 10000);
});
