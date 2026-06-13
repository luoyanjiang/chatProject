/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack composer layout integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-composer-layout-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    cleanup();
    window.localStorage.clear();
  });

  it('keeps Slack composer tools on the left and isolates sending controls on the right', async () => {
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

    const composerInput = await screen.findByLabelText('频道消息输入');
    const composer = composerInput.closest('form');
    expect(composer).not.toBeNull();

    const composerQueries = within(composer as HTMLElement);
    const toolGroup = composerQueries.getByRole('group', { name: 'Slack 式消息工具' });
    const sendingGroup = composerQueries.getByRole('group', { name: '消息发送控制' });
    const actionBar = composerQueries.getByRole('toolbar', { name: 'Slack 式 Composer 操作栏' });
    const statusHint = (composer as HTMLElement).querySelector('.composer-status-hint');

    expect(actionBar).not.toBeNull();
    expect(actionBar.getAttribute('data-density')).toBe('compact');
    expect(statusHint).not.toBeNull();
    expect(Array.from(actionBar?.children ?? []).map((child) => child.className)).toEqual([
      'composer-action-left',
      'composer-action-right',
    ]);
    expect(statusHint?.parentElement).toBe(composer);
    expect(toolGroup.compareDocumentPosition(sendingGroup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(toolGroup).getByRole('button', { name: '添加内容' })).toBeTruthy();
    expect(within(toolGroup).getByRole('button', { name: '表情' })).toBeTruthy();
    expect(within(toolGroup).getByRole('button', { name: '提及某个成员' })).toBeTruthy();
    expect(within(toolGroup).getByRole('button', { name: '录制视频片段' })).toBeTruthy();
    expect(within(toolGroup).getByRole('button', { name: '录制音频片段' })).toBeTruthy();
    expect(within(toolGroup).getByRole('button', { name: '运行捷径' })).toBeTruthy();
    expect(within(toolGroup).queryByRole('button', { name: '分享帖子' })).toBeNull();
    expect(
      Array.from(toolGroup.querySelectorAll('[data-composer-control="tool"]')).map((control) => ({
        iconOnly: control.getAttribute('data-icon-only'),
        label: control.getAttribute('aria-label') ?? control.querySelector('input')?.getAttribute('aria-label'),
        text: control.textContent?.trim() ?? '',
      })),
    ).toEqual([
      { iconOnly: 'true', label: '添加内容', text: '' },
      { iconOnly: 'true', label: '隐藏格式工具', text: '' },
      { iconOnly: 'true', label: '表情', text: '' },
      { iconOnly: 'true', label: '提及某个成员', text: '' },
      { iconOnly: 'true', label: '录制视频片段', text: '' },
      { iconOnly: 'true', label: '录制音频片段', text: '' },
      { iconOnly: 'true', label: '运行捷径', text: '' },
      { iconOnly: 'true', label: '添加附件', text: '' },
    ]);

    expect(within(sendingGroup).getByRole('button', { name: '稍后安排' })).toBeTruthy();
    expect(within(sendingGroup).getByRole('button', { name: '发送' })).toBeTruthy();
    expect(within(sendingGroup).getByRole('button', { name: '发送' }).getAttribute('data-icon-only')).toBeNull();
    expect(
      Array.from(sendingGroup.querySelectorAll('button')).map(
        (button) => button.getAttribute('aria-label') ?? button.textContent?.trim(),
      ),
    ).toEqual(['发送', '稍后安排']);
    expect(within(sendingGroup).getByRole('button', { name: '稍后安排' }).textContent?.trim()).toBe('');
    expect(within(sendingGroup).queryByRole('button', { name: '表情' })).toBeNull();
    expect(within(sendingGroup).queryByRole('button', { name: '提及某个成员' })).toBeNull();
    expect(within(sendingGroup).queryByRole('button', { name: '录制视频片段' })).toBeNull();
  }, 10000);

  it('opens composer tools as a floating popover instead of pushing the message input layout', async () => {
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

    const composerInput = await screen.findByLabelText('频道消息输入');
    const composer = composerInput.closest('form');
    expect(composer).not.toBeNull();

    await userEvent.click(within(composer as HTMLElement).getByRole('button', { name: '表情' }));

    const emojiPanel = await screen.findByRole('region', { name: '选择表情' });
    const popoverLayer = emojiPanel.closest('.composer-popover-layer');
    const actionBar = (composer as HTMLElement).querySelector('.composer-action-bar');

    expect(popoverLayer).not.toBeNull();
    expect(popoverLayer?.parentElement).toBe(composer);
    expect(actionBar).not.toBeNull();
    expect(Array.from(actionBar?.children ?? []).map((child) => child.className)).toEqual([
      'composer-action-left',
      'composer-action-right',
    ]);
    expect((composer as HTMLElement).querySelector('.composer-slack-tool-panel')).toBe(emojiPanel);
  }, 10000);

  it('opens shared post fields as a floating composer popover instead of an inline composer block', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T10:30:00.000Z');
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

    const composerInput = await screen.findByLabelText('频道消息输入');
    const composer = composerInput.closest('form');
    expect(composer).not.toBeNull();

    await userEvent.click(within(composer as HTMLElement).getByRole('button', { name: '添加内容' }));
    const addMenu = await screen.findByRole('region', { name: 'Slack 式添加内容' });
    await userEvent.click(within(addMenu).getByRole('button', { name: '分享帖子' }));

    const sharePanel = await screen.findByRole('group', { name: '分享帖子' });
    const popoverLayer = sharePanel.closest('.composer-popover-layer');
    const actionBar = (composer as HTMLElement).querySelector('.composer-action-bar');

    expect(popoverLayer).not.toBeNull();
    expect(popoverLayer?.parentElement).toBe(composer);
    expect(sharePanel.parentElement).not.toBe(composer);
    expect(actionBar).not.toBeNull();
    expect(Array.from(actionBar?.children ?? []).map((child) => child.className)).toEqual([
      'composer-action-left',
      'composer-action-right',
    ]);
  }, 10000);
});
