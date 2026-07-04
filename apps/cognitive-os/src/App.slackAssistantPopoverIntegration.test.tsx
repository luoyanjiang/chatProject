/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack assistant popover integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-assistant-popover-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens a Slackbot-style AI assistant popover without replacing AI event handling', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T13:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          activeChannelTab: 'discussion',
          selectedChannelId: 'channel-project-owned-cars',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开 AI 助手' }));
    let assistant = await screen.findByRole('region', { name: 'Slackbot AI 助手' });
    expect(within(assistant).getByRole('button', { name: '总结当前频道' })).toBeTruthy();
    expect(within(assistant).getByRole('button', { name: '查找待处理事项' })).toBeTruthy();
    expect(within(assistant).getByRole('button', { name: '撰写跟进消息' })).toBeTruthy();

    await userEvent.click(within(assistant).getByRole('button', { name: '总结当前频道' }));
    const channelNavigation = await screen.findByLabelText('频道工作区导航');
    expect(within(channelNavigation).queryByRole('button', { name: /^每日洞察/ })).toBeNull();
    const stageTrigger = within(channelNavigation).getByRole('button', { name: '阶段' });
    expect(stageTrigger.classList.contains('active')).toBe(true);
    expect(stageTrigger.textContent).toContain('项目优先级');
    expect(screen.queryByRole('region', { name: 'Slackbot AI 助手' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '打开 AI 助手' }));
    assistant = await screen.findByRole('region', { name: 'Slackbot AI 助手' });
    await userEvent.click(within(assistant).getByRole('button', { name: '查找待处理事项' }));
    expect(await screen.findByRole('region', { name: 'SignalHub 收件箱' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '打开 AI 助手' }));
    assistant = await screen.findByRole('region', { name: 'Slackbot AI 助手' });
    await userEvent.click(within(assistant).getByRole('button', { name: '撰写跟进消息' }));
    expect(within(assistant).getByText('跟进提示已准备，可在 AI 事件中继续处理。')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '打开 AI 事件' }));
    expect(await screen.findByLabelText('AI 事件面板')).toBeTruthy();
  }, 10000);
});
