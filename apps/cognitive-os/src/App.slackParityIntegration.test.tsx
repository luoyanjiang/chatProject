/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const getComposerText = (element: HTMLElement) => element.textContent ?? '';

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
    expect(getComposerText(composerInput)).toContain('✅');

    await userEvent.click(screen.getByRole('button', { name: '提及某个成员' }));
    await userEvent.click(screen.getByRole('button', { name: /@销售负责人/ }));
    expect(getComposerText(composerInput)).toContain('@销售负责人');

    await userEvent.click(screen.getByRole('button', { name: '录制视频片段' }));
    await userEvent.click(screen.getByRole('button', { name: '录制' }));
    expect(getComposerText(composerInput)).toContain('[视频片段草稿');

    await userEvent.click(screen.getByRole('button', { name: '运行捷径' }));
    await userEvent.click(screen.getByRole('button', { name: '创建列表' }));
    expect(getComposerText(composerInput)).toBe('创建列表：');

    await userEvent.click(screen.getByRole('button', { name: '打开频道详情' }));
    expect(await screen.findByRole('complementary', { name: 'Slack 式频道详情' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '通知提醒' }));
    expect(await screen.findByText(/为此频道开启通知后/)).toBeTruthy();
  }, 10000);

  it('formats discussion composer text as WYSIWYG content instead of raw markup', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T08:10:00.000Z');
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

    const composerInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(composerInput, '文本');
    await userEvent.click(screen.getByRole('button', { name: '加粗' }));

    expect(composerInput.innerHTML).toContain('<strong>文本</strong>');
    expect(composerInput.textContent).toBe('文本');
    expect(composerInput.textContent).not.toContain('**');

    await userEvent.click(screen.getByRole('button', { name: '发送' }));

    const sentMessage = await screen.findByRole('article', { name: '频道消息：文本' });
    expect(sentMessage.querySelector('.message-content strong')?.textContent).toBe('文本');
    expect(sentMessage.textContent).not.toContain('**文本**');
  }, 10000);

  it('sends discussion composer content with Ctrl+Enter while Enter stays in the editor', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T08:20:00.000Z');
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

    const composerInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(composerInput, '键盘第一行');

    fireEvent.keyDown(composerInput, { code: 'Enter', key: 'Enter' });

    expect(screen.queryByRole('article', { name: '频道消息：键盘第一行' })).toBeNull();
    expect(composerInput.textContent).toContain('键盘第一行');

    composerInput.innerHTML = '键盘第一行<br>键盘第二行';
    fireEvent.input(composerInput);
    fireEvent.keyDown(composerInput, { code: 'Enter', ctrlKey: true, key: 'Enter' });

    expect(await screen.findByRole('article', { name: '频道消息：键盘第一行键盘第二行' })).toBeTruthy();
  }, 10000);

  it('asks for a URL before applying link formatting in the discussion composer', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T08:25:00.000Z');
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

    const composerInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(composerInput, '链接文本');
    await userEvent.click(screen.getByRole('button', { name: '链接' }));

    const linkDialog = await screen.findByRole('dialog', { name: '插入链接' });
    expect(composerInput.innerHTML).not.toContain('<a ');

    fireEvent.change(within(linkDialog).getByLabelText('链接 URL'), {
      target: { value: 'https://example.com/proof' },
    });
    await userEvent.click(within(linkDialog).getByRole('button', { name: '应用链接' }));

    expect(composerInput.textContent).toBe('链接文本');
    expect(composerInput.querySelector('a')?.getAttribute('href')).toBe('https://example.com/proof');

    await userEvent.click(screen.getByRole('button', { name: '发送' }));

    const sentMessage = await screen.findByRole('article', { name: '频道消息：链接文本' });
    const sentLink = sentMessage.querySelector('.message-content a');
    expect(sentLink?.textContent).toBe('链接文本');
    expect(sentLink?.getAttribute('href')).toBe('https://example.com/proof');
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

    const channelHeading = await screen.findByRole('heading', { name: 'B2C业务' });
    const channelNavigation = await screen.findByLabelText('频道工作区导航');
    expect(channelHeading.compareDocumentPosition(channelNavigation) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(channelNavigation.classList.contains('compact')).toBe(true);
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
