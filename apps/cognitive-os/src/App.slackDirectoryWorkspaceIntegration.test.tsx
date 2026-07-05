/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const openWorkspaceFromRailMore = async (label: string) => {
  await userEvent.click(await screen.findByRole('button', { name: '打开更多工作区' }));
  const railMoreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
  await userEvent.click(within(railMoreMenu).getByRole('menuitem', { name: label }));
};

describe('App Slack standalone Directory workspace integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-directory-workspace-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens a standalone Directory workspace and reuses SignalHub members, channels, and app state', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T09:00:00.000Z');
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

    await openWorkspaceFromRailMore('目录');
    const directoryWorkspace = await screen.findByRole('region', { name: 'SignalHub 目录' });
    expect(within(directoryWorkspace).getByRole('heading', { name: '目录' })).toBeTruthy();
    expect(within(directoryWorkspace).getByRole('region', { name: '人员目录' })).toBeTruthy();
    expect(within(directoryWorkspace).getByRole('region', { name: '频道目录' })).toBeTruthy();
    expect(within(directoryWorkspace).getByRole('region', { name: '文档目录' })).toBeTruthy();
    expect(within(directoryWorkspace).getByRole('region', { name: '应用目录' })).toBeTruthy();
    expect(within(directoryWorkspace).getByRole('button', { name: '文档' })).toBeTruthy();
    expect(within(directoryWorkspace).getByText('目录复用 SignalHub 的频道、成员、文档、Agent 和治理状态，不新建人员或应用系统。')).toBeTruthy();

    fireEvent.change(within(directoryWorkspace).getByLabelText('搜索目录'), { target: { value: 'B2C' } });
    expect(within(directoryWorkspace).getByRole('button', { name: /查看 B2C 详情/ })).toBeTruthy();

    await userEvent.click(within(directoryWorkspace).getByRole('button', { name: '打开筛选器' }));
    expect(within(directoryWorkspace).getByRole('region', { name: '目录筛选器' })).toBeTruthy();

    await userEvent.click(within(directoryWorkspace).getByRole('button', { name: /查看 B2C 详情/ }));
    expect(within(directoryWorkspace).getByRole('region', { name: '目录详情预览' }).textContent).toContain('B2C');
    expect(within(directoryWorkspace).getByText('成员与 AI 均来自现有 SignalHub 频道成员表。')).toBeTruthy();

    await userEvent.click(within(directoryWorkspace).getByRole('button', { name: /进入 B2C 频道/ }));
    expect(await screen.findByRole('heading', { name: 'B2C业务' })).toBeTruthy();
  }, 10000);

  it('opens a channel canvas document from the standalone Directory workspace', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-10T09:00:00.000Z');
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

    await openWorkspaceFromRailMore('目录');
    const directoryWorkspace = await screen.findByRole('region', { name: 'SignalHub 目录' });
    await userEvent.type(within(directoryWorkspace).getByRole('searchbox', { name: '搜索目录' }), 'B2C');
    await userEvent.click(within(directoryWorkspace).getByRole('button', { name: /查看文档：Idea 验证文档/ }));

    const detailPanel = within(directoryWorkspace).getByRole('region', { name: '目录详情预览' });
    expect(detailPanel.textContent).toContain('Idea 验证文档');
    expect(detailPanel.textContent).toContain('B2C');

    await userEvent.click(within(detailPanel).getByRole('button', { name: '打开文档：Idea 验证文档' }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(within(canvasRegion).getByRole('heading', { name: 'Idea 验证文档' })).toBeTruthy();
  }, 10000);
});
