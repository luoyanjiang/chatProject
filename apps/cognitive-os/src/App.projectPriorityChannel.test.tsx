/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

// 本文件是整页 App 集成用例：每个用例都要渲染整个 App 并驱动大量 userEvent 交互，
// 默认 5s 超时在较慢的 CI/容器里不够（断言失败仍会在 ~1s 快速抛错，这里只给真正的慢用例更多时间）。
vi.setConfig({ testTimeout: 20_000 });

const openChannelTabsOverflowMenu = async (user: ReturnType<typeof userEvent.setup>, channelTabs: HTMLElement) => {
  await user.click(within(channelTabs).getByRole('button', { name: '更多标签页' }));
  return await screen.findByLabelText('更多频道标签页');
};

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

  const confirmOwnedCarKnowledgeProposalCanReturn = async (user: ReturnType<typeof userEvent.setup>) => {
    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const proposalMessages = await within(projectWorkspace).findAllByRole('article', {
      name: /频道消息：知识提案(?:追问)?同步：自营收车/,
    });
    const latestProposalMessage = proposalMessages.at(-1);
    expect(latestProposalMessage).toBeTruthy();

    const proposalPoll = within(latestProposalMessage!).getByRole('radiogroup', { name: '知识提案确认' });
    await user.click(within(proposalPoll).getByRole('radio', { name: '确认可回流，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    return channelTree;
  };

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
    expect(
      channelWorkspace.querySelector('.channel-header .channel-slack-actions[aria-label="项目优先级快捷操作"]'),
    ).toBeTruthy();
    expect(channelWorkspace.querySelector('.channel-toolbar-row')).toBeNull();
    expect(channelWorkspace.querySelector('.channel-utility-bar')).toBeNull();
    expect(channelWorkspace.querySelector('.project-priority-top-action-row')).toBeNull();

    const workspaceNav = within(channelWorkspace).getByLabelText('频道工作区导航');
    expect(within(workspaceNav).queryByRole('button', { name: '工作流' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '项目总览' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '优先级管理' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '立项管理' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '项目跟进' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '复盘管理' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '项目优先级' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: 'Idea 池' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '可行性验证' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '立项包' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '项目交接' })).toBeNull();
    expect(within(workspaceNav).queryByRole('button', { name: '生产工单' })).toBeNull();
    const channelTree = screen.getByRole('navigation', { name: '频道树状导航' });
    expect(within(channelTree).getByRole('button', { name: '项目总览' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '优先级管理' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '立项管理' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '项目跟进' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '复盘管理' })).toBeTruthy();
    const overflowMenu = await openChannelTabsOverflowMenu(user, workspaceNav);
    await user.click(within(overflowMenu).getByRole('button', { name: '添加工具' }));
    expect(await screen.findByRole('menuitem', { name: '添加工作流程' })).toBeTruthy();
    await user.keyboard('{Escape}');

    const governanceOverflowMenu = await openChannelTabsOverflowMenu(user, workspaceNav);
    await user.click(within(governanceOverflowMenu).getByRole('button', { name: '频道治理' }));
    await user.selectOptions(await screen.findByRole('combobox', { name: '项目优先级模型' }), 'wsjf');

    await user.click(within(channelTree).getByRole('button', { name: '优先级管理' }));
    // 项目优先级工作台是惰性加载的大组件，首次挂载需转译，放宽等待避免首个用例竞态。
    const workbench = await screen.findByRole('region', { name: '项目优先级工作台' }, { timeout: 20_000 });
    expect(within(workbench).queryByRole('tablist', { name: '项目管理场景' })).toBeNull();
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
  }, 30_000);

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

    await user.click(await screen.findByRole('button', { name: '项目总览' }));
    const projectWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    expect(within(projectWorkspace).getByRole('heading', { name: '项目优先级', level: 2 })).toBeTruthy();
    const projectWorkspaceNav = within(projectWorkspace).getByLabelText('频道工作区导航');
    expect(within(projectWorkspaceNav).queryByRole('button', { name: '项目总览' })).toBeNull();
    expect(within(projectWorkspaceNav).queryByRole('button', { name: '优先级管理' })).toBeNull();
    expect(within(projectWorkspaceNav).queryByRole('button', { name: '立项管理' })).toBeNull();
    expect(within(projectWorkspaceNav).queryByRole('button', { name: '项目跟进' })).toBeNull();
    expect(within(projectWorkspaceNav).queryByRole('button', { name: '复盘管理' })).toBeNull();
    expect(within(projectWorkspace).queryByRole('tablist', { name: '项目管理场景' })).toBeNull();
    // 项目优先级工作台是惰性加载的大组件，等它挂载完成再断言其内部的总览区域，避免与懒加载竞态。
    await within(projectWorkspace).findByRole('region', { name: '项目优先级工作台' }, { timeout: 20_000 });
    expect(await within(projectWorkspace).findByRole('region', { name: '项目组合总览' })).toBeTruthy();
    expect(await within(projectWorkspace).findByRole('region', { name: 'AI 项目组合洞察' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '立项管理' }));
    const intakeWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    expect(await within(intakeWorkspace).findByRole('region', { name: '立项审核池' })).toBeTruthy();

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
    expect(within(discussionWorkspace).queryByRole('region', { name: '频道关注事项' })).toBeNull();
    const sidebarQuickSection = screen.getByRole('navigation', { name: '侧栏快捷区' });
    expect(within(sidebarQuickSection).getByRole('region', { name: '频道关注事项' })).toBeTruthy();
    expect(within(discussionWorkspace).getByRole('region', { name: '频道讨论' })).toBeTruthy();
  }, 30_000);

  it('shows the resolved project channel handle as an identity cue on the priority row and detail (F4)', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T08:45:00.000Z');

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

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '优先级管理' }));

    const workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    const priorityTable = within(workbench).getByRole('table', { name: '项目优先级表' });
    // F4：优先级行显示解析出的频道 handle（# 频道名），把工作台行与侧栏频道对象绑定为同一项目。
    const ownedCarRow = within(priorityTable)
      .getByRole('button', { name: '选择项目：自营收车' })
      .closest('tr') as HTMLElement;
    expect(within(ownedCarRow).getByText('# 自营收车')).toBeTruthy();

    // 详情头也带上同一 handle，作为一致的身份线索。
    await user.click(within(priorityTable).getByRole('button', { name: '选择项目：自营收车' }));
    const inspector = within(workbench).getByRole('complementary', { name: '项目优先级详情' });
    expect(within(inspector).getByText('# 自营收车')).toBeTruthy();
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
    const projectWorkbench = await within(projectManagementWorkspace).findByRole('region', {
      name: '项目优先级工作台',
    });

    await user.click(within(projectWorkbench).getByRole('button', { name: '从项目组合表打开项目频道：自营收车' }));

    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const canvasSurface = within(projectWorkspace).getByRole('region', { name: '频道文档' });
    expect(within(projectWorkspace).queryByRole('region', { name: '自营收车 项目频道' })).toBeNull();
    expect(within(projectWorkspace).queryByRole('region', { name: '业务需求文档 Canvas' })).toBeNull();
    expect(within(canvasSurface).getByRole('tab', { name: '项目业务需求文档' })).toBeTruthy();
    expect(within(canvasSurface).getByRole('group', { name: '文档块：市场机会' })).toBeTruthy();
    expect(within(canvasSurface).getByRole('group', { name: '文档块：核心假设证据' })).toBeTruthy();
  });

  it('surfaces the canonical priority rank in 项目总览 and cross-links to 优先级管理 (F9)', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T09:15:00.000Z');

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
    const workbench = await within(projectManagementWorkspace).findByRole('region', {
      name: '项目优先级工作台',
    });
    const portfolioTable = within(workbench).getByRole('table', { name: '项目组合表' });

    // F9：总览行携带来自 rankProjectPriorityItems 的权威优先级排名（与优先级视图同源）。
    expect(within(portfolioTable).getByText('#1')).toBeTruthy();
    const ownedCarRankLink = within(portfolioTable).getByRole('button', {
      name: '在优先级管理查看排序：自营收车',
    });
    expect(ownedCarRankLink.textContent).toMatch(/^#\d+$/);

    // 打开总览详情，确认详情也交叉引用同一权威排名并提供跳转优先级管理的入口。
    await user.click(within(portfolioTable).getByRole('button', { name: '查看项目详情：自营收车' }));
    const overviewDetail = within(workbench).getByRole('complementary', { name: '项目总览详情' });
    expect(within(overviewDetail).getByText(ownedCarRankLink.textContent as string)).toBeTruthy();

    // 交叉链接复用既有场景切换，切到优先级管理（排序真相来源）。
    await user.click(within(overviewDetail).getByRole('button', { name: '在优先级管理查看排序' }));
    expect(await within(workbench).findByRole('table', { name: '项目优先级表' })).toBeTruthy();
    expect(within(workbench).queryByRole('table', { name: '项目组合表' })).toBeNull();
  }, 15_000);

  it('opens project channels with a pinned default BRD Canvas document', async () => {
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
    const canvasSurface = within(projectWorkspace).getByRole('region', { name: '频道文档' });

    expect(within(canvasSurface).getByRole('tab', { name: '项目业务需求文档' })).toBeTruthy();
    expect(within(canvasSurface).getByRole('button', { name: '申请立项' })).toBeTruthy();
    const fixedMarketOpportunityBlock = within(canvasSurface).getByRole('group', { name: '文档块：市场机会' });
    await user.click(fixedMarketOpportunityBlock);
    expect(
      (within(fixedMarketOpportunityBlock).getByRole('button', { name: '删除块：市场机会' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    await user.click(within(fixedMarketOpportunityBlock).getByRole('button', { name: '添加块：市场机会' }));
    const userAddedBlock = await within(canvasSurface).findByRole('group', { name: '文档块：无标题块' });
    expect(
      (within(userAddedBlock).getByRole('button', { name: '删除块：无标题块' }) as HTMLButtonElement).disabled,
    ).toBe(false);
    await user.click(within(userAddedBlock).getByRole('button', { name: '删除块：无标题块' }));
    await user.click(within(await screen.findByRole('dialog', { name: '确认删除块：无标题块' })).getByRole('button', {
      name: '确认删除',
    }));
    expect(within(canvasSurface).queryByRole('group', { name: '文档块：无标题块' })).toBeNull();
    await user.click(within(canvasSurface).getByRole('button', { name: '模板' }));
    const templateCenter = await within(canvasSurface).findByRole('dialog', { name: '文档模板中心' });
    expect(within(templateCenter).getByRole('button', { name: '使用模板：项目业务需求文档' })).toBeTruthy();
    await user.click(within(templateCenter).getByRole('button', { name: '关闭模板中心' }));
    await user.click(within(canvasSurface).getByRole('button', { name: '更多' }));
    expect(within(canvasSurface).getByRole('menuitem', { name: '取消默认打开' })).toBeTruthy();
    expect(within(canvasSurface).getByRole('menuitem', { name: '取消固定' })).toBeTruthy();
  });

  it('submits a ready project BRD from the project channel Canvas into initiation management review', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-24T09:00:00.000Z');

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
    const canvasSurface = within(projectWorkspace).getByRole('region', { name: '频道文档' });
    expect(within(canvasSurface).getByLabelText('AI 立项预检').textContent).toContain('100% · 可提交');

    await user.click(within(canvasSurface).getByRole('button', { name: '申请立项' }));
    expect(await within(canvasSurface).findByText('已提交立项申请，项目管理频道立项池可发起评审讨论。')).toBeTruthy();

    const channelTree = screen.getByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '立项管理' }));
    const managementWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    const initiationPool = await within(managementWorkspace).findByRole('region', { name: '立项审核池' });
    expect(within(initiationPool).getByText('自营收车')).toBeTruthy();
    const reviewButton = within(initiationPool).getByRole('button', { name: '进入评审讨论：自营收车' });
    expect((reviewButton as HTMLButtonElement).disabled).toBe(false);

    await user.click(reviewButton);
    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('立项评审：自营收车');
    expect(composer.textContent).toContain('投票选项：通过 / 有条件通过 / 退回修改 / 不通过。');
    expect(composer.textContent).toContain('BRD：brd-channel-project-owned-cars v1');
  }, 30_000);

  it('seeds a real initiation snapshot into 立项管理 from a go feasibility candidate', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-24T09:15:00.000Z');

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

    // 可行性场景：四维评估 → 对 go 候选一键「生成立项 BRD 草案」。
    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '可行性' }));

    const workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    const feasibilityPanel = within(workbench).getByRole('region', { name: '可行性评估工作台' });
    const generateButtons = within(feasibilityPanel).getAllByRole('button', { name: /^生成立项 BRD 草案：/ });
    expect(generateButtons.length).toBeGreaterThan(0);
    const candidateTitle = (generateButtons[0].getAttribute('aria-label') ?? '').replace('生成立项 BRD 草案：', '');
    await user.click(generateButtons[0]);

    // 走既有立项持久化通道后，草案作为提交快照出现在立项管理的项目频道提交快照里。
    await user.click(within(channelTree).getByRole('button', { name: '立项管理' }));
    const intakeWorkbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    const submittedSnapshots = await within(intakeWorkbench).findByRole('region', { name: '项目频道提交快照' });
    expect(within(submittedSnapshots).getByText(candidateTitle)).toBeTruthy();
  }, 15_000);

  it('creates the project requirement List in the project channel after initiation approval', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-24T09:30:00.000Z');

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

    let projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const canvasSurface = within(projectWorkspace).getByRole('region', { name: '频道文档' });
    await user.click(within(canvasSurface).getByRole('button', { name: '申请立项' }));

    const channelTree = screen.getByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '立项管理' }));
    let managementWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    let initiationPool = await within(managementWorkspace).findByRole('region', { name: '立项审核池' });
    await user.click(within(initiationPool).getByRole('button', { name: '进入评审讨论：自营收车' }));
    await user.click(screen.getByRole('button', { name: '发送' }));

    const reviewPoll = await screen.findByRole('radiogroup', { name: '立项评审投票' });
    await user.click(within(reviewPoll).getByRole('radio', { name: '通过，0 票' }));
    await waitFor(() => {
      expect(within(reviewPoll).getByRole('radio', { name: '通过，1 票' })).toBeTruthy();
    });

    await user.click(within(channelTree).getByRole('button', { name: '立项管理' }));
    managementWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    initiationPool = await within(managementWorkspace).findByRole('region', { name: '立项审核池' });
    await user.click(within(initiationPool).getByRole('button', { name: '记录讨论区通过结论：自营收车' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    expect(within(projectWorkspace).getByRole('button', { name: 'Lists 1' })).toBeTruthy();

    await user.click(within(projectWorkspace).getByRole('button', { name: 'Lists 1' }));
    const listsRegion = await within(projectWorkspace).findByRole('region', { name: '频道 Lists' });
    expect(within(listsRegion).getByRole('tab', { name: '自营收车 需求 List' })).toBeTruthy();
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    for (const column of ['Key', '标题', '描述', '需求文档链接', '产品经理', '开发负责人', '测试负责人', '状态']) {
      expect(within(table).getByRole('columnheader', { name: column })).toBeTruthy();
    }
    expect(within(table).getByDisplayValue('OWN-REQ-001')).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑标题：车源数据聚合' })).toBeTruthy();
    expect(within(table).getByDisplayValue('OWN-REQ-005')).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑标题：周度效果复盘看板' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '项目跟进' }));
    const trackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    const trackingTable = within(trackingBoard).getByRole('table', { name: '项目跟进项目表' });
    const ownedCarsRow = within(trackingTable).getByRole('row', { name: /自营收车/ });
    expect(ownedCarsRow.textContent).toContain('0/5');
    expect(within(ownedCarsRow).getByLabelText('自营收车 需求完成 0%')).toBeTruthy();
  }, 30_000);

  it('reopens an existing initiation review thread instead of drafting a duplicate review message', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T10:00:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '立项管理' }));
    let workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    let intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    expect(within(intakeCopilot).getByRole('region', { name: '当前立项任务' }).textContent).toContain('门店销售');
    await user.click(within(intakeCopilot).getByRole('button', { name: '发起评审讨论' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('立项评审：门店销售');

    await user.click(screen.getByRole('button', { name: '发送' }));
    await waitFor(() => expect(composer.textContent ?? '').toBe(''));
    const reviewPoll = await screen.findByRole('radiogroup', { name: '立项评审投票' });
    await user.click(within(reviewPoll).getByRole('radio', { name: '退回修改，0 票' }));
    await waitFor(() => {
      expect(within(reviewPoll).getByRole('radio', { name: '退回修改，1 票' })).toBeTruthy();
    });

    await user.click(screen.getByRole('button', { name: '立项管理' }));
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    let submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    expect(within(submittedSnapshots).getByText('投票：退回修改 1 票领先')).toBeTruthy();
    expect(
      (within(submittedSnapshots).getByRole('button', {
        name: '记录讨论区通过结论：门店销售',
      }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (within(submittedSnapshots).getByRole('button', {
        name: '记录讨论区退回结论：门店销售',
      }) as HTMLButtonElement).disabled,
    ).toBe(false);
    intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    expect(within(intakeCopilot).getByRole('region', { name: '当前立项任务' }).textContent).toContain('门店销售');
    await user.click(within(submittedSnapshots).getByRole('button', { name: '记录讨论区退回结论：门店销售' }));
    submittedSnapshots = within(await screen.findByRole('region', { name: '项目优先级工作台' })).getByRole('region', {
      name: '项目频道提交快照',
    });
    expect(within(submittedSnapshots).getByText('已驳回修改')).toBeTruthy();
    expect(within(submittedSnapshots).getByRole('button', { name: '回到项目频道修改：门店销售' })).toBeTruthy();
    expect(within(submittedSnapshots).getByRole('button', { name: '重新发起评审：门店销售' })).toBeTruthy();

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '门店销售' }));
    const projectWorkspace = await screen.findByRole('region', { name: '门店销售 频道工作区' });
    expect(
      await within(projectWorkspace).findByRole('article', { name: /频道消息：立项评审结论同步：门店销售/ }),
    ).toBeTruthy();
    expect(within(projectWorkspace).getByText(/委员会结论：退回修改/)).toBeTruthy();
    const decisionConfirmationPoll = within(projectWorkspace).getByRole('radiogroup', { name: '立项结论确认' });
    await user.click(within(decisionConfirmationPoll).getByRole('radio', { name: '已收到结论，0 票' }));
    expect(within(decisionConfirmationPoll).getByRole('radio', { name: '已收到结论，1 票' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '立项管理' }));
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    await user.click(within(submittedSnapshots).getByRole('button', { name: '重新发起评审：门店销售' }));

    const reopenedReviewThread = await screen.findByRole('complementary', { name: /线程：立项评审：门店销售/ });
    expect(within(reopenedReviewThread).getByRole('textbox', { name: '线程回复输入' }).textContent).toContain(
      '投票：通过 / 有条件通过 / 退回修改 / 不通过',
    );

    await user.click(within(channelTree).getByRole('button', { name: '立项管理' }));
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    await user.click(within(intakeCopilot).getByRole('button', { name: '发起评审讨论' }));

    const reviewThread = await screen.findByRole('complementary', { name: /线程：立项评审：门店销售/ });
    expect(reviewThread).toBeTruthy();
    expect(within(reviewThread).getByRole('textbox', { name: '线程回复输入' }).textContent).toContain(
      '投票：通过 / 有条件通过 / 退回修改 / 不通过',
    );
    expect((await screen.findByRole('textbox', { name: '频道消息输入' })).textContent ?? '').not.toContain(
      '立项评审：门店销售',
    );
  });

  it('requires a sent review discussion with votes before committee decisions can be recorded', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T10:30:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '立项管理' }));
    let workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    await user.click(within(intakeCopilot).getByRole('button', { name: '发起评审讨论' }));

    expect((await screen.findByRole('textbox', { name: '频道消息输入' })).textContent).toContain(
      '立项评审：门店销售',
    );

    await user.click(screen.getByRole('button', { name: '立项管理' }));
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    let submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    expect(within(submittedSnapshots).getByText('门店销售')).toBeTruthy();
    expect(within(submittedSnapshots).getByText('已提交立项申请')).toBeTruthy();
    expect(within(submittedSnapshots).queryByRole('button', { name: '记录讨论区通过结论：门店销售' })).toBeNull();

    await user.click(within(submittedSnapshots).getByRole('button', { name: '进入评审讨论：门店销售' }));
    await user.click(screen.getByRole('button', { name: '发送' }));
    await waitFor(() => {
      expect((screen.getByRole('textbox', { name: '频道消息输入' }).textContent ?? '').trim()).toBe('');
    });

    await user.click(screen.getByRole('button', { name: '立项管理' }));
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    expect(within(submittedSnapshots).getByText('等待评委投票')).toBeTruthy();
    expect(
      (within(submittedSnapshots).getByRole('button', {
        name: '记录讨论区通过结论：门店销售',
      }) as HTMLButtonElement).disabled,
    ).toBe(true);

    await user.click(within(submittedSnapshots).getByRole('button', { name: '进入评审讨论：门店销售' }));
    const reviewPoll = await screen.findByRole('radiogroup', { name: '立项评审投票' });
    await user.click(within(reviewPoll).getByRole('radio', { name: '通过，0 票' }));
    await waitFor(() => {
      expect(within(reviewPoll).getByRole('radio', { name: '通过，1 票' })).toBeTruthy();
    });

    await user.click(screen.getByRole('button', { name: '立项管理' }));
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    await user.click(within(submittedSnapshots).getByRole('button', { name: '记录讨论区通过结论：门店销售' }));

    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    expect(within(workbench).getByRole('region', { name: '项目跟进看板' })).toBeTruthy();
    expect(within(workbench).getByRole('heading', { name: '门店销售', level: 3 })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: '讨论' }));
    const reviewThread = await screen.findByRole('complementary', { name: /线程：立项评审：门店销售/ });
    expect(within(reviewThread).getByText(/委员会结论：通过/)).toBeTruthy();

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '门店销售' }));
    const projectWorkspace = await screen.findByRole('region', { name: '门店销售 频道工作区' });
    expect(
      await within(projectWorkspace).findByRole('article', { name: /频道消息：立项评审结论同步：门店销售/ }),
    ).toBeTruthy();
    expect(within(projectWorkspace).getByText(/委员会结论：通过/)).toBeTruthy();
    expect(within(projectWorkspace).getByText(/投票摘要：通过 1 票领先/)).toBeTruthy();
    const decisionConfirmationPoll = within(projectWorkspace).getByRole('radiogroup', { name: '立项结论确认' });
    await user.click(within(decisionConfirmationPoll).getByRole('radio', { name: '已收到结论，0 票' }));
    expect(within(decisionConfirmationPoll).getByRole('radio', { name: '已收到结论，1 票' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '项目跟进' }));
    const updatedTrackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    await user.click(within(updatedTrackingBoard).getByRole('button', { name: '查看项目跟进：门店销售' }));
    const trackingDetail = within(updatedTrackingBoard).getByRole('complementary', { name: '项目跟进详情' });
    // Design B：立项评审来源默认收进「更多指标」，展开后再断言。
    await user.click(within(trackingDetail).getByRole('button', { name: /更多指标/ }));
    const reviewContext = within(trackingDetail).getByRole('region', { name: '立项评审来源' });
    expect(within(reviewContext).getByText(/结论确认：已收到结论/)).toBeTruthy();
  });

  it('persists a review work-card vote into the discussion poll voter ids and reflects my vote', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T10:45:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '立项管理' }));
    let workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    const intakeCopilot = within(workbench).getByRole('region', { name: 'AI 立项协作台' });
    await user.click(within(intakeCopilot).getByRole('button', { name: '发起评审讨论' }));
    expect((await screen.findByRole('textbox', { name: '频道消息输入' })).textContent).toContain(
      '立项评审：门店销售',
    );

    await user.click(screen.getByRole('button', { name: '立项管理' }));
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    let submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    await user.click(within(submittedSnapshots).getByRole('button', { name: '进入评审讨论：门店销售' }));
    await user.click(screen.getByRole('button', { name: '发送' }));
    await waitFor(() => {
      expect((screen.getByRole('textbox', { name: '频道消息输入' }).textContent ?? '').trim()).toBe('');
    });

    // 通过评审线程工作卡投票（intake 场景），投票落评审消息 poll 的 voterIds。
    await user.click(screen.getByRole('button', { name: '立项管理' }));
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    let reviewCard = within(submittedSnapshots).getByRole('region', { name: '评审线程工作卡：门店销售' });
    expect(within(reviewCard).getByRole('button', { name: '投票选项：通过 0 票' })).toBeTruthy();
    await user.click(within(reviewCard).getByRole('button', { name: '投票选项：通过 0 票' }));

    submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    reviewCard = within(submittedSnapshots).getByRole('region', { name: '评审线程工作卡：门店销售' });
    await waitFor(() => {
      expect(within(reviewCard).getByRole('button', { name: '投票选项：通过 1 票' })).toBeTruthy();
    });
    expect(within(reviewCard).getByText('我的投票：通过')).toBeTruthy();
    expect(within(reviewCard).getByText('评审结论：投票：通过 1 票领先')).toBeTruthy();

    // 真值就是讨论区评审消息的 poll：讨论区 radiogroup 反映同一票。
    submittedSnapshots = within(workbench).getByRole('region', { name: '项目频道提交快照' });
    await user.click(within(submittedSnapshots).getByRole('button', { name: '进入评审讨论：门店销售' }));
    const reviewPoll = await screen.findByRole('radiogroup', { name: '立项评审投票' });
    expect(within(reviewPoll).getByRole('radio', { name: '通过，1 票' })).toBeTruthy();
  }, 15_000);

  it('creates the initial retrospective material as a project-channel Canvas document', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:00:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    const retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成项目频道复盘文档' }));

    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const canvasSurface = within(projectWorkspace).getByRole('region', { name: '频道文档' });
    expect(within(canvasSurface).getByRole('tab', { name: '自营收车 复盘文档' })).toBeTruthy();
    const documentBlock = within(canvasSurface).getByRole('group', {
      name: '文档块：项目管理 Agent 初步复盘材料',
    });
    expect(documentBlock.textContent).toContain('项目复盘文档：自营收车');
    expect(documentBlock.textContent).toContain('材料来源');
    expect(documentBlock.textContent).toContain('复盘框架建议');
    expect(documentBlock.textContent).toContain('复盘人');
    expect(screen.queryByRole('article', { name: /频道消息：项目复盘：自营收车/ })).toBeNull();
  });

  it('updates the same project-channel retrospective document instead of duplicating documents', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:10:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成项目频道复盘文档' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成项目频道复盘文档' }));

    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const canvasSurface = within(projectWorkspace).getByRole('region', { name: '频道文档' });
    expect(within(canvasSurface).getAllByRole('tab', { name: '自营收车 复盘文档' })).toHaveLength(1);
    expect(within(canvasSurface).getByRole('group', { name: '文档块：项目管理 Agent 初步复盘材料' })).toBeTruthy();
  });

  it('drafts a knowledge proposal from retrospective management into discussion', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:20:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    const retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('项目知识提案：自营收车');
    expect(composer.textContent).toContain('知识回流建议');
    expect(composer.textContent).toContain('模型校准建议');
    expect(composer.textContent).toContain('提交 OntoCore 候选知识');
  }, 30_000);

  it('feeds posted knowledge proposals back into retrospective management', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:25:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：项目知识提案：自营收车/ })).toBeTruthy();

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    const proposalRegion = within(detail).getByRole('region', { name: '最近知识提案' });
    expect(proposalRegion.textContent).toContain('回流到项目频道与 OntoCore 候选知识');
    expect(detail.textContent).toContain('已提交知识提案');
  }, 30_000);

  it('waits for project-channel knowledge proposal confirmation before drafting OntoCore return', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:25:30.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    expect(within(detail).queryByRole('button', { name: '生成 OntoCore 回流请求' })).toBeNull();
    const proposalRegion = within(detail).getByRole('region', { name: '最近知识提案' });
    expect(proposalRegion.textContent).toContain('等待项目频道确认可回流后，再生成 OntoCore 回流请求');
  }, 30_000);

  it('broadcasts posted knowledge proposals to the project channel for owner confirmation', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:26:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    const retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const proposalMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：知识提案同步：自营收车/,
    });
    expect(proposalMessage.textContent).toContain('来自项目管理频道的项目知识提案');
    expect(proposalMessage.textContent).toContain('知识回流建议');
    expect(proposalMessage.textContent).toContain('模型校准建议');

    const proposalPoll = within(proposalMessage).getByRole('radiogroup', { name: '知识提案确认' });
    await user.click(within(proposalPoll).getByRole('radio', { name: '确认可回流，0 票' }));
    expect(within(proposalPoll).getByRole('radio', { name: '确认可回流，1 票' })).toBeTruthy();
  }, 30_000);

  it('surfaces project-channel knowledge proposal confirmation in retrospective management', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:27:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const proposalMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：知识提案同步：自营收车/,
    });
    const proposalPoll = within(proposalMessage).getByRole('radiogroup', { name: '知识提案确认' });
    await user.click(within(proposalPoll).getByRole('radio', { name: '补充证据，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    const confirmationRegion = within(detail).getByRole('region', { name: '项目频道知识提案确认' });
    expect(confirmationRegion.textContent).toContain('补充证据 · 1 票');
    expect(confirmationRegion.textContent).toContain('PMO 暂缓 OntoCore 回流');
    expect(detail.textContent).toContain('知识提案待补证');
    expect(within(detail).queryByRole('button', { name: '生成 OntoCore 回流请求' })).toBeNull();
    expect(within(confirmationRegion).getByRole('button', { name: '生成知识提案追问：自营收车' })).toBeTruthy();
  }, 30_000);

  it('drafts a knowledge proposal follow-up and syncs it back to the project channel', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:27:30.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    let projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const proposalMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：知识提案同步：自营收车/,
    });
    const proposalPoll = within(proposalMessage).getByRole('radiogroup', { name: '知识提案确认' });
    await user.click(within(proposalPoll).getByRole('radio', { name: '补充证据，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const confirmationRegion = within(detail).getByRole('region', { name: '项目频道知识提案确认' });

    await user.click(within(confirmationRegion).getByRole('button', { name: '生成知识提案追问：自营收车' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('知识提案追问：自营收车');
    expect(composer.textContent).toContain('补充证据 · 1 票');
    expect(composer.textContent).toContain('请项目 Owner 补充上线效果、数据分析或用户反馈');

    await user.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：知识提案追问：自营收车/ })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const followUpMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：知识提案追问同步：自营收车/,
    });
    expect(followUpMessage.textContent).toContain('来自项目管理频道的知识提案追问');
    expect(followUpMessage.textContent).toContain('上一轮确认状态');
    const followUpPoll = within(followUpMessage).getByRole('radiogroup', { name: '知识提案确认' });
    await user.click(within(followUpPoll).getByRole('radio', { name: '确认可回流，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const updatedConfirmationRegion = within(detail).getByRole('region', { name: '项目频道知识提案确认' });
    expect(updatedConfirmationRegion.textContent).toContain('确认可回流 · 1 票');
    expect(detail.textContent).toContain('生成 OntoCore 请求');
  }, 30_000);

  it('drafts and surfaces OntoCore return requests from posted knowledge proposals', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:28:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：项目知识提案：自营收车/ })).toBeTruthy();

    const channelTree = await confirmOwnedCarKnowledgeProposalCanReturn(user);
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成 OntoCore 回流请求' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('OntoCore 知识回流请求：自营收车');
    expect(composer.textContent).toContain('候选知识');
    expect(composer.textContent).toContain('来源知识提案');
    expect(composer.textContent).toContain('模型校准建议');

    await user.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：OntoCore 知识回流请求：自营收车/ })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    const ontocoreRegion = within(detail).getByRole('region', { name: '最近 OntoCore 回流请求' });
    expect(ontocoreRegion.textContent).toContain('候选知识');
    expect(detail.textContent).toContain('等待项目频道确认');
  }, 30_000);

  it('broadcasts OntoCore return requests to the project channel', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:32:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：项目知识提案：自营收车/ })).toBeTruthy();

    const channelTree = await confirmOwnedCarKnowledgeProposalCanReturn(user);
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    await user.click(within(detail).getByRole('button', { name: '生成 OntoCore 回流请求' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：OntoCore 知识回流请求：自营收车/ })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const broadcastMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：知识回流同步：自营收车/,
    });
    expect(broadcastMessage).toBeTruthy();
    expect(within(projectWorkspace).getByText(/来自项目管理频道的 OntoCore 知识回流请求/)).toBeTruthy();
    expect(broadcastMessage.textContent).toContain('候选知识');
    const returnPoll = within(projectWorkspace).getByRole('radiogroup', { name: '知识回流确认' });
    await user.click(within(returnPoll).getByRole('radio', { name: '确认准确，0 票' }));
    expect(within(returnPoll).getByRole('radio', { name: '确认准确，1 票' })).toBeTruthy();
  }, 30_000);

  it('archives confirmed learning and syncs the closure back to the project channel', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:34:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await confirmOwnedCarKnowledgeProposalCanReturn(user);
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    await user.click(within(detail).getByRole('button', { name: '生成 OntoCore 回流请求' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    let projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const returnPoll = await within(projectWorkspace).findByRole('radiogroup', { name: '知识回流确认' });
    await user.click(within(returnPoll).getByRole('radio', { name: '确认准确，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const confirmationRegion = within(detail).getByRole('region', { name: '项目频道知识回流确认' });

    await user.click(within(confirmationRegion).getByRole('button', { name: '生成学习归档：自营收车' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('项目学习归档：自营收车');
    expect(composer.textContent).toContain('确认准确 · 1 票');
    expect(composer.textContent).toContain('知识回流结论');
    expect(composer.textContent).toContain('后续模型校准');

    await user.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：项目学习归档：自营收车/ })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const archiveSyncMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：学习归档同步：自营收车/,
    });
    expect(archiveSyncMessage.textContent).toContain('来自项目管理频道的项目学习归档');
    expect(archiveSyncMessage.textContent).toContain('知识回流结论');
    const archivePoll = within(archiveSyncMessage).getByRole('radiogroup', { name: '学习归档确认' });
    await user.click(within(archivePoll).getByRole('radio', { name: '已归档，0 票' }));
    expect(within(archivePoll).getByRole('radio', { name: '已归档，1 票' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const archiveRegion = within(detail).getByRole('region', { name: '最近学习归档' });
    expect(archiveRegion.textContent).toContain('候选知识已由项目频道确认准确');
    const archiveConfirmationRegion = within(detail).getByRole('region', { name: '项目频道学习归档确认' });
    expect(archiveConfirmationRegion.textContent).toContain('已归档 · 1 票');
    expect(archiveConfirmationRegion.textContent).toContain('项目频道已确认学习归档进入后续项目上下文');
    expect(detail.textContent).toContain('项目频道已归档');
    expect(within(retrospective).getByText('学习闭环').closest('article')?.textContent).toContain('1');
    // UI-9：复盘头部指标卡精简后，说明文字收进 title 提示（不再是可见正文）。
    expect(within(retrospective).getByText('学习闭环').closest('article')?.getAttribute('title')).toContain(
      '项目频道确认归档',
    );
    expect(within(detail).getByText('已完成学习闭环')).toBeTruthy();
    expect(within(detail).queryByRole('button', { name: '生成项目频道复盘文档' })).toBeNull();
    expect(within(detail).queryByRole('button', { name: '生成知识提案' })).toBeNull();
    expect(within(detail).queryByRole('button', { name: '生成 OntoCore 回流请求' })).toBeNull();
  }, 30_000);

  it('drafts a learning archive follow-up when the project channel requests more material', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:34:30.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await confirmOwnedCarKnowledgeProposalCanReturn(user);
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    await user.click(within(detail).getByRole('button', { name: '生成 OntoCore 回流请求' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const returnPoll = await within(projectWorkspace).findByRole('radiogroup', { name: '知识回流确认' });
    await user.click(within(returnPoll).getByRole('radio', { name: '确认准确，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const returnConfirmationRegion = within(detail).getByRole('region', { name: '项目频道知识回流确认' });
    await user.click(within(returnConfirmationRegion).getByRole('button', { name: '生成学习归档：自营收车' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const updatedProjectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const archiveSyncMessage = await within(updatedProjectWorkspace).findByRole('article', {
      name: /频道消息：学习归档同步：自营收车/,
    });
    const archivePoll = within(archiveSyncMessage).getByRole('radiogroup', { name: '学习归档确认' });
    await user.click(within(archivePoll).getByRole('radio', { name: '需要补充，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const archiveConfirmationRegion = within(detail).getByRole('region', { name: '项目频道学习归档确认' });
    await user.click(within(archiveConfirmationRegion).getByRole('button', { name: '生成学习归档追问：自营收车' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('学习归档追问：自营收车');
    expect(composer.textContent).toContain('需要补充 · 1 票');
    expect(composer.textContent).toContain('补充归档材料');
  }, 30_000);

  it('broadcasts learning archive follow-ups back to the project channel for another confirmation', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:34:45.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await confirmOwnedCarKnowledgeProposalCanReturn(user);
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    await user.click(within(detail).getByRole('button', { name: '生成 OntoCore 回流请求' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    let projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const returnPoll = await within(projectWorkspace).findByRole('radiogroup', { name: '知识回流确认' });
    await user.click(within(returnPoll).getByRole('radio', { name: '确认准确，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const returnConfirmationRegion = within(detail).getByRole('region', { name: '项目频道知识回流确认' });
    await user.click(within(returnConfirmationRegion).getByRole('button', { name: '生成学习归档：自营收车' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const archiveSyncMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：学习归档同步：自营收车/,
    });
    const archivePoll = within(archiveSyncMessage).getByRole('radiogroup', { name: '学习归档确认' });
    await user.click(within(archivePoll).getByRole('radio', { name: '需要补充，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const archiveConfirmationRegion = within(detail).getByRole('region', { name: '项目频道学习归档确认' });
    await user.click(within(archiveConfirmationRegion).getByRole('button', { name: '生成学习归档追问：自营收车' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const followUpMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：学习归档追问同步：自营收车/,
    });
    expect(followUpMessage.textContent).toContain('来自项目管理频道的学习归档追问');
    expect(followUpMessage.textContent).toContain('请项目 Owner 补充归档材料');
    const followUpPolls = within(projectWorkspace).getAllByRole('radiogroup', { name: '学习归档确认' });
    const latestFollowUpPoll = followUpPolls.at(-1);
    expect(latestFollowUpPoll).toBeTruthy();
    await user.click(within(latestFollowUpPoll!).getByRole('radio', { name: '已归档，0 票' }));
    expect(within(latestFollowUpPoll!).getByRole('radio', { name: '已归档，1 票' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const updatedArchiveConfirmationRegion = within(detail).getByRole('region', { name: '项目频道学习归档确认' });
    expect(updatedArchiveConfirmationRegion.textContent).toContain('已归档 · 1 票');
    expect(detail.textContent).toContain('项目频道已归档');
  }, 30_000);

  it('drafts a knowledge return follow-up after the project channel requests evidence', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:36:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await confirmOwnedCarKnowledgeProposalCanReturn(user);
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    await user.click(within(detail).getByRole('button', { name: '生成 OntoCore 回流请求' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const returnPoll = await within(projectWorkspace).findByRole('radiogroup', { name: '知识回流确认' });
    await user.click(within(returnPoll).getByRole('radio', { name: '补充证据，0 票' }));
    expect(within(returnPoll).getByRole('radio', { name: '补充证据，1 票' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const confirmationRegion = within(detail).getByRole('region', { name: '项目频道知识回流确认' });
    await user.click(within(confirmationRegion).getByRole('button', { name: '生成回流追问：自营收车' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('知识回流追问：自营收车');
    expect(composer.textContent).toContain('补充证据 · 1 票');
    expect(composer.textContent).toContain('需要补充');
  }, 30_000);

  it('broadcasts knowledge return follow-ups back to the project channel for another confirmation', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:38:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '复盘管理' }));
    let retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    let detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    await user.click(within(detail).getByRole('button', { name: '生成知识提案' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await confirmOwnedCarKnowledgeProposalCanReturn(user);
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    await user.click(within(detail).getByRole('button', { name: '生成 OntoCore 回流请求' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    let projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const returnPoll = await within(projectWorkspace).findByRole('radiogroup', { name: '知识回流确认' });
    await user.click(within(returnPoll).getByRole('radio', { name: '补充证据，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const confirmationRegion = within(detail).getByRole('region', { name: '项目频道知识回流确认' });
    await user.click(within(confirmationRegion).getByRole('button', { name: '生成回流追问：自营收车' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const followUpMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：知识回流追问同步：自营收车/,
    });
    expect(followUpMessage.textContent).toContain('来自项目管理频道的知识回流追问');
    expect(followUpMessage.textContent).toContain('请项目 Owner 补充可被 OntoCore 审核的证据链接');
    const followUpPolls = within(projectWorkspace).getAllByRole('radiogroup', { name: '知识回流确认' });
    const latestFollowUpPoll = followUpPolls.at(-1);
    expect(latestFollowUpPoll).toBeTruthy();
    await user.click(within(latestFollowUpPoll!).getByRole('radio', { name: '确认准确，0 票' }));
    expect(within(latestFollowUpPoll!).getByRole('radio', { name: '确认准确，1 票' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    const updatedRetrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    expect(
      within(updatedRetrospective).getByRole('complementary', { name: '项目复盘详情' }).textContent,
    ).toContain('项目频道已确认');
  }, 30_000);

  it('drafts a project tracking sync in the project management discussion composer', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:30:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '项目跟进' }));
    const trackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    await user.click(within(trackingBoard).getByRole('button', { name: '查看项目跟进：自营收车' }));
    const detail = within(trackingBoard).getByRole('complementary', { name: '项目跟进详情' });

    await user.click(within(detail).getByRole('button', { name: '生成跟进同步' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('项目跟进同步：自营收车');
    expect(composer.textContent).toContain('执行来源');
    expect(composer.textContent).toContain('当前执行源：内置 List');
    expect(composer.textContent).toContain('需求 List 字段：Key、标题、PRD 链接、负责人、状态。');
    expect(composer.textContent).toContain('BRD Canvas：自营收车 业务需求文档');
    expect(composer.textContent).toContain('需求完成');
    expect(composer.textContent).toContain('风险评估');

    await user.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：项目跟进同步：自营收车/ })).toBeTruthy();

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const trackingSyncMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：项目跟进同步：自营收车/,
    });
    expect(trackingSyncMessage.textContent).toContain('来自项目管理频道的项目跟进同步');
    expect(trackingSyncMessage.textContent).toContain('需求 7/10');
    expect(trackingSyncMessage.textContent).toContain('风险评估');
    const trackingPoll = within(projectWorkspace).getByRole('radiogroup', { name: '项目跟进确认' });
    await user.click(within(trackingPoll).getByRole('radio', { name: '进展已确认，0 票' }));
    expect(within(trackingPoll).getByRole('radio', { name: '进展已确认，1 票' })).toBeTruthy();
  });

  it('drafts risk handling and effect recap from project tracking detail into discussion', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:45:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '项目跟进' }));
    const trackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    await user.click(within(trackingBoard).getByRole('button', { name: '查看项目跟进：自营收车' }));
    const detail = within(trackingBoard).getByRole('complementary', { name: '项目跟进详情' });

    await user.click(within(detail).getByRole('button', { name: '生成风险处理讨论' }));

    let composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('项目风险处理：自营收车');
    expect(composer.textContent).toContain('风险评估');
    expect(composer.textContent).toContain('AI 建议');
    expect(composer.textContent).toContain('处理动作');

    await user.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：项目风险处理：自营收车/ })).toBeTruthy();

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '项目跟进' }));
    const updatedTrackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    await user.click(within(updatedTrackingBoard).getByRole('button', { name: '查看项目跟进：自营收车' }));
    const updatedDetail = within(updatedTrackingBoard).getByRole('complementary', { name: '项目跟进详情' });
    const effectInput = within(updatedDetail).getByRole('textbox', { name: '效果内容总结' });
    await user.clear(effectInput);
    await user.type(effectInput, '试点上线后高价值线索响应时长下降 18%，门店反馈需要继续观察库存匹配准确率。');
    await user.click(within(updatedDetail).getByRole('button', { name: '生成效果回收同步' }));

    composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('项目效果回收：自营收车');
    expect(composer.textContent).toContain('效果内容');
    expect(composer.textContent).toContain('响应时长下降 18%');
    expect(composer.textContent).toContain('复盘建议');
  });

  it('feeds posted effect recaps into retrospective management', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:50:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '项目跟进' }));
    const trackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    await user.click(within(trackingBoard).getByRole('button', { name: '查看项目跟进：自营收车' }));
    const trackingDetail = within(trackingBoard).getByRole('complementary', { name: '项目跟进详情' });
    const effectLinkInput = within(trackingDetail).getByRole('textbox', { name: '效果分析链接' });
    await user.clear(effectLinkInput);

    await waitFor(() => {
      expect(within(trackingDetail).queryByText('查看分析链接')).toBeNull();
    });

    await user.type(effectLinkInput, 'https://analytics.example.com/owned-cars-effect');
    expect(within(trackingDetail).getByRole('link', { name: '查看分析链接' }).getAttribute('href')).toBe(
      'https://analytics.example.com/owned-cars-effect',
    );

    const effectInput = within(trackingDetail).getByRole('textbox', { name: '效果内容总结' });
    await user.clear(effectInput);
    await user.type(effectInput, '试点上线后高价值线索响应时长下降 18%，门店反馈需要继续观察库存匹配准确率。');
    await user.click(within(trackingDetail).getByRole('button', { name: '生成效果回收同步' }));
    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('分析链接：https://analytics.example.com/owned-cars-effect');
    await user.click(await screen.findByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：项目效果回收：自营收车/ })).toBeTruthy();

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    const retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });

    const recapRegion = within(detail).getByRole('region', { name: '最近效果回收' });
    expect(recapRegion).toBeTruthy();
    expect(within(recapRegion).getByRole('link', { name: '查看分析链接' }).getAttribute('href')).toBe(
      'https://analytics.example.com/owned-cars-effect',
    );
    expect(within(recapRegion).getByText(/响应时长下降 18%/)).toBeTruthy();
    expect(detail.textContent).toContain('响应时长下降 18%');

    await user.click(within(detail).getByRole('button', { name: '生成项目频道复盘文档' }));

    const documentWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const canvasSurface = within(documentWorkspace).getByRole('region', { name: '频道文档' });
    const documentBlock = within(canvasSurface).getByRole('group', {
      name: '文档块：项目管理 Agent 初步复盘材料',
    });
    expect(documentBlock.textContent).toContain('项目复盘文档：自营收车');
    expect(documentBlock.textContent).toContain('最近效果回收');
    expect(documentBlock.textContent).toContain('响应时长下降 18%');
    expect(documentBlock.textContent).toContain('分析链接：https://analytics.example.com/owned-cars-effect');
  });

  it('syncs posted project effect recaps back to the project channel for confirmation', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:55:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '项目跟进' }));
    const trackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    await user.click(within(trackingBoard).getByRole('button', { name: '查看项目跟进：自营收车' }));
    const trackingDetail = within(trackingBoard).getByRole('complementary', { name: '项目跟进详情' });
    const effectLinkInput = within(trackingDetail).getByRole('textbox', { name: '效果分析链接' });
    await user.clear(effectLinkInput);
    await user.type(effectLinkInput, 'https://analytics.example.com/owned-cars-effect');
    const effectInput = within(trackingDetail).getByRole('textbox', { name: '效果内容总结' });
    await user.clear(effectInput);
    await user.type(effectInput, '试点上线后高价值线索响应时长下降 18%，库存匹配准确率仍需观察。');
    await user.click(within(trackingDetail).getByRole('button', { name: '生成效果回收同步' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const effectRecapMessage = await within(projectWorkspace).findByRole('article', {
      name: /频道消息：项目效果回收：自营收车/,
    });
    expect(effectRecapMessage.textContent).toContain('来自项目管理频道的项目效果回收');
    expect(effectRecapMessage.textContent).toContain('响应时长下降 18%');
    expect(effectRecapMessage.textContent).toContain('分析链接：https://analytics.example.com/owned-cars-effect');

    const effectPoll = within(projectWorkspace).getByRole('radiogroup', { name: '效果回收确认' });
    await user.click(within(effectPoll).getByRole('radio', { name: '效果已确认，0 票' }));
    expect(within(effectPoll).getByRole('radio', { name: '效果已确认，1 票' })).toBeTruthy();
  });

  it('surfaces project-channel effect recap confirmation in retrospective management', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T11:58:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '项目跟进' }));
    const trackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    await user.click(within(trackingBoard).getByRole('button', { name: '查看项目跟进：自营收车' }));
    const trackingDetail = within(trackingBoard).getByRole('complementary', { name: '项目跟进详情' });
    const effectInput = within(trackingDetail).getByRole('textbox', { name: '效果内容总结' });
    await user.clear(effectInput);
    await user.type(effectInput, '试点上线后高价值线索响应时长下降 18%，库存匹配准确率仍需补充数据。');
    await user.click(within(trackingDetail).getByRole('button', { name: '生成效果回收同步' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const effectPoll = await within(projectWorkspace).findByRole('radiogroup', { name: '效果回收确认' });
    await user.click(within(effectPoll).getByRole('radio', { name: '数据需补充，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    const retrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    const detail = within(retrospective).getByRole('complementary', { name: '项目复盘详情' });
    const confirmation = within(detail).getByRole('region', { name: '项目频道效果回收确认' });
    expect(confirmation.textContent).toContain('数据需补充 · 1 票');
    expect(confirmation.textContent).toContain('PMO 暂缓复盘定稿');
    expect(within(detail).queryByRole('button', { name: '生成知识提案' })).toBeNull();

    await user.click(within(detail).getByRole('button', { name: '生成项目频道复盘文档' }));
    const documentWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const canvasSurface = within(documentWorkspace).getByRole('region', { name: '频道文档' });
    const documentBlock = within(canvasSurface).getByRole('group', {
      name: '文档块：项目管理 Agent 初步复盘材料',
    });
    expect(documentBlock.textContent).toContain('项目频道效果回收确认');
    expect(documentBlock.textContent).toContain('数据需补充 · 1 票');

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    const refreshedRetrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    const refreshedDetail = within(refreshedRetrospective).getByRole('complementary', { name: '项目复盘详情' });
    const refreshedConfirmation = within(refreshedDetail).getByRole('region', { name: '项目频道效果回收确认' });

    await user.click(within(refreshedConfirmation).getByRole('button', { name: '生成效果回收追问：自营收车' }));
    const followUpComposer = await screen.findByRole('textbox', { name: '频道消息输入' });
    await waitFor(() => {
      expect(followUpComposer.textContent).toContain('项目效果回收追问：自营收车');
    });
    expect(followUpComposer.textContent).toContain('项目频道确认状态');
    expect(followUpComposer.textContent).toContain('数据需补充 · 1 票');
    expect(followUpComposer.textContent).toContain('需要补充');
    await user.click(screen.getByRole('button', { name: '发送' }));

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const updatedProjectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const followUpMessage = await within(updatedProjectWorkspace).findByRole('article', {
      name: /频道消息：项目效果回收追问：自营收车/,
    });
    expect(followUpMessage.textContent).toContain('来自项目管理频道的效果回收追问');
    expect(followUpMessage.textContent).toContain('补充数据证据');
    const followUpPoll = within(followUpMessage).getByRole('radiogroup', { name: '效果回收确认' });
    await user.click(within(followUpPoll).getByRole('radio', { name: '效果已确认，0 票' }));
    expect(within(followUpPoll).getByRole('radio', { name: '效果已确认，1 票' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '复盘管理' }));
    const finalRetrospective = await screen.findByRole('region', { name: '项目复盘工作台' });
    const finalDetail = within(finalRetrospective).getByRole('complementary', { name: '项目复盘详情' });
    const finalConfirmation = within(finalDetail).getByRole('region', { name: '项目频道效果回收确认' });
    expect(finalConfirmation.textContent).toContain('效果已确认 · 1 票');
    expect(within(finalConfirmation).queryByRole('button', { name: '生成效果回收追问：自营收车' })).toBeNull();
    expect(within(finalDetail).getByRole('button', { name: '生成知识提案' })).toBeTruthy();
  });

  it('drafts a priority ranking announcement in the project management discussion composer', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T12:00:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '优先级管理' }));
    const priorityMeeting = await screen.findByRole('region', { name: '优先级评审会议工作台' });

    await user.click(within(priorityMeeting).getByRole('button', { name: '发布排序到频道' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('项目优先级发布');
    expect(composer.textContent).toContain('自营收车');
    expect(composer.textContent).toContain('S级项目');

    await user.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：项目优先级发布/ })).toBeTruthy();
  });

  it('broadcasts a published priority ranking to project channels', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T12:30:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '优先级管理' }));
    const priorityMeeting = await screen.findByRole('region', { name: '优先级评审会议工作台' });

    await user.click(within(priorityMeeting).getByRole('button', { name: '发布排序到频道' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));

    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    expect(
      await within(projectWorkspace).findByRole('article', { name: /频道消息：项目优先级接收：自营收车/ }),
    ).toBeTruthy();
    expect(within(projectWorkspace).getByText(/来自项目管理频道的最新排序已发布/)).toBeTruthy();
    expect(within(projectWorkspace).getByText(/S级项目/)).toBeTruthy();
    const confirmationPoll = within(projectWorkspace).getByRole('radiogroup', { name: '优先级同步确认' });
    await user.click(within(confirmationPoll).getByRole('radio', { name: '已确认资源，0 票' }));
    expect(within(confirmationPoll).getByRole('radio', { name: '已确认资源，1 票' })).toBeTruthy();
  });

  it('summarizes priority sync receipt conflicts in project tracking', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T13:00:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '优先级管理' }));
    const priorityMeeting = await screen.findByRole('region', { name: '优先级评审会议工作台' });
    await user.click(within(priorityMeeting).getByRole('button', { name: '发布排序到频道' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const confirmationPoll = await within(projectWorkspace).findByRole('radiogroup', { name: '优先级同步确认' });
    await user.click(within(confirmationPoll).getByRole('radio', { name: '资源有冲突，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '项目跟进' }));
    const trackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    // #10：频道公告回执归入「概览」子节点。
    await user.click(within(trackingBoard).getByRole('tab', { name: '概览' }));
    const receiptSummary = within(trackingBoard).getByRole('region', { name: '优先级同步回执' });

    expect(within(receiptSummary).getByText('资源有冲突')).toBeTruthy();
    expect(within(receiptSummary).getByText('自营收车')).toBeTruthy();
    expect(within(receiptSummary).getByText(/PMO 协调/)).toBeTruthy();
  });

  it('drafts a PMO coordination message from priority sync receipt conflicts', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T13:15:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '优先级管理' }));
    const priorityMeeting = await screen.findByRole('region', { name: '优先级评审会议工作台' });
    await user.click(within(priorityMeeting).getByRole('button', { name: '发布排序到频道' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const confirmationPoll = await within(projectWorkspace).findByRole('radiogroup', { name: '优先级同步确认' });
    await user.click(within(confirmationPoll).getByRole('radio', { name: '资源有冲突，0 票' }));

    await user.click(within(channelTree).getByRole('button', { name: '项目跟进' }));
    const trackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    // #10：频道公告回执归入「概览」子节点。
    await user.click(within(trackingBoard).getByRole('tab', { name: '概览' }));
    const receiptSummary = within(trackingBoard).getByRole('region', { name: '优先级同步回执' });

    await user.click(within(receiptSummary).getByRole('button', { name: '生成 PMO 协调：自营收车' }));

    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('PMO 协调：自营收车');
    expect(composer.textContent).toContain('资源有冲突');
    expect(composer.textContent).toContain('项目优先级同步回执');

    await user.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: /频道消息：PMO 协调：自营收车/ })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    const updatedProjectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    expect(
      await within(updatedProjectWorkspace).findByRole('article', { name: /频道消息：PMO 协调同步：自营收车/ }),
    ).toBeTruthy();
    expect(within(updatedProjectWorkspace).getByText(/来自项目管理频道的 PMO 协调结论/)).toBeTruthy();
    const coordinationPoll = within(updatedProjectWorkspace).getByRole('radiogroup', { name: 'PMO 协调确认' });
    await user.click(within(coordinationPoll).getByRole('radio', { name: '接受调整，0 票' }));
    expect(within(coordinationPoll).getByRole('radio', { name: '接受调整，1 票' })).toBeTruthy();

    await user.click(within(channelTree).getByRole('button', { name: '项目跟进' }));
    const updatedTrackingBoard = await screen.findByRole('region', { name: '项目跟进看板' });
    await user.click(within(updatedTrackingBoard).getByRole('tab', { name: '概览' }));
    const updatedReceiptSummary = within(updatedTrackingBoard).getByRole('region', { name: '优先级同步回执' });
    expect(within(updatedReceiptSummary).getByText('PMO 协调确认')).toBeTruthy();
    expect(within(updatedReceiptSummary).getByText(/接受调整/)).toBeTruthy();
  });

  it('broadcasts a published priority ranking to parent domain channels', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T12:45:00.000Z');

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

    await user.click(await screen.findByRole('button', { name: '优先级管理' }));
    const priorityMeeting = await screen.findByRole('region', { name: '优先级评审会议工作台' });

    await user.click(within(priorityMeeting).getByRole('button', { name: '发布排序到频道' }));
    await user.click(await screen.findByRole('button', { name: '发送' }));

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await user.click(within(channelTree).getByRole('button', { name: '自营业务' }));

    const domainWorkspace = await screen.findByRole('region', { name: '自营业务 频道工作区' });
    expect(
      await within(domainWorkspace).findByRole('article', { name: /频道消息：项目优先级接收：自营业务/ }),
    ).toBeTruthy();
    expect(within(domainWorkspace).getByText(/领域相关项目/)).toBeTruthy();
    expect(within(domainWorkspace).getByText(/自营收车/)).toBeTruthy();
    expect(within(domainWorkspace).getByText(/加盟商专项/)).toBeTruthy();
  });

  it('returns from a project channel to the project management priority ranking via the header affordance', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T13:00:00.000Z');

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

    // 真实项目频道（映射到某个优先级项）应展示「回优先级管理」入口。
    const projectWorkspace = await screen.findByRole('region', { name: '自营收车 频道工作区' });
    const returnControl = within(projectWorkspace).getByRole('button', {
      name: '从 自营收车 回到优先级管理排名',
    });

    await user.click(returnControl);

    // 落到项目管理频道的优先级管理排名（priority 场景）。
    const managementWorkspace = await screen.findByRole('region', { name: '项目管理 频道工作区' });
    const workbench = await within(managementWorkspace).findByRole('region', { name: '项目优先级工作台' });
    expect(within(workbench).getByRole('table', { name: '项目优先级表' })).toBeTruthy();
    // 项目管理频道本身不是项目频道，不应展示回优先级管理入口（可见性按项目频道集合收敛）。
    expect(within(managementWorkspace).queryByRole('button', { name: /回到优先级管理排名/ })).toBeNull();
  }, 20_000);

  it('carries the selected project across project management sub-views', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T08:15:00.000Z');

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

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });

    // 在「优先级管理」里选中一个非默认项目（门店销售，默认选中的是自营收车）。
    await user.click(within(channelTree).getByRole('button', { name: '优先级管理' }));
    const workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('button', { name: '选择项目：门店销售' }));
    expect((within(workbench).getByRole('textbox', { name: '项目名称' }) as HTMLInputElement).value).toBe('门店销售');

    // 切到「项目总览」：选择应随之带过来，详情展示门店销售。
    await user.click(within(channelTree).getByRole('button', { name: '项目总览' }));
    const overviewDetail = await screen.findByRole('complementary', { name: '项目总览详情' });
    expect(within(overviewDetail).getByRole('heading', { name: '门店销售' })).toBeTruthy();

    // 在总览里改选自营收车（已立项项目），选择应反向写回统一状态。
    await user.click(within(workbench).getByRole('button', { name: '查看项目详情：自营收车' }));
    await waitFor(() =>
      expect(within(overviewDetail).getByRole('heading', { name: '自营收车' })).toBeTruthy(),
    );

    // 回到「优先级管理」：详情面板保持自营收车（总览 → 优先级 带过来）。
    await user.click(within(channelTree).getByRole('button', { name: '优先级管理' }));
    await waitFor(() =>
      expect((within(workbench).getByRole('textbox', { name: '项目名称' }) as HTMLInputElement).value).toBe('自营收车'),
    );

    // 切到「项目跟进」：跟进详情应自动展示自营收车（选择带到跟进视图）。
    await user.click(within(channelTree).getByRole('button', { name: '项目跟进' }));
    const trackingDetail = await screen.findByRole('complementary', { name: '项目跟进详情' });
    expect(within(trackingDetail).getByRole('heading', { name: '自营收车' })).toBeTruthy();
  }, 20_000);

  it('keeps the selected project after navigating into a project channel and back', async () => {
    const user = userEvent.setup();
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-23T08:45:00.000Z');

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

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });

    // 在「优先级管理」里选中一个非默认项目（门店销售）。
    await user.click(within(channelTree).getByRole('button', { name: '优先级管理' }));
    let workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    await user.click(within(workbench).getByRole('button', { name: '选择项目：门店销售' }));
    expect((within(workbench).getByRole('textbox', { name: '项目名称' }) as HTMLInputElement).value).toBe('门店销售');

    // 进入某个项目频道（ChannelsView 以 channel.id 为 key，会卸载并重挂工作台）。
    await user.click(within(channelTree).getByRole('button', { name: '自营收车' }));
    await screen.findByRole('region', { name: '自营收车 频道工作区' });

    // 回到项目管理的优先级管理排名；跨越重挂后，之前选中的项目应仍被选中。
    await user.click(within(channelTree).getByRole('button', { name: '优先级管理' }));
    await screen.findByRole('region', { name: '项目管理 频道工作区' });
    workbench = await screen.findByRole('region', { name: '项目优先级工作台' });
    await waitFor(() =>
      expect((within(workbench).getByRole('textbox', { name: '项目名称' }) as HTMLInputElement).value).toBe('门店销售'),
    );
  }, 30_000);
});
