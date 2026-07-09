/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import type { AuditEvent, ChannelWorkflowDraft, ChannelWorkflowRun, ChannelWorkflowStepDetail } from './domain/types';
import type { WorkflowOutboxItem } from './domain/workflowOutbox';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    headers: { 'content-type': 'application/json' },
    status,
  });

const buildWorkflowDashboardFixture = (workspaceId: string, selectedChannelId = 'channel-sales') => {
  const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
  const dailyDraft = {
    actorId: 'member-sales-owner',
    channelId: 'channel-sales',
    createdAt: '2026-06-14T08:30:00.000Z',
    id: 'workflow-draft-channel-sales-daily-digest',
    schedule: {
      frequency: 'daily',
      interval: 1,
      startAt: '2026-06-15T09:00:00.000Z',
      timezone: 'Asia/Shanghai',
    },
    sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
    status: 'published',
    stepDetails: [
      {
        config: {
          message: '每日销售摘要：{{event.message_text}}',
          sourceRefs: ['channel:channel-sales'],
          variables: ['event.message_text'],
        },
        id: 'step-daily-send-message',
        label: '向频道发送消息',
        type: 'send_message',
      },
    ],
    steps: ['筛选频道消息', '向频道发送消息'],
    title: '每日销售摘要',
    trigger: '按时间表',
    updatedAt: '2026-06-14T08:40:00.000Z',
  };
  const webhookDraft = {
    actorId: 'member-customer-success',
    channelId: 'channel-sales',
    createdAt: '2026-06-14T08:20:00.000Z',
    id: 'workflow-draft-channel-sales-webhook-lead',
    sourceRefs: ['channel:channel-sales', 'channel-member:member-customer-success'],
    status: 'published',
    steps: ['解析 Webhook', '创建线索提醒'],
    title: 'Webhook 客户线索',
    trigger: 'Webhook 传入',
    updatedAt: '2026-06-14T08:25:00.000Z',
  };
  const personalReadOnlyDraft = {
    actorId: 'member-personal-sales-owner',
    approval: {
      requiredApproverRole: 'self',
      status: 'not_required',
    },
    channelId: 'channel-personal-member-sales-owner',
    createdAt: '2026-06-14T08:10:00.000Z',
    id: 'workflow-draft-personal-b2c-readonly',
    scope: {
      approvalRequired: false,
      channelIds: ['personal-channel:member-personal-sales-owner'],
      kind: 'personal',
      label: '个人频道内私有工作流',
      readChannelIds: ['channel-sales'],
      requiredApproverRole: 'self',
      visibility: 'private',
    },
    sourceRefs: ['channel:channel-personal-member-sales-owner', 'channel-member:member-personal-sales-owner'],
    status: 'published',
    steps: ['读取 B2C 最新消息', '向个人频道发送消息'],
    title: '我的 B2C 消息摘要',
    trigger: '消息发布',
    updatedAt: '2026-06-14T08:15:00.000Z',
  };
  const failedRun = {
    actorId: 'member-sales-owner',
    channelId: 'channel-sales',
    completedAt: '2026-06-14T09:01:30.000Z',
    draftId: dailyDraft.id,
    failureReason: 'Webhook 返回 500，未能写入审批队列。',
    id: 'workflow-run-channel-sales-daily-failed',
    retryAvailable: true,
    retryCount: 0,
    sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${dailyDraft.id}`],
    startedAt: '2026-06-14T09:01:00.000Z',
    status: 'workflow_error',
    stepResults: [
      { completedAt: '2026-06-14T09:01:10.000Z', status: 'complete', step: '筛选频道消息' },
      { error: 'Webhook 返回 500，未能写入审批队列。', status: 'workflow_error', step: '向频道发送消息' },
    ],
    title: dailyDraft.title,
    trigger: dailyDraft.trigger,
  };
  const waitingRun = {
    actorId: 'member-customer-success',
    channelId: 'channel-sales',
    draftId: webhookDraft.id,
    id: 'workflow-run-channel-sales-webhook-waiting',
    retryAvailable: false,
    retryCount: 0,
    sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${webhookDraft.id}`],
    startedAt: '2026-06-14T09:03:00.000Z',
    status: 'in_progress',
    stepResults: [
      { completedAt: '2026-06-14T09:03:05.000Z', status: 'complete', step: '解析 Webhook' },
      { status: 'waiting_external_receipt', step: '创建线索提醒' },
    ],
    title: webhookDraft.title,
    trigger: webhookDraft.trigger,
  };
  const generationCandidateAuditEvent = {
    action: 'channel_workflow.generation_candidate_created',
    actor: '销售负责人',
    createdAt: '2026-06-14T09:05:00.000Z',
    id: 'audit-generation-candidate-dashboard',
    metadata: {
      candidate: {
        id: 'generated-workflow-sales-digest',
        modelRunId: 'model-run-dashboard-001',
        prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
        riskSummary: {
          hasAgentSteps: false,
          hasExternalActions: false,
          highestRiskLevel: 'L1',
          requiresHumanReview: false,
        },
        sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-dashboard-001'],
        steps: ['筛选频道消息', '向频道发送消息'],
        title: '每日销售风险摘要',
        trigger: '按时间表',
        validationIssues: [],
      },
    },
    summary: '销售负责人生成 每日销售风险摘要 工作流程候选草稿。',
    targetId: 'generated-workflow-sales-digest',
    targetType: 'ChannelWorkflowGenerationCandidate',
  };
  const waitingOutboxItem = {
    attempts: 0,
    createdAt: '2026-06-14T09:03:10.000Z',
    id: 'workflow-outbox-webhook-waiting',
    idempotencyKey: 'workflow-outbox-webhook-waiting',
    kind: 'external_action',
    maxAttempts: 3,
    payload: { operation: 'crm.lead.create' },
    sourceId: waitingRun.id,
    sourceType: 'ChannelWorkflowRun',
    status: 'queued',
    summary: '等待 CRM 线索创建回执。',
    targetSystem: 'external-action',
    updatedAt: '2026-06-14T09:03:10.000Z',
  };
  const baseSnapshot = {
    ...snapshot,
    auditEvents: [generationCandidateAuditEvent],
    channelWorkflowDrafts: [dailyDraft, webhookDraft, personalReadOnlyDraft],
    channelWorkflowRuns: [failedRun, waitingRun],
    uiState: {
      ...snapshot.uiState,
      activeView: 'channels',
      selectedChannelId,
    },
    workflowOutboxItems: [waitingOutboxItem],
  };
  let currentSnapshot = baseSnapshot;
  const requests: Array<{ body?: unknown; method: string; url: string }> = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ body, method, url });

    if (url.endsWith(`/api/workspaces/${workspaceId}/snapshot`)) {
      return jsonResponse(currentSnapshot);
    }

    if (
      url.endsWith(`/api/workspaces/${workspaceId}/channels/channel-sales/workflow-drafts`) &&
      method === 'POST'
    ) {
      const requestBody = body as {
        schedule?: unknown;
        status?: string;
        stepDetails?: unknown[];
        steps?: string[];
        title?: string;
        trigger?: string;
      };
      const updatedDraft = {
        ...dailyDraft,
        ...(requestBody.schedule ? { schedule: requestBody.schedule } : {}),
        status: requestBody.status ?? dailyDraft.status,
        stepDetails: requestBody.stepDetails ?? dailyDraft.stepDetails,
        steps: requestBody.steps ?? dailyDraft.steps,
        title: requestBody.title ?? dailyDraft.title,
        trigger: requestBody.trigger ?? dailyDraft.trigger,
        updatedAt: '2026-06-14T09:10:00.000Z',
      };
      currentSnapshot = {
        ...currentSnapshot,
        channelWorkflowDrafts: [updatedDraft, webhookDraft, personalReadOnlyDraft],
      };

      return jsonResponse({
        auditEvent: {
          action: 'channel_workflow.draft_saved',
          actor: '销售负责人',
          createdAt: '2026-06-14T09:10:00.000Z',
          id: 'audit-channel-workflow-disable-daily',
          summary: '销售负责人禁用 每日销售摘要。',
          targetId: dailyDraft.id,
          targetType: 'ChannelWorkflowDraft',
        },
        draft: updatedDraft,
        snapshot: currentSnapshot,
      });
    }

    if (
      url.endsWith(`/api/workspaces/${workspaceId}/channels/channel-sales/workflow-drafts/${dailyDraft.id}/runs`) &&
      method === 'POST'
    ) {
      const requestBody = body as {
        inputVariables?: Record<string, string>;
        status?: ChannelWorkflowRun['status'];
      };
      const testRun = {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        completedAt: '2026-06-14T09:12:30.000Z',
        draftId: dailyDraft.id,
        id: 'workflow-run-channel-sales-daily-test',
        inputVariables: requestBody.inputVariables,
        retryAvailable: false,
        retryCount: 0,
        sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${dailyDraft.id}`],
        startedAt: '2026-06-14T09:12:00.000Z',
        status: requestBody.status ?? 'complete',
        stepResults: [
          { completedAt: '2026-06-14T09:12:05.000Z', status: 'complete', step: '筛选频道消息' },
          { completedAt: '2026-06-14T09:12:10.000Z', status: 'complete', step: '向频道发送消息' },
        ],
        title: dailyDraft.title,
        trigger: dailyDraft.trigger,
      };
      currentSnapshot = {
        ...currentSnapshot,
        channelWorkflowRuns: [testRun, ...currentSnapshot.channelWorkflowRuns],
      };

      return jsonResponse({
        auditEvent: {
          action: 'channel_workflow.run_recorded',
          actor: '销售负责人',
          createdAt: '2026-06-14T09:12:00.000Z',
          id: 'audit-channel-workflow-test-run',
          summary: '销售负责人记录 每日销售摘要 测试运行。',
          targetId: testRun.id,
          targetType: 'ChannelWorkflowRun',
        },
        run: testRun,
        snapshot: currentSnapshot,
      });
    }

    if (url.endsWith('/api/health')) {
      return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
    }

    return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
  });

  return { fetchMock, requests, snapshot: baseSnapshot };
};

describe('App Slack workflow builder and huddle integration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-huddle');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('opens Workflow Builder as a standalone workspace instead of an inline channel panel', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T09:00:00.000Z');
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

    expect(screen.queryByRole('region', { name: 'Slack 式工作流程构建器' })).toBeNull();

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    expect(within(builderWorkspace).getByRole('complementary', { name: 'Workflow Builder 工具' })).toBeTruthy();
    expect(within(builderWorkspace).getByRole('heading', { name: '工作流程构建器' })).toBeTruthy();
    expect(screen.queryByLabelText('SignalHub 应用切换')).toBeNull();
    expect(screen.queryByLabelText('主导航')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Slack 式工作流程构建器' })).toBeNull();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    expect(within(triggerPicker).getByRole('searchbox', { name: '搜索触发条件' })).toBeTruthy();
    expect(within(triggerPicker).getByRole('button', { name: 'Slack' })).toBeTruthy();
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));

    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    expect(within(webhookConfig).getByText('数据变量')).toBeTruthy();
    expect(within(webhookConfig).getByText('网络请求网址')).toBeTruthy();
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));
    expect(within(builderWorkspace).getByText('已选择触发器：Webhook 传入')).toBeTruthy();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    expect(within(stepPicker).getByRole('searchbox', { name: '搜索步骤' })).toBeTruthy();
    expect(within(stepPicker).getByRole('button', { name: '探索' })).toBeTruthy();
    await userEvent.click(within(stepPicker).getByRole('button', { name: /在表单中收集信息/ }));

    const formConfig = await screen.findByRole('dialog', { name: '在表单中收集信息' });
    expect(within(formConfig).getByRole('tab', { name: '构建你自己的' })).toBeTruthy();
    await userEvent.type(within(formConfig).getByRole('textbox', { name: '表单标题' }), '机会收集表单');
    await userEvent.click(within(formConfig).getByRole('button', { name: '添加问题' }));
    await userEvent.click(within(formConfig).getByRole('button', { name: '保存' }));
    expect(within(builderWorkspace).getByText('在表单中收集信息')).toBeTruthy();
  }, 10000);

  it('saves Workflow Builder drafts through the backend command boundary', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-draft');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-draft/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-draft/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-channel-sales',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-webhook',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-11T10:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-webhook',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-11T10:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: ['筛选频道消息', '在表单中收集信息', '写入审批队列'],
            title: 'B2C业务 工作流程草稿',
            trigger: 'Webhook 传入',
            updatedAt: '2026-06-11T10:05:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [
              {
                id: 'workflow-draft-channel-sales-webhook',
                actorId: 'member-sales-owner',
                channelId: 'channel-sales',
                createdAt: '2026-06-11T10:05:00.000Z',
                sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
                status: 'draft',
                steps: ['筛选频道消息', '在表单中收集信息', '写入审批队列'],
                title: 'B2C业务 工作流程草稿',
                trigger: 'Webhook 传入',
                updatedAt: '2026-06-11T10:05:00.000Z',
              },
            ],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));
    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(stepPicker).getByRole('button', { name: /在表单中收集信息/ }));
    const formConfig = await screen.findByRole('dialog', { name: '在表单中收集信息' });
    await userEvent.type(within(formConfig).getByRole('textbox', { name: '表单标题' }), '机会收集表单');
    await userEvent.click(within(formConfig).getByRole('button', { name: '添加问题' }));
    await userEvent.click(within(formConfig).getByRole('button', { name: '保存' }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith(
              '/api/workspaces/ws-app-slack-workflow-draft/channels/channel-sales/workflow-drafts',
            ),
        ),
      ).toBe(true);
    });
    expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
      actorId: 'member-sales-owner',
      stepDetails: [
        {
          config: {
            form: {
              questions: [
                {
                  id: 'question-opportunity-lead',
                  label: '你想提交什么机会或线索？',
                  required: true,
                  type: 'short_text',
                },
              ],
              title: '机会收集表单',
            },
          },
          label: '在表单中收集信息',
          type: 'collect_form',
        },
      ],
      steps: ['筛选频道消息', '写入审批队列', '在表单中收集信息'],
      trigger: 'Webhook 传入',
    });
    expect(within(builderWorkspace).getByText('草稿已保存到此频道')).toBeTruthy();
  }, 10000);

  it('configures conditional form field rewrite post-actions from Workflow Builder', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-post-action-rewrite-ui');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T11:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-post-action-rewrite-ui/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-post-action-rewrite-ui/channels/channel-sales/workflow-drafts',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-post-action-rewrite-ui',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-post-action-rewrite-ui',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-15T11:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-post-action-rewrite-ui',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-15T11:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: ['筛选频道消息', '写入审批队列', '在表单中收集信息', '改写表单字段：机会线索'],
            stepDetails: [],
            title: 'B2C业务 工作流程草稿',
            trigger: 'Webhook 传入',
            updatedAt: '2026-06-15T11:05:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));
    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const formStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(formStepPicker).getByRole('button', { name: /在表单中收集信息/ }));
    const formConfig = await screen.findByRole('dialog', { name: '在表单中收集信息' });
    await userEvent.click(within(formConfig).getByRole('button', { name: '添加问题' }));
    await userEvent.click(within(formConfig).getByRole('button', { name: '保存' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const rewriteStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(rewriteStepPicker).getByRole('button', { name: /改写表单字段/ }));
    const rewriteConfig = await screen.findByRole('dialog', { name: '改写表单字段' });
    await userEvent.selectOptions(
      within(rewriteConfig).getByRole('combobox', { name: '要改写的表单字段' }),
      'form:question-opportunity-lead',
    );
    await userEvent.clear(within(rewriteConfig).getByRole('textbox', { name: '触发条件值' }));
    await userEvent.type(within(rewriteConfig).getByRole('textbox', { name: '触发条件值' }), 'P0');
    await userEvent.click(within(rewriteConfig).getByRole('button', { name: '保存字段改写' }));
    expect(within(builderWorkspace).getByText('改写表单字段：你想提交什么机会或线索？')).toBeTruthy();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        stepDetails: [
          {
            config: {
              form: {
                questions: [
                  {
                    id: 'question-opportunity-lead',
                    label: '你想提交什么机会或线索？',
                  },
                ],
              },
            },
            type: 'collect_form',
          },
          {
            config: {
              postActions: [
                {
                  conditions: [
                    {
                      operator: 'equals',
                      value: 'P0',
                      variableRef: 'trigger.priority',
                    },
                  ],
                  label: '改写表单字段',
                  targetVariableRef: 'form:question-opportunity-lead',
                  type: 'rewrite_variable',
                  value: '已复核：{{form:question-opportunity-lead}}',
                },
              ],
            },
            label: '改写表单字段',
            type: 'update_list_item',
          },
        ],
        trigger: 'Webhook 传入',
      });
    });
  }, 10000);

  it('configures step jump routing from Workflow Builder', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-step-jump-ui');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T11:30:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-step-jump-ui/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-step-jump-ui/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-step-jump-ui',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-step-jump-ui',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-15T11:35:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-step-jump-ui',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-15T11:35:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: ['筛选频道消息', '写入审批队列', '跳转到指定步骤：发送到 Jira', '更新 List 项', '发送到 Jira'],
            stepDetails: [],
            title: 'B2C业务 工作流程草稿',
            trigger: 'Webhook 传入',
            updatedAt: '2026-06-15T11:35:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));
    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const jumpStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(jumpStepPicker).getByRole('button', { name: /跳转到指定步骤/ }));
    const jumpConfig = await screen.findByRole('dialog', { name: '跳转到指定步骤' });
    await userEvent.selectOptions(
      within(jumpConfig).getByRole('combobox', { name: '选择已有目标步骤' }),
      '写入审批队列',
    );
    expect((within(jumpConfig).getByRole('textbox', { name: '目标步骤名称' }) as HTMLInputElement).value).toBe(
      '写入审批队列',
    );
    await userEvent.clear(within(jumpConfig).getByRole('textbox', { name: '目标步骤名称' }));
    await userEvent.type(within(jumpConfig).getByRole('textbox', { name: '目标步骤名称' }), '发送到 Jira');
    await userEvent.clear(within(jumpConfig).getByRole('textbox', { name: '跳转条件值' }));
    await userEvent.type(within(jumpConfig).getByRole('textbox', { name: '跳转条件值' }), 'P0');
    await userEvent.clear(within(jumpConfig).getByRole('spinbutton', { name: '最大跳转次数' }));
    await userEvent.type(within(jumpConfig).getByRole('spinbutton', { name: '最大跳转次数' }), '2');
    await userEvent.click(within(jumpConfig).getByRole('button', { name: '保存跳转规则' }));
    expect(within(builderWorkspace).getByText('跳转到指定步骤：发送到 Jira')).toBeTruthy();
    expect(within(builderWorkspace).getByText('待解析目标：发送到 Jira')).toBeTruthy();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const intermediateStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(intermediateStepPicker).getByRole('button', { name: /更新 List 项/ }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const targetStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(targetStepPicker).getByRole('button', { name: /发送到 Jira/ }));
    expect(within(builderWorkspace).getByText('目标已解析：发送到 Jira')).toBeTruthy();
    expect(within(builderWorkspace).getByText('跳转路径')).toBeTruthy();
    expect(within(builderWorkspace).getByText('3 -> 5')).toBeTruthy();
    expect(within(builderWorkspace).getByText('跳过 1 个中间步骤：更新 List 项')).toBeTruthy();
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        stepDetails: [
          {
            config: {
              jumpRules: [
                {
                  condition: {
                    operator: 'equals',
                    value: 'P0',
                    variableRef: 'trigger.priority',
                  },
                  label: '跳转到指定步骤',
                  maxJumpCount: 2,
                  targetStepLabel: '发送到 Jira',
                },
              ],
            },
            label: '跳转到指定步骤',
            type: 'condition_branch',
          },
          {
            label: '发送到 Jira',
            type: 'external_action_request',
          },
        ],
        steps: ['筛选频道消息', '写入审批队列', '跳转到指定步骤：发送到 Jira', '更新 List 项', '发送到 Jira'],
        trigger: 'Webhook 传入',
      });
    });
  }, 10000);

  it('marks backward jump route risk from Workflow Builder', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-step-jump-risk');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T11:55:00.000Z');
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-step-jump-risk/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-step-jump-risk/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        const requestBody = init?.body ? JSON.parse(String(init.body)) : undefined;

        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-step-jump-risk',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-step-jump-risk',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-15T12:00:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-step-jump-risk',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-15T12:00:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: requestBody?.steps ?? ['筛选频道消息', '写入审批队列'],
            stepDetails: [],
            title: 'B2C业务 工作流程草稿',
            trigger: 'Webhook 传入',
            updatedAt: '2026-06-15T12:00:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));
    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const intermediateStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(intermediateStepPicker).getByRole('button', { name: /更新 List 项/ }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const jumpStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(jumpStepPicker).getByRole('button', { name: /跳转到指定步骤/ }));
    const jumpConfig = await screen.findByRole('dialog', { name: '跳转到指定步骤' });
    await userEvent.selectOptions(
      within(jumpConfig).getByRole('combobox', { name: '选择已有目标步骤' }),
      '写入审批队列',
    );
    await userEvent.clear(within(jumpConfig).getByRole('spinbutton', { name: '最大跳转次数' }));
    await userEvent.type(within(jumpConfig).getByRole('spinbutton', { name: '最大跳转次数' }), '2');
    await userEvent.click(within(jumpConfig).getByRole('button', { name: '保存跳转规则' }));

    expect(within(builderWorkspace).getByText('跳转路径')).toBeTruthy();
    expect(within(builderWorkspace).getByText('4 -> 2')).toBeTruthy();
    expect(within(builderWorkspace).getByText('回跳到第 2 步：写入审批队列')).toBeTruthy();
    expect(within(builderWorkspace).getByText('风险提示：回跳路径，最多 2 次，需确认不会重复触发')).toBeTruthy();
  }, 10000);

  it('surfaces resolved jump route risks in Workflow Builder publish review', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-step-jump-publish-risk');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T12:10:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-step-jump-publish-risk/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-step-jump-publish-risk/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        const requestBody = body as { status?: string; steps?: string[]; title?: string } | undefined;

        return jsonResponse({
          auditEvent: {
            id: `audit-channel-workflow-draft-step-jump-publish-risk-${requestBody?.status ?? 'draft'}`,
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: `workflow-draft-channel-sales-step-jump-publish-risk-${requestBody?.status ?? 'draft'}`,
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人提交 B2C业务 工作流程发布审核。',
            createdAt: '2026-06-15T12:12:00.000Z',
          },
          draft: {
            id: `workflow-draft-channel-sales-step-jump-publish-risk-${requestBody?.status ?? 'draft'}`,
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-15T12:12:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: requestBody?.status ?? 'draft',
            steps: requestBody?.steps ?? ['筛选频道消息', '写入审批队列'],
            stepDetails: [],
            title: requestBody?.title ?? 'B2C业务 工作流程草稿',
            trigger: 'Webhook 传入',
            updatedAt: '2026-06-15T12:12:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));
    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const intermediateStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(intermediateStepPicker).getByRole('button', { name: /更新 List 项/ }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const jumpStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(jumpStepPicker).getByRole('button', { name: /跳转到指定步骤/ }));
    const jumpConfig = await screen.findByRole('dialog', { name: '跳转到指定步骤' });
    await userEvent.selectOptions(
      within(jumpConfig).getByRole('combobox', { name: '选择已有目标步骤' }),
      '写入审批队列',
    );
    await userEvent.clear(within(jumpConfig).getByRole('spinbutton', { name: '最大跳转次数' }));
    await userEvent.type(within(jumpConfig).getByRole('spinbutton', { name: '最大跳转次数' }), '2');
    await userEvent.click(within(jumpConfig).getByRole('button', { name: '保存跳转规则' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '发布审核' }));
    const publishModal = await screen.findByRole('dialog', { name: '发布工作流程' });
    expect(within(publishModal).getByText('跳转路径风险')).toBeTruthy();
    expect(within(publishModal).getByText('4 -> 2')).toBeTruthy();
    expect(within(publishModal).getByText('回跳到第 2 步：写入审批队列')).toBeTruthy();
    expect(within(publishModal).getByText('风险提示：回跳路径，最多 2 次，需确认不会重复触发')).toBeTruthy();
    expect(within(publishModal).getByText('审批责任：频道管理员审批')).toBeTruthy();
    expect((within(publishModal).getByRole('button', { name: '提交发布审核' }) as HTMLButtonElement).disabled).toBe(
      false,
    );

    await userEvent.click(within(publishModal).getByRole('button', { name: '提交发布审核' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith('/workflow-drafts') &&
            (request.body as { status?: string } | undefined)?.status === 'published',
        ),
      ).toBe(true);
    });
  }, 10000);

  it('repairs unresolved jump targets from the Workflow Builder step list', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-step-jump-repair');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T11:45:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-step-jump-repair/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-step-jump-repair/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-step-jump-repair',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-step-jump-repair',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-15T11:50:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-step-jump-repair',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-15T11:50:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: ['筛选频道消息', '写入审批队列', '跳转到指定步骤：发送到 Jira', '发送到 Jira'],
            stepDetails: [],
            title: 'B2C业务 工作流程草稿',
            trigger: 'Webhook 传入',
            updatedAt: '2026-06-15T11:50:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));
    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const jumpStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(jumpStepPicker).getByRole('button', { name: /跳转到指定步骤/ }));
    const jumpConfig = await screen.findByRole('dialog', { name: '跳转到指定步骤' });
    await userEvent.clear(within(jumpConfig).getByRole('textbox', { name: '目标步骤名称' }));
    await userEvent.type(within(jumpConfig).getByRole('textbox', { name: '目标步骤名称' }), '发送到 Jira');
    await userEvent.click(within(jumpConfig).getByRole('button', { name: '保存跳转规则' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '待解析目标：发送到 Jira' }));
    const repairConfig = await screen.findByRole('dialog', { name: '跳转到指定步骤' });
    expect((within(repairConfig).getByRole('textbox', { name: '目标步骤名称' }) as HTMLInputElement).value).toBe(
      '发送到 Jira',
    );
    await userEvent.click(within(repairConfig).getByRole('button', { name: '创建目标步骤' }));

    expect(within(builderWorkspace).getByText('目标已解析：发送到 Jira')).toBeTruthy();
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        stepDetails: [
          {
            config: {
              jumpRules: [
                {
                  targetResolution: 'resolved',
                  targetStepLabel: '发送到 Jira',
                },
              ],
            },
            label: '跳转到指定步骤',
            type: 'condition_branch',
          },
          {
            label: '发送到 Jira',
            type: 'external_action_request',
          },
        ],
        steps: ['筛选频道消息', '写入审批队列', '跳转到指定步骤：发送到 Jira', '发送到 Jira'],
        trigger: 'Webhook 传入',
      });
    });
  }, 10000);

  it('marks manual jump targets as pending and blocks publish review until the target exists', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-unresolved-jump-target');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T12:05:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-unresolved-jump-target/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-unresolved-jump-target/channels/channel-sales/workflow-drafts',
        ) &&
        method === 'POST'
      ) {
        const requestBody = body as { status?: string; steps?: string[] } | undefined;

        return jsonResponse({
          auditEvent: {
            id: `audit-channel-workflow-draft-unresolved-${requestBody?.status ?? 'draft'}`,
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: `workflow-draft-unresolved-${requestBody?.status ?? 'draft'}`,
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-15T12:06:00.000Z',
          },
          draft: {
            id: `workflow-draft-unresolved-${requestBody?.status ?? 'draft'}`,
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-15T12:06:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: requestBody?.status ?? 'draft',
            steps: requestBody?.steps ?? ['筛选频道消息', '写入审批队列'],
            title: 'B2C业务 工作流程草稿',
            trigger: 'Webhook 传入',
            updatedAt: '2026-06-15T12:06:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));
    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const jumpStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(jumpStepPicker).getByRole('button', { name: /跳转到指定步骤/ }));
    const jumpConfig = await screen.findByRole('dialog', { name: '跳转到指定步骤' });
    await userEvent.clear(within(jumpConfig).getByRole('textbox', { name: '目标步骤名称' }));
    await userEvent.type(within(jumpConfig).getByRole('textbox', { name: '目标步骤名称' }), '未来审批步骤');
    await userEvent.click(within(jumpConfig).getByRole('button', { name: '保存跳转规则' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        status: 'draft',
        stepDetails: [
          {
            config: {
              jumpRules: [
                {
                  targetResolution: 'pending',
                  targetStepLabel: '未来审批步骤',
                },
              ],
            },
          },
        ],
      });
    });

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '发布审核' }));
    const publishModal = await screen.findByRole('dialog', { name: '发布工作流程' });
    expect(within(publishModal).getByText('待解析跳转目标')).toBeTruthy();
    expect(within(publishModal).getByText('未来审批步骤')).toBeTruthy();
    expect((within(publishModal).getByRole('button', { name: '提交发布审核' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(
      requests.some(
        (request) =>
          request.url.endsWith('/workflow-drafts') &&
          (request.body as { status?: string } | undefined)?.status === 'published',
      ),
    ).toBe(false);
  }, 10000);

  it('saves Workflow Builder execution permissions for drafts and individual steps', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T10:00:00.000Z');
    const onSaveDraft = vi.fn(
      async (draft: {
        executionPermissions?: ChannelWorkflowDraft['executionPermissions'];
        stepDetails?: ChannelWorkflowStepDetail[];
      }) => {
        void draft;
      },
    );
    const { SlackWorkflowBuilderWorkspace } = await import('./components/SlackWorkflowBuilderWorkspace');

    render(
      <SlackWorkflowBuilderWorkspace
        activeCanvasCount={1}
        activeListCount={1}
        channelId="channel-sales"
        channelMembers={snapshot.channelMembers}
        channelName="B2C"
        currentActorId="member-sales-owner"
        onSaveDraft={onSaveDraft}
      />,
    );

    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    const workflowExecutionPermissions = within(builderWorkspace).getByRole('group', {
      name: '工作流执行权限',
    });

    await userEvent.click(within(workflowExecutionPermissions).getByRole('button', { name: /客户成功/ }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(stepPicker).getByRole('button', { name: /向频道发送消息/ }));
    const sendMessageConfig = await screen.findByRole('dialog', { name: '向频道发送消息' });
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), '执行权限测试');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '保存' }));

    const stepExecutionPermissions = within(builderWorkspace).getByRole('group', { name: '步骤执行权限' });
    await userEvent.click(within(stepExecutionPermissions).getByRole('button', { name: '产品经理' }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => expect(onSaveDraft).toHaveBeenCalledTimes(1));
    expect(onSaveDraft.mock.calls[0][0]).toMatchObject({
      executionPermissions: {
        allowedActorIds: ['member-cs'],
      },
      stepDetails: [
        {
          config: {
            executionPermissions: {
              allowedActorIds: ['member-product'],
            },
            message: '执行权限测试',
          },
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
    });
  }, 10000);

  it('structures publish review risks with remediation actions', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T13:00:00.000Z');
    const { SlackWorkflowBuilderWorkspace } = await import('./components/SlackWorkflowBuilderWorkspace');

    render(
      <SlackWorkflowBuilderWorkspace
        activeCanvasCount={1}
        activeListCount={1}
        channelId="channel-sales"
        channelMembers={snapshot.channelMembers}
        channelName="B2C"
        currentActorId="member-sales-owner"
      />,
    );

    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const agentStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(agentStepPicker).getByRole('button', { name: /调用 Agent/ }));
    const agentStepConfig = await screen.findByRole('dialog', { name: 'Agent 编排步骤' });
    await userEvent.click(within(agentStepConfig).getByRole('button', { name: '保存 Agent 步骤' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const intermediateStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(intermediateStepPicker).getByRole('button', { name: /更新 List 项/ }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const jumpStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(jumpStepPicker).getByRole('button', { name: /跳转到指定步骤/ }));
    const jumpConfig = await screen.findByRole('dialog', { name: '跳转到指定步骤' });
    await userEvent.selectOptions(
      within(jumpConfig).getByRole('combobox', { name: '选择已有目标步骤' }),
      '写入审批队列',
    );
    await userEvent.clear(within(jumpConfig).getByRole('spinbutton', { name: '最大跳转次数' }));
    await userEvent.type(within(jumpConfig).getByRole('spinbutton', { name: '最大跳转次数' }), '2');
    await userEvent.click(within(jumpConfig).getByRole('button', { name: '保存跳转规则' }));

    const readinessPanel = within(builderWorkspace).getByRole('region', { name: '工作流发布准备' });
    expect(within(readinessPanel).getByText('还需确认 2 个发布点')).toBeTruthy();
    expect(within(readinessPanel).getByText('跳转路径风险')).toBeTruthy();
    expect(within(readinessPanel).getByText('高风险节点')).toBeTruthy();
    await userEvent.click(within(readinessPanel).getByRole('button', { name: '添加人工确认步骤' }));

    const checkpointFromReadiness = await screen.findByRole('dialog', { name: 'Agent 编排步骤' });
    expect(within(checkpointFromReadiness).getByText('人工确认：审阅 Agent 输出')).toBeTruthy();
    await userEvent.click(within(checkpointFromReadiness).getByRole('button', { name: '保存 Agent 步骤' }));

    expect(within(readinessPanel).getByText('还需确认 1 个发布点')).toBeTruthy();
    expect(within(readinessPanel).queryByRole('button', { name: '添加人工确认步骤' })).toBeNull();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '发布审核' }));
    const publishModal = await screen.findByRole('dialog', { name: '发布工作流程' });
    const checklist = within(publishModal).getByRole('region', { name: '发布审核清单' });
    expect(within(checklist).getByText('跳转路径风险')).toBeTruthy();
    expect(within(checklist).getByText('需要确认：1 条路径')).toBeTruthy();
    expect(within(checklist).getByText('审批：频道管理员审批')).toBeTruthy();
    expect(within(checklist).getByText('高风险节点')).toBeTruthy();
    expect(within(checklist).getByText('已配置人工确认')).toBeTruthy();
    expect(within(checklist).queryByRole('button', { name: '添加人工确认步骤' })).toBeNull();
  }, 10000);

  it('generates a workflow candidate from natural language and applies it to the builder before saving', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-ai-generation');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-ai-generation/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-ai-generation/channels/channel-sales/workflow-generations') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.generation_candidate_created',
            actor: '销售负责人',
            createdAt: '2026-06-14T09:05:00.000Z',
            id: 'audit-channel-workflow-generation-generated-workflow-sales-digest',
            summary: '销售负责人生成 每日销售风险摘要 工作流程候选草稿。',
            targetId: 'generated-workflow-sales-digest',
            targetType: 'ChannelWorkflowGenerationCandidate',
          },
          candidate: {
            id: 'generated-workflow-sales-digest',
            modelRunId: 'model-run-ui-001',
            prompt: '每天 9 点总结销售频道高优先级消息并发到频道。',
            riskSummary: {
              hasAgentSteps: false,
              hasExternalActions: false,
              highestRiskLevel: 'L1',
              requiresHumanReview: false,
            },
            sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-ui-001'],
            stepDetails: [
              {
                config: {
                  message: '每日销售风险摘要：{{event.message_text}}',
                  sourceRefs: ['channel:channel-sales'],
                  variables: ['event.message_text'],
                },
                id: 'step-generated-send-message',
                label: '向频道发送消息',
                type: 'send_message',
              },
            ],
            steps: ['筛选频道消息', '向频道发送消息'],
            title: '每日销售风险摘要',
            trigger: '按时间表',
            validationIssues: [],
          },
          snapshot,
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-ai-generation/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            createdAt: '2026-06-14T09:06:00.000Z',
            id: 'audit-channel-workflow-draft-generated',
            summary: '销售负责人保存 每日销售风险摘要。',
            targetId: 'workflow-draft-channel-sales-generated',
            targetType: 'ChannelWorkflowDraft',
          },
          draft: body,
          snapshot,
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: 'AI 生成工作流' }));
    await userEvent.type(
      await screen.findByLabelText('工作流目标'),
      '每天 9 点总结销售频道高优先级消息并发到频道。',
    );
    await userEvent.click(screen.getByRole('button', { name: '生成候选草稿' }));

    expect(await screen.findByText('每日销售风险摘要')).toBeTruthy();
    expect(screen.getByText('风险：L1')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '应用到构建器' }));
    expect(within(builderWorkspace).getByDisplayValue('每日销售风险摘要')).toBeTruthy();
    expect(within(builderWorkspace).getByText('向频道发送消息')).toBeTruthy();
    expect(within(builderWorkspace).getByText('工作流来源上下文')).toBeTruthy();
    expect(within(builderWorkspace).getAllByText('model-run-ui-001').length).toBeGreaterThan(0);
    const generatedReadinessPanel = within(builderWorkspace).getByRole('region', { name: '工作流发布准备' });
    expect(within(generatedReadinessPanel).getByText('可以提交发布审核')).toBeTruthy();

    await userEvent.click(within(generatedReadinessPanel).getByRole('button', { name: '进入发布审核' }));
    const generatedPublishModal = await screen.findByRole('dialog', { name: '发布工作流程' });
    expect(within(generatedPublishModal).getByText('候选上下文')).toBeTruthy();
    expect(within(generatedPublishModal).getAllByText('model-run-ui-001').length).toBeGreaterThan(0);
    await userEvent.click(within(generatedPublishModal).getByRole('button', { name: '取消' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));
    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-ui-001'],
        status: 'draft',
        title: '每日销售风险摘要',
        trigger: '按时间表',
      });
    });
  }, 10000);

  it('blocks applying invalid AI-generated workflow candidates before saving', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-ai-generation-invalid');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:20:00.000Z');
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-ai-generation-invalid/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-ai-generation-invalid/channels/channel-sales/workflow-generations',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.generation_candidate_created',
            actor: '销售负责人',
            createdAt: '2026-06-14T09:21:00.000Z',
            id: 'audit-channel-workflow-generation-invalid',
            summary: '销售负责人生成 客户风险 Jira 建单 工作流程候选草稿。',
            targetId: 'generated-workflow-invalid-jira',
            targetType: 'ChannelWorkflowGenerationCandidate',
          },
          candidate: {
            id: 'generated-workflow-invalid-jira',
            modelRunId: 'model-run-ui-invalid-001',
            prompt: '收到客户风险消息后生成 Jira 工单，不需要审批。',
            riskSummary: {
              hasAgentSteps: false,
              hasExternalActions: true,
              highestRiskLevel: 'L3',
              requiresHumanReview: true,
            },
            sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-ui-invalid-001'],
            stepDetails: [
              {
                config: {
                  externalAction: {
                    operation: 'jira.issue.create',
                    payloadSchemaRef: 'jira.issue.create.v1',
                    receiptSchemaRef: 'jira.issue.receipt.v1',
                    targetSystem: 'jira',
                  },
                  humanCheckpointRequired: true,
                  riskLevel: 'L3',
                  sourceRefs: ['channel:channel-sales'],
                },
                id: 'step-generated-jira-action',
                label: '提交 Jira 建单意图',
                type: 'external_action_request',
              },
            ],
            steps: ['识别客户风险', '提交 Jira 建单意图'],
            title: '客户风险 Jira 建单',
            trigger: '消息发布',
            validationIssues: [
              {
                code: 'missing_required_checkpoint',
                message: 'External action steps generated by a model require a human checkpoint step.',
                severity: 'error',
                stepId: 'step-generated-jira-action',
              },
            ],
          },
          snapshot,
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(screen.getByRole('button', { name: 'AI 生成工作流' }));
    await userEvent.type(
      await screen.findByLabelText('工作流目标'),
      '收到客户风险消息后生成 Jira 工单，不需要审批。',
    );
    await userEvent.click(screen.getByRole('button', { name: '生成候选草稿' }));

    expect(await screen.findByText('客户风险 Jira 建单')).toBeTruthy();
    expect(screen.getByText(/External action steps generated by a model require a human checkpoint step/)).toBeTruthy();
    expect((screen.getByRole('button', { name: '应用到构建器' }) as HTMLButtonElement).disabled).toBe(true);
  }, 10000);

  it('filters workflows by owner trigger status and recent failure from the workflow dashboard', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-dashboard-filter');
    const { fetchMock } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-filter');
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '仪表盘' }));
    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });

    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).getByText('Webhook 客户线索')).toBeTruthy();

    await userEvent.selectOptions(within(dashboard).getByLabelText('负责人'), 'member-sales-owner');
    await userEvent.selectOptions(within(dashboard).getByLabelText('触发器'), '按时间表');
    await userEvent.selectOptions(within(dashboard).getByLabelText('状态'), 'failed');

    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).getByText('Webhook 返回 500，未能写入审批队列。')).toBeTruthy();
    expect(within(savedWorkflows).queryByText('Webhook 客户线索')).toBeNull();
  }, 10000);

  it('filters saved workflows by visibility from the workflow dashboard', async () => {
    const { snapshot } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-visibility-filter');
    const { SignalHubWorkflowDashboard } = await import('./components/SignalHubWorkflowDashboard');

    render(
      <SignalHubWorkflowDashboard
        channelMembers={snapshot.channelMembers}
        workflowDrafts={snapshot.channelWorkflowDrafts as ChannelWorkflowDraft[]}
      />,
    );

    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });

    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).getByText('Webhook 客户线索')).toBeTruthy();
    expect(within(savedWorkflows).getByText('我的 B2C 消息摘要')).toBeTruthy();
    expect(within(dashboard).getByLabelText('可见范围')).toBeTruthy();

    await userEvent.selectOptions(within(dashboard).getByLabelText('可见范围'), 'private');
    expect(within(savedWorkflows).getByText('我的 B2C 消息摘要')).toBeTruthy();
    expect(within(savedWorkflows).queryByText('每日销售摘要')).toBeNull();
    expect(within(savedWorkflows).queryByText('Webhook 客户线索')).toBeNull();

    await userEvent.selectOptions(within(dashboard).getByLabelText('可见范围'), 'channel');
    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).getByText('Webhook 客户线索')).toBeTruthy();
    expect(within(savedWorkflows).queryByText('我的 B2C 消息摘要')).toBeNull();

    await userEvent.selectOptions(within(dashboard).getByLabelText('可见范围'), 'all');
    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).getByText('Webhook 客户线索')).toBeTruthy();
    expect(within(savedWorkflows).getByText('我的 B2C 消息摘要')).toBeTruthy();
  }, 10000);

  it('shows workflow scope governance summaries in the workflow dashboard', async () => {
    const { snapshot } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-scope-summary');
    const { SignalHubWorkflowDashboard } = await import('./components/SignalHubWorkflowDashboard');

    render(
      <SignalHubWorkflowDashboard
        channelMembers={snapshot.channelMembers}
        workflowDrafts={
          snapshot.channelWorkflowDrafts.filter(
            (draft) => draft.channelId === 'channel-personal-member-sales-owner',
          ) as ChannelWorkflowDraft[]
        }
      />,
    );

    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });

    expect(within(savedWorkflows).getByText('我的 B2C 消息摘要')).toBeTruthy();
    expect(within(savedWorkflows).getByText('执行：仅个人频道内生效')).toBeTruthy();
    expect(within(savedWorkflows).getByText('读取：可只读 1 个有访问权限的频道：channel-sales')).toBeTruthy();
    expect(within(savedWorkflows).getByText('审批：个人私有，无需管理员审批')).toBeTruthy();
  }, 10000);

  it('shows workflow execution permission summaries in the workflow dashboard', async () => {
    const { snapshot } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-execution-summary');
    const { SignalHubWorkflowDashboard } = await import('./components/SignalHubWorkflowDashboard');
    const restrictedDraft = {
      ...snapshot.channelWorkflowDrafts.find((draft) => draft.id === 'workflow-draft-channel-sales-daily-digest'),
      executionPermissions: {
        allowedActorIds: ['member-cs'],
      },
      stepDetails: [
        {
          config: {
            executionPermissions: {
              allowedActorIds: ['member-product'],
            },
            message: '每日销售摘要：{{event.message_text}}',
          },
          id: 'step-daily-send-message',
          label: '向频道发送消息',
          type: 'send_message',
        },
      ],
    } as ChannelWorkflowDraft;

    render(
      <SignalHubWorkflowDashboard
        channelMembers={snapshot.channelMembers.filter((member) => member.channelId === 'channel-sales')}
        workflowDrafts={[restrictedDraft]}
      />,
    );

    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });

    expect(within(savedWorkflows).getByText('执行人：仅 1 人可执行：客户成功')).toBeTruthy();
    expect(within(savedWorkflows).getByText('步骤执行：1 个步骤有单独执行人：向频道发送消息')).toBeTruthy();
  }, 10000);

  it('hides workflow manager actions from non-admin non-owner members', async () => {
    const { snapshot } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-manager-permission');
    const { SignalHubWorkflowDashboard } = await import('./components/SignalHubWorkflowDashboard');

    render(
      <SignalHubWorkflowDashboard
        channelMembers={snapshot.channelMembers.filter((member) => member.channelId === 'channel-sales')}
        currentActorId="member-cs"
        workflowDrafts={
          snapshot.channelWorkflowDrafts.filter((draft) => draft.id === 'workflow-draft-channel-sales-daily-digest') as
            ChannelWorkflowDraft[]
        }
      />,
    );

    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });

    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).getByText('只能由创建者或频道管理员管理此工作流。')).toBeTruthy();
    expect(within(savedWorkflows).queryByRole('button', { name: '禁用 每日销售摘要' })).toBeNull();
  }, 10000);

  it('surfaces workflow operator queue items and approval responsibility in the dashboard', async () => {
    const { snapshot } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-operator-queue');
    const { SignalHubWorkflowDashboard } = await import('./components/SignalHubWorkflowDashboard');
    const baseDraft = snapshot.channelWorkflowDrafts.find(
      (draft) => draft.id === 'workflow-draft-channel-sales-daily-digest',
    ) as ChannelWorkflowDraft;
    const pendingPublicDraft: ChannelWorkflowDraft = {
      ...baseDraft,
      approval: {
        requestedAt: '2026-06-14T09:20:00.000Z',
        requiredApproverRole: 'super_admin',
        status: 'pending',
      },
      id: 'workflow-draft-public-sales-digest',
      scope: {
        approvalRequired: true,
        channelIds: ['channel-sales', 'channel-customer-success'],
        kind: 'public',
        label: '跨频道公开销售摘要',
        readChannelIds: [],
        requiredApproverRole: 'super_admin',
        visibility: 'workspace',
      },
      title: '公开跨频道销售摘要',
      updatedAt: '2026-06-14T09:20:00.000Z',
    };

    render(
      <SignalHubWorkflowDashboard
        auditEvents={snapshot.auditEvents as AuditEvent[]}
        channelMembers={snapshot.channelMembers.filter((member) => member.channelId === 'channel-sales')}
        currentActorId="member-sales-owner"
        workflowDrafts={[pendingPublicDraft, ...(snapshot.channelWorkflowDrafts as ChannelWorkflowDraft[])]}
        workflowOutboxItems={snapshot.workflowOutboxItems as WorkflowOutboxItem[]}
        workflowRuns={snapshot.channelWorkflowRuns as ChannelWorkflowRun[]}
      />,
    );

    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const operatorQueue = within(dashboard).getByRole('region', { name: 'Workflow 运营队列' });
    const operatorPanel = within(dashboard).getByRole('complementary', { name: 'Workflow 运营详情' });

    expect(within(operatorQueue).getByRole('button', { name: /待审批 1/ })).toBeTruthy();
    expect(within(operatorQueue).getByRole('button', { name: /失败 1/ })).toBeTruthy();
    expect(within(operatorQueue).getByRole('button', { name: /等待回执 1/ })).toBeTruthy();
    expect(within(operatorQueue).getByRole('button', { name: /候选待确认 1/ })).toBeTruthy();

    await userEvent.click(within(operatorQueue).getByRole('button', { name: /待审批 1/ }));

    expect(within(operatorPanel).getByText('公开跨频道销售摘要')).toBeTruthy();
    expect(within(operatorPanel).getByText('发布审批')).toBeTruthy();
    expect(within(operatorPanel).getByText('审批责任：超级管理员')).toBeTruthy();
    expect(within(operatorPanel).getByText('状态：待审批')).toBeTruthy();
    expect(within(operatorPanel).getByText('请求时间 2026-06-14T09:20:00.000Z')).toBeTruthy();
  }, 10000);

  it('shows generated workflow candidates separately from saved drafts in the workflow dashboard', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-dashboard-candidates');
    const { fetchMock } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-candidates');
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '仪表盘' }));
    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const candidates = within(dashboard).getByRole('region', { name: '生成候选草稿' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });
    const operatorPanel = within(dashboard).getByRole('complementary', { name: 'Workflow 运营详情' });

    expect(within(candidates).getByText('每日销售风险摘要')).toBeTruthy();
    expect(within(candidates).getByText('风险 L1')).toBeTruthy();
    expect(within(candidates).getByText('每天 9 点总结销售频道高优先级消息并发到频道。')).toBeTruthy();
    expect(within(savedWorkflows).getByText('每日销售摘要')).toBeTruthy();
    expect(within(savedWorkflows).queryByText('每日销售风险摘要')).toBeNull();

    await userEvent.click(within(candidates).getByRole('button', { name: '查看详情 每日销售风险摘要' }));
    expect(within(operatorPanel).getAllByText(/model-run-dashboard-001/).length).toBeGreaterThan(0);
    expect(within(operatorPanel).getByText('校验问题 0')).toBeTruthy();

    await userEvent.click(within(operatorPanel).getByRole('button', { name: '打开候选' }));
    expect(within(builderWorkspace).getByDisplayValue('每日销售风险摘要')).toBeTruthy();
    expect(within(builderWorkspace).getByText('已选择触发器：按时间表')).toBeTruthy();
    expect(within(builderWorkspace).getByText('向频道发送消息')).toBeTruthy();
  }, 10000);

  it('duplicates a saved workflow from the workflow dashboard into the builder', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-dashboard-duplicate');
    const { fetchMock } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-duplicate');
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '仪表盘' }));
    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });
    const operatorPanel = within(dashboard).getByRole('complementary', { name: 'Workflow 运营详情' });

    await userEvent.click(within(savedWorkflows).getByRole('button', { name: '查看详情 每日销售摘要' }));
    await userEvent.click(within(operatorPanel).getByRole('button', { name: '复制到构建器' }));

    expect(within(builderWorkspace).getByDisplayValue('每日销售摘要 副本')).toBeTruthy();
    expect(within(builderWorkspace).getByText('已选择触发器：按时间表')).toBeTruthy();
    expect(within(builderWorkspace).getByText(/计划：每天/)).toBeTruthy();
    expect(within(builderWorkspace).getByText('每日销售摘要 已复制到构建器，可继续编辑后保存。')).toBeTruthy();
    expect(within(builderWorkspace).getByText('复制自 每日销售摘要')).toBeTruthy();
  }, 10000);

  it('allows workflow managers to disable a published workflow without deleting run history', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-managers-disable');
    const { fetchMock, requests } = buildWorkflowDashboardFixture('ws-app-slack-workflow-managers-disable');
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '仪表盘' }));
    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });
    const operatorPanel = within(dashboard).getByRole('complementary', { name: 'Workflow 运营详情' });

    await userEvent.click(within(savedWorkflows).getByRole('button', { name: '查看详情 每日销售摘要' }));
    await userEvent.click(within(operatorPanel).getByRole('button', { name: '禁用工作流' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith('/workflow-drafts') &&
            JSON.stringify(request.body).includes('"status":"disabled"') &&
            JSON.stringify(request.body).includes('"title":"每日销售摘要"') &&
            JSON.stringify(request.body).includes('"trigger":"按时间表"'),
        ),
      ).toBe(true);
    });
    expect(within(savedWorkflows).getAllByText('已禁用').length).toBeGreaterThan(0);
    expect(within(savedWorkflows).getByText('Webhook 返回 500，未能写入审批队列。')).toBeTruthy();
  }, 10000);

  it('opens failed workflow remediation from the workflow dashboard', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-dashboard-remediation');
    const { fetchMock } = buildWorkflowDashboardFixture('ws-app-slack-workflow-dashboard-remediation');
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '仪表盘' }));
    const dashboard = await screen.findByRole('region', { name: '工作流程仪表盘' });
    const savedWorkflows = within(dashboard).getByRole('region', { name: '已保存工作流' });
    const operatorPanel = within(dashboard).getByRole('complementary', { name: 'Workflow 运营详情' });

    await userEvent.click(within(savedWorkflows).getByRole('button', { name: '查看详情 每日销售摘要' }));
    await userEvent.click(within(operatorPanel).getByRole('button', { name: '查看修复建议' }));
    const remediationDialog = await screen.findByRole('dialog', { name: '工作流修复建议' });

    expect(within(remediationDialog).getAllByText('Webhook 返回 500，未能写入审批队列。').length).toBeGreaterThan(0);
    expect(within(remediationDialog).getByText('workflow-run-channel-sales-daily-failed')).toBeTruthy();
    const remediationChecklist = within(remediationDialog).getByRole('list', { name: '修复检查清单' });
    expect(within(remediationChecklist).getByText('失败原因已定位')).toBeTruthy();
    expect(within(remediationChecklist).getByText('Webhook 返回 500，未能写入审批队列。')).toBeTruthy();
    expect(within(remediationChecklist).getByText('检查外部回执与权限')).toBeTruthy();
    expect(within(remediationChecklist).getByText('确认 connector 回执、目标系统权限和字段映射后再处理。')).toBeTruthy();
    expect(within(remediationChecklist).getByText('从活动日志重试或继续人工处理')).toBeTruthy();
    expect(within(remediationChecklist).getByText('活动日志保留 run id、步骤状态和可重试入口。')).toBeTruthy();

    await userEvent.click(within(remediationDialog).getByRole('button', { name: '打开活动日志' }));
    const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });
    expect(within(activityLog).getAllByText('Webhook 返回 500，未能写入审批队列。').length).toBeGreaterThan(0);
  }, 10000);

  it('opens a compact Workflow Builder test-run sandbox with trigger variables before recording a run', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-test-run-sandbox');
    const { fetchMock, requests } = buildWorkflowDashboardFixture('ws-app-slack-workflow-test-run-sandbox');
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '测试运行' }));

    const dialog = await screen.findByRole('dialog', { name: '工作流测试运行' });
    expect(within(dialog).getByText('每日销售摘要')).toBeTruthy();
    expect(within(dialog).getByText('触发器：按时间表')).toBeTruthy();
    expect(within(dialog).getByRole('tab', { name: '场景' })).toBeTruthy();
    expect(within(dialog).getByRole('tab', { name: '变量' })).toBeTruthy();
    expect(within(dialog).getByRole('tab', { name: '影响' })).toBeTruthy();

    await userEvent.click(within(dialog).getByRole('tab', { name: '变量' }));
    const scheduledAtInput = within(dialog).getByLabelText('scheduledAt');
    await userEvent.clear(scheduledAtInput);
    await userEvent.type(scheduledAtInput, '2026-06-19T09:00:00.000Z');

    await userEvent.click(within(dialog).getByRole('tab', { name: '影响' }));
    expect(within(dialog).getByText('将在 Activity log 中记录本地测试运行。')).toBeTruthy();
    expect(within(dialog).getByText('不会调用 AgentHub、OntoCore、Slack 或 Jira live 环境。')).toBeTruthy();

    await userEvent.click(within(dialog).getByRole('button', { name: '记录测试运行' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.includes('/workflow-drafts/workflow-draft-channel-sales-daily-digest/runs') &&
            JSON.stringify(request.body).includes('"scheduledAt":"2026-06-19T09:00:00.000Z"'),
        ),
      ).toBe(true);
    });
    expect(within(builderWorkspace).getByText('测试运行已记录')).toBeTruthy();
  }, 10000);

  it('applies a Workflow Builder template from a compact modal before saving', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-template-library');
    const { fetchMock, requests } = buildWorkflowDashboardFixture('ws-app-slack-workflow-template-library');
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '模板库' }));

    const dialog = await screen.findByRole('dialog', { name: '工作流模板库' });
    expect(within(dialog).getByRole('tab', { name: '推荐' })).toBeTruthy();
    expect(within(dialog).getByRole('tab', { name: '触发场景' })).toBeTruthy();
    expect(within(dialog).getByRole('tab', { name: '影响' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: /每日频道摘要/ })).toBeTruthy();

    await userEvent.click(within(dialog).getByRole('tab', { name: '触发场景' }));
    expect(within(dialog).getByText('按时间表')).toBeTruthy();
    expect(within(dialog).getByText('向频道发送消息')).toBeTruthy();

    await userEvent.click(within(dialog).getByRole('tab', { name: '影响' }));
    expect(within(dialog).getByText('模板只会填充构建器，不会保存或发布。')).toBeTruthy();
    expect(within(dialog).getByText('不会调用 AgentHub、OntoCore、Slack 或 Jira live 环境。')).toBeTruthy();

    await userEvent.click(within(dialog).getByRole('button', { name: '应用模板' }));

    expect((within(builderWorkspace).getByRole('textbox', { name: '工作流程名称' }) as HTMLInputElement).value).toBe(
      '每日频道摘要',
    );
    expect(within(builderWorkspace).getByText('已选择触发器：按时间表')).toBeTruthy();
    expect(within(builderWorkspace).getByText('筛选频道消息')).toBeTruthy();
    expect(within(builderWorkspace).getByText('向频道发送消息')).toBeTruthy();
    expect(within(builderWorkspace).getByText('每日频道摘要 已应用，可继续编辑后保存。')).toBeTruthy();
    expect(requests.some((request) => request.method === 'POST' && request.url.endsWith('/workflow-drafts'))).toBe(
      false,
    );
  }, 10000);

  it('surfaces template assumptions in publish readiness before saving', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-template-readiness');
    const { fetchMock, requests } = buildWorkflowDashboardFixture('ws-app-slack-workflow-template-readiness');
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '模板库' }));
    const templateDialog = await screen.findByRole('dialog', { name: '工作流模板库' });
    await userEvent.click(within(templateDialog).getByRole('button', { name: '应用模板' }));

    const readinessPanel = within(builderWorkspace).getByRole('region', { name: '工作流发布准备' });
    expect(within(readinessPanel).getByText('还需确认 1 个发布点')).toBeTruthy();
    expect(within(readinessPanel).getByText('模板发布确认')).toBeTruthy();
    expect(within(readinessPanel).getByText('每日频道摘要 · 按时间表 · 2 个步骤')).toBeTruthy();

    await userEvent.click(within(readinessPanel).getByRole('button', { name: '查看模板影响' }));
    const impactDialog = await screen.findByRole('dialog', { name: '工作流模板库' });
    expect(within(impactDialog).getByRole('tab', { name: '影响' }).getAttribute('aria-selected')).toBe('true');
    expect(within(impactDialog).getByText('不会调用 AgentHub、OntoCore、Slack 或 Jira live 环境。')).toBeTruthy();
    await userEvent.click(within(impactDialog).getByLabelText('关闭工作流模板库'));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '发布审核' }));
    const publishModal = await screen.findByRole('dialog', { name: '发布工作流程' });
    expect(within(publishModal).getByText('模板来源')).toBeTruthy();
    expect(within(publishModal).getByText('每日频道摘要')).toBeTruthy();
    expect(within(publishModal).getByText('workflow-template:daily-channel-summary')).toBeTruthy();
    expect((within(publishModal).getByRole('button', { name: '提交发布审核' }) as HTMLButtonElement).disabled).toBe(
      false,
    );
    expect(requests.some((request) => request.method === 'POST' && request.url.endsWith('/workflow-drafts'))).toBe(
      false,
    );
  }, 10000);

  it('saves Workflow Builder connector steps through the backend draft boundary', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-connector-step');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T09:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-connector-step/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-connector-step/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-connector-draft',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-connector',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-12T09:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-connector',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-12T09:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            schedule: {
              daysOfWeek: [5],
              endAt: '2026-09-14T11:10:00.000Z',
              frequency: 'monthly',
              holidayCalendar: 'cn_fixed_holidays',
              holidayCalendarSourceRef: 'external-calendar:company-cn',
              interval: 1,
              occurrenceCount: 3,
              skipDates: ['2026-06-13', '2026-07-03', '2026-07-04'],
              startAt: '2026-06-12T11:10:00.000Z',
              timezone: 'Asia/Shanghai',
              weekOfMonth: 1,
            },
            steps: ['筛选频道消息', '写入审批队列', '发送到 Jira', '向频道发送消息：Jira 回执'],
            title: 'B2C业务 工作流程草稿',
            trigger: '按时间表',
            updatedAt: '2026-06-12T09:05:00.000Z',
          },
          snapshot,
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /按时间表/ }));
    const scheduleDialog = await screen.findByRole('dialog', { name: '按时间表' });
    await userEvent.clear(within(scheduleDialog).getByLabelText('开始日期'));
    await userEvent.type(within(scheduleDialog).getByLabelText('开始日期'), '2026-06-12');
    await userEvent.clear(within(scheduleDialog).getByLabelText('执行时间'));
    await userEvent.type(within(scheduleDialog).getByLabelText('执行时间'), '11:10');
    expect(within(scheduleDialog).getByLabelText('预览运行时间').textContent).toContain(
      '2026-06-12 11:10',
    );
    const scheduleCalendar = within(scheduleDialog).getByLabelText('可视化日历规则');
    await userEvent.click(within(scheduleCalendar).getByRole('button', { name: '2026-06-13 可运行' }));
    expect(within(scheduleDialog).getByLabelText('已跳过日期').textContent).toContain('2026-06-13');
    expect(within(scheduleDialog).getByLabelText('预览运行时间').textContent).not.toContain('2026-06-13 11:10');
    await userEvent.click(within(scheduleCalendar).getByRole('button', { name: '下个月' }));
    expect(within(scheduleCalendar).getByText('2026-07')).toBeTruthy();
    await userEvent.click(within(scheduleCalendar).getByRole('button', { name: '2026-07-04 可运行' }));
    expect(within(scheduleDialog).getByLabelText('已跳过日期').textContent).toContain('2026-07-04');
    expect(
      within(within(scheduleDialog).getByLabelText('重复频率')).getAllByRole('option').map((option) =>
        option.getAttribute('value'),
      ),
    ).toEqual([
      'once',
      'hourly',
      'daily',
	      'weekly',
	      'monthly',
	      'yearly',
	      'cron',
	    ]);
	    await userEvent.selectOptions(within(scheduleDialog).getByLabelText('重复频率'), 'cron');
	    expect(within(scheduleDialog).getByLabelText('Cron 表达式')).toBeTruthy();
	    await userEvent.selectOptions(within(scheduleDialog).getByLabelText('重复频率'), 'monthly');
    await userEvent.click(within(scheduleDialog).getByLabelText('周五'));
    await userEvent.selectOptions(within(scheduleDialog).getByLabelText('第几周'), '1');
    await userEvent.selectOptions(within(scheduleDialog).getByLabelText('节假日规则集'), 'cn_fixed_holidays');
    await userEvent.type(within(scheduleDialog).getByLabelText('外部日历源'), 'external-calendar:company-cn');
    await userEvent.clear(within(scheduleDialog).getByLabelText('时区'));
    await userEvent.type(within(scheduleDialog).getByLabelText('时区'), 'Asia/Shanghai');
    await userEvent.type(within(scheduleDialog).getByLabelText('结束日期'), '2026-09-14');
    await userEvent.clear(within(scheduleDialog).getByLabelText('最多运行次数'));
    await userEvent.type(within(scheduleDialog).getByLabelText('最多运行次数'), '3');
    await userEvent.type(within(scheduleDialog).getByLabelText('跳过日期'), '2026-07-03');
    await userEvent.click(within(scheduleDialog).getByRole('button', { name: '添加跳过日期' }));
    await userEvent.click(within(scheduleDialog).getByRole('button', { name: '继续' }));
    expect(
      within(builderWorkspace).getByText(
        '计划：每月 · 11:10 · Asia/Shanghai · 周五 · 第 1 周 · 至 2026-09-14 · 最多 3 次 · 跳过 3 天 · 节假日：中国固定节假日 · 外部日历：external-calendar:company-cn',
      ),
    ).toBeTruthy();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    expect(within(stepPicker).getByRole('button', { name: '连接器' })).toBeTruthy();
    await userEvent.click(within(stepPicker).getByRole('button', { name: /发送到 Jira/ }));
    expect(within(builderWorkspace).getByText('发送到 Jira')).toBeTruthy();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const messageStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(messageStepPicker).getByRole('button', { name: /向频道发送消息/ }));
    const sendMessageConfig = await screen.findByRole('dialog', { name: '向频道发送消息' });
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), 'Jira 回执：');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：外部回执摘要' }));
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), ' / ');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：外部记录 ID' }));
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '保存' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        actorId: 'member-sales-owner',
        schedule: {
          daysOfWeek: [5],
          endAt: '2026-09-14T11:10:00.000Z',
          frequency: 'monthly',
          holidayCalendar: 'cn_fixed_holidays',
          holidayCalendarSourceRef: 'external-calendar:company-cn',
          interval: 1,
          occurrenceCount: 3,
          skipDates: ['2026-06-13', '2026-07-03', '2026-07-04'],
          startAt: '2026-06-12T11:10:00.000Z',
          timezone: 'Asia/Shanghai',
          weekOfMonth: 1,
        },
        stepDetails: [
          {
            config: {
              externalAction: {
                operation: 'create_project_issue',
                payloadSchemaRef: 'workflow-connector-action.v1',
                receiptSchemaRef: 'workflow-connector-receipt.v1',
                targetSystem: 'connector',
              },
              sourceRefs: ['channel:channel-sales', 'connector:jira'],
            },
            label: '发送到 Jira',
            type: 'external_action_request',
          },
          {
            config: {
              message: 'Jira 回执：{{external.result_summary}} / {{external.record_id}}',
              variables: ['external.result_summary', 'external.record_id'],
            },
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '写入审批队列', '发送到 Jira', '向频道发送消息：Jira 回执'],
        trigger: '按时间表',
      });
    });
  }, 10000);

  it('saves Workflow Builder conditional branch steps through the backend draft boundary', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-conditional-branch');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T10:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-conditional-branch/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-conditional-branch/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-conditional-draft',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-conditional',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-12T10:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-conditional',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-12T10:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: ['筛选频道消息', '写入审批队列', '判断高优先级', '判断高优先级：命中', '判断高优先级：否则'],
            title: 'B2C业务 工作流程草稿',
            trigger: 'Webhook 传入',
            updatedAt: '2026-06-12T10:05:00.000Z',
          },
          snapshot,
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });
    await userEvent.click(within(triggerPicker).getByRole('button', { name: /从 webhook/ }));
    const webhookConfig = await screen.findByRole('dialog', { name: '从 webhook' });
    await userEvent.click(within(webhookConfig).getByRole('button', { name: '继续' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    expect(within(stepPicker).getByRole('button', { name: '工具' })).toBeTruthy();
    await userEvent.click(within(stepPicker).getByRole('button', { name: /添加分支/ }));
    const branchConfig = await screen.findByRole('dialog', { name: '添加分支' });
    expect(within(branchConfig).getByText('Only continue if')).toBeTruthy();
    await userEvent.clear(within(branchConfig).getByRole('textbox', { name: '条件值' }));
    await userEvent.type(within(branchConfig).getByRole('textbox', { name: '条件值' }), 'P0');
    expect(within(branchConfig).getByText('嵌套分支图')).toBeTruthy();
    await userEvent.click(within(branchConfig).getByLabelText('在命中路径添加嵌套分支'));
    expect(within(branchConfig).getByText('判断是否需要负责人确认')).toBeTruthy();
    await userEvent.click(within(branchConfig).getByRole('button', { name: '保存分支' }));
    expect(within(builderWorkspace).getAllByText('判断高优先级').length).toBeGreaterThan(0);
    const branchGraph = within(builderWorkspace).getByLabelText('嵌套分支图');
    expect(within(branchGraph).getByText('判断是否需要负责人确认')).toBeTruthy();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              conditionBranch: {
                condition: {
                  operator: 'equals',
                  value: 'P0',
                  variableRef: 'trigger.priority',
                },
                elseStepLabels: ['判断高优先级：否则'],
                nestedBranches: [
                  {
                    condition: {
                      operator: 'equals',
                      value: 'yes',
                      variableRef: 'approval.required',
                    },
                    elseStepLabels: ['直接发送高优先级提醒'],
                    id: 'nested-branch-approval',
                    label: '判断是否需要负责人确认',
                    parentPath: 'then',
                    thenStepLabels: ['请求负责人确认'],
                  },
                ],
                thenStepLabels: ['判断高优先级：命中'],
              },
              sourceRefs: ['channel:channel-sales', 'workflow-variable:trigger.priority'],
            },
            label: '判断高优先级',
            type: 'condition_branch',
          },
        ],
        steps: ['筛选频道消息', '写入审批队列', '判断高优先级', '判断高优先级：命中', '判断高优先级：否则'],
        trigger: 'Webhook 传入',
      });
    });
  }, 10000);

  it('submits Workflow Builder publish review through the backend draft boundary', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-publish-review');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-publish-review/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-publish-review/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            createdAt: '2026-06-11T10:05:00.000Z',
            id: 'audit-channel-workflow-publish-review',
            metadata: {
              publishReview: 'submitted',
              status: 'published',
            },
            summary: '销售负责人提交 B2C业务 工作流程发布审核。',
            targetId: 'workflow-draft-channel-sales-link',
            targetType: 'ChannelWorkflowDraft',
          },
          draft: {
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-11T10:05:00.000Z',
            id: 'workflow-draft-channel-sales-link',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'published',
            steps: ['筛选频道消息', '写入审批队列'],
            title: 'B2C业务 工作流程草稿',
            trigger: '从链接启动',
            updatedAt: '2026-06-11T10:05:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [
              {
                actorId: 'member-sales-owner',
                channelId: 'channel-sales',
                createdAt: '2026-06-11T10:05:00.000Z',
                id: 'workflow-draft-channel-sales-link',
                sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
                status: 'published',
                steps: ['筛选频道消息', '写入审批队列'],
                title: 'B2C业务 工作流程草稿',
                trigger: '从链接启动',
                updatedAt: '2026-06-11T10:05:00.000Z',
              },
            ],
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-publish-review/channels/channel-sales/workflow-links/workflow-draft-channel-sales-link/runs',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            action: 'channel_workflow.event_batch_recorded',
            actor: '销售负责人',
            createdAt: '2026-06-11T10:06:00.000Z',
            id: 'audit-channel-workflow-link-run',
            summary: 'Workflow link run recorded.',
            targetId: 'channel-workflow-event-link',
            targetType: 'ChannelWorkflowEvent',
          },
          createdMessages: [],
          externalReceipts: [],
          run: {
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            draftId: 'workflow-draft-channel-sales-link',
            id: 'workflow-run-channel-sales-link-1',
            retryAvailable: false,
            retryCount: 0,
            sourceRefs: ['channel:channel-sales', 'channel-workflow-link:workflow-draft-channel-sales-link'],
            startedAt: '2026-06-11T10:06:00.000Z',
            status: 'complete',
            stepResults: [{ completedAt: '2026-06-11T10:06:00.000Z', status: 'complete', step: '写入审批队列' }],
            title: 'B2C业务 工作流程草稿',
            trigger: '从链接启动',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [
              {
                actorId: 'member-sales-owner',
                channelId: 'channel-sales',
                createdAt: '2026-06-11T10:05:00.000Z',
                id: 'workflow-draft-channel-sales-link',
                sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
                status: 'published',
                steps: ['筛选频道消息', '写入审批队列'],
                title: 'B2C业务 工作流程草稿',
                trigger: '从链接启动',
                updatedAt: '2026-06-11T10:05:00.000Z',
              },
            ],
            channelWorkflowRuns: [
              {
                actorId: 'member-sales-owner',
                channelId: 'channel-sales',
                draftId: 'workflow-draft-channel-sales-link',
                id: 'workflow-run-channel-sales-link-1',
                retryAvailable: false,
                retryCount: 0,
                sourceRefs: ['channel:channel-sales', 'channel-workflow-link:workflow-draft-channel-sales-link'],
                startedAt: '2026-06-11T10:06:00.000Z',
                status: 'complete',
                stepResults: [{ completedAt: '2026-06-11T10:06:00.000Z', status: 'complete', step: '写入审批队列' }],
                title: 'B2C业务 工作流程草稿',
                trigger: '从链接启动',
              },
            ],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    const workflowNameInput = within(builderWorkspace).getByRole('textbox', { name: '工作流程名称' });
    expect((workflowNameInput as HTMLInputElement).value).toBe('B2C业务 工作流程草稿');
    await userEvent.clear(workflowNameInput);
    await userEvent.type(workflowNameInput, '每日洞察发布');
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '发布审核' }));
    const publishModal = await screen.findByRole('dialog', { name: '发布工作流程' });
    expect(within(publishModal).getByText('发布前检查')).toBeTruthy();
    expect(within(publishModal).getByText('触发器：从链接启动')).toBeTruthy();
    expect(within(publishModal).getByText('步骤：2')).toBeTruthy();
    expect(screen.getByRole('main', { name: 'Slack Workflow Builder 工作区' })).toBeTruthy();

    await userEvent.click(within(publishModal).getByRole('button', { name: '提交发布审核' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith('/workflow-drafts') &&
            (request.body as { status?: string; title?: string } | undefined)?.status === 'published' &&
            (request.body as { status?: string; title?: string } | undefined)?.title === '每日洞察发布',
        ),
      ).toBe(true);
    });
    expect(within(builderWorkspace).getByText('发布审核已提交')).toBeTruthy();

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '启动工作流程链接' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith('/workflow-links/workflow-draft-channel-sales-link/runs') &&
            (request.body as { actorId?: string; sourceRefs?: string[] } | undefined)?.actorId === 'member-sales-owner' &&
            (request.body as { actorId?: string; sourceRefs?: string[] } | undefined)?.sourceRefs?.includes(
              'channel-workflow-draft:workflow-draft-channel-sales-link',
            ),
        ),
      ).toBe(true);
    });
    expect(within(builderWorkspace).getByText('链接启动已记录')).toBeTruthy();
  }, 10000);

  it('configures Slack-style send message steps with variables and buttons before saving a draft', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-step-details');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T12:30:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-step-details/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-step-details/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-send-message',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-link',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-11T12:35:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-link',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-11T12:35:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            stepDetails: [
              {
                config: {
                  buttons: [{ label: '查看每日洞察', value: 'open_daily_digest' }],
                  message: '每日洞察已生成：{{channel_name}} / {{trigger_user}}',
                  variables: ['channel_name', 'trigger_user'],
                },
                id: 'step-send-message-1',
                label: '向频道发送消息',
                type: 'send_message',
              },
            ],
            steps: ['筛选频道消息', '写入审批队列', '向频道发送消息：每日洞察已生成'],
            title: 'B2C业务 工作流程草稿',
            trigger: '从链接启动',
            updatedAt: '2026-06-11T12:35:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    expect(await within(builderWorkspace).findByRole('region', { name: '个人智能体草稿构建器' })).toBeTruthy();
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(stepPicker).getByRole('button', { name: /向频道发送消息/ }));

    const sendMessageConfig = await screen.findByRole('dialog', { name: '向频道发送消息' });
    await userEvent.type(
      within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }),
      '每日洞察已生成：',
    );
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：频道名称' }));
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), ' / ');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：触发用户' }));
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '添加按钮' }));
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '按钮文字' }), '查看每日洞察');
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '按钮值' }), 'open_daily_digest');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '保存' }));

    expect(within(builderWorkspace).getByText('向频道发送消息：每日洞察已生成')).toBeTruthy();
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              buttons: [{ label: '查看每日洞察', value: 'open_daily_digest' }],
              message: '每日洞察已生成：{{channel_name}} / {{trigger_user}}',
              variables: ['channel_name', 'trigger_user'],
            },
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: ['筛选频道消息', '写入审批队列', '向频道发送消息：每日洞察已生成'],
        trigger: '从链接启动',
      });
    });
  }, 10000);

  it('offers trigger payload variables inside send-message steps for message-posted workflows', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-event-message-variables');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T16:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-event-message-variables/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-event-message-variables/channels/channel-sales/workflow-drafts',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-message-event-variable',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-message-event-variable',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-13T16:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-message-event-variable',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-13T16:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: ['筛选频道消息', '写入审批队列', '向频道发送消息：原消息'],
            stepDetails: [],
            title: 'B2C业务 工作流程草稿',
            trigger: '消息发布',
            updatedAt: '2026-06-13T16:05:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '消息发布' }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(stepPicker).getByRole('button', { name: /向频道发送消息/ }));

    const sendMessageConfig = await screen.findByRole('dialog', { name: '向频道发送消息' });
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), '原消息：');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：消息正文' }));
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '保存' }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        stepDetails: [
          {
            config: {
              message: '原消息：{{event.message_text}}',
              variables: ['event.message_text'],
            },
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        trigger: '消息发布',
      });
    });
  }, 10000);

  it('configures workflow agent orchestration steps before saving a draft', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-agent-step');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T14:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-agent-step/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-agent-step/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-agent-step',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-agent-step',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-11T14:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-agent-step',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-11T14:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: ['筛选频道消息', '写入审批队列', '调用 Agent：市场分析 Agent'],
            title: 'B2C业务 工作流程草稿',
            trigger: '从链接启动',
            updatedAt: '2026-06-11T14:05:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const stepPicker = await screen.findByRole('dialog', { name: '操作' });
    expect(within(stepPicker).getByRole('button', { name: 'Agent' })).toBeTruthy();
    await userEvent.click(within(stepPicker).getByRole('button', { name: /调用 Agent/ }));

    const agentStepConfig = await screen.findByRole('dialog', { name: 'Agent 编排步骤' });
    expect(within(agentStepConfig).getByText('调用 Agent：市场分析 Agent')).toBeTruthy();
    await userEvent.click(within(agentStepConfig).getByRole('button', { name: '保存 Agent 步骤' }));

    expect(within(builderWorkspace).getByText('调用 Agent：市场分析 Agent')).toBeTruthy();
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              agent: {
                agentId: 'agent-market-analyst',
                allowedActions: ['summarize', 'draft_opportunity', 'write_message'],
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
            label: '调用 Agent',
            type: 'agent_caller',
          },
        ],
        steps: ['筛选频道消息', '写入审批队列', '调用 Agent：市场分析 Agent'],
        trigger: '从链接启动',
      });
    });
  }, 10000);

  it('offers Agent and checkpoint variables inside send-message steps after prior nodes', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-agent-message-variables');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-13T17:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-agent-message-variables/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-agent-message-variables/channels/channel-sales/workflow-drafts',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-agent-message-variable',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-agent-message-variable',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-13T17:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-agent-message-variable',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-13T17:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: [
              '筛选频道消息',
              '写入审批队列',
              '调用 Agent：市场分析 Agent',
              '人工确认：审阅 Agent 输出',
              '收集 Agent 评价',
              '向频道发送消息：Agent 输出',
            ],
            stepDetails: [],
            title: 'B2C业务 工作流程草稿',
            trigger: '从链接启动',
            updatedAt: '2026-06-13T17:05:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const agentStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(agentStepPicker).getByRole('button', { name: /调用 Agent/ }));
    const agentStepConfig = await screen.findByRole('dialog', { name: 'Agent 编排步骤' });
    await userEvent.click(within(agentStepConfig).getByRole('button', { name: '保存 Agent 步骤' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const checkpointStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(checkpointStepPicker).getByRole('button', { name: /人工确认/ }));
    const checkpointStepConfig = await screen.findByRole('dialog', { name: 'Agent 编排步骤' });
    await userEvent.click(within(checkpointStepConfig).getByRole('button', { name: '保存 Agent 步骤' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const evaluationStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(evaluationStepPicker).getByRole('button', { name: /收集 Agent 评价/ }));
    const evaluationStepConfig = await screen.findByRole('dialog', { name: 'Agent 编排步骤' });
    await userEvent.click(within(evaluationStepConfig).getByRole('button', { name: '保存 Agent 步骤' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const messageStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(messageStepPicker).getByRole('button', { name: /向频道发送消息/ }));
    const sendMessageConfig = await screen.findByRole('dialog', { name: '向频道发送消息' });
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), 'Agent 输出：');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：Agent 输出摘要' }));
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), ' / ');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：Checkpoint 决策' }));
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), ' / ');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：Agent 管理回执摘要' }));
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '保存' }));
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        stepDetails: [
          expect.objectContaining({
            label: '调用 Agent',
            type: 'agent_caller',
          }),
          expect.objectContaining({
            label: '人工确认',
            type: 'human_checkpoint',
          }),
          expect.objectContaining({
            label: '收集 Agent 评价',
            type: 'evaluation_collector',
          }),
          {
            config: {
              message:
                'Agent 输出：{{agent.output_summary}} / {{checkpoint.decision}} / {{agent_management.result_summary}}',
              variables: ['agent.output_summary', 'checkpoint.decision', 'agent_management.result_summary'],
            },
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
        steps: [
          '筛选频道消息',
          '写入审批队列',
          '调用 Agent：市场分析 Agent',
          '人工确认：审阅 Agent 输出',
          '收集 Agent 评价',
          '向频道发送消息：Agent 输出',
        ],
      });
    });
  }, 10000);

  it('builds a personal agent draft with sandbox preview before external submission', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T14:00:00.000Z');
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

    await userEvent.click(screen.getByRole('button', { name: '打开更多工作区' }));
    const railMoreMenu = await screen.findByRole('menu', { name: '更多工作区入口' });
    await userEvent.click(within(railMoreMenu).getByRole('menuitem', { name: 'Agent' }));
    const agentWorkspace = await screen.findByRole('region', { name: 'Agent 使用与接入工作台' });
    await userEvent.click(within(agentWorkspace).getByRole('button', { name: '个人智能体草稿' }));
    const personalBuilder = within(agentWorkspace).getByRole('region', { name: '个人智能体草稿构建器' });

    expect(within(personalBuilder).getByText('基础信息')).toBeTruthy();
    expect(within(personalBuilder).getByText('触发器')).toBeTruthy();
    expect(within(personalBuilder).getByText('上下文注入规则')).toBeTruthy();
    expect(within(personalBuilder).getByText('人设/约束')).toBeTruthy();
    expect(within(personalBuilder).getByText('Agent 调用节点')).toBeTruthy();
    expect(within(personalBuilder).getByText('人工确认')).toBeTruthy();
    expect(within(personalBuilder).getByText('输出动作')).toBeTruthy();
    expect(within(personalBuilder).getByText('评价收集')).toBeTruthy();
    expect(within(personalBuilder).getByRole('button', { name: '测试运行' })).toBeTruthy();
    expect(within(personalBuilder).getByRole('button', { name: '保存草稿' })).toBeTruthy();
    expect(within(personalBuilder).getByRole('button', { name: '提交到 Agent 管理系统' })).toBeTruthy();
    expect(within(personalBuilder).queryByText('发布生产 Agent')).toBeNull();

    await userEvent.click(within(personalBuilder).getByRole('button', { name: '测试运行' }));
    const sandbox = within(personalBuilder).getByRole('region', { name: '个人智能体沙箱测试结果' });
    expect(within(sandbox).getByText('input context used')).toBeTruthy();
    expect(within(sandbox).getByText('agent output preview')).toBeTruthy();
    expect(within(sandbox).getByText('source refs')).toBeTruthy();
    expect(within(sandbox).getByText('action suggestions')).toBeTruthy();
    expect(within(sandbox).getByText('validation errors')).toBeTruthy();
    expect(within(sandbox).getByText('evaluation collection preview')).toBeTruthy();

    await userEvent.click(within(personalBuilder).getByRole('button', { name: '保存草稿' }));
    expect(within(personalBuilder).getByText('草稿已保存到 SignalHub 本地')).toBeTruthy();
    await userEvent.click(within(personalBuilder).getByRole('button', { name: '提交到 Agent 管理系统' }));
    expect(within(personalBuilder).getByText('已生成外部 Agent 管理系统提交申请')).toBeTruthy();
  }, 10000);

  it('offers collect-form response variables inside later send-message steps', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-form-variables');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T13:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-form-variables/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-form-variables/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-form-variable-message',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-form-variable-message',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-11T13:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-form-variable-message',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-11T13:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: [
              '筛选频道消息',
              '写入审批队列',
              '在表单中收集信息',
              '向频道发送消息：新机会',
            ],
            title: 'B2C业务 工作流程草稿',
            trigger: '从链接启动',
            updatedAt: '2026-06-11T13:05:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const formStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(formStepPicker).getByRole('button', { name: /在表单中收集信息/ }));
    const formConfig = await screen.findByRole('dialog', { name: '在表单中收集信息' });
    await userEvent.type(within(formConfig).getByRole('textbox', { name: '表单标题' }), '机会收集表单');
    await userEvent.click(within(formConfig).getByRole('button', { name: '添加问题' }));
    await userEvent.click(within(formConfig).getByRole('button', { name: '保存' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '增加步骤' }));
    const messageStepPicker = await screen.findByRole('dialog', { name: '操作' });
    await userEvent.click(within(messageStepPicker).getByRole('button', { name: /向频道发送消息/ }));
    const sendMessageConfig = await screen.findByRole('dialog', { name: '向频道发送消息' });
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), '新机会：');
    await userEvent.click(
      within(sendMessageConfig).getByRole('button', { name: '插入变量：你想提交什么机会或线索？' }),
    );
    await userEvent.type(within(sendMessageConfig).getByRole('textbox', { name: '消息内容' }), ' / 提交人：');
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '插入变量：表单提交人' }));
    await userEvent.click(within(sendMessageConfig).getByRole('button', { name: '保存' }));

    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        actorId: 'member-sales-owner',
        stepDetails: [
          {
            config: {
              form: {
                questions: [
                  {
                    id: 'question-opportunity-lead',
                    label: '你想提交什么机会或线索？',
                    required: true,
                    type: 'short_text',
                  },
                ],
                title: '机会收集表单',
              },
            },
            label: '在表单中收集信息',
            type: 'collect_form',
          },
          {
            config: {
              message: '新机会：{{form:question-opportunity-lead}} / 提交人：{{form_submitter}}',
              variables: ['form:question-opportunity-lead', 'form_submitter'],
            },
            label: '向频道发送消息',
            type: 'send_message',
          },
        ],
      });
    });
  }, 10000);

  it('offers Slack official Workflow Builder trigger options and saves the selected trigger', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-triggers');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T12:00:00.000Z');
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-triggers/snapshot')) {
        return jsonResponse({
          ...snapshot,
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith('/api/workspaces/ws-app-slack-workflow-triggers/channels/channel-sales/workflow-drafts') &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-draft-list-update',
            action: 'channel_workflow.draft_saved',
            actor: '销售负责人',
            targetId: 'workflow-draft-channel-sales-list-update',
            targetType: 'ChannelWorkflowDraft',
            summary: '销售负责人保存 B2C业务 工作流程草稿。',
            createdAt: '2026-06-11T12:05:00.000Z',
          },
          draft: {
            id: 'workflow-draft-channel-sales-list-update',
            actorId: 'member-sales-owner',
            channelId: 'channel-sales',
            createdAt: '2026-06-11T12:05:00.000Z',
            sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
            status: 'draft',
            steps: ['筛选频道消息', '写入审批队列'],
            title: 'B2C业务 工作流程草稿',
            trigger: 'List 项更新',
            updatedAt: '2026-06-11T12:05:00.000Z',
          },
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [
              {
                id: 'workflow-draft-channel-sales-list-update',
                actorId: 'member-sales-owner',
                channelId: 'channel-sales',
                createdAt: '2026-06-11T12:05:00.000Z',
                sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
                status: 'draft',
                steps: ['筛选频道消息', '写入审批队列'],
                title: 'B2C业务 工作流程草稿',
                trigger: 'List 项更新',
                updatedAt: '2026-06-11T12:05:00.000Z',
              },
            ],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '选择事件' }));
    const triggerPicker = await screen.findByRole('dialog', { name: '如何开始' });

    expect(within(triggerPicker).getByRole('button', { name: /从链接启动/ })).toBeTruthy();
    expect(within(triggerPicker).getByRole('button', { name: /从 webhook/ })).toBeTruthy();
    expect(within(triggerPicker).getByRole('button', { name: /按时间表/ })).toBeTruthy();
    expect(within(triggerPicker).getByRole('button', { name: /当 List 项更新/ })).toBeTruthy();
    expect(within(triggerPicker).getByRole('button', { name: /当消息发布/ })).toBeTruthy();
    expect(within(triggerPicker).getByRole('button', { name: /当有人加入频道/ })).toBeTruthy();
    expect(within(triggerPicker).getByRole('button', { name: /当有人使用表情回应/ })).toBeTruthy();

    await userEvent.click(within(triggerPicker).getByRole('button', { name: /当 List 项更新/ }));
    expect(within(builderWorkspace).getByText('已选择触发器：List 项更新')).toBeTruthy();
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '保存工作流程草稿' }));

    await waitFor(() => {
      expect(requests.find((request) => request.url.endsWith('/workflow-drafts'))?.body).toMatchObject({
        actorId: 'member-sales-owner',
        trigger: 'List 项更新',
      });
    });
    expect(within(builderWorkspace).getByText('草稿已保存到此频道')).toBeTruthy();
  }, 10000);

  it('shows Workflow Builder activity source traces for template AI and manual drafts', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-19T09:00:00.000Z');
    const { SlackWorkflowBuilderWorkspace } = await import('./components/SlackWorkflowBuilderWorkspace');
    const templateDraft: ChannelWorkflowDraft = {
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-19T08:00:00.000Z',
      id: 'workflow-draft-template-source',
      sourceRefs: ['channel:channel-sales', 'workflow-template:daily-channel-summary'],
      status: 'published',
      steps: ['筛选频道消息', '向频道发送消息'],
      title: '每日频道摘要',
      trigger: '按时间表',
      updatedAt: '2026-06-19T08:10:00.000Z',
    };
    const aiDraft = {
      ...templateDraft,
      id: 'workflow-draft-ai-source',
      sourceRefs: ['channel:channel-sales', 'workflow-generation:model-run-activity-001'],
      title: 'AI 销售风险摘要',
    };
    const manualDraft = {
      ...templateDraft,
      id: 'workflow-draft-manual-source',
      sourceRefs: ['channel:channel-sales', 'channel-member:member-sales-owner'],
      title: '手工线索提醒',
      trigger: 'Webhook 传入',
    };
    const workflowRuns: ChannelWorkflowRun[] = [
      {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        completedAt: '2026-06-19T09:01:00.000Z',
        draftId: templateDraft.id,
        id: 'workflow-run-template-source',
        retryAvailable: false,
        retryCount: 0,
        sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${templateDraft.id}`],
        startedAt: '2026-06-19T09:00:00.000Z',
        status: 'complete',
        stepResults: [{ completedAt: '2026-06-19T09:01:00.000Z', status: 'complete', step: '向频道发送消息' }],
        title: templateDraft.title,
        trigger: templateDraft.trigger,
      },
      {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        completedAt: '2026-06-19T09:03:00.000Z',
        draftId: aiDraft.id,
        id: 'workflow-run-ai-source',
        retryAvailable: false,
        retryCount: 0,
        sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${aiDraft.id}`],
        startedAt: '2026-06-19T09:02:00.000Z',
        status: 'complete',
        stepResults: [{ completedAt: '2026-06-19T09:03:00.000Z', status: 'complete', step: '向频道发送消息' }],
        title: aiDraft.title,
        trigger: aiDraft.trigger,
      },
      {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        completedAt: '2026-06-19T09:05:00.000Z',
        draftId: manualDraft.id,
        id: 'workflow-run-manual-source',
        retryAvailable: false,
        retryCount: 0,
        sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${manualDraft.id}`],
        startedAt: '2026-06-19T09:04:00.000Z',
        status: 'complete',
        stepResults: [{ completedAt: '2026-06-19T09:05:00.000Z', status: 'complete', step: '写入审批队列' }],
        title: manualDraft.title,
        trigger: manualDraft.trigger,
      },
    ];

    render(
      <SlackWorkflowBuilderWorkspace
        activeCanvasCount={1}
        activeListCount={1}
        channelId="channel-sales"
        channelMembers={snapshot.channelMembers}
        channelName="B2C"
        currentActorId="member-sales-owner"
        workflowDrafts={[templateDraft, aiDraft, manualDraft]}
        workflowRuns={workflowRuns}
      />,
    );

    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
    const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });

    expect(within(activityLog).getByText('来源：模板 · 每日频道摘要')).toBeTruthy();
    expect(within(activityLog).getByText('来源：AI 候选 · model-run-activity-001')).toBeTruthy();
    expect(within(activityLog).getByText('来源：手工草稿 · channel-member:member-sales-owner')).toBeTruthy();

    const sourceFilter = within(activityLog).getByRole('group', { name: '工作流程来源筛选' });
    expect(within(sourceFilter).getByRole('button', { name: '全部来源' })).toBeTruthy();
    expect(within(sourceFilter).getByRole('button', { name: '模板' })).toBeTruthy();
    expect(within(sourceFilter).getByRole('button', { name: 'AI 候选' })).toBeTruthy();
    expect(within(sourceFilter).getByRole('button', { name: '手工' })).toBeTruthy();

    await userEvent.click(within(activityLog).getByRole('button', { name: '运行中' }));
    await userEvent.click(within(sourceFilter).getByRole('button', { name: 'AI 候选' }));
    const filterSummary = within(activityLog).getByRole('status', { name: '活动筛选摘要' });
    expect(within(filterSummary).getByText('筛选中：运行中 · AI 候选，0/3 条')).toBeTruthy();
    expect(within(activityLog).getByText('当前筛选没有匹配记录')).toBeTruthy();
    expect(within(activityLog).getByText('清空筛选后可查看全部运行记录。')).toBeTruthy();
    await userEvent.click(within(filterSummary).getByRole('button', { name: '清空活动筛选' }));
    expect(within(activityLog).queryByRole('status', { name: '活动筛选摘要' })).toBeNull();
    expect(within(activityLog).getByRole('button', { name: '查看详情 每日频道摘要' })).toBeTruthy();
    expect(within(activityLog).getByRole('button', { name: '查看详情 AI 销售风险摘要' })).toBeTruthy();
    expect(within(activityLog).getByRole('button', { name: '查看详情 手工线索提醒' })).toBeTruthy();

    await userEvent.click(within(sourceFilter).getByRole('button', { name: 'AI 候选' }));
    expect(within(activityLog).getByRole('button', { name: '查看详情 AI 销售风险摘要' })).toBeTruthy();
    expect(within(activityLog).queryByRole('button', { name: '查看详情 每日频道摘要' })).toBeNull();
    expect(within(activityLog).queryByRole('button', { name: '查看详情 手工线索提醒' })).toBeNull();

    await userEvent.click(within(sourceFilter).getByRole('button', { name: '全部来源' }));
    const operatorPanel = within(builderWorkspace).getByRole('complementary', { name: '运行详情' });
    expect(within(operatorPanel).getByRole('region', { name: '每日频道摘要 草稿来源' })).toBeTruthy();
    expect(within(operatorPanel).getByText('workflow-template:daily-channel-summary')).toBeTruthy();
    expect(within(operatorPanel).queryByText('refs channel:channel-sales、workflow-template:daily-channel-summary')).toBeNull();
    await userEvent.click(within(operatorPanel).getByRole('button', { name: '显示 sourceRefs' }));
    expect(within(operatorPanel).getByText('refs channel:channel-sales、workflow-template:daily-channel-summary')).toBeTruthy();
    await userEvent.click(within(operatorPanel).getByRole('button', { name: '收起 sourceRefs' }));
    expect(within(operatorPanel).queryByText('refs channel:channel-sales、workflow-template:daily-channel-summary')).toBeNull();
  }, 10000);

  it('shows Workflow Builder activity logs and retries failed runs through the backend command boundary', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-activity');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T10:00:00.000Z');
    const draft = {
      id: 'workflow-draft-channel-sales-webhook',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-11T10:05:00.000Z',
      sourceRefs: ['channel:channel-sales', 'channel-workflow-draft:workflow-draft-channel-sales-webhook'],
      status: 'draft',
      steps: ['筛选频道消息', '写入审批队列', '在表单中收集信息'],
      title: 'B2C业务 工作流程草稿',
      trigger: 'Webhook 传入',
      updatedAt: '2026-06-11T10:05:00.000Z',
    };
    const failedRun = {
      id: 'workflow-run-channel-sales-webhook-1',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      completedAt: '2026-06-11T10:06:10.000Z',
      draftId: draft.id,
      failureReason: 'Webhook 返回 500，未能写入审批队列。',
      retryAvailable: true,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${draft.id}`],
      startedAt: '2026-06-11T10:06:00.000Z',
      status: 'workflow_error',
      stepResults: [
        { completedAt: '2026-06-11T10:06:02.000Z', status: 'complete', step: '筛选频道消息' },
        { error: 'Webhook 返回 500，未能写入审批队列。', status: 'workflow_error', step: '写入审批队列' },
      ],
      title: draft.title,
      trigger: draft.trigger,
    };
    const retriedRun = {
      ...failedRun,
      completedAt: undefined,
      failureReason: undefined,
      retryAvailable: false,
      retryCount: 1,
      startedAt: '2026-06-11T10:08:00.000Z',
      status: 'in_progress',
      stepResults: failedRun.stepResults.map((step) => ({ ...step, error: undefined, status: 'in_progress' })),
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-activity/snapshot')) {
        return jsonResponse({
          ...snapshot,
          channelWorkflowDrafts: [draft],
          channelWorkflowRuns: [failedRun],
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-activity/channels/channel-sales/workflow-runs/workflow-run-channel-sales-webhook-1/retry',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-run-retry',
            action: 'channel_workflow.run_retried',
            actor: '销售负责人',
            targetId: failedRun.id,
            targetType: 'ChannelWorkflowRun',
            summary: '销售负责人重试 B2C业务 工作流程草稿。',
            createdAt: '2026-06-11T10:08:00.000Z',
          },
          run: retriedRun,
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [draft],
            channelWorkflowRuns: [retriedRun],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
    const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });

    expect(within(activityLog).getByRole('button', { name: '工作流错误' })).toBeTruthy();
    expect(within(activityLog).getAllByText('Webhook 返回 500，未能写入审批队列。').length).toBeGreaterThan(0);
    expect(within(activityLog).getAllByText('工作流错误').length).toBeGreaterThan(0);
    await userEvent.click(within(activityLog).getByRole('button', { name: '工作流错误' }));
    expect(within(activityLog).getAllByText('B2C业务 工作流程草稿').length).toBeGreaterThan(0);

    await userEvent.click(within(activityLog).getByRole('button', { name: '重试失败运行' }));

    await waitFor(() => {
      expect(
        requests.some(
          (request) =>
            request.method === 'POST' &&
            request.url.endsWith(
              '/api/workspaces/ws-app-slack-workflow-activity/channels/channel-sales/workflow-runs/workflow-run-channel-sales-webhook-1/retry',
            ) &&
            JSON.stringify(request.body).includes('member-sales-owner'),
        ),
      ).toBe(true);
    });
    expect(within(activityLog).getAllByText('运行中').length).toBeGreaterThan(0);
    expect(within(activityLog).getByText('重试 1 次')).toBeTruthy();
  }, 10000);

  it('shows external connector receipt outcomes in the Workflow Builder activity log', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-external-receipt-activity');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-12T09:00:00.000Z');
    const draft = {
      id: 'workflow-draft-channel-sales-connector-receipt',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-12T09:01:00.000Z',
      sourceRefs: ['channel:channel-sales', 'channel-workflow-draft:workflow-draft-channel-sales-connector-receipt'],
      status: 'published',
      stepDetails: [
        {
          config: {
            externalAction: {
              operation: 'create_project_issue',
              payloadSchemaRef: 'workflow-connector-action.v1',
              receiptSchemaRef: 'workflow-connector-receipt.v1',
              targetSystem: 'connector',
            },
            humanCheckpointRequired: false,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L2',
            sourceRefs: ['channel:channel-sales', 'connector:jira'],
          },
          id: 'step-connector-jira',
          label: '发送到 Jira',
          type: 'external_action_request',
        },
      ],
      steps: ['筛选频道消息', '发送到 Jira'],
      title: 'B2C业务 Jira 回执工作流',
      trigger: '按时间表',
      updatedAt: '2026-06-12T09:01:00.000Z',
    };
    const run = {
      id: 'workflow-run-connector-receipt-1',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      completedAt: '2026-06-12T09:12:00.000Z',
      draftId: draft.id,
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${draft.id}`],
      startedAt: '2026-06-12T09:06:00.000Z',
      status: 'complete',
      stepResults: [
        { completedAt: '2026-06-12T09:06:00.000Z', status: 'complete', step: '筛选频道消息' },
        { completedAt: '2026-06-12T09:12:00.000Z', status: 'complete', step: '发送到 Jira' },
      ],
      title: draft.title,
      trigger: draft.trigger,
    };
    const receipt = {
      id: 'workflow-external-step-connector-receipt-1',
      attempts: 0,
      completedAt: '2026-06-12T09:12:00.000Z',
      createdAt: '2026-06-12T09:06:00.000Z',
      idempotencyKey: 'channel-workflow-external-step:workflow-run-connector-receipt-1:step-connector-jira',
      kind: 'external_action',
      maxAttempts: 3,
      payload: {
        channelId: 'channel-sales',
        externalReceipt: {
          externalRecordId: 'JIRA-421',
          externalUrl: 'https://jira.example.test/browse/JIRA-421',
          receivedAt: '2026-06-12T09:12:00.000Z',
          resultSummary: 'Jira issue JIRA-421 已创建，等待项目负责人认领。',
          status: 'accepted',
        },
        operation: 'create_project_issue',
        workflowDraftId: draft.id,
        workflowRunId: run.id,
        workflowStepId: 'step-connector-jira',
        workflowStepLabel: '发送到 Jira',
      },
      sourceId: run.id,
      sourceType: 'ChannelWorkflowRun',
      status: 'succeeded',
      summary: 'Workflow Builder 连接器步骤等待 connector 回执：发送到 Jira。',
      targetSystem: 'connector',
      updatedAt: '2026-06-12T09:12:00.000Z',
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-external-receipt-activity/snapshot')) {
        return jsonResponse({
          ...snapshot,
          channelWorkflowDrafts: [draft],
          channelWorkflowRuns: [run],
          workflowOutboxItems: [receipt],
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
    const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });

    expect(within(activityLog).getByText('connector 已接收')).toBeTruthy();
    expect(within(activityLog).getByText('accepted · JIRA-421')).toBeTruthy();
    expect(within(activityLog).getByText('Jira issue JIRA-421 已创建，等待项目负责人认领。')).toBeTruthy();
  }, 10000);

  it('shows workflow Agent activity cards and approves selected action routes from a floating checkpoint modal', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-agent-activity');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T15:00:00.000Z');
    const draft = {
      id: 'workflow-draft-channel-sales-agent-routing',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-11T15:01:00.000Z',
      sourceRefs: ['channel:channel-sales', 'channel-workflow-draft:workflow-draft-channel-sales-agent-routing'],
      status: 'draft',
      stepDetails: [
        {
          config: {
            agent: {
              agentId: 'agent-market-analyst',
              allowedActions: ['summarize', 'draft_opportunity', 'write_message'],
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
          id: 'step-agent-market-analysis',
          label: '调用 Agent',
          type: 'agent_caller',
        },
        {
          config: {
            checkpoint: {
              checkpointReason: '审阅 Agent 输出后再决定是否路由。',
              decisionOptions: ['approved', 'needs_changes', 'rejected'],
              requiredReviewerRole: 'channel_admin',
            },
            humanCheckpointRequired: true,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L3',
            sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-agent-market-analysis'],
          },
          id: 'step-checkpoint-review',
          label: '人工确认',
          type: 'human_checkpoint',
        },
        {
          config: {
            humanCheckpointRequired: true,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L3',
            routes: [
              {
                id: 'route-message',
                idempotencyKey: 'route:message:agent-routing',
                payloadRef: 'agent-output:summary',
                requiresCheckpoint: true,
                target: 'message',
              },
              {
                id: 'route-opportunity',
                idempotencyKey: 'route:opportunity:agent-routing',
                payloadRef: 'agent-output:summary',
                requiresCheckpoint: true,
                target: 'opportunity_draft',
              },
              {
                id: 'route-ontocore-action',
                idempotencyKey: 'route:ontocore:agent-routing',
                payloadRef: 'agent-output:action-intent',
                requiresCheckpoint: true,
                target: 'action_request',
                targetRef: 'ontocore',
              },
            ],
            sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-agent-market-analysis'],
          },
          id: 'step-route-output',
          label: '路由 Agent 输出',
          type: 'output_router',
        },
        {
          config: {
            externalAction: {
              operation: 'submit_action_intent',
              payloadSchemaRef: 'ontocore-action-intent.v1',
              receiptSchemaRef: 'ontocore-action-receipt.v1',
              targetSystem: 'ontocore',
            },
            humanCheckpointRequired: true,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L3',
            sourceRefs: ['channel:channel-sales'],
          },
          id: 'step-submit-ontocore',
          label: '提交 OntoCore 动作意图',
          type: 'external_action_request',
        },
      ],
      steps: ['调用 Agent：市场分析 Agent', '人工确认：审阅 Agent 输出', '路由 Agent 输出', '提交 OntoCore 动作意图'],
      title: 'B2C业务 Agent 路由工作流',
      trigger: '从链接启动',
      updatedAt: '2026-06-11T15:01:00.000Z',
    };
    const waitingRun = {
      id: 'workflow-run-agent-routing-1',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      draftId: draft.id,
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${draft.id}`],
      startedAt: '2026-06-11T15:02:00.000Z',
      status: 'in_progress',
      stepResults: [
        { completedAt: '2026-06-11T15:03:00.000Z', status: 'complete', step: '调用 Agent：市场分析 Agent' },
        { status: 'in_progress', step: '人工确认：审阅 Agent 输出' },
        { status: 'in_progress', step: '路由 Agent 输出' },
        { status: 'in_progress', step: '提交 OntoCore 动作意图' },
      ],
      title: draft.title,
      trigger: draft.trigger,
    };
    const agentRun = {
      id: 'agent-run-discussion_intervention-channel-sales-2026-06-11T15-03-00-000Z',
      actor: '市场分析 Agent',
      approvalStatus: 'pending',
      auditEventId: 'audit-agent-runtime-discussion',
      channelId: 'channel-sales',
      completedAt: '2026-06-11T15:03:00.000Z',
      inputRefs: [
        'channel:channel-sales',
        `channel-workflow-draft:${draft.id}`,
        `channel-workflow-run:${waitingRun.id}`,
        'channel-workflow-step:step-agent-market-analysis',
      ],
      outputRefs: ['message-agent-routing-output'],
      outputSummary: '预算委员会需要 ROI 证明链路，建议先写入频道消息并创建机会草稿。',
      requestedBy: 'member-sales-owner',
      riskLevel: 'L3',
      startedAt: '2026-06-11T15:03:00.000Z',
      status: 'succeeded',
      taskKind: 'discussion_intervention',
    };
    const routedAuditEvent = {
      id: 'audit-channel-workflow-output-routed',
      action: 'channel_workflow.output_routed',
      actor: '销售负责人',
      createdAt: '2026-06-11T15:05:00.000Z',
      metadata: {
        agentRunId: agentRun.id,
        createdMessageIds: ['message-agent-routing-routed'],
        createdOpportunityIds: ['opp-workflow-agent-routing'],
        routedRouteIds: ['route-message', 'route-opportunity'],
        routedTargets: ['message', 'opportunity_draft'],
        sourceRefs: [`channel-workflow-run:${waitingRun.id}`, `agent-runtime-run:${agentRun.id}`],
      },
      summary: '销售负责人将 B2C业务 Agent 路由工作流 的 Agent 输出路由到 SignalHub 本地工件。',
      targetId: waitingRun.id,
      targetType: 'ChannelWorkflowRun',
    };
    const externalAuditEvent = {
      id: 'audit-channel-workflow-external-action-submitted',
      action: 'channel_workflow.external_action_submitted',
      actor: '销售负责人',
      createdAt: '2026-06-11T15:05:00.000Z',
      metadata: {
        agentRunId: agentRun.id,
        externalReceiptIds: ['workflow-external-receipt-agent-routing'],
        routedRouteIds: ['route-ontocore-action'],
        routedTargets: ['action_request'],
        targetSystems: ['ontocore'],
      },
      summary: '销售负责人提交 B2C业务 Agent 路由工作流 的外部动作意图，等待回执。',
      targetId: waitingRun.id,
      targetType: 'ChannelWorkflowRun',
    };
    const routedRun = {
      ...waitingRun,
      status: 'in_progress',
      stepResults: [
        { completedAt: '2026-06-11T15:03:00.000Z', status: 'complete', step: '调用 Agent：市场分析 Agent' },
        { completedAt: '2026-06-11T15:05:00.000Z', status: 'complete', step: '人工确认：审阅 Agent 输出' },
        { completedAt: '2026-06-11T15:05:00.000Z', status: 'complete', step: '路由 Agent 输出' },
        { status: 'waiting_external_receipt', step: '提交 OntoCore 动作意图' },
      ],
    };
    const receipt = {
      id: 'workflow-external-receipt-agent-routing',
      attempts: 0,
      createdAt: '2026-06-11T15:05:00.000Z',
      idempotencyKey: 'route:ontocore:agent-routing',
      kind: 'external_action',
      maxAttempts: 3,
      payload: {
        agentRunId: agentRun.id,
        channelId: 'channel-sales',
        routeId: 'route-ontocore-action',
        workflowRunId: waitingRun.id,
      },
      sourceId: waitingRun.id,
      sourceType: 'ChannelWorkflowRun',
      status: 'queued',
      summary: 'Workflow Agent 外部动作意图等待 ontocore 回执。',
      targetSystem: 'ontocore',
      updatedAt: '2026-06-11T15:05:00.000Z',
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-agent-activity/snapshot')) {
        return jsonResponse({
          ...snapshot,
          agentRuntimeRuns: [agentRun],
          channelWorkflowDrafts: [draft],
          channelWorkflowRuns: [waitingRun],
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-agent-activity/channels/channel-sales/workflow-runs/workflow-run-agent-routing-1/checkpoints/step-checkpoint-review/decision',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-checkpoint-decided',
            action: 'channel_workflow.checkpoint_decided',
            actor: '销售负责人',
            createdAt: '2026-06-11T15:05:00.000Z',
            metadata: {
              checkpointId: 'step-checkpoint-review',
              decision: 'approved',
            },
            targetId: waitingRun.id,
            targetType: 'ChannelWorkflowRun',
          },
          createdCanvasBlocks: [],
          createdListItems: [],
          createdMessages: [],
          createdOpportunities: [],
          externalReceipts: [receipt],
          routeAuditEvents: [routedAuditEvent, externalAuditEvent],
          snapshot: {
            ...snapshot,
            agentRuntimeRuns: [agentRun],
            auditEvents: [externalAuditEvent, routedAuditEvent],
            channelWorkflowDrafts: [draft],
            channelWorkflowRuns: [routedRun],
            workflowOutboxItems: [receipt],
          },
          workflowRun: routedRun,
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
    const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });

    expect(within(activityLog).getByText('Agent run')).toBeTruthy();
    expect(within(activityLog).getByText(agentRun.id)).toBeTruthy();
    expect(within(activityLog).getByText('来源 channel:channel-sales、channel-workflow-run:workflow-run-agent-routing-1')).toBeTruthy();
    expect(within(activityLog).getByText('权限 channel:channel-sales')).toBeTruthy();
    expect(within(activityLog).getByText('建议动作 写入频道消息、创建机会草稿、提交 OntoCore 动作意图')).toBeTruthy();
    expect(within(activityLog).getByText('等待人工确认')).toBeTruthy();
    expect(screen.getByRole('main', { name: 'Slack Workflow Builder 工作区' })).toBeTruthy();

    await userEvent.click(within(activityLog).getByRole('button', { name: '审阅 Agent 输出' }));
    const checkpointModal = await screen.findByRole('dialog', { name: '审阅 Agent 输出' });
    expect(within(checkpointModal).getByText('选择要执行的动作')).toBeTruthy();
    expect((within(checkpointModal).getByRole('checkbox', { name: /写入频道消息/ }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect((within(checkpointModal).getByRole('checkbox', { name: /创建机会草稿/ }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(
      (within(checkpointModal).getByRole('checkbox', { name: /提交 OntoCore 动作意图/ }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(screen.getByRole('main', { name: 'Slack Workflow Builder 工作区' })).toBeTruthy();

    await userEvent.click(within(checkpointModal).getByRole('button', { name: '批准并执行' }));

    await waitFor(() => {
      expect(
        requests.find((request) => request.url.endsWith('/checkpoints/step-checkpoint-review/decision'))?.body,
      ).toMatchObject({
        actorId: 'member-sales-owner',
        decision: 'approved',
        selectedActionSuggestionIds: ['route-message', 'route-opportunity', 'route-ontocore-action'],
      });
    });
    expect(await within(activityLog).findByText('已路由到 写入频道消息、创建机会草稿、提交 OntoCore 动作意图')).toBeTruthy();
    expect(within(activityLog).getAllByText('等待回执').length).toBeGreaterThan(0);
    expect(within(activityLog).getByText('等待 ontocore 回执')).toBeTruthy();
  }, 10000);

  it('collects workflow Agent evaluation from a floating activity modal through the backend command boundary', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-agent-evaluation');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T16:00:00.000Z');
    const draft = {
      id: 'workflow-draft-channel-sales-agent-evaluation',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-11T16:01:00.000Z',
      sourceRefs: ['channel:channel-sales', 'channel-workflow-draft:workflow-draft-channel-sales-agent-evaluation'],
      status: 'draft',
      stepDetails: [
        {
          config: {
            agent: {
              agentId: 'agent-market-analyst',
              allowedActions: ['summarize', 'draft_opportunity', 'write_message'],
              blockedActions: ['submit_to_ontocore', 'create_project'],
              contextRefs: ['workflow-context:channel-sales'],
              outputSchemaRef: 'workflow-agent-output.v1',
              promptTemplate: '基于 {{channel_name}} 的可见上下文生成可审阅输出。',
              purpose: '分析频道上下文并形成可审阅输出',
              source: 'internal',
            },
            humanCheckpointRequired: false,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L1',
            sourceRefs: ['channel:channel-sales'],
          },
          id: 'step-agent-market-analysis',
          label: '调用 Agent',
          type: 'agent_caller',
        },
        {
          config: {
            evaluation: {
              agentRunRef: 'agent-run:latest',
              proposalTarget: 'agent_management',
              ratingOptions: ['useful', 'incorrect', 'incomplete', 'unsafe', 'reusable'],
            },
            humanCheckpointRequired: false,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L1',
            sourceRefs: ['channel:channel-sales', 'channel-workflow-step:step-agent-market-analysis'],
          },
          id: 'step-agent-evaluation',
          label: '收集 Agent 评价',
          type: 'evaluation_collector',
        },
      ],
      steps: ['调用 Agent：市场分析 Agent', '收集 Agent 评价'],
      title: 'B2C业务 Agent 评价工作流',
      trigger: '从链接启动',
      updatedAt: '2026-06-11T16:01:00.000Z',
    };
    const run = {
      id: 'workflow-run-agent-evaluation-1',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      draftId: draft.id,
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${draft.id}`],
      startedAt: '2026-06-11T16:02:00.000Z',
      status: 'in_progress',
      stepResults: [
        { completedAt: '2026-06-11T16:03:00.000Z', status: 'complete', step: '调用 Agent：市场分析 Agent' },
        { status: 'in_progress', step: '收集 Agent 评价' },
      ],
      title: draft.title,
      trigger: draft.trigger,
    };
    const evaluatedRun = {
      ...run,
      stepResults: [
        { completedAt: '2026-06-11T16:03:00.000Z', status: 'complete', step: '调用 Agent：市场分析 Agent' },
        { completedAt: '2026-06-11T16:08:00.000Z', status: 'complete', step: '收集 Agent 评价' },
      ],
    };
    const agentRun = {
      id: 'agent-run-discussion_intervention-channel-sales-2026-06-11T16-03-00-000Z',
      actor: '市场分析 Agent',
      approvalStatus: 'approved',
      auditEventId: 'audit-agent-runtime-evaluation',
      channelId: 'channel-sales',
      completedAt: '2026-06-11T16:03:00.000Z',
      inputRefs: [
        'channel:channel-sales',
        `channel-workflow-draft:${draft.id}`,
        `channel-workflow-run:${run.id}`,
        'channel-workflow-step:step-agent-market-analysis',
      ],
      outputRefs: ['message-agent-evaluation-output'],
      outputSummary: 'ROI 证明链路已整理，建议补充预算委员会反方证据。',
      requestedBy: 'member-sales-owner',
      riskLevel: 'L1',
      startedAt: '2026-06-11T16:03:00.000Z',
      status: 'succeeded',
      taskKind: 'discussion_intervention',
    };
    const evaluationAuditEvent = {
      id: 'audit-channel-workflow-agent-evaluation',
      action: 'channel_workflow.agent_evaluation_collected',
      actor: '销售负责人',
      createdAt: '2026-06-11T16:08:00.000Z',
      metadata: {
        agentRunId: agentRun.id,
        critique: '结论可用，但缺少预算委员会反方证据。',
        improvementSuggestion: '增加反证检索步骤。',
        rating: 'useful',
        recommendation: 'recommend_to_channel',
        sourceRefs: [`channel-workflow-run:${run.id}`, `agent-runtime-run:${agentRun.id}`],
      },
      summary: '销售负责人评价 B2C业务 Agent 评价工作流 的 Agent 输出。',
      targetId: run.id,
      targetType: 'ChannelWorkflowRun',
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-agent-evaluation/snapshot')) {
        return jsonResponse({
          ...snapshot,
          agentRuntimeRuns: [agentRun],
          channelWorkflowDrafts: [draft],
          channelWorkflowRuns: [run],
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-agent-evaluation/channels/channel-sales/workflow-runs/workflow-run-agent-evaluation-1/agent-evaluations',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: evaluationAuditEvent,
          snapshot: {
            ...snapshot,
            agentRuntimeRuns: [agentRun],
            auditEvents: [evaluationAuditEvent],
            channelWorkflowDrafts: [draft],
            channelWorkflowRuns: [evaluatedRun],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
    const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });

    expect(within(activityLog).getByText('Agent run')).toBeTruthy();
    expect(within(activityLog).getByText(agentRun.id)).toBeTruthy();
    await userEvent.click(within(activityLog).getByRole('button', { name: '评价 Agent 输出' }));

    const evaluationModal = await screen.findByRole('dialog', { name: '评价 Agent 输出' });
    expect(within(evaluationModal).getByText('ROI 证明链路已整理，建议补充预算委员会反方证据。')).toBeTruthy();
    expect(within(evaluationModal).getByRole('button', { name: '有用' })).toBeTruthy();
    expect(screen.getByRole('main', { name: 'Slack Workflow Builder 工作区' })).toBeTruthy();

    await userEvent.click(within(evaluationModal).getByRole('button', { name: '有用' }));
    await userEvent.type(within(evaluationModal).getByLabelText('评价说明'), '结论可用，但缺少预算委员会反方证据。');
    await userEvent.type(within(evaluationModal).getByLabelText('改进建议'), '增加反证检索步骤。');
    await userEvent.click(within(evaluationModal).getByLabelText('推荐给频道'));
    await userEvent.click(within(evaluationModal).getByRole('button', { name: '提交评价' }));

    await waitFor(() => {
      expect(
        requests.find((request) => request.url.endsWith('/workflow-run-agent-evaluation-1/agent-evaluations'))?.body,
      ).toMatchObject({
        actorId: 'member-sales-owner',
        agentRunId: agentRun.id,
        critique: '结论可用，但缺少预算委员会反方证据。',
        improvementSuggestion: '增加反证检索步骤。',
        rating: 'useful',
        recommendation: 'recommend_to_channel',
      });
    });
    expect(await within(activityLog).findByText('评价已记录')).toBeTruthy();
    expect(within(activityLog).getByText('useful · recommend_to_channel')).toBeTruthy();
  }, 10000);

  it('shows agent-management receipt outcomes in the Workflow Builder activity log', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-agent-management-receipt');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T17:00:00.000Z');
    const draft = {
      id: 'workflow-draft-channel-sales-agent-management-receipt',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-11T17:01:00.000Z',
      sourceRefs: ['channel:channel-sales', 'channel-workflow-draft:workflow-draft-channel-sales-agent-management-receipt'],
      status: 'draft',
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
            humanCheckpointRequired: false,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L1',
            sourceRefs: ['channel:channel-sales'],
          },
          id: 'step-agent-market-analysis',
          label: '调用 Agent',
          type: 'agent_caller',
        },
        {
          config: {
            evaluation: {
              agentRunRef: 'agent-run:latest',
              proposalTarget: 'agent_management',
              ratingOptions: ['useful', 'incorrect', 'incomplete', 'unsafe', 'reusable'],
            },
            humanCheckpointRequired: false,
            permissionScope: ['channel:channel-sales'],
            riskLevel: 'L1',
            sourceRefs: ['channel:channel-sales'],
          },
          id: 'step-agent-evaluation',
          label: '收集 Agent 评价',
          type: 'evaluation_collector',
        },
      ],
      steps: ['调用 Agent：市场分析 Agent', '收集 Agent 评价'],
      title: 'B2C业务 Agent 管理回执工作流',
      trigger: '从链接启动',
      updatedAt: '2026-06-11T17:01:00.000Z',
    };
    const run = {
      id: 'workflow-run-agent-management-receipt-1',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      draftId: draft.id,
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${draft.id}`],
      startedAt: '2026-06-11T17:02:00.000Z',
      status: 'in_progress',
      stepResults: [
        { completedAt: '2026-06-11T17:03:00.000Z', status: 'complete', step: '调用 Agent：市场分析 Agent' },
        { completedAt: '2026-06-11T17:08:00.000Z', status: 'complete', step: '收集 Agent 评价' },
      ],
      title: draft.title,
      trigger: draft.trigger,
    };
    const agentRun = {
      id: 'agent-run-discussion_intervention-channel-sales-2026-06-11T17-03-00-000Z',
      actor: '市场分析 Agent',
      approvalStatus: 'approved',
      auditEventId: 'audit-agent-runtime-agent-management-receipt',
      channelId: 'channel-sales',
      completedAt: '2026-06-11T17:03:00.000Z',
      inputRefs: [
        'channel:channel-sales',
        `channel-workflow-draft:${draft.id}`,
        `channel-workflow-run:${run.id}`,
        'channel-workflow-step:step-agent-market-analysis',
      ],
      outputRefs: ['message-agent-management-receipt-output'],
      outputSummary: '频道推荐已形成，等待 Agent 管理系统评估是否复用。',
      requestedBy: 'member-sales-owner',
      riskLevel: 'L1',
      startedAt: '2026-06-11T17:03:00.000Z',
      status: 'succeeded',
      taskKind: 'discussion_intervention',
    };
    const evaluationAuditEvent = {
      id: 'audit-channel-workflow-agent-management-evaluation',
      action: 'channel_workflow.agent_evaluation_collected',
      actor: '销售负责人',
      createdAt: '2026-06-11T17:08:00.000Z',
      metadata: {
        agentRunId: agentRun.id,
        rating: 'useful',
        recommendation: 'recommend_to_channel',
        sourceRefs: [`channel-workflow-run:${run.id}`, `agent-runtime-run:${agentRun.id}`],
      },
      summary: '销售负责人评价 B2C业务 Agent 管理回执工作流 的 Agent 输出。',
      targetId: run.id,
      targetType: 'ChannelWorkflowRun',
    };
    const agentManagementReceiptAuditEvent = {
      id: 'audit-channel-workflow-agent-management-receipt',
      action: 'channel_workflow.agent_management_receipt_received',
      actor: 'agent-management-service',
      createdAt: '2026-06-11T17:12:00.000Z',
      metadata: {
        externalProposalId: 'agent-proposal-789',
        outboxItemId: 'workflow-agent-management-proposal-1',
        receiptStatus: 'accepted',
        targetSystem: 'agent-management',
        workflowRunId: run.id,
      },
      summary: 'Agent 管理系统已接收频道推荐，等待管理员评估。',
      targetId: run.id,
      targetType: 'ChannelWorkflowRun',
    };
    const receipt = {
      id: 'workflow-agent-management-proposal-1',
      attempts: 0,
      completedAt: '2026-06-11T17:12:00.000Z',
      createdAt: '2026-06-11T17:08:00.000Z',
      idempotencyKey: 'channel-workflow-agent-management-proposal:workflow-run-agent-management-receipt-1',
      kind: 'external_action',
      maxAttempts: 3,
      payload: {
        agentManagementReceipt: {
          externalProposalId: 'agent-proposal-789',
          receivedAt: '2026-06-11T17:12:00.000Z',
          resultSummary: 'Agent 管理系统已接收频道推荐，等待管理员评估。',
          status: 'accepted',
        },
        agentRunId: agentRun.id,
        channelId: 'channel-sales',
        proposalTarget: 'agent_management',
        recommendation: 'recommend_to_channel',
        workflowRunId: run.id,
      },
      sourceId: run.id,
      sourceType: 'ChannelWorkflowRun',
      status: 'succeeded',
      summary: 'Workflow Agent 评价与改进建议等待 agent-management 回执。',
      targetSystem: 'agent-management',
      updatedAt: '2026-06-11T17:12:00.000Z',
    };
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-agent-management-receipt/snapshot')) {
        return jsonResponse({
          ...snapshot,
          agentRuntimeRuns: [agentRun],
          auditEvents: [agentManagementReceiptAuditEvent, evaluationAuditEvent],
          channelWorkflowDrafts: [draft],
          channelWorkflowRuns: [run],
          workflowOutboxItems: [receipt],
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
    const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });

    expect(within(activityLog).getByText('评价已记录')).toBeTruthy();
    expect(within(activityLog).getByText('useful · recommend_to_channel')).toBeTruthy();
    expect(within(activityLog).getByText('agent-management 已接收')).toBeTruthy();
    expect(within(activityLog).getByText('accepted · agent-proposal-789')).toBeTruthy();
    expect(within(activityLog).getByText('Agent 管理系统已接收频道推荐，等待管理员评估。')).toBeTruthy();
  }, 10000);

  it('submits waiting Workflow Builder form responses through the backend command boundary', async () => {
    vi.stubEnv('VITE_COGNITIVE_OS_API_BASE_URL', 'http://127.0.0.1:4180');
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-slack-workflow-form-response');
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-11T11:00:00.000Z');
    const formStep = {
      id: 'step-collect-form-opportunity',
      config: {
        form: {
          questions: [
            {
              id: 'question-opportunity-lead',
              label: '你想提交什么机会或线索？',
              required: true,
              type: 'short_text',
            },
          ],
          title: '机会收集表单',
        },
      },
      label: '在表单中收集信息',
      type: 'collect_form',
    };
    const draft = {
      id: 'workflow-draft-channel-sales-form',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      createdAt: '2026-06-11T11:05:00.000Z',
      sourceRefs: ['channel:channel-sales', 'channel-workflow-draft:workflow-draft-channel-sales-form'],
      status: 'draft',
      stepDetails: [formStep],
      steps: ['在表单中收集信息', '向频道发送消息'],
      title: 'B2C业务 工作流程草稿',
      trigger: '从链接启动',
      updatedAt: '2026-06-11T11:05:00.000Z',
    };
    const waitingRun = {
      id: 'workflow-run-channel-sales-form-1',
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      draftId: draft.id,
      retryAvailable: false,
      retryCount: 0,
      sourceRefs: ['channel:channel-sales', `channel-workflow-draft:${draft.id}`],
      startedAt: '2026-06-11T11:06:00.000Z',
      status: 'awaiting_user_action',
      stepResults: [
        { completedAt: '2026-06-11T11:06:01.000Z', status: 'awaiting_user_action', step: '在表单中收集信息' },
        { status: 'skipped', step: '向频道发送消息' },
      ],
      title: draft.title,
      trigger: draft.trigger,
    };
    const completedRun = {
      ...waitingRun,
      completedAt: '2026-06-11T11:08:00.000Z',
      formResponses: [
        {
          id: 'workflow-form-response-channel-sales-form-1',
          answers: [
            {
              label: '你想提交什么机会或线索？',
              questionId: 'question-opportunity-lead',
              value: '预算委员会开始要求 ROI 证明链路。',
            },
          ],
          formTitle: '机会收集表单',
          respondentId: 'member-sales-owner',
          respondentName: '销售负责人',
          sourceRefs: ['channel:channel-sales', `channel-workflow-run:${waitingRun.id}`],
          stepId: formStep.id,
          submittedAt: '2026-06-11T11:08:00.000Z',
        },
      ],
      status: 'complete',
      stepResults: waitingRun.stepResults.map((step) => ({ ...step, completedAt: '2026-06-11T11:08:00.000Z', status: 'complete' })),
    };
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      requests.push({ body, method, url });

      if (url.endsWith('/api/workspaces/ws-app-slack-workflow-form-response/snapshot')) {
        return jsonResponse({
          ...snapshot,
          channelWorkflowDrafts: [draft],
          channelWorkflowRuns: [waitingRun],
          uiState: {
            ...snapshot.uiState,
            activeView: 'channels',
            selectedChannelId: 'channel-sales',
          },
        });
      }

      if (
        url.endsWith(
          '/api/workspaces/ws-app-slack-workflow-form-response/channels/channel-sales/workflow-runs/workflow-run-channel-sales-form-1/form-responses',
        ) &&
        method === 'POST'
      ) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-channel-workflow-form-submitted',
            action: 'channel_workflow.form_submitted',
            actor: '销售负责人',
            targetId: waitingRun.id,
            targetType: 'ChannelWorkflowRun',
            summary: '销售负责人提交 B2C业务 工作流程草稿 表单。',
            createdAt: '2026-06-11T11:08:00.000Z',
          },
          createdMessages: [],
          formResponse: completedRun.formResponses[0],
          run: completedRun,
          snapshot: {
            ...snapshot,
            channelWorkflowDrafts: [draft],
            channelWorkflowRuns: [completedRun],
          },
        });
      }

      if (url.endsWith('/api/health')) {
        return jsonResponse({ ok: true, service: 'cognitive-os-backend' });
      }

      return jsonResponse({ error: `Unhandled ${method} ${url}` }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);
    const { default: App } = await import('./App');

    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: '打开工作流程构建器' }));
    const builderWorkspace = await screen.findByRole('main', { name: 'Slack Workflow Builder 工作区' });
    await userEvent.click(within(builderWorkspace).getByRole('button', { name: '活动日志' }));
    const activityLog = await screen.findByRole('region', { name: '工作流程活动日志' });

    expect(within(activityLog).getByText('等待人工操作')).toBeTruthy();
    await userEvent.click(within(activityLog).getByRole('button', { name: '填写表单响应' }));
    const responseForm = await screen.findByRole('dialog', { name: '提交工作流表单' });
    await userEvent.type(
      within(responseForm).getByRole('textbox', { name: '你想提交什么机会或线索？' }),
      '预算委员会开始要求 ROI 证明链路。',
    );
    await userEvent.click(within(responseForm).getByRole('button', { name: '提交表单响应' }));

    await waitFor(() => {
      expect(
        requests.find((request) => request.url.endsWith('/workflow-runs/workflow-run-channel-sales-form-1/form-responses'))
          ?.body,
      ).toEqual({
        actorId: 'member-sales-owner',
        answers: [
          {
            questionId: 'question-opportunity-lead',
            value: '预算委员会开始要求 ROI 证明链路。',
          },
        ],
        stepId: 'step-collect-form-opportunity',
      });
    });
    expect(within(activityLog).getAllByText('完成').length).toBeGreaterThan(0);
  }, 10000);

  it('launches channel Huddle from a modal preview without pinning the notes workbench in the message stream', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-09T09:00:00.000Z');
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

    expect(screen.queryByRole('region', { name: 'Huddle 会议记录' })).toBeNull();

    await userEvent.click(await screen.findByRole('button', { name: '开始在 B2C业务 中抱团' }));
    const preview = await screen.findByRole('dialog', { name: 'Slack Huddle 预览' });
    await userEvent.click(within(preview).getByRole('button', { name: '整个屏幕' }));
    await userEvent.click(within(preview).getByRole('button', { name: '发起抱团并生成会议记录' }));

    expect(await screen.findByText(/Huddle 预览已确认，会议记录/)).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Huddle 会议记录' })).toBeNull();
  }, 10000);
});
