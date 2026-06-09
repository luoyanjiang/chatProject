/**
 * @vitest-environment jsdom
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack canvas and list integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-canvas-list-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens Slack-style canvas share, comment dock, and more actions without replacing document editing', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T10:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'canvas',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const canvasAction = await screen.findByRole('region', { name: 'Slack 式文档操作' });
    await userEvent.click(within(canvasAction).getByRole('button', { name: '分享' }));
    const shareDialog = await screen.findByRole('dialog', { name: '分享文档' });
    expect(within(shareDialog).getByText(/不改变 OntoCore 或 DeliveryHub 权威状态/)).toBeTruthy();
    await userEvent.click(within(shareDialog).getByRole('button', { name: '复制文档链接' }));
    expect(await within(canvasAction).findByText('已复制文档链接')).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '评论' }));
    const commentDock = await screen.findByRole('complementary', { name: 'Slack 式文档评论抽屉' });
    fireEvent.change(within(commentDock).getByLabelText('文档评论输入'), {
      target: { value: 'Slack 评论抽屉保持在文档旁边' },
    });
    await userEvent.click(within(commentDock).getByRole('button', { name: '发表评论' }));
    expect(await within(commentDock).findByText('Slack 评论抽屉保持在文档旁边')).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const moreMenu = await screen.findByRole('menu', { name: '文档 Slack 更多操作' });
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '保存版本' }));
    expect(await within(canvasAction).findByText('已保存当前版本')).toBeTruthy();
  }, 10000);

  it('opens Slack-style list configuration while preserving table search and field editing', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T10:30:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'lists',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const listAction = await screen.findByRole('region', { name: 'Slack 式 List 操作' });
    await userEvent.click(within(listAction).getByRole('button', { name: '字段配置' }));
    const configPanel = await screen.findByRole('complementary', { name: 'Slack 式 List 配置' });
    expect(within(configPanel).getByText('List 设置')).toBeTruthy();
    expect(within(configPanel).getByText('字段')).toBeTruthy();

    await userEvent.click(within(listAction).getByRole('button', { name: '搜索行' }));
    expect(await screen.findByLabelText('搜索列表内容')).toBeTruthy();

    const editButtons = within(configPanel).getAllByRole('button', { name: '编辑' });
    await userEvent.click(editButtons[0]);
    expect(await screen.findByLabelText(/编辑列：/)).toBeTruthy();
  }, 10000);
});
