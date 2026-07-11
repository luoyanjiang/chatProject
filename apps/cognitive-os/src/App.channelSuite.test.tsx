/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import { buildChannelArtifactPageHash } from './components/channelArtifactPageModel';
import { getChannelDefaultCanvasSourceRef } from './domain/channelDefaultCanvas';
import type {
  AuditEvent,
  AgentRuntimeRun,
  ActionItem,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelIdeaCandidate,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelPinnedItem,
  ChannelThread,
  ChannelWorkflowDraft,
  ChannelWorkflowRun,
  ContextSnapshotProjection,
  ContextSignalProjection,
  IdeaRecord,
  KnowledgeCandidate,
  Signal,
} from './domain/types';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

const suiteMessage: ChannelMessage = {
  id: 'message-sales-channel-suite',
  authorId: 'member-sales-owner',
  authorKind: 'human',
  authorName: '销售负责人',
  authorRole: '频道创建者',
  channelId: 'channel-sales',
  content: '预算委员会需要一页可转述 ROI 材料。',
  createdAt: '2026-05-24T08:10:00.000Z',
  kind: 'message',
};

const getComposerText = (element: HTMLElement) => element.textContent ?? '';
const captureConsoleErrors = () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

  return {
    consoleError,
    messages: () => consoleError.mock.calls.map((call) => call.map(String).join(' ')),
  };
};
const messagesMatching = (messages: string[], pattern: string) =>
  messages.filter((message) => message.includes(pattern));

const buildWorkflowGenerationAuditEvents = (): AuditEvent[] => [
  {
    action: 'channel_workflow.generation_candidate_created',
    actor: '销售负责人',
    createdAt: '2026-06-14T09:05:00.000Z',
    id: 'audit-workflow-generation-sales-digest',
    metadata: {
      candidate: {
        id: 'generated-workflow-sales-digest',
        modelRunId: 'model-run-search-001',
        prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
        riskSummary: {
          hasAgentSteps: false,
          hasExternalActions: false,
          highestRiskLevel: 'L1',
          requiresHumanReview: false,
        },
        sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-search-001'],
        steps: ['筛选频道消息', '向频道发送消息'],
        title: '每日销售风险摘要',
        trigger: '按时间表',
        validationIssues: [],
      },
    },
    summary: '销售负责人生成 每日销售风险摘要 工作流程候选草稿。',
    targetId: 'generated-workflow-sales-digest',
    targetType: 'ChannelWorkflowGenerationCandidate',
  },
  {
    action: 'channel_workflow.generation_candidate_created',
    actor: '销售负责人',
    createdAt: '2026-06-14T09:08:00.000Z',
    id: 'audit-workflow-generation-jira-risk',
    metadata: {
      candidate: {
        id: 'generated-workflow-jira-risk',
        modelRunId: 'model-run-risk-002',
        prompt: '收到客户风险消息后生成 Jira 草稿并等待负责人确认。',
        riskSummary: {
          hasAgentSteps: false,
          hasExternalActions: true,
          highestRiskLevel: 'L3',
          requiresHumanReview: true,
        },
        sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-risk-002'],
        steps: ['识别客户风险', '提交 Jira 建单意图'],
        title: '客户风险 Jira 建单',
        trigger: '消息发布',
        validationIssues: [
          {
            code: 'missing_required_checkpoint',
            message: '外部动作缺少负责人审批步骤。',
            severity: 'error',
            stepId: 'step-generated-jira-action',
          },
        ],
      },
    },
    summary: '销售负责人生成 客户风险 Jira 建单 工作流程候选草稿。',
    targetId: 'generated-workflow-jira-risk',
    targetType: 'ChannelWorkflowGenerationCandidate',
  },
];

type ChannelSuiteSnapshot = ReturnType<typeof createInitialCognitiveOsSnapshot>;
type ChannelSuiteSnapshotOverrides = Partial<Omit<ChannelSuiteSnapshot, 'uiState'>> & {
  uiState?: Partial<ChannelSuiteSnapshot['uiState']>;
};

async function renderChannelSuiteShell(
  snapshotOverrides: ChannelSuiteSnapshotOverrides = {},
) {
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
  const nextSnapshot = {
    ...snapshot,
    ...snapshotOverrides,
    channelMessages: [...(snapshotOverrides.channelMessages ?? snapshot.channelMessages), suiteMessage],
    uiState: {
      ...snapshot.uiState,
      ...snapshotOverrides.uiState,
      activeView: 'channels' as const,
      selectedChannelId: snapshotOverrides.uiState?.selectedChannelId ?? 'channel-sales',
    },
  };
  window.localStorage.setItem(
    COGNITIVE_OS_STORAGE_KEY,
    JSON.stringify(nextSnapshot),
  );

  const { default: App } = await import('./App');
  render(<App />);
}

async function renderCognitiveOsApp(
  snapshotOverrides: Partial<ReturnType<typeof createInitialCognitiveOsSnapshot>> = {},
) {
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
  const nextSnapshot = {
    ...snapshot,
    ...snapshotOverrides,
    uiState: {
      ...snapshot.uiState,
      ...snapshotOverrides.uiState,
    },
  };
  window.localStorage.setItem(
    COGNITIVE_OS_STORAGE_KEY,
    JSON.stringify(nextSnapshot),
  );

  const { default: App } = await import('./App');
  render(<App />);
}

async function renderChannelSuiteApp(snapshotOverrides: ChannelSuiteSnapshotOverrides = {}) {
  await renderChannelSuiteShell(snapshotOverrides);
  return screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
}

async function addMessageToChannelList(messageBubble: HTMLElement, listName = '项目任务表') {
  const moreMenu = await openMessageMoreMenu(messageBubble);
  await userEvent.click(within(moreMenu).getByRole('menuitem', { name: /加入/ }));
  const picker = await screen.findByRole('dialog', { name: `选择 List：${suiteMessage.content}` });
  await userEvent.click(within(picker).getByRole('button', { name: `加入 ${listName}` }));
}

async function openMessageMoreMenu(messageBubble: HTMLElement, message: ChannelMessage = suiteMessage) {
  const toolbar = within(messageBubble).getByRole('toolbar', { name: `Slack 式消息工具：${message.content}` });
  await userEvent.click(within(toolbar).getByRole('button', { name: '打开消息更多操作' }));
  return within(toolbar).findByRole('menu', { name: `消息更多操作：${message.content}` });
}

function getMessageToolbar(messageBubble: HTMLElement, message: ChannelMessage = suiteMessage) {
  return within(messageBubble).getByRole('toolbar', { name: `Slack 式消息工具：${message.content}` });
}

async function openMessageReactionMenu(messageBubble: HTMLElement, message: ChannelMessage = suiteMessage) {
  const toolbar = getMessageToolbar(messageBubble, message);
  const reactionButton = within(toolbar).getByRole('button', { name: '打开消息表情反应' });
  await userEvent.click(reactionButton);
  const reactionMenu = await within(toolbar).findByRole('menu', { name: `消息反应：${message.content}` });
  return { reactionButton, reactionMenu, toolbar };
}

async function createDiscussionFromMessage(messageBubble: HTMLElement) {
  const moreMenu = await openMessageMoreMenu(messageBubble);
  await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '创建讨论' }));
}

async function writeMessageToDocument(messageBubble: HTMLElement) {
  const moreMenu = await openMessageMoreMenu(messageBubble);
  await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '写入文档' }));
}

async function selectChannelSidePanel(modeLabel: string) {
  const sidePanelToggle = screen.getByRole('button', { name: /打开频道侧栏|收起频道侧栏/ });
  if (sidePanelToggle.getAttribute('aria-label')?.includes('打开')) {
    await userEvent.click(sidePanelToggle);
  }
  const rightRail = await screen.findByRole('complementary', { name: '频道上下文' });
  await userEvent.click(within(rightRail).getByRole('button', { name: modeLabel }));
  return rightRail;
}

async function openDocumentDiscussionPanel(canvasRegion?: HTMLElement) {
  const resolvedCanvasRegion = canvasRegion ?? (await screen.findByRole('region', { name: '频道文档' }));
  const canvasAction = within(resolvedCanvasRegion).getByRole('region', { name: 'Slack 式文档操作' });
  await userEvent.click(within(canvasAction).getByRole('button', { name: /打开文档讨论|收起文档讨论/ }));
  return within(resolvedCanvasRegion).findByRole('region', { name: 'Idea 验证文档 文档讨论区' });
}

const openChannelTabsOverflowMenu = async (channelTabs?: HTMLElement) => {
  const tabs = channelTabs ?? (await screen.findByLabelText('频道工作区导航'));
  await userEvent.click(within(tabs).getByRole('button', { name: '更多标签页' }));
  return await screen.findByLabelText('更多频道标签页');
};

const openChannelAddToolMenu = async (channelTabs?: HTMLElement) => {
  const overflowMenu = await openChannelTabsOverflowMenu(channelTabs);
  await userEvent.click(within(overflowMenu).getByRole('button', { name: '添加工具' }));
  return await screen.findByRole('menu', { name: '添加到此频道' });
};

const openWorkspaceFromRailMore = async (label: string) => {
  await userEvent.click(await screen.findByRole('button', { name: '打开更多工作区' }));
  const railMoreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
  await userEvent.click(within(railMoreMenu).getByRole('menuitem', { name: label }));
};

describe('App channel collaboration suite', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', '');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('renders the SignalHub shell with stable domain and department channel navigation', async () => {
    await renderChannelSuiteShell();

    expect(screen.getAllByText('SignalHub').length).toBeGreaterThan(0);
    expect(screen.getByText('NexaOS · 信号到机会')).toBeTruthy();
    expect(screen.getByRole('button', { name: '收件箱' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '私信' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: '打开更多工作区' }));
    const railMoreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
    expect(within(railMoreMenu).getByRole('menuitem', { name: '搜索' })).toBeTruthy();
    expect(within(railMoreMenu).getByRole('menuitem', { name: 'Agent' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    expect(within(channelTree).getByRole('button', { name: /领域频道/ })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: 'B2C业务' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '自营业务' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: 'C2B业务' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: /项目频道/ })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '项目总览' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '优先级管理' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '立项管理' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '项目跟进' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '复盘管理' })).toBeTruthy();
    expect(within(channelTree).queryByRole('button', { name: '收车专项' })).toBeNull();
    expect(within(channelTree).getByRole('button', { name: '自营收车' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '品类动效' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: 'DCN' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '门店销售' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '加盟商专项' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '经销模式专项' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: 'C2C专项' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: /部门频道/ })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '增长策略' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '用户产品' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '中台产品' })).toBeTruthy();
    expect(within(channelTree).getByRole('button', { name: '技术部' })).toBeTruthy();
  });

  it('opens global search with grouped results and AI citations', async () => {
    await renderChannelSuiteShell();

    await openWorkspaceFromRailMore('搜索');

    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), 'ROI');

    expect(within(searchWorkspace).getByRole('heading', { name: '消息' })).toBeTruthy();
    expect(within(searchWorkspace).getByRole('heading', { name: '机会' })).toBeTruthy();
    expect(within(searchWorkspace).getAllByText(/预算审批阻塞更接近 ROI 证明不足/).length).toBeGreaterThan(0);

    await userEvent.click(within(searchWorkspace).getByRole('button', { name: '生成带引用回答' }));

    const answer = within(searchWorkspace).getByRole('region', { name: 'AI 带引用回答' });
    expect(within(answer).getByRole('heading', { name: 'AI 带引用回答' })).toBeTruthy();
    expect(within(searchWorkspace).getByText(/基于可见记录/)).toBeTruthy();
    expect(within(answer).queryByRole('region', { name: '引用来源' })).toBeNull();
    await userEvent.click(within(answer).getByRole('button', { name: '查看引用来源' }));
    const citations = within(searchWorkspace).getByRole('region', { name: '引用来源' });
    expect(within(citations).getByText('message:message-sales-2')).toBeTruthy();
    expect(within(citations).getByText('opportunity:opp-budget-roi')).toBeTruthy();
  });

  it('routes saved search subscription new results into the inbox activity queue', async () => {
    await renderChannelSuiteShell();

    await openWorkspaceFromRailMore('搜索');
    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), 'ROI');
    await userEvent.click(within(searchWorkspace).getByRole('button', { name: '订阅当前搜索' }));
    expect(await within(searchWorkspace).findByText('已订阅 ROI')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '主页' }));
    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, '新增 ROI 预算证明材料，客户 champion 已确认可转述。');
    await userEvent.click(screen.getByRole('button', { name: '发送' }));
    expect(
      await screen.findByRole('article', {
        name: '频道消息：新增 ROI 预算证明材料，客户 champion 已确认可转述。',
      }),
    ).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    const activityQueue = within(inbox).getByRole('region', { name: '核心待处理队列' });
    expect(within(activityQueue).getByText('搜索订阅')).toBeTruthy();
    expect(await within(inbox).findByText('搜索订阅有新结果')).toBeTruthy();
    expect(within(inbox).getByText(/ROI 有 1 条新结果/)).toBeTruthy();
    expect(within(inbox).getByText(/message:message-channel-sales-/)).toBeTruthy();
  });

  it('persists saved search subscriptions in the workspace snapshot', async () => {
    await renderChannelSuiteShell();

    await openWorkspaceFromRailMore('搜索');
    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), 'ROI');
    await userEvent.click(within(searchWorkspace).getByRole('button', { name: '订阅当前搜索' }));

    await waitFor(() => {
      const persisted = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}');

      expect(persisted.savedSearchSubscriptions?.[0]).toMatchObject({
        lastSeenResultCount: expect.any(Number),
        query: 'ROI',
        title: 'ROI',
      });
    });
  });

  it('records audit events for saved search subscription lifecycle controls', async () => {
    await renderChannelSuiteShell({
      savedSearchSubscriptions: [
        {
          createdAt: '2026-06-15T09:00:00.000Z',
          id: 'search-subscription-roi',
          lastSeenResultCount: 0,
          lastSeenSourceRefs: [],
          query: 'ROI',
          title: 'ROI',
        },
      ],
    } as ChannelSuiteSnapshotOverrides);

    await openWorkspaceFromRailMore('搜索');
    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });

    await userEvent.click(within(searchWorkspace).getByRole('button', { name: '标记 ROI 新增结果已读' }));
    await userEvent.click(within(searchWorkspace).getByRole('button', { name: '暂停 ROI 搜索提醒' }));
    await userEvent.click(within(searchWorkspace).getByRole('button', { name: '恢复 ROI 搜索提醒' }));
    await userEvent.click(within(searchWorkspace).getByRole('button', { name: '取消 ROI 搜索订阅' }));

    await waitFor(() => {
      const persisted = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}');
      const auditEvents = persisted.auditEvents ?? [];

      expect(auditEvents.map((event: { action?: string }) => event.action)).toEqual(
        expect.arrayContaining([
          'search.subscription_seen',
          'search.subscription_paused',
          'search.subscription_resumed',
          'search.subscription_deleted',
        ]),
      );

      const deletedEvent = auditEvents.find(
        (event: { action?: string }) => event.action === 'search.subscription_deleted',
      );
      expect(deletedEvent).toMatchObject({
        actor: '我',
        targetId: 'search-subscription-roi',
        targetType: 'SignalHubSearchSubscription',
      });
      expect(deletedEvent?.summary).toContain('取消搜索订阅 ROI');
      expect(deletedEvent?.sourceRefs).toEqual(
        expect.arrayContaining(['search-subscription:search-subscription-roi', 'search-query:ROI']),
      );
      expect(deletedEvent?.metadata).toMatchObject({
        query: 'ROI',
        title: 'ROI',
      });
    });
  });

  it('continues evaluating saved search subscriptions after a reload', async () => {
    await renderChannelSuiteShell();

    await openWorkspaceFromRailMore('搜索');
    const initialSearchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(initialSearchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), 'ROI');
    await userEvent.click(within(initialSearchWorkspace).getByRole('button', { name: '订阅当前搜索' }));
    await waitFor(() => {
      const persisted = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}');

      expect(persisted.savedSearchSubscriptions?.[0]?.query).toBe('ROI');
    });

    cleanup();
    vi.resetModules();
    const { default: App } = await import('./App');
    render(<App />);

    await userEvent.click(screen.getByRole('button', { name: '主页' }));
    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, '重载后新增 ROI 预算证明材料，客户 champion 已确认可转述。');
    await userEvent.click(screen.getByRole('button', { name: '发送' }));

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    expect(await within(inbox).findByText('搜索订阅有新结果')).toBeTruthy();
  });

  it('opens a persisted search subscription inbox item in global search', async () => {
    await renderChannelSuiteShell({
      savedSearchSubscriptions: [
        {
          createdAt: '2026-06-15T09:00:00.000Z',
          id: 'search-subscription-roi',
          lastSeenResultCount: 0,
          lastSeenSourceRefs: [],
          query: 'ROI',
          title: 'ROI',
        },
      ],
    } as ChannelSuiteSnapshotOverrides);

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    const searchSubscriptionTitle = await within(inbox).findByText('搜索订阅有新结果');
    const searchSubscriptionItem = searchSubscriptionTitle.closest('article');
    expect(searchSubscriptionItem).toBeTruthy();

    await userEvent.click(
      within(searchSubscriptionItem as HTMLElement).getByRole('button', { name: '打开搜索' }),
    );

    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    const searchInput = within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }) as HTMLInputElement;
    expect(searchInput.value).toBe('ROI');
    expect(within(searchWorkspace).getByRole('region', { name: '搜索订阅' })).toBeTruthy();
    expect(within(searchWorkspace).getAllByText('ROI').length).toBeGreaterThan(0);
    await waitFor(() => {
      const persisted = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}');
      const subscription = persisted.savedSearchSubscriptions?.find(
        (candidate: { id?: string }) => candidate.id === 'search-subscription-roi',
      );

      expect(subscription?.lastSeenResultCount).toBeGreaterThan(0);
      expect(subscription?.lastSeenSourceRefs).toContain('opportunity:opp-budget-roi');
    });

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const refreshedInbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    expect(within(refreshedInbox).queryByText('搜索订阅有新结果')).toBeNull();
  });

  it('adds channel message attachments and indexes them in SignalHub search', async () => {
    await renderChannelSuiteShell();

    const attachment = new File(['roi proof'], 'roi-proof.png', { type: 'image/png' });
    await userEvent.upload(screen.getByLabelText('添加附件'), attachment);
    expect((await screen.findByRole('status', { name: '已选附件' })).textContent).toContain('roi-proof.png');

    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, '补充 ROI 截图证据');
    await userEvent.click(screen.getByRole('button', { name: '发送' }));

    const messageBubble = await screen.findByRole('article', { name: '频道消息：补充 ROI 截图证据' });
    const attachmentCard = within(messageBubble).getByRole('figure', { name: '附件：roi-proof.png' });
    expect(within(attachmentCard).getByRole('img', { name: 'roi-proof.png' })).toBeTruthy();
    expect(within(attachmentCard).getByText('image/png')).toBeTruthy();
    expect(within(attachmentCard).getByText('9 B')).toBeTruthy();
    expect(within(attachmentCard).getByText('上传者：销售负责人')).toBeTruthy();
    expect(within(attachmentCard).getByText(/message:message-channel-sales-/)).toBeTruthy();

    await openWorkspaceFromRailMore('搜索');
    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), 'roi-proof');

    expect(within(searchWorkspace).getByRole('heading', { name: '文件' })).toBeTruthy();
    expect(within(searchWorkspace).getByText('roi-proof.png')).toBeTruthy();
    expect(within(searchWorkspace).getByText(/补充 ROI 截图证据/)).toBeTruthy();
  });

  it('adds Slack-style channel tools from the tab plus menu without removing existing documents or Lists', async () => {
    await renderChannelSuiteShell();

    expect(screen.getByRole('button', { name: '打开频道文件夹' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '打开工作流程构建器' })).toBeTruthy();
    const channelTabs = screen.getByLabelText('频道工作区导航');
    expect(within(channelTabs).getByRole('button', { name: /^文档/ })).toBeTruthy();
    expect(within(channelTabs).getByRole('button', { name: /^Lists/ })).toBeTruthy();

    const addMenu = await openChannelAddToolMenu(channelTabs);
    expect(within(addMenu).getByRole('menuitem', { name: '创建画板' })).toBeTruthy();
    expect(within(addMenu).getByRole('menuitem', { name: '创建列表' })).toBeTruthy();
    expect(within(addMenu).getByRole('menuitem', { name: '添加文件夹' })).toBeTruthy();
    expect(within(addMenu).getByRole('menuitem', { name: '添加工作流程' })).toBeTruthy();

    await userEvent.click(within(addMenu).getByRole('menuitem', { name: '创建画板' }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(await within(canvasRegion).findByRole('article', { name: '未命名文档 文档' })).toBeTruthy();

    const reopenedMenu = await openChannelAddToolMenu();
    await userEvent.click(within(reopenedMenu).getByRole('menuitem', { name: '创建列表' }));
    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect((within(listsRegion).getByRole('textbox', { name: 'List 名称' }) as HTMLInputElement).value).toBe(
      '未命名表格',
    );
  });

  it('renders the channel plus menu as a floating overlay so the workflow entry is not clipped by the tab strip', async () => {
    await renderChannelSuiteShell();

    const channelTabs = screen.getByLabelText('频道工作区导航');
    const addMenu = await openChannelAddToolMenu(channelTabs);
    expect(channelTabs.contains(addMenu)).toBe(false);
    expect(within(addMenu).getByRole('menuitem', { name: '添加工作流程' })).toBeTruthy();
  });

  it('keeps the 工作流 entry in the channel tabs overflow (更多) menu and opens the builder (regression #8)', async () => {
    await renderChannelSuiteShell();

    const channelTabs = screen.getByLabelText('频道工作区导航');
    const overflowMenu = await openChannelTabsOverflowMenu(channelTabs);
    const workflowEntry = within(overflowMenu).getByRole('button', { name: '工作流' });
    expect(workflowEntry).toBeTruthy();

    await userEvent.click(workflowEntry);

    const workflowBuilder = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    expect(within(workflowBuilder).getByRole('heading', { name: '工作流程构建器' })).toBeTruthy();
  });

  it('opens functional Slack-style folders and workflow builder from the channel plus menu', async () => {
    const openWindow = vi.spyOn(window, 'open').mockImplementation(() => null);
    await renderChannelSuiteShell();

    const folderMenu = await openChannelAddToolMenu();
    await userEvent.click(within(folderMenu).getByRole('menuitem', { name: '添加文件夹' }));

    let filesDirectory = await screen.findByRole('region', { name: 'Slack 式文件目录' });
    const stableChannelTabs = screen.getByLabelText('频道工作区导航');
    expect(within(stableChannelTabs).getByRole('button', { name: '讨论' })).toBeTruthy();
    expect(within(stableChannelTabs).getByRole('button', { name: /^文档/ })).toBeTruthy();
    expect(within(stableChannelTabs).getByRole('button', { name: /^Lists/ })).toBeTruthy();
    const folderOverflowMenu = await openChannelTabsOverflowMenu(stableChannelTabs);
    expect(within(folderOverflowMenu).getByRole('button', { name: '文件夹' }).className).toContain('active');
    expect(within(folderOverflowMenu).getByRole('button', { name: '频道治理' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('button', { name: '返回讨论' })).toBeNull();
    expect(within(screen.getByRole('main')).queryByRole('region', { name: '频道关注事项' })).toBeNull();
    expect(screen.queryByRole('region', { name: '频道讨论' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: '频道消息输入' })).toBeNull();
    expect(within(filesDirectory).getByRole('heading', { name: '文件与链接' })).toBeTruthy();
    expect(within(filesDirectory).getByRole('tab', { name: /全部/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(filesDirectory).getByRole('tab', { name: /文件与链接/ }).getAttribute('aria-selected')).toBe('false');
    expect((within(filesDirectory).getByLabelText('上传文件到当前文件夹') as HTMLInputElement).disabled).toBe(false);
    expect((within(filesDirectory).getByRole('button', { name: '添加链接' }) as HTMLButtonElement).disabled).toBe(false);
    expect(within(filesDirectory).getByRole('tab', { name: /频道资料/ })).toBeTruthy();

    const uploadInput = within(filesDirectory).getByLabelText('上传文件到当前文件夹') as HTMLInputElement;
    await userEvent.upload(uploadInput, [
      new File(['first file'], '立项证据-用户访谈.txt', { type: 'text/plain' }),
      new File(['second file'], '立项证据-数据分析.csv', { type: 'text/csv' }),
    ]);
    expect(await within(filesDirectory).findByRole('button', { name: '查看文件：立项证据-用户访谈.txt' })).toBeTruthy();
    expect(await within(filesDirectory).findByRole('button', { name: '查看文件：立项证据-数据分析.csv' })).toBeTruthy();

    await userEvent.click(within(filesDirectory).getByRole('button', { name: '添加链接' }));
    const linkDialog = await screen.findByRole('dialog', { name: '添加链接到文件夹' });
    await userEvent.type(within(linkDialog).getByRole('textbox', { name: '链接显示名称' }), '市场机会调研链接');
    await userEvent.type(within(linkDialog).getByRole('textbox', { name: '链接地址' }), 'https://example.com/market-research');
    await userEvent.click(within(linkDialog).getByRole('button', { name: '添加链接' }));
    expect(await within(filesDirectory).findByRole('button', { name: '查看文件：市场机会调研链接' })).toBeTruthy();
    expect(within(filesDirectory).getByRole('button', { name: '查看文件：立项证据-用户访谈.txt' })).toBeTruthy();
    expect(within(filesDirectory).getByRole('button', { name: '查看文件：立项证据-数据分析.csv' })).toBeTruthy();
    expect(within(filesDirectory).getByRole('tab', { name: /全部/ }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '打开链接：市场机会调研链接' }));
    expect(openWindow).toHaveBeenCalledWith('https://example.com/market-research', '_blank', 'noopener,noreferrer');

    expect(within(filesDirectory).getByRole('complementary', { name: '文件详情' })).toBeTruthy();
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '详情' }));
    expect(within(filesDirectory).queryByRole('complementary', { name: '文件详情' })).toBeNull();
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '查看文件：市场机会调研链接' }));
    expect(within(filesDirectory).getByRole('complementary', { name: '文件详情' })).toBeTruthy();
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '关闭文件详情' }));
    expect(within(filesDirectory).queryByRole('complementary', { name: '文件详情' })).toBeNull();
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '删除文件或链接：市场机会调研链接' }));
    expect(within(filesDirectory).queryByRole('button', { name: '查看文件：市场机会调研链接' })).toBeNull();
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '删除文件或链接：立项证据-用户访谈.txt' }));
    expect(within(filesDirectory).queryByRole('button', { name: '查看文件：立项证据-用户访谈.txt' })).toBeNull();
    expect(within(filesDirectory).getByRole('button', { name: '查看文件：立项证据-数据分析.csv' })).toBeTruthy();

    await userEvent.click(within(filesDirectory).getByRole('button', { name: '查看文件：立项证据-数据分析.csv' }));
    expect(within(filesDirectory).getByRole('complementary', { name: '文件详情' })).toBeTruthy();
    await userEvent.click(within(stableChannelTabs).getByRole('button', { name: /^文档/ }));
    expect(screen.queryByRole('region', { name: 'Slack 式文件目录' })).toBeNull();
    expect(screen.queryByRole('complementary', { name: '文件详情' })).toBeNull();
    const reopenFolderMenu = await openChannelTabsOverflowMenu(stableChannelTabs);
    await userEvent.click(within(reopenFolderMenu).getByRole('button', { name: '文件夹' }));
    filesDirectory = await screen.findByRole('region', { name: 'Slack 式文件目录' });
    expect(within(filesDirectory).getByRole('tab', { name: /全部/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(filesDirectory).queryByRole('complementary', { name: '文件详情' })).toBeNull();

    await userEvent.click(within(filesDirectory).getByRole('button', { name: '新建文件夹' }));
    const folderDialog = await screen.findByRole('dialog', { name: '新建文件夹' });
    const folderName = within(folderDialog).getByRole('textbox', { name: '文件夹名称' }) as HTMLInputElement;
    await userEvent.clear(folderName);
    await userEvent.type(folderName, '预算材料');
    await userEvent.click(within(folderDialog).getByRole('button', { name: '创建文件夹' }));
    expect(await within(filesDirectory).findByRole('tab', { name: /预算材料/ })).toBeTruthy();

    await userEvent.click(within(filesDirectory).getByRole('button', { name: '关闭文件目录' }));
    const workflowMenu = await openChannelAddToolMenu();
    await userEvent.click(within(workflowMenu).getByRole('menuitem', { name: '添加工作流程' }));

    const workflowBuilder = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    expect(within(workflowBuilder).getByRole('heading', { name: '工作流程构建器' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: '工作流程构建器草稿' })).toBeNull();
    expect(within(workflowBuilder).getByText('已选择触发器：从链接启动')).toBeTruthy();
    expect(within(workflowBuilder).getByRole('button', { name: '选择事件' })).toBeTruthy();
    expect(within(workflowBuilder).getByRole('button', { name: '增加步骤' })).toBeTruthy();
    expect(within(workflowBuilder).getByRole('button', { name: '保存工作流程草稿' })).toBeTruthy();
    await userEvent.click(within(workflowBuilder).getByRole('button', { name: '按时间表' }));
    const scheduleDialog = await screen.findByRole('dialog', { name: '按时间表' });
    expect(within(scheduleDialog).getByLabelText('执行时间')).toBeTruthy();
    await userEvent.click(within(scheduleDialog).getByRole('button', { name: '继续' }));
    expect(within(workflowBuilder).getByText('已选择触发器：按时间表')).toBeTruthy();
    expect(within(workflowBuilder).getByText('计划：每天 · 09:00 · Asia/Shanghai')).toBeTruthy();
  });

  it('resets folder detail state when moving to another channel', async () => {
    await renderChannelSuiteShell();

    const folderMenu = await openChannelAddToolMenu();
    await userEvent.click(within(folderMenu).getByRole('menuitem', { name: '添加文件夹' }));

    let filesDirectory = await screen.findByRole('region', { name: 'Slack 式文件目录' });
    expect(within(filesDirectory).getByRole('tab', { name: /全部/ }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(within(filesDirectory).getByRole('button', { name: '详情' }));
    expect(within(filesDirectory).getByRole('complementary', { name: '文件详情' })).toBeTruthy();

    const channelTree = await screen.findByRole('navigation', { name: '频道树状导航' });
    await userEvent.click(within(channelTree).getByRole('button', { name: '自营业务' }));
    expect(screen.queryByRole('complementary', { name: '文件详情' })).toBeNull();

    const stableChannelTabs = screen.getByLabelText('频道工作区导航');
    const reopenedOverflowMenu = await openChannelTabsOverflowMenu(stableChannelTabs);
    await userEvent.click(within(reopenedOverflowMenu).getByRole('button', { name: '文件夹' }));
    filesDirectory = await screen.findByRole('region', { name: 'Slack 式文件目录' });
    expect(within(filesDirectory).getByRole('tab', { name: /全部/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(filesDirectory).queryByRole('complementary', { name: '文件详情' })).toBeNull();
  });

  it('starts Agent workflow test runs in progress and routes Agent step execution to the backend', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-agent-workflow');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const agentWorkflowDraft: ChannelWorkflowDraft = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-05-24T08:03:00.000Z',
      id: 'workflow-draft-agent-orchestration',
      sourceRefs: ['channel:channel-sales'],
      status: 'published',
      stepDetails: [
        {
          config: {
            agent: {
              agentId: 'agent-market-analyst',
              allowedActions: ['summarize', 'write_message'],
              blockedActions: ['submit_to_ontocore', 'create_project'],
              contextRefs: ['workflow-context:channel-sales'],
              outputSchemaRef: 'workflow-agent-output.v1',
              promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
              purpose: '分析频道上下文并形成可审阅输出',
              source: 'internal',
            },
            humanCheckpointRequired: true,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L3',
            sourceRefs: ['channel:channel-sales'],
          },
          id: 'step-agent-caller-market-analyst',
          label: '调用 Agent',
          type: 'agent_caller',
        },
      ],
      steps: ['调用 Agent：市场分析 Agent'],
      title: 'Agent 编排穿透测试',
      trigger: '从链接启动',
      updatedAt: '2026-05-24T08:03:00.000Z',
    };
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      channelWorkflowDrafts: [agentWorkflowDraft],
      uiState: {
        ...snapshot.uiState,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    let currentSnapshot = backendSnapshot;
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-channel-suite-agent-workflow/snapshot')) {
        return jsonResponse(currentSnapshot);
      }
      if (
        url.endsWith(
          '/api/workspaces/ws-app-channel-suite-agent-workflow/channels/channel-sales/workflow-drafts/workflow-draft-agent-orchestration/runs',
        ) &&
        method === 'POST'
      ) {
        const requestedStatus =
          body && typeof body === 'object' && 'status' in body && body.status === 'in_progress'
            ? 'in_progress'
            : 'complete';
        const workflowRun: ChannelWorkflowRun = {
          actorId: 'member-sales-owner',
          channelId: 'channel-sales',
          draftId: agentWorkflowDraft.id,
          id: 'workflow-run-agent-orchestration-1',
          retryAvailable: false,
          retryCount: 0,
          sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${agentWorkflowDraft.id}`],
          startedAt: '2026-05-24T08:04:00.000Z',
          status: requestedStatus,
          stepResults: [{ status: 'in_progress', step: '调用 Agent' }],
          title: agentWorkflowDraft.title,
          trigger: agentWorkflowDraft.trigger,
        };
        currentSnapshot = {
          ...currentSnapshot,
          channelWorkflowRuns: [workflowRun],
        };

        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.run_recorded',
            actor: '销售负责人',
            createdAt: '2026-05-24T08:04:00.000Z',
            id: 'audit-agent-workflow-run-recorded',
            summary: '记录 Agent 工作流测试运行',
            targetId: workflowRun.id,
            targetType: 'ChannelWorkflowRun',
          },
          snapshot: currentSnapshot,
          workflowRun,
        });
      }
      if (
        url.endsWith(
          '/api/workspaces/ws-app-channel-suite-agent-workflow/channels/channel-sales/workflow-runs/workflow-run-agent-orchestration-1/agent-runs',
        ) &&
        method === 'POST'
      ) {
        const agentRun: AgentRuntimeRun = {
          actor: '市场分析 Agent',
          approvalStatus: 'pending',
          channelId: 'channel-sales',
          id: 'agent-run-workflow-orchestration-1',
          inputRefs: ['channel:channel-sales', 'channel-workflow-run:workflow-run-agent-orchestration-1'],
          outputRefs: ['agent-output:workflow-run-agent-orchestration-1:summary'],
          outputSummary: '已生成可审阅输出，等待人工确认。',
          requestedBy: 'member-sales-owner',
          riskLevel: 'L3',
          startedAt: '2026-05-24T08:05:00.000Z',
          status: 'succeeded',
          taskKind: 'discussion_intervention',
        };
        currentSnapshot = {
          ...currentSnapshot,
          agentRuntimeRuns: [agentRun],
        };

        return jsonResponse({
          agentRun,
          auditEvent: {
            action: 'channel_workflow.agent_node_completed',
            actor: '市场分析 Agent',
            createdAt: '2026-05-24T08:05:00.000Z',
            id: 'audit-agent-workflow-agent-run',
            summary: 'Agent 步骤已运行',
            targetId: 'workflow-run-agent-orchestration-1',
            targetType: 'ChannelWorkflowRun',
          },
          snapshot: currentSnapshot,
        });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/readiness')) {
        return jsonResponse({ ok: true, status: 'ready' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
    await userEvent.click(within(await openChannelAddToolMenu()).getByRole('menuitem', {
      name: '添加工作流程',
    }));

    const workflowBuilder = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(workflowBuilder).getByRole('button', { name: '活动日志' }));
    await userEvent.click(within(workflowBuilder).getByRole('button', { name: '测试运行' }));
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: '工作流测试运行' })).getByRole('button', {
        name: '记录测试运行',
      }),
    );

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.url.endsWith('/workflow-drafts/workflow-draft-agent-orchestration/runs') &&
            request.method === 'POST' &&
            (request.body as { status?: string } | undefined)?.status === 'in_progress',
        ),
      ).toBe(true);
    });

    await userEvent.click(await within(workflowBuilder).findByRole('button', { name: '运行 Agent 步骤' }));
    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.url.endsWith('/workflow-runs/workflow-run-agent-orchestration-1/agent-runs') &&
            request.method === 'POST' &&
            (request.body as { actorId?: string; kind?: string; stepId?: string } | undefined)?.actorId ===
              'member-sales-owner' &&
            (request.body as { actorId?: string; kind?: string; stepId?: string } | undefined)?.kind ===
              'discussion_intervention' &&
            (request.body as { actorId?: string; kind?: string; stepId?: string } | undefined)?.stepId ===
              'step-agent-caller-market-analyst',
        ),
      ).toBe(true);
    });
  });

  it('opens Slack-style composer slash shortcuts for canvas list workflow reminders and polls', async () => {
    await renderChannelSuiteShell();

    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, '/');

    const shortcutMenu = await screen.findByRole('menu', { name: '消息快捷组件' });
    expect(within(shortcutMenu).getByRole('menuitem', { name: '创建画板' })).toBeTruthy();
    expect(within(shortcutMenu).getByRole('menuitem', { name: '创建列表' })).toBeTruthy();
    expect(within(shortcutMenu).getByRole('menuitem', { name: '运行工作流程' })).toBeTruthy();
    expect(within(shortcutMenu).getByRole('menuitem', { name: '提醒' })).toBeTruthy();
    expect(within(shortcutMenu).getByRole('menuitem', { name: '投票' })).toBeTruthy();

    await userEvent.click(within(shortcutMenu).getByRole('menuitem', { name: '运行工作流程' }));
    expect(getComposerText(messageInput)).toBe('/research ');
    const shortcutPreview = await screen.findByRole('status', { name: '消息快捷组件预览' });
    expect(within(shortcutPreview).getByText('运行工作流程')).toBeTruthy();
    expect(within(shortcutPreview).getByText('选择一个工作流程并发送入口')).toBeTruthy();
    expect(screen.getByRole('status', { name: '频道命令预览' })).toBeTruthy();

    await userEvent.clear(messageInput);
    await userEvent.type(messageInput, '、投');
    const chineseShortcutMenu = await screen.findByRole('menu', { name: '消息快捷组件' });
    await userEvent.click(within(chineseShortcutMenu).getByRole('menuitem', { name: '投票' }));
    expect(getComposerText(messageInput)).toBe('创建投票：');
    expect(screen.getByRole('status', { name: '消息快捷组件预览' }).textContent).toContain('投票');
  });

  it('materializes Slack-style composer shortcuts into channel artifacts and visible messages', async () => {
    await renderChannelSuiteShell();

    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });

    await userEvent.type(messageInput, '/画');
    let shortcutMenu = await screen.findByRole('menu', { name: '消息快捷组件' });
    await userEvent.click(within(shortcutMenu).getByRole('menuitem', { name: '创建画板' }));
    await userEvent.type(messageInput, '预算材料');
    await userEvent.click(screen.getByRole('button', { name: '发送' }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(await within(canvasRegion).findByRole('article', { name: '预算材料 文档' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    const discussionInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(discussionInput, '/列');
    shortcutMenu = await screen.findByRole('menu', { name: '消息快捷组件' });
    await userEvent.click(within(shortcutMenu).getByRole('menuitem', { name: '创建列表' }));
    await userEvent.clear(discussionInput);
    await userEvent.type(discussionInput, '创建列表：预算跟进表');
    await userEvent.click(screen.getByRole('button', { name: '发送' }));
    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect((within(listsRegion).getByRole('textbox', { name: 'List 名称' }) as HTMLInputElement).value).toBe(
      '预算跟进表',
    );

    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    const reminderInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(reminderInput, '/提');
    shortcutMenu = await screen.findByRole('menu', { name: '消息快捷组件' });
    await userEvent.click(within(shortcutMenu).getByRole('menuitem', { name: '提醒' }));
    await userEvent.type(reminderInput, '明天 9 点跟进 ROI 材料');
    await userEvent.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: '频道消息：提醒：明天 9 点跟进 ROI 材料' })).toBeTruthy();

    await userEvent.type(reminderInput, '、投');
    shortcutMenu = await screen.findByRole('menu', { name: '消息快捷组件' });
    await userEvent.click(within(shortcutMenu).getByRole('menuitem', { name: '投票' }));
    await userEvent.type(reminderInput, '是否推进预算材料包？');
    await userEvent.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: '频道消息：投票：是否推进预算材料包？' })).toBeTruthy();

    await userEvent.type(reminderInput, '/工作');
    shortcutMenu = await screen.findByRole('menu', { name: '消息快捷组件' });
    await userEvent.click(within(shortcutMenu).getByRole('menuitem', { name: '运行工作流程' }));
    const workflowPicker = await screen.findByRole('region', { name: '消息工作流程模板选择' });
    await userEvent.click(within(workflowPicker).getByRole('button', { name: '选择模板：机会接收' }));
    await userEvent.click(screen.getByRole('button', { name: '发送' }));
    expect(await screen.findByRole('article', { name: '频道消息：运行工作流程：机会接收' })).toBeTruthy();
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        actions?: Array<{ id?: string; origin?: { type?: string; sourceRefs?: string[] }; status?: string; title?: string }>;
      };
      expect(saved.actions?.find((action) => action.id === 'action-workflow-template-channel-sales-opportunity_intake'))
        .toMatchObject({
          origin: expect.objectContaining({
            sourceRefs: expect.arrayContaining(['workflow-template:opportunity_intake']),
            type: 'WorkflowTemplate',
          }),
          status: 'Suggested',
          title: '工作流模板：机会接收',
        });
    });
  });

  it('turns search results into document blocks, List items, and opportunity drafts', async () => {
    await renderChannelSuiteShell();

    await openWorkspaceFromRailMore('搜索');

    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), '预算委员会需要一页');

    const result = await within(searchWorkspace).findByRole('article', {
      name: /搜索结果：销售负责人 · 预算委员会需要一页可转述 ROI 材料/,
    });
    await userEvent.click(within(result).getByRole('button', { name: /插入文档/ }));
    await userEvent.click(within(result).getByRole('button', { name: /创建 List item/ }));
    await userEvent.click(within(result).getByRole('button', { name: /创建机会/ }));

    expect(await within(searchWorkspace).findByText(/已插入文档/)).toBeTruthy();
    expect(await within(searchWorkspace).findByText(/已创建 List item/)).toBeTruthy();
    expect(await within(searchWorkspace).findByText(/已创建机会/)).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: ChannelCanvasBlock[];
        channelListItems?: ChannelListItem[];
        opportunities?: Array<{ evidenceRefs: string[]; title: string }>;
      };

      expect(saved.channelCanvasBlocks?.some((block) => block.sourceRefs.includes('message:message-sales-channel-suite'))).toBe(
        true,
      );
      expect(saved.channelListItems?.some((item) => item.sourceRefs.includes('message:message-sales-channel-suite'))).toBe(
        true,
      );
      expect(saved.opportunities?.some((opportunity) => opportunity.evidenceRefs.includes('message:message-sales-channel-suite'))).toBe(
        true,
      );
    });
  });

  it('indexes generated workflow candidates by prompt title trigger and source refs for workflow search', async () => {
    await renderChannelSuiteShell({
      auditEvents: buildWorkflowGenerationAuditEvents(),
    });

    await openWorkspaceFromRailMore('搜索');
    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), '高优先级消息');

    expect(within(searchWorkspace).getByRole('heading', { name: 'Workflow' })).toBeTruthy();
    const result = await within(searchWorkspace).findByRole('article', {
      name: '搜索结果：每日销售风险摘要',
    });
    expect(within(result).getByText(/每天 9 点总结销售频道高优先级消息并发到频道/)).toBeTruthy();
    expect(within(result).getByText('workflow-generation:model-run-search-001')).toBeTruthy();
    expect(within(result).getByText(/按时间表/)).toBeTruthy();
  });

  it('opens a SignalHub inbox that aggregates mentions, document comments, list work, agent requests, opportunities, and system approvals', async () => {
    const agentHitlEvent: AuditEvent = {
      action: 'agent.invoked',
      actor: 'agenthub',
      channelId: 'channel-sales',
      createdAt: '2026-05-24T08:14:00.000Z',
      id: 'audit-channel-suite-agent-hitl',
      metadata: {
        agentName: 'Data Analyst',
        status: 'paused_for_human',
      },
      permissionScope: ['channel:channel-sales'],
      sourceRefs: ['channel:channel-sales', 'agenthub:execution:exec-channel-suite-hitl'],
      summary: 'Data Analyst 等待人工批准继续。',
      targetId: 'exec-channel-suite-hitl',
      targetType: 'AgentInvocation',
    };

    await renderChannelSuiteShell({
      auditEvents: [agentHitlEvent],
    });

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));

    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    expect(within(inbox).getByRole('heading', { name: '收件箱' })).toBeTruthy();
    expect(within(inbox).getAllByText('提及我').length).toBeGreaterThan(0);
    expect(within(inbox).getAllByText('文档批注').length).toBeGreaterThan(0);
    expect(within(inbox).getAllByText('List 分配').length).toBeGreaterThan(0);
    expect(within(inbox).getAllByText('Agent 请求').length).toBeGreaterThan(0);
    expect(within(inbox).getAllByText('机会待处理').length).toBeGreaterThan(0);
    expect(within(inbox).getAllByText('系统审批').length).toBeGreaterThan(0);

    await userEvent.click(within(inbox).getByRole('button', { name: 'Agent' }));
    expect(within(inbox).getByText('Agent 等待人工确认')).toBeTruthy();
    expect(within(inbox).queryByText('写入文档前需要确认')).toBeNull();

    await userEvent.click(within(inbox).getByRole('button', { name: /标记已处理/ }));
    expect(within(inbox).getAllByText('已清理 1').length).toBeGreaterThan(0);
  });

  it('adds generated workflow candidates and validation failures to the inbox', async () => {
    await renderChannelSuiteShell({
      auditEvents: buildWorkflowGenerationAuditEvents(),
    });

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });

    expect(within(inbox).getAllByText('Workflow 生成').length).toBeGreaterThan(0);
    expect(within(inbox).getByText('每日销售风险摘要')).toBeTruthy();
    expect(within(inbox).getByText('客户风险 Jira 建单')).toBeTruthy();
    expect(within(inbox).getByText(/外部动作缺少负责人审批步骤/)).toBeTruthy();
    expect(within(inbox).getByText('workflow-generation:model-run-risk-002')).toBeTruthy();
  });

  it('notifies workflow managers when generated drafts require high-risk review', async () => {
    await renderChannelSuiteShell({
      auditEvents: buildWorkflowGenerationAuditEvents(),
    });

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    await userEvent.click(within(inbox).getByRole('button', { name: '待处理' }));

    const highRiskItem = within(inbox).getByText('客户风险 Jira 建单').closest('article');
    expect(highRiskItem).toBeTruthy();
    expect(within(highRiskItem as HTMLElement).getByText('high')).toBeTruthy();
    expect(within(highRiskItem as HTMLElement).getByText(/需要 workflow manager 复核/)).toBeTruthy();
    expect(within(highRiskItem as HTMLElement).getByRole('button', { name: '打开 Workflow Builder' })).toBeTruthy();
  });

  it('opens SignalHub direct messages with AI and group conversations that can be forwarded to the current channel', async () => {
    await renderChannelSuiteShell();

    await userEvent.click(screen.getByRole('button', { name: '私信' }));

    const directMessages = await screen.findByRole('region', { name: 'SignalHub 私信' });
    expect(within(directMessages).getByRole('heading', { name: '私信' })).toBeTruthy();
    expect(within(directMessages).getByRole('button', { name: /通用 AI/ })).toBeTruthy();
    expect(within(directMessages).getByRole('button', { name: /产品协作小组/ })).toBeTruthy();
    expect(within(directMessages).getByText('把私聊结论转发到当前频道')).toBeTruthy();

    await userEvent.click(within(directMessages).getByRole('button', { name: /产品协作小组/ }));
    await userEvent.type(within(directMessages).getByRole('textbox', { name: '私信输入' }), '请先帮我整理 ROI 私聊结论');
    await userEvent.click(within(directMessages).getByRole('button', { name: '发送私信' }));
    expect(within(directMessages).getByText('请先帮我整理 ROI 私聊结论')).toBeTruthy();

    await userEvent.click(within(directMessages).getByRole('button', { name: '转发到当前频道' }));
    expect(within(directMessages).getByText(/已转发到当前频道/)).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: ChannelMessage[];
      };

      expect(
        saved.channelMessages?.some(
          (message) =>
            message.channelId === 'channel-sales' &&
            message.content.includes('来自私信「产品协作小组」') &&
            message.content.includes('请先帮我整理 ROI 私聊结论'),
        ),
      ).toBe(true);
    });
  });

  it('opens an Agent usage workspace for creating drafts, configuring context, and connecting agents', async () => {
    await renderChannelSuiteShell();

    await openWorkspaceFromRailMore('Agent');

    const agentWorkspace = await screen.findByRole('region', { name: 'Agent 使用与接入工作台' });
    expect(within(agentWorkspace).getByRole('heading', { name: 'Agent 使用与接入' })).toBeTruthy();
    expect(within(agentWorkspace).getByText('发现、试用、创建个人智能体草稿，并把外部 Agent 接入频道和文档协作。')).toBeTruthy();
    expect(within(agentWorkspace).getByRole('region', { name: '可用 Agent 目录' })).toBeTruthy();
    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '打开 Agent 本地调用路由' }));
    expect(within(agentWorkspace).getByRole('region', { name: 'Agent 本地调用路由' })).toBeTruthy();

    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '打开创建个人智能体草稿' }));
    const createAgentForm = within(agentWorkspace).getByRole('form', { name: '创建个人智能体草稿' });

    await userEvent.type(within(createAgentForm).getByRole('textbox', { name: 'Agent 名称' }), '预算分析 Agent');
    await userEvent.selectOptions(within(createAgentForm).getByRole('combobox', { name: '角色模板' }), '研究员');
    await userEvent.clear(within(createAgentForm).getByRole('textbox', { name: '本地 Agent Prompt' }));
    await userEvent.type(
      within(createAgentForm).getByRole('textbox', { name: '本地 Agent Prompt' }),
      '你是预算分析 Agent，请结合频道上下文和中长期记忆输出 ROI 缺口。',
    );
    await userEvent.type(within(createAgentForm).getByRole('textbox', { name: '本地 Skill 名称' }), 'ROI 证据链分析');
    await userEvent.type(
      within(createAgentForm).getByRole('textbox', { name: '本地 Skill Prompt 片段' }),
      '优先识别预算委员会、ROI、反证和下一步验证动作。',
    );
    await userEvent.selectOptions(within(createAgentForm).getByRole('combobox', { name: '记忆写入策略' }), 'both');
    await userEvent.click(within(createAgentForm).getByRole('button', { name: '创建个人智能体草稿' }));
    expect((await within(agentWorkspace).findAllByText('预算分析 Agent')).length).toBeGreaterThan(0);
    expect(within(agentWorkspace).getByText('ROI 证据链分析')).toBeTruthy();
    expect(within(agentWorkspace).getByText('中期 + 长期')).toBeTruthy();

    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '打开接入外部 Agent' }));
    const externalAgentForm = within(agentWorkspace).getByRole('form', { name: '接入外部 Agent' });
    await userEvent.type(within(externalAgentForm).getByRole('textbox', { name: '外部 Agent 名称' }), '外部客服洞察 Agent');
    await userEvent.type(within(externalAgentForm).getByRole('textbox', { name: '外部 Agent 入口' }), 'https://agent.example.com/hook');
    await userEvent.type(within(externalAgentForm).getByRole('textbox', { name: '外部 Agent Secret Ref' }), 'secret://agent/customer-insight');
    await userEvent.click(within(externalAgentForm).getByRole('button', { name: '接入外部 Agent' }));
    expect((await within(agentWorkspace).findAllByText('外部客服洞察 Agent')).length).toBeGreaterThan(0);
    expect(within(agentWorkspace).getByText('https://agent.example.com/hook')).toBeTruthy();
  });

  it('opens Agent marketplace and adds an approved external agent to a channel without owning lifecycle', async () => {
    await renderChannelSuiteShell();

    await openWorkspaceFromRailMore('Agent');

    const agentWorkspace = await screen.findByRole('region', { name: 'Agent 使用与接入工作台' });
    const marketplace = within(agentWorkspace).getByRole('region', { name: 'Agent 广场' });
    expect(within(marketplace).getByRole('heading', { name: 'Agent 广场' })).toBeTruthy();
    expect(within(marketplace).getAllByText(/采纳率/).length).toBeGreaterThan(0);
    expect(within(marketplace).getAllByText(/本周使用/).length).toBeGreaterThan(0);
    const addAgentButtons = within(marketplace).getAllByRole('button', { name: /添加到频道/ });
    expect(addAgentButtons.length).toBeGreaterThan(0);
    expect(within(marketplace).getAllByRole('button', { name: /查看评价/ }).length).toBeGreaterThan(0);
    expect(within(marketplace).getAllByRole('button', { name: /试用/ }).length).toBeGreaterThan(0);
    expect(within(agentWorkspace).getAllByRole('button', { name: /接入外部 Agent/ }).length).toBeGreaterThan(0);
    expect(within(agentWorkspace).getAllByRole('button', { name: /创建个人智能体/ }).length).toBeGreaterThan(0);

    await userEvent.click(addAgentButtons[0]);
    expect(within(marketplace).getByRole('button', { name: /已添加到频道/ })).toBeTruthy();
  });

  it('persists managed agents and makes them inviteable in document discussions', async () => {
    await renderChannelSuiteShell();

    await openWorkspaceFromRailMore('Agent');

    const agentWorkspace = await screen.findByRole('region', { name: 'Agent 使用与接入工作台' });
    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '打开创建个人智能体草稿' }));
    const createAgentForm = within(agentWorkspace).getByRole('form', { name: '创建个人智能体草稿' });
    await userEvent.type(within(createAgentForm).getByRole('textbox', { name: 'Agent 名称' }), '预算分析 Agent');
    await userEvent.selectOptions(within(createAgentForm).getByRole('combobox', { name: '角色模板' }), '研究员');
    await userEvent.clear(within(createAgentForm).getByRole('textbox', { name: '本地 Agent Prompt' }));
    await userEvent.type(
      within(createAgentForm).getByRole('textbox', { name: '本地 Agent Prompt' }),
      '你是预算分析 Agent，请结合频道上下文和中长期记忆输出 ROI 缺口。',
    );
    await userEvent.type(within(createAgentForm).getByRole('textbox', { name: '本地 Skill 名称' }), 'ROI 证据链分析');
    await userEvent.type(
      within(createAgentForm).getByRole('textbox', { name: '本地 Skill Prompt 片段' }),
      '优先识别预算委员会、ROI、反证和下一步验证动作。',
    );
    await userEvent.selectOptions(within(createAgentForm).getByRole('combobox', { name: '记忆写入策略' }), 'both');
    await userEvent.click(within(createAgentForm).getByRole('button', { name: '创建个人智能体草稿' }));

    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '打开写入 Agent 记忆' }));
    await userEvent.selectOptions(within(agentWorkspace).getByRole('combobox', { name: '记忆所属 Agent' }), '预算分析 Agent');
    await userEvent.selectOptions(within(agentWorkspace).getByRole('combobox', { name: '记忆期限' }), 'long');
    await userEvent.type(
      within(agentWorkspace).getByRole('textbox', { name: '记忆摘要' }),
      '预算委员会长期要求 ROI 证明链路和反证材料。',
    );
    await userEvent.type(
      within(agentWorkspace).getByRole('textbox', { name: '记忆来源引用' }),
      'channel-message:message-sales-1',
    );
    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '写入 Agent 记忆' }));

    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '打开接入外部 Agent' }));
    const externalAgentForm = within(agentWorkspace).getByRole('form', { name: '接入外部 Agent' });
    await userEvent.type(within(externalAgentForm).getByRole('textbox', { name: '外部 Agent 名称' }), '外部客服洞察 Agent');
    await userEvent.type(within(externalAgentForm).getByRole('textbox', { name: '外部 Agent 入口' }), 'https://agent.example.com/hook');
    await userEvent.click(within(externalAgentForm).getByRole('button', { name: '接入外部 Agent' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        agentMemories?: Array<{ agentId?: string; horizon?: string; sourceRefs?: string[]; summary?: string }>;
        agentSkills?: Array<{ allowedTaskKinds?: string[]; name?: string; promptSnippet?: string }>;
        managedAgents?: Array<{
          endpoint?: string;
          id?: string;
          memoryPolicy?: { writeHorizon?: string };
          name?: string;
          promptTemplate?: string;
          skillIds?: string[];
          source?: string;
        }>;
      };
      expect(saved.managedAgents?.map((agent) => agent.name)).toEqual(
        expect.arrayContaining(['预算分析 Agent', '外部客服洞察 Agent']),
      );
      const budgetAgent = saved.managedAgents?.find((agent) => agent.name === '预算分析 Agent');
      expect(budgetAgent).toMatchObject({
        memoryPolicy: { writeHorizon: 'both' },
        promptTemplate: expect.stringContaining('中长期记忆'),
      });
      expect(budgetAgent?.skillIds?.length).toBe(1);
      expect(saved.agentSkills?.find((skill) => skill.name === 'ROI 证据链分析')).toMatchObject({
        allowedTaskKinds: ['discussion_intervention'],
        promptSnippet: expect.stringContaining('预算委员会'),
      });
      expect(saved.agentMemories?.find((memory) => memory.summary?.includes('ROI 证明链路'))).toMatchObject({
        agentId: budgetAgent?.id,
        horizon: 'long',
        sourceRefs: ['channel-message:message-sales-1'],
      });
      expect(saved.managedAgents?.find((agent) => agent.name === '外部客服洞察 Agent')).toMatchObject({
        endpoint: 'https://agent.example.com/hook',
        source: 'external',
      });
    });

    await userEvent.click(screen.getByRole('button', { name: '主页' }));
    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const documentDiscussion = await openDocumentDiscussionPanel(canvasRegion);
    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '拉入 AI Agent' }));
    const agentMenu = within(documentDiscussion).getByRole('menu', { name: '可加入文档讨论的 AI' });
    expect(within(agentMenu).getByRole('menuitem', { name: '预算分析 Agent' })).toBeTruthy();
    expect(within(agentMenu).getByRole('menuitem', { name: '外部客服洞察 Agent' })).toBeTruthy();

    await userEvent.click(within(agentMenu).getByRole('menuitem', { name: '预算分析 Agent' }));
    expect(within(documentDiscussion).getByText('预算分析 Agent')).toBeTruthy();
  });

  it('previews local agent penetration context with skills, memory, and channel messages', async () => {
    await renderChannelSuiteShell({
      agentMemories: [
        {
          id: 'agent-memory-market-roi-long',
          agentId: 'agent-market-analyst',
          channelId: 'channel-sales',
          createdAt: '2026-05-23T08:00:00.000Z',
          horizon: 'long',
          importance: 0.92,
          sourceRefs: ['channel-message:message-sales-1'],
          summary: '预算委员会长期要求 ROI 证明链路和反证材料。',
          updatedAt: '2026-05-23T08:00:00.000Z',
        },
      ],
      agentSkills: [
        {
          id: 'skill-roi-evidence',
          allowedTaskKinds: ['discussion_intervention'],
          description: '抽取 ROI 证明链路和反证缺口。',
          name: 'ROI 证据链分析',
          promptSnippet: '优先识别预算委员会、ROI、反证和下一步验证动作。',
          sourceRefs: ['skill:roi-evidence'],
        },
      ],
      managedAgents: [
        {
          id: 'agent-market-analyst',
          contextPolicy: {
            includeChannelMessages: true,
            includeMemories: true,
            maxMessages: 3,
            memoryHorizons: ['medium', 'long'],
            sourceRefs: ['agent-template:market-analyst'],
          },
          memoryPolicy: {
            enabled: true,
            longTermImportanceThreshold: 0.85,
            maxRecords: 4,
            writeHorizon: 'both',
          },
          mode: '协作',
          name: '市场分析 Agent',
          promptTemplate: '你是市场分析 Agent，请基于频道上下文、技能和记忆输出判断。',
          responsibility: '识别销售讨论中的市场机会和证据缺口',
          scope: 'channel:channel-sales',
          skillIds: ['skill-roi-evidence'],
          source: 'internal',
          status: 'active',
          templateName: '市场分析',
        },
      ],
    });

    await openWorkspaceFromRailMore('Agent');

    const agentWorkspace = await screen.findByRole('region', { name: 'Agent 使用与接入工作台' });
    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '打开 Agent 穿透测试' }));
    await userEvent.selectOptions(within(agentWorkspace).getByRole('combobox', { name: '穿透测试 Agent' }), '市场分析 Agent');
    await userEvent.selectOptions(within(agentWorkspace).getByRole('combobox', { name: '穿透测试频道' }), 'channel-sales');
    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '生成穿透测试包' }));

    const preview = await within(agentWorkspace).findByRole('region', { name: 'Agent 穿透测试结果' });
    expect(within(preview).getByText('市场分析 Agent')).toBeTruthy();
    expect(within(preview).getByText('ROI 证据链分析')).toBeTruthy();
    expect(within(preview).getByText('预算委员会长期要求 ROI 证明链路和反证材料。')).toBeTruthy();
    expect(preview.textContent).toContain('客户内部需要一页能直接转述的 ROI 材料');
    expect(preview.textContent).toContain('skill:roi-evidence');
    expect(preview.textContent).toContain('channel:channel-sales');
  });

  it('shows discussion groups in the right rail with default and invited role AI', async () => {
    await renderChannelSuiteApp();
    await userEvent.click(screen.getByRole('button', { name: '讨论' }));

    const rightRail = await selectChannelSidePanel('讨论群');
    const discussionGroups = within(rightRail).getByRole('region', { name: '本频道讨论群' });
    expect(within(discussionGroups).getByRole('button', { name: '预算审批叙事' })).toBeTruthy();
    expect(within(discussionGroups).getByRole('button', { name: '客户样本' })).toBeTruthy();
    expect(within(discussionGroups).getByRole('button', { name: 'ROI材料' })).toBeTruthy();
    expect(within(discussionGroups).getByRole('button', { name: '新建讨论群' })).toBeTruthy();
    expect(document.querySelector('.channel-main .channel-discussion-groups')).toBeNull();
    await userEvent.click(within(discussionGroups).getByRole('button', { name: '新建讨论群' }));
    const createGroupDialog = await screen.findByRole('dialog', { name: '新建讨论群' });
    await userEvent.type(within(createGroupDialog).getByRole('textbox', { name: '讨论群名称' }), '审批异议澄清');
    await userEvent.type(
      within(createGroupDialog).getByRole('textbox', { name: '关注主题' }),
      '围绕预算审批异议整理证据和后续动作',
    );
    await userEvent.click(within(createGroupDialog).getByRole('button', { name: '创建讨论群' }));
    expect(await within(discussionGroups).findByRole('button', { name: '审批异议澄清' })).toBeTruthy();

    const discussionAi = within(rightRail).getByRole('region', { name: '讨论群 AI 协作' });
    expect(within(discussionAi).getByText('通用 AI')).toBeTruthy();
    await userEvent.click(within(discussionAi).getByRole('button', { name: '拉入角色 AI' }));
    const inviteDialog = await screen.findByRole('dialog', { name: '拉入角色 AI' });
    await userEvent.type(within(inviteDialog).getByRole('searchbox', { name: '搜索可加入的 AI' }), '数据分析');
    await userEvent.click(within(inviteDialog).getByRole('button', { name: /数据分析师 Agent/ }));
    await userEvent.click(within(inviteDialog).getByRole('button', { name: '加入当前讨论群' }));
    expect(within(discussionAi).getByText('数据分析师 Agent')).toBeTruthy();

    const discussionMessages = within(rightRail).getByRole('region', { name: '讨论群消息' });
    await userEvent.type(within(discussionMessages).getByRole('textbox', { name: '在讨论群中发消息' }), '先补 ROI 反证材料给 @AI');
    await userEvent.click(within(discussionMessages).getByRole('button', { name: '发送消息' }));
    expect(await within(discussionMessages).findByText('先补 ROI 反证材料给 @AI')).toBeTruthy();
    expect(await within(discussionMessages).findByText(/我会按“审批异议澄清”补充可验证证据/)).toBeTruthy();
  });

  it('opens a channel context panel with topic subscriptions and source-linked signals', async () => {
    const contextSignals: ContextSignalProjection[] = [
      {
        actorId: 'member-product-owner',
        channelId: 'channel-sales',
        createdAt: '2026-06-14T09:00:00.000Z',
        id: 'context-signal-payment-jira',
        idempotencyKey: 'context-signal-payment-jira',
        metadata: {
          importance: 'critical',
          source: 'jira',
          sourceUrl: 'https://jira.example.com/browse/PAY-100',
          topicName: '支付重构',
        },
        severity: 'critical',
        sourceRefs: ['channel:channel-sales', 'jira:PAY-100'],
        status: 'received',
        summary: 'Jira 风险显示支付超时影响 B2C 结算。',
        title: '支付重构 Jira 风险',
      },
      {
        actorId: 'member-product-owner',
        channelId: 'channel-sales',
        createdAt: '2026-06-14T09:05:00.000Z',
        id: 'context-signal-payment-github',
        idempotencyKey: 'context-signal-payment-github',
        metadata: {
          importance: 'high',
          source: 'github',
          sourceUrl: 'https://github.example.com/payment/pull/77',
          topicName: '支付重构',
        },
        severity: 'warning',
        sourceRefs: ['channel:channel-sales', 'github:payment/pull/77'],
        status: 'received',
        summary: 'GitHub PR 正在调整支付网关重试策略。',
        title: '支付网关重试策略 PR',
      },
      {
        actorId: 'member-executive',
        channelId: 'channel-executive',
        createdAt: '2026-06-14T09:10:00.000Z',
        id: 'context-signal-hidden',
        idempotencyKey: 'context-signal-hidden',
        metadata: {
          source: 'scan',
          topicName: '高管私有扫描',
        },
        severity: 'info',
        sourceRefs: ['channel:channel-executive', 'scan:private'],
        status: 'received',
        summary: '不应显示到销售频道。',
        title: '高管私有扫描',
      },
    ];

    await renderChannelSuiteApp({ contextSignals });

    expect(screen.getByRole('button', { name: /打开频道侧栏|收起频道侧栏/ })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /打开频道侧栏|收起频道侧栏/ }));

    const contextPanel = await screen.findByRole('region', { name: '频道上下文' });
    expect(within(contextPanel).getByText('支付重构')).toBeTruthy();
    expect(within(contextPanel).getAllByText(/Jira/).length).toBeGreaterThan(0);
    expect(within(contextPanel).getAllByText(/GitHub/).length).toBeGreaterThan(0);
    expect(within(contextPanel).getByRole('button', { name: '新建订阅' })).toBeTruthy();
    expect(within(contextPanel).getByRole('button', { name: '管理主题' })).toBeTruthy();
    expect(within(contextPanel).queryByText('高管私有扫描')).toBeNull();
  });

  it('opens context snapshot Agent output with Agent evaluation and recommendation controls', async () => {
    const contextSignals: ContextSignalProjection[] = [
      {
        actorId: 'member-product-owner',
        channelId: 'channel-sales',
        createdAt: '2026-06-14T09:00:00.000Z',
        id: 'context-signal-payment-jira',
        idempotencyKey: 'context-signal-payment-jira',
        metadata: {
          sourceSystem: 'Jira',
          topicName: '支付重构',
        },
        severity: 'critical',
        sourceRefs: ['channel:channel-sales', 'jira:PAY-100'],
        status: 'received',
        summary: 'Jira 风险显示支付超时影响 B2C 结算。',
        title: '支付重构 Jira 风险',
      },
    ];
    const contextSnapshots: ContextSnapshotProjection[] = [
      {
        actorId: 'member-product-owner',
        channelId: 'channel-sales',
        contextRefs: ['context-signal:context-signal-payment-jira'],
        createdAt: '2026-06-14T09:10:00.000Z',
        id: 'context-snapshot-payment',
        idempotencyKey: 'context-snapshot-payment',
        metadata: {
          sourceSystem: 'Context Fabric',
          topicName: '支付重构',
        },
        sourceRefs: ['channel:channel-sales', 'jira:PAY-100'],
        status: 'created',
        summary: '支付重构快照覆盖 Jira 与频道讨论证据。',
        title: '支付重构上下文快照',
      },
    ];

    await renderChannelSuiteApp({ contextSignals, contextSnapshots });

    await userEvent.click(screen.getByRole('button', { name: /打开频道侧栏|收起频道侧栏/ }));
    const contextPanel = await screen.findByRole('region', { name: '频道上下文' });
    await userEvent.click(within(contextPanel).getByRole('button', { name: '注入给 Agent' }));

    const agentOutput = await within(contextPanel).findByRole('article', {
      name: 'Agent 输出：支付重构上下文快照分析',
    });
    expect(within(agentOutput).getByText('Context Analyst Agent')).toBeTruthy();
    await userEvent.click(within(agentOutput).getByRole('button', { name: '查看 Agent 上下文与来源' }));
    expect(within(agentOutput).getByText('context-snapshot:context-snapshot-payment')).toBeTruthy();
    expect(within(agentOutput).getByText('jira:PAY-100')).toBeTruthy();

    await userEvent.click(within(agentOutput).getByRole('button', { name: /评价：采纳/ }));
    expect(await within(contextPanel).findByText('已记录上下文 Agent 输出评价：accepted')).toBeTruthy();
    await userEvent.click(within(agentOutput).getByRole('button', { name: '推荐此 Agent' }));
    expect(await within(contextPanel).findByText('已推荐 Context Analyst Agent')).toBeTruthy();
    await userEvent.type(within(agentOutput).getByRole('textbox', { name: '改进建议' }), '补充 Jira 反证和影响范围');
    await userEvent.click(within(agentOutput).getByRole('button', { name: '提交改进建议' }));
    expect(await within(contextPanel).findByText(/已记录上下文 Agent 改进建议/)).toBeTruthy();
  });

  it('keeps AgentHub reply card actions citations and feedback inside the channel workflow', async () => {
    const agentHubReply: ChannelMessage = {
      id: 'message-agenthub-channel-suite-replied',
      authorId: 'agenthub',
      authorKind: 'ai',
      authorName: 'AgentHub',
      authorRole: '外部 Agent',
      channelId: 'channel-sales',
      content: '预算委员会材料缺口主要是可复述 ROI 证据和反证处理。',
      createdAt: '2026-06-20T09:05:00.000Z',
      kind: 'ai_insight',
      replyToMessageId: suiteMessage.id,
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      sourceRefs: [
        'agenthub:event:evt-agenthub-channel-suite-replied',
        'agenthub:execution:exec-agenthub-channel-suite-replied',
        `channel-message:${suiteMessage.id}`,
      ],
      workflowActions: [
        {
          description: '把 AgentHub 回复写入频道文档。',
          kind: 'workflow_action',
          label: '写入文档',
          value: 'signalhub:write_canvas_block',
          variant: 'secondary',
        },
      ],
    };

    await renderChannelSuiteApp({
      channelMessages: [agentHubReply],
    });

    const replyArticle = await screen.findByRole('article', { name: `频道消息：${agentHubReply.content}` });
    const outputCard = within(replyArticle).getByRole('article', {
      name: `Agent 输出：${agentHubReply.authorName} · ${agentHubReply.id}`,
    });
    await userEvent.click(within(outputCard).getByRole('button', { name: '查看详情' }));

    expect(within(outputCard).getByText('agenthub:execution:exec-agenthub-channel-suite-replied')).toBeTruthy();
    expect(within(outputCard).getByText(`channel-message:${suiteMessage.id}`)).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '评价与改进' }));
    await userEvent.click(await within(outputCard).findByRole('button', { name: '评价：采纳' }));
    await userEvent.click(within(outputCard).getByRole('button', { name: '推荐此 Agent' }));
    expect(within(outputCard).getByText('Agent 推荐已记录')).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '确认动作：写入文档' }));
    const picker = await screen.findByRole('dialog', { name: `选择文档：${agentHubReply.content}` });
    await userEvent.click(within(picker).getByRole('button', { name: '写入 Idea 验证文档' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        agentFeedbackRecords?: Array<{ agentId?: string; outputId?: string; sourceRefs?: string[] }>;
        agentRecommendationProposals?: Array<{ agentId?: string; outputId?: string; sourceRefs?: string[] }>;
        channelCanvasBlocks?: Array<{ sourceRefs?: string[]; title?: string }>;
      };
      const block = saved.channelCanvasBlocks?.find((candidate) => candidate.sourceRefs?.includes(`message:${agentHubReply.id}`));

      expect(block?.sourceRefs).toEqual(
        expect.arrayContaining([
          `message:${agentHubReply.id}`,
          'agenthub:execution:exec-agenthub-channel-suite-replied',
          `channel-message:${suiteMessage.id}`,
        ]),
      );
      expect(saved.agentFeedbackRecords?.find((record) => record.outputId === agentHubReply.id)).toMatchObject({
        agentId: 'channel-agent-agenthub',
        sourceRefs: expect.arrayContaining([
          'channel:channel-sales',
          `channel-message:${agentHubReply.id}`,
          'agenthub:execution:exec-agenthub-channel-suite-replied',
        ]),
      });
      expect(
        saved.agentRecommendationProposals?.find((proposal) => proposal.agentId === 'channel-agent-agenthub'),
      ).toMatchObject({
        sourceRefs: expect.arrayContaining([
          'channel:channel-sales',
          `channel-message:${agentHubReply.id}`,
          'agenthub:execution:exec-agenthub-channel-suite-replied',
        ]),
      });
    });
  });

  it('opens the Context Hub workspace grouped by topic domain opportunity and workflow', async () => {
    const contextSignals: ContextSignalProjection[] = [
      {
        actorId: 'member-product-owner',
        channelId: 'channel-sales',
        createdAt: '2026-06-14T09:00:00.000Z',
        id: 'context-signal-payment-jira',
        idempotencyKey: 'context-signal-payment-jira',
        metadata: {
          domainName: '支付域',
          opportunityRefs: ['opportunity:opp-budget-roi'],
          permissionScope: ['channel:channel-sales'],
          sourceRecordId: 'PAY-100',
          sourceSystem: 'Jira',
          sourceUrl: 'https://jira.example.com/browse/PAY-100',
          topicId: 'topic-payment-rebuild',
          topicName: '支付重构',
          workflowRefs: ['workflow:payment-risk-sync'],
        },
        severity: 'critical',
        sourceRefs: [
          'channel:channel-sales',
          'jira:PAY-100',
          'github:payment-service',
          'opportunity:opp-budget-roi',
          'workflow:payment-risk-sync',
        ],
        status: 'received',
        summary: 'Jira 与 GitHub 都指向支付重构回调超时风险，需要频道确认。',
        title: '支付重构回调超时风险',
      },
    ];
    const contextSnapshots: ContextSnapshotProjection[] = [
      {
        actorId: 'member-product-owner',
        channelId: 'channel-sales',
        contextRefs: ['context-signal:context-signal-payment-jira'],
        createdAt: '2026-06-14T09:10:00.000Z',
        id: 'context-snapshot-payment',
        idempotencyKey: 'context-snapshot-payment',
        metadata: {
          domainName: '支付域',
          permissionScope: ['channel:channel-sales'],
          sourceSystem: 'Context Fabric',
          topicId: 'topic-payment-rebuild',
          topicName: '支付重构',
          workflowRefs: ['workflow:payment-risk-sync'],
        },
        sourceRefs: ['channel:channel-sales', 'context-signal:context-signal-payment-jira', 'jira:PAY-100'],
        status: 'created',
        summary: '支付重构快照覆盖 Jira、GitHub 与频道讨论证据。',
        title: '支付重构上下文快照',
      },
    ];
    const auditEvents: AuditEvent[] = [
      {
        action: 'context_topic.subscription_error' as AuditEvent['action'],
        actor: 'Context Fabric',
        channelId: 'channel-sales',
        createdAt: '2026-06-14T09:15:00.000Z',
        id: 'audit-context-subscription-error',
        metadata: {
          error: 'signature mismatch',
          sourceRecordId: 'payment-service',
          sourceSystem: 'GitHub',
          topicName: '支付重构',
        },
        permissionScope: ['channel:channel-sales'],
        sourceRefs: ['channel:channel-sales', 'subscription:github-payment-service', 'topic:topic-payment-rebuild'],
        summary: 'GitHub 支付重构订阅同步失败：signature mismatch',
        targetId: 'subscription-github-payment-service',
        targetType: 'ContextTopicSubscription',
      },
    ];

    await renderChannelSuiteApp({
      auditEvents,
      contextSignals,
      contextSnapshots,
    });

    await openWorkspaceFromRailMore('搜索');
    const searchWorkspace = await screen.findByRole('region', { name: 'SignalHub 全局搜索' });
    await userEvent.type(within(searchWorkspace).getByRole('searchbox', { name: '全局搜索输入' }), '支付重构');

    expect(within(searchWorkspace).getByRole('heading', { name: '上下文信号' })).toBeTruthy();
    const result = await within(searchWorkspace).findByRole('article', {
      name: '搜索结果：支付重构回调超时风险',
    });
    await userEvent.click(within(result).getByRole('button', { name: '打开上下文' }));

    const contextHub = await screen.findByRole('region', { name: 'SignalHub Context Hub' });
    expect(within(contextHub).getByRole('heading', { name: '主题' })).toBeTruthy();
    expect(within(contextHub).getByRole('heading', { name: '领域' })).toBeTruthy();
    expect(within(contextHub).getByRole('heading', { name: '机会' })).toBeTruthy();
    expect(within(contextHub).getByRole('heading', { name: '人员/角色' })).toBeTruthy();
    expect(within(contextHub).getByRole('heading', { name: '工作流' })).toBeTruthy();
    expect(within(contextHub).getByRole('heading', { name: '订阅健康' })).toBeTruthy();
    expect(within(contextHub).getAllByText('支付重构').length).toBeGreaterThan(0);
    expect(within(contextHub).getAllByText('支付域').length).toBeGreaterThan(0);
    expect(within(contextHub).getAllByText('opportunity:opp-budget-roi').length).toBeGreaterThan(0);
    expect(within(contextHub).getAllByText('workflow:payment-risk-sync').length).toBeGreaterThan(0);
    expect(within(contextHub).getAllByText('channel:channel-sales').length).toBeGreaterThan(0);
    expect(within(contextHub).getAllByText(/PAY-100/).length).toBeGreaterThan(0);
    expect(within(contextHub).getAllByText(/signature mismatch/).length).toBeGreaterThan(0);
  });

  it('opens channel documents through a channel-scoped directory and supports maximized editing', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(screen.queryByRole('navigation', { name: '频道文档目录' })).toBeNull();
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '显示目录' }));
    const directory = await screen.findByRole('navigation', { name: '频道文档目录' });
    expect(within(directory).getByText('本频道目录')).toBeTruthy();
    expect(within(directory).getByLabelText('1 个频道文档')).toBeTruthy();
    expect(within(directory).getByRole('button', { name: '频道文档' })).toBeTruthy();
    expect(within(directory).getByRole('button', { name: '验证档案' })).toBeTruthy();
    expect(within(directory).getAllByRole('button', { name: /Idea 验证文档/ }).length).toBeGreaterThan(0);
    expect(within(directory).queryByText('其他频道')).toBeNull();

    const directorySearchInput = within(directory).getByRole('textbox', { name: '搜索频道文档' }) as HTMLInputElement;
    await userEvent.type(directorySearchInput, '验证假设');
    const searchResults = within(directory).getByRole('list', { name: '频道文档搜索结果' });
    expect(within(searchResults).getByText('验证假设')).toBeTruthy();
    await userEvent.click(within(searchResults).getByRole('button', { name: /Idea 验证文档/ }));
    await waitFor(() => expect(directorySearchInput.value).toBe(''));

    expect(screen.getByRole('article', { name: 'Idea 验证文档 文档' })).toBeTruthy();
    expect(within(canvasRegion).getByLabelText('文档路径').textContent).toContain('频道文档');
    expect(within(canvasRegion).getByLabelText('文档路径').textContent).toContain('Idea 验证文档');
    expect(within(canvasRegion).getByText(/创建人 销售负责人/)).toBeTruthy();
    expect(within(canvasRegion).getByText(/最后修改 销售负责人/)).toBeTruthy();
    expect(within(canvasRegion).queryByText('channel:channel-sales')).toBeNull();
    const recentDocuments = await within(directory).findByRole('region', { name: '最近访问文档' });
    expect(within(recentDocuments).getByLabelText('1 个最近访问文档')).toBeTruthy();
    expect(within(recentDocuments).getByRole('button', { name: 'Idea 验证文档' })).toBeTruthy();

    const canvasAction = within(canvasRegion).getByRole('region', { name: 'Slack 式文档操作' });
    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const canvasMoreMenu = await within(canvasAction).findByRole('menu', { name: '文档 Slack 更多操作' });
    await userEvent.click(within(canvasMoreMenu).getByRole('menuitem', { name: '固定到频道' }));
    expect(await within(canvasAction).findByText('已固定文档到频道')).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const pinnedCanvasMoreMenu = await within(canvasAction).findByRole('menu', { name: '文档 Slack 更多操作' });
    await userEvent.click(within(pinnedCanvasMoreMenu).getByRole('menuitem', { name: '取消固定' }));
    expect(await within(canvasAction).findByText('已取消固定文档')).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const defaultCanvasMoreMenu = await within(canvasAction).findByRole('menu', { name: '文档 Slack 更多操作' });
    await userEvent.click(within(defaultCanvasMoreMenu).getByRole('menuitem', { name: '设为默认打开' }));
    expect(await within(canvasAction).findByText('已设为频道默认文档')).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const activeDefaultCanvasMoreMenu = await within(canvasAction).findByRole('menu', { name: '文档 Slack 更多操作' });
    await userEvent.click(within(activeDefaultCanvasMoreMenu).getByRole('menuitem', { name: '取消默认打开' }));
    expect(await within(canvasAction).findByText('已取消默认文档')).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const favoriteCanvasMoreMenu = await within(canvasAction).findByRole('menu', { name: '文档 Slack 更多操作' });
    await userEvent.click(within(favoriteCanvasMoreMenu).getByRole('menuitem', { name: '收藏文档' }));
    expect(await within(canvasAction).findByText('已收藏文档')).toBeTruthy();
    const favoriteDocuments = await within(directory).findByRole('region', { name: '收藏文档' });
    expect(within(favoriteDocuments).getByLabelText('1 个收藏文档')).toBeTruthy();
    expect(within(favoriteDocuments).getByRole('button', { name: 'Idea 验证文档' })).toBeTruthy();

    await userEvent.click(within(canvasAction).getByRole('button', { name: '更多' }));
    const activeFavoriteCanvasMoreMenu = await within(canvasAction).findByRole('menu', { name: '文档 Slack 更多操作' });
    await userEvent.click(within(activeFavoriteCanvasMoreMenu).getByRole('menuitem', { name: '取消收藏' }));
    expect(await within(canvasAction).findByText('已取消收藏文档')).toBeTruthy();
    await waitFor(() => expect(within(directory).queryByRole('region', { name: '收藏文档' })).toBeNull());

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '新建文档' }));
    expect(within(canvasRegion).getByRole('tab', { name: '未命名文档' })).toBeTruthy();
    expect(within(directory).getByLabelText('2 个频道文档')).toBeTruthy();
    const recentDocumentsAfterCreate = await within(directory).findByRole('region', { name: '最近访问文档' });
    expect(within(recentDocumentsAfterCreate).getByLabelText('2 个最近访问文档')).toBeTruthy();
    expect(within(recentDocumentsAfterCreate).getByRole('button', { name: '未命名文档' })).toBeTruthy();
    await userEvent.click(within(recentDocumentsAfterCreate).getByRole('button', { name: 'Idea 验证文档' }));
    expect(within(canvasRegion).getByRole('heading', { name: 'Idea 验证文档' })).toBeTruthy();
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '关闭文档：未命名文档' }));
    expect(within(canvasRegion).queryByRole('tab', { name: '未命名文档' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '最大化文档' }));
    const maximizedDocument = await screen.findByRole('region', { name: '文档最大化' });
    expect(within(maximizedDocument).getByRole('textbox', { name: '文档标题' })).toBeTruthy();
    expect(maximizedDocument.querySelector('.slack-canvas-maximized-block')).toBeTruthy();
    expect(maximizedDocument.querySelector('.slack-canvas-block-shell.maximized')).toBeNull();

    // 最大化路径同样支持右栏协作入口：互斥单开、点已开入口关闭、Esc 收起。
    await userEvent.click(within(maximizedDocument).getByRole('button', { name: '打开文档评论' }));
    const maximizedCollaborationPanel = await within(maximizedDocument).findByRole('complementary', {
      name: '文档协作栏',
    });
    expect(await within(maximizedCollaborationPanel).findByRole('region', { name: 'Idea 验证文档 文档评论' })).toBeTruthy();
    await userEvent.click(within(maximizedDocument).getByRole('button', { name: '打开版本历史' }));
    expect(await within(maximizedCollaborationPanel).findByRole('region', { name: 'Idea 验证文档 版本历史' })).toBeTruthy();
    expect(within(maximizedCollaborationPanel).queryByRole('region', { name: 'Idea 验证文档 文档评论' })).toBeNull();
    await userEvent.click(within(maximizedDocument).getByRole('button', { name: '收起版本历史' }));
    expect(within(maximizedDocument).queryByRole('complementary', { name: '文档协作栏' })).toBeNull();
    await userEvent.click(within(maximizedDocument).getByRole('button', { name: '打开文档评论' }));
    expect(await within(maximizedDocument).findByRole('complementary', { name: '文档协作栏' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(within(maximizedDocument).queryByRole('complementary', { name: '文档协作栏' })).toBeNull(),
    );

    await userEvent.click(within(maximizedDocument).getByRole('button', { name: '退出最大化' }));
    expect(screen.queryByRole('region', { name: '文档最大化' })).toBeNull();
  }, 15000);

  it('opens the channel default document before the first document in the directory', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const firstCanvas = snapshot.channelCanvases.find((canvas) => canvas.channelId === 'channel-sales');
    if (!firstCanvas) {
      throw new Error('Expected a sales channel canvas fixture.');
    }
    const defaultCanvas = {
      ...firstCanvas,
      id: 'canvas-sales-default-brief',
      sourceRefs: [...firstCanvas.sourceRefs, getChannelDefaultCanvasSourceRef('channel-sales')],
      title: '预算默认文档',
    };
    const defaultBlocks = snapshot.channelCanvasBlocks
      .filter((block) => block.canvasId === firstCanvas.id)
      .map((block) => ({
        ...block,
        canvasId: defaultCanvas.id,
        id: `${block.id}-default`,
        title: `默认${block.title}`,
      }));

    await renderChannelSuiteShell({
      channelCanvasBlocks: [...snapshot.channelCanvasBlocks, ...defaultBlocks],
      channelCanvases: [...snapshot.channelCanvases, defaultCanvas],
      uiState: { activeChannelTab: 'canvas' },
    });

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(within(canvasRegion).getByRole('heading', { name: '预算默认文档' })).toBeTruthy();
    expect(within(canvasRegion).queryByRole('heading', { name: 'Idea 验证文档' })).toBeNull();
  });

  it('creates a channel document from the compact template center', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '模板' }));
    const templateCenter = await within(canvasRegion).findByRole('dialog', { name: '文档模板中心' });
    expect(within(templateCenter).getByText('模板只初始化当前频道文档，权限、导出和后续治理仍沿用频道 Canvas 设置。')).toBeTruthy();
    expect(within(templateCenter).queryByRole('button', { name: '使用模板：项目业务需求文档' })).toBeNull();

    await userEvent.click(within(templateCenter).getByRole('button', { name: '使用模板：机会 Brief' }));
    expect(await within(canvasRegion).findByText('已从模板创建文档')).toBeTruthy();
    expect(within(canvasRegion).getByRole('heading', { name: '机会 Brief' })).toBeTruthy();
    expect(await within(canvasRegion).findByRole('group', { name: '文档块：机会摘要' })).toBeTruthy();
    expect(await within(canvasRegion).findByRole('group', { name: '文档块：证据与缺口' })).toBeTruthy();
    expect(await within(canvasRegion).findByRole('group', { name: '文档块：验证计划' })).toBeTruthy();
    const directory = await screen.findByRole('navigation', { name: '频道文档目录' });
    expect(within(directory).getByLabelText('2 个频道文档')).toBeTruthy();
  });

  it('organizes the current document into a nested directory from the document toolbar', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '显示目录' }));
    const directory = await screen.findByRole('navigation', { name: '频道文档目录' });

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '整理目录' }));

    const dialog = await screen.findByRole('dialog', { name: '整理文档目录：Idea 验证文档' });
    expect(within(dialog).getByRole('textbox', { name: '新建子目录名称' })).toBeTruthy();
    expect(within(dialog).getByRole('radio', { name: '选择目录：频道文档 / 验证档案' })).toBeTruthy();

    await userEvent.type(within(dialog).getByRole('textbox', { name: '新建子目录名称' }), '预算会材料');
    await userEvent.click(within(dialog).getByRole('button', { name: '移动当前文档' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: '整理文档目录：Idea 验证文档' })).toBeNull();
      expect(within(canvasRegion).getByLabelText('文档路径').textContent).toContain('预算会材料');
      expect(within(directory).getByRole('button', { name: '预算会材料' })).toBeTruthy();
    });
  });

  it('creates, exports, copies, and deletes channel documents from the document toolbar', async () => {
    const createObjectUrl = vi.fn((blob: Blob) => `blob:${blob.type || 'channel-document-export'}`);
    const revokeObjectUrl = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: createObjectUrl,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: revokeObjectUrl,
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '新建文档' }));
    expect(await within(canvasRegion).findByRole('article', { name: '未命名文档 文档' })).toBeTruthy();
    expect(within(canvasRegion).getByRole('tab', { name: '未命名文档' })).toBeTruthy();

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    const documentMenu = await within(canvasRegion).findByRole('menu', { name: '文档更多操作菜单' });
    await userEvent.click(within(documentMenu).getByRole('menuitem', { name: '导出为 Markdown' }));
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '导出为 DOCX' }));
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '导出为 PDF' }));
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '导出为长图' }));

    await waitFor(() => {
      expect(
        createObjectUrl.mock.calls
          .map(([blob]) => (blob as Blob).type)
          .sort(),
      ).toEqual([
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        // jsdom 无法运行 html2canvas，长图导出回退 SVG 文本快照。
        'image/svg+xml',
        'text/markdown;charset=utf-8',
      ]);
      expect(revokeObjectUrl).toHaveBeenCalledTimes(4);
      // 四种导出里 DOCX/PDF 生成较重，慢容器满并发下需要更久才落齐，放宽 waitFor 窗口。
    }, { timeout: 15000 });

    // 每次导出都记 channel_canvas.exported 审计并带 format metadata。
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action?: string; metadata?: { format?: string } }>;
      };
      const exportedFormats = (saved.auditEvents ?? [])
        .filter((event) => event.action === 'channel_canvas.exported')
        .map((event) => event.metadata?.format)
        .sort();
      expect(exportedFormats).toEqual(['docx', 'image', 'markdown', 'pdf']);
    });

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '复制文档' }));
    expect(await within(canvasRegion).findByRole('article', { name: '未命名文档 副本 文档' })).toBeTruthy();
    expect(within(canvasRegion).getByRole('textbox', { name: '编辑块：无标题块' })).toBeTruthy();

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '删除文档' }));
    const cancelDialog = await screen.findByRole('dialog', { name: '确认删除文档：未命名文档 副本' });
    await userEvent.click(within(cancelDialog).getByRole('button', { name: '取消' }));
    expect(within(canvasRegion).getByRole('article', { name: '未命名文档 副本 文档' })).toBeTruthy();

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '删除文档' }));
    const confirmDialog = await screen.findByRole('dialog', { name: '确认删除文档：未命名文档 副本' });
    await userEvent.click(within(confirmDialog).getByRole('button', { name: '确认删除' }));
    expect(within(canvasRegion).queryByRole('article', { name: '未命名文档 副本 文档' })).toBeNull();
  });

  it('shows a channel-scoped List directory and keeps secondary actions inside the more menu', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /Lists/ }));

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect(screen.queryByRole('navigation', { name: '频道 List 目录' })).toBeNull();
    await userEvent.click(within(listsRegion).getByRole('button', { name: '显示目录' }));
    const directory = await screen.findByRole('navigation', { name: '频道 List 目录' });

    expect(within(directory).getByText('本频道目录')).toBeTruthy();
    expect(within(directory).getByRole('button', { name: '频道清单' })).toBeTruthy();
    expect(within(directory).getByRole('button', { name: '实验跟踪' })).toBeTruthy();
    expect(within(directory).getByRole('button', { name: '项目任务表' })).toBeTruthy();
    expect(within(listsRegion).getByLabelText('List 路径').textContent).toContain('频道清单');
    expect(within(listsRegion).getByLabelText('List 路径').textContent).toContain('项目任务表');
    expect(within(listsRegion).getByText(/创建人 销售负责人/)).toBeTruthy();
    expect(within(listsRegion).getByText(/最后修改 销售负责人/)).toBeTruthy();

    await userEvent.click(within(listsRegion).getByRole('button', { name: 'List 更多操作' }));
    const moreMenu = await within(listsRegion).findByRole('menu', { name: 'List 更多操作菜单' });
    expect(within(moreMenu).getByRole('menuitem', { name: '导出为 XLSX' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '导出为 XLS' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '版本历史' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '权限设置' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '整理目录' })).toBeTruthy();
  });

  it('organizes the current List into a nested directory from the more menu', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /Lists/ }));

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    await userEvent.click(within(listsRegion).getByRole('button', { name: '显示目录' }));
    const directory = await screen.findByRole('navigation', { name: '频道 List 目录' });

    await userEvent.click(within(listsRegion).getByRole('button', { name: 'List 更多操作' }));
    await userEvent.click(within(listsRegion).getByRole('menuitem', { name: '整理目录' }));

    const dialog = await screen.findByRole('dialog', { name: '整理 List 目录：项目任务表' });
    expect(within(dialog).getByRole('textbox', { name: '新建 List 子目录名称' })).toBeTruthy();
    expect(within(dialog).getByRole('radio', { name: '选择目录：频道清单 / 实验跟踪' })).toBeTruthy();

    await userEvent.type(within(dialog).getByRole('textbox', { name: '新建 List 子目录名称' }), '预算会跟进');
    await userEvent.click(within(dialog).getByRole('button', { name: '移动当前 List' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: '整理 List 目录：项目任务表' })).toBeNull();
      expect(within(listsRegion).getByLabelText('List 路径').textContent).toContain('预算会跟进');
      expect(within(directory).getByRole('button', { name: '预算会跟进' })).toBeTruthy();
    });
  });

  it('saves, compares, and restores channel document history versions', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const assumptionBlock = within(canvasRegion).getByRole('textbox', { name: '编辑块：验证假设' });
    await userEvent.clear(assumptionBlock);
    await userEvent.type(assumptionBlock, '历史版本：先验证预算委员会复述材料。');

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '保存当前版本' }));

    await userEvent.clear(assumptionBlock);
    await userEvent.type(assumptionBlock, '当前版本：增加销售负责人确认口径。');

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '版本历史' }));

    const versionRail = await screen.findByRole('region', { name: 'Idea 验证文档 版本历史' });
    expect(within(versionRail).getByRole('button', { name: '查看版本：版本 1' })).toBeTruthy();
    await userEvent.click(within(versionRail).getByRole('button', { name: '在对话框中对比' }));

    const versionDialog = await screen.findByRole('dialog', { name: 'Idea 验证文档 版本历史' });
    expect(within(versionDialog).getByRole('button', { name: '查看版本：版本 1' })).toBeTruthy();
    expect(within(versionDialog).getByText('历史版本：先验证预算委员会复述材料。')).toBeTruthy();

    await userEvent.click(within(versionDialog).getByRole('button', { name: '对比版本：版本 1' }));
    const compareRegion = within(versionDialog).getByRole('region', { name: '版本 1 与当前版本对比' });
    expect(within(compareRegion).getByRole('heading', { name: '历史版本' })).toBeTruthy();
    expect(within(compareRegion).getByRole('heading', { name: '当前版本' })).toBeTruthy();
    expect(compareRegion.textContent).toContain('当前版本：增加销售负责人确认口径。');

    await userEvent.click(within(versionDialog).getByRole('button', { name: '恢复此版本：版本 1' }));
    expect(assumptionBlock.textContent).toBe('历史版本：先验证预算委员会复述材料。');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvases?: Array<{
          sourceRefs?: string[];
          title?: string;
          versionSnapshots?: Array<{ label?: string }>;
        }>;
        channelCanvasBlocks?: Array<{ body?: string; title?: string }>;
      };
      const savedCanvas = saved.channelCanvases?.find((canvas) => canvas.title === 'Idea 验证文档');
      expect(savedCanvas?.versionSnapshots?.some((version) => version.label === '版本 1')).toBe(true);
      expect(savedCanvas?.sourceRefs?.some((ref) => ref.startsWith('canvas-version:'))).toBe(false);
      expect(
        saved.channelCanvasBlocks?.some(
          (block) => block.title === '验证假设' && block.body === '历史版本：先验证预算委员会复述材料。',
        ),
      ).toBe(true);
    });
  });

  it('compares two checked document history versions from the version list', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const assumptionBlock = within(canvasRegion).getByRole('textbox', { name: '编辑块：验证假设' });
    await userEvent.clear(assumptionBlock);
    await userEvent.type(assumptionBlock, '共同开头。旧口径。删除动作。共同中段。共同结尾。');

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '保存当前版本' }));

    await userEvent.clear(assumptionBlock);
    await userEvent.type(assumptionBlock, '共同开头。新口径。共同中段。新增动作。共同结尾。');

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '保存当前版本' }));

    await userEvent.clear(assumptionBlock);
    await userEvent.type(assumptionBlock, '当前版本：准备进入下一轮验证。');

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '文档更多操作' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '版本历史' }));

    const versionRail = await screen.findByRole('region', { name: 'Idea 验证文档 版本历史' });
    await userEvent.click(within(versionRail).getByRole('button', { name: '在对话框中对比' }));

    const versionDialog = await screen.findByRole('dialog', { name: 'Idea 验证文档 版本历史' });
    await userEvent.click(within(versionDialog).getByRole('checkbox', { name: '选择对比版本：版本 1' }));
    await userEvent.click(within(versionDialog).getByRole('checkbox', { name: '选择对比版本：版本 2' }));

    const checkedCompareRegion = within(versionDialog).getByRole('region', { name: '版本 1 与版本 2 对比' });
    expect(within(checkedCompareRegion).getByText('版本 1')).toBeTruthy();
    expect(within(checkedCompareRegion).getByText('版本 2')).toBeTruthy();
    expect(checkedCompareRegion.querySelector('.slack-canvas-version-diff-modified')?.textContent).toContain('旧口径');
    expect(
      Array.from(checkedCompareRegion.querySelectorAll('.slack-canvas-version-diff-modified')).some((node) =>
        node.textContent?.includes('新口径'),
      ),
    ).toBe(true);
    const deletedDifference = checkedCompareRegion.querySelector('.slack-canvas-version-diff-deleted');
    expect(deletedDifference?.textContent).toContain('删除动作');
    expect(deletedDifference?.classList.contains('slack-canvas-version-diff-deleted')).toBe(true);
    expect(checkedCompareRegion.querySelector('.slack-canvas-version-diff-added')?.textContent).toContain('新增动作');
    expect(within(checkedCompareRegion).queryByText('当前版本：准备进入下一轮验证。')).toBeNull();
  });

  it('keeps the document centered at standard width and switches to extra wide for table editing', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const channelWorkspace = canvasRegion.closest('.channel-workspace');
    const layout = canvasRegion.querySelector('.slack-canvas-library-layout');
    const editorPanel = canvasRegion.querySelector('.slack-canvas-editor-panel');
    const document = screen.getByRole('article', { name: 'Idea 验证文档 文档' });

    expect(channelWorkspace?.classList.contains('tool-fullscreen')).toBe(true);
    expect(screen.queryByRole('complementary', { name: '频道上下文' })).toBeNull();
    expect(layout?.classList.contains('document-focused')).toBe(true);
    expect(editorPanel?.classList.contains('document-focused')).toBe(true);
    expect(document.classList.contains('width-standard')).toBe(true);

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '切换文档宽度' }));
    expect(document.classList.contains('width-wide')).toBe(true);

    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const tableCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 1 列',
    });
    await userEvent.click(tableCell);

    const tableEditor = tableCell.closest('.slack-canvas-table-editor');
    const toolbar = within(canvasRegion).getByRole('toolbar', { name: '表格工具：表格' });
    expect(tableEditor?.classList.contains('responsive')).toBe(true);
    expect(toolbar.classList.contains('responsive')).toBe(true);
    expect(toolbar.querySelector('.slack-canvas-table-selection-summary')).toBeNull();
  });

  it('shows a right-side document discussion with default AI and inviteable collaborators', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const documentDiscussion = await openDocumentDiscussionPanel(canvasRegion);
    expect(within(documentDiscussion).getAllByText('通用 AI').length).toBeGreaterThan(0);
    expect(within(documentDiscussion).getByText('围绕当前文档讨论、分工和协作。')).toBeTruthy();

    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '拉入成员' }));
    const memberMenu = within(documentDiscussion).getByRole('menu', { name: '可加入文档讨论的成员' });
    const documentDiscussionPopoverLayer = documentDiscussion.querySelector(
      '.slack-canvas-document-discussion-popover-layer',
    );
    expect(documentDiscussionPopoverLayer).toBeTruthy();
    expect(documentDiscussionPopoverLayer?.contains(memberMenu)).toBe(true);
    await userEvent.click(within(memberMenu).getByRole('menuitem', { name: '销售负责人' }));
    expect(within(documentDiscussion).getByText('销售负责人')).toBeTruthy();

    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '拉入 AI Agent' }));
    const agentMenu = within(documentDiscussion).getByRole('menu', { name: '可加入文档讨论的 AI' });
    await userEvent.click(within(agentMenu).getByRole('menuitem', { name: '架构师 Agent' }));
    expect(within(documentDiscussion).getByText('架构师 Agent')).toBeTruthy();

    const discussionInput = within(documentDiscussion).getByRole('textbox', { name: '在文档讨论区发言' });
    await userEvent.type(discussionInput, '架构师先检查系统边界，销售负责人补充预算委员会口径');
    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '发送讨论消息' }));
    expect(within(documentDiscussion).getByText('架构师先检查系统边界，销售负责人补充预算委员会口径')).toBeTruthy();
  });

  it('lets invited document discussion agents reply from shared context and write results into the document', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const documentDiscussion = await openDocumentDiscussionPanel(canvasRegion);

    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '拉入 AI Agent' }));
    const agentMenu = within(documentDiscussion).getByRole('menu', { name: '可加入文档讨论的 AI' });
    await userEvent.click(within(agentMenu).getByRole('menuitem', { name: '架构师 Agent' }));

    const discussionInput = within(documentDiscussion).getByRole('textbox', { name: '在文档讨论区发言' });
    await userEvent.type(discussionInput, '请基于当前文档补充系统边界和依赖风险');
    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '发送讨论消息' }));

    expect(within(documentDiscussion).getAllByText(/已读取当前文档 2 个内容块/).length).toBeGreaterThan(0);
    expect(within(documentDiscussion).getByText(/系统边界、依赖、集成风险/)).toBeTruthy();

    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '写入文档：架构师 Agent' }));

    const documentArticle = within(canvasRegion).getByRole('article', { name: 'Idea 验证文档 文档' });
    expect(await within(documentArticle).findByDisplayValue('架构师 Agent 讨论产出')).toBeTruthy();
    const appendedBlock = await within(documentArticle).findByRole('group', {
      name: '文档块：架构师 Agent 讨论产出',
    });
    expect(
      within(appendedBlock).getByRole('textbox', { name: '编辑块：架构师 Agent 讨论产出' }).textContent,
    ).toMatch(/请基于当前文档补充系统边界和依赖风险/);
    expect(within(documentDiscussion).getByText('已写入文档')).toBeTruthy();
  });

  it('confirms document discussion agent action packets from the inline hitl card with receipts and audit', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const documentDiscussion = await openDocumentDiscussionPanel(canvasRegion);

    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '拉入 AI Agent' }));
    const agentMenu = within(documentDiscussion).getByRole('menu', { name: '可加入文档讨论的 AI' });
    await userEvent.click(within(agentMenu).getByRole('menuitem', { name: '架构师 Agent' }));

    const discussionInput = within(documentDiscussion).getByRole('textbox', { name: '在文档讨论区发言' });
    await userEvent.type(discussionInput, '请把当前风险拆成后续动作并准备跨系统协作');
    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '发送讨论消息' }));

    const packetCard = within(documentDiscussion).getByRole('region', { name: '行动包草案：架构师 Agent' });
    expect(within(packetCard).getByText('行动包草案')).toBeTruthy();
    expect(within(packetCard).getByText('需人工确认')).toBeTruthy();
    expect(within(packetCard).getByText('权限披露：Agent 仅有草案权 · 写入需你确认 · 全程审计')).toBeTruthy();
    expect(within(packetCard).getByText('新建 List 条目')).toBeTruthy();
    expect(within(packetCard).getByText('提议机会')).toBeTruthy();
    expect(within(packetCard).getByText('查询 OntoCore')).toBeTruthy();
    expect(within(packetCard).getByText('交接 DeliveryHub')).toBeTruthy();
    expect(within(packetCard).getByText('只读 · 无需确认')).toBeTruthy();

    // 默认全选：需确认 3 项（查询 OntoCore 为只读，不算入需确认项）
    expect(within(packetCard).getByRole('button', { name: '确认执行 3 项' })).toBeTruthy();

    // 逐项勾选：取消「交接 DeliveryHub」后确认，其余三项执行 → 部分执行
    await userEvent.click(within(packetCard).getByRole('checkbox', { name: '选择动作：交接 DeliveryHub' }));
    await userEvent.click(within(packetCard).getByRole('button', { name: '确认执行 2 项' }));

    expect(within(packetCard).getByText('部分执行')).toBeTruthy();
    expect(within(packetCard).queryByRole('button', { name: /确认执行/ })).toBeNull();
    expect(within(packetCard).queryByRole('checkbox')).toBeNull();
    const receipts = within(packetCard).getByRole('group', { name: '执行回执：架构师 Agent' });
    expect(within(receipts).getByText('已创建 List 条目：架构师 Agent 后续动作')).toBeTruthy();
    // propose_opportunity 接真实下游：落 opportunities 表，回执带机会标题
    expect(within(receipts).getByText('已提议机会：Idea 验证文档 · 架构师 Agent 机会提案')).toBeTruthy();
    // query_ontocore 只读：mock 模式无解析器 → 优雅降级「未接入」，不阻塞确认
    expect(within(receipts).getByText('OntoCore 未接入，已记录只读查询意图')).toBeTruthy();
    expect(within(receipts).getAllByText(/回执 /).length).toBe(3);
    expect(screen.queryByRole('dialog', { name: /确认跨系统动作/ })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action?: string; summary?: string }>;
        channelCanvases?: Array<{
          discussionMessages?: Array<{
            actionPacket?: { receipts?: Array<{ receiptId?: string }>; status?: string };
          }>;
          title?: string;
        }>;
        channelListItems?: Array<{ sourceRefs?: string[]; title?: string }>;
        opportunities?: Array<{ evidenceRefs?: string[]; status?: string; title?: string }>;
      };
      expect(
        saved.channelListItems?.some(
          (item) =>
            item.title === '架构师 Agent 后续动作' && item.sourceRefs?.includes('agent:document-agent-architect'),
        ),
      ).toBe(true);
      const activeCanvas = saved.channelCanvases?.find((canvas) => canvas.title === 'Idea 验证文档');
      expect(
        activeCanvas?.discussionMessages?.some(
          (message) =>
            message.actionPacket?.status === 'partially_executed' && message.actionPacket?.receipts?.length === 3,
        ),
      ).toBe(true);
      // propose_opportunity 真实落 opportunities 表，带 agent 来源标记
      expect(
        saved.opportunities?.some(
          (opportunity) =>
            opportunity.title === 'Idea 验证文档 · 架构师 Agent 机会提案' &&
            opportunity.evidenceRefs?.includes('agent:document-agent-architect'),
        ),
      ).toBe(true);
      expect(
        saved.auditEvents?.some(
          (event) =>
            event.action === 'channel_canvas.action_packet_confirmed' && event.summary?.includes('架构师 Agent'),
        ),
      ).toBe(true);
    });
  }, 15000);

  it('rejects a document discussion action packet without executing any action', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const documentDiscussion = await openDocumentDiscussionPanel(canvasRegion);

    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '拉入 AI Agent' }));
    const agentMenu = within(documentDiscussion).getByRole('menu', { name: '可加入文档讨论的 AI' });
    await userEvent.click(within(agentMenu).getByRole('menuitem', { name: '架构师 Agent' }));

    const discussionInput = within(documentDiscussion).getByRole('textbox', { name: '在文档讨论区发言' });
    await userEvent.type(discussionInput, '先不要执行任何跨系统动作');
    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '发送讨论消息' }));

    const packetCard = within(documentDiscussion).getByRole('region', { name: '行动包草案：架构师 Agent' });
    await userEvent.click(within(packetCard).getByRole('button', { name: '拒绝' }));

    expect(within(packetCard).getByText('已拒绝')).toBeTruthy();
    expect(within(packetCard).queryByRole('button', { name: /确认执行/ })).toBeNull();
    expect(within(packetCard).queryByRole('group', { name: '执行回执：架构师 Agent' })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action?: string; summary?: string }>;
        channelCanvases?: Array<{
          discussionMessages?: Array<{ actionPacket?: { status?: string } }>;
          title?: string;
        }>;
        channelListItems?: Array<{ title?: string }>;
      };
      expect(saved.channelListItems?.some((item) => item.title === '架构师 Agent 后续动作')).toBe(false);
      const activeCanvas = saved.channelCanvases?.find((canvas) => canvas.title === 'Idea 验证文档');
      expect(
        activeCanvas?.discussionMessages?.some((message) => message.actionPacket?.status === 'rejected'),
      ).toBe(true);
      expect(
        saved.auditEvents?.some(
          (event) =>
            event.action === 'channel_canvas.action_packet_rejected' && event.summary?.includes('架构师 Agent'),
        ),
      ).toBe(true);
    });
  });

  it('keeps workflow template gallery out of the channel discussion surface', async () => {
    await renderChannelSuiteApp();

    expect(screen.queryByRole('region', { name: 'SignalHub 工作流模板' })).toBeNull();
    expect(screen.queryByRole('heading', { name: '工作流模板' })).toBeNull();
    expect(await screen.findByRole('button', { name: '打开工作流程构建器' })).toBeTruthy();
  });

  it('creates Huddle meeting notes and turns confirmed actions into List items without default opportunity drafts', async () => {
    await renderChannelSuiteApp();

    expect(screen.queryByRole('region', { name: 'Huddle 会议记录' })).toBeNull();
    await openWorkspaceFromRailMore('抱团');

    const huddleRegion = await screen.findByRole('region', { name: 'Huddle 会议记录' });
    expect(within(huddleRegion).getByRole('heading', { name: '会议记录' })).toBeTruthy();

    await userEvent.click(within(huddleRegion).getByRole('button', { name: '生成会议记录' }));

    expect(within(huddleRegion).getByRole('heading', { name: '客户 ROI 对齐会' })).toBeTruthy();
    expect(within(huddleRegion).getByText('参会人：销售负责人、客户成功、通用 AI')).toBeTruthy();
    expect(
      within(huddleRegion).getByText('AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。'),
    ).toBeTruthy();
    expect(within(huddleRegion).getByRole('tab', { name: /跟进/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(huddleRegion).getByText('补充 ROI 决策人反对证据，并标注负责人和截止时间。')).toBeTruthy();
    expect(within(huddleRegion).getByText('补充 ROI 决策人反对证据')).toBeTruthy();
    expect(within(huddleRegion).getByText('预算委员会可能需要行业同类案例。')).toBeTruthy();
    await userEvent.click(within(huddleRegion).getByRole('tab', { name: /决策/ }));
    expect(within(huddleRegion).getByText('明确 ROI 材料的目标听众和审批阻塞点。')).toBeTruthy();
    expect(within(huddleRegion).queryByRole('button', { name: '确认生成机会草稿' })).toBeNull();

    await userEvent.click(within(huddleRegion).getByRole('button', { name: '把行动建议生成 List 项' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action?: string; targetType?: string }>;
        channelHuddleNotes?: Array<{
          generatedListItemIds?: string[];
          generatedOpportunityIds?: string[];
          title?: string;
        }>;
        channelListItems?: ChannelListItem[];
        opportunities?: Array<{ evidenceRefs?: string[]; sourceRefs?: Array<{ id?: string; type?: string }>; title?: string }>;
      };
      const note = saved.channelHuddleNotes?.find((item) => item.title === '客户 ROI 对齐会');
      expect(note?.generatedListItemIds?.length).toBeGreaterThan(0);
      expect(note?.generatedOpportunityIds?.length).toBe(0);
      expect(saved.channelListItems?.some((item) => item.title === '补充 ROI 决策人反对证据，并标注负责人和截止时间。')).toBe(
        true,
      );
      expect(saved.opportunities?.some((opportunity) => opportunity.title === '预算委员会行业案例机会')).not.toBe(true);
      expect(saved.auditEvents?.some((event) => event.action === 'huddle.notes_created')).toBe(true);
      expect(saved.auditEvents?.some((event) => event.action === 'huddle.list_item_generated')).toBe(true);
      expect(saved.auditEvents?.some((event) => event.action === 'huddle.opportunity_draft_created')).not.toBe(true);
    });
  });

  it('inserts a Huddle follow-up draft into the channel discussion composer', async () => {
    await renderChannelSuiteApp();

    await openWorkspaceFromRailMore('抱团');
    const huddleRegion = await screen.findByRole('region', { name: 'Huddle 会议记录' });

    await userEvent.click(within(huddleRegion).getByRole('button', { name: '生成会议记录' }));
    await userEvent.click(within(huddleRegion).getByRole('button', { name: '生成跟进草稿' }));
    await userEvent.click(await within(huddleRegion).findByRole('button', { name: '插入频道输入框' }));

    expect(await screen.findByRole('region', { name: '频道讨论' })).toBeTruthy();
    const sourcePreview = await screen.findByRole('note', { name: '频道草稿来源' });
    expect(within(sourcePreview).getByText('跟进草稿：客户 ROI 对齐会')).toBeTruthy();
    expect(within(sourcePreview).getByText('引用 5 个来源')).toBeTruthy();
    const composer = await screen.findByRole('textbox', { name: '频道消息输入' });
    expect(composer.textContent).toContain('本次 Huddle：AI 总结：本次 Huddle 聚焦 ROI 材料口径');
    expect(composer.textContent).toContain('下一步：补充 ROI 决策人反对证据，并标注负责人和截止时间。');

    await userEvent.click(within(sourcePreview).getByRole('button', { name: '移除草稿来源' }));

    expect(screen.queryByRole('note', { name: '频道草稿来源' })).toBeNull();
    expect(composer.textContent).toContain('下一步：补充 ROI 决策人反对证据，并标注负责人和截止时间。');
  });

  it('creates an external collaboration channel and shows sharing governance summaries', async () => {
    await renderChannelSuiteShell();

    await userEvent.click(screen.getByRole('button', { name: '频道管理' }));
    const managementWorkspace = await screen.findByRole('region', { name: '频道管理工作台' });

    await userEvent.click(within(managementWorkspace).getByRole('button', { name: '外部协作频道' }));
    await userEvent.type(within(managementWorkspace).getByRole('textbox', { name: '频道名称' }), '外部客户共创');
    await userEvent.type(
      within(managementWorkspace).getByRole('textbox', { name: '外部组织标识' }),
      'customer:acme',
    );
    await userEvent.click(within(managementWorkspace).getByRole('button', { name: /创建并打开/ }));

    expect(await screen.findByRole('heading', { name: '外部客户共创' })).toBeTruthy();

    await openWorkspaceFromRailMore('设置');
    const sharingSummary = await screen.findByRole('region', { name: '共享权限摘要' });
    expect(within(sharingSummary).getByText('外部协作频道 1 个')).toBeTruthy();
    expect(within(sharingSummary).getByText('文档共享 10 个频道内可见')).toBeTruthy();
    expect(within(sharingSummary).getByText('Lists 共享 3 个频道内可见')).toBeTruthy();
    expect(within(sharingSummary).getByText('跨频道证据审批 需要来源频道和目标频道管理员确认')).toBeTruthy();
    expect(within(sharingSummary).getByText('外部数据保留 1/1 已绑定')).toBeTruthy();
    expect(within(sharingSummary).getByText('外部导出 显式共享文档/List + 审计导出')).toBeTruthy();
    expect(within(sharingSummary).getByText('敏感信息提示 metadata-only / encrypted room')).toBeTruthy();
    expect(within(sharingSummary).getByText('retention-external-metadata-only')).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action?: string; targetId?: string }>;
        channels?: Array<{
          aiMemoryMode?: string;
          externalOrgRefs?: string[];
          name?: string;
          retentionPolicyId?: string;
          roomMode?: string;
          templateKind?: string;
          visibility?: string;
        }>;
      };
      expect(saved.channels?.find((channel) => channel.name === '外部客户共创')).toMatchObject({
        aiMemoryMode: 'metadata_only',
        externalOrgRefs: ['customer:acme'],
        retentionPolicyId: 'retention-external-metadata-only',
        roomMode: 'encrypted_metadata_only',
        templateKind: 'external_customer_feedback',
        visibility: 'external',
      });
      const createdChannel = saved.channels?.find((channel) => channel.name === '外部客户共创');
      expect(saved.auditEvents?.[0]).toMatchObject({
        action: 'channel.external_collaboration_created',
        targetId: expect.stringMatching(/^channel-external-/),
      });
      expect(createdChannel).toBeTruthy();
    });
  });

  it('shows context and agent governance audit fields in settings and operations panels', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const requiredAuditActions: AuditEvent['action'][] = [
      'context_topic.created',
      'context_topic.subscription_added',
      'context_signal.received',
      'context_signal.linked',
      'context_snapshot.created',
      'agent.invoked',
      'agent.output.evaluated',
      'agent.improvement_suggested',
      'agent.recommended',
      'agent.evolution_signal.sent',
      'personal_agent.draft_created',
      'personal_agent.test_run',
      'personal_agent.submitted',
      'personal_agent.external_receipt_received',
    ];
    const governanceAuditEvents: AuditEvent[] = requiredAuditActions.map((action, index) => ({
      id: `audit-context-agent-${index}`,
      action,
      actor: index === 0 ? 'context-admin' : 'agent-operator',
      channelId: 'channel-sales',
      createdAt: `2026-05-24T08:${String(index).padStart(2, '0')}:00.000Z`,
      metadata: {
        contractVersion: 'signalhub.context-agent-audit.v1',
        index,
      },
      permissionScope: ['channel:channel-sales', 'agent:budget-roi'],
      result: index === 0 ? 'succeeded' : 'recorded',
      sessionId: 'session-agent-governance',
      sourceRefs: ['channel:channel-sales', 'context-topic:budget-roi'],
      summary: `审计事件 ${action}`,
      targetId: `target-${index}`,
      targetType: index === 0 ? 'ContextTopic' : 'AgentInvocation',
      timestamp: `2026-05-24T08:${String(index).padStart(2, '0')}:00.000Z`,
    }));

    await renderCognitiveOsApp({
      auditEvents: governanceAuditEvents,
      uiState: {
        ...snapshot.uiState,
        activeView: 'settings',
      },
    });

    const auditRegion = await screen.findByRole('region', { name: '外部与跨频道审计' });
    for (const action of requiredAuditActions) {
      expect(within(auditRegion).getAllByText(action).length).toBeGreaterThan(0);
    }
    [
      'eventType',
      'actor',
      'targetId',
      'targetType',
      'channelId',
      'permissionScope',
      'sourceRefs',
      'timestamp',
      'sessionId',
      'result',
      'metadata',
    ].forEach((fieldLabel) => {
      expect(within(auditRegion).getAllByText(fieldLabel).length).toBeGreaterThan(0);
    });
    expect(within(auditRegion).getByText('context-admin')).toBeTruthy();
    expect(within(auditRegion).getAllByText('channel:channel-sales, agent:budget-roi').length).toBeGreaterThan(0);
    expect(within(auditRegion).getAllByText('channel:channel-sales, context-topic:budget-roi').length).toBeGreaterThan(0);
    expect(within(auditRegion).getAllByText(/contractVersion/).length).toBeGreaterThan(0);

    await userEvent.click(screen.getByRole('button', { name: '打开后台运营' }));
    const operationsAuditPanel = await screen.findByRole('region', { name: '治理与审计追踪' });
    expect(within(operationsAuditPanel).getAllByText('context_topic.created').length).toBeGreaterThan(0);
    expect(within(operationsAuditPanel).getAllByText('agent.invoked').length).toBeGreaterThan(0);
    expect(within(operationsAuditPanel).getAllByText('session-agent-governance').length).toBeGreaterThan(0);
    expect(within(operationsAuditPanel).getAllByText('recorded').length).toBeGreaterThan(0);
    expect(within(operationsAuditPanel).getAllByText(/signalhub.context-agent-audit.v1/).length).toBeGreaterThan(0);
  });

  it('shows explicit document and List sharing governance inside external collaboration channels', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    await renderChannelSuiteShell({
      channels: snapshot.channels.map((channel) =>
        channel.id === 'channel-sales'
          ? {
              ...channel,
              aiMemoryMode: 'metadata_only',
              externalOrgRefs: ['customer:acme'],
              roomMode: 'encrypted_metadata_only',
              visibility: 'external',
            }
          : channel,
      ),
    });

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const canvasAction = within(canvasRegion).getByRole('region', { name: 'Slack 式文档操作' });
    await userEvent.click(within(canvasAction).getByRole('button', { name: '分享文档' }));
    const documentGovernance = await within(canvasRegion).findByRole('region', { name: '文档共享治理' });
    expect(within(documentGovernance).getByText('外部协作频道')).toBeTruthy();
    expect(within(documentGovernance).getByText('customer:acme')).toBeTruthy();
    expect(within(documentGovernance).getByText('metadata_only')).toBeTruthy();
    expect(within(documentGovernance).getByRole('button', { name: '共享文档' })).toBeTruthy();
    expect(within(documentGovernance).getByText('共享前需确认外部成员范围、来源引用和敏感信息。')).toBeTruthy();

    await userEvent.click(await screen.findByRole('button', { name: /^Lists/ }));
    const listAction = await screen.findByRole('region', { name: 'Slack 式 List 操作' });
    await userEvent.click(within(listAction).getByRole('button', { name: 'List 更多操作' }));
    await userEvent.click(within(listAction).getByRole('menuitem', { name: '权限设置' }));
    const listGovernance = await screen.findByRole('region', { name: 'List 共享治理' });
    expect(within(listGovernance).getByText('外部协作频道')).toBeTruthy();
    expect(within(listGovernance).getByText('customer:acme')).toBeTruthy();
    expect(within(listGovernance).getByText('字段、筛选和来源引用继承频道可见范围。')).toBeTruthy();
    expect(within(listGovernance).getByRole('button', { name: '共享 List' })).toBeTruthy();
  });

  it('shows external guest counts, invite states, and audit cues in channel member governance surfaces', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const externalMembers: Array<ChannelMember & { externalOrgRef: string }> = [
      {
        channelId: 'channel-sales',
        externalOrgRef: 'customer:acme',
        id: 'member-acme-buyer',
        invitationStatus: 'accepted',
        joinedAt: '2026-05-24T08:20:00.000Z',
        kind: 'human',
        name: 'ACME 采购',
        presence: 'online',
        role: '外部客户',
      },
      {
        channelId: 'channel-sales',
        externalOrgRef: 'customer:acme',
        id: 'member-acme-legal',
        invitationStatus: 'pending',
        invitedAt: '2026-05-24T08:25:00.000Z',
        invitedBy: 'member-sales-owner',
        kind: 'human',
        name: 'ACME 法务',
        presence: 'offline',
        role: '外部法务',
      },
    ];

    await renderChannelSuiteShell({
      channelMembers: [...snapshot.channelMembers, ...externalMembers],
      channels: snapshot.channels.map((channel) =>
        channel.id === 'channel-sales'
          ? {
              ...channel,
              aiMemoryMode: 'metadata_only',
              externalOrgRefs: ['customer:acme'],
              roomMode: 'encrypted_metadata_only',
              visibility: 'external',
            }
          : channel,
      ),
    });

    await userEvent.click(screen.getByRole('button', { name: '频道管理' }));
    const managementWorkspace = await screen.findByRole('region', { name: '频道管理工作台' });
    const salesChannelRow = within(managementWorkspace).getByRole('heading', { name: 'B2C' }).closest('article');

    if (!salesChannelRow) {
      throw new Error('B2C channel row not found.');
    }

    expect(within(salesChannelRow).getByText('外部组织 customer:acme')).toBeTruthy();
    expect(within(salesChannelRow).getByText('外部 Guest 2')).toBeTruthy();
    expect(within(salesChannelRow).getByText('待确认 1')).toBeTruthy();
    expect(within(salesChannelRow).getByText('审计：channel.member_invited')).toBeTruthy();

    await userEvent.click(within(salesChannelRow).getByRole('button', { name: '打开频道' }));
    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    await selectChannelSidePanel('成员');
    const participantPanel = (await screen.findByRole('heading', { name: '参与人' })).closest('section');

    if (!participantPanel) {
      throw new Error('participant panel not found.');
    }

    expect(within(participantPanel).getByText('外部 Guest 2')).toBeTruthy();
    expect(within(participantPanel).getByText(/外部组织 customer:acme/)).toBeTruthy();
    expect(within(participantPanel).getByText('邀请状态写入审计：channel.member_invited')).toBeTruthy();
    const acmeBuyerRow = within(participantPanel).getByText('ACME 采购').closest('.member-row');

    if (!acmeBuyerRow) {
      throw new Error('ACME buyer member row not found.');
    }

    expect(within(acmeBuyerRow as HTMLElement).getByText('外部协作方：customer:acme')).toBeTruthy();
    expect(within(acmeBuyerRow as HTMLElement).getByText('外部 Guest')).toBeTruthy();
  });

  it('restores large-model provider and API key configuration in channel management', async () => {
    await renderChannelSuiteShell();

    await userEvent.click(screen.getByRole('button', { name: '频道管理' }));
    const managementWorkspace = await screen.findByRole('region', { name: '频道管理工作台' });
    const modelConfig = within(managementWorkspace).getByRole('region', { name: '大模型配置' });

    expect(within(modelConfig).getAllByText('OpenAI').length).toBeGreaterThan(0);
    expect(within(modelConfig).getAllByText('Anthropic Claude').length).toBeGreaterThan(0);
    expect(within(modelConfig).getAllByText('Google Gemini').length).toBeGreaterThan(0);
    expect(within(modelConfig).getAllByText('DeepSeek').length).toBeGreaterThan(0);
    expect(within(modelConfig).getAllByText('通义千问 Qwen / DashScope').length).toBeGreaterThan(0);
    expect(within(modelConfig).getAllByText('Ollama 本地模型').length).toBeGreaterThan(0);
    expect(within(modelConfig).getAllByText('LM Studio 本地服务').length).toBeGreaterThan(0);
    expect(within(modelConfig).getAllByText('vLLM / 内网开源模型').length).toBeGreaterThan(0);

    const openAiSecretRef = within(modelConfig).getByLabelText('OpenAI API Key Secret Ref') as HTMLInputElement;
    expect(openAiSecretRef.value).toBe('secret://llm/openai-api-key');

    await userEvent.clear(openAiSecretRef);
    await userEvent.type(openAiSecretRef, 'secret://llm/prod-openai-key');
    await userEvent.click(within(modelConfig).getByRole('button', { name: '保存模型凭证：OpenAI' }));

    expect(within(modelConfig).getAllByText(/secret:\/\/llm\/prod-openai-key/).length).toBeGreaterThan(0);

    await userEvent.selectOptions(
      within(modelConfig).getByLabelText('频道讨论与即时插话模型厂商'),
      'ollama',
    );
    await userEvent.click(within(modelConfig).getByRole('button', { name: '测试路由：频道讨论与即时插话' }));

    expect(await within(modelConfig).findByText('ready')).toBeTruthy();
  });

  it('persists document discussion agent participants and messages across reloads', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const documentDiscussion = await openDocumentDiscussionPanel(canvasRegion);

    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '拉入 AI Agent' }));
    const agentMenu = within(documentDiscussion).getByRole('menu', { name: '可加入文档讨论的 AI' });
    await userEvent.click(within(agentMenu).getByRole('menuitem', { name: '架构师 Agent' }));

    const discussionInput = within(documentDiscussion).getByRole('textbox', { name: '在文档讨论区发言' });
    await userEvent.type(discussionInput, '刷新后保留这次 Agent 讨论');
    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '发送讨论消息' }));
    await userEvent.click(within(documentDiscussion).getByRole('button', { name: '写入文档：架构师 Agent' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvases?: Array<{
          discussionMessages?: Array<{ text?: string }>;
          discussionParticipants?: { roleKeys?: string[] };
          sourceRefs?: string[];
          title?: string;
        }>;
      };
      const ideaCanvas = saved.channelCanvases?.find((canvas) => canvas.title === 'Idea 验证文档');
      expect(ideaCanvas?.discussionMessages?.some((message) => message.text === '刷新后保留这次 Agent 讨论')).toBe(true);
      expect(ideaCanvas?.discussionParticipants?.roleKeys).toContain('architect');
      expect(ideaCanvas?.sourceRefs?.some((ref) => ref.startsWith('canvas-discussion-'))).toBe(false);
    });

    cleanup();
    const { default: App } = await import('./App');
    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const reloadedCanvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const reloadedDiscussion = await openDocumentDiscussionPanel(reloadedCanvasRegion);
    const reloadedDiscussionParticipants = within(reloadedDiscussion).getByLabelText('文档讨论参与者');

    expect(within(reloadedDiscussionParticipants).getByText('架构师 Agent')).toBeTruthy();
    expect(within(reloadedDiscussion).getByText('刷新后保留这次 Agent 讨论')).toBeTruthy();
    expect(within(reloadedDiscussion).getAllByText(/已读取当前文档 2 个内容块/).length).toBeGreaterThan(0);
    expect(within(reloadedDiscussion).getByText('已写入文档')).toBeTruthy();
  });

  it('keeps opportunity detail hidden until a user selects an opportunity row', async () => {
    await renderCognitiveOsApp({
      uiState: {
        ...createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z').uiState,
        activeView: 'radar',
      },
    });

    const opportunityList = await screen.findByRole('region', { name: '待判断机会' });
    expect(screen.queryByRole('complementary', { name: '机会详情' })).toBeNull();

    await userEvent.click(within(opportunityList).getByRole('button', { name: /预算|ROI/ }));

    const detail = await screen.findByRole('complementary', { name: '机会详情' });
    expect(within(detail).getByRole('heading', { name: /预算|ROI/ })).toBeTruthy();
    expect(within(detail).getByText('处理动作')).toBeTruthy();
    expect(within(detail).getByText('相关 Lists 条目')).toBeTruthy();
  });

  it('shows followed threads in the sidebar attention rail', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(screen.getByRole('button', { name: '讨论' }));

    const sidebar = await screen.findByRole('complementary', { name: '主导航' });
    const quickSection = within(sidebar).getByRole('navigation', { name: '侧栏快捷区' });
    const attentionRail = within(quickSection).getByRole('region', { name: '频道关注事项' });
    expect(within(attentionRail).getByRole('button', { name: /我关注的线程/ })).toBeTruthy();
    expect(within(screen.getByRole('main')).queryByRole('region', { name: '频道关注事项' })).toBeNull();
  });

  it('shows thread, discussion, and pin actions on each message row', async () => {
    const messageBubble = await renderChannelSuiteApp();

    const toolbar = getMessageToolbar(messageBubble);
    expect(within(toolbar).getByRole('button', { name: '在线程中回复' })).toBeTruthy();
    const moreMenu = await openMessageMoreMenu(messageBubble);
    expect(within(moreMenu).getByRole('menuitem', { name: '创建讨论' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '加入 List' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '置顶' })).toBeTruthy();
  });

  it('collects secondary message actions in a Slack-like more menu', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    const messageBubble = await renderChannelSuiteApp();

    expect(within(messageBubble).queryByRole('button', { name: '复制链接' })).toBeNull();
    expect(within(messageBubble).queryByRole('button', { name: '置顶' })).toBeNull();
    expect(within(getMessageToolbar(messageBubble)).getByRole('button', { name: '在线程中回复' })).toBeTruthy();

    const moreMenu = await openMessageMoreMenu(messageBubble);

    expect(within(moreMenu).getByRole('menuitem', { name: '复制链接' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '创建讨论' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '加入 List' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '置顶' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '编辑' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '删除' })).toBeTruthy();

    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '复制链接' }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(`#message-${suiteMessage.id}`));
    expect(within(messageBubble).getByText('已复制消息链接')).toBeTruthy();
  });

  it('closes a message more menu when users click outside the message row', async () => {
    const messageBubble = await renderChannelSuiteApp();

    expect(await openMessageMoreMenu(messageBubble)).toBeTruthy();
    await userEvent.click(screen.getByRole('textbox', { name: '频道消息输入' }));

    expect(within(messageBubble).queryByRole('menu', { name: `消息更多操作：${suiteMessage.content}` })).toBeNull();
  });

  it('supports keyboard navigation and focus return in a message more menu', async () => {
    const messageBubble = await renderChannelSuiteApp();
    const moreActionsButton = within(getMessageToolbar(messageBubble)).getByRole('button', { name: '打开消息更多操作' });

    await userEvent.click(moreActionsButton);
    const moreMenu = await within(getMessageToolbar(messageBubble)).findByRole('menu', {
      name: `消息更多操作：${suiteMessage.content}`,
    });
    const menuItems = within(moreMenu).getAllByRole('menuitem');

    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(menuItems[menuItems.length - 1]);

    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(menuItems[0]);

    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(menuItems[1]);

    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(menuItems[0]);

    await userEvent.keyboard('{Escape}');

    expect(within(messageBubble).queryByRole('menu', { name: `消息更多操作：${suiteMessage.content}` })).toBeNull();
    expect(document.activeElement).toBe(moreActionsButton);
  });

  it('copies a stable message link from a channel message row', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const messageBubble = await renderChannelSuiteApp();
    const moreMenu = await openMessageMoreMenu(messageBubble);

    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '复制链接' }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(`#message-${suiteMessage.id}`));
    expect(within(messageBubble).getByText('已复制消息链接')).toBeTruthy();
  });

  it('highlights the channel message targeted by a copied message link', async () => {
    window.history.replaceState(null, '', `/#message-${suiteMessage.id}`);

    const messageBubble = await renderChannelSuiteApp();

    expect(messageBubble.classList.contains('message-linked')).toBe(true);
    expect(within(messageBubble).getByText('当前链接定位')).toBeTruthy();
    window.history.replaceState(null, '', '/');
  });

  it('lets users edit their own channel message inline and marks it as edited', async () => {
    const messageBubble = await renderChannelSuiteApp();
    const updatedContent = '预算委员会需要一页可转述 ROI 材料，并补充审批链路。';

    const moreMenu = await openMessageMoreMenu(messageBubble);
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '编辑' }));
    const editForm = within(messageBubble).getByRole('form', { name: 'Slack 式消息编辑器' });
    const editor = within(messageBubble).getByRole('textbox', {
      name: `编辑消息：${suiteMessage.content}`,
    });
    const editActions = within(editForm).getByRole('group', { name: '消息编辑操作' });
    expect(editor.compareDocumentPosition(editActions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(editActions.classList.contains('message-edit-footer-actions')).toBe(true);
    expect(within(messageBubble).queryByRole('button', { name: '引用' })).toBeNull();
    await userEvent.clear(editor);
    await userEvent.type(editor, updatedContent);
    await userEvent.click(within(messageBubble).getByRole('button', { name: '保存编辑' }));

    expect(within(messageBubble).getByText(updatedContent)).toBeTruthy();
    expect(within(messageBubble).getByText('已编辑')).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ content: string; editedAt?: string; id: string }>;
      };
      const savedMessage = saved.channelMessages?.find((message) => message.id === suiteMessage.id);
      expect(savedMessage?.content).toBe(updatedContent);
      expect(savedMessage?.editedAt).toBeTruthy();
    });
  });

  it('saves inline message edits with Ctrl+Enter while Enter stays in the editor', async () => {
    const messageBubble = await renderChannelSuiteApp();
    const updatedContent = '编辑第一行<br>编辑第二行';
    const updatedAccessibleText = '编辑第一行编辑第二行';

    const moreMenu = await openMessageMoreMenu(messageBubble);
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '编辑' }));
    const editor = within(messageBubble).getByRole('textbox', {
      name: `编辑消息：${suiteMessage.content}`,
    });
    const saveButton = within(messageBubble).getByRole('button', { name: '保存编辑' });

    editor.innerHTML = updatedContent;
    fireEvent.input(editor);
    await waitFor(() => {
      expect(saveButton.hasAttribute('disabled')).toBe(false);
    });

    fireEvent.keyDown(editor, { code: 'Enter', key: 'Enter' });

    expect(screen.queryByRole('article', { name: `频道消息：${updatedAccessibleText}` })).toBeNull();
    expect(within(messageBubble).getByRole('button', { name: '保存编辑' })).toBeTruthy();

    fireEvent.keyDown(editor, { code: 'Enter', ctrlKey: true, key: 'Enter' });

    expect(await screen.findByRole('article', { name: `频道消息：${updatedAccessibleText}` })).toBeTruthy();
    expect(within(messageBubble).getByText('已编辑')).toBeTruthy();
  });

  it('deletes a user-owned channel message only after confirmation', async () => {
    const messageBubble = await renderChannelSuiteApp();

    let moreMenu = await openMessageMoreMenu(messageBubble);
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '删除' }));
    const cancelDialog = await screen.findByRole('dialog', { name: `确认删除消息：${suiteMessage.content}` });
    await userEvent.click(within(cancelDialog).getByRole('button', { name: '取消' }));
    expect(screen.getByRole('article', { name: `频道消息：${suiteMessage.content}` })).toBeTruthy();

    moreMenu = await openMessageMoreMenu(messageBubble);
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '删除' }));
    const confirmDialog = await screen.findByRole('dialog', { name: `确认删除消息：${suiteMessage.content}` });
    await userEvent.click(within(confirmDialog).getByRole('button', { name: '确认删除' }));

    expect(screen.queryByRole('article', { name: `频道消息：${suiteMessage.content}` })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ id: string }>;
      };
      expect(saved.channelMessages?.some((message) => message.id === suiteMessage.id)).toBe(false);
    });
  });

  it('lets users save a message and mark it for later from the message row and inbox', async () => {
    const messageBubble = await renderChannelSuiteApp();

    let moreMenu = await openMessageMoreMenu(messageBubble);
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '收藏' }));
    moreMenu = await openMessageMoreMenu(messageBubble);
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '稍后处理' }));
    moreMenu = await openMessageMoreMenu(messageBubble);
    expect(within(moreMenu).getByRole('menuitem', { name: '取消收藏' })).toBeTruthy();
    expect(within(moreMenu).getByRole('menuitem', { name: '取消稍后处理' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    await userEvent.click(within(inbox).getByRole('button', { name: '待处理' }));

    expect(within(inbox).getByText('稍后处理提醒')).toBeTruthy();
    expect(within(inbox).getByText(suiteMessage.content)).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ id: string; laterByUserIds?: string[]; savedByUserIds?: string[] }>;
      };
      const savedMessage = saved.channelMessages?.find((message) => message.id === suiteMessage.id);
      expect(savedMessage?.savedByUserIds?.length).toBeGreaterThan(0);
      expect(savedMessage?.laterByUserIds?.length).toBeGreaterThan(0);
    });
  });

  it('lets users react to a channel message and persist the reaction summary', async () => {
    const messageBubble = await renderChannelSuiteApp();
    const toolbar = getMessageToolbar(messageBubble);

    await userEvent.click(within(toolbar).getByRole('button', { name: '快速添加赞反应' }));
    expect(within(messageBubble).getByRole('button', { name: '消息点赞，当前 1' })).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{
          id: string;
          reactionSummary?: Array<{ key: string; label: string; userIds: string[] }>;
        }>;
      };
      const savedMessage = saved.channelMessages?.find((message) => message.id === suiteMessage.id);
      expect(savedMessage?.reactionSummary?.find((reaction) => reaction.key === 'like')?.userIds).toContain(
        'member-sales-owner',
      );
    });

    await userEvent.click(within(messageBubble).getByRole('button', { name: '消息点赞，当前 1' }));
    expect(within(messageBubble).queryByRole('button', { name: /消息点赞，当前/ })).toBeNull();
  });

  it('opens a message reaction picker and persists non-like reactions', async () => {
    const messageBubble = await renderChannelSuiteApp();

    const { reactionMenu } = await openMessageReactionMenu(messageBubble);
    expect(reactionMenu.className).toContain('slack-toolbar-popover-surface');
    await userEvent.click(within(reactionMenu).getByRole('menuitem', { name: '疑问' }));

    expect(within(messageBubble).getByRole('button', { name: '消息反应 疑问，当前 1' })).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{
          id: string;
          reactionSummary?: Array<{ key: string; label: string; userIds: string[] }>;
        }>;
      };
      const savedMessage = saved.channelMessages?.find((message) => message.id === suiteMessage.id);
      expect(savedMessage?.reactionSummary?.find((reaction) => reaction.key === 'question')?.userIds).toContain(
        'member-sales-owner',
      );
    });
  });

  it('closes a message reaction picker with Escape and returns focus to the trigger', async () => {
    const messageBubble = await renderChannelSuiteApp();
    const { reactionButton, toolbar } = await openMessageReactionMenu(messageBubble);

    await userEvent.keyboard('{Escape}');

    expect(within(toolbar).queryByRole('menu', { name: `消息反应：${suiteMessage.content}` })).toBeNull();
    expect(document.activeElement).toBe(reactionButton);
  });

  it('resolves member mentions from channel messages and routes them to the inbox', async () => {
    await renderChannelSuiteApp();

    const mentionedContent = '@销售负责人 请确认 ROI 材料口径';
    await userEvent.type(screen.getByRole('textbox', { name: '频道消息输入' }), mentionedContent);
    await userEvent.click(screen.getByRole('button', { name: '发送' }));

    const mentionedMessage = await screen.findByRole('article', { name: `频道消息：${mentionedContent}` });
    expect(within(mentionedMessage).getByText('@销售负责人')).toBeTruthy();
    expect(within(mentionedMessage).getByLabelText('提及成员：销售负责人')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    await userEvent.click(within(inbox).getByRole('button', { name: '待处理' }));

    expect(within(inbox).getByText('频道消息提及你')).toBeTruthy();
    expect(within(inbox).getByText(mentionedContent)).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ content: string; mentionedUserIds?: string[] }>;
      };
      const savedMessage = saved.channelMessages?.find((message) => message.content === mentionedContent);
      expect(savedMessage?.mentionedUserIds).toContain('member-sales-owner');
    });
  });

  it('opens a thread drawer from an unread inbox thread and lets users reply in context', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner', 'member-cs'],
      replyCount: 1,
      unreadByUserIds: ['member-sales-owner'],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:12:00.000Z',
    };
    const threadReply: ChannelMessage = {
      id: `message-${suiteMessage.id}-thread-reply-1`,
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '我补充一个客户现场例子，champion 需要能复述的短材料。',
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      replyToMessageId: suiteMessage.id,
    };

    await renderChannelSuiteApp({
      channelMessages: [threadReply],
      channelThreads: [existingThread],
    });

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    await userEvent.click(within(inbox).getByRole('button', { name: '待处理' }));
    expect(within(inbox).getByText('线程有新回复')).toBeTruthy();
    expect(within(inbox).getByText(threadReply.content)).toBeTruthy();

    await userEvent.click(within(inbox).getByRole('button', { name: '打开线程' }));
    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });
    expect(within(threadDrawer).getByRole('heading', { name: '线程' })).toBeTruthy();
    expect(within(threadDrawer).getByText(suiteMessage.content)).toBeTruthy();
    expect(within(threadDrawer).getByText(threadReply.content)).toBeTruthy();

    const replyText = '我补充一下预算委员会材料结构。';
    await userEvent.type(within(threadDrawer).getByRole('textbox', { name: '线程回复输入' }), replyText);
    await userEvent.click(within(threadDrawer).getByRole('button', { name: '发送线程回复' }));
    expect(await within(threadDrawer).findByText(replyText)).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ content: string; replyToMessageId?: string }>;
        channelThreads?: Array<{ id: string; replyCount?: number; unreadByUserIds?: string[] }>;
      };
      expect(
        saved.channelMessages?.some(
          (message) => message.content === replyText && message.replyToMessageId === suiteMessage.id,
        ),
      ).toBe(true);
      const savedThread = saved.channelThreads?.find((thread) => thread.id === existingThread.id);
      expect(savedThread?.replyCount).toBe(2);
      expect(savedThread?.unreadByUserIds ?? []).not.toContain('member-sales-owner');
    });
  });

  it('expands document block link previews inside channel thread replies', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find((canvas) => canvas.channelId === 'channel-sales');
    const targetBlock = snapshot.channelCanvasBlocks.find(
      (block) => block.canvasId === targetCanvas?.id && block.title === '验证假设',
    );
    if (!targetCanvas || !targetBlock) {
      throw new Error('Expected a sales channel canvas block fixture.');
    }
    const targetHash = buildChannelArtifactPageHash({
      artifactId: targetCanvas.id,
      blockId: targetBlock.id,
      channelId: 'channel-sales',
      kind: 'canvas',
    });
    const existingThread: ChannelThread = {
      id: 'thread-sales-block-link-preview',
      channelId: 'channel-sales',
      followerIds: ['member-sales-owner'],
      lastReplyAt: '2026-05-24T08:12:00.000Z',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      participantIds: ['member-sales-owner', 'member-cs'],
      readReceiptsByUserId: {},
      replyCount: 1,
      rootMessageId: suiteMessage.id,
      status: 'active',
      title: '预算材料线程',
      unreadByUserIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:12:00.000Z',
    };
    const threadReply: ChannelMessage = {
      id: 'message-thread-block-link-preview',
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: `我把证据补到了这个文档块 ${targetHash}`,
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      replyToMessageId: suiteMessage.id,
    };

    await renderChannelSuiteApp({
      channelMessages: [threadReply],
      channelThreads: [existingThread],
    });

    const messageBubble = await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
    await userEvent.click(within(messageBubble).getByRole('button', { name: '查看 1 条线程回复' }));
    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });
    const replyArticle = await within(threadDrawer).findByRole('article', {
      name: /线程回复：我把证据补到了这个文档块/,
    });
    const previewList = within(replyArticle).getByRole('list', { name: '消息中的文档块链接' });
    expect(within(previewList).getByText('验证假设')).toBeTruthy();

    await userEvent.click(within(previewList).getByRole('button', { name: '打开文档块：验证假设' }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    await waitFor(() =>
      expect(
        within(canvasRegion)
          .getByRole('group', { name: '文档块：验证假设' })
          .classList.contains('selected'),
      ).toBe(true),
    );
    await waitFor(() => expect(window.location.hash).toBe(''));
  });

  it('lets users compose rich text thread replies without exposing markup', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner'],
      followerIds: ['member-sales-owner'],
      replyCount: 0,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:11:00.000Z',
    };
    const messageBubble = await renderChannelSuiteApp({
      channelThreads: [existingThread],
    });

    await userEvent.click(within(getMessageToolbar(messageBubble)).getByRole('button', { name: '在线程中回复' }));
    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });
    const editor = within(threadDrawer).getByRole('textbox', { name: '线程回复输入' });

    expect(editor.getAttribute('contenteditable')).toBe('true');
    expect(editor.textContent).not.toContain('<strong>');

    editor.innerHTML = '<strong>线程证据</strong> 已补充 <u>审批链</u>';
    fireEvent.input(editor);
    await userEvent.click(within(threadDrawer).getByRole('button', { name: '发送线程回复' }));

    const reply = await within(threadDrawer).findByRole('article', { name: '线程回复：线程证据 已补充 审批链' });
    expect(within(reply).getByText('线程证据').tagName).toBe('STRONG');
    expect(within(reply).getByText('审批链').tagName).toBe('U');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelMessages?: Array<{ content: string; replyToMessageId?: string }>;
      };
      const savedReply = saved.channelMessages?.find((message) => message.replyToMessageId === suiteMessage.id);
      expect(savedReply?.content).toContain('<strong>线程证据</strong>');
      expect(savedReply?.content).toContain('<u>审批链</u>');
      expect(savedReply?.content).not.toContain('&lt;strong');
    });
  });

  it('sends thread replies with Ctrl+Enter while Enter stays in the editor', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner'],
      followerIds: ['member-sales-owner'],
      replyCount: 0,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:11:00.000Z',
    };
    const messageBubble = await renderChannelSuiteApp({
      channelThreads: [existingThread],
    });

    await userEvent.click(within(getMessageToolbar(messageBubble)).getByRole('button', { name: '在线程中回复' }));
    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });
    const editor = within(threadDrawer).getByRole('textbox', { name: '线程回复输入' });

    await userEvent.type(editor, '线程第一行');
    fireEvent.keyDown(editor, { code: 'Enter', key: 'Enter' });

    expect(within(threadDrawer).queryByRole('article', { name: '线程回复：线程第一行' })).toBeNull();
    expect(editor.textContent).toContain('线程第一行');

    editor.innerHTML = '线程第一行<br>线程第二行';
    fireEvent.input(editor);
    fireEvent.keyDown(editor, { code: 'Enter', ctrlKey: true, key: 'Enter' });

    expect(
      await within(threadDrawer).findByRole('article', { name: '线程回复：线程第一行线程第二行' }),
    ).toBeTruthy();
  });

  it('filters unread thread inbox items and lets users follow threads from the drawer', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-cs'],
      replyCount: 1,
      unreadByUserIds: ['member-sales-owner'],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:12:00.000Z',
    };
    const threadReply: ChannelMessage = {
      id: `message-${suiteMessage.id}-thread-reply-1`,
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '我补充一个客户现场例子，champion 需要能复述的短材料。',
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      replyToMessageId: suiteMessage.id,
    };

    await renderChannelSuiteApp({
      channelMessages: [threadReply],
      channelThreads: [existingThread],
    });

    await userEvent.click(screen.getByRole('button', { name: '收件箱' }));
    const inbox = await screen.findByRole('region', { name: 'SignalHub 收件箱' });
    await userEvent.click(within(inbox).getByRole('button', { name: '线程' }));

    expect(within(inbox).getByText('线程有新回复')).toBeTruthy();
    expect(within(inbox).getByText(threadReply.content)).toBeTruthy();
    expect(within(inbox).queryByText('文档批注等待确认')).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '主页' }));
    const messageBubble = await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
    expect(within(messageBubble).queryByRole('button', { name: '创建线程' })).toBeNull();
    expect(within(getMessageToolbar(messageBubble)).getByRole('button', { name: '在线程中回复' })).toBeTruthy();
    expect(within(messageBubble).getByText('1 人关注')).toBeTruthy();
    expect(within(messageBubble).getByRole('button', { name: '关注线程' })).toBeTruthy();
    await userEvent.click(within(messageBubble).getByRole('button', { name: '关注线程' }));
    expect(within(messageBubble).getByRole('button', { name: '取消关注线程' })).toBeTruthy();
    expect(within(messageBubble).getByText('2 人关注')).toBeTruthy();
    await userEvent.click(within(messageBubble).getByRole('button', { name: '取消关注线程' }));
    expect(within(messageBubble).getByRole('button', { name: '关注线程' })).toBeTruthy();
    expect(within(messageBubble).getByText('1 人关注')).toBeTruthy();
    expect(within(messageBubble).getByRole('button', { name: '查看 1 条线程回复，未读' })).toBeTruthy();
    await userEvent.click(within(messageBubble).getByRole('button', { name: '查看 1 条线程回复，未读' }));

    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });
    expect(within(threadDrawer).getByText('1 人关注')).toBeTruthy();
    await userEvent.click(within(threadDrawer).getByRole('button', { name: '关注线程' }));

    expect(within(threadDrawer).getByRole('button', { name: '取消关注线程' })).toBeTruthy();
    expect(within(threadDrawer).getByText('2 人关注')).toBeTruthy();

    await userEvent.click(within(threadDrawer).getByRole('button', { name: '取消关注线程' }));
    expect(within(threadDrawer).getByRole('button', { name: '关注线程' })).toBeTruthy();
    expect(within(threadDrawer).getByText('1 人关注')).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelThreads?: Array<{ id: string; followerIds?: string[]; unreadByUserIds?: string[] }>;
      };
      const savedThread = saved.channelThreads?.find((thread) => thread.id === existingThread.id);
      expect(savedThread?.followerIds ?? []).not.toContain('member-sales-owner');
      expect(savedThread?.unreadByUserIds ?? []).not.toContain('member-sales-owner');
    });
  });

  it('shows a message row thread reply summary that opens the thread drawer', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner', 'member-cs'],
      replyCount: 1,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:12:00.000Z',
    };
    const threadReply: ChannelMessage = {
      id: `message-${suiteMessage.id}-thread-reply-1`,
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '我补充一个客户现场例子，champion 需要能复述的短材料。',
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      replyToMessageId: suiteMessage.id,
    };

    const messageBubble = await renderChannelSuiteApp({
      channelMessages: [threadReply],
      channelThreads: [existingThread],
    });

    await userEvent.click(within(messageBubble).getByRole('button', { name: '查看 1 条线程回复' }));

    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });
    expect(within(threadDrawer).getByText(threadReply.content)).toBeTruthy();
  });

  it('generates an AI thread summary with message citations in the drawer', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner', 'member-cs'],
      replyCount: 1,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:12:00.000Z',
    };
    const threadReply: ChannelMessage = {
      id: `message-${suiteMessage.id}-thread-reply-1`,
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '我补充一个客户现场例子，champion 需要能复述的短材料。',
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      replyToMessageId: suiteMessage.id,
    };

    const messageBubble = await renderChannelSuiteApp({
      channelMessages: [threadReply],
      channelThreads: [existingThread],
    });

    await userEvent.click(within(messageBubble).getByRole('button', { name: '查看 1 条线程回复' }));
    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });

    await userEvent.click(within(threadDrawer).getByRole('button', { name: '生成 AI 线程摘要' }));

    const summaryRegion = await within(threadDrawer).findByRole('region', { name: 'AI 线程摘要' });
    expect(within(summaryRegion).getByText(/2 条可见消息/)).toBeTruthy();
    expect(within(summaryRegion).getByText(/直接来源/)).toBeTruthy();
    expect(within(summaryRegion).getByText(/AI 推断/)).toBeTruthy();

    const citations = within(summaryRegion).getByRole('list', { name: '摘要引用来源' });
    expect(within(citations).getByText(`message:${suiteMessage.id}`)).toBeTruthy();
    expect(within(citations).getByText(`message:${threadReply.id}`)).toBeTruthy();
  });

  it('keeps thread replies out of the main channel message stream', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner', 'member-cs'],
      replyCount: 1,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:12:00.000Z',
    };
    const threadReply: ChannelMessage = {
      id: `message-${suiteMessage.id}-thread-reply-1`,
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '我补充一个客户现场例子，champion 需要能复述的短材料。',
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      replyToMessageId: suiteMessage.id,
    };

    const messageBubble = await renderChannelSuiteApp({
      channelMessages: [threadReply],
      channelThreads: [existingThread],
    });

    expect(screen.queryByRole('article', { name: `频道消息：${threadReply.content}` })).toBeNull();

    await userEvent.click(within(messageBubble).getByRole('button', { name: '查看 1 条线程回复' }));
    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });
    expect(within(threadDrawer).getByText(threadReply.content)).toBeTruthy();
  });

  it('links a thread to documents, Lists, and opportunity signals without copying replies into the stream', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner', 'member-cs'],
      replyCount: 1,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:12:00.000Z',
    };
    const threadReply: ChannelMessage = {
      id: `message-${suiteMessage.id}-thread-reply-1`,
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '我补充一个客户现场例子，champion 需要能复述的短材料。',
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      replyToMessageId: suiteMessage.id,
    };

    const messageBubble = await renderChannelSuiteApp({
      channelMessages: [threadReply],
      channelThreads: [existingThread],
    });

    expect(screen.queryByRole('article', { name: `频道消息：${threadReply.content}` })).toBeNull();

    await userEvent.click(within(messageBubble).getByRole('button', { name: '查看 1 条线程回复' }));
    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });

    await userEvent.click(within(threadDrawer).getByRole('button', { name: '写入文档' }));
    const documentPicker = await screen.findByRole('dialog', { name: `选择文档：线程：${suiteMessage.content}` });
    await userEvent.click(within(documentPicker).getByRole('button', { name: '写入 Idea 验证文档' }));

    await userEvent.click(within(threadDrawer).getByRole('button', { name: '加入 List' }));
    const listPicker = await screen.findByRole('dialog', { name: `选择 List：线程：${suiteMessage.content}` });
    await userEvent.click(within(listPicker).getByRole('button', { name: '加入 项目任务表' }));

    await userEvent.click(within(threadDrawer).getByRole('button', { name: '标记为机会' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: ChannelCanvasBlock[];
        channelListItems?: ChannelListItem[];
        channelMessages?: ChannelMessage[];
        signals?: Signal[];
      };
      const expectedRefs = [
        `thread:${existingThread.id}`,
        `message:${suiteMessage.id}`,
        `message:${threadReply.id}`,
      ];

      expect(
        saved.channelCanvasBlocks?.some((block) =>
          expectedRefs.every((sourceRef) => block.sourceRefs.includes(sourceRef)),
        ),
      ).toBe(true);
      expect(
        saved.channelListItems?.some((item) =>
          expectedRefs.every((sourceRef) => item.sourceRefs.includes(sourceRef)),
        ),
      ).toBe(true);
      expect(
        saved.signals?.some(
          (signal) =>
            signal.sourceRef.type === 'channel_thread' &&
            signal.sourceRef.id === existingThread.id &&
            expectedRefs.every((sourceRef) => signal.evidenceRefs.includes(sourceRef)),
        ),
      ).toBe(true);
      expect(saved.channelMessages?.some((message) => message.id === threadReply.id)).toBe(true);
    });
    expect(screen.queryByRole('article', { name: `频道消息：${threadReply.content}` })).toBeNull();
  });

  it('shows linked thread artifacts and opens the focused document from the drawer', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: suiteMessage.content,
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner', 'member-cs'],
      replyCount: 1,
      unreadByUserIds: [],
      status: 'active',
      linkedSignalIds: [],
      linkedIdeaIds: [],
      createdAt: '2026-05-24T08:11:00.000Z',
      updatedAt: '2026-05-24T08:12:00.000Z',
    };
    const threadReply: ChannelMessage = {
      id: `message-${suiteMessage.id}-thread-reply-1`,
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '我补充一个客户现场例子，champion 需要能复述的短材料。',
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: suiteMessage.authorName,
      replyToContentPreview: suiteMessage.content,
      replyToMessageId: suiteMessage.id,
    };

    const messageBubble = await renderChannelSuiteApp({
      channelMessages: [threadReply],
      channelThreads: [existingThread],
    });

    await userEvent.click(within(messageBubble).getByRole('button', { name: '查看 1 条线程回复' }));
    const threadDrawer = await screen.findByRole('complementary', { name: `线程：${suiteMessage.content}` });

    await userEvent.click(within(threadDrawer).getByRole('button', { name: '写入文档' }));
    const documentPicker = await screen.findByRole('dialog', { name: `选择文档：线程：${suiteMessage.content}` });
    await userEvent.click(within(documentPicker).getByRole('button', { name: '写入 Idea 验证文档' }));

    await userEvent.click(within(threadDrawer).getByRole('button', { name: '加入 List' }));
    const listPicker = await screen.findByRole('dialog', { name: `选择 List：线程：${suiteMessage.content}` });
    await userEvent.click(within(listPicker).getByRole('button', { name: '加入 项目任务表' }));

    await userEvent.click(within(threadDrawer).getByRole('button', { name: '标记为机会' }));

    const relatedArtifacts = await within(threadDrawer).findByRole('region', { name: '线程相关沉淀' });
    expect(within(relatedArtifacts).getByText('Idea 验证文档')).toBeTruthy();
    expect(within(relatedArtifacts).getByText('项目任务表')).toBeTruthy();
    expect(within(relatedArtifacts).getByText('机会信号')).toBeTruthy();
    expect(within(relatedArtifacts).getByRole('button', { name: '打开 List：项目任务表' })).toBeTruthy();

    await userEvent.click(within(relatedArtifacts).getByRole('button', { name: '打开文档：Idea 验证文档' }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(within(canvasRegion).getByRole('textbox', { name: `编辑块：线程：${suiteMessage.content}` })).toBeTruthy();
  });

  it('creates a discussion from a message and renders it in the channel workspace', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await createDiscussionFromMessage(messageBubble);

    expect(await screen.findByRole('region', { name: '频道讨论' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: suiteMessage.content })).toBeTruthy();
  });

  it('creates a document decision block from a channel discussion', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await createDiscussionFromMessage(messageBubble);
    const discussionRegion = await screen.findByRole('region', { name: '频道讨论' });
    await userEvent.click(within(discussionRegion).getByRole('button', { name: '写入文档' }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(within(canvasRegion).getByRole('textbox', { name: `编辑块：决策：${suiteMessage.content}` })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    expect(screen.getByRole('button', { name: '已写入文档' }).hasAttribute('disabled')).toBe(true);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ kind?: string; sourceRefs?: string[] }>;
      };
      expect(
        saved.channelCanvasBlocks?.some(
          (block) =>
            block.kind === 'decision' &&
            block.sourceRefs?.includes('discussion:discussion-channel-sales-message-message-sales-channel-suite') &&
            block.sourceRefs?.includes(`message:${suiteMessage.id}`),
        ),
      ).toBe(true);
    });
  });

  it('lets users write a channel message into a selected document with source chips', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '新建文档' }));
    const documentTitleInput = within(canvasRegion).getByRole('textbox', { name: '文档标题' }) as HTMLInputElement;
    await userEvent.clear(documentTitleInput);
    await userEvent.type(documentTitleInput, '预算材料文档');

    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    const updatedMessageBubble = await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
    await writeMessageToDocument(updatedMessageBubble);

    const picker = await screen.findByRole('dialog', { name: `选择文档：${suiteMessage.content}` });
    expect(within(picker).getByRole('button', { name: '写入 Idea 验证文档' })).toBeTruthy();
    await userEvent.click(within(picker).getByRole('button', { name: '写入 预算材料文档' }));

    const targetCanvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(
      within(targetCanvasRegion).getByRole('textbox', { name: '块标题：消息：预算委员会需要一页可转述 ROI 材料。' }),
    ).toBeTruthy();
    expect(
      within(targetCanvasRegion).getByRole('textbox', { name: '编辑块：消息：预算委员会需要一页可转述 ROI 材料。' })
        .textContent,
    ).toContain(suiteMessage.content);
    expect(
      within(targetCanvasRegion).queryByRole('region', {
        name: `文档块来源：消息：预算委员会需要一页可转述 ROI 材料。`,
      }),
    ).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ canvasId?: string; sourceRefs?: string[]; title?: string }>;
        channelCanvases?: Array<{ id?: string; sourceRefs?: string[]; title?: string }>;
      };
      const targetCanvasId = saved.channelCanvases?.find((canvas) => canvas.title === '预算材料文档')?.id;
      expect(
        saved.channelCanvasBlocks?.some(
          (block) =>
            block.canvasId === targetCanvasId &&
            block.title === '消息：预算委员会需要一页可转述 ROI 材料。' &&
            block.sourceRefs?.includes(`message:${suiteMessage.id}`),
        ),
      ).toBe(true);
      expect(saved.channelCanvases?.find((canvas) => canvas.id === targetCanvasId)?.sourceRefs).toContain(
        `message:${suiteMessage.id}`,
      );
    });
  });

  it('pins a message and shows it in the right context rail', async () => {
    const messageBubble = await renderChannelSuiteApp();
    const moreMenu = await openMessageMoreMenu(messageBubble);

    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '置顶' }));

    await selectChannelSidePanel('置顶');
    const pinnedRail = await screen.findByRole('region', { name: '频道置顶' });
    expect(within(pinnedRail).getByText(suiteMessage.content)).toBeTruthy();
  });

  it('shows template materialized documents and Lists surfaces inside the channel', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(within(canvasRegion).getByRole('heading', { name: 'Idea 验证文档' })).toBeTruthy();
    expect(within(canvasRegion).getByRole('textbox', { name: '编辑块：验证假设' })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: /Lists/ }));
    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect((within(listsRegion).getByRole('textbox', { name: 'List 名称' }) as HTMLInputElement).value).toBe(
      '项目任务表',
    );
    expect(within(listsRegion).getByText(/创建人 销售负责人/)).toBeTruthy();
    expect(within(listsRegion).getByText(/最后修改 销售负责人/)).toBeTruthy();
    expect(within(listsRegion).queryByRole('tab', { name: '决策记录表' })).toBeNull();
    await userEvent.click(within(listsRegion).getByRole('button', { name: '打开 List' }));
    await userEvent.click(within(listsRegion).getByRole('menuitem', { name: '决策记录表' }));
    expect(within(listsRegion).getByRole('tab', { name: '决策记录表' })).toBeTruthy();
    expect(within(listsRegion).getByText('风险等级')).toBeTruthy();
    await userEvent.click(within(listsRegion).getByRole('button', { name: '关闭 List：决策记录表' }));
    expect(within(listsRegion).queryByRole('tab', { name: '决策记录表' })).toBeNull();
  });

  it('renders documents as a Notion-style block editor', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const titleInput = within(canvasRegion).getByRole('textbox', { name: '文档标题' }) as HTMLInputElement;
    expect(titleInput.value).toBe('Idea 验证文档');
    expect(within(canvasRegion).getByText('自动保存')).toBeTruthy();
    expect(within(canvasRegion).queryByText('画布')).toBeNull();

    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, 'ROI 验证计划');
    expect(titleInput.value).toBe('ROI 验证计划');

    const assumptionBlock = within(canvasRegion).getByRole('textbox', { name: '编辑块：验证假设' });
    await userEvent.clear(assumptionBlock);
    await userEvent.type(assumptionBlock, '补齐预算委员会的复述材料和成功标准。');
    expect(assumptionBlock.textContent).toBe('补齐预算委员会的复述材料和成功标准。');
    expect(within(canvasRegion).queryByRole('button', { name: '选择块：验证假设' })).toBeNull();
    expect(within(canvasRegion).queryByRole('combobox', { name: '块类型：验证假设' })).toBeNull();
    expect(within(canvasRegion).queryByText('#1')).toBeNull();
    expect(within(canvasRegion).queryByText('#2')).toBeNull();
    expect(within(canvasRegion).getByRole('button', { name: '添加块：验证假设' })).toBeTruthy();
    expect(within(canvasRegion).getByRole('button', { name: '拖拽块：验证假设' })).toBeTruthy();

    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await userEvent.type(slashCommandInput, '/');
      const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
      expect(within(blockMenu).getByRole('menuitem', { name: '文本' })).toBeTruthy();
      expect(within(blockMenu).getByRole('menuitem', { name: '标题 1' })).toBeTruthy();
      expect(within(blockMenu).getByRole('menuitem', { name: '待办事项' })).toBeTruthy();
      expect(within(blockMenu).getByRole('menuitem', { name: '表格' })).toBeTruthy();
      expect(within(blockMenu).getByRole('menuitem', { name: 'List' })).toBeTruthy();
      expect(within(blockMenu).queryByRole('menuitem', { name: '项目符号列表' })).toBeNull();
      expect(within(blockMenu).queryByRole('menuitem', { name: '假设块' })).toBeNull();
      expect(within(blockMenu).queryByRole('menuitem', { name: '实验块' })).toBeNull();
      expect(within(blockMenu).queryByRole('menuitem', { name: '分割线' })).toBeNull();
      expect(
        consoleErrorSpy.mock.calls.filter(([message]) =>
          String(message).includes('Encountered two children with the same key'),
        ),
      ).toHaveLength(0);
      await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '文本' }));
    } finally {
      consoleErrorSpy.mockRestore();
    }

    const newBlock = await within(canvasRegion).findByRole('textbox', { name: '编辑块：无标题块' });
    expect(slashCommandInput.value).toBe('');
    await userEvent.type(newBlock, '新增访谈纪要和下一步行动。');
    expect(newBlock.textContent).toBe('新增访谈纪要和下一步行动。');
  });

  it('inserts image and attachment blocks from the document slash menu', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    const directImageInput = within(canvasRegion).getByLabelText('选择要插入的图片') as HTMLInputElement & {
      showPicker?: () => void;
    };
    const directAttachmentInput = within(canvasRegion).getByLabelText('选择要插入的附件') as HTMLInputElement & {
      showPicker?: () => void;
    };

    await userEvent.type(slashCommandInput, '/');
    const imageMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    const directImagePicker = vi.fn();
    directImageInput.showPicker = directImagePicker;
    await userEvent.click(within(imageMenu).getByRole('menuitem', { name: '图片' }));
    expect(directImagePicker).toHaveBeenCalledTimes(1);
    await userEvent.upload(
      directImageInput,
      new File(['image-bytes'], 'market-map.png', { type: 'image/png' }),
    );

    const imageBlock = await within(canvasRegion).findByRole('figure', { name: '图片：market-map.png' });
    expect(within(imageBlock).getByRole('img', { name: 'market-map.png' })).toBeTruthy();
    expect(imageBlock.textContent).not.toContain('market-map.png');

    const widthHandle = within(imageBlock).getByRole('button', { name: '拖拽调整图片宽度' });
    fireEvent.pointerDown(widthHandle, { clientX: 100 });
    fireEvent.pointerMove(window, { clientX: 260 });
    fireEvent.pointerUp(window);
    await waitFor(() => {
      expect(imageBlock.style.getPropertyValue('--slack-canvas-image-width')).toBe('800px');
    });
    expect(imageBlock.style.getPropertyValue('--slack-canvas-image-height')).toBe('360px');

    const heightHandle = within(imageBlock).getByRole('button', { name: '拖拽调整图片高度' });
    fireEvent.pointerDown(heightHandle, { clientY: 120 });
    fireEvent.pointerMove(window, { clientY: 210 });
    fireEvent.pointerUp(window);
    await waitFor(() => {
      expect(imageBlock.style.getPropertyValue('--slack-canvas-image-height')).toBe('450px');
    });

    const cornerHandle = within(imageBlock).getByRole('button', { name: '拖拽调整图片宽高' });
    fireEvent.pointerDown(cornerHandle, { clientX: 260, clientY: 210 });
    fireEvent.pointerMove(window, { clientX: 300, clientY: 250 });
    fireEvent.pointerUp(window);
    await waitFor(() => {
      expect(imageBlock.style.getPropertyValue('--slack-canvas-image-width')).toBe('840px');
      expect(imageBlock.style.getPropertyValue('--slack-canvas-image-height')).toBe('490px');
    });

    fireEvent.pointerDown(widthHandle, { clientX: 300 });
    fireEvent.pointerMove(window, { clientX: 1260 });
    fireEvent.pointerUp(window);
    await waitFor(() => {
      expect(imageBlock.style.getPropertyValue('--slack-canvas-image-width')).toBe('1800px');
    });

    await userEvent.click(within(canvasRegion).getByRole('textbox', { name: '编辑块：验证假设' }));
    expect(within(imageBlock).queryByRole('button', { name: '拖拽调整图片宽度' })).toBeNull();
    expect(within(imageBlock).queryByRole('button', { name: '拖拽调整图片高度' })).toBeNull();
    expect(within(imageBlock).queryByRole('button', { name: '拖拽调整图片宽高' })).toBeNull();

    await userEvent.type(slashCommandInput, '/');
    const attachmentMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    const directAttachmentPicker = vi.fn();
    directAttachmentInput.showPicker = directAttachmentPicker;
    await userEvent.click(within(attachmentMenu).getByRole('menuitem', { name: '附件' }));
    expect(directAttachmentPicker).toHaveBeenCalledTimes(1);
    await userEvent.upload(
      directAttachmentInput,
      new File(['brief'], 'handoff-brief.pdf', { type: 'application/pdf' }),
    );

    const attachment = await within(canvasRegion).findByRole('link', { name: '附件：handoff-brief.pdf' });
    expect(attachment.getAttribute('download')).toBe('handoff-brief.pdf');
    expect(attachment.getAttribute('href')).toContain('data:');
    expect(attachment.textContent).toContain('handoff-brief.pdf');
  });

  it('creates an image block when an image file is pasted into the document', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });
    const pastedImage = new File(['pasted-image'], 'clipboard-image.png', { type: 'image/png' });
    const pasteEvent = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(pasteEvent, 'clipboardData', {
      value: {
        files: [pastedImage],
        items: [
          {
            getAsFile: () => pastedImage,
            kind: 'file',
            type: 'image/png',
          },
        ],
      },
    });

    fireEvent(slashCommandInput, pasteEvent);

    const imageBlock = await within(canvasRegion).findByRole('figure', { name: '图片：clipboard-image.png' });
    expect(within(imageBlock).getByRole('img', { name: 'clipboard-image.png' })).toBeTruthy();
    expect(imageBlock.textContent).not.toContain('clipboard-image.png');
  });

  it('keeps repeated Enter inside a text block and uses Ctrl Enter for inline insertion', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const assumptionBlock = within(canvasRegion).getByRole('textbox', { name: '编辑块：验证假设' });
    const bottomSlashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;

    fireEvent.keyDown(assumptionBlock, { key: 'Enter' });
    expect(document.activeElement).not.toBe(bottomSlashCommandInput);
    fireEvent.keyDown(assumptionBlock, { key: 'Enter' });
    expect(
      within(canvasRegion).queryByRole('textbox', {
        name: '当前行输入 / 添加块：验证假设',
      }),
    ).toBeNull();

    fireEvent.keyDown(assumptionBlock, { ctrlKey: true, key: 'Enter' });

    const currentLineSlashCommandInput = within(canvasRegion).getByRole('textbox', {
      name: '当前行输入 / 添加块：验证假设',
    }) as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(currentLineSlashCommandInput));

    const blockList = currentLineSlashCommandInput.closest('.slack-canvas-block-list');
    expect(blockList?.children[0]?.getAttribute('aria-label')).toBe('文档块：验证假设');
    expect(blockList?.children[1]?.classList.contains('slack-canvas-inline-slash-command')).toBe(true);
    expect(blockList?.children[2]?.getAttribute('aria-label')).toBe('文档块：实验闭环');

    await userEvent.type(currentLineSlashCommandInput, '/');
    const inlineSlashCommand = currentLineSlashCommandInput.closest('.slack-canvas-inline-slash-command') as HTMLElement;
    expect(within(inlineSlashCommand).getByRole('menu', { name: '文档块类型菜单' })).toBeTruthy();
  });

  it('supports multi-selecting document blocks for copy, paste, and delete operations', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const firstBlock = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    const secondBlock = within(canvasRegion).getByRole('group', { name: '文档块：实验闭环' });

    await userEvent.click(firstBlock);
    await userEvent.keyboard('{Meta>}');
    await userEvent.click(secondBlock);
    await userEvent.keyboard('{/Meta}');

    expect(firstBlock.classList.contains('selected')).toBe(true);
    expect(secondBlock.classList.contains('selected')).toBe(true);

    const multiBlockToolbar = within(canvasRegion).getByRole('toolbar', { name: '2 个块操作' });
    await userEvent.click(within(multiBlockToolbar).getByRole('button', { name: '复制选中的 2 个块' }));
    await userEvent.click(within(multiBlockToolbar).getByRole('button', { name: '粘贴 2 个块到下方：实验闭环' }));

    expect(await within(canvasRegion).findAllByRole('textbox', { name: '编辑块：验证假设' })).toHaveLength(2);
    expect(await within(canvasRegion).findAllByRole('textbox', { name: '编辑块：实验闭环' })).toHaveLength(2);

    const pastedBlockToolbar = within(canvasRegion).getByRole('toolbar', { name: '2 个块操作' });
    await userEvent.click(within(pastedBlockToolbar).getByRole('button', { name: '删除选中的 2 个块' }));
    const confirmDialog = await screen.findByRole('dialog', { name: '确认删除 2 个块' });
    await userEvent.click(within(confirmDialog).getByRole('button', { name: '确认删除' }));

    expect(within(canvasRegion).getAllByRole('textbox', { name: '编辑块：验证假设' })).toHaveLength(1);
    expect(within(canvasRegion).getAllByRole('textbox', { name: '编辑块：实验闭环' })).toHaveLength(1);
  });

  it('copies and opens deep links to channel document blocks', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find((canvas) => canvas.channelId === 'channel-sales');
    const targetBlock = snapshot.channelCanvasBlocks.find(
      (block) => block.canvasId === targetCanvas?.id && block.title === '验证假设',
    );
    if (!targetCanvas || !targetBlock) {
      throw new Error('Expected a sales channel canvas block fixture.');
    }
    const expectedHash = buildChannelArtifactPageHash({
      artifactId: targetCanvas.id,
      blockId: targetBlock.id,
      channelId: 'channel-sales',
      kind: 'canvas',
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    await renderChannelSuiteApp();
    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const targetBlockGroup = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    await userEvent.click(targetBlockGroup);
    const blockToolbar = within(targetBlockGroup).getByRole('toolbar', { name: '验证假设 块操作' });
    await userEvent.click(within(blockToolbar).getByRole('button', { name: '打开块更多操作：验证假设' }));
    const blockMenu = within(targetBlockGroup).getByRole('menu', { name: '验证假设 块更多操作' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '复制块链接' }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(expectedHash));

    cleanup();
    window.history.replaceState(null, '', expectedHash);
    await renderChannelSuiteShell({
      uiState: {
        activeChannelTab: 'discussion',
        activeView: 'channels',
        selectedChannelId: 'channel-ops',
      },
    });
    const restoredCanvasRegion = await screen.findByRole('region', { name: '频道文档' });
    await waitFor(() =>
      expect(
        within(restoredCanvasRegion)
          .getByRole('group', { name: '文档块：验证假设' })
          .classList.contains('selected'),
      ).toBe(true),
    );
    expect(await within(restoredCanvasRegion).findByText('已定位文档块')).toBeTruthy();
    await waitFor(() => expect(window.location.hash).toBe(''));
  });

  it('renders document block link previews in channel messages and opens the target block', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const targetCanvas = snapshot.channelCanvases.find((canvas) => canvas.channelId === 'channel-sales');
    const targetBlock = snapshot.channelCanvasBlocks.find(
      (block) => block.canvasId === targetCanvas?.id && block.title === '验证假设',
    );
    if (!targetCanvas || !targetBlock) {
      throw new Error('Expected a sales channel canvas block fixture.');
    }
    const targetHash = buildChannelArtifactPageHash({
      artifactId: targetCanvas.id,
      blockId: targetBlock.id,
      channelId: 'channel-sales',
      kind: 'canvas',
    });
    const linkMessage: ChannelMessage = {
      id: 'message-sales-block-link-preview',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: `请看文档块链接 ${targetHash}`,
      createdAt: '2026-05-24T08:14:00.000Z',
      kind: 'message',
    };

    await renderChannelSuiteShell({
      channelMessages: [...snapshot.channelMessages, linkMessage],
      uiState: {
        activeChannelTab: 'discussion',
        activeView: 'channels',
        selectedChannelId: 'channel-sales',
      },
    });

    const messageBubble = await screen.findByRole('article', { name: /频道消息：请看文档块链接/ });
    const previewList = within(messageBubble).getByRole('list', { name: '消息中的文档块链接' });
    expect(within(previewList).getByText('验证假设')).toBeTruthy();
    expect(within(previewList).getByText('Idea 验证文档 · B2C')).toBeTruthy();

    await userEvent.click(within(previewList).getByRole('button', { name: '打开文档块：验证假设' }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    await waitFor(() =>
      expect(
        within(canvasRegion)
          .getByRole('group', { name: '文档块：验证假设' })
          .classList.contains('selected'),
      ).toBe(true),
    );
    expect(await within(canvasRegion).findByText('已定位文档块')).toBeTruthy();
    await waitFor(() => expect(window.location.hash).toBe(''));
  });

  it('selects document blocks by dragging across the document block area', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const firstBlock = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    const secondBlock = within(canvasRegion).getByRole('group', { name: '文档块：实验闭环' });
    const blockList = firstBlock.closest('.slack-canvas-block-list') as HTMLElement;
    const createRect = (left: number, top: number, width: number, height: number): DOMRect => ({
      bottom: top + height,
      height,
      left,
      right: left + width,
      toJSON: () => ({}),
      top,
      width,
      x: left,
      y: top,
    });

    vi.spyOn(blockList, 'getBoundingClientRect').mockReturnValue(createRect(0, 0, 640, 240));
    vi.spyOn(firstBlock, 'getBoundingClientRect').mockReturnValue(createRect(0, 12, 640, 56));
    vi.spyOn(secondBlock, 'getBoundingClientRect').mockReturnValue(createRect(0, 78, 640, 62));

    const firstBlockBody = within(firstBlock).getByRole('textbox', { name: '编辑块：验证假设' });

    fireEvent.pointerDown(firstBlockBody, { button: 0, clientX: 48, clientY: 44, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 48, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(window, { clientX: 48, clientY: 100, pointerId: 1 });

    expect(firstBlock.classList.contains('selected')).toBe(true);
    expect(secondBlock.classList.contains('selected')).toBe(true);
    expect(within(canvasRegion).getByRole('toolbar', { name: '2 个块操作' })).toBeTruthy();
    const lineSelections = Array.from(canvasRegion.querySelectorAll<HTMLElement>('.slack-canvas-block-line-selection'));
    expect(lineSelections).toHaveLength(2);
    expect(lineSelections[0].style.top).toBe('32px');
    expect(lineSelections[0].style.height).toBe('24px');
    expect(lineSelections[1].style.top).toBe('0px');
    expect(lineSelections[1].style.height).toBe('22px');
    expect(canvasRegion.querySelector('.slack-canvas-block-drag-selection')).toBeNull();
    const nativeSelectedText = window.getSelection()?.toString() ?? '';
    expect(nativeSelectedText).toContain('明确待验证假设');
    expect(nativeSelectedText).toContain('实验完成后将结论同步回 Idea 证据');
    expect(nativeSelectedText).not.toContain('块标题');
    expect(nativeSelectedText).not.toContain('⋮⋮');
  });

  it('keeps table cell drag selection from starting document block drag selection', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const tableShell = tableBlock.closest('[data-canvas-block-id]') as HTMLElement;
    const blockList = tableShell.closest('.slack-canvas-block-list') as HTMLElement;
    const createRect = (left: number, top: number, width: number, height: number): DOMRect => ({
      bottom: top + height,
      height,
      left,
      right: left + width,
      toJSON: () => ({}),
      top,
      width,
      x: left,
      y: top,
    });

    vi.spyOn(blockList, 'getBoundingClientRect').mockReturnValue(createRect(0, 0, 640, 240));
    vi.spyOn(tableShell, 'getBoundingClientRect').mockReturnValue(createRect(0, 24, 640, 120));

    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLTextAreaElement;
    const originalElementFromPoint = document.elementFromPoint;
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: vi.fn((clientX: number) => (clientX > 160 ? secondBodyCell : firstBodyCell)),
    });

    fireEvent.pointerDown(firstBodyCell, { button: 0, clientX: 96, clientY: 96, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 220, clientY: 112, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 220, clientY: 112, pointerId: 1 });

    expect(firstBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(secondBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选 1 行 x 2 列');
    expect(canvasRegion.querySelector('.slack-canvas-block-line-selection')).toBeNull();
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: originalElementFromPoint,
    });
  });

  it('selects multiple table cells through mouse drag events', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLTextAreaElement;
    const originalElementFromPoint = document.elementFromPoint;
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: vi.fn((clientX: number) => (clientX > 160 ? secondBodyCell : firstBodyCell)),
    });

    fireEvent.mouseDown(firstBodyCell, { button: 0, clientX: 96, clientY: 96 });
    fireEvent.mouseMove(document, { clientX: 220, clientY: 112 });
    fireEvent.mouseUp(document, { clientX: 220, clientY: 112 });

    expect(firstBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(secondBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选 1 行 x 2 列');
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: originalElementFromPoint,
    });
  });

  it('extends table cell selection from the mouseup endpoint when drag move events are sparse', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLTextAreaElement;
    const originalElementFromPoint = document.elementFromPoint;
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: vi.fn((clientX: number) => (clientX > 160 ? secondBodyCell : firstBodyCell)),
    });

    fireEvent.mouseDown(firstBodyCell, { button: 0, clientX: 96, clientY: 96 });
    fireEvent.mouseUp(document, { clientX: 220, clientY: 112 });

    expect(firstBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(secondBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选 1 行 x 2 列');
    Object.defineProperty(document, 'elementFromPoint', {
      configurable: true,
      value: originalElementFromPoint,
    });
  });

  it('supports keyboard cell navigation and shift-arrow table range selection', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLTextAreaElement;

    await userEvent.click(firstBodyCell);
    await userEvent.keyboard('{ArrowRight}');

    await waitFor(() => expect(document.activeElement).toBe(secondBodyCell));
    expect(secondBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选第 2 行第 2 列');

    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');

    await waitFor(() => expect(document.activeElement).toBe(firstBodyCell));
    expect(firstBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(secondBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选 1 行 x 2 列');
  });

  it('supports spreadsheet-style tab navigation and appends a row from the final table cell', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLTextAreaElement;

    await userEvent.click(firstBodyCell);
    await userEvent.keyboard('{Tab}');

    await waitFor(() => expect(document.activeElement).toBe(secondBodyCell));
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选第 2 行第 2 列');

    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await waitFor(() => expect(document.activeElement).toBe(firstBodyCell));
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选第 2 行第 1 列');

    await userEvent.keyboard('{Tab}');
    await waitFor(() => expect(document.activeElement).toBe(secondBodyCell));
    await userEvent.keyboard('{Tab}');

    const appendedRowFirstCell = await within(tableBlock).findByRole('textbox', {
      name: '表格单元格：第 3 行第 1 列',
    });
    await waitFor(() => expect(document.activeElement).toBe(appendedRowFirstCell));
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选第 3 行第 1 列');
  });

  it('keeps table controls hidden outside edit mode and supports resizing the table width', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });
    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const tableEditor = tableBlock.closest('.slack-canvas-table-editor') as HTMLElement;
    const tableViewport = tableBlock.closest('.slack-canvas-table-viewport') as HTMLElement;
    const firstCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 1 列',
    });

    expect(tableViewport).toBeTruthy();
    expect(within(canvasRegion).queryByRole('toolbar', { name: '表格工具：表格' })).toBeNull();
    expect(within(tableBlock).queryByRole('button', { name: '选择第 1 行：表格' })).toBeNull();
    expect(within(tableBlock).queryByRole('button', { name: '选择第 1 列：表格' })).toBeNull();
    expect(within(tableEditor).getByRole('button', { name: '最大化表格：表格' })).toBeTruthy();
    expect(tableEditor.classList.contains('editing')).toBe(false);

    await userEvent.click(firstCell);
    expect(within(canvasRegion).getByRole('toolbar', { name: '表格工具：表格' })).toBeTruthy();
    expect(within(tableBlock).getByRole('button', { name: '选择第 1 行：表格' })).toBeTruthy();
    expect(within(tableBlock).getByRole('button', { name: '选择第 1 列：表格' })).toBeTruthy();
    expect(tableEditor.classList.contains('editing')).toBe(true);

    const resizeHandle = within(tableEditor).getByRole('separator', { name: '调整表格宽度：表格' });
    fireEvent.pointerDown(resizeHandle, { clientX: 700, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 820, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 820, pointerId: 1 });
    expect(tableEditor.style.width).toBe('');
    expect(tableEditor.style.getPropertyValue('--slack-canvas-table-width')).toBe('760px');

    await userEvent.click(slashCommandInput);
    expect(within(canvasRegion).queryByRole('toolbar', { name: '表格工具：表格' })).toBeNull();
    expect(within(tableBlock).queryByRole('button', { name: '选择第 1 行：表格' })).toBeNull();
    expect(within(tableBlock).queryByRole('button', { name: '选择第 1 列：表格' })).toBeNull();
    expect(tableEditor.classList.contains('editing')).toBe(false);

    await userEvent.click(within(tableEditor).getByRole('button', { name: '最大化表格：表格' }));
    const maximizedTableDialog = await screen.findByRole('dialog', { name: '表格最大化：表格' });
    expect(within(maximizedTableDialog).getByRole('table', { name: '表格：表格' })).toBeTruthy();
    expect(tableEditor.style.getPropertyValue('--slack-canvas-table-width')).toBe('760px');
    await userEvent.click(within(maximizedTableDialog).getByRole('button', { name: '退出表格最大化：表格' }));
    expect(screen.queryByRole('dialog', { name: '表格最大化：表格' })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ body?: string; tableMetadata?: { tableWidth?: number }; title?: string }>;
      };
      expect(
        saved.channelCanvasBlocks?.some(
          (block) =>
            block.title === '表格' &&
            !block.body?.includes('cognitive-os-table-meta') &&
            block.tableMetadata?.tableWidth === 760,
        ),
      ).toBe(true);
    });
  });

  it('creates typed document blocks from the slash menu', async () => {
    const consoleErrors = captureConsoleErrors();

    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '待办事项' }));

    const todoCheckbox = (await within(canvasRegion).findByRole('checkbox', {
      name: '完成待办事项',
    })) as HTMLInputElement;
    const todoText = within(canvasRegion).getByRole('textbox', { name: '待办文字：待办事项' }) as HTMLInputElement;
    expect(todoCheckbox.checked).toBe(false);
    expect(todoText.value).toBe('');
    expect(within(canvasRegion).queryByDisplayValue('- [ ] ')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(todoText));

    await userEvent.type(todoText, '跟进预算委员会访谈{enter}');
    const nextTodoText = within(canvasRegion).getByRole('textbox', {
      name: '待办文字：待办事项 2',
    }) as HTMLInputElement;
    expect(nextTodoText.value).toBe('');
    await waitFor(() => expect(document.activeElement).toBe(nextTodoText));
    await userEvent.click(todoCheckbox);
    expect(todoCheckbox.checked).toBe(true);
    expect(todoText.value).toBe('跟进预算委员会访谈');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ body?: string; title?: string }>;
      };
      expect(
        saved.channelCanvasBlocks?.some(
          (block) => block.title === '待办事项' && block.body === '- [x] 跟进预算委员会访谈\n- [ ] ',
        ),
      ).toBe(true);
    });

    await userEvent.type(slashCommandInput, '/');
    const secondBlockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(secondBlockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstHeaderCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 1 列',
    }) as HTMLInputElement;
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLInputElement;
    expect(firstHeaderCell.value).toBe('列 1');
    expect(firstBodyCell.value).toBe('');
    expect(within(canvasRegion).queryByDisplayValue('| 列 1 | 列 2 |')).toBeNull();

    await userEvent.type(firstBodyCell, '数据');
    expect(firstBodyCell.value).toBe('数据');

    expect(within(tableBlock).queryByRole('button', { name: '添加表格行：表格' })).toBeNull();
    expect(within(tableBlock).queryByRole('button', { name: '添加表格列：表格' })).toBeNull();

    const rowEndCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLInputElement;
    await userEvent.click(rowEndCell);
    await userEvent.keyboard('{Enter}');
    expect(rowEndCell.value).toBe('\n');
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '在当前行下方插入行：表格' }));
    const addedRowCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 3 行第 2 列',
    }) as HTMLInputElement;
    expect(addedRowCell.value).toBe('');
    await waitFor(() => expect(document.activeElement).toBe(addedRowCell));

    const secondHeaderCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 2 列',
    }) as HTMLInputElement;
    await userEvent.click(secondHeaderCell);
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '在当前列右侧插入列：表格' }));
    const addedColumnHeader = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 3 列',
    }) as HTMLInputElement;
    const addedColumnBody = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 3 列',
    }) as HTMLInputElement;
    expect(addedColumnHeader.value).toBe('');
    expect(addedColumnBody.value).toBe('');
    await waitFor(() => expect(document.activeElement).toBe(addedColumnHeader));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ body?: string; title?: string }>;
      };
      expect(
        saved.channelCanvasBlocks?.some((block) => block.title === '表格' && block.body?.includes('| 数据 | <br> |')),
      ).toBe(true);
    });
    expect(messagesMatching(consoleErrors.messages(), 'not wrapped in act')).toEqual([]);
  });

  it('opens a single role agent chat from the secondary agent menu before producing content', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;

    await userEvent.type(slashCommandInput, '/agent');
    const agentMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    expect(within(agentMenu).getByRole('menuitem', { name: '邀请 Agent' })).toBeTruthy();
    expect(within(agentMenu).queryByRole('menuitem', { name: '产品经理 Agent' })).toBeNull();

    await userEvent.click(within(agentMenu).getByRole('menuitem', { name: '邀请 Agent' }));
    const agentRoleMenu = within(canvasRegion).getByRole('menu', { name: '选择文档 Agent' });
    expect(within(agentRoleMenu).getByRole('menuitem', { name: '产品经理 Agent' })).toBeTruthy();
    expect(within(agentRoleMenu).getByRole('menuitem', { name: '数据分析师 Agent' })).toBeTruthy();
    expect(within(agentRoleMenu).getByRole('menuitem', { name: 'UED Agent' })).toBeTruthy();
    expect(within(agentRoleMenu).getByRole('menuitem', { name: '架构师 Agent' })).toBeTruthy();
    expect(within(agentRoleMenu).getByRole('menuitem', { name: '开发工程师 Agent' })).toBeTruthy();

    await userEvent.click(within(agentRoleMenu).getByRole('menuitem', { name: '产品经理 Agent' }));

    const agentChat = await within(canvasRegion).findByRole('region', { name: '产品经理 Agent 对话' });
    expect(within(agentChat).getAllByText('产品经理 Agent').length).toBeGreaterThan(0);
    expect(within(agentChat).getByText('我可以先和你确认要补充什么，再把结果写入文档。')).toBeTruthy();
    expect(within(agentChat).queryByRole('button', { name: '添加 Agent' })).toBeNull();
    expect(within(agentChat).queryByRole('button', { name: '邀请用户' })).toBeNull();
    expect(within(canvasRegion).queryByRole('textbox', { name: '编辑块：产品经理 Agent 产出' })).toBeNull();

    const agentPromptInput = within(agentChat).getByRole('textbox', { name: '对产品经理 Agent 说' });
    await userEvent.type(agentPromptInput, '帮我补充预算委员会复述材料和成功指标');
    await userEvent.click(within(agentChat).getByRole('button', { name: '生成文档内容' }));

    expect(await within(agentChat).findByText('原型模式：已用本地规则生成草案，确认后才会写入文档。')).toBeTruthy();
    expect(within(agentChat).getByText(/已生成草案：/)).toBeTruthy();
    expect(within(agentChat).getByText('等待人工确认')).toBeTruthy();

    const previewCard = await within(canvasRegion).findByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    expect(within(previewCard).getByText('草案待确认')).toBeTruthy();
    expect(within(previewCard).getByText('确认前不会写入文档 · 写入将记录来源与审计')).toBeTruthy();
    expect(within(previewCard).getByText('agent:document-agent-product_manager')).toBeTruthy();
    expect(within(canvasRegion).queryByRole('textbox', { name: '编辑块：产品经理 Agent 产出' })).toBeNull();

    await userEvent.click(within(previewCard).getByRole('button', { name: '插入下方' }));

    expect((await within(agentChat).findAllByText(/已写入文档：/)).length).toBeGreaterThan(0);
    expect(within(canvasRegion).queryByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' })).toBeNull();
    const productAgentBlock = await within(canvasRegion).findByRole('textbox', {
      name: '编辑块：产品经理 Agent 产出',
    });
    expect(productAgentBlock.textContent).toContain('从产品经理视角');
    expect(productAgentBlock.textContent).toContain('帮我补充预算委员会复述材料和成功指标');
    expect(productAgentBlock.textContent).toContain('补充用户、场景、成功指标和决策口径');
    expect(slashCommandInput.value).toBe('');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: Array<{ action?: string; summary?: string }>;
        channelCanvasBlocks?: Array<{ body?: string; sourceRefs?: string[]; title?: string }>;
      };
      expect(
        saved.channelCanvasBlocks?.some(
          (block) =>
            block.title === '产品经理 Agent 产出' &&
            block.body?.includes('从产品经理视角') &&
            block.body?.includes('帮我补充预算委员会复述材料和成功指标') &&
            block.body?.includes('补充用户、场景、成功指标和决策口径') &&
            block.sourceRefs?.includes('agent:document-agent-product_manager') &&
            block.sourceRefs?.some((ref) => ref.startsWith('agent-draft:')),
        ),
      ).toBe(true);
      expect(
        saved.auditEvents?.some(
          (event) => event.action === 'channel_canvas.agent_draft_applied' && event.summary?.includes('产品经理 Agent'),
        ),
      ).toBe(true);
    });
  }, 15000);

  it('discards a role agent draft without writing anything into the document', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    await userEvent.type(slashCommandInput, '/agent');
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '邀请 Agent' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '产品经理 Agent' }));
    const agentChat = await within(canvasRegion).findByRole('region', { name: '产品经理 Agent 对话' });
    await userEvent.type(within(agentChat).getByRole('textbox', { name: '对产品经理 Agent 说' }), '帮我补充预算材料');
    await userEvent.click(within(agentChat).getByRole('button', { name: '生成文档内容' }));

    const previewCard = await within(canvasRegion).findByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    await userEvent.click(within(previewCard).getByRole('button', { name: '丢弃' }));

    expect(within(canvasRegion).queryByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' })).toBeNull();
    expect(within(canvasRegion).queryByRole('textbox', { name: '编辑块：产品经理 Agent 产出' })).toBeNull();
    expect(await within(agentChat).findByText('已丢弃草案，未写入文档。')).toBeTruthy();
    expect(within(agentChat).getAllByText('已退回').length).toBeGreaterThan(0);

    const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
      channelCanvasBlocks?: Array<{ title?: string }>;
    };
    expect(saved.channelCanvasBlocks?.some((block) => block.title === '产品经理 Agent 产出')).toBe(false);
  }, 15000);

  it('uses the backend ChatGPT document agent when a role agent generates document content', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-chatgpt-agent');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeChannelTab: 'canvas' as const,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-channel-suite-chatgpt-agent/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (
        url.endsWith('/api/workspaces/ws-app-channel-suite-chatgpt-agent/agent-chatgpt/document-draft') &&
        method === 'POST'
      ) {
        return jsonResponse({
          content: '<p><strong>ChatGPT 已补充：</strong>预算委员会需要能复述的成功指标。</p>',
          model: 'gpt-5.2',
          provider: 'openai',
        });
      }
      if (url.includes('/api/workspaces/ws-app-channel-suite-chatgpt-agent/resources/') && method !== 'GET') {
        return jsonResponse({ resource: body ?? {} });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/readiness')) {
        return jsonResponse({ ok: true, status: 'ready' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    await userEvent.type(slashCommandInput, '/agent');
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '邀请 Agent' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '产品经理 Agent' }));
    const agentChat = await within(canvasRegion).findByRole('region', { name: '产品经理 Agent 对话' });
    await userEvent.type(within(agentChat).getByRole('textbox', { name: '对产品经理 Agent 说' }), '补充预算委员会复述材料');
    await userEvent.click(within(agentChat).getByRole('button', { name: '生成文档内容' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith('/api/workspaces/ws-app-channel-suite-chatgpt-agent/agent-chatgpt/document-draft'),
        ),
      ).toBe(true);
    });
    expect(
      requests.find((request) => request.url.endsWith('/agent-chatgpt/document-draft') && request.method === 'POST')
        ?.body,
    ).toMatchObject({
      documentTitle: 'Idea 验证文档',
      roleFocus: '补充用户、场景、成功指标和决策口径',
      roleLabel: '产品经理 Agent',
      userPrompt: '补充预算委员会复述材料',
      collaborators: expect.arrayContaining([
        expect.objectContaining({ label: '产品经理 Agent', type: 'agent' }),
        expect.objectContaining({ label: '你', type: 'user' }),
      ]),
    });
    expect(
      (requests.find((request) => request.url.endsWith('/agent-chatgpt/document-draft') && request.method === 'POST')
        ?.body as { contextBlocks?: unknown[] }).contextBlocks,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: '验证假设',
        }),
      ]),
    );
    expect(await within(agentChat).findByText('已由 ChatGPT 真实模型生成草案，确认后才会写入文档。')).toBeTruthy();
    const previewCard = await within(canvasRegion).findByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    expect(within(previewCard).getByText('ChatGPT 已补充：', { exact: false })).toBeTruthy();
    expect(within(canvasRegion).queryByRole('textbox', { name: '编辑块：产品经理 Agent 产出' })).toBeNull();

    await userEvent.click(within(previewCard).getByRole('button', { name: '插入下方' }));

    expect((await within(agentChat).findAllByText(/已写入文档：/)).length).toBeGreaterThan(0);
    const writtenBlock = await within(canvasRegion).findByRole('textbox', { name: '编辑块：产品经理 Agent 产出' });
    expect(writtenBlock.textContent).toContain('ChatGPT 已补充：');
  }, 15000);

  it('keeps role agent conversation history and sends it with follow-up document actions', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-agent-conversation');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeChannelTab: 'canvas' as const,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });
      const agentRequestCount = requests.filter((request) => request.url.endsWith('/agent-chatgpt/document-draft')).length;

      if (url.endsWith('/api/workspaces/ws-app-channel-suite-agent-conversation/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (
        url.endsWith('/api/workspaces/ws-app-channel-suite-agent-conversation/agent-chatgpt/document-draft') &&
        method === 'POST'
      ) {
        return jsonResponse({
          content:
            agentRequestCount === 1
              ? '<p><strong>第一轮成功指标：</strong>预算委员会可复述 ROI 证据。</p>'
              : '<p><strong>第二轮风险补充：</strong>需要明确样本量和决策人。</p>',
          model: 'gpt-5.2',
          provider: 'openai',
        });
      }
      if (url.includes('/api/workspaces/ws-app-channel-suite-agent-conversation/resources/') && method !== 'GET') {
        return jsonResponse({ resource: body ?? {} });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/readiness')) {
        return jsonResponse({ ok: true, status: 'ready' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });
    await userEvent.type(slashCommandInput, '/agent');
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '邀请 Agent' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '产品经理 Agent' }));
    const agentChat = await within(canvasRegion).findByRole('region', { name: '产品经理 Agent 对话' });
    const agentPromptInput = within(agentChat).getByRole('textbox', { name: '对产品经理 Agent 说' }) as HTMLTextAreaElement;

    await userEvent.type(agentPromptInput, '补充预算委员会复述材料');
    await userEvent.click(within(agentChat).getByRole('button', { name: '生成文档内容' }));

    expect(await within(agentChat).findByText('补充预算委员会复述材料')).toBeTruthy();
    expect((await within(agentChat).findAllByText(/已生成草案：第一轮成功指标/)).length).toBeGreaterThan(0);
    expect(agentPromptInput.value).toBe('');
    const firstPreviewCard = await within(canvasRegion).findByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    await userEvent.click(within(firstPreviewCard).getByRole('button', { name: '插入下方' }));
    expect((await within(agentChat).findAllByText(/已写入文档：第一轮成功指标/)).length).toBeGreaterThan(0);

    await userEvent.type(agentPromptInput, '再补充风险前提');
    await userEvent.click(within(agentChat).getByRole('button', { name: '生成文档内容' }));

    expect((await within(agentChat).findAllByText(/已生成草案：第二轮风险补充/)).length).toBeGreaterThan(0);
    const agentRequests = requests.filter(
      (request) => request.url.endsWith('/agent-chatgpt/document-draft') && request.method === 'POST',
    );
    expect(agentRequests).toHaveLength(2);
    expect((agentRequests[1].body as { conversationMessages?: unknown[] }).conversationMessages).toEqual([
      { content: '补充预算委员会复述材料', role: 'user' },
      { content: expect.stringContaining('第一轮成功指标'), role: 'assistant' },
      { content: '再补充风险前提', role: 'user' },
    ]);
    expect(agentRequests[1].body).toMatchObject({
      roleLabel: '产品经理 Agent',
      collaborators: expect.arrayContaining([
        expect.objectContaining({ label: '产品经理 Agent', type: 'agent' }),
        expect.objectContaining({ label: '你', type: 'user' }),
      ]),
    });
    expect(JSON.stringify(agentRequests[1].body)).not.toContain('数据分析师 Agent');

    const secondPreviewCard = await within(canvasRegion).findByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' });
    await userEvent.click(within(secondPreviewCard).getByRole('button', { name: '插入下方' }));
    expect(await within(canvasRegion).findAllByRole('textbox', { name: '编辑块：产品经理 Agent 产出' })).toHaveLength(2);
  }, 15000);

  it('shows the backend ChatGPT error without writing local fake agent content', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-chatgpt-agent-error');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeChannelTab: 'canvas' as const,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;

      if (url.endsWith('/api/workspaces/ws-app-channel-suite-chatgpt-agent-error/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (
        url.endsWith('/api/workspaces/ws-app-channel-suite-chatgpt-agent-error/agent-chatgpt/document-draft') &&
        method === 'POST'
      ) {
        return jsonResponse({ error: 'OpenAI Responses API: Internal server error' }, 502);
      }
      if (url.includes('/api/workspaces/ws-app-channel-suite-chatgpt-agent-error/resources/') && method !== 'GET') {
        return jsonResponse({ resource: body ?? {} });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/readiness')) {
        return jsonResponse({ ok: true, status: 'ready' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });
    await userEvent.type(slashCommandInput, '/agent');
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '邀请 Agent' }));
    await userEvent.click(within(canvasRegion).getByRole('menuitem', { name: '产品经理 Agent' }));
    const agentChat = await within(canvasRegion).findByRole('region', { name: '产品经理 Agent 对话' });
    const agentPromptInput = within(agentChat).getByRole('textbox', { name: '对产品经理 Agent 说' }) as HTMLTextAreaElement;
    await userEvent.type(agentPromptInput, '补充预算委员会复述材料');
    await userEvent.click(within(agentChat).getByRole('button', { name: '生成文档内容' }));

    expect(
      await within(agentChat).findByText('ChatGPT 调用失败（OpenAI Responses API: Internal server error），未写入本地模拟内容。'),
    ).toBeTruthy();
    expect(agentPromptInput.value).toBe('补充预算委员会复述材料');
    expect(within(canvasRegion).queryByRole('region', { name: 'AI 草案预览：产品经理 Agent 产出' })).toBeNull();
    expect(within(canvasRegion).queryByRole('textbox', {
      name: '编辑块：产品经理 Agent 产出',
    })).toBeNull();
  });

  it('embeds an editable channel List block in documents', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: 'List' }));

    const listEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：项目任务表' });
    expect(within(listEmbed).getByRole('table', { name: '文档 List 表：项目任务表' })).toBeTruthy();
    await userEvent.click(within(listEmbed).getByRole('button', { name: '添加项目：项目任务表' }));
    const listNameInput = await within(listEmbed).findByRole('textbox', { name: /编辑名称：/ });
    expect(listNameInput.classList.contains('slack-canvas-list-embed-cell-input')).toBe(true);
    expect(within(listEmbed).getByRole('columnheader', { name: '假设' })).toBeTruthy();
    expect(within(listEmbed).getByRole('columnheader', { name: '成功指标' })).toBeTruthy();
    expect(within(listEmbed).queryByDisplayValue('| 列 1 | 列 2 |')).toBeNull();

    expect(screen.getByRole('region', { name: '频道文档' })).toBeTruthy();

    const nameInput = (await within(listEmbed).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, '客户访谈跟进');
    expect(nameInput.value).toBe('客户访谈跟进');

    const metricInput = within(listEmbed).getByRole('textbox', {
      name: '编辑成功指标：客户访谈跟进',
    }) as HTMLInputElement;
    await userEvent.clear(metricInput);
    await userEvent.type(metricInput, '访谈完成率 80%');
    expect(metricInput.value).toBe('访谈完成率 80%');

    const listPicker = within(listEmbed).getByRole('combobox', { name: '选择文档 List' }) as HTMLSelectElement;
    await userEvent.selectOptions(listPicker, 'list-channel-sales-decision_tracker');
    const decisionListEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：决策记录表' });
    expect(within(decisionListEmbed).getByRole('columnheader', { name: '决策' })).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ body?: string; kind?: string; title?: string }>;
        channelListItems?: Array<{ fieldValues?: Record<string, unknown>; title?: string }>;
      };
      expect(
        saved.channelCanvasBlocks?.some(
          (block) => block.kind === 'list_ref' && block.body === 'list:list-channel-sales-decision_tracker',
        ),
      ).toBe(true);
      expect(
        saved.channelListItems?.some(
          (item) => item.title === '客户访谈跟进' && item.fieldValues?.metric === '访谈完成率 80%',
        ),
      ).toBe(true);
    });
  });

  it('creates a new List from an embedded document List block without leaving documents', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: 'List' }));

    const listEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：项目任务表' });
    await userEvent.click(within(listEmbed).getByRole('button', { name: '新建 List：项目任务表' }));

    const createdListEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：未命名表格' });
    expect(within(createdListEmbed).getByRole('columnheader', { name: '名称' })).toBeTruthy();
    expect(within(createdListEmbed).getByRole('columnheader', { name: '负责人' })).toBeTruthy();
    expect(screen.getByRole('region', { name: '频道文档' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: '频道 Lists' })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ body?: string; kind?: string }>;
        channelLists?: Array<{ id: string; title?: string }>;
      };
      const createdList = saved.channelLists?.find((list) => list.title === '未命名表格');
      expect(createdList).toBeTruthy();
      expect(
        saved.channelCanvasBlocks?.some(
          (block) => block.kind === 'list_ref' && createdList && block.body === `list:${createdList.id}`,
        ),
      ).toBe(true);
    });
  });

  it('renames an embedded document List inline', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: 'List' }));

    const listEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：项目任务表' });
    await userEvent.click(within(listEmbed).getByRole('button', { name: '新建 List：项目任务表' }));

    const createdListEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：未命名表格' });
    const titleInput = within(createdListEmbed).getByRole('textbox', { name: '文档 List 名称' }) as HTMLInputElement;
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, '预算跟进表');

    const renamedListEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：预算跟进表' });
    expect((within(renamedListEmbed).getByRole('textbox', { name: '文档 List 名称' }) as HTMLInputElement).value).toBe(
      '预算跟进表',
    );

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelLists?: Array<{ title?: string }>;
      };
      expect(saved.channelLists?.some((list) => list.title === '预算跟进表')).toBe(true);
    });
  });

  it('focuses the embedded document List title after creating a new List', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: 'List' }));

    const listEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：项目任务表' });
    await userEvent.click(within(listEmbed).getByRole('button', { name: '新建 List：项目任务表' }));

    const createdListEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：未命名表格' });
    const titleInput = within(createdListEmbed).getByRole('textbox', { name: '文档 List 名称' }) as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(titleInput));
    expect(titleInput.selectionStart).toBe(0);
    expect(titleInput.selectionEnd).toBe('未命名表格'.length);
  });

  it('restores document content from local draft when the backend is offline during refresh', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-offline-refresh');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const canvas =
      snapshot.channelCanvases.find((item) => item.purpose === 'idea_validation') ?? snapshot.channelCanvases[0];
    const canvasBlock =
      snapshot.channelCanvasBlocks.find((block) => block.canvasId === canvas.id && block.title === '验证假设') ??
      snapshot.channelCanvasBlocks[0];
    const offlineSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      channelCanvasBlocks: snapshot.channelCanvasBlocks.map((block) =>
        block.id === canvasBlock.id
          ? {
              ...block,
              body: '断网刷新后仍然保留的文档正文',
              updatedAt: '2026-05-24T08:20:00.000Z',
            }
          : block,
      ),
      uiState: {
        ...snapshot.uiState,
        activeChannelTab: 'canvas' as const,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    window.localStorage.setItem(COGNITIVE_OS_STORAGE_KEY, JSON.stringify(offlineSnapshot));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('backend offline');
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const restoredBlock = within(canvasRegion).getByRole('textbox', {
      name: `编辑块：${canvasBlock.title}`,
    });
    expect(restoredBlock.textContent).toBe('断网刷新后仍然保留的文档正文');
  });

  it('adds editable fields to an embedded document List block', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: 'List' }));

    const listEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：项目任务表' });
    await userEvent.click(within(listEmbed).getByRole('button', { name: '添加项目：项目任务表' }));
    const nameInput = (await within(listEmbed).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, '客户访谈跟进');

    await userEvent.click(within(listEmbed).getByRole('button', { name: '添加列：项目任务表' }));
    const fieldNameInput = within(listEmbed).getByRole('textbox', { name: '文档 List 列名称' }) as HTMLInputElement;
    await userEvent.type(fieldNameInput, '预算状态');
    await userEvent.click(within(listEmbed).getByRole('button', { name: '保存列：项目任务表' }));

    expect(within(listEmbed).getByRole('columnheader', { name: '预算状态' })).toBeTruthy();
    const budgetStatusInput = (await within(listEmbed).findByRole('textbox', {
      name: '编辑预算状态：客户访谈跟进',
    })) as HTMLInputElement;
    await userEvent.type(budgetStatusInput, '已确认');
    expect(budgetStatusInput.value).toBe('已确认');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelListItems?: Array<{ fieldValues?: Record<string, unknown>; title?: string }>;
        channelLists?: Array<{ fields?: Array<{ id: string; label: string }>; title?: string }>;
      };
      const projectList = saved.channelLists?.find((list) => list.title === '项目任务表');
      const field = projectList?.fields?.find((candidate) => candidate.label === '预算状态');
      expect(field).toBeTruthy();
      expect(
        saved.channelListItems?.some(
          (item) => item.title === '客户访谈跟进' && field && item.fieldValues?.[field.id] === '已确认',
        ),
      ).toBe(true);
    });
  });

  it('edits and deletes embedded document List fields from the column menu', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: 'List' }));

    const listEmbed = await within(canvasRegion).findByRole('region', { name: '文档 List：项目任务表' });
    await userEvent.click(within(listEmbed).getByRole('button', { name: '添加项目：项目任务表' }));
    const nameInput = (await within(listEmbed).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, '客户访谈跟进');

    await userEvent.click(within(listEmbed).getByRole('button', { name: '添加列：项目任务表' }));
    await userEvent.type(within(listEmbed).getByRole('textbox', { name: '文档 List 列名称' }), '预算状态');
    await userEvent.click(within(listEmbed).getByRole('button', { name: '保存列：项目任务表' }));

    await userEvent.click(within(listEmbed).getByRole('button', { name: '列设置：预算状态' }));
    const columnMenu = within(listEmbed).getByRole('menu', { name: '预算状态 列设置' });
    await userEvent.click(within(columnMenu).getByRole('menuitem', { name: '编辑列' }));

    const editDialog = await within(listEmbed).findByRole('dialog', { name: '编辑文档 List 列：预算状态' });
    const editNameInput = within(editDialog).getByRole('textbox', { name: '文档 List 编辑列名称' }) as HTMLInputElement;
    await userEvent.clear(editNameInput);
    await userEvent.type(editNameInput, '预算确认');
    await userEvent.click(within(editDialog).getByRole('button', { name: '保存编辑列：预算状态' }));

    expect(within(listEmbed).getByRole('columnheader', { name: '预算确认' })).toBeTruthy();
    const budgetConfirmInput = (await within(listEmbed).findByRole('textbox', {
      name: '编辑预算确认：客户访谈跟进',
    })) as HTMLInputElement;
    await userEvent.type(budgetConfirmInput, '已确认');

    await userEvent.click(within(listEmbed).getByRole('button', { name: '列设置：预算确认' }));
    const renamedColumnMenu = within(listEmbed).getByRole('menu', { name: '预算确认 列设置' });
    await userEvent.click(within(renamedColumnMenu).getByRole('menuitem', { name: '删除列' }));
    const deleteDialog = await within(listEmbed).findByRole('dialog', { name: '删除文档 List 列：预算确认' });
    await userEvent.click(within(deleteDialog).getByRole('button', { name: '确认删除列：预算确认' }));

    expect(within(listEmbed).queryByRole('columnheader', { name: '预算确认' })).toBeNull();
    expect(within(listEmbed).queryByRole('textbox', { name: '编辑预算确认：客户访谈跟进' })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelListItems?: Array<{ fieldValues?: Record<string, unknown>; title?: string }>;
        channelLists?: Array<{ fields?: Array<{ id: string; label: string }>; title?: string }>;
      };
      const projectList = saved.channelLists?.find((list) => list.title === '项目任务表');
      expect(projectList?.fields?.some((field) => field.label === '预算确认')).toBe(false);
      expect(
        saved.channelListItems?.some(
          (item) =>
            item.title === '客户访谈跟进' &&
            !Object.values(item.fieldValues ?? {}).some((value) => value === '已确认'),
        ),
      ).toBe(true);
    });
  });

  it('shows the document table toolbar and applies spreadsheet-style table operations', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstHeaderCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 1 列',
    }) as HTMLInputElement;
    const secondHeaderCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 2 列',
    }) as HTMLInputElement;
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLInputElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLInputElement;
    await userEvent.clear(firstHeaderCell);
    await userEvent.type(firstHeaderCell, '月份');
    await userEvent.clear(secondHeaderCell);
    await userEvent.type(secondHeaderCell, '转化');
    await userEvent.type(firstBodyCell, '一月');
    await userEvent.type(secondBodyCell, '42');

    await userEvent.click(firstBodyCell);
    const toolbar = within(canvasRegion).getByRole('toolbar', { name: '表格工具：表格' });
    const expectedToolbarActions = [
      '在当前行上方插入行',
      '在当前行下方插入行',
      '删除当前行',
      '剪切当前行',
      '复制当前行',
      '粘贴行到下方',
      '剪切当前列',
      '复制当前列',
      '粘贴列到右方',
      '在当前列左侧插入列',
      '在当前列右侧插入列',
      '删除当前列',
      '合并选中单元格',
      '分割当前单元格',
      '单元格内容靠上',
      '单元格内容垂直居中',
      '单元格内容靠下',
      '设置当前行为标题行',
      '设置最左列为标题列',
      '筛选',
      '转置表格',
      '根据选中序列创建趋势图',
      '复制表格',
      '设置选中单元格底色',
      '删除表格',
    ];
    expect(
      within(toolbar)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual(expectedToolbarActions.map((label) => `${label}：表格`));
    expect(within(toolbar).queryByRole('button', { name: '忽略：表格' })).toBeNull();

    await userEvent.click(within(toolbar).getByRole('button', { name: '在当前行上方插入行：表格' }));
    const insertedAboveCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLInputElement;
    expect(insertedAboveCell.value).toBe('');
    await waitFor(() => expect(document.activeElement).toBe(insertedAboveCell));

    await userEvent.click(within(toolbar).getByRole('button', { name: '在当前行下方插入行：表格' }));
    const insertedBelowCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 3 行第 1 列',
    }) as HTMLInputElement;
    expect(insertedBelowCell.value).toBe('');

    const originalBodyAfterInsert = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 4 行第 1 列',
    }) as HTMLInputElement;
    await userEvent.click(originalBodyAfterInsert);
    await userEvent.click(within(toolbar).getByRole('button', { name: '复制当前行：表格' }));
    await userEvent.click(within(toolbar).getByRole('button', { name: '粘贴行到下方：表格' }));
    const pastedRowCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 5 行第 1 列',
    }) as HTMLInputElement;
    expect(pastedRowCell.value).toBe('一月');

    await userEvent.click(pastedRowCell);
    await userEvent.click(within(toolbar).getByRole('button', { name: '删除当前行：表格' }));
    expect(
      within(tableBlock).queryByRole('textbox', {
        name: '表格单元格：第 5 行第 1 列',
      }),
    ).toBeNull();

    await userEvent.click(within(tableBlock).getByRole('textbox', { name: '表格单元格：第 1 行第 2 列' }));
    await userEvent.click(within(toolbar).getByRole('button', { name: '在当前列左侧插入列：表格' }));
    const insertedLeftHeader = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 2 列',
    }) as HTMLInputElement;
    expect(insertedLeftHeader.value).toBe('');
    await userEvent.click(within(toolbar).getByRole('button', { name: '删除当前列：表格' }));
    expect(
      (within(tableBlock).getByRole('textbox', { name: '表格单元格：第 1 行第 2 列' }) as HTMLInputElement).value,
    ).toBe('转化');

    await userEvent.click(within(toolbar).getByRole('button', { name: '复制当前列：表格' }));
    await userEvent.click(within(toolbar).getByRole('button', { name: '粘贴列到右方：表格' }));
    const pastedColumnHeader = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 3 列',
    }) as HTMLInputElement;
    expect(pastedColumnHeader.value).toBe('转化');

    fireEvent.pointerDown(within(tableBlock).getByRole('textbox', { name: '表格单元格：第 4 行第 1 列' }));
    fireEvent.pointerDown(within(tableBlock).getByRole('textbox', { name: '表格单元格：第 4 行第 2 列' }), {
      shiftKey: true,
    });
    await userEvent.click(within(toolbar).getByRole('button', { name: '合并选中单元格：表格' }));
    const mergedCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 4 行第 1 列',
    }) as HTMLInputElement;
    expect(mergedCell.value).toContain('42');

    await userEvent.click(within(toolbar).getByRole('button', { name: '单元格内容垂直居中：表格' }));
    expect(tableBlock.closest('.slack-canvas-table-editor')?.classList.contains('vertical-middle')).toBe(true);
    await userEvent.click(within(toolbar).getByRole('button', { name: '设置最左列为标题列：表格' }));
    expect(tableBlock.closest('.slack-canvas-table-editor')?.classList.contains('has-row-header')).toBe(true);
    await userEvent.click(within(toolbar).getByRole('button', { name: '筛选：表格' }));
    expect(within(canvasRegion).getByRole('status', { name: '表格筛选状态' }).textContent).toBe('已开启筛选');
    await userEvent.click(within(toolbar).getByRole('button', { name: '根据选中序列创建趋势图：表格' }));
    expect(within(canvasRegion).getByRole('img', { name: '表格趋势图：表格' })).toBeTruthy();

    await userEvent.click(within(toolbar).getByRole('button', { name: '复制表格：表格' }));
    expect(within(canvasRegion).getByRole('status', { name: '表格复制状态' }).textContent).toBe('已复制表格');
    await userEvent.click(within(toolbar).getByRole('button', { name: '设置选中单元格底色：表格' }));
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '设置底色为黄色：表格' }));
    const highlightedMergedCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 4 行第 1 列',
    }) as HTMLInputElement;
    expect(highlightedMergedCell.closest('th,td')?.classList.contains('highlight-yellow')).toBe(true);

    await userEvent.click(within(toolbar).getByRole('button', { name: '转置表格：表格' }));
    expect(
      (within(tableBlock).getByRole('textbox', { name: '表格单元格：第 1 行第 4 列' }) as HTMLInputElement).value,
    ).toBe('一月 42');

    await userEvent.click(within(toolbar).getByRole('button', { name: '删除表格：表格' }));
    expect(within(canvasRegion).queryByRole('table', { name: '表格：表格' })).toBeNull();
  });

  it('supports real merged cells, multiline wrapping, and drag resizing in document tables', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLTextAreaElement;

    await userEvent.type(firstBodyCell, '第一行');
    await userEvent.keyboard('{Enter}第二行');
    expect(firstBodyCell.value).toBe('第一行\n第二行');
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ body?: string; title?: string }>;
      };
      expect(saved.channelCanvasBlocks?.some((block) => block.title === '表格' && block.body?.includes('第一行<br>第二行'))).toBe(true);
    });

    await userEvent.type(secondBodyCell, '右侧');
    fireEvent.pointerDown(firstBodyCell);
    fireEvent.pointerEnter(secondBodyCell);
    fireEvent.pointerUp(secondBodyCell);
    const toolbar = within(canvasRegion).getByRole('toolbar', { name: '表格工具：表格' });
    await userEvent.click(within(toolbar).getByRole('button', { name: '合并选中单元格：表格' }));

    const mergedCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    expect(mergedCell.closest('th,td')?.getAttribute('colspan')).toBe('2');
    expect(
      within(tableBlock).queryByRole('textbox', {
        name: '表格单元格：第 2 行第 2 列',
      }),
    ).toBeNull();

    const firstColumnHandle = within(tableBlock).getByRole('separator', { name: '调整第 1 列宽度：表格' });
    fireEvent.pointerDown(firstColumnHandle, { clientX: 100 });
    fireEvent.pointerMove(document, { clientX: 160 });
    fireEvent.pointerUp(document);
    expect(tableBlock.querySelector('col[data-table-column-index="0"]')?.getAttribute('style')).toContain('210px');

    const firstRowHandle = within(tableBlock).getByRole('separator', { name: '调整第 2 行高度：表格' });
    fireEvent.pointerDown(firstRowHandle, { clientY: 100 });
    fireEvent.pointerMove(document, { clientY: 140 });
    fireEvent.pointerUp(document);
    expect(tableBlock.querySelector('tr[data-table-row-index="1"]')?.getAttribute('style')).toContain('72px');
  });

  it('keeps merged document table cells after refreshing the app', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLTextAreaElement;

    await userEvent.type(firstBodyCell, '左侧');
    await userEvent.type(secondBodyCell, '右侧');
    fireEvent.pointerDown(firstBodyCell);
    fireEvent.pointerEnter(secondBodyCell);
    fireEvent.pointerUp(secondBodyCell);
    const toolbar = within(canvasRegion).getByRole('toolbar', { name: '表格工具：表格' });
    await userEvent.click(within(toolbar).getByRole('button', { name: '合并选中单元格：表格' }));

    expect(firstBodyCell.closest('th,td')?.getAttribute('colspan')).toBe('2');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{
          body?: string;
          tableMetadata?: { mergedCells?: Record<string, { columnSpan: number; rowSpan: number }> };
          title?: string;
        }>;
      };
      expect(
        saved.channelCanvasBlocks?.some(
          (block) =>
            block.title === '表格' &&
            !block.body?.includes('cognitive-os-table-meta') &&
            Object.values(block.tableMetadata?.mergedCells ?? {}).some((span) => span.columnSpan === 2),
        ),
      ).toBe(true);
    });

    cleanup();
    const { default: App } = await import('./App');
    render(<App />);

    const restoredCanvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const restoredTableBlock = await within(restoredCanvasRegion).findByRole('table', { name: '表格：表格' });
    const restoredMergedCell = within(restoredTableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    expect(restoredMergedCell.closest('th,td')?.getAttribute('colspan')).toBe('2');
    expect(
      within(restoredTableBlock).queryByRole('textbox', {
        name: '表格单元格：第 2 行第 2 列',
      }),
    ).toBeNull();
  });

  it('keeps document table formatting after refreshing the app', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const bodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    await userEvent.click(bodyCell);
    const toolbar = within(canvasRegion).getByRole('toolbar', { name: '表格工具：表格' });

    await userEvent.click(within(toolbar).getByRole('button', { name: '单元格内容垂直居中：表格' }));
    await userEvent.click(within(toolbar).getByRole('button', { name: '设置最左列为标题列：表格' }));
    await userEvent.click(within(toolbar).getByRole('button', { name: '设置选中单元格底色：表格' }));
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '设置底色为黄色：表格' }));

    const formattedBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    expect(tableBlock.closest('.slack-canvas-table-editor')?.classList.contains('vertical-middle')).toBe(true);
    expect(formattedBodyCell.closest('th,td')?.tagName).toBe('TH');
    expect(formattedBodyCell.closest('th,td')?.classList.contains('highlight-yellow')).toBe(true);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{
          body?: string;
          tableMetadata?: {
            hasLeftHeaderColumn?: boolean;
            highlightedCells?: Record<string, string>;
            verticalAlign?: string;
          };
          title?: string;
        }>;
      };
      expect(
        saved.channelCanvasBlocks?.some(
          (block) =>
            block.title === '表格' &&
            !block.body?.includes('cognitive-os-table-meta') &&
            block.tableMetadata?.verticalAlign === 'middle' &&
            block.tableMetadata?.hasLeftHeaderColumn === true &&
            block.tableMetadata?.highlightedCells?.['1:0'] === 'yellow',
        ),
      ).toBe(true);
    });

    cleanup();
    const { default: App } = await import('./App');
    render(<App />);

    const restoredCanvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const restoredTableBlock = await within(restoredCanvasRegion).findByRole('table', { name: '表格：表格' });
    const restoredBodyCell = within(restoredTableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLTextAreaElement;
    expect(restoredTableBlock.closest('.slack-canvas-table-editor')?.classList.contains('vertical-middle')).toBe(true);
    expect(restoredBodyCell.closest('th,td')?.tagName).toBe('TH');
    expect(restoredBodyCell.closest('th,td')?.classList.contains('highlight-yellow')).toBe(true);
  });

  it('supports range, row, column selection, color choices, and real table filtering', async () => {
    const consoleErrors = captureConsoleErrors();

    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const slashCommandInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' });

    await userEvent.type(slashCommandInput, '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '表格' }));

    const tableBlock = await within(canvasRegion).findByRole('table', { name: '表格：表格' });
    const firstHeaderCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 1 列',
    }) as HTMLInputElement;
    const secondHeaderCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 2 列',
    }) as HTMLInputElement;
    const firstBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 1 列',
    }) as HTMLInputElement;
    const secondBodyCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 2 行第 2 列',
    }) as HTMLInputElement;
    await userEvent.clear(firstHeaderCell);
    await userEvent.type(firstHeaderCell, '月份');
    await userEvent.clear(secondHeaderCell);
    await userEvent.type(secondHeaderCell, '转化');
    await userEvent.type(firstBodyCell, '一月');
    await userEvent.type(secondBodyCell, '42');

    await userEvent.click(secondBodyCell);
    const toolbar = within(canvasRegion).getByRole('toolbar', { name: '表格工具：表格' });
    await userEvent.click(within(toolbar).getByRole('button', { name: '在当前行下方插入行：表格' }));
    const secondMonthCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 3 行第 1 列',
    }) as HTMLInputElement;
    const secondMonthValueCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 3 行第 2 列',
    }) as HTMLInputElement;
    await userEvent.type(secondMonthCell, '二月');
    await userEvent.type(secondMonthValueCell, '15');

    fireEvent.pointerDown(firstBodyCell);
    fireEvent.pointerEnter(secondMonthValueCell);
    fireEvent.pointerUp(secondMonthValueCell);
    expect(firstBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(secondMonthValueCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(within(canvasRegion).getByRole('status', { name: '表格选区' }).textContent).toBe('已选 2 行 x 2 列');

    await userEvent.click(within(toolbar).getByRole('button', { name: '设置选中单元格底色：表格' }));
    expect(within(canvasRegion).getByRole('button', { name: '设置底色为紫色：表格' })).toBeTruthy();
    expect(within(canvasRegion).getByRole('button', { name: '清除底色：表格' })).toBeTruthy();
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '设置底色为蓝色：表格' }));
    expect(secondMonthValueCell.closest('th,td')?.classList.contains('highlight-blue')).toBe(true);
    await userEvent.click(within(toolbar).getByRole('button', { name: '设置选中单元格底色：表格' }));
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '设置底色为紫色：表格' }));
    expect(secondMonthValueCell.closest('th,td')?.classList.contains('highlight-purple')).toBe(true);
    await userEvent.click(within(toolbar).getByRole('button', { name: '设置选中单元格底色：表格' }));
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '清除底色：表格' }));
    expect(secondMonthValueCell.closest('th,td')?.classList.contains('highlight-purple')).toBe(false);

    await userEvent.click(within(tableBlock).getByRole('button', { name: '选择第 2 行：表格' }));
    expect(firstBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(secondBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(within(tableBlock).getByRole('button', { name: '选择第 2 行：表格' }).closest('th')?.classList.contains('selected')).toBe(true);
    await userEvent.click(within(toolbar).getByRole('button', { name: '复制当前行：表格' }));
    await userEvent.click(within(toolbar).getByRole('button', { name: '粘贴行到下方：表格' }));
    const pastedRowFirstCell = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 3 行第 1 列',
    }) as HTMLInputElement;
    expect(pastedRowFirstCell.value).toBe('一月');

    await userEvent.click(within(tableBlock).getByRole('button', { name: '选择第 2 列：表格' }));
    expect(secondHeaderCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(secondBodyCell.closest('th,td')?.classList.contains('selected')).toBe(true);
    expect(within(tableBlock).getByRole('button', { name: '选择第 2 列：表格' }).closest('th')?.classList.contains('selected')).toBe(true);
    await userEvent.click(within(toolbar).getByRole('button', { name: '复制当前列：表格' }));
    await userEvent.click(within(toolbar).getByRole('button', { name: '粘贴列到右方：表格' }));
    const pastedColumnHeader = within(tableBlock).getByRole('textbox', {
      name: '表格单元格：第 1 行第 3 列',
    }) as HTMLInputElement;
    expect(pastedColumnHeader.value).toBe('转化');

    const deleteRowButton = within(toolbar).getByRole('button', { name: '删除当前行：表格' });
    const deleteColumnButton = within(toolbar).getByRole('button', { name: '删除当前列：表格' });
    expect(deleteRowButton.querySelector('.slack-canvas-table-tool-glyph.row')).toBeTruthy();
    expect(deleteColumnButton.querySelector('.slack-canvas-table-tool-glyph.column')).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: '复制当前行：表格' }).querySelector('.slack-canvas-table-tool-glyph.row')).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: '复制当前列：表格' }).querySelector('.slack-canvas-table-tool-glyph.column')).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: '粘贴行到下方：表格' }).querySelector('.slack-canvas-table-tool-glyph.row')).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: '粘贴列到右方：表格' }).querySelector('.slack-canvas-table-tool-glyph.column')).toBeTruthy();
    expect(within(toolbar).getByRole('button', { name: '单元格内容靠上：表格' }).getAttribute('data-align-axis')).toBe('vertical');
    expect(within(toolbar).getByRole('button', { name: '单元格内容垂直居中：表格' }).getAttribute('data-align-axis')).toBe('vertical');
    expect(within(toolbar).getByRole('button', { name: '单元格内容靠下：表格' }).getAttribute('data-align-axis')).toBe('vertical');

    await userEvent.click(within(toolbar).getByRole('button', { name: '筛选：表格' }));
    const filterInput = within(canvasRegion).getByRole('textbox', { name: '筛选表格：表格' }) as HTMLInputElement;
    await userEvent.type(filterInput, '二月');
    expect(within(canvasRegion).getByRole('status', { name: '表格筛选结果' }).textContent).toBe('显示 1 / 3 行');
    expect(within(tableBlock).queryByDisplayValue('一月')).toBeNull();
    expect(within(tableBlock).getByDisplayValue('二月')).toBeTruthy();
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '清空筛选：表格' }));
    expect(filterInput.value).toBe('');
    expect(within(tableBlock).getAllByDisplayValue('一月').length).toBeGreaterThan(0);
    expect(messagesMatching(consoleErrors.messages(), 'not wrapped in act')).toEqual([]);
  });

  it('keeps the document insert row lightweight and accepts direct text input', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const insertInput = within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }) as HTMLInputElement;
    expect(insertInput.closest('.slack-canvas-quick-insert')).toBeTruthy();
    expect(insertInput.closest('.slack-canvas-slash-input-shell')).toBeNull();

    await userEvent.type(insertInput, '123{enter}');

    const textBlock = await within(canvasRegion).findByRole('textbox', { name: '编辑块：无标题块' });
    expect(textBlock.closest('.slack-canvas-block-content')?.querySelector('.slack-canvas-block-title-field')).toBeNull();
    expect(textBlock.classList.contains('compact')).toBe(true);
    expect(textBlock.textContent).toBe('123');
    expect(insertInput.value).toBe('');
  });

  it('formats document text as WYSIWYG and supports annotations and comments', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const assumptionBlock = within(canvasRegion).getByRole('textbox', { name: '编辑块：验证假设' });
    const assumptionBlockGroup = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    await userEvent.click(assumptionBlock);

    await userEvent.clear(assumptionBlock);
    await userEvent.type(assumptionBlock, '预算委员会材料');

    expect(within(assumptionBlockGroup).queryByRole('toolbar', { name: '选区格式工具：验证假设' })).toBeNull();
    const bodyRange = document.createRange();
    bodyRange.selectNodeContents(assumptionBlock);
    const bodySelection = window.getSelection();
    bodySelection?.removeAllRanges();
    bodySelection?.addRange(bodyRange);
    fireEvent.mouseUp(assumptionBlock);

    const selectionToolbar = within(assumptionBlockGroup).getByRole('toolbar', { name: '选区格式工具：验证假设' });
    await userEvent.click(within(selectionToolbar).getByRole('button', { name: '加粗：验证假设' }));
    expect(assumptionBlock.textContent).toBe('预算委员会材料');
    expect(assumptionBlock.innerHTML).not.toContain('**');
    expect(assumptionBlock.querySelector('strong')).toBeTruthy();

    await userEvent.click(within(selectionToolbar).getByRole('button', { name: '删除线：验证假设' }));
    expect(assumptionBlock.querySelector('s, strike')).toBeTruthy();

    await userEvent.click(within(selectionToolbar).getByRole('button', { name: '高亮：验证假设' }));
    expect(assumptionBlock.querySelector('mark')).toBeTruthy();
    expect(within(assumptionBlockGroup).getByRole('toolbar', { name: '选区格式工具：验证假设' })).toBeTruthy();

    const formatToolbar = within(assumptionBlockGroup).getByRole('toolbar', { name: '块格式工具：验证假设' });
    expect(within(formatToolbar).getAllByRole('button')).toHaveLength(1);
    await userEvent.click(within(formatToolbar).getByRole('button', { name: '文本操作：验证假设' }));
    const formatMenu = within(assumptionBlockGroup).getByRole('menu', { name: '文本操作菜单：验证假设' });
    expect(within(formatMenu).queryByRole('button', { name: '加粗：验证假设' })).toBeNull();
    expect(within(formatMenu).queryByRole('button', { name: '删除线：验证假设' })).toBeNull();
    await userEvent.click(within(formatMenu).getByRole('button', { name: '文字颜色：验证假设' }));
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '设置文字颜色为蓝色：验证假设' }));
    expect(assumptionBlock.innerHTML).toContain('color');

    await userEvent.click(within(canvasRegion).getByRole('button', { name: '批注：验证假设' }));
    const annotationInput = within(canvasRegion).getByRole('textbox', { name: '批注内容：验证假设' });
    await userEvent.type(annotationInput, '需要补充预算委员会证据');
    await userEvent.click(within(canvasRegion).getByRole('button', { name: '保存批注' }));
    expect(assumptionBlock.querySelector('.slack-canvas-annotation-mark')).toBeTruthy();

    const canvasAction = within(canvasRegion).getByRole('region', { name: 'Slack 式文档操作' });
    await userEvent.click(within(canvasAction).getByRole('button', { name: /打开文档评论|收起文档评论/ }));
    const documentComments = await within(canvasRegion).findByRole('region', { name: 'Idea 验证文档 文档评论' });
    expect(within(documentComments).getByText('需要补充预算委员会证据')).toBeTruthy();
    const documentCommentInput = within(documentComments).getByRole('textbox', { name: '文档评论输入' });
    await userEvent.type(documentCommentInput, '整体文档需要同步给销售负责人');
    await userEvent.click(within(documentComments).getByRole('button', { name: '发表评论' }));
    expect(within(documentComments).getByText('整体文档需要同步给销售负责人')).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelCanvasBlocks?: Array<{ body?: string; title?: string }>;
        channelCanvases?: Array<{ comments?: Array<{ text?: string }>; sourceRefs?: string[]; title?: string }>;
      };
      expect(
        saved.channelCanvasBlocks?.some(
          (block) => block.title === '验证假设' && block.body?.includes('<strong>') && !block.body.includes('**'),
        ),
      ).toBe(true);
      expect(
        saved.channelCanvases?.some(
          (canvas) =>
            canvas.title === 'Idea 验证文档' &&
            canvas.comments?.some((comment) => comment.text === '需要补充预算委员会证据') &&
            canvas.comments?.some((comment) => comment.text === '整体文档需要同步给销售负责人') &&
            !canvas.sourceRefs?.some((ref) => ref.startsWith('canvas-comment:')),
        ),
      ).toBe(true);
    });
  }, 15000);

  it('deletes document blocks after confirmation and persists backend delete', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-backend-delete-canvas-block');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const canvas =
      backendSnapshot.channelCanvases.find((item) => item.purpose === 'idea_validation') ??
      backendSnapshot.channelCanvases[0];
    const canvasBlock =
      backendSnapshot.channelCanvasBlocks.find((block) => block.canvasId === canvas.id && block.title === '验证假设') ??
      backendSnapshot.channelCanvasBlocks[0];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/workspaces/ws-app-channel-suite-backend-delete-canvas-block/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (
        method === 'DELETE' &&
        url.endsWith(
          `/api/workspaces/ws-app-channel-suite-backend-delete-canvas-block/resources/channel_canvas_blocks/${canvasBlock.id}`,
        )
      ) {
        return jsonResponse({});
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/readiness')) {
        return jsonResponse({ ok: true, status: 'ready' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const blockInput = within(canvasRegion).getByRole('textbox', { name: `编辑块：${canvasBlock.title}` });
    const blockGroup = within(canvasRegion).getByRole('group', { name: `文档块：${canvasBlock.title}` });
    await userEvent.click(blockInput);
    const blockToolbar = within(blockGroup).getByRole('toolbar', { name: `${canvasBlock.title} 块操作` });
    await userEvent.click(within(blockToolbar).getByRole('button', { name: `删除块：${canvasBlock.title}` }));

    const cancelDialog = await screen.findByRole('dialog', { name: `确认删除块：${canvasBlock.title}` });
    await userEvent.click(within(cancelDialog).getByRole('button', { name: '取消' }));
    expect(within(canvasRegion).getByRole('textbox', { name: `编辑块：${canvasBlock.title}` })).toBeTruthy();

    await userEvent.click(blockGroup);
    const blockToolbarAfterCancel = within(blockGroup).getByRole('toolbar', { name: `${canvasBlock.title} 块操作` });
    await userEvent.click(within(blockToolbarAfterCancel).getByRole('button', { name: `删除块：${canvasBlock.title}` }));
    const confirmDialog = await screen.findByRole('dialog', { name: `确认删除块：${canvasBlock.title}` });
    await userEvent.click(within(confirmDialog).getByRole('button', { name: '确认删除' }));

    expect(within(canvasRegion).queryByRole('textbox', { name: `编辑块：${canvasBlock.title}` })).toBeNull();
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input).endsWith(`/resources/channel_canvas_blocks/${canvasBlock.id}`) &&
            init?.method === 'DELETE',
        ),
      ).toBe(true);
    });
  });

  it('selects document content blocks and supports copy, paste, cut, and delete operations', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(await screen.findByRole('button', { name: /^文档/ }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const assumptionBlock = within(canvasRegion).getByRole('group', { name: '文档块：验证假设' });
    await userEvent.click(assumptionBlock);

    const assumptionToolbar = within(assumptionBlock).getByRole('toolbar', { name: '验证假设 块操作' });
    expect(within(assumptionToolbar).getByRole('button', { name: '剪切块：验证假设' })).toBeTruthy();
    expect(within(assumptionToolbar).getByRole('button', { name: '复制块：验证假设' })).toBeTruthy();
    const pasteAssumptionButton = within(assumptionToolbar).getByRole('button', {
      name: '粘贴块到下方：验证假设',
    }) as HTMLButtonElement;
    expect(pasteAssumptionButton.disabled).toBe(true);
    expect(within(assumptionToolbar).getByRole('button', { name: '删除块：验证假设' })).toBeTruthy();

    await userEvent.click(within(assumptionToolbar).getByRole('button', { name: '复制块：验证假设' }));
    expect(pasteAssumptionButton.disabled).toBe(false);

    const experimentBlock = within(canvasRegion).getByRole('group', { name: '文档块：实验闭环' });
    await userEvent.click(experimentBlock);
    const experimentToolbar = within(experimentBlock).getByRole('toolbar', { name: '实验闭环 块操作' });
    await userEvent.click(within(experimentToolbar).getByRole('button', { name: '粘贴块到下方：实验闭环' }));

    expect(await within(canvasRegion).findAllByRole('textbox', { name: '编辑块：验证假设' })).toHaveLength(2);

    const pastedAssumptionBlock = within(canvasRegion).getAllByRole('group', { name: '文档块：验证假设' }).at(-1);
    expect(pastedAssumptionBlock).toBeTruthy();
    await userEvent.click(pastedAssumptionBlock!);
    await userEvent.click(within(pastedAssumptionBlock!).getByRole('button', { name: '剪切块：验证假设' }));
    expect(within(canvasRegion).getAllByRole('textbox', { name: '编辑块：验证假设' })).toHaveLength(1);

    const remainingExperimentBlock = within(canvasRegion).getByRole('group', { name: '文档块：实验闭环' });
    await userEvent.click(remainingExperimentBlock);
    const remainingExperimentToolbar = within(remainingExperimentBlock).getByRole('toolbar', { name: '实验闭环 块操作' });
    await userEvent.click(within(remainingExperimentToolbar).getByRole('button', { name: '粘贴块到下方：实验闭环' }));
    expect(await within(canvasRegion).findAllByRole('textbox', { name: '编辑块：验证假设' })).toHaveLength(2);

    const experimentBlockForDelete = within(canvasRegion).getByRole('group', { name: '文档块：实验闭环' });
    await userEvent.click(experimentBlockForDelete);
    const deleteExperimentToolbar = within(experimentBlockForDelete).getByRole('toolbar', { name: '实验闭环 块操作' });
    await userEvent.click(within(deleteExperimentToolbar).getByRole('button', { name: '删除块：实验闭环' }));
    const confirmDialog = await screen.findByRole('dialog', { name: '确认删除块：实验闭环' });
    await userEvent.click(within(confirmDialog).getByRole('button', { name: '确认删除' }));

    expect(within(canvasRegion).queryByRole('textbox', { name: '编辑块：实验闭环' })).toBeNull();
  });

  it('renders documents and Lists as tools without exposing project stages in a domain channel', async () => {
    await renderChannelSuiteApp();

    const tools = await screen.findByRole('region', { name: '频道工具' });
    expect(within(tools).getByRole('button', { name: /文档 1/ })).toBeTruthy();
    expect(within(tools).getByRole('button', { name: /Lists 2/ })).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: '项目阶段' })).toBeNull();
    expect(screen.queryByRole('button', { name: '阶段' })).toBeNull();

    const overflowMenu = await openChannelTabsOverflowMenu();
    expect(within(overflowMenu).getByRole('button', { name: '频道治理' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
  });

  it('keeps project stages visible without daily insight inside a project channel when opening a channel tool', async () => {
    await renderChannelSuiteShell({
      uiState: {
        selectedChannelId: 'channel-project-owned-cars',
      },
    });

    const stageTrigger = await screen.findByRole('button', { name: '阶段' });
    await userEvent.click(stageTrigger);
    const stages = await screen.findByRole('navigation', { name: '项目阶段' });
    expect(within(stages).queryByRole('button', { name: /每日洞察/ })).toBeNull();
    expect(within(stages).getByRole('button', { name: '项目优先级' })).toBeTruthy();
    expect(within(stages).getByRole('button', { name: 'Idea 池' })).toBeTruthy();
    expect(within(stages).getByRole('button', { name: '可行性验证' })).toBeTruthy();
    expect(within(stages).queryByRole('button', { name: /^文档/ })).toBeNull();
    expect(within(stages).queryByRole('button', { name: /Lists/ })).toBeNull();
    expect(within(stages).queryByRole('button', { name: '频道治理' })).toBeNull();

    await userEvent.click(within(stages).getByRole('button', { name: '立项包' }));
    const stageTriggerAfterSelect = await screen.findByRole('button', { name: '阶段' });
    expect(stageTriggerAfterSelect.className).toContain('active');
    expect(stageTriggerAfterSelect.textContent).toContain('立项包');
    await userEvent.click(stageTriggerAfterSelect);
    const reopenedStages = await screen.findByRole('navigation', { name: '项目阶段' });
    expect(within(reopenedStages).getByRole('button', { name: '立项包' }).className).toContain('active');
    await userEvent.keyboard('{Escape}');

    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /Lists/ }));

    expect(await screen.findByRole('region', { name: '频道 Lists' })).toBeTruthy();
    const stageTriggerAfterTool = await screen.findByRole('button', { name: '阶段' });
    expect(stageTriggerAfterTool.textContent).toContain('立项包');
  });

  it('previews registered slash commands in the channel composer', async () => {
    await renderChannelSuiteApp();

    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, '/signal 预算审批材料缺口');

    const commandPreview = await screen.findByRole('status', { name: '频道命令预览' });
    expect(within(commandPreview).getByText('/signal')).toBeTruthy();
    expect(within(commandPreview).getByText('标记为信号')).toBeTruthy();
    expect(within(commandPreview).getByText('预算审批材料缺口')).toBeTruthy();
    expect(screen.getByRole('button', { name: '执行命令' })).toBeTruthy();
  });

  it('executes /signal slash commands by sending a message and marking it as a signal', async () => {
    await renderChannelSuiteApp();

    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, '/signal 预算审批材料缺口');
    await userEvent.click(screen.getByRole('button', { name: '执行命令' }));

    const commandMessage = await screen.findByRole('article', { name: '频道消息：预算审批材料缺口' });
    const moreMenu = await openMessageMoreMenu(commandMessage, {
      ...suiteMessage,
      content: '预算审批材料缺口',
    });
    expect(within(moreMenu).getByRole('menuitem', { name: '已标记信号' }).hasAttribute('disabled')).toBe(true);
    expect(getComposerText(messageInput)).toBe('');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: AuditEvent[];
        channelMessages?: ChannelMessage[];
        signals?: Signal[];
      };
      const slashMessage = saved.channelMessages?.find((message) => message.content === '预算审批材料缺口');
      expect(slashMessage).toBeDefined();
      expect(
        saved.signals?.some(
          (signal) =>
            signal.sourceRef.type === 'channel_message' &&
            signal.sourceRef.id === slashMessage?.id &&
            signal.tags.includes('manual'),
        ),
      ).toBe(true);
      expect(
        saved.auditEvents?.some(
          (event) =>
            event.action === 'signal.manual_marked' && event.summary.includes('预算审批材料缺口'),
        ),
      ).toBe(true);
    });
  });

  it('executes /decision slash commands by creating a decision discussion and document block', async () => {
    await renderChannelSuiteApp();

    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, '/decision 采用 ROI champion 口径');
    await userEvent.click(screen.getByRole('button', { name: '执行命令' }));

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(
      within(canvasRegion).getByRole('textbox', { name: '编辑块：决策：采用 ROI champion 口径' }),
    ).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: '频道消息输入' })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: AuditEvent[];
        channelCanvasBlocks?: ChannelCanvasBlock[];
        channelDiscussions?: ChannelDiscussion[];
        channelMessages?: ChannelMessage[];
      };
      const slashMessage = saved.channelMessages?.find((message) => message.content === '采用 ROI champion 口径');
      expect(slashMessage).toBeDefined();
      const decisionDiscussion = saved.channelDiscussions?.find((discussion) =>
        discussion.sourceRefs.includes(`message:${slashMessage?.id}`),
      );
      expect(decisionDiscussion).toMatchObject({
        outcome: 'decision_record',
        status: 'decision_pending',
        title: '采用 ROI champion 口径',
      });
      expect(
        saved.channelCanvasBlocks?.some(
          (block) =>
            block.kind === 'decision' &&
            block.sourceRefs.includes(`discussion:${decisionDiscussion?.id}`) &&
            block.sourceRefs.includes(`message:${slashMessage?.id}`),
        ),
      ).toBe(true);
      expect(
        saved.auditEvents?.some(
          (event) =>
            event.action === 'channel_canvas.block_created' &&
            event.summary.includes('文档'),
        ),
      ).toBe(true);
    });
  });

  it('executes /experiment slash commands by creating a validation List item', async () => {
    await renderChannelSuiteApp();

    const experimentTitle = '访谈 10 个 champion 用户';
    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, `/experiment ${experimentTitle}`);
    await userEvent.click(screen.getByRole('button', { name: '执行命令' }));

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const createdItemInput = within(listsRegion).getByRole('textbox', {
      name: `编辑名称：${experimentTitle}`,
    }) as HTMLInputElement;
    expect(createdItemInput).toBeTruthy();
    expect(document.activeElement).toBe(createdItemInput);

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: AuditEvent[];
        channelListItems?: ChannelListItem[];
        channelMessages?: ChannelMessage[];
      };
      const slashMessage = saved.channelMessages?.find((message) => message.content === experimentTitle);
      expect(slashMessage).toBeDefined();
      expect(
        saved.channelListItems?.some(
          (item) =>
            item.title === experimentTitle &&
            item.sourceRefs.includes(`message:${slashMessage?.id}`) &&
            item.sourceRefs.includes('list:list-channel-sales-experiment_tracker'),
        ),
      ).toBe(true);
      expect(
        saved.auditEvents?.some(
          (event) =>
            event.action === 'channel_list.item_created' &&
            event.summary.includes('工作表'),
        ),
      ).toBe(true);
    });
  });

  it('executes /idea slash commands by confirming a channel Idea candidate', async () => {
    await renderChannelSuiteApp();

    const ideaTitle = 'ROI 证据助手';
    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, `/idea ${ideaTitle}`);
    await userEvent.click(screen.getByRole('button', { name: '执行命令' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        auditEvents?: AuditEvent[];
        channelIdeaCandidateStatuses?: Record<string, ChannelIdeaCandidate['reviewStatus']>;
        channelMessages?: ChannelMessage[];
        ideas?: IdeaRecord[];
        knowledgeCandidates?: KnowledgeCandidate[];
      };
      const slashMessage = saved.channelMessages?.find((message) => message.content === ideaTitle);
      const ideaId = 'idea-channel-sales-command-roi-证据助手';

      expect(slashMessage).toBeDefined();
      expect(
        saved.ideas?.some(
          (idea) =>
            idea.id === ideaId &&
            idea.title === ideaTitle &&
            idea.sourceChannelId === 'channel-sales' &&
            idea.knowledgeLinks.includes(`channel-message:${slashMessage?.id}`),
        ),
      ).toBe(true);
      expect(
        Object.entries(saved.channelIdeaCandidateStatuses ?? {}).some(
          ([candidateId, status]) =>
            candidateId.startsWith('cic-channel-sales-command-') && status === 'accepted_for_research',
        ),
      ).toBe(true);
      expect(saved.knowledgeCandidates?.some((candidate) => candidate.id === `kc-${ideaId}`)).toBe(true);
      expect(
        saved.auditEvents?.some(
          (event) => event.action === 'idea_candidate.accepted' && event.summary.includes(ideaTitle),
        ),
      ).toBe(true);
    });
  });

  it('executes /research slash commands by queueing a Playbook action and agent outbox item', async () => {
    await renderChannelSuiteApp();

    const researchQuery = '预算委员会反证';
    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });
    await userEvent.type(messageInput, `/research ${researchQuery}`);
    await userEvent.click(screen.getByRole('button', { name: '执行命令' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        actions?: ActionItem[];
        auditEvents?: AuditEvent[];
        channelMessages?: ChannelMessage[];
        workflowOutboxItems?: Array<{
          kind?: string;
          payload?: Record<string, unknown>;
        }>;
      };
      const slashMessage = saved.channelMessages?.find((message) => message.content === researchQuery);
      const queuedAction = saved.actions?.find(
        (action) =>
          action.origin?.type === 'ResearchPlaybookTask' &&
          action.title.includes(researchQuery) &&
          action.origin.sourceRefs.includes(`channel-message:${slashMessage?.id}`),
      );

      expect(slashMessage).toBeDefined();
      expect(queuedAction).toBeDefined();
      expect(queuedAction?.origin?.sourceRefs).toContain('channel-command:/research');
      expect(queuedAction?.riskLevel).toBe('L2');
      expect(
        saved.workflowOutboxItems?.some(
          (item) =>
            item.kind === 'agent_run' &&
            item.payload?.researchTaskId === queuedAction?.origin?.researchTaskId,
        ),
      ).toBe(true);
      expect(
        saved.auditEvents?.some(
          (event) =>
            event.action === 'research_playbook_task.action_queued' &&
            event.summary.includes(researchQuery),
        ),
      ).toBe(true);
    });
  });

  it('creates an experiment list item from a channel message', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const createdItemInput = within(listsRegion).getByRole('textbox', {
      name: `编辑名称：${suiteMessage.content}`,
    }) as HTMLInputElement;
    expect(createdItemInput).toBeTruthy();
    expect(document.activeElement).toBe(createdItemInput);
    expect(within(listsRegion).getAllByDisplayValue('待定义成功指标').length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    const updatedMessageBubble = screen.getByRole('article', { name: `频道消息：${suiteMessage.content}` });
    const updatedMoreMenu = await openMessageMoreMenu(updatedMessageBubble);
    expect(within(updatedMoreMenu).getByRole('menuitem', { name: '已加入 1 个 List' })).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelListItems?: Array<{ sourceRefs?: string[] }>;
      };
      expect(saved.channelListItems?.some((item) => item.sourceRefs?.includes(`message:${suiteMessage.id}`))).toBe(
        true,
      );
    });
  });

  it('renders Lists as an inline editable Slack-like list tool', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect(within(listsRegion).getByRole('button', { name: '所有项目' })).toBeTruthy();
    expect(within(listsRegion).getByRole('button', { name: '搜索列表' })).toBeTruthy();
    expect(within(listsRegion).getByRole('button', { name: '添加项目' })).toBeTruthy();

    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    expect(within(table).getByRole('columnheader', { name: '完成' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: '名称' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: '成功指标' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: '负责人' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: '状态' })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: '截止日期' })).toBeTruthy();

    const nameInput = within(table).getByRole('textbox', { name: `编辑名称：${suiteMessage.content}` }) as HTMLInputElement;
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, '预算 ROI 一页纸');
    expect(nameInput.value).toBe('预算 ROI 一页纸');
    expect(within(listsRegion).queryByRole('complementary', { name: 'List 记录详情' })).toBeNull();
    expect(within(listsRegion).queryByRole('textbox', { name: '详情名称' })).toBeNull();

    await userEvent.click(within(listsRegion).getByRole('button', { name: '添加项目' }));
    const newItemInput = await within(table).findByRole('textbox', { name: '编辑名称：无标题项目' }) as HTMLInputElement;
    expect(document.activeElement).toBe(newItemInput);
    await userEvent.clear(newItemInput);
    await userEvent.type(newItemInput, '跟进预算委员访谈');
    expect(newItemInput.value).toBe('跟进预算委员访谈');

    const completionCheckbox = within(table).getByRole('checkbox', { name: '完成：跟进预算委员访谈' }) as HTMLInputElement;
    await userEvent.click(completionCheckbox);
    expect(completionCheckbox.checked).toBe(true);
  });

  it('lets users rename the current List and create another named List', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /Lists/ }));

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect(within(listsRegion).queryByText('在此处添加项目任务')).toBeNull();
    const listNameInput = within(listsRegion).getByRole('textbox', { name: 'List 名称' }) as HTMLInputElement;
    await userEvent.clear(listNameInput);
    await userEvent.type(listNameInput, '客户访谈表');
    expect(listNameInput.value).toBe('客户访谈表');
    expect(within(listsRegion).getByRole('tab', { name: '客户访谈表' })).toBeTruthy();

    await userEvent.click(within(listsRegion).getByRole('button', { name: '新建 List' }));
    const newListNameInput = within(listsRegion).getByRole('textbox', { name: 'List 名称' }) as HTMLInputElement;
    expect(newListNameInput.value).toBe('未命名表格');
    await userEvent.clear(newListNameInput);
    await userEvent.type(newListNameInput, '售前任务表');
    expect(within(listsRegion).getByRole('tab', { name: '售前任务表' })).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelLists?: Array<{ title?: string }>;
      };
      expect(saved.channelLists?.some((list) => list.title === '客户访谈表')).toBe(true);
      expect(saved.channelLists?.some((list) => list.title === '售前任务表')).toBe(true);
    });
  });

  it('persists inline List and document edits through backend resource patches', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-backend-inline-edits');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const list = backendSnapshot.channelLists.find((item) => item.title === '项目任务表') ?? backendSnapshot.channelLists[0];
    const existingListItem: ChannelListItem = {
      id: 'list-item-backend-inline-edit',
      channelId: 'channel-sales',
      createdAt: '2026-05-24T08:05:00.000Z',
      createdBy: 'member-sales-owner',
      fieldValues: {
        dueDate: '2026-06-01',
        metric: '复述率 80%',
        name: '后端已有条目',
        owner: 'member-sales-owner',
        status: 'planned',
      },
      linkedIdeaIds: [],
      linkedSignalIds: [],
      listId: list.id,
      order: 1,
      sourceRefs: [`channel:channel-sales`, `list:${list.id}`, 'manual:backend-fixture'],
      status: 'open',
      title: '后端已有条目',
      updatedAt: '2026-05-24T08:05:00.000Z',
    };
    const canvas =
      backendSnapshot.channelCanvases.find((item) => item.purpose === 'idea_validation') ??
      backendSnapshot.channelCanvases[0];
    const canvasBlock =
      backendSnapshot.channelCanvasBlocks.find((block) => block.canvasId === canvas.id) ??
      backendSnapshot.channelCanvasBlocks[0];
    backendSnapshot.channelListItems = [...backendSnapshot.channelListItems, existingListItem];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/workspaces/ws-app-channel-suite-backend-inline-edits/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (method === 'PATCH' && url.endsWith(`/api/workspaces/ws-app-channel-suite-backend-inline-edits/resources/channel_lists/${list.id}`)) {
        return jsonResponse({ resource: { ...list, ...JSON.parse(String(init?.body ?? '{}')) } });
      }
      if (
        method === 'PATCH' &&
        url.endsWith(
          `/api/workspaces/ws-app-channel-suite-backend-inline-edits/resources/channel_list_items/${existingListItem.id}`,
        )
      ) {
        return jsonResponse({ resource: { ...existingListItem, ...JSON.parse(String(init?.body ?? '{}')) } });
      }
      if (
        method === 'PATCH' &&
        url.endsWith(
          `/api/workspaces/ws-app-channel-suite-backend-inline-edits/resources/channel_canvas_blocks/${canvasBlock.id}`,
        )
      ) {
        return jsonResponse({ resource: { ...canvasBlock, ...JSON.parse(String(init?.body ?? '{}')) } });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/readiness')) {
        return jsonResponse({ ok: true, status: 'ready' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });

    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /Lists/ }));
    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const listNameInput = within(listsRegion).getByRole('textbox', { name: 'List 名称' }) as HTMLInputElement;
    await userEvent.clear(listNameInput);
    await userEvent.type(listNameInput, '后端客户访谈表');
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input).endsWith(`/resources/channel_lists/${list.id}`) &&
            init?.method === 'PATCH' &&
            JSON.parse(String(init.body)).title === '后端客户访谈表',
        ),
      ).toBe(true);
    });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    const rowNameInput = within(table).getByRole('textbox', {
      name: `编辑名称：${existingListItem.title}`,
    }) as HTMLInputElement;
    await userEvent.clear(rowNameInput);
    await userEvent.type(rowNameInput, '后端已更新条目');
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input).endsWith(`/resources/channel_list_items/${existingListItem.id}`) &&
            init?.method === 'PATCH' &&
            JSON.parse(String(init.body)).title === '后端已更新条目',
        ),
      ).toBe(true);
    });

    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const blockInput = within(canvasRegion).getByRole('textbox', {
      name: `编辑块：${canvasBlock.title}`,
    });
    await userEvent.clear(blockInput);
    await userEvent.type(blockInput, '后端持久化文档正文');
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input).endsWith(`/resources/channel_canvas_blocks/${canvasBlock.id}`) &&
            init?.method === 'PATCH' &&
            JSON.parse(String(init.body)).body === '后端持久化文档正文',
        ),
      ).toBe(true);
    });
  });

  it('persists manual List and document object creation through backend resources', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-backend-create-artifacts');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/workspaces/ws-app-channel-suite-backend-create-artifacts/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (
        method === 'PUT' &&
        (
          url.includes('/resources/channel_lists/') ||
          url.includes('/resources/channel_list_items/') ||
          url.includes('/resources/channel_canvas_blocks/')
        )
      ) {
        return jsonResponse({ resource: JSON.parse(String(init?.body ?? '{}')) });
      }
      if (method === 'DELETE' && url.includes('/resources/channel_list_items/')) {
        return jsonResponse({});
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/readiness')) {
        return jsonResponse({ ok: true, status: 'ready' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });

    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /Lists/ }));
    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    await userEvent.click(within(listsRegion).getByRole('button', { name: '新建 List' }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input).includes('/resources/channel_lists/list-channel-sales-custom-') &&
            init?.method === 'PUT' &&
            JSON.parse(String(init.body)).title === '未命名表格',
        ),
      ).toBe(true);
    });

    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const createdItemInput = await within(table).findByRole('textbox', { name: '编辑名称：无标题项目' });
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input).includes('/resources/channel_list_items/list-item-list-channel-sales-custom-') &&
            init?.method === 'PUT' &&
            JSON.parse(String(init.body)).title === '无标题项目',
        ),
      ).toBe(true);
    });
    await userEvent.click(within(table).getByRole('button', { name: '更多操作：无标题项目' }));
    await userEvent.click(within(table).getByRole('menuitem', { name: '删除项目' }));
    const confirmDialog = await screen.findByRole('dialog', { name: '确认删除项目：无标题项目' });
    await userEvent.click(within(confirmDialog).getByRole('button', { name: '确认删除' }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input).includes('/resources/channel_list_items/list-item-list-channel-sales-custom-') &&
            init?.method === 'DELETE',
        ),
      ).toBe(true);
    });
    expect(createdItemInput).toBeTruthy();

    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /^文档/ }));
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    await userEvent.type(within(canvasRegion).getByRole('textbox', { name: '输入 / 添加块' }), '/');
    const blockMenu = within(canvasRegion).getByRole('menu', { name: '文档块类型菜单' });
    await userEvent.click(within(blockMenu).getByRole('menuitem', { name: '文本' }));
    await waitFor(() => {
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            String(input).includes('/resources/channel_canvas_blocks/canvas-block-canvas-channel-sales-') &&
            init?.method === 'PUT' &&
            JSON.parse(String(init.body)).title === '',
        ),
      ).toBe(true);
    });
  });

  it('uses a date picker input for due dates and allows the due date to be cleared', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    const dueDateInput = within(table).getByLabelText(`编辑截止日期：${suiteMessage.content}`) as HTMLInputElement;
    expect(dueDateInput.type).toBe('date');

    fireEvent.change(dueDateInput, { target: { value: '2026-06-01' } });
    expect(dueDateInput.value).toBe('2026-06-01');
    fireEvent.change(dueDateInput, { target: { value: '' } });
    expect(dueDateInput.value).toBe('');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelListItems?: Array<{ fieldValues?: Record<string, unknown>; sourceRefs?: string[] }>;
      };
      const createdItem = saved.channelListItems?.find((item) => item.sourceRefs?.includes(`message:${suiteMessage.id}`));
      expect(createdItem?.fieldValues?.dueDate).toBe('');
    });
  });

  it('closes an open List column menu when users click outside it', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    await userEvent.click(within(table).getByRole('button', { name: '状态' }));
    expect(within(table).getByRole('menu', { name: '状态 列设置' })).toBeTruthy();

    await userEvent.click(within(listsRegion).getByRole('button', { name: '搜索列表' }));
    expect(within(table).queryByRole('menu', { name: '状态 列设置' })).toBeNull();
  });

  it('lets users pick which List receives an item created from a channel message', async () => {
    const messageBubble = await renderChannelSuiteApp();

    const moreMenu = await openMessageMoreMenu(messageBubble);
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '加入 List' }));
    const picker = await screen.findByRole('dialog', { name: `选择 List：${suiteMessage.content}` });
    expect(within(picker).getByRole('button', { name: '加入 项目任务表' })).toBeTruthy();
    await userEvent.click(within(picker).getByRole('button', { name: '加入 决策记录表' }));

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect(within(listsRegion).getByRole('tab', { name: '决策记录表' }).getAttribute('aria-selected')).toBe('true');
    expect(within(listsRegion).getByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    const updatedMessageBubble = screen.getByRole('article', { name: `频道消息：${suiteMessage.content}` });
    const updatedMoreMenu = await openMessageMoreMenu(updatedMessageBubble);
    expect(within(updatedMoreMenu).getByRole('menuitem', { name: '已加入 1 个 List' })).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelLists?: Array<{ id?: string; title?: string }>;
        channelListItems?: Array<{ listId?: string; sourceRefs?: string[] }>;
      };
      const targetListId = saved.channelLists?.find((list) => list.title === '决策记录表')?.id;
      expect(
        saved.channelListItems?.some(
          (item) => item.listId === targetListId && item.sourceRefs?.includes(`message:${suiteMessage.id}`),
        ),
      ).toBe(true);
    });
  });

  it('adds the next Lists row when Enter is pressed in a name cell', async () => {
    const consoleErrors = captureConsoleErrors();
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });

    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const firstNewItemInput = (await within(table).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(firstNewItemInput);
    await userEvent.type(firstNewItemInput, '第一条连续录入');
    await userEvent.keyboard('{Enter}');

    const secondNewItemInput = (await within(table).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    expect(document.activeElement).toBe(secondNewItemInput);
    await userEvent.clear(secondNewItemInput);
    await userEvent.type(secondNewItemInput, '第二条连续录入');

    expect(within(table).getByRole('textbox', { name: '编辑名称：第一条连续录入' })).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑名称：第二条连续录入' })).toBeTruthy();
    expect(messagesMatching(consoleErrors.messages(), 'not wrapped in act')).toEqual([]);
  });

  it('deletes Lists rows from a row menu after confirmation', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });

    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const newItemInput = (await within(table).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(newItemInput);
    await userEvent.type(newItemInput, '待删除实验');

    await userEvent.click(within(table).getByRole('button', { name: '更多操作：待删除实验' }));
    const rowMenu = within(table).getByRole('menu', { name: '待删除实验 行操作' });
    await userEvent.click(within(rowMenu).getByRole('menuitem', { name: '删除项目' }));
    const cancelDialog = await screen.findByRole('dialog', { name: '确认删除项目：待删除实验' });
    await userEvent.click(within(cancelDialog).getByRole('button', { name: '取消' }));
    expect(within(table).getByRole('textbox', { name: '编辑名称：待删除实验' })).toBeTruthy();

    await userEvent.click(within(table).getByRole('button', { name: '更多操作：待删除实验' }));
    await userEvent.click(within(table).getByRole('menuitem', { name: '删除项目' }));
    const confirmDialog = await screen.findByRole('dialog', { name: '确认删除项目：待删除实验' });
    await userEvent.click(within(confirmDialog).getByRole('button', { name: '确认删除' }));
    expect(within(table).queryByRole('textbox', { name: '编辑名称：待删除实验' })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelListItems?: Array<{ title?: string }>;
      };
      expect(saved.channelListItems?.some((item) => item.title === '待删除实验')).toBe(false);
    });
  });

  it('lets Lists columns be added and deleted inline like Slack fields', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    const toolbar = within(listsRegion).getByRole('toolbar', { name: 'List 操作' });
    expect(within(toolbar).queryByRole('button', { name: '添加列' })).toBeNull();

    const editingArea = within(listsRegion).getByRole('region', { name: 'List 编辑区' });
    await userEvent.click(within(table).getByRole('button', { name: '添加列' }));
    const columnNameInput = within(editingArea).getByRole('textbox', { name: '列名称' }) as HTMLInputElement;
    await userEvent.type(columnNameInput, '预算状态');
    await userEvent.selectOptions(within(editingArea).getByRole('combobox', { name: '列类型' }), 'status');
    await userEvent.click(within(editingArea).getByRole('button', { name: '保存列' }));

    expect(await within(table).findByRole('columnheader', { name: '预算状态' })).toBeTruthy();
    expect(within(table).queryByRole('button', { name: '删除列：预算状态' })).toBeNull();
    const budgetStatusSelect = within(table).getByRole('combobox', { name: `编辑预算状态：${suiteMessage.content}` });
    await userEvent.selectOptions(budgetStatusSelect, 'planned');
    expect((budgetStatusSelect as HTMLSelectElement).value).toBe('planned');

    let addedFieldId = '';
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelLists?: Array<{ fields?: Array<{ id: string; label: string }> }>;
        channelListItems?: Array<{ fieldValues?: Record<string, unknown> }>;
      };
      const addedField = saved.channelLists
        ?.flatMap((list) => list.fields ?? [])
        .find((field) => field.label === '预算状态');
      expect(addedField).toBeTruthy();
      addedFieldId = addedField?.id ?? '';
      expect(saved.channelListItems?.some((item) => item.fieldValues?.[addedField?.id ?? ''] === 'planned')).toBe(
        true,
      );
    });

    await userEvent.click(within(table).getByRole('button', { name: '预算状态' }));
    const fieldMenu = within(table).getByRole('menu', { name: '预算状态 列设置' });
    await userEvent.click(within(fieldMenu).getByRole('menuitem', { name: '删除列' }));
    const cancelDialog = await screen.findByRole('dialog', { name: '确认删除列：预算状态' });
    await userEvent.click(within(cancelDialog).getByRole('button', { name: '取消' }));
    expect(within(table).getByRole('columnheader', { name: '预算状态' })).toBeTruthy();

    await userEvent.click(within(table).getByRole('button', { name: '预算状态' }));
    await userEvent.click(within(table).getByRole('menuitem', { name: '删除列' }));
    const confirmDialog = await screen.findByRole('dialog', { name: '确认删除列：预算状态' });
    await userEvent.click(within(confirmDialog).getByRole('button', { name: '确认删除' }));
    expect(within(table).queryByRole('columnheader', { name: '预算状态' })).toBeNull();
    expect(within(table).queryByRole('combobox', { name: `编辑预算状态：${suiteMessage.content}` })).toBeNull();

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelLists?: Array<{ fields?: Array<{ id: string; label: string }> }>;
        channelListItems?: Array<{ fieldValues?: Record<string, unknown> }>;
      };
      expect(saved.channelLists?.some((list) => list.fields?.some((field) => field.label === '预算状态'))).toBe(false);
      expect(saved.channelListItems?.some((item) => addedFieldId in (item.fieldValues ?? {}))).toBe(false);
    });
  });

  it('lets Lists fields be edited from the column menu without losing row values', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    const statusSelect = within(table).getByRole('combobox', {
      name: `编辑状态：${suiteMessage.content}`,
    }) as HTMLSelectElement;
    await userEvent.selectOptions(statusSelect, 'planned');
    expect(statusSelect.value).toBe('planned');

    let statusFieldId = '';
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelLists?: Array<{ fields?: Array<{ id: string; label: string }> }>;
      };
      const statusField = saved.channelLists
        ?.flatMap((list) => list.fields ?? [])
        .find((field) => field.label === '状态');
      expect(statusField).toBeTruthy();
      statusFieldId = statusField?.id ?? '';
    });

    await userEvent.click(within(table).getByRole('button', { name: '状态' }));
    const fieldMenu = within(table).getByRole('menu', { name: '状态 列设置' });
    await userEvent.click(within(fieldMenu).getByRole('menuitem', { name: '编辑列' }));

    const editDialog = await screen.findByRole('dialog', { name: '编辑列：状态' });
    const columnNameInput = within(editDialog).getByRole('textbox', { name: '列名称' }) as HTMLInputElement;
    await userEvent.clear(columnNameInput);
    await userEvent.type(columnNameInput, '推进状态');
    await userEvent.selectOptions(within(editDialog).getByRole('combobox', { name: '列类型' }), 'select');
    const optionsInput = within(editDialog).getByRole('textbox', { name: '选项' }) as HTMLTextAreaElement;
    await userEvent.clear(optionsInput);
    await userEvent.type(optionsInput, 'planned\nblocked\napproved');
    await userEvent.click(within(editDialog).getByRole('button', { name: '保存列' }));

    expect(await within(table).findByRole('columnheader', { name: '推进状态' })).toBeTruthy();
    expect(within(table).queryByRole('columnheader', { name: '状态' })).toBeNull();
    const editedStatusSelect = within(table).getByRole('combobox', {
      name: `编辑推进状态：${suiteMessage.content}`,
    }) as HTMLSelectElement;
    expect(editedStatusSelect.value).toBe('planned');
    expect(within(editedStatusSelect).getByRole('option', { name: 'approved' })).toBeTruthy();
    await userEvent.selectOptions(editedStatusSelect, 'approved');
    expect(editedStatusSelect.value).toBe('approved');

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelLists?: Array<{ fields?: Array<{ id: string; label: string; options?: string[]; type: string }> }>;
        channelListItems?: Array<{ fieldValues?: Record<string, unknown> }>;
      };
      const editedField = saved.channelLists
        ?.flatMap((list) => list.fields ?? [])
        .find((field) => field.id === statusFieldId);
      expect(editedField?.label).toBe('推进状态');
      expect(editedField?.type).toBe('select');
      expect(editedField?.options).toEqual(['planned', 'blocked', 'approved']);
      expect(saved.channelListItems?.some((item) => item.fieldValues?.[statusFieldId] === 'approved')).toBe(true);
    });
  });

  it('filters Lists rows through the toolbar search control', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const newItemInput = await within(table).findByRole('textbox', { name: '编辑名称：无标题项目' }) as HTMLInputElement;
    await userEvent.clear(newItemInput);
    await userEvent.type(newItemInput, '跟进预算委员访谈');

    const toolbar = within(listsRegion).getByRole('toolbar', { name: 'List 操作' });
    await userEvent.click(within(toolbar).getByRole('button', { name: '搜索列表' }));
    const searchInput = within(toolbar).getByRole('searchbox', { name: '搜索列表内容' }) as HTMLInputElement;
    await userEvent.type(searchInput, '访谈');

    expect(within(table).getByRole('textbox', { name: '编辑名称：跟进预算委员访谈' })).toBeTruthy();
    expect(within(table).queryByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeNull();
    expect(within(listsRegion).getByText('1 项匹配')).toBeTruthy();

    await userEvent.click(within(toolbar).getByRole('button', { name: '清除搜索' }));
    expect(within(table).getByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑名称：跟进预算委员访谈' })).toBeTruthy();
    expect(searchInput.value).toBe('');
  });

  it('filters Lists rows by selectable fields from the filter control', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const newItemInput = await within(table).findByRole('textbox', { name: '编辑名称：无标题项目' }) as HTMLInputElement;
    await userEvent.clear(newItemInput);
    await userEvent.type(newItemInput, '处理阻塞实验');
    await userEvent.selectOptions(
      within(table).getByRole('combobox', { name: '编辑状态：处理阻塞实验' }),
      'blocked',
    );

    const toolbar = within(listsRegion).getByRole('toolbar', { name: 'List 操作' });
    await userEvent.click(within(toolbar).getByRole('button', { name: '筛选列表' }));
    const filterPanel = within(listsRegion).getByRole('region', { name: '筛选列表' });
    await userEvent.selectOptions(within(filterPanel).getByRole('combobox', { name: '状态筛选' }), 'blocked');

    expect(within(table).getByRole('textbox', { name: '编辑名称：处理阻塞实验' })).toBeTruthy();
    expect(within(table).queryByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeNull();
    expect(within(listsRegion).getByText('1 个筛选')).toBeTruthy();

    await userEvent.click(within(filterPanel).getByRole('button', { name: '清除筛选' }));
    expect(within(table).getByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑名称：处理阻塞实验' })).toBeTruthy();
  });

  it('switches Lists views between all, open, and completed items', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const newItemInput = await within(table).findByRole('textbox', { name: '编辑名称：无标题项目' }) as HTMLInputElement;
    await userEvent.clear(newItemInput);
    await userEvent.type(newItemInput, '已完成实验复盘');
    await userEvent.click(within(table).getByRole('checkbox', { name: '完成：已完成实验复盘' }));

    const toolbar = within(listsRegion).getByRole('toolbar', { name: 'List 操作' });
    await userEvent.click(within(toolbar).getByRole('button', { name: '所有项目' }));
    const viewMenu = within(listsRegion).getByRole('menu', { name: 'List 视图' });
    await userEvent.click(within(viewMenu).getByRole('menuitem', { name: '已完成项目' }));

    expect(within(toolbar).getByRole('button', { name: '已完成项目' })).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑名称：已完成实验复盘' })).toBeTruthy();
    expect(within(table).queryByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeNull();

    await userEvent.click(within(toolbar).getByRole('button', { name: '已完成项目' }));
    await userEvent.click(within(listsRegion).getByRole('menuitem', { name: '未完成项目' }));
    expect(within(table).getByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeTruthy();
    expect(within(table).queryByRole('textbox', { name: '编辑名称：已完成实验复盘' })).toBeNull();

    await userEvent.click(within(toolbar).getByRole('button', { name: '未完成项目' }));
    await userEvent.click(within(listsRegion).getByRole('menuitem', { name: '所有项目' }));
    expect(within(table).getByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑名称：已完成实验复盘' })).toBeTruthy();
  });

  it('sorts Lists rows from the toolbar sort control', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    const firstItemInput = within(table).getByRole('textbox', {
      name: `编辑名称：${suiteMessage.content}`,
    }) as HTMLInputElement;
    await userEvent.clear(firstItemInput);
    await userEvent.type(firstItemInput, 'M 原始假设');

    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const secondItemInput = (await within(table).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(secondItemInput);
    await userEvent.type(secondItemInput, 'Z 预算访谈');

    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const thirdItemInput = (await within(table).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(thirdItemInput);
    await userEvent.type(thirdItemInput, 'A 快速验证');

    const toolbar = within(listsRegion).getByRole('toolbar', { name: 'List 操作' });
    await userEvent.click(within(toolbar).getByRole('button', { name: '排序列表' }));
    const sortPanel = within(listsRegion).getByRole('region', { name: '排序列表' });
    await userEvent.selectOptions(within(sortPanel).getByRole('combobox', { name: '排序字段' }), 'name');

    expect(
      within(table)
        .getAllByRole('textbox', { name: /^编辑名称：/ })
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(['A 快速验证', 'M 原始假设', 'Z 预算访谈']);
    expect(within(listsRegion).getByText('按名称升序')).toBeTruthy();

    await userEvent.selectOptions(within(sortPanel).getByRole('combobox', { name: '排序方向' }), 'desc');
    expect(
      within(table)
        .getAllByRole('textbox', { name: /^编辑名称：/ })
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(['Z 预算访谈', 'M 原始假设', 'A 快速验证']);
    expect(within(listsRegion).getByText('按名称降序')).toBeTruthy();
  });

  it('saves Lists toolbar state as a reusable view', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const newItemInput = (await within(table).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(newItemInput);
    await userEvent.type(newItemInput, '处理阻塞实验');
    await userEvent.selectOptions(
      within(table).getByRole('combobox', { name: '编辑状态：处理阻塞实验' }),
      'blocked',
    );

    const toolbar = within(listsRegion).getByRole('toolbar', { name: 'List 操作' });
    await userEvent.click(within(toolbar).getByRole('button', { name: '搜索列表' }));
    const searchInput = within(toolbar).getByRole('searchbox', { name: '搜索列表内容' }) as HTMLInputElement;
    await userEvent.type(searchInput, '阻塞');
    await userEvent.click(within(toolbar).getByRole('button', { name: '筛选列表' }));
    const filterPanel = within(listsRegion).getByRole('region', { name: '筛选列表' });
    await userEvent.selectOptions(within(filterPanel).getByRole('combobox', { name: '状态筛选' }), 'blocked');

    await userEvent.click(within(toolbar).getByRole('button', { name: '保存当前 List 视图' }));
    const saveViewPanel = within(listsRegion).getByRole('region', { name: '保存 List 视图' });
    await userEvent.type(within(saveViewPanel).getByRole('textbox', { name: '视图名称' }), '阻塞实验视图');
    await userEvent.click(within(saveViewPanel).getByRole('button', { name: '保存视图' }));

    const savedViewTabs = within(listsRegion).getByRole('tablist', { name: 'Saved List views' });
    expect(within(savedViewTabs).getByRole('tab', { name: '阻塞实验视图', selected: true })).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑名称：处理阻塞实验' })).toBeTruthy();
    expect(within(table).queryByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeNull();

    await userEvent.click(within(toolbar).getByRole('button', { name: '清除搜索' }));
    await userEvent.click(within(filterPanel).getByRole('button', { name: '清除筛选' }));
    await userEvent.click(within(toolbar).getByRole('button', { name: '所有项目' }));
    await userEvent.click(within(listsRegion).getByRole('menuitem', { name: '所有项目' }));

    expect(within(table).getByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeTruthy();
    expect(within(table).getByRole('textbox', { name: '编辑名称：处理阻塞实验' })).toBeTruthy();

    await userEvent.click(within(savedViewTabs).getByRole('tab', { name: '阻塞实验视图' }));

    expect(searchInput.value).toBe('阻塞');
    expect(within(table).getByRole('textbox', { name: '编辑名称：处理阻塞实验' })).toBeTruthy();
    expect(within(table).queryByRole('textbox', { name: `编辑名称：${suiteMessage.content}` })).toBeNull();
  });

  it('sorts Lists rows from a field column menu', async () => {
    const messageBubble = await renderChannelSuiteApp();

    await addMessageToChannelList(messageBubble);

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    const table = within(listsRegion).getByRole('table', { name: 'Lists 记录表' });
    const firstItemInput = within(table).getByRole('textbox', {
      name: `编辑名称：${suiteMessage.content}`,
    }) as HTMLInputElement;
    await userEvent.clear(firstItemInput);
    await userEvent.type(firstItemInput, 'M 原始假设');
    await userEvent.selectOptions(within(table).getByRole('combobox', { name: '编辑状态：M 原始假设' }), 'running');

    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const secondItemInput = (await within(table).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(secondItemInput);
    await userEvent.type(secondItemInput, 'Z 预算访谈');
    await userEvent.selectOptions(within(table).getByRole('combobox', { name: '编辑状态：Z 预算访谈' }), 'blocked');

    await userEvent.click(within(table).getByRole('button', { name: '添加项目' }));
    const thirdItemInput = (await within(table).findByRole('textbox', {
      name: '编辑名称：无标题项目',
    })) as HTMLInputElement;
    await userEvent.clear(thirdItemInput);
    await userEvent.type(thirdItemInput, 'A 快速验证');
    await userEvent.selectOptions(within(table).getByRole('combobox', { name: '编辑状态：A 快速验证' }), 'planned');

    await userEvent.click(within(table).getByRole('button', { name: '状态' }));
    const statusMenu = within(table).getByRole('menu', { name: '状态 列设置' });
    await userEvent.click(within(statusMenu).getByRole('menuitem', { name: '按此列升序' }));

    expect(
      within(table)
        .getAllByRole('textbox', { name: /^编辑名称：/ })
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(['Z 预算访谈', 'A 快速验证', 'M 原始假设']);
    expect(within(listsRegion).getByText('按状态升序')).toBeTruthy();

    await userEvent.click(within(table).getByRole('button', { name: '状态' }));
    await userEvent.click(within(table).getByRole('menuitem', { name: '按此列降序' }));
    expect(
      within(table)
        .getAllByRole('textbox', { name: /^编辑名称：/ })
        .map((input) => (input as HTMLInputElement).value),
    ).toEqual(['M 原始假设', 'A 快速验证', 'Z 预算访谈']);
    expect(within(listsRegion).getByText('按状态降序')).toBeTruthy();
  });

  it('shows channel governance context only on the discussion tab', async () => {
    await renderChannelSuiteApp();

    expect(screen.queryByRole('heading', { name: '参与人' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    await selectChannelSidePanel('成员');
    expect(await screen.findByRole('heading', { name: '参与人' })).toBeTruthy();

    await userEvent.click(within(screen.getByRole('region', { name: '频道工具' })).getByRole('button', { name: /Lists/ }));
    expect(await screen.findByRole('region', { name: '频道 Lists' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '参与人' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: /^文档/ }));
    expect(await screen.findByRole('region', { name: '频道文档' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: '参与人' })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    await selectChannelSidePanel('成员');
    expect(await screen.findByRole('heading', { name: '参与人' })).toBeTruthy();
  });

  it('resets right rail scroll when switching side panel modes', async () => {
    await renderChannelSuiteApp();

    await userEvent.click(screen.getByRole('button', { name: '讨论' }));
    const rightRail = await selectChannelSidePanel('讨论群');
    const sidePanelBody = rightRail.querySelector('.channel-side-panel-body') as HTMLDivElement | null;

    if (!sidePanelBody) {
      throw new Error('side panel body not found.');
    }

    sidePanelBody.scrollTop = 144;
    await userEvent.click(within(rightRail).getByRole('button', { name: '成员' }));
    expect(sidePanelBody.scrollTop).toBe(0);

    sidePanelBody.scrollTop = 96;
    await userEvent.click(within(rightRail).getByRole('button', { name: '概览' }));
    expect(sidePanelBody.scrollTop).toBe(0);
    expect(within(rightRail).getByRole('toolbar', { name: '频道侧栏模式' })).toBeTruthy();
  });

  it('restores persisted documents and Lists tab selection on reload', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');

    await renderChannelSuiteShell(
      {
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          activeChannelTab: 'lists',
          selectedChannelId: 'channel-sales',
        },
      },
    );

    const listsRegion = await screen.findByRole('region', { name: '频道 Lists' });
    expect((within(listsRegion).getByRole('textbox', { name: 'List 名称' }) as HTMLInputElement).value).toBe(
      '项目任务表',
    );

    cleanup();

    await renderChannelSuiteShell(
      {
        uiState: {
          ...snapshot.uiState,
          activeView: 'channels',
          activeChannelTab: 'canvas',
          selectedChannelId: 'channel-sales',
        },
      },
    );

    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    expect(within(canvasRegion).getByRole('heading', { name: 'Idea 验证文档' })).toBeTruthy();
  });

  it('keeps existing local thread and discussion state when create actions are repeated', async () => {
    const existingThread: ChannelThread = {
      id: `thread-${suiteMessage.id}`,
      channelId: 'channel-sales',
      rootMessageId: suiteMessage.id,
      title: '保留的深度线程标题',
      participantIds: ['member-sales-owner', 'member-cs'],
      followerIds: ['member-sales-owner', 'member-cs'],
      replyCount: 7,
      unreadByUserIds: ['member-cs'],
      status: 'resolved',
      linkedSignalIds: ['signal-existing'],
      linkedIdeaIds: ['idea-existing'],
      createdAt: '2026-05-24T08:00:00.000Z',
      updatedAt: '2026-05-24T08:05:00.000Z',
    };
    const existingDiscussion: ChannelDiscussion = {
      id: `discussion-channel-sales-message-${suiteMessage.id}`,
      parentChannelId: 'channel-sales',
      sourceRefs: [`message:${suiteMessage.id}`],
      title: '保留的深度讨论标题',
      topic: '保留的深度讨论议题',
      sensitivity: 'restricted',
      participantIds: ['member-sales-owner', 'member-cs'],
      status: 'decision_pending',
      outcome: 'signal_cluster',
      linkedSignalIds: ['signal-existing'],
      linkedOpportunityIds: ['opportunity-existing'],
      linkedIdeaIds: ['idea-existing'],
      createdBy: 'member-sales-owner',
      createdAt: '2026-05-24T08:00:00.000Z',
    };
    const messageBubble = await renderChannelSuiteApp({
      channelDiscussions: [existingDiscussion],
      channelThreads: [existingThread],
    });

    await userEvent.click(within(getMessageToolbar(messageBubble)).getByRole('button', { name: '在线程中回复' }));
    await userEvent.click(within(getMessageToolbar(messageBubble)).getByRole('button', { name: '在线程中回复' }));
    await createDiscussionFromMessage(messageBubble);
    await createDiscussionFromMessage(messageBubble);

    expect(screen.getByRole('heading', { name: existingDiscussion.title })).toBeTruthy();
    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        channelDiscussions?: ChannelDiscussion[];
        channelThreads?: ChannelThread[];
      };
      expect(saved.channelThreads?.filter((thread) => thread.id === existingThread.id)).toEqual([existingThread]);
      expect(saved.channelDiscussions?.filter((discussion) => discussion.id === existingDiscussion.id)).toEqual([
        existingDiscussion,
      ]);
    });
  });

  it('uses backend snapshots as the authoritative state for discussion, pin, List item, and document block commands', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-suite-backend');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const canonicalDiscussion: ChannelDiscussion = {
      id: `discussion-channel-sales-message-${suiteMessage.id}`,
      parentChannelId: 'channel-sales',
      sourceRefs: [`message:${suiteMessage.id}`],
      title: '后端权威讨论标题',
      topic: '后端权威讨论议题',
      sensitivity: 'internal',
      participantIds: ['member-sales-owner'],
      status: 'open',
      outcome: 'none',
      linkedSignalIds: [],
      linkedOpportunityIds: [],
      linkedIdeaIds: [],
      createdBy: 'member-sales-owner',
      createdAt: '2026-05-24T08:12:00.000Z',
    };
    const responseDiscussion: ChannelDiscussion = {
      ...canonicalDiscussion,
      title: '响应对象讨论标题',
      topic: '响应对象讨论议题',
    };
    const canonicalPin: ChannelPinnedItem = {
      id: `pin-channel-sales-message-${suiteMessage.id}-canonical`,
      channelId: 'channel-sales',
      sourceRef: `message:${suiteMessage.id}`,
      label: '后端权威置顶标签',
      kind: 'message',
      pinnedBy: 'member-sales-owner',
      pinnedAt: '2026-05-24T08:13:00.000Z',
    };
    const responsePin: ChannelPinnedItem = {
      ...canonicalPin,
      label: '响应对象置顶标签',
    };
    const canonicalListItem: ChannelListItem = {
      id: `list-item-list-channel-sales-experiment_tracker-message-${suiteMessage.id}-canonical`,
      channelId: 'channel-sales',
      createdAt: '2026-05-24T08:14:00.000Z',
      createdBy: 'member-sales-owner',
      fieldValues: {
        hypothesis: suiteMessage.content,
        metric: '后端定义成功指标',
        owner: 'member-sales-owner',
        status: 'planned',
      },
      linkedIdeaIds: [],
      linkedSignalIds: [],
      listId: 'list-channel-sales-experiment_tracker',
      order: 1,
      sourceRefs: [`message:${suiteMessage.id}`, 'channel:channel-sales', 'list:list-channel-sales-experiment_tracker'],
      status: 'open',
      title: '后端权威 List 条目',
      updatedAt: '2026-05-24T08:14:00.000Z',
    };
    const responseListItem: ChannelListItem = {
      ...canonicalListItem,
      title: '响应对象 List 条目',
    };
    const canonicalCanvasBlock: ChannelCanvasBlock = {
      id: `canvas-block-canvas-channel-sales-idea_validation-discussion-${canonicalDiscussion.id}-canonical`,
      body: '后端权威文档正文',
      canvasId: 'canvas-channel-sales-idea_validation',
      channelId: 'channel-sales',
      createdAt: '2026-05-24T08:15:00.000Z',
      createdBy: 'member-sales-owner',
      kind: 'decision',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      order: 3,
      sourceRefs: [
        `discussion:${canonicalDiscussion.id}`,
        `message:${suiteMessage.id}`,
        'channel:channel-sales',
        'canvas:canvas-channel-sales-idea_validation',
      ],
      title: '后端权威文档决策',
      updatedAt: '2026-05-24T08:15:00.000Z',
    };
    const responseCanvasBlock: ChannelCanvasBlock = {
      ...canonicalCanvasBlock,
      body: '响应对象文档正文',
      title: '响应对象文档决策',
    };
    const discussionAuditEvent: AuditEvent = {
      id: 'audit-backend-discussion-canonical',
      action: 'channel.message_sent',
      actor: '销售负责人',
      createdAt: '2026-05-24T08:12:00.000Z',
      summary: '后端创建讨论',
      targetId: canonicalDiscussion.id,
      targetType: 'ChannelMessage',
    };
    const pinAuditEvent: AuditEvent = {
      id: 'audit-backend-pin-canonical',
      action: 'channel.message_sent',
      actor: '销售负责人',
      createdAt: '2026-05-24T08:13:00.000Z',
      summary: '后端置顶消息',
      targetId: canonicalPin.id,
      targetType: 'ChannelMessage',
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/workspaces/ws-app-channel-suite-backend/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (
        url.endsWith('/api/workspaces/ws-app-channel-suite-backend/channels/channel-sales/discussions') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: discussionAuditEvent,
          discussion: responseDiscussion,
          snapshot: {
            ...backendSnapshot,
            auditEvents: [discussionAuditEvent, ...backendSnapshot.auditEvents],
            channelDiscussions: [canonicalDiscussion],
          },
        });
      }
      if (
        url.endsWith('/api/workspaces/ws-app-channel-suite-backend/channels/channel-sales/pins') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: pinAuditEvent,
          pinnedItem: responsePin,
          snapshot: {
            ...backendSnapshot,
            auditEvents: [pinAuditEvent, discussionAuditEvent, ...backendSnapshot.auditEvents],
            channelDiscussions: [canonicalDiscussion],
            channelPinnedItems: [canonicalPin],
          },
        });
      }
      if (
        url.endsWith(
          '/api/workspaces/ws-app-channel-suite-backend/channels/channel-sales/lists/list-channel-sales-experiment_tracker/items/from-message',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-backend-list-item-canonical',
            action: 'channel_list.item_created',
            actor: '销售负责人',
            createdAt: '2026-05-24T08:14:00.000Z',
            summary: '后端创建 List 条目',
            targetId: canonicalListItem.id,
            targetType: 'ChannelListItem',
          },
          item: responseListItem,
          snapshot: {
            ...backendSnapshot,
            channelCanvasBlocks: [canonicalCanvasBlock],
            channelDiscussions: [canonicalDiscussion],
            channelListItems: [canonicalListItem],
            channelPinnedItems: [canonicalPin],
          },
        });
      }
      if (
        url.endsWith(
          '/api/workspaces/ws-app-channel-suite-backend/channels/channel-sales/canvases/canvas-channel-sales-idea_validation/blocks/from-discussion',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-backend-canvas-block-canonical',
            action: 'channel_canvas.block_created',
            actor: '销售负责人',
            createdAt: '2026-05-24T08:15:00.000Z',
            summary: '后端创建文档块',
            targetId: canonicalCanvasBlock.id,
            targetType: 'ChannelCanvasBlock',
          },
          block: responseCanvasBlock,
          snapshot: {
            ...backendSnapshot,
            channelCanvasBlocks: [canonicalCanvasBlock],
            channelDiscussions: [canonicalDiscussion],
            channelPinnedItems: [canonicalPin],
          },
        });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    const messageBubble = await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
    await createDiscussionFromMessage(messageBubble);
    const moreMenu = await openMessageMoreMenu(messageBubble);
    await userEvent.click(within(moreMenu).getByRole('menuitem', { name: '置顶' }));

    expect(await screen.findByRole('heading', { name: canonicalDiscussion.title })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: responseDiscussion.title })).toBeNull();
    await selectChannelSidePanel('置顶');
    const pinnedRail = await screen.findByRole('region', { name: '频道置顶' });
    expect(within(pinnedRail).getByText(canonicalPin.label)).toBeTruthy();
    expect(within(pinnedRail).queryByText(responsePin.label)).toBeNull();

    const discussionRegion = await screen.findByRole('region', { name: '频道讨论' });
    await userEvent.click(within(discussionRegion).getByRole('button', { name: '写入文档' }));

    const canvasCommandRequest = await waitFor(() => {
      const request = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/blocks/from-discussion'));
      expect(request).toBeDefined();
      return request;
    });
    expect(JSON.parse(String(canvasCommandRequest?.[1]?.body))).toEqual({
      actorId: 'member-sales-owner',
      discussionId: canonicalDiscussion.id,
    });
    const canvasRegion = await screen.findByRole('region', { name: '频道文档' });
    const canvasBlockInput = within(canvasRegion).getByRole('textbox', {
      name: `编辑块：${canonicalCanvasBlock.title}`,
    });
    expect(canvasBlockInput.textContent).toBe(canonicalCanvasBlock.body);
    expect(
      within(canvasRegion).queryByRole('textbox', {
        name: `编辑块：${responseCanvasBlock.title}`,
      }),
    ).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '讨论' }));

    const updatedMessageBubble = await screen.findByRole('article', { name: `频道消息：${suiteMessage.content}` });
    await addMessageToChannelList(updatedMessageBubble, '项目任务表');

    const listCommandRequest = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/items/from-message'));
    expect(listCommandRequest).toBeDefined();
    expect(JSON.parse(String(listCommandRequest?.[1]?.body))).toEqual({
      actorId: 'member-sales-owner',
      messageId: suiteMessage.id,
    });
    expect(
      fetchMock.mock.calls.some(([input, init]) => {
        if (!String(input).endsWith('/resource-mutations/run-batch')) {
          return false;
        }

        const body = init?.body ? JSON.parse(String(init.body)) as { operation?: string } : undefined;
        return body?.operation !== '持久化 SignalHub 通知投递批次';
      }),
    ).toBe(false);
    await waitFor(() => {
      const textboxValues = screen
        .getAllByRole('textbox')
        .map((textbox) => (textbox as HTMLInputElement).value);
      expect(textboxValues).toContain(canonicalListItem.title);
      expect(textboxValues).not.toContain(responseListItem.title);
    });
  });

  it('routes backend slash workflow commands through the unified channel command endpoint', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-channel-slash-backend');
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const backendSnapshot = {
      ...snapshot,
      channelMessages: [...snapshot.channelMessages, suiteMessage],
      uiState: {
        ...snapshot.uiState,
        activeView: 'channels' as const,
        selectedChannelId: 'channel-sales',
      },
    };
    const commandRequests: unknown[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/workspaces/ws-app-channel-slash-backend/snapshot')) {
        return jsonResponse(backendSnapshot);
      }
      if (
        url.endsWith('/api/workspaces/ws-app-channel-slash-backend/channels/channel-sales/commands') &&
        method === 'POST'
      ) {
        const body = init?.body ? JSON.parse(String(init.body)) : {};
        commandRequests.push(body);

        return jsonResponse({
          auditEvents: [],
          effects: [],
          message: {
            id: `message-backend-command-${commandRequests.length}`,
            channelId: 'channel-sales',
            content: body.payload,
            kind: 'message',
          },
          outboxItems: [],
          snapshot: backendSnapshot,
        });
      }
      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }
      if (url.endsWith('/api/contracts/cognitive-os')) {
        return jsonResponse({
          capabilityContracts: [],
          endpointGroups: [],
          generatedAt: '2026-05-24T08:00:00.000Z',
          schemaVersion: 'test',
        });
      }

      return jsonResponse({ error: 'not implemented in test' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);
    const messageInput = await screen.findByRole('textbox', { name: '频道消息输入' });

    await userEvent.type(messageInput, '/signal 预算审批材料缺口');
    await userEvent.click(screen.getByRole('button', { name: '执行命令' }));
    await waitFor(() => expect(commandRequests).toHaveLength(1));

    await userEvent.type(messageInput, '/decision 采用 ROI champion 口径');
    await userEvent.click(screen.getByRole('button', { name: '执行命令' }));
    await waitFor(() => expect(commandRequests).toHaveLength(2));

    await userEvent.type(messageInput, '/experiment 访谈 10 个 champion 用户');
    await userEvent.click(screen.getByRole('button', { name: '执行命令' }));
    await waitFor(() => expect(commandRequests).toHaveLength(3));

    expect(commandRequests).toEqual([
      {
        actorId: 'member-sales-owner',
        commandId: 'signal',
        payload: '预算审批材料缺口',
      },
      {
        actorId: 'member-sales-owner',
        commandId: 'decision',
        payload: '采用 ROI champion 口径',
      },
      {
        actorId: 'member-sales-owner',
        commandId: 'experiment',
        payload: '访谈 10 个 champion 用户',
      },
    ]);
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) => String(input).endsWith('/channels/channel-sales/messages') && init?.method === 'POST',
      ),
    ).toBe(false);
  });
});
