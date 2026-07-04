/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildChannelArtifactPageHash } from './components/channelArtifactPageModel';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';

const createDragDataTransfer = () => {
  const data = new Map<string, string>();

  return {
    dropEffect: 'move',
    effectAllowed: 'move',
    getData: (type: string) => data.get(type) ?? '',
    setData: (type: string, value: string) => {
      data.set(type, value);
    },
  };
};

const openChannelWorkbenchFromOverflow = async () => {
  const channelTabs = await screen.findByLabelText('频道工作区导航');
  await userEvent.click(within(channelTabs).getByRole('button', { name: '更多标签页' }));
  const overflowMenu = await screen.findByLabelText('更多频道标签页');
  await userEvent.click(within(overflowMenu).getByRole('button', { name: '工作台' }));
};

describe('App Slack canvas and list integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-canvas-list-integration');
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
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
    await userEvent.click(within(canvasAction).getByRole('button', { name: '分享文档' }));
    const shareDialog = await screen.findByRole('dialog', { name: '分享文档' });
    expect(within(shareDialog).getByText(/不改变 OntoCore 或 DeliveryHub 权威状态/)).toBeTruthy();
    await userEvent.click(within(shareDialog).getByRole('button', { name: '复制文档链接' }));
    expect(await within(canvasAction).findByText('已复制文档链接')).toBeTruthy();

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    await userEvent.click(within(canvasAction).getByRole('button', { name: '打开文档目录' }));
    const outlineMenu = await screen.findByRole('menu', { name: '文档目录' });
    expect(within(outlineMenu).getByRole('menuitem', { name: /验证假设/ })).toBeTruthy();
    await userEvent.click(within(outlineMenu).getByRole('menuitem', { name: /实验闭环/ }));
    expect(await within(canvasAction).findByText('已定位文档块')).toBeTruthy();

    const validationBlock = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    await userEvent.click(validationBlock);
    await userEvent.click(within(validationBlock).getByRole('button', { name: '打开块更多操作：验证假设' }));
    await userEvent.click(screen.getByRole('menuitem', { name: '复制块链接' }));
    expect(await within(canvasAction).findByText('已复制块链接')).toBeTruthy();
    await userEvent.click(within(validationBlock).getByRole('button', { name: '打开块更多操作：验证假设' }));
    await userEvent.click(screen.getByRole('menuitem', { name: '决策' }));
    expect(await within(canvasAction).findByText('已转为决策')).toBeTruthy();
    await userEvent.click(within(validationBlock).getByRole('button', { name: '打开块更多操作：验证假设' }));
    await userEvent.click(screen.getByRole('menuitem', { name: '评论' }));
    const commentDock = await screen.findByRole('complementary', { name: 'Slack 式文档评论抽屉' });
    expect(await within(commentDock).findByText('块评论：验证假设')).toBeTruthy();
    const blockCommentArticle = within(commentDock).getByText('块评论：验证假设').closest('article') as HTMLElement;
    await userEvent.click(within(blockCommentArticle).getByRole('button', { name: '定位' }));
    expect(await within(canvasAction).findByText('已定位文档块')).toBeTruthy();

    const validationBlockForMoveDown = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    await userEvent.click(validationBlockForMoveDown);
    await userEvent.click(within(validationBlockForMoveDown).getByRole('button', { name: '打开块更多操作：验证假设' }));
    await userEvent.click(screen.getByRole('menuitem', { name: '下移' }));
    expect(await within(canvasAction).findByText('已下移块')).toBeTruthy();
    const validationBlockForMoveUp = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    await userEvent.click(validationBlockForMoveUp);
    await userEvent.click(within(validationBlockForMoveUp).getByRole('button', { name: '打开块更多操作：验证假设' }));
    await userEvent.click(screen.getByRole('menuitem', { name: '上移' }));
    expect(await within(canvasAction).findByText('已上移块')).toBeTruthy();

    fireEvent.change(within(commentDock).getByLabelText('文档评论输入'), {
      target: { value: 'Slack 评论抽屉保持在文档旁边' },
    });
    await userEvent.click(within(commentDock).getByRole('button', { name: '发表评论' }));
    expect(await within(commentDock).findByText('Slack 评论抽屉保持在文档旁边')).toBeTruthy();
    const documentCommentArticle = within(commentDock).getByText('Slack 评论抽屉保持在文档旁边').closest('article') as HTMLElement;
    await userEvent.click(within(documentCommentArticle).getByRole('button', { name: '回复' }));
    await userEvent.type(within(documentCommentArticle).getByLabelText('回复评论：Slack 评论抽屉保持在文档旁边'), '收到，补一个例子');
    await userEvent.click(within(documentCommentArticle).getByRole('button', { name: '发送回复' }));
    expect(await within(commentDock).findByText('收到，补一个例子')).toBeTruthy();
    await userEvent.click(within(documentCommentArticle).getByRole('button', { name: '解决' }));
    await userEvent.click(within(commentDock).getByRole('tab', { name: '已解决 1' }));
    expect(await within(commentDock).findByText('Slack 评论抽屉保持在文档旁边')).toBeTruthy();
    const documentAssistantPanel = screen.getByRole('complementary', { name: '文档协作栏' });
    expect(within(documentAssistantPanel).getByRole('tab', { name: /评论\s*1/ })).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '打开证据工作台' }));
    const evidenceWorkbench = await screen.findByRole('region', { name: 'Idea 验证文档 证据工作台' });
    expect(within(evidenceWorkbench).getByText('证据工作台')).toBeTruthy();
    expect(within(evidenceWorkbench).getAllByText('channel:channel-sales').length).toBeGreaterThan(0);

    await userEvent.click(within(evidenceWorkbench).getByRole('tab', { name: '摘录' }));
    await userEvent.click((await within(evidenceWorkbench).findAllByRole('button', { name: '批注' }))[0]);
    expect(await within(canvasAction).findByText('已将摘录加入文档批注')).toBeTruthy();
    await userEvent.click(within(documentAssistantPanel).getByRole('tab', { name: /评论/ }));
    const updatedCommentDock = await screen.findByRole('complementary', { name: 'Slack 式文档评论抽屉' });
    expect(await within(updatedCommentDock).findByText(/证据摘录待复核：验证假设/)).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '打开证据工作台' }));
    const reopenedEvidenceWorkbench = await screen.findByRole('region', { name: 'Idea 验证文档 证据工作台' });
    await userEvent.click(within(reopenedEvidenceWorkbench).getByRole('tab', { name: '待补' }));
    expect(await within(reopenedEvidenceWorkbench).findByText(/频道里有 4 条消息可引用/)).toBeTruthy();
    await userEvent.click(within(reopenedEvidenceWorkbench).getAllByRole('button', { name: '请 Agent 审阅' })[0]);
    expect(await within(canvasAction).findByText('已打开数据分析师 Agent 审阅请求')).toBeTruthy();
    // 请 Agent 审阅后右栏互斥切换到 Agent tab，Agent 对话挂载在文档协作栏内。
    const agentPanel = await screen.findByRole('region', { name: '数据分析师 Agent 对话' });
    const agentPrompt = within(agentPanel).getByLabelText('对数据分析师 Agent 说') as HTMLTextAreaElement;
    expect(agentPrompt.value).toContain('请从数据分析师视角审阅当前文档的证据缺口');
    expect(agentPrompt.value).toContain('不要直接假设缺失证据已经存在');

    // 互斥单开：回到证据 tab 再从待补视图生成 List 项。
    await userEvent.click(within(canvasAction).getByRole('button', { name: '打开证据工作台' }));
    const evidenceAfterAgentReview = await screen.findByRole('region', { name: 'Idea 验证文档 证据工作台' });
    await userEvent.click(within(evidenceAfterAgentReview).getByRole('tab', { name: '待补' }));
    await userEvent.click((await within(evidenceAfterAgentReview).findAllByRole('button', { name: '建 List 项' }))[0]);
    expect(await within(canvasAction).findByText('已写入 项目任务表')).toBeTruthy();

    const validationBlockBeforeDelete = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    await userEvent.click(validationBlockBeforeDelete);
    await userEvent.click(within(validationBlockBeforeDelete).getByRole('button', { name: '删除块：验证假设' }));
    const deleteBlockDialog = await screen.findByRole('dialog', { name: '确认删除块：验证假设' });
    await userEvent.click(within(deleteBlockDialog).getByRole('button', { name: '确认删除' }));
    const restoreBar = await screen.findByRole('region', { name: '最近删除的文档块' });
    expect(within(restoreBar).getByText('已删除 “验证假设”块')).toBeTruthy();
    expect(within(canvasRegion).queryByRole('group', { name: '文档块：验证假设' })).toBeNull();
    await userEvent.click(within(restoreBar).getByRole('button', { name: '恢复' }));
    expect(await within(canvasAction).findByText('已恢复块')).toBeTruthy();
    expect(await within(canvasRegion).findByRole('group', { name: '文档块：验证假设' })).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const moreMenu = await screen.findByRole('menu', { name: '文档 Slack 更多操作' });
    // ⋯ 菜单分组：导出（PDF/Word/Markdown/长图）· 文档（收藏/默认/分享与权限/块链接/全屏），全部映射既有能力。
    expect(within(moreMenu).getByText('导出')).toBeTruthy();
    expect(within(moreMenu).getByText('文档')).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '导出 PDF' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '导出 Word (.docx)' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '导出 Markdown' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '导出长图' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '收藏文档' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '设为默认打开' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '分享与权限' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '复制块链接' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '全屏' })).toBeTruthy();
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '保存版本' }));
    expect(await within(canvasAction).findByText('已保存当前版本')).toBeTruthy();

    // 菜单内「复制块链接」作用于当前选中块（映射块工具栏既有能力）。
    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const reopenedMoreMenu = await screen.findByRole('menu', { name: '文档 Slack 更多操作' });
    await userEvent.click(within(reopenedMoreMenu).getByRole('menuitem', { name: '复制块链接' }));
    expect(await within(canvasAction).findByText('已复制块链接')).toBeTruthy();

    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /Lists/ }));
    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect(await within(listsRegion).findByDisplayValue(/补证据：/)).toBeTruthy();
  }, 10000);

  it('reorders document blocks with the drag handle', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T10:20:00.000Z');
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
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const blockList = canvasRegion.querySelector('.slack-canvas-block-list') as HTMLElement;
    const getOrderedBlockLabels = () =>
      Array.from(blockList.querySelectorAll<HTMLElement>('[data-canvas-block-id]')).map((block) =>
        block.getAttribute('aria-label'),
      );

    expect(getOrderedBlockLabels().slice(0, 2)).toEqual(['文档块：验证假设', '文档块：实验闭环']);

    const targetBlock = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    const movedBlock = within(canvasRegion).getByRole('group', { name: '文档块：实验闭环' });
    const dragHandle = within(movedBlock).getByRole('button', { name: '拖拽块：实验闭环' });

    fireEvent.mouseDown(dragHandle, { button: 0 });
    expect(movedBlock.className).toContain('dragging');
    fireEvent.mouseEnter(targetBlock, { buttons: 1 });
    expect(targetBlock.className).toContain('drag-over');
    fireEvent.mouseUp(targetBlock, { button: 0 });

    expect(await within(canvasAction).findByText('已移动块：实验闭环 到第 1 个位置')).toBeTruthy();
    expect(getOrderedBlockLabels().slice(0, 2)).toEqual(['文档块：实验闭环', '文档块：验证假设']);
  });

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
    expect(within(configPanel).getByText('List 辅助栏')).toBeTruthy();
    expect(within(configPanel).getByText('字段')).toBeTruthy();

    await userEvent.click(within(listAction).getByRole('button', { name: '搜索行' }));
    expect(await screen.findByLabelText('搜索列表内容')).toBeTruthy();

    const editButtons = within(configPanel).getAllByRole('button', { name: '编辑' });
    await userEvent.click(editButtons[0]);
    expect(await screen.findByLabelText(/编辑列：/)).toBeTruthy();
  }, 10000);

  it('opens the channel workbench and routes cards into documents lists and workflow builder', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:15:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );
    const targetList = snapshot.channelLists.find(
      (list) => list.channelId === 'channel-sales' && list.title === '项目任务表',
    );

    if (!targetCanvas || !targetList) {
      throw new Error('Expected target canvas and list in channel-sales workspace');
    }

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelWorkflowDrafts: [
          {
            actorId: 'member-sales-lead',
            channelId: 'channel-sales',
            createdAt: '2026-06-09T10:50:00.000Z',
            id: 'workflow-workbench-roi',
            sourceRefs: ['channel:channel-sales', `channel-canvas:${targetCanvas.id}`],
            status: 'published',
            steps: ['收集证据', '生成文档段落', '请求审批'],
            title: 'Submit ROI evidence request',
            trigger: 'List item status changed',
            updatedAt: '2026-06-09T11:00:00.000Z',
          },
        ],
        channelWorkflowRuns: [
          {
            actorId: 'member-sales-lead',
            channelId: 'channel-sales',
            draftId: 'workflow-workbench-roi',
            id: 'run-workbench-roi',
            retryAvailable: true,
            retryCount: 0,
            sourceRefs: ['channel-workflow-draft:workflow-workbench-roi'],
            startedAt: '2026-06-09T11:05:00.000Z',
            status: 'awaiting_user_action',
            stepResults: [{ status: 'awaiting_user_action', step: '请求审批' }],
            title: 'Submit ROI evidence request',
            trigger: 'List item status changed',
          },
        ],
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'workbench',
          activeView: 'channels',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const workbench = await screen.findByRole('region', { name: '频道工作台' });
    expect(within(workbench).getByRole('button', { name: `打开文档：${targetCanvas.title}` })).toBeTruthy();
    expect(within(workbench).getByRole('button', { name: `打开 List：${targetList.title}` })).toBeTruthy();
    expect(within(workbench).getByRole('button', { name: '打开工作流：Submit ROI evidence request' })).toBeTruthy();

    await userEvent.click(within(workbench).getByRole('button', { name: `打开文档：${targetCanvas.title}` }));
    expect(await screen.findByRole('region', { name: '频道文档' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: '更多标签页' })).toBeTruthy();

    await openChannelWorkbenchFromOverflow();
    const reopenedWorkbench = await screen.findByRole('region', { name: '频道工作台' });
    await userEvent.click(within(reopenedWorkbench).getByRole('button', { name: `打开 List：${targetList.title}` }));
    expect(await screen.findByRole('region', { name: '频道 Lists' })).toBeTruthy();

    await openChannelWorkbenchFromOverflow();
    const workflowWorkbench = await screen.findByRole('region', { name: '频道工作台' });
    await userEvent.click(
      within(workflowWorkbench).getByRole('button', { name: '打开工作流：Submit ROI evidence request' }),
    );
    const workflowBuilder = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    const sourceContext = await within(workflowBuilder).findByRole('region', { name: '工作流来源上下文' });
    expect(within(sourceContext).getByText('正在编辑 Submit ROI evidence request')).toBeTruthy();
    expect(within(sourceContext).getByText(/channel-canvas:/)).toBeTruthy();
    expect(within(workflowBuilder).getByDisplayValue('Submit ROI evidence request')).toBeTruthy();

    const workflowStepList = within(workflowBuilder).getByRole('list', { name: '工作流程步骤顺序' });
    const evidenceStep = within(workflowStepList).getByRole('listitem', { name: '第 1 步：收集证据' });
    const approvalStep = within(workflowStepList).getByRole('listitem', { name: '第 3 步：请求审批' });
    const dragDataTransfer = createDragDataTransfer();

    fireEvent.dragStart(evidenceStep, { dataTransfer: dragDataTransfer });
    fireEvent.dragOver(approvalStep, { dataTransfer: dragDataTransfer });
    fireEvent.drop(approvalStep, { dataTransfer: dragDataTransfer });
    fireEvent.dragEnd(evidenceStep, { dataTransfer: dragDataTransfer });

    expect(within(workflowBuilder).getByText('步骤顺序已更新：收集证据 已移动到第 3 步。')).toBeTruthy();
    const reorderedSteps = within(workflowStepList).getAllByRole('listitem');
    expect(reorderedSteps[0].textContent).toContain('生成文档段落');
    expect(reorderedSteps[1].textContent).toContain('请求审批');
    expect(reorderedSteps[2].textContent).toContain('收集证据');

    await userEvent.click(within(workflowBuilder).getByRole('button', { name: '发布审核' }));
    const publishModal = await screen.findByRole('dialog', { name: '发布工作流程' });
    const versionSummary = within(publishModal).getByRole('region', { name: '版本更新摘要' });
    expect(within(versionSummary).getByText('更新 Submit ROI evidence request')).toBeTruthy();
    expect(within(versionSummary).getByText('workflow-workbench-roi')).toBeTruthy();
    expect(
      within(versionSummary).getByText(
        '收集证据 -> 生成文档段落 -> 请求审批 改为 生成文档段落 -> 请求审批 -> 收集证据',
      ),
    ).toBeTruthy();
  }, 10000);

  it('opens document and List tabs in a new page and restores the correct artifact from hash', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T10:45:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );
    const targetList = snapshot.channelLists.find(
      (list) => list.channelId === 'channel-sales' && list.title === '决策记录表',
    );

    if (!targetCanvas || !targetList) {
      throw new Error('Expected target canvas and list in channel-sales workspace');
    }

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
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const { default: App } = await import('./App');

    const canvasRender = render(<App />);
    const canvasRegion = await within(canvasRender.container).findByRole('region', { name: '频道文档' });
    await userEvent.click(
      within(canvasRegion).getByRole('button', { name: `在新页面打开文档：${targetCanvas.title}` }),
    );

    expect(openSpy).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining(
        buildChannelArtifactPageHash({
          artifactId: targetCanvas.id,
          channelId: 'channel-sales',
          kind: 'canvas',
        }),
      ),
      '_blank',
      'noopener,noreferrer',
    );

    canvasRender.unmount();
    cleanup();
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

    const listRender = render(<App />);
    const listsRegion = await within(listRender.container).findByRole('region', { name: '频道 Lists' });
    await userEvent.click(within(listsRegion).getByRole('button', { name: '打开 List' }));
    await userEvent.click(within(listsRegion).getByRole('menuitem', { name: '决策记录表' }));
    await userEvent.click(
      within(listsRegion).getByRole('button', { name: `在新页面打开 List：${targetList.title}` }),
    );

    expect(openSpy).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining(
        buildChannelArtifactPageHash({
          artifactId: targetList.id,
          channelId: 'channel-sales',
          kind: 'list',
        }),
      ),
      '_blank',
      'noopener,noreferrer',
    );

    listRender.unmount();
    cleanup();
    window.history.replaceState(
      null,
      '',
      buildChannelArtifactPageHash({
        artifactId: targetList.id,
        channelId: 'channel-sales',
        kind: 'list',
      }),
    );

    const restoredRender = render(<App />);
    const restoredListsRegion = await within(restoredRender.container).findByRole('region', { name: '频道 Lists' });
    expect((within(restoredListsRegion).getByRole('textbox', { name: 'List 名称' }) as HTMLInputElement).value).toBe(
      '决策记录表',
    );
  }, 10000);

  it('supports drag reordering for open document and List tabs', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:00:00.000Z');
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

    const canvasRender = render(<App />);
    const canvasRegion = await within(canvasRender.container).findByRole('region', { name: '频道文档' });
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '新建文档' }));

    const newDocumentTab = within(canvasRegion).getByRole('tab', { name: '未命名文档' });
    const existingDocumentTab = within(canvasRegion).getByRole('tab', { name: 'Idea 验证文档' });
    const documentDrag = createDragDataTransfer();

    fireEvent.dragStart(newDocumentTab, { dataTransfer: documentDrag });
    fireEvent.dragOver(existingDocumentTab, { dataTransfer: documentDrag });
    fireEvent.drop(existingDocumentTab, { dataTransfer: documentDrag });
    fireEvent.dragEnd(newDocumentTab, { dataTransfer: documentDrag });

    expect(within(canvasRegion).getAllByRole('tab')[0].getAttribute('aria-label')).toBe('未命名文档');

    canvasRender.unmount();
    cleanup();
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

    const listRender = render(<App />);
    const listsRegion = await within(listRender.container).findByRole('region', { name: '频道 Lists' });
    await userEvent.click(within(listsRegion).getByRole('button', { name: '打开 List' }));
    await userEvent.click(within(listsRegion).getByRole('menuitem', { name: '决策记录表' }));

    const decisionListTab = within(listsRegion).getByRole('tab', { name: '决策记录表' });
    const taskListTab = within(listsRegion).getByRole('tab', { name: '项目任务表' });
    const listDrag = createDragDataTransfer();

    fireEvent.dragStart(decisionListTab, { dataTransfer: listDrag });
    fireEvent.dragOver(taskListTab, { dataTransfer: listDrag });
    fireEvent.drop(taskListTab, { dataTransfer: listDrag });
    fireEvent.dragEnd(decisionListTab, { dataTransfer: listDrag });

    expect(within(listsRegion).getAllByRole('tab')[0].getAttribute('aria-label')).toBe('决策记录表');

    const listTable = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    const getEditableColumnHeaders = () => within(listTable).getAllByRole('columnheader').slice(2, -2);
    const editableColumnHeaders = getEditableColumnHeaders();
    const firstColumn = editableColumnHeaders[0];
    const secondColumn = editableColumnHeaders[1];
    const firstColumnLabel = firstColumn.getAttribute('aria-label') ?? '';
    const secondColumnLabel = secondColumn.getAttribute('aria-label') ?? '';
    const secondColumnButton = within(secondColumn).getByRole('button', { name: secondColumnLabel });

    fireEvent.mouseDown(secondColumnButton, { button: 0 });
    expect(getEditableColumnHeaders()[1].className).toContain('dragging');
    const targetColumn = getEditableColumnHeaders()[0];
    fireEvent.mouseEnter(targetColumn, { buttons: 1 });
    expect(getEditableColumnHeaders()[0].className).toContain('drag-over');
    fireEvent.mouseUp(getEditableColumnHeaders()[0], { button: 0 });

    expect(
      await within(listsRegion).findByText(`列顺序已更新：${secondColumnLabel} 已移动到第 1 个字段。`),
    ).toBeTruthy();
    const reorderedColumnHeaders = within(listTable).getAllByRole('columnheader');
    expect(reorderedColumnHeaders[2].getAttribute('aria-label')).toBe(secondColumnLabel);
    expect(reorderedColumnHeaders[3].getAttribute('aria-label')).toBe(firstColumnLabel);
  }, 10000);

  it('shows compact document backlinks and opens the referring block', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:15:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );

    if (!targetCanvas) {
      throw new Error('Expected Idea 验证文档 in channel-sales workspace');
    }

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelCanvasBlocks: [
          ...snapshot.channelCanvasBlocks,
          {
            id: 'canvas-block-sales-competitive-roi-ref',
            body: '引用 Idea 验证文档补齐预算委员会反对证据，再决定是否进入下一轮客户访谈。',
            canvasId: 'canvas-sales-competitive',
            channelId: 'channel-sales',
            createdAt: '2026-06-09T11:15:00.000Z',
            createdBy: 'member-sales-owner',
            kind: 'note',
            linkedIdeaIds: [],
            linkedSignalIds: [],
            order: 1,
            sourceRefs: [`canvas:${targetCanvas.id}`, 'message:message-sales-1'],
            title: '预算委员会证据引用',
            updatedAt: '2026-06-09T11:15:00.000Z',
          },
        ],
        channelCanvases: [
          ...snapshot.channelCanvases,
          {
            id: 'canvas-sales-competitive',
            channelId: 'channel-sales',
            createdAt: '2026-06-09T11:15:00.000Z',
            createdBy: 'member-sales-owner',
            directoryPath: ['频道文档', '验证档案'],
            purpose: 'custom',
            sourceRefs: ['channel:channel-sales'],
            status: 'active',
            title: '竞品分析',
            updatedAt: '2026-06-09T11:15:00.000Z',
            updatedBy: 'member-sales-owner',
          },
        ],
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

    const backlinks = await screen.findByRole('region', { name: 'Idea 验证文档 反向链接' });
    expect(within(backlinks).getByText('被引用 1')).toBeTruthy();
    await userEvent.click(within(backlinks).getByRole('button', { name: /竞品分析.*预算委员会证据引用/ }));

    const canvasAction = await screen.findByRole('region', { name: 'Slack 式文档操作' });
    expect(await within(canvasAction).findByText('已定位引用块')).toBeTruthy();
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(await within(canvasRegion).findByRole('group', { name: '文档块：预算委员会证据引用' })).toBeTruthy();
  }, 10000);

  it('shows a compact document source summary without exposing raw source refs', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:30:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );

    if (!targetCanvas) {
      throw new Error('Expected Idea 验证文档 in channel-sales workspace');
    }

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelCanvasBlocks: [
          ...snapshot.channelCanvasBlocks.map((block) => {
            if (block.canvasId !== targetCanvas.id) {
              return block;
            }

            if (block.title === '验证假设') {
              return {
                ...block,
                sourceRefs: ['message:message-sales-source-summary', 'agenthub:execution:exec-sales-source-summary'],
              };
            }

            return {
              ...block,
              sourceRefs: ['canvas:canvas-sales-competitive'],
            };
          }),
          {
            id: 'canvas-block-sales-source-gap',
            body: '这段结论还没有绑定消息、Agent 或文档来源，后续需要补证据。',
            canvasId: targetCanvas.id,
            channelId: 'channel-sales',
            createdAt: '2026-06-09T11:30:00.000Z',
            createdBy: 'member-sales-owner',
            kind: 'note',
            linkedIdeaIds: [],
            linkedSignalIds: [],
            order: 99,
            sourceRefs: [],
            title: '待补来源',
            updatedAt: '2026-06-09T11:30:00.000Z',
          },
          {
            id: 'canvas-block-sales-source-gap-2',
            body: '这段风险说明也需要后续补充来源。',
            canvasId: targetCanvas.id,
            channelId: 'channel-sales',
            createdAt: '2026-06-09T11:35:00.000Z',
            createdBy: 'member-sales-owner',
            kind: 'note',
            linkedIdeaIds: [],
            linkedSignalIds: [],
            order: 100,
            sourceRefs: [],
            title: '风险待补',
            updatedAt: '2026-06-09T11:35:00.000Z',
          },
          {
            id: 'canvas-block-sales-source-gap-3',
            body: '这段上线条件也需要后续补充来源。',
            canvasId: targetCanvas.id,
            channelId: 'channel-sales',
            createdAt: '2026-06-09T11:40:00.000Z',
            createdBy: 'member-sales-owner',
            kind: 'note',
            linkedIdeaIds: [],
            linkedSignalIds: [],
            order: 101,
            sourceRefs: [],
            title: '上线条件待补',
            updatedAt: '2026-06-09T11:40:00.000Z',
          },
          {
            id: 'canvas-block-sales-source-gap-4',
            body: '这段复盘约束也需要后续补充来源。',
            canvasId: targetCanvas.id,
            channelId: 'channel-sales',
            createdAt: '2026-06-09T11:45:00.000Z',
            createdBy: 'member-sales-owner',
            kind: 'note',
            linkedIdeaIds: [],
            linkedSignalIds: [],
            order: 102,
            sourceRefs: [],
            title: '复盘待补',
            updatedAt: '2026-06-09T11:45:00.000Z',
          },
        ],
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

    const sources = await screen.findByRole('group', { name: 'Idea 验证文档 引用来源' });
    expect(within(sources).getByText('引用来源 3')).toBeTruthy();
    expect(within(sources).getByText('上下文 3 类')).toBeTruthy();
    expect(within(sources).getByText('消息、文档、Agent')).toBeTruthy();
    expect(within(sources).getByText('含 Agent 输出')).toBeTruthy();
    expect(within(sources).getByText('覆盖 2/6 块')).toBeTruthy();
    expect(within(sources).getByText('待补来源 4')).toBeTruthy();
    expect(within(sources).queryByText('含外部来源')).toBeNull();
    expect(within(sources).queryByText('含知识引用')).toBeNull();
    await userEvent.click(within(sources).getByText('引用来源 3'));

    expect(within(sources).getByText('消息')).toBeTruthy();
    expect(within(sources).getByText('Agent')).toBeTruthy();
    expect(within(sources).getByText('文档')).toBeTruthy();
    expect(within(sources).getAllByText(/验证假设/).length).toBeGreaterThan(0);
    expect(within(sources).getByText(/引用块：待补来源/)).toBeTruthy();
    expect(within(sources).getByText('另 1 个块')).toBeTruthy();
    expect(within(sources).queryByText('message:message-sales-source-summary')).toBeNull();
    expect(within(sources).queryByText('agenthub:execution:exec-sales-source-summary')).toBeNull();

    await userEvent.click(within(sources).getByRole('button', { name: /消息.*验证假设/ }));
    const canvasAction = await screen.findByRole('region', { name: 'Slack 式文档操作' });
    expect(await within(canvasAction).findByText('已定位引用来源块')).toBeTruthy();

    await userEvent.click(within(sources).getByRole('button', { name: /待补来源.*待补来源/ }));
    expect(await within(canvasAction).findByText('已定位待补来源块')).toBeTruthy();
  }, 10000);

  it('shows a complete source coverage cue when every document block has source refs', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T11:50:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );

    if (!targetCanvas) {
      throw new Error('Expected Idea 验证文档 in channel-sales workspace');
    }

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelCanvasBlocks: snapshot.channelCanvasBlocks.map((block) => {
          if (block.canvasId !== targetCanvas.id) {
            return block;
          }

          if (block.title === '验证假设') {
            return {
              ...block,
              sourceRefs: ['message:message-sales-source-summary', 'agenthub:execution:exec-sales-source-summary'],
            };
          }

          return {
            ...block,
            sourceRefs: ['canvas:canvas-sales-competitive'],
          };
        }),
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

    const sources = await screen.findByRole('group', { name: 'Idea 验证文档 引用来源' });
    expect(within(sources).getByText('上下文 3 类')).toBeTruthy();
    expect(within(sources).getByText('消息、文档、Agent')).toBeTruthy();
    expect(within(sources).getByText('含 Agent 输出')).toBeTruthy();
    expect(within(sources).getByText('来源完整')).toBeTruthy();
    expect(within(sources).queryByText('含外部来源')).toBeNull();
    expect(within(sources).queryByText('含知识引用')).toBeNull();
    expect(within(sources).queryByText(/待补来源/)).toBeNull();
  }, 10000);

  it('shows external and knowledge source governance cues without exposing raw refs', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T12:00:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );

    if (!targetCanvas) {
      throw new Error('Expected Idea 验证文档 in channel-sales workspace');
    }

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelCanvasBlocks: snapshot.channelCanvasBlocks.map((block) => {
          if (block.canvasId !== targetCanvas.id) {
            return block;
          }

          if (block.title === '验证假设') {
            return {
              ...block,
              sourceRefs: ['external-scan-digest:sales-digest'],
            };
          }

          return {
            ...block,
            sourceRefs: ['knowledge:policy-roi'],
          };
        }),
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

    const sources = await screen.findByRole('group', { name: 'Idea 验证文档 引用来源' });
    expect(within(sources).getByText('引用来源 2')).toBeTruthy();
    expect(within(sources).getByText('上下文 2 类')).toBeTruthy();
    expect(within(sources).getByText('知识、外部')).toBeTruthy();
    expect(within(sources).getByText('含外部来源')).toBeTruthy();
    expect(within(sources).getByText('含知识引用')).toBeTruthy();
    expect(within(sources).queryByText('含 Agent 输出')).toBeNull();
    expect(within(sources).queryByText('external-scan-digest:sales-digest')).toBeNull();
    expect(within(sources).queryByText('knowledge:policy-roi')).toBeNull();
  }, 10000);

  it('toggles the document column between standard and extra wide and persists the preference', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-04T08:00:00.000Z');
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

    const documentArticle = await screen.findByRole('article', { name: 'Idea 验证文档 文档' });
    expect(documentArticle.classList.contains('width-standard')).toBe(true);
    expect(documentArticle.classList.contains('width-wide')).toBe(false);

    const canvasAction = await screen.findByRole('region', { name: 'Slack 式文档操作' });
    const widthToggle = within(canvasAction).getByRole('button', { name: '切换文档宽度' });
    expect(widthToggle.getAttribute('title')).toBe('切换为超宽（1120px，适合表格）');

    await userEvent.click(widthToggle);

    expect(documentArticle.classList.contains('width-wide')).toBe(true);
    expect(documentArticle.classList.contains('width-standard')).toBe(false);
    expect(within(canvasAction).getByRole('button', { name: '切换文档宽度' }).getAttribute('title')).toBe(
      '切换为标准宽度（820px）',
    );

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        uiState?: { documentCanvasWidth?: string };
      };
      expect(saved.uiState?.documentCanvasWidth).toBe('wide');
    });
  }, 10000);

  it('restores the persisted extra wide document column on reload', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-04T08:10:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'canvas',
          activeView: 'channels',
          documentCanvasWidth: 'wide',
          selectedChannelId: 'channel-sales',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const documentArticle = await screen.findByRole('article', { name: 'Idea 验证文档 文档' });
    await waitFor(() => {
      expect(documentArticle.classList.contains('width-wide')).toBe(true);
    });
  }, 10000);

  it('marks titled blocks as chapters and reveals low-key margin badges for refs and comments', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-04T08:20:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );

    if (!targetCanvas) {
      throw new Error('Expected Idea 验证文档 in channel-sales workspace');
    }

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelCanvasBlocks: [
          ...snapshot.channelCanvasBlocks.map((block) =>
            block.canvasId === targetCanvas.id && block.title === '验证假设'
              ? { ...block, sourceRefs: ['message:message-sales-1', 'canvas:canvas-sales-competitive'] }
              : block,
          ),
          {
            id: 'canvas-block-sales-untitled-paragraph',
            body: '<p>没有标题的正文段落，不承担章节语义。</p>',
            canvasId: targetCanvas.id,
            channelId: 'channel-sales',
            createdAt: '2026-07-04T08:20:00.000Z',
            createdBy: 'member-sales-owner',
            kind: 'note',
            linkedIdeaIds: [],
            linkedSignalIds: [],
            order: 98,
            sourceRefs: [],
            title: '',
            updatedAt: '2026-07-04T08:20:00.000Z',
          },
        ],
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

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const chapterBlock = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    expect(chapterBlock.classList.contains('chapter-block')).toBe(true);

    const untitledBlock = within(canvasRegion).getByRole('group', { name: '文档块：无标题块' });
    expect(untitledBlock.classList.contains('chapter-block')).toBe(false);
    expect(untitledBlock.querySelector('.slack-canvas-block-marginalia')).toBeNull();

    const marginalia = chapterBlock.querySelector('.slack-canvas-block-marginalia') as HTMLElement;
    expect(marginalia).toBeTruthy();
    const refsBadge = within(marginalia).getByText('来源 2');
    expect(refsBadge.classList.contains('slack-canvas-block-margin-badge')).toBe(true);
    expect(refsBadge.classList.contains('hover-reveal')).toBe(true);

    await userEvent.click(chapterBlock);
    await userEvent.click(within(chapterBlock).getByRole('button', { name: '打开块更多操作：验证假设' }));
    await userEvent.click(screen.getByRole('menuitem', { name: '评论' }));
    const canvasAction = await screen.findByRole('region', { name: 'Slack 式文档操作' });
    expect(await within(canvasAction).findByText('已为文档块添加评论')).toBeTruthy();

    const commentBadge = await within(chapterBlock).findByText('评论 1');
    expect(commentBadge.classList.contains('hover-reveal')).toBe(true);
  }, 10000);

  it('shows a muted lock badge with a hover hint on fixed project BRD template blocks', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-07-04T08:30:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeChannelTab: 'canvas',
          activeView: 'channels',
          selectedChannelId: 'channel-project-owned-cars',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const fixedBlock = await within(canvasRegion).findByRole('group', { name: '文档块：市场机会' });
    const lockBadge = within(fixedBlock).getByText('固定');
    expect(lockBadge.classList.contains('slack-canvas-block-margin-badge')).toBe(true);
    expect(lockBadge.classList.contains('lock-muted')).toBe(true);
    expect(lockBadge.getAttribute('title')).toContain('项目立项模板固定块');
  }, 10000);

  it('shows when one source context is cited across multiple document blocks', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T12:10:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find(
      (canvas) => canvas.channelId === 'channel-sales' && canvas.title === 'Idea 验证文档',
    );

    if (!targetCanvas) {
      throw new Error('Expected Idea 验证文档 in channel-sales workspace');
    }

    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        channelCanvasBlocks: snapshot.channelCanvasBlocks.map((block) => {
          if (block.canvasId !== targetCanvas.id) {
            return block;
          }

          return {
            ...block,
            sourceRefs: ['message:shared-customer-signal'],
          };
        }),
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

    const sources = await screen.findByRole('group', { name: 'Idea 验证文档 引用来源' });
    expect(within(sources).getByText('引用来源 1')).toBeTruthy();
    expect(within(sources).getByText('上下文 1 类')).toBeTruthy();
    expect(within(sources).getByText('跨块：消息')).toBeTruthy();
    expect(within(sources).getByText('复用来源 1')).toBeTruthy();
    expect(within(sources).getByText('复用：消息')).toBeTruthy();
    expect(within(sources).getByText('覆盖 2/2 块')).toBeTruthy();
    await userEvent.click(within(sources).getByText('引用来源 1'));

    expect(within(sources).getByText('跨 2 个块')).toBeTruthy();
    expect(within(sources).getByText(/引用块：验证假设、实验闭环/)).toBeTruthy();
    expect(within(sources).queryByText('message:shared-customer-signal')).toBeNull();
  }, 10000);
});
