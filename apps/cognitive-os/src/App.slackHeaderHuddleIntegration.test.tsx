/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack header huddle integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-header-huddle-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens channel-header huddle options, previews devices, and generates existing huddle notes', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T14:00:00.000Z');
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

    const headerHuddleActions = await screen.findByLabelText('Slack 式频道 Huddle');
    await userEvent.click(within(headerHuddleActions).getByRole('button', { name: '更多抱团选项' }));

    const huddleOptions = await screen.findByRole('dialog', { name: '更多 Huddle 选项' });
    await userEvent.click(within(huddleOptions).getByRole('button', { name: /共享屏幕/ }));

    const huddlePreview = await screen.findByRole('dialog', { name: 'Slack Huddle 预览' });
    expect(within(huddlePreview).getByRole('heading', { name: '开始在 # B2C业务 中抱团' })).toBeTruthy();
    expect(within(huddlePreview).getByText('MacBook Pro 麦克风 / 扬声器（系统默认）')).toBeTruthy();

    await userEvent.click(within(huddlePreview).getByRole('button', { name: '视频关' }));
    expect(within(huddlePreview).getByRole('button', { name: '视频开' })).toBeTruthy();

    const screenPicker = within(huddlePreview).getByLabelText('Huddle 屏幕共享选择');
    await userEvent.click(within(screenPicker).getByRole('button', { name: 'Chrome 标签页' }));
    expect(within(screenPicker).getByRole('button', { name: 'Chrome 标签页' }).className).toContain('active');

    await userEvent.click(within(huddlePreview).getByRole('button', { name: '发起抱团并生成会议记录' }));

    expect(await screen.findByText(/Huddle 预览已确认，会议记录/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Huddle 会议记录' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '打开更多工作区' }));
    const railMoreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
    await userEvent.click(within(railMoreMenu).getByRole('menuitem', { name: '抱团' }));
    const huddleWorkspace = await screen.findByRole('region', { name: 'SignalHub 抱团' });
    const huddleNotes = within(huddleWorkspace).getByRole('region', { name: 'Huddle 会议记录' });
    expect(within(huddleNotes).getByRole('heading', { name: '客户 ROI 对齐会' })).toBeTruthy();
  }, 10000);
});
