/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

describe('App project priority channel integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-project-priority-channel');
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('opens project priority channel tab and recalculates ranking from inspector edits', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T08:00:00.000Z');

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'priority' as typeof snapshot.uiState.activeChannelTab,
          activeView: 'channels',
          selectedChannelId: 'channel-project-management',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const channelWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    expect(within(channelWorkspace).getByRole('heading', { name: '项目优先级', level: 2 })).toBeTruthy();
    expect(within(channelWorkspace).queryByRole('button', { name: /每日洞察/ })).toBeNull();
    expect(within(channelWorkspace).getByRole('region', { name: '项目优先级快捷操作' })).toBeTruthy();
    expect(within(channelWorkspace).queryByRole('region', { name: '频道关注事项' })).toBeNull();
    expect(channelWorkspace.querySelector('.channel-header .channel-slack-actions[aria-label="项目优先级快捷操作"]')).toBeTruthy();
    expect(channelWorkspace.querySelector('.project-priority-top-action-row')).toBeNull();

    const workspaceNav = within(channelWorkspace).getByLabelText('频道工作区导航');
    expect(within(workspaceNav).queryByRole('button', { name: '工作流' })).toBeNull();
    await user.click(within(workspaceNav).getByRole('button', { name: '添加工具' }));
    expect(await screen.findByRole('menuitem', { name: '添加工作流程' })).toBeTruthy();

    await user.click(within(workspaceNav).getByRole('button', { name: '频道治理' }));
    await user.selectOptions(await screen.findByRole('combobox', { name: '项目优先级模型' }), 'wsjf');

    await user.click(await screen.findByRole('button', { name: '项目优先级' }));
    const workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    expect(within(workbench).getByRole('tab', { name: '项目总览' }).getAttribute('aria-selected')).toBe('true');
    expect(within(workbench).getByRole('region', { name: '项目组合总览' })).toBeTruthy();
    await user.click(within(workbench).getByRole('tab', { name: '优先级排序' }));
    expect(within(workbench).queryByText('频道管理模型：WSJF')).toBeNull();
    expect(within(workbench).queryByText('SignalHub Project Priority')).toBeNull();
    const inspector = within(workbench).getByRole('complementary', { name: '项目优先级详情' });
    const scoreBefore = within(inspector).getByLabelText('当前优先级分数').textContent;
    await user.click(within(inspector).getByRole('tab', { name: '评分' }));
    const jobSizeInput = within(inspector).getByRole('spinbutton', { name: 'Job size' });

    await user.clear(jobSizeInput);
    await user.type(jobSizeInput, '40');

    expect(within(inspector).getByLabelText('当前优先级分数').textContent).not.toBe(scoreBefore);
    expect(within(workbench).getByRole('button', { name: '矩阵选择项目：自营收车' })).toBeTruthy();
    expect(within(workbench).getAllByText(/Business value/).length).toBeGreaterThan(0);
    expect(within(workbench).getByRole('table', { name: '项目优先级表' }).querySelector('thead tr')?.textContent).not.toContain(
      'Model',
    );
  });

  it('uses the project management channel default page and lets governance change it', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T08:30:00.000Z');

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'discussion' as typeof snapshot.uiState.activeChannelTab,
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    await user.click(await screen.findByRole('button', { name: '项目管理' }));
    const projectWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    expect(within(projectWorkspace).getByRole('heading', { name: '项目优先级', level: 2 })).toBeTruthy();
    expect(within(projectWorkspace).getByRole('tablist', { name: '项目管理场景' })).toBeTruthy();
    expect(within(projectWorkspace).getByRole('tab', { name: '项目总览' }).getAttribute('aria-selected')).toBe('true');
    expect(within(projectWorkspace).getByRole('region', { name: '项目组合总览' })).toBeTruthy();
    expect(within(projectWorkspace).getByRole('region', { name: 'AI 项目组合洞察' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '频道管理' }));
    const channelManagement = await screen.findByRole('region', { name: '频道管理工作台' });
    const projectManagementRow = within(channelManagement).getByRole('article', { name: '频道目录：项目管理' });
    await user.selectOptions(
      within(projectManagementRow).getByRole('combobox', { name: '项目管理 默认页面' }),
      'discussion',
    );
    await user.click(within(projectManagementRow).getByRole('button', { name: '打开频道' }));

    const discussionWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    expect(within(discussionWorkspace).getByRole('heading', { name: '项目管理', level: 2 })).toBeTruthy();
    expect(within(discussionWorkspace).queryByRole('heading', { name: '项目优先级', level: 2 })).toBeNull();
    expect(within(discussionWorkspace).getByRole('region', { name: '频道关注事项' })).toBeTruthy();
    expect(within(discussionWorkspace).getByRole('region', { name: '频道讨论' })).toBeTruthy();
  });

  it('opens the project channel from the project management overview', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T09:00:00.000Z');

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'priority' as typeof snapshot.uiState.activeChannelTab,
          activeView: 'channels',
          selectedChannelId: 'channel-project-management',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const projectManagementWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    const projectWorkbench = within(projectManagementWorkspace).getByRole('region', { name: '项目优先级工作台' });

    await user.click(within(projectWorkbench).getByRole('button', { name: '打开项目频道：自营收车' }));

    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    expect(within(projectWorkspace).getByRole('region', { name: '自营收车 项目频道' })).toBeTruthy();
    expect(within(projectWorkspace).getByRole('region', { name: '业务需求文档 Canvas' })).toBeTruthy();
  });

  it('surfaces project-channel initiation submissions in the project management intake pool', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T09:30:00.000Z');

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'canvas' as typeof snapshot.uiState.activeChannelTab,
          activeView: 'channels',
          selectedChannelId: 'channel-project-owned-cars',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const projectChannel = within(projectWorkspace).getByRole('region', { name: '自营收车 项目频道' });

    await user.click(within(projectChannel).getByRole('button', { name: 'AI 补齐缺失模块' }));
    await user.click(within(projectChannel).getByRole('button', { name: '申请立项' }));
    const submissionDialog = await screen.findByRole('dialog', { name: '申请立项' });
    await user.click(within(submissionDialog).getByRole('button', { name: '提交立项申请' }));

    expect(within(projectChannel).getByText('已提交到项目管理频道立项池')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '项目管理' }));
    const managementWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    const workbench = within(managementWorkspace).getByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('tab', { name: '立项池' }));

    const submissionSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    expect(within(submissionSnapshots).getByText('自营收车')).toBeTruthy();
    expect(within(submissionSnapshots).getByText('已提交立项申请')).toBeTruthy();
    expect(within(submissionSnapshots).getByRole('button', { name: '打开项目频道：自营收车' })).toBeTruthy();
  });
});
