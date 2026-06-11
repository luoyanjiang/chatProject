/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const getComposerText = (element: HTMLElement) => element.textContent ?? '';

describe('App Slack clip composer integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-clip-composer-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens video and audio clip recorders as Slack-style modals before inserting draft tokens into the composer', async () => {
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
    await userEvent.click(screen.getByRole('button', { name: '录制视频片段' }));
    const videoRecorder = await screen.findByRole('dialog', { name: 'Slack 式片段录制器' });
    expect(videoRecorder.getAttribute('aria-modal')).toBe('true');
    expect(videoRecorder.closest('.composer-popover-layer')).toBeNull();
    expect(within(videoRecorder).getByRole('heading', { name: '录制视频片段' })).toBeTruthy();
    expect(within(videoRecorder).getByText('看看它们的工作原理')).toBeTruthy();

    await userEvent.click(within(videoRecorder).getByRole('button', { name: '仅屏幕' }));
    await userEvent.click(within(videoRecorder).getByRole('button', { name: '共享屏幕' }));
    const screenPicker = await within(videoRecorder).findByRole('region', { name: 'Clip 屏幕共享选择' });
    expect(within(screenPicker).getByText('选择要与“app.slack.com”分享的内容')).toBeTruthy();
    await userEvent.click(within(screenPicker).getByRole('button', { name: 'Chrome 标签页' }));
    await userEvent.click(within(screenPicker).getByRole('button', { name: '确认共享来源' }));
    expect(within(videoRecorder).getByText('已选择共享来源：Chrome 标签页')).toBeTruthy();

    await userEvent.click(within(videoRecorder).getByRole('button', { name: '录制' }));
    expect(getComposerText(composerInput)).toContain('[视频片段草稿：仅屏幕 / Chrome 标签页]');

    await userEvent.click(screen.getByRole('button', { name: '录制音频片段' }));
    const audioRecorder = await screen.findByRole('dialog', { name: 'Slack 式片段录制器' });
    expect(audioRecorder.getAttribute('aria-modal')).toBe('true');
    expect(audioRecorder.closest('.composer-popover-layer')).toBeNull();
    expect(within(audioRecorder).getByRole('heading', { name: '录制音频片段' })).toBeTruthy();
    expect(within(audioRecorder).getByText('麦克风预检')).toBeTruthy();
    await userEvent.click(within(audioRecorder).getByRole('button', { name: '插入片段' }));
    expect(getComposerText(composerInput)).toContain('[音频片段草稿：麦克风预检]');
  }, 10000);
});
