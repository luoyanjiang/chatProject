/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackendResourceMutationBatchReceipt } from './domain/backendResourceMutations';
import { COGNITIVE_OS_STORAGE_KEY, createInitialCognitiveOsSnapshot } from './domain/mockApi';
import { buildIdeaResearchDossier } from './domain/selectors';
import { buildResearchPlaybookExecutionPlan } from './domain/researchPlaybooks';
import type {
  ActionItem,
  AuditEvent,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorRequest,
} from './domain/types';
import { applyResearchPlaybookTaskActionQueue } from './domain/workflowCommands';
import {
  createActionApprovalOutboxItem,
  transitionWorkflowOutboxItem,
  type WorkflowOutboxItem,
  type WorkflowOutboxWorkerRun,
} from './domain/workflowOutbox';

describe('App worker operations panel', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_COGNITIVE_OS_WORKSPACE_ID', 'ws-app-worker-operations');
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('shows concrete affected resource ids for resource mutation batches', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const validationAction: ActionItem = {
      id: 'action-experiment-validation-dossier-idea-roi-1',
      origin: {
        channelId: 'channel-sales',
        dossierId: 'validation-dossier-idea-roi',
        experimentId: 'experiment-validation-dossier-idea-roi-1',
        ideaId: 'idea-roi',
        label: '验证实验 · 行业化 ROI 证明材料',
        sourceRefs: ['idea:idea-roi', 'validation-experiment:experiment-validation-dossier-idea-roi-1'],
        type: 'ValidationExperiment',
      },
      priority: 'P1',
      riskLevel: 'L1',
      status: 'Suggested',
      title: '运行验证实验：验证假设：销售能稳定记录审批结果',
    };
    const blockedValidationAction: ActionItem = {
      ...validationAction,
      id: 'action-experiment-validation-dossier-idea-retention-1',
      origin: {
        ...validationAction.origin!,
        experimentId: 'experiment-validation-dossier-idea-retention-1',
        ideaId: 'idea-retention',
        label: '验证实验 · 留存提醒',
        sourceRefs: ['idea:idea-retention'],
      },
      status: 'Blocked',
      title: '运行验证实验：留存提醒',
    };
    const receipt: BackendResourceMutationBatchReceipt = {
      id: 'resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1',
      idempotencyKey:
        'resource-batch:validation-experiment-action:ws-app-worker-operations:action-experiment-validation-dossier-idea-roi-1',
      operation: '推进验证实验到行动队列',
      status: 'succeeded',
      startedAt: '2026-05-24T08:30:00.000Z',
      completedAt: '2026-05-24T08:30:00.000Z',
      replayCount: 1,
      lastReplayBatchId:
        'resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1-replay-2026-05-24T08-31-00-000Z',
      succeededCount: 2,
      failedCount: 0,
      skippedCount: 0,
      steps: [
        {
          id: 'upsert-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1',
          operation: 'upsert',
          resourceId: 'action-experiment-validation-dossier-idea-roi-1',
          tableName: 'actions',
          status: 'succeeded',
          completedAt: '2026-05-24T08:30:00.000Z',
        },
        {
          id: 'upsert-validation-experiment-action-audit-audit-validation-experiment-action-queued',
          operation: 'upsert',
          resourceId: 'audit-validation-experiment-action-queued-action-experiment-validation-dossier-idea-roi-1',
          tableName: 'audit_events',
          status: 'succeeded',
          completedAt: '2026-05-24T08:30:00.000Z',
        },
      ],
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        actions: [validationAction, blockedValidationAction, ...snapshot.actions],
        backendResourceMutationReceipts: [receipt],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('资源写入批次')).toBeTruthy();
    expect(screen.getByText('验证实验行动')).toBeTruthy();
    expect(screen.getByText('总数 2')).toBeTruthy();
    expect(screen.getByText('待处理 1')).toBeTruthy();
    expect(screen.getByText('阻塞 1')).toBeTruthy();
    expect(screen.getByText('actions:action-experiment-validation-dossier-idea-roi-1')).toBeTruthy();
    expect(
      screen.getByText('audit_events:audit-validation-experiment-action-queued-action-experiment-validation-dossier-idea-roi-1'),
    ).toBeTruthy();
    expect(screen.getByText(/重复命中 1 次/)).toBeTruthy();
  });

  it('shows Canvas and List governance discovery findings in operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const auditEvent: AuditEvent = {
      id: 'audit-governance-dlp-canvas-secret',
      action: 'channel_artifact.governance_discovery_recorded',
      actor: 'user-member',
      channelId: 'channel-sales',
      createdAt: '2026-05-24T08:35:00.000Z',
      metadata: {
        artifactType: 'canvas_block',
        evidencePreview: '客户预算系统临时凭证 secret://[redacted]',
        findingId: 'governance-dlp-credential_secret_reference-canvas_block-canvas-block-secret',
        hook: 'dlp',
        policyId: 'credential_secret_reference',
        recommendedAction: 'restrict_export',
        severity: 'restricted',
      },
      permissionScope: ['channel:channel-sales'],
      sourceRefs: ['channel:channel-sales', 'canvas-block:canvas-block-secret'],
      summary: '凭证或密钥线索：客户预算系统临时凭证 secret://[redacted]',
      targetId: 'canvas-block-secret',
      targetType: 'ChannelCanvasBlock',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        auditEvents: [auditEvent, ...snapshot.auditEvents],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const governancePanel = (await screen.findByText('治理与审计追踪')).closest('div.panel') as HTMLElement;
    expect(within(governancePanel).getByText('治理发现')).toBeTruthy();
    expect(within(governancePanel).getByText('需处理 1')).toBeTruthy();
    expect(within(governancePanel).getByText('credential_secret_reference')).toBeTruthy();
    expect(within(governancePanel).getByText('客户预算系统临时凭证 secret://[redacted]')).toBeTruthy();
  });

  it('shows research playbook task details in workflow outbox operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0];
    const queued = applyResearchPlaybookTaskActionQueue({
      actions: snapshot.actions,
      actor: 'AI 研究员',
      idea,
      now: '2026-05-24T08:40:00.000Z',
      task,
    });
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        actions: queued.patch.actions,
        workflowOutboxItems: queued.outboxItems,
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('Workflow Outbox')).toBeTruthy();
    expect(screen.getByText('Playbook 调研行动')).toBeTruthy();
    expect(screen.getByText('调研总数 1')).toBeTruthy();
    expect(screen.getByText('调研待处理 1')).toBeTruthy();
    expect(screen.getByText(`调研任务 ${task.id}`)).toBeTruthy();
    expect(screen.getByText('Playbook business-feasibility-deep-dive')).toBeTruthy();
    expect(screen.getByText('技能 market-landscape-research')).toBeTruthy();
  });

  it('shows research approval release context and queues the agent run after approval', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates);
    const task = {
      ...buildResearchPlaybookExecutionPlan({ dossier, idea }).tasks[0],
      priority: 'P1' as const,
      requiresHumanApproval: true,
      riskLevel: 'L2' as const,
    };
    const queued = applyResearchPlaybookTaskActionQueue({
      actions: snapshot.actions,
      actor: 'AI 风险审查员',
      idea,
      now: '2026-05-24T08:40:00.000Z',
      task,
    });
    const blockedAgentRun = queued.outboxItems.find((item) => item.kind === 'agent_run');
    const approvalItem = queued.outboxItems.find((item) => item.kind === 'human_approval');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        actions: queued.patch.actions,
        workflowOutboxItems: queued.outboxItems,
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    const approvalPanel = (await screen.findByText('人工审批队列')).closest('div.panel') as HTMLElement;
    expect(within(approvalPanel).getByText('批准后放行 Agent Run')).toBeTruthy();
    expect(blockedAgentRun).toMatchObject({
      status: 'blocked',
    });
    await userEvent.click(within(approvalPanel).getByRole('button', { name: '批准' }));

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem(COGNITIVE_OS_STORAGE_KEY) ?? '{}') as {
        actions?: ActionItem[];
        workflowOutboxItems?: WorkflowOutboxItem[];
      };
      expect(saved.actions?.find((action) => action.id === `action-${task.id}`)).toMatchObject({
        status: 'Approved',
      });
      expect(saved.workflowOutboxItems?.find((item) => item.id === approvalItem?.id)).toMatchObject({
        status: 'succeeded',
      });
      const savedAgentRun = saved.workflowOutboxItems?.find((item) => item.id === blockedAgentRun?.id);
      expect(savedAgentRun).toMatchObject({
        status: 'queued',
      });
      expect(savedAgentRun?.blockedReason).toBeUndefined();
    });
  });

  it('orders worker attention rows by criticality', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const failedOutbox = transitionWorkflowOutboxItem(
      createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-24T07:53:00.000Z'),
      'fail',
      '2026-05-24T07:54:00.000Z',
      'temporary connector handoff delay',
    );
    const connectorWorkerRun: ConnectorWorkerRun = {
      id: 'connector-worker-run-critical-order',
      blockedCount: 0,
      claimedCount: 1,
      completedAt: '2026-05-24T08:00:00.000Z',
      deadLetterCount: 0,
      failedCount: 1,
      heartbeatAt: '2026-05-24T08:00:00.000Z',
      jobResults: [],
      leaseExpiresAt: '2026-05-24T08:05:00.000Z',
      processedCount: 1,
      queueDepthAtEnd: 0,
      queueDepthAtStart: 1,
      retryScheduledCount: 0,
      startedAt: '2026-05-24T07:59:00.000Z',
      status: 'completed_with_errors',
      succeededCount: 0,
      workerId: 'connector-worker-critical-order',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        connectorWorkerRuns: [connectorWorkerRun],
        workflowOutboxItems: [failedOutbox],
        workflowOutboxWorkerRuns: [],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('Worker 异常队列')).toBeTruthy();
    const workerAttentionQueue = screen.getByRole('list', { name: 'Worker 异常队列' });
    const rows = within(workerAttentionQueue).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Connector Worker');
    expect(rows[1].textContent).toContain('Outbox Worker');
    expect(within(rows[0]).getByText('触发原因')).toBeTruthy();
    expect(within(rows[0]).getByText('2 项')).toBeTruthy();
    await userEvent.click(within(rows[0]).getByText('触发原因'));
    expect(within(rows[0]).getByText('过期 Worker 1')).toBeTruthy();
    expect(within(rows[0]).getByText('异常批次 1')).toBeTruthy();
    await userEvent.click(within(rows[0]).getByRole('button', { name: '异常批次 1' }));
    let workerAttentionDrawer = await screen.findByRole('dialog', { name: 'Worker 异常详情' });
    expect(within(workerAttentionDrawer).getByRole('heading', { name: 'Connector Worker' })).toBeTruthy();
    expect(within(workerAttentionDrawer).getByRole('tab', { name: '证据' }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '关闭 Worker 异常详情' }));
    expect(within(rows[1]).getByText('触发原因')).toBeTruthy();
    expect(within(rows[1]).getByText('1 项')).toBeTruthy();
    await userEvent.click(within(rows[1]).getByText('触发原因'));
    expect(within(rows[1]).getByText('到期重试 1')).toBeTruthy();
    await userEvent.click(within(rows[1]).getByRole('button', { name: '到期重试 1' }));
    workerAttentionDrawer = await screen.findByRole('dialog', { name: 'Worker 异常详情' });
    expect(within(workerAttentionDrawer).getByRole('heading', { name: 'Outbox Worker' })).toBeTruthy();
    expect(within(workerAttentionDrawer).getByRole('tab', { name: '处置' }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows workflow worker deployment telemetry in operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const staleWorkerRun: WorkflowOutboxWorkerRun = {
      id: 'worker-run-stale',
      auditTrail: [],
      blockedCount: 0,
      completedAt: '2026-05-24T07:40:00.000Z',
      failedCount: 0,
      heartbeatAt: '2026-05-24T07:40:00.000Z',
      itemResults: [],
      leaseExpiresAt: '2026-05-24T07:45:00.000Z',
      processedCount: 0,
      queueDepthAtEnd: 3,
      queueDepthAtStart: 4,
      startedAt: '2026-05-24T07:40:00.000Z',
      status: 'idle',
      succeededCount: 0,
      triggeredBy: 'manual-outbox-worker',
      workerId: 'outbox-worker-a',
    };
    const queuedOutbox: WorkflowOutboxItem = {
      id: 'outbox-project-handoff-worker-telemetry',
      attempts: 1,
      createdAt: '2026-05-24T07:30:00.000Z',
      idempotencyKey: 'project-handoff:idea-roi',
      kind: 'project_handoff',
      maxAttempts: 3,
      payload: {},
      sourceId: 'pip-idea-roi',
      sourceType: 'ProjectInitiationPackage',
      status: 'queued',
      summary: '推送 Jira 立项包',
      targetSystem: 'project-management-system',
      updatedAt: '2026-05-24T07:30:00.000Z',
    };
    const deadLetterOutbox: WorkflowOutboxItem = {
      ...queuedOutbox,
      id: 'outbox-knowledge-sync-dead-letter',
      deadLetteredAt: '2026-05-24T07:50:00.000Z',
      idempotencyKey: 'knowledge-sync:idea-roi',
      kind: 'knowledge_sync',
      lastErrorMessage: '知识平台回调签名错误',
      sourceType: 'KnowledgeInteractionRecord',
      status: 'dead_letter',
      summary: '同步知识交互记录',
      targetSystem: 'external-knowledge-base',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        workflowOutboxItems: [queuedOutbox, deadLetterOutbox],
        workflowOutboxWorkerRuns: [staleWorkerRun],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('后台运营总览')).toBeTruthy();
    expect(screen.getByText('最新 Worker')).toBeTruthy();
    expect(screen.getAllByText('outbox-worker-a').length).toBeGreaterThan(0);
    expect(screen.getByText('Worker 心跳')).toBeTruthy();
    expect(screen.getAllByText('2026-05-24T07:40:00.000Z').length).toBeGreaterThan(0);
    expect(screen.getByText('过期 Worker')).toBeTruthy();
    expect(screen.getByText('队列 4 → 3')).toBeTruthy();
    expect(screen.getByText('死信时间 2026-05-24T07:50:00.000Z')).toBeTruthy();
    expect(screen.getByText('Worker 异常队列')).toBeTruthy();
    const workerAttentionQueue = screen.getByRole('list', { name: 'Worker 异常队列' });
    expect(within(workerAttentionQueue).getByText('Outbox Worker')).toBeTruthy();
    expect(within(workerAttentionQueue).getByText('过期 1 · 异常批次 0 · 死信 1 · 到期重试 0')).toBeTruthy();
    expect(within(workerAttentionQueue).getByText('检查 worker 心跳和 lease；死信项先在 Outbox 面板重放或标记。')).toBeTruthy();
    await userEvent.click(within(workerAttentionQueue).getByRole('button', { name: '查看 Outbox Worker 异常详情' }));
    const workerAttentionDrawer = await screen.findByRole('dialog', { name: 'Worker 异常详情' });
    expect(within(workerAttentionDrawer).getByRole('heading', { name: 'Outbox Worker' })).toBeTruthy();
    const staleWorkerLabel = within(workerAttentionDrawer).getByText('过期 Worker');
    expect(staleWorkerLabel.nextElementSibling?.textContent).toBe('1');
    const latestHeartbeatLabel = within(workerAttentionDrawer).getByText('最新心跳');
    expect(latestHeartbeatLabel.nextElementSibling?.textContent).toBe('2026-05-24T07:40:00.000Z');
    await userEvent.click(within(workerAttentionDrawer).getByRole('tab', { name: '处置' }));
    expect(within(workerAttentionDrawer).getByText('处置状态')).toBeTruthy();
    expect(within(workerAttentionDrawer).getByText('Outbox 死信').nextElementSibling?.textContent).toBe('1');
    expect(within(workerAttentionDrawer).getByText('Outbox 可重试').nextElementSibling?.textContent).toBe('0');
    expect(within(workerAttentionDrawer).getByText('阻塞').nextElementSibling?.textContent).toBe('0');
    expect(within(workerAttentionDrawer).getByText('最近批次').nextElementSibling?.textContent).toBe('worker-run-stale');
    expect(within(workerAttentionDrawer).getByText('先检查 worker 进程和 Redis/Postgres 连接，再运行 Backend Cycle。')).toBeTruthy();
    await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '定位 Workflow Outbox 处置面板' }));
    expect((await screen.findByRole('status', { name: 'Worker 处置定位' })).textContent).toContain('已定位 Workflow Outbox');
    await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '从详情运行 Backend Cycle' }));
    expect(screen.getByText('最近 Cycle')).toBeTruthy();
    await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '关闭 Worker 异常详情' }));
    expect(screen.queryByRole('dialog', { name: 'Worker 异常详情' })).toBeNull();
    expect(screen.getByRole('button', { name: '重放' })).toBeTruthy();
  });

  it('shows connector dead-letter jobs as replayable in operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const connectorJob: ProjectManagementConnectorJob = {
      adapterPayloadId: 'handoff-payload-jira-replay',
      attempt: 3,
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 字段映射缺失 assignee',
      },
      deadLetteredAt: '2026-05-24T08:10:00.000Z',
      id: 'connector-job-jira-dead-letter',
      idempotencyKey: 'jira:handoff-payload-jira-replay',
      lastErrorCode: 'JIRA_FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失 assignee',
      maxAttempts: 3,
      queuedAt: '2026-05-24T08:00:00.000Z',
      requestId: 'connector-request-jira-replay',
      retryable: false,
      status: 'dead_letter',
      targetSystem: 'jira',
      updatedAt: '2026-05-24T08:10:00.000Z',
    };
    const connectorRequest: ProjectManagementConnectorRequest = {
      adapterPayloadId: connectorJob.adapterPayloadId,
      attempt: 3,
      body: {
        displayName: 'Jira',
        documents: [],
        id: connectorJob.adapterPayloadId,
        items: [],
        project: {
          description: '测试项目交接',
          fields: {},
          key: 'pip-replay',
          name: 'Jira 重放项目',
        },
        sourceHandoffId: 'handoff-replay',
        stageGates: [],
        status: 'ready',
        targetSystem: 'jira',
      },
      endpoint: '/api/connectors/jira/projects',
      id: connectorJob.requestId,
      idempotencyKey: connectorJob.idempotencyKey,
      method: 'POST',
      sourceHandoffId: 'handoff-replay',
      targetSystem: 'jira',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        connectorJobs: {
          'idea-roi:jira': connectorJob,
        },
        connectorRequests: {
          'idea-roi:jira': connectorRequest,
        },
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('Connector Jobs')).toBeTruthy();
    expect(screen.getByText('Jira 重放项目')).toBeTruthy();
    expect(screen.getByText('错误 Jira 字段映射缺失 assignee')).toBeTruthy();
    expect(screen.getByText('修字段映射')).toBeTruthy();
    expect(screen.getByText('配置错误')).toBeTruthy();
    expect(screen.getByRole('button', { name: '重放' })).toBeTruthy();
  });

  it('records connector remediation and replays the failed job from operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const connectorJob: ProjectManagementConnectorJob = {
      adapterPayloadId: 'handoff-payload-jira-remediation',
      attempt: 3,
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 字段映射缺失 assignee',
      },
      deadLetteredAt: '2026-05-24T08:10:00.000Z',
      id: 'connector-job-jira-remediation',
      idempotencyKey: 'jira:handoff-payload-jira-remediation',
      lastErrorCode: 'JIRA_FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失 assignee',
      maxAttempts: 3,
      queuedAt: '2026-05-24T08:00:00.000Z',
      requestId: 'connector-request-jira-remediation',
      retryable: false,
      status: 'dead_letter',
      targetSystem: 'jira',
      updatedAt: '2026-05-24T08:10:00.000Z',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        connectorJobs: {
          'idea-roi:jira': connectorJob,
        },
        connectorRequests: {},
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('失败、重试与 Dead-letter')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: '处置并重放 connector-job-jira-remediation' }));

    expect(screen.getByText('最近处置记录')).toBeTruthy();
    expect(screen.getByText('connector-job-jira-remediation · replayed')).toBeTruthy();
    expect(screen.getAllByText('connector.remediation_replayed').length).toBeGreaterThan(0);
  });

  it('marks connector remediation resolved from operations without replaying the job', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const connectorJob: ProjectManagementConnectorJob = {
      adapterPayloadId: 'handoff-payload-jira-resolve-only',
      attempt: 3,
      blockedReason: {
        code: 'idempotency_conflict',
        message: 'Jira issue 已存在，需要人工核对 receipt',
      },
      deadLetteredAt: '2026-05-24T08:10:00.000Z',
      id: 'connector-job-jira-resolve-only',
      idempotencyKey: 'jira:handoff-payload-jira-resolve-only',
      lastErrorCode: 'JIRA_IDEMPOTENCY_CONFLICT',
      lastErrorMessage: 'Jira issue 已存在，需要人工核对 receipt',
      maxAttempts: 3,
      queuedAt: '2026-05-24T08:00:00.000Z',
      requestId: 'connector-request-jira-resolve-only',
      retryable: false,
      status: 'dead_letter',
      targetSystem: 'jira',
      updatedAt: '2026-05-24T08:10:00.000Z',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        connectorJobs: {
          'idea-roi:jira': connectorJob,
        },
        connectorRequests: {},
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('失败、重试与 Dead-letter')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: '标记已解决 connector-job-jira-resolve-only' }));

    expect(screen.getByText('最近处置记录')).toBeTruthy();
    expect(screen.getByText('connector-job-jira-resolve-only · resolved')).toBeTruthy();
    expect(screen.getAllByText('connector.remediation_resolved').length).toBeGreaterThan(0);
    expect(screen.queryByText('connector.remediation_replayed')).toBeNull();
  });

  it('shows connector remediation attention badges without worker deployment anomalies', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const connectorRemediationRecord: ConnectorRemediationRecord = {
      actor: 'ops-admin',
      adapterPayloadId: 'handoff-payload-jira-remediation-attention',
      auditEventIds: ['audit-connector-remediation-attention-started'],
      createdAt: '2026-05-24T08:20:00.000Z',
      errorClassLabel: '配置错误',
      errorCode: 'JIRA_FIELD_MAPPING_INVALID',
      id: 'connector-remediation-jira-attention-started',
      jobId: 'connector-job-jira-attention-started',
      reason: 'Jira 字段映射交给集成管理员处理',
      remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
      remediationKind: 'fix_configuration',
      remediationLabel: '修字段映射',
      status: 'started',
      targetSystem: 'jira',
      updatedAt: '2026-05-24T08:21:00.000Z',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        connectorRemediationRecords: [connectorRemediationRecord],
        connectorWorkerRuns: [],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('Worker 异常队列')).toBeTruthy();
    const workerAttentionQueue = screen.getByRole('list', { name: 'Worker 异常队列' });
    expect(within(workerAttentionQueue).getByText('Connector Worker')).toBeTruthy();
    expect(within(workerAttentionQueue).getAllByText('未解决处置 1').length).toBeGreaterThan(0);
    expect(within(workerAttentionQueue).queryByText('重放排队 1')).toBeNull();
    const connectorAttentionRow = within(workerAttentionQueue).getByText('Connector Worker').closest('article') as HTMLElement;
    const connectorTriggerFold = within(connectorAttentionRow).getByText('触发原因').closest('details') as HTMLElement;
    await userEvent.click(within(connectorTriggerFold).getByText('触发原因'));
    await userEvent.click(within(connectorTriggerFold).getByRole('button', { name: '未解决处置 1' }));
    const workerAttentionDrawer = await screen.findByRole('dialog', { name: 'Worker 异常详情' });
    expect(within(workerAttentionDrawer).getByRole('heading', { name: 'Connector Worker' })).toBeTruthy();
    expect(within(workerAttentionDrawer).getByRole('tab', { name: '处置' }).getAttribute('aria-selected')).toBe('true');
    expect(within(workerAttentionDrawer).getByText('处置总数').nextElementSibling?.textContent).toBe('1');
    expect(within(workerAttentionDrawer).getByText('未解决').nextElementSibling?.textContent).toBe('1');
    expect(within(workerAttentionDrawer).getByText('最近处置记录')).toBeTruthy();
  });

  it('shows connector worker operational queue counts in operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const connectorWorkerRun: ConnectorWorkerRun = {
      id: 'connector-worker-run-jira-operational-counts',
      blockedCount: 0,
      claimedCount: 2,
      completedAt: '2026-05-24T08:12:00.000Z',
      deadLetterCount: 0,
      failedCount: 1,
      heartbeatAt: '2026-05-24T08:12:00.000Z',
      jobResults: [],
      leaseExpiresAt: '2026-05-24T08:17:00.000Z',
      processedCount: 2,
      queueDepthAtEnd: 3,
      queueDepthAtStart: 5,
      retryScheduledCount: 1,
      startedAt: '2026-05-24T08:10:00.000Z',
      status: 'completed_with_errors',
      succeededCount: 1,
      workerId: 'connector-worker-pg',
    };
    const connectorRemediationRecord: ConnectorRemediationRecord = {
      actor: 'ops-admin',
      adapterPayloadId: 'handoff-payload-jira-remediation',
      auditEventIds: ['audit-connector-remediation-replayed'],
      createdAt: '2026-05-24T08:20:00.000Z',
      errorClassLabel: '配置错误',
      errorCode: 'JIRA_FIELD_MAPPING_INVALID',
      id: 'connector-remediation-jira-worker-drawer',
      jobId: 'connector-job-jira-remediation',
      reason: '字段映射修复后重放',
      remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
      remediationKind: 'fix_configuration',
      remediationLabel: '修字段映射',
      replayJobStatus: 'queued',
      replayTriggered: true,
      status: 'replayed',
      targetSystem: 'jira',
      updatedAt: '2026-05-24T08:21:00.000Z',
    };
    const startedConnectorRemediationRecord: ConnectorRemediationRecord = {
      ...connectorRemediationRecord,
      auditEventIds: ['audit-connector-remediation-started'],
      createdAt: '2026-05-24T08:22:00.000Z',
      id: 'connector-remediation-jira-worker-started',
      jobId: 'connector-job-jira-started',
      reason: '已开始核对 Jira 字段映射',
      replayJobStatus: undefined,
      replayTriggered: false,
      status: 'started',
      updatedAt: '2026-05-24T08:23:00.000Z',
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        connectorWorkerRuns: [connectorWorkerRun],
        connectorRemediationRecords: [connectorRemediationRecord, startedConnectorRemediationRecord],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('Connector Worker 运行记录')).toBeTruthy();
    expect(screen.getByText('Connector 重试安排')).toBeTruthy();
    expect(screen.getAllByText('重试安排 1').length).toBeGreaterThan(0);
    expect(screen.getByText('队列 5 → 3')).toBeTruthy();
    expect(screen.getByText('Worker 异常队列')).toBeTruthy();
    const workerAttentionQueue = screen.getByRole('list', { name: 'Worker 异常队列' });
    expect(within(workerAttentionQueue).getByText('Connector Worker')).toBeTruthy();
    expect(within(workerAttentionQueue).getByText('过期 1 · 异常批次 1 · 死信 0 · 重试安排 1')).toBeTruthy();
    expect(within(workerAttentionQueue).getByText('确认连接器权限、字段映射和目标系统回执后再重放。')).toBeTruthy();
    expect(within(workerAttentionQueue).getAllByText('未解决处置 1').length).toBeGreaterThan(0);
    expect(within(workerAttentionQueue).getAllByText('重放排队 1').length).toBeGreaterThan(0);
    await userEvent.click(within(workerAttentionQueue).getByRole('button', { name: '查看 Connector Worker 异常详情' }));
    const workerAttentionDrawer = await screen.findByRole('dialog', { name: 'Worker 异常详情' });
    expect(within(workerAttentionDrawer).getByRole('heading', { name: 'Connector Worker' })).toBeTruthy();
    const failedRunLabel = within(workerAttentionDrawer).getByText('异常批次');
    expect(failedRunLabel.nextElementSibling?.textContent).toBe('1');
    const queueDepthLabel = within(workerAttentionDrawer).getByText('队列深度');
    expect(queueDepthLabel.nextElementSibling?.textContent).toBe('0');
    await userEvent.click(within(workerAttentionDrawer).getByRole('tab', { name: '处置' }));
    expect(within(workerAttentionDrawer).getByText('处置状态')).toBeTruthy();
    expect(within(workerAttentionDrawer).getByText('处置总数').nextElementSibling?.textContent).toBe('2');
    expect(within(workerAttentionDrawer).getByText('未解决').nextElementSibling?.textContent).toBe('1');
    expect(within(workerAttentionDrawer).getByText('重放排队').nextElementSibling?.textContent).toBe('1');
    expect(within(workerAttentionDrawer).getByText('最近处置').nextElementSibling?.textContent).toContain(
      'connector-job-jira-started · started',
    );
    expect(within(workerAttentionDrawer).getByText('最近处置记录')).toBeTruthy();
    expect(within(workerAttentionDrawer).getByText('2 条')).toBeTruthy();
    const remediationHistory = within(workerAttentionDrawer).getByText('最近处置记录').closest('details') as HTMLElement;
    await userEvent.click(within(remediationHistory).getByText('最近处置记录'));
    expect(within(remediationHistory).getByText('connector-job-jira-started · started')).toBeTruthy();
    expect(within(remediationHistory).getByText('connector-job-jira-remediation · replayed')).toBeTruthy();
    expect(within(remediationHistory).getAllByText('修字段映射 · 配置错误')).toHaveLength(2);
    expect(within(remediationHistory).getByText('ops-admin · 2026-05-24T08:23:00.000Z')).toBeTruthy();
    expect(within(workerAttentionDrawer).getByText('确认连接器配置、字段映射和目标系统权限，再从 Connector Jobs 面板重放。')).toBeTruthy();
    await userEvent.click(within(workerAttentionDrawer).getByRole('button', { name: '定位 Connector Dead-letter 处置面板' }));
    expect((await screen.findByRole('status', { name: 'Worker 处置定位' })).textContent).toContain('已定位 Connector Dead-letter');
    expect(screen.getByRole('button', { name: '死信' }).className).toContain('active');
  });

  it('shows Jira polling run health in project status operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const pollingRun: AuditEvent = {
      id: 'audit-jira-status-polling-pip-idea-roi',
      action: 'project_management.status_polling_run',
      actor: 'svc-jira-poller',
      targetId: 'jira-status-polling:pip-idea-roi',
      targetType: 'connector',
      summary: 'Jira polling checked project status updates.',
      createdAt: '2026-05-24T09:06:00.000Z',
      metadata: {
        failedCount: 1,
        nextSyncAt: '2026-05-24T09:05:00.000Z',
        projectPackageId: 'pip-idea-roi',
      },
    };
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        auditEvents: [pollingRun, ...snapshot.auditEvents],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('项目状态回写')).toBeTruthy();
    expect(screen.getByText('轮询运行')).toBeTruthy();
    expect(screen.getByText('轮询失败')).toBeTruthy();
    expect(screen.getByText('最近轮询')).toBeTruthy();
    expect(screen.getAllByText('1').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('2026-05-24T09:06:00.000Z').length).toBeGreaterThan(0);
  });

  it('shows external scanner compliance gates in operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        externalInformationSources: [
          ...snapshot.externalInformationSources,
          {
            ...snapshot.externalInformationSources[0],
            id: 'source-legal-review',
            name: '需要法务复核的信息源',
            robotsStatus: 'unknown',
            sourcePolicyGate: 'requires_legal_review',
            sourcePolicyReason: '公开来源但存在个人信息风险',
          },
          {
            ...snapshot.externalInformationSources[0],
            id: 'source-blocked',
            name: '禁止抓取的信息源',
            robotsStatus: 'disallowed',
            sourcePolicyGate: 'blocked',
            sourcePolicyReason: 'robots disallowed',
          },
        ],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('External Scanner Service')).toBeTruthy();
    expect(screen.getByText('合规阻断')).toBeTruthy();
    expect(screen.getByText('需法务复核')).toBeTruthy();
    expect(screen.getByText('合规治理队列')).toBeTruthy();
    expect(screen.getByText('处理 1 个 blocked 信息源，确认授权、robots 和内容许可后再启用扫描。')).toBeTruthy();
    expect(screen.getByText('推进 1 个需要法务复核的信息源，复核前只允许 metadata-only 处理。')).toBeTruthy();

    await userEvent.click(screen.getByRole('button', { name: '批准 需要法务复核的信息源 扫描' }));
    await userEvent.click(screen.getByRole('button', { name: '保持 禁止抓取的信息源 阻断' }));
    expect(screen.getByText('需要法务复核的信息源 · approved · enabled')).toBeTruthy();
    expect(screen.getByText('禁止抓取的信息源 · blocked · disabled')).toBeTruthy();
    expect(screen.getByText('最近治理记录')).toBeTruthy();
    expect(screen.getAllByText('external_source.policy_approved').length).toBeGreaterThan(0);
    expect(screen.getAllByText('external_source.policy_blocked').length).toBeGreaterThan(0);
  });

  it('shows Agent Runtime research artifact summaries in operations', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    window.localStorage.setItem(
      COGNITIVE_OS_STORAGE_KEY,
      JSON.stringify({
        ...snapshot,
        agentRuntimeRuns: [
          {
            id: 'agent-run-research-playbook-task-market',
            actor: 'AI 研究员',
            approvalStatus: 'not_required',
            completedAt: '2026-05-24T09:00:00.000Z',
            ideaId: idea.id,
            inputRefs: [`idea:${idea.id}`],
            outputRefs: ['research-output:market'],
            outputSummary: '已完成市场格局研究',
            researchArtifacts: [
              {
                id: 'research-artifact-market',
                confidence: 0.82,
                evidenceRefs: [`idea:${idea.id}`],
                findings: ['市场格局研究已形成结构化结论。'],
                nextActions: ['人工复核调研结论。'],
                playbookId: 'business-feasibility-deep-dive',
                riskSignals: ['风险等级 L1'],
                skillId: 'market-landscape-research',
                summary: '已完成市场格局研究',
                taskId: 'research-task-market',
                title: '市场格局研究：行业化 ROI 证明材料',
              },
            ],
            riskLevel: 'L1',
            startedAt: '2026-05-24T09:00:00.000Z',
            status: 'succeeded',
            taskKind: 'idea_research',
          },
        ],
        uiState: {
          ...snapshot.uiState,
          activeView: 'jobs',
        },
      }),
    );
    const { default: App } = await import('./App');

    render(<App />);

    expect(await screen.findByText('Agent Runtime Runs')).toBeTruthy();
    expect(screen.getByText('产物 1')).toBeTruthy();
    expect(screen.getByText('已完成市场格局研究')).toBeTruthy();
  });
});
