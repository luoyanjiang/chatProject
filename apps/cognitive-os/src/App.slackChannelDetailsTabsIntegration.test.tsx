/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App Slack channel details tabs integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-channel-details-tabs-integration');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('opens Slack-style channel detail tabs while preserving SignalHub artifacts and governance context', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T16:30:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'discussion',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开频道详情' }));
    const detailPanel = await screen.findByRole('complementary', { name: 'Slack 式频道详情' });
    const tabList = within(detailPanel).getByRole('tablist', { name: '频道详情分栏' });

    for (const tabName of ['关于', '成员', '标签页', '集成', '设置']) {
      expect(within(tabList).getByRole('tab', { name: tabName })).toBeTruthy();
    }
    expect(within(detailPanel).getByRole('tabpanel', { name: '关于' }).textContent).toContain(
      'SignalHub 仍保留频道信号、AI 协作和治理上下文。',
    );

    await userEvent.click(within(tabList).getByRole('tab', { name: '成员' }));
    const membersPanel = within(detailPanel).getByRole('tabpanel', { name: '成员' });
    expect(within(membersPanel).getByText('频道成员来自现有 SignalHub 参与人治理表。')).toBeTruthy();
    expect(within(membersPanel).getByText('销售负责人')).toBeTruthy();
    expect(within(membersPanel).getByText('AI 专家同事')).toBeTruthy();

    await userEvent.click(within(tabList).getByRole('tab', { name: '标签页' }));
    const tabsPanel = within(detailPanel).getByRole('tabpanel', { name: '标签页' });
    expect(within(tabsPanel).getByText('标签页复用现有频道工具，不新建 Slack-only 数据层。')).toBeTruthy();
    expect(within(tabsPanel).getByRole('button', { name: /打开 Canvas/ })).toBeTruthy();
    expect(within(tabsPanel).getByRole('button', { name: /打开 Lists/ })).toBeTruthy();
    await userEvent.click(within(tabsPanel).getByRole('button', { name: /打开 Workflow/ }));
    const workflowBuilder = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    expect(within(workflowBuilder).getByRole('heading', { name: '工作流程构建器' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: '工作流程构建器草稿' })).toBeNull();
  }, 10000);
});
