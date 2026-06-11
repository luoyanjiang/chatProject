/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack parity channel interactions', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-parity-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens Slack-style search, composer panels, clip draft, and channel detail panel', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T08:00:00.000Z');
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

    await userEvent.click(await screen.findByRole('button', { name: '搜索频道' }));
    const searchDialog = await screen.findByRole('dialog', { name: '频道搜索' });
    fireEvent.change(within(searchDialog).getByLabelText('搜索当前频道'), { target: { value: '预算' } });
    expect(within(searchDialog).getByText('最近和建议')).toBeTruthy();
    await userEvent.click(within(searchDialog).getByRole('button', { name: '关闭频道搜索' }));

    const composerInput = await screen.findByLabelText('频道消息输入');
    await userEvent.click(screen.getByRole('button', { name: '表情' }));
    await userEvent.click(screen.getByRole('button', { name: '插入表情 ✅' }));
    expect((composerInput as HTMLTextAreaElement).value).toContain('✅');

    await userEvent.click(screen.getByRole('button', { name: '提及某个成员' }));
    await userEvent.click(screen.getByRole('button', { name: /@销售负责人/ }));
    expect((composerInput as HTMLTextAreaElement).value).toContain('@销售负责人');

    await userEvent.click(screen.getByRole('button', { name: '录制视频片段' }));
    await userEvent.click(screen.getByRole('button', { name: '录制' }));
    expect((composerInput as HTMLTextAreaElement).value).toContain('[视频片段草稿');

    await userEvent.click(screen.getByRole('button', { name: '运行捷径' }));
    await userEvent.click(screen.getByRole('button', { name: '创建列表' }));
    expect((composerInput as HTMLTextAreaElement).value).toBe('创建列表：');

    await userEvent.click(screen.getByRole('button', { name: '打开频道详情' }));
    expect(await screen.findByRole('complementary', { name: 'Slack 式频道详情' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '通知提醒' }));
    expect(await screen.findByText(/为此频道开启通知后/)).toBeTruthy();
  }, 10000);

  it('uses a compact Slack-like chrome for channel workspaces', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T08:30:00.000Z');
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

    const { container } = render(<App />);

    expect(screen.queryByRole('heading', { name: 'SignalHub 频道工作台' })).toBeNull();
    expect(screen.queryByText(/先选频道，再在频道内完成讨论/)).toBeNull();
    expect(container.querySelector('.context-strip')).toBeNull();
    expect(container.querySelector('.topbar')?.classList.contains('channel-compact')).toBe(true);

    const channelNavigation = await screen.findByLabelText('频道工作区导航');
    expect(channelNavigation.classList.contains('compact')).toBe(true);
    expect(await screen.findByRole('heading', { name: 'B2C业务' })).toBeTruthy();
    const huddleButton = screen.getByRole('button', { name: '开始在 B2C业务 中抱团' });
    expect(huddleButton.textContent).toBe('抱团');
    await userEvent.click(screen.getByRole('button', { name: '更多频道操作' }));
    const floatingLayer = container.querySelector('.channel-header-floating-layer');
    expect(floatingLayer).toBeTruthy();
    expect(floatingLayer?.querySelector('.channel-header-more-menu')).toBeTruthy();
    expect(within(floatingLayer as HTMLElement).getByRole('menu', { name: 'Slack 式频道更多操作' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '打开 Slack 式全局搜索' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '打开 AI 事件' })).toBeTruthy();
  }, 10000);
});
