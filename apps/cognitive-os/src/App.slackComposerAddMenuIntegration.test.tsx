/**
 * @vitest-environment jsdom
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const getComposerText = (element: HTMLElement) => element.textContent ?? '';

describe('App Slack composer add menu integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-composer-add-menu-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens a Slack-style add menu for files canvas workflow and code snippets', async () => {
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
    await userEvent.click(screen.getByRole('button', { name: '添加内容' }));

    const addMenu = await screen.findByRole('region', { name: 'Slack 式添加内容' });
    expect(within(addMenu).getByRole('heading', { name: '添加内容' })).toBeTruthy();
    expect(within(addMenu).getByRole('button', { name: '上传文件' })).toBeTruthy();
    expect(within(addMenu).getByRole('button', { name: '创建画板' })).toBeTruthy();
    expect(within(addMenu).getByRole('button', { name: '开始工作流程' })).toBeTruthy();
    expect(within(addMenu).getByRole('button', { name: '添加代码片段' })).toBeTruthy();

    await userEvent.click(within(addMenu).getByRole('button', { name: '添加代码片段' }));
    expect(getComposerText(composerInput)).toContain('```text');
    expect(getComposerText(composerInput)).toContain('粘贴代码片段');

    await userEvent.click(screen.getByRole('button', { name: '添加内容' }));
    const reopenedAddMenu = await screen.findByRole('region', { name: 'Slack 式添加内容' });
    await userEvent.click(within(reopenedAddMenu).getByRole('button', { name: '创建画板' }));
    expect(getComposerText(composerInput)).toBe('创建画板：');
  }, 10000);
});
