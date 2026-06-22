import { describe, expect, it } from 'vitest';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildAgentTraceProjection,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorJob,
  buildProjectManagementConnectorRequest,
  buildProductionPipeline,
  buildProductionWorkOrders,
  runProjectManagementConnectorJob,
} from './selectors';
import {
  createActionApprovalOutboxItem,
  createGovernanceApprovalOutboxItem,
  createKnowledgeCallbackReviewOutboxItem,
  transitionWorkflowOutboxItem,
} from './workflowOutbox';
import type {
  ActionItem,
  AgentRuntimeRun,
  AuditEvent,
  ChannelWorkflowRun,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  KnowledgeInteractionRecord,
  Signal,
} from './types';
import type { WorkflowOutboxItem } from './workflowOutbox';
import {
  buildWorkerHealthProbe,
  buildWorkerOperationsOverview,
  mergeInnovationOperationsReadModel,
  resolveEffectiveWorkerOperationsOverview,
} from './workerOperations';

describe('worker operations overview', () => {
  it('summarizes NexaOS AgentHub and OntoCore integration operations for operators', () => {
    const baseOutbox = {
      kind: 'agent_run',
      sourceType: 'AgentRuntimeRun',
      targetSystem: 'agenthub',
      summary: 'AgentHub execution',
      payload: {},
      attempts: 0,
      maxAttempts: 3,
      createdAt: '2026-06-22T09:00:00.000Z',
      updatedAt: '2026-06-22T09:00:00.000Z',
    } satisfies Partial<WorkflowOutboxItem>;
    const workflowOutboxItems: WorkflowOutboxItem[] = [
      {
        ...baseOutbox,
        id: 'outbox-agenthub-queued',
        sourceId: 'agent-run-agenthub-queued',
        status: 'queued',
        idempotencyKey: 'agenthub:queued',
      },
      {
        ...baseOutbox,
        id: 'outbox-agenthub-failed',
        sourceId: 'agent-run-agenthub-failed',
        status: 'failed',
        attempts: 1,
        idempotencyKey: 'agenthub:failed',
        lastErrorMessage: 'AgentHub HTTP 503',
        nextAttemptAt: '2026-06-22T09:05:00.000Z',
      },
      {
        ...baseOutbox,
        id: 'outbox-agenthub-dead',
        sourceId: 'agent-run-agenthub-dead',
        status: 'dead_letter',
        attempts: 3,
        idempotencyKey: 'agenthub:dead',
        lastErrorMessage: 'AgentHub HTTP 401',
      },
    ];
    const agentRuntimeRuns: AgentRuntimeRun[] = [
      {
        id: 'agent-run-agenthub-hitl',
        actor: 'agenthub-agent-default-channel-sales',
        approvalStatus: 'pending',
        channelId: 'channel-sales',
        inputRefs: ['agenthub-execution:exec-hitl'],
        outputRefs: [],
        riskLevel: 'L1',
        startedAt: '2026-06-22T09:10:00.000Z',
        status: 'blocked',
        taskKind: 'discussion_intervention',
      },
      {
        id: 'agent-run-agenthub-succeeded',
        actor: 'agenthub-agent-default-channel-sales',
        approvalStatus: 'not_required',
        channelId: 'channel-sales',
        completedAt: '2026-06-22T09:08:00.000Z',
        inputRefs: ['agenthub-execution:exec-done'],
        outputRefs: [],
        riskLevel: 'L1',
        startedAt: '2026-06-22T09:06:00.000Z',
        status: 'succeeded',
        taskKind: 'discussion_intervention',
      },
    ];
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-knowledge-callback-ontology',
        action: 'knowledge.callback_received',
        actor: 'Knowledge OS',
        createdAt: '2026-06-22T09:01:00.000Z',
        metadata: {
          callbackKind: 'ontologyChangeTaskCreated',
        },
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'OntoCore callback received',
        targetId: 'knowledge-interaction-callback-ontology-1',
        targetType: 'KnowledgeInteractionRecord',
      },
      {
        id: 'audit-ontocore-review-card',
        action: 'channel.message_sent',
        actor: 'OntoCore',
        channelId: 'channel-sales',
        createdAt: '2026-06-22T09:01:01.000Z',
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'Review card created',
        targetId: 'message-knowledge-callback-callback-ontology-1',
        targetType: 'ChannelMessage',
      },
      {
        id: 'audit-fanout-slack-ok',
        action: 'knowledge.callback_fanout_succeeded',
        actor: 'SignalHub',
        createdAt: '2026-06-22T09:01:02.000Z',
        metadata: {
          fanoutTarget: 'slack',
          fanoutStatus: 'succeeded',
        },
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'Slack fan-out succeeded',
        targetId: 'ontology-task-1',
        targetType: 'KnowledgeInteractionRecord',
      },
      {
        id: 'audit-fanout-jira-failed',
        action: 'knowledge.callback_fanout_failed',
        actor: 'SignalHub',
        createdAt: '2026-06-22T09:01:03.000Z',
        metadata: {
          error: 'Jira fan-out failed with HTTP 400.',
          fanoutTarget: 'jira',
          fanoutStatus: 'failed',
        },
        sourceRefs: ['knowledge-callback:callback-ontology-1'],
        summary: 'Jira fan-out failed',
        targetId: 'ontology-task-1',
        targetType: 'KnowledgeInteractionRecord',
      },
      {
        id: 'audit-agenthub-hitl',
        action: 'agent.human_input_submitted',
        actor: 'member-sales-owner',
        channelId: 'channel-sales',
        createdAt: '2026-06-22T09:11:00.000Z',
        sourceRefs: ['agenthub-execution:exec-hitl'],
        summary: 'HITL submitted',
        targetId: 'exec-hitl',
        targetType: 'AgentInvocation',
      },
    ];
    const backendResourceMutationReceipts: BackendResourceMutationBatchReceipt[] = [
      {
        id: 'resource-batch-knowledge-callback',
        idempotencyKey: 'resource-batch:knowledge-platform-callback:default:callback-ontology-1',
        operation: 'knowledge callback',
        status: 'succeeded',
        startedAt: '2026-06-22T09:01:00.000Z',
        completedAt: '2026-06-22T09:01:00.000Z',
        replayCount: 1,
        succeededCount: 1,
        failedCount: 0,
        skippedCount: 0,
        steps: [],
      },
    ];

    const overview = buildWorkerOperationsOverview({
      agentRuntimeRuns,
      auditEvents,
      backendResourceMutationReceipts,
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-06-22T09:12:00.000Z',
      workflowOutboxItems,
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.nexaosIntegrationSummary).toMatchObject({
      agentHub: {
        outboundQueued: 1,
        outboundRetrying: 1,
        outboundDeadLetter: 1,
        outboundFailed: 1,
        hitlPending: 1,
        hitlSubmitted: 1,
        latestRunId: 'agent-run-agenthub-hitl',
      },
      ontocore: {
        callbacksReceived: 1,
        callbackReplays: 1,
        reviewCards: 1,
        latestCallbackAt: '2026-06-22T09:01:00.000Z',
        fanout: {
          slack: {
            succeeded: 1,
          },
          jira: {
            failed: 1,
          },
        },
      },
    });
    expect(overview.nexaosIntegrationSummary.operatorActions).toEqual(
      expect.arrayContaining([
        '修复 AgentHub 凭证或服务可用性后，在 Outbox 面板重放 dead-letter。',
        '处理 AgentHub HITL 卡片，SignalHub 只提交人工输入，等待 AgentHub webhook 继续流转。',
        '检查 Jira project/auth/field mapping，修复后重放 OntoCore fan-out。',
      ]),
    );
    expect(overview.nexaosIntegrationSummary.operatorTargets).toMatchObject({
      agentHubDeadLetterOutboxItemId: 'outbox-agenthub-dead',
      agentHubRetryOutboxItemId: 'outbox-agenthub-failed',
      agentHubHitlRunId: 'agent-run-agenthub-hitl',
      jiraFanoutAuditEventId: 'audit-fanout-jira-failed',
    });

    const healthProbe = buildWorkerHealthProbe(overview, {
      checkedAt: '2026-06-22T09:12:00.000Z',
      workspaceId: 'default',
    });

    expect(healthProbe.components.nexaosIntegration).toMatchObject({
      status: 'unhealthy',
      agentHubDeadLetter: 1,
      agentHubFailed: 1,
      agentHubQueued: 1,
      agentHubRetrying: 1,
      hitlPending: 1,
      callbacksReceived: 1,
      callbackReplays: 1,
      reviewCards: 1,
      slackFanoutFailed: 0,
      jiraFanoutFailed: 1,
      operatorActionCount: 4,
    });
  });

  it('surfaces workflow run dashboard facts for operators', () => {
    const workflowRuns: ChannelWorkflowRun[] = [
      {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        completedAt: '2026-05-21T12:03:00.000Z',
        draftId: 'workflow-renewal-risk',
        failureReason: 'DeliveryHub receipt rejected the payload.',
        id: 'workflow-run-failed',
        retryAvailable: true,
        retryCount: 1,
        sourceRefs: ['channel:channel-sales', 'workflow-draft:workflow-renewal-risk'],
        startedAt: '2026-05-21T12:00:00.000Z',
        status: 'workflow_error',
        stepResults: [
          {
            error: 'DeliveryHub receipt rejected the payload.',
            status: 'workflow_error',
            step: 'Send handoff',
          },
        ],
        title: 'Renewal risk handoff',
        trigger: 'Webhook',
      },
      {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        draftId: 'workflow-escalation',
        id: 'workflow-run-waiting-receipt',
        retryAvailable: false,
        retryCount: 0,
        sourceRefs: ['channel:channel-sales', 'workflow-draft:workflow-escalation'],
        startedAt: '2026-05-21T12:05:00.000Z',
        status: 'in_progress',
        stepResults: [
          {
            status: 'waiting_external_receipt',
            step: 'Create Jira issue',
          },
        ],
        title: 'Escalation workflow',
        trigger: 'Emoji reaction',
      },
      {
        actorId: 'member-product',
        channelId: 'channel-product',
        draftId: 'workflow-intake-form',
        id: 'workflow-run-awaiting-user',
        retryAvailable: false,
        retryCount: 0,
        sourceRefs: ['channel:channel-product', 'workflow-draft:workflow-intake-form'],
        startedAt: '2026-05-21T12:08:00.000Z',
        status: 'awaiting_user_action',
        stepResults: [
          {
            status: 'awaiting_user_action',
            step: 'Collect launch details',
          },
        ],
        title: 'Launch intake',
        trigger: 'Link click',
      },
      {
        actorId: 'member-sales-owner',
        channelId: 'channel-sales',
        completedAt: '2026-05-21T12:11:00.000Z',
        draftId: 'workflow-digest',
        id: 'workflow-run-complete',
        retryAvailable: false,
        retryCount: 0,
        sourceRefs: ['channel:channel-sales', 'workflow-draft:workflow-digest'],
        startedAt: '2026-05-21T12:10:00.000Z',
        status: 'complete',
        stepResults: [
          {
            completedAt: '2026-05-21T12:11:00.000Z',
            status: 'complete',
            step: 'Send digest',
          },
        ],
        title: 'Daily digest',
        trigger: 'Schedule',
      },
    ];
    const input = {
      backendWorkerCycles: [],
      channelWorkflowRuns: workflowRuns,
      connectorJobs: [],
      now: '2026-05-21T12:15:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    } as Parameters<typeof buildWorkerOperationsOverview>[0] & { channelWorkflowRuns: ChannelWorkflowRun[] };

    const overview = buildWorkerOperationsOverview(input);
    const workflowRunSummary = (
      overview as typeof overview & {
        workflowRunSummary: {
          attentionRuns: Array<{ id: string; nextOperatorAction: string; waitingStepCount: number }>;
          byStatus: Record<ChannelWorkflowRun['status'], number>;
          operatorAttentionCount: number;
          recentRuns: Array<{ id: string }>;
          retryable: number;
          total: number;
          waitingExternalReceipt: number;
        };
      }
    ).workflowRunSummary;

    expect(workflowRunSummary).toMatchObject({
      byStatus: {
        awaiting_user_action: 1,
        canceled: 0,
        complete: 1,
        in_progress: 1,
        workflow_error: 1,
      },
      operatorAttentionCount: 3,
      retryable: 1,
      total: 4,
      waitingExternalReceipt: 1,
    });
    expect(workflowRunSummary.recentRuns.map((run) => run.id)).toEqual([
      'workflow-run-complete',
      'workflow-run-awaiting-user',
      'workflow-run-waiting-receipt',
      'workflow-run-failed',
    ]);
    expect(workflowRunSummary.attentionRuns.map((run) => [run.id, run.nextOperatorAction, run.waitingStepCount])).toEqual([
      ['workflow-run-awaiting-user', 'collect_user_input', 1],
      ['workflow-run-waiting-receipt', 'record_external_receipt', 1],
      ['workflow-run-failed', 'retry_run', 0],
    ]);
  });

  it('summarizes backend cycles, connector jobs, retryable outbox failures, and dead letters', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const action = snapshot.actions.find((item) => item.id === 'action-3') ?? snapshot.actions[0];
    const queuedOutbox = createActionApprovalOutboxItem(action, 'channel-admin', 'approve', '2026-05-21T12:01:00.000Z');
    const failedOutbox = transitionWorkflowOutboxItem(
      {
        ...queuedOutbox,
        id: `${queuedOutbox.id}-failed`,
        idempotencyKey: `${queuedOutbox.idempotencyKey}:failed`,
      },
      'fail',
      '2026-05-21T12:02:00.000Z',
      'temporary failure',
    );
    const deadLetterOutbox = transitionWorkflowOutboxItem(
      {
        ...queuedOutbox,
        id: `${queuedOutbox.id}-dead`,
        idempotencyKey: `${queuedOutbox.idempotencyKey}:dead`,
        attempts: 2,
      },
      'fail',
      '2026-05-21T12:03:00.000Z',
      'permanent failure',
    );
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const request = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(
        buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage)),
        'generic',
      ),
    );
    const connectorJob = {
      ...buildProjectManagementConnectorJob(request),
      status: 'failed' as const,
      retryable: true,
      nextRunAt: '2026-05-21T12:10:00.000Z',
      lastErrorMessage: 'HTTP 503',
    };
    const deadLetterConnectorJob = {
      ...connectorJob,
      id: `${connectorJob.id}-dead`,
      status: 'dead_letter' as const,
      retryable: false,
      nextRunAt: undefined,
      lastErrorCode: 'FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失 assignee',
      deadLetteredAt: '2026-05-21T12:05:00.000Z',
    };
    const connectorWorkerRun: ConnectorWorkerRun = {
      id: 'connector-worker-run-failed',
      blockedCount: 0,
      claimedCount: 2,
      completedAt: '2026-05-21T12:05:00.000Z',
      deadLetterCount: 1,
      failedCount: 1,
      heartbeatAt: '2026-05-21T12:05:00.000Z',
      jobResults: [
        {
          errorCode: 'FIELD_MAPPING_INVALID',
          jobId: deadLetterConnectorJob.id,
          requestId: deadLetterConnectorJob.requestId,
          status: 'dead_letter',
          targetSystem: deadLetterConnectorJob.targetSystem,
        },
      ],
      leaseExpiresAt: '2026-05-21T12:10:00.000Z',
      processedCount: 2,
      queueDepthAtEnd: 1,
      queueDepthAtStart: 2,
      retryScheduledCount: 1,
      startedAt: '2026-05-21T12:05:00.000Z',
      status: 'completed_with_errors',
      succeededCount: 1,
      workerId: 'connector-worker-pg',
    };

    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [
        {
          id: 'backend-worker-cycle-1',
          triggeredBy: 'ops-scheduler',
          startedAt: '2026-05-21T12:04:00.000Z',
          completedAt: '2026-05-21T12:04:00.000Z',
          workspaceCount: 1,
          outboxProcessedCount: 2,
          connectorProcessedCount: 1,
          connectorSucceededCount: 0,
          connectorFailedCount: 1,
          workspaceResults: [
            {
              workspaceId: 'default',
              outboxProcessedCount: 2,
              connectorProcessedCount: 1,
              connectorSucceededCount: 0,
              connectorFailedCount: 1,
            },
          ],
        },
      ],
      connectorJobs: [connectorJob, deadLetterConnectorJob],
      connectorWorkerRuns: [connectorWorkerRun],
      now: '2026-05-21T12:08:00.000Z',
      workflowOutboxItems: [queuedOutbox, failedOutbox, deadLetterOutbox],
      workflowOutboxWorkerRuns: [
        {
          id: 'worker-run-stale',
          auditTrail: [],
          blockedCount: 0,
          completedAt: '2026-05-21T11:50:00.000Z',
          failedCount: 0,
          heartbeatAt: '2026-05-21T11:50:00.000Z',
          itemResults: [],
          leaseExpiresAt: '2026-05-21T11:55:00.000Z',
          processedCount: 0,
          queueDepthAtEnd: 3,
          queueDepthAtStart: 4,
          startedAt: '2026-05-21T11:50:00.000Z',
          status: 'idle',
          succeededCount: 0,
          triggeredBy: 'outbox-worker-a',
          workerId: 'outbox-worker-a',
        },
      ],
      agentRuntimeRuns: [
        {
          id: 'agent-run-daily-summary',
          actor: 'AI 讨论主持',
          approvalStatus: 'not_required',
          auditEventId: 'audit-agent-summary',
          channelId: 'channel-sales',
          completedAt: '2026-05-21T12:07:00.000Z',
          inputRefs: ['channel:channel-sales'],
          outputRefs: ['message-agent-summary'],
          riskLevel: 'L1',
          startedAt: '2026-05-21T12:07:00.000Z',
          status: 'succeeded',
          taskKind: 'daily_summary',
        },
        {
          id: 'agent-run-failed-research',
          actor: 'AI 调研员',
          approvalStatus: 'not_required',
          completedAt: '2026-05-21T12:08:00.000Z',
          error: 'Idea not found',
          ideaId: 'idea-missing',
          inputRefs: ['idea:idea-missing'],
          outputRefs: [],
          riskLevel: 'L2',
          startedAt: '2026-05-21T12:08:00.000Z',
          status: 'failed',
          taskKind: 'idea_research',
        },
      ],
      auditEvents: [
        {
          id: 'audit-governance-approved',
          action: 'governance.approval_approved',
          actor: 'channel-admin',
          targetId: 'member-cs',
          targetType: 'ChannelMember',
          summary: '频道管理员批准频道成员治理动作',
          createdAt: '2026-05-21T12:06:30.000Z',
        },
        {
          id: 'audit-action-approved',
          action: 'action.approved',
          actor: 'channel-admin',
          targetId: action.id,
          targetType: 'ActionItem',
          summary: '频道管理员批准高风险行动',
          createdAt: '2026-05-21T12:06:00.000Z',
        },
      ],
    });

    expect(overview.health).toBe('critical');
    expect(overview.deadLetterCount).toBe(2);
    expect(overview.dueRetryCount).toBe(1);
    expect(overview.pendingAutomationCount).toBe(1);
    expect(overview.connectorSummary.retryable).toBe(1);
    expect(overview.connectorSummary.deadLetter).toBe(1);
    expect(overview.nextRetryAt).toBe('2026-05-21T12:07:00.000Z');
    expect(overview.latestBackendCycle?.id).toBe('backend-worker-cycle-1');
    expect(overview.workflowWorkerDeployment).toMatchObject({
      deadLetterCount: 1,
      failedRunCount: 0,
      health: 'critical',
      latestHeartbeatAt: '2026-05-21T11:50:00.000Z',
      latestWorkerId: 'outbox-worker-a',
      queueDepth: 3,
      retryCount: 1,
      retryScheduledCount: 0,
      staleWorkerCount: 1,
    });
    expect(overview.connectorWorkerDeployment).toMatchObject({
      activeLeaseCount: 1,
      deadLetterCount: 1,
      failedRunCount: 1,
      latestHeartbeatAt: '2026-05-21T12:05:00.000Z',
      latestWorkerId: 'connector-worker-pg',
      queueDepth: 1,
      retryCount: 0,
      retryScheduledCount: 1,
      staleWorkerCount: 0,
    });
    const healthProbe = buildWorkerHealthProbe(overview, {
      checkedAt: '2026-05-21T12:08:00.000Z',
      workspaceId: 'default',
    });
    expect(healthProbe).toMatchObject({
      checkedAt: '2026-05-21T12:08:00.000Z',
      ok: false,
      status: 'unhealthy',
      workspaceId: 'default',
      components: {
        connectorWorker: {
          status: 'unhealthy',
          deadLetterCount: 1,
          failedRunCount: 1,
        },
        workflowOutbox: {
          status: 'unhealthy',
          deadLetterCount: 1,
          staleWorkerCount: 1,
        },
      },
      summary: {
        deadLetterCount: 2,
        dueRetryCount: 1,
        manualInterventionCount: 2,
        pendingAutomationCount: 1,
      },
    });
    expect(healthProbe.failureSignals.map((signal) => signal.label)).toContain('generic · dead_letter');
    expect(overview.agentRuntimeSummary).toMatchObject({
      total: 2,
      succeeded: 1,
      failed: 1,
      latestRunId: 'agent-run-failed-research',
    });
    expect(overview.failureSignals.map((signal) => signal.label)).toEqual(
      expect.arrayContaining([
        'human_approval · dead_letter',
        'human_approval · failed',
        'generic · failed',
        'generic · dead_letter',
        'idea_research · failed',
      ]),
    );
    expect(overview.governanceSummary).toMatchObject({
      approvalRequiredCount: 3,
      auditTraceCount: 2,
      protectedResources: [
        'channel_members',
        'actions',
        'knowledge_candidates',
        'workflow_outbox_items',
        'audit_events',
        'channel_canvas_blocks',
        'channel_list_items',
      ],
    });
    expect(overview.governanceSummary.recentAuditTraces[0]).toMatchObject({
      id: 'audit-governance-approved',
      action: 'governance.approval_approved',
      actor: 'channel-admin',
      targetLabel: 'ChannelMember:member-cs',
      relatedRisk: 'high',
    });
  });

  it('classifies connector job failures into operator remediation actions', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T10:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const baseRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(
        buildProjectHandoffPayload(projectPackage, buildProductionPipeline(projectPackage)),
        'jira',
      ),
    );
    const baseJob = buildProjectManagementConnectorJob(baseRequest);
    const fieldMappingJob = {
      ...baseJob,
      id: 'connector-job-jira-field-mapping',
      status: 'dead_letter' as const,
      retryable: false,
      lastErrorCode: 'JIRA_FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失 assignee',
    };
    const authJob = {
      ...baseJob,
      id: 'connector-job-jira-forbidden',
      status: 'blocked' as const,
      retryable: false,
      lastErrorCode: 'JIRA_FORBIDDEN',
      lastErrorMessage: 'Jira 403',
    };
    const rateLimitJob = {
      ...baseJob,
      id: 'connector-job-jira-rate-limit',
      status: 'failed' as const,
      retryable: true,
      nextRunAt: '2026-05-24T10:10:00.000Z',
      lastErrorCode: 'JIRA_RATE_LIMITED',
      lastErrorMessage: 'Jira 429',
    };

    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [fieldMappingJob, authJob, rateLimitJob],
      now: '2026-05-24T10:05:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.failureSignals.filter((signal) => signal.source === 'connector_job')).toEqual([
      expect.objectContaining({
        id: 'connector-job-jira-field-mapping',
        errorCode: 'JIRA_FIELD_MAPPING_INVALID',
        remediationKind: 'fix_configuration',
        remediationLabel: '修字段映射',
        remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
        ownerRole: '集成管理员',
      }),
      expect.objectContaining({
        id: 'connector-job-jira-forbidden',
        errorCode: 'JIRA_FORBIDDEN',
        remediationKind: 'fix_auth',
        remediationLabel: '修认证权限',
        remediationDetail: '检查 Jira 凭证、项目权限、API scope 和服务账号授权，修复后执行 connector job 重放。',
        ownerRole: '集成管理员',
      }),
      expect.objectContaining({
        id: 'connector-job-jira-rate-limit',
        errorCode: 'JIRA_RATE_LIMITED',
        remediationKind: 'wait_rate_limit',
        remediationLabel: '等待限流恢复',
        remediationDetail: '尊重 retry-after / nextRunAt，必要时降低批量并发后重试。',
        ownerRole: '项目交接管理员',
      }),
    ]);
  });

  it('summarizes connector remediation records for operator triage', () => {
    const remediationRecords: ConnectorRemediationRecord[] = [
      {
        actor: 'ops-admin',
        adapterPayloadId: 'handoff-payload-jira-1',
        auditEventIds: ['audit-remediation-started-1'],
        createdAt: '2026-05-25T09:30:00.000Z',
        errorClassLabel: '配置错误',
        errorCode: 'JIRA_FIELD_MAPPING_INVALID',
        id: 'connector-remediation-jira-started',
        jobId: 'connector-job-jira-started',
        reason: 'Jira 字段映射交给集成管理员处理',
        remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
        remediationKind: 'fix_configuration',
        remediationLabel: '修字段映射',
        status: 'started',
        targetSystem: 'jira',
        updatedAt: '2026-05-25T09:30:00.000Z',
      },
      {
        actor: 'ops-admin',
        adapterPayloadId: 'handoff-payload-jira-2',
        auditEventIds: ['audit-remediation-resolved-1'],
        createdAt: '2026-05-25T09:25:00.000Z',
        errorClassLabel: '幂等冲突',
        errorCode: 'JIRA_IDEMPOTENCY_CONFLICT',
        id: 'connector-remediation-jira-resolved',
        jobId: 'connector-job-jira-resolved',
        reason: '已核对外部 issue，无需重放',
        remediationDetail: '核对外部 receipt 和已创建 issue，确认无重复后从保存的 external ids 继续。',
        remediationKind: 'manual_reconcile',
        remediationLabel: '核对外部回执',
        status: 'resolved',
        targetSystem: 'jira',
        updatedAt: '2026-05-25T09:35:00.000Z',
      },
      {
        actor: 'ops-admin',
        adapterPayloadId: 'handoff-payload-plane-1',
        auditEventIds: ['audit-remediation-replayed-1'],
        createdAt: '2026-05-25T09:20:00.000Z',
        errorClassLabel: '外部暂态',
        errorCode: 'PLANE_503',
        id: 'connector-remediation-plane-replayed',
        jobId: 'connector-job-plane-replayed',
        reason: '外部系统恢复后重放',
        remediationDetail: '观察外部项目系统健康度，保留 receipt 并重试 connector job。',
        remediationKind: 'retry_external',
        remediationLabel: '重试外部系统',
        replayJobStatus: 'queued',
        replayTriggered: true,
        status: 'replayed',
        targetSystem: 'plane',
        updatedAt: '2026-05-25T09:32:00.000Z',
      },
    ];

    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      connectorRemediationRecords: remediationRecords,
      now: '2026-05-25T09:45:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.connectorRemediationSummary).toMatchObject({
      byKind: {
        fix_configuration: 1,
        manual_reconcile: 1,
        retry_external: 1,
      },
      byStatus: {
        replayed: 1,
        resolved: 1,
        started: 1,
      },
      byTargetSystem: {
        jira: 2,
        plane: 1,
      },
      replayQueuedCount: 1,
      replayTriggeredCount: 1,
      total: 3,
      unresolvedCount: 1,
    });
    expect(overview.connectorRemediationSummary.unresolvedRecords.map((record) => record.id)).toEqual([
      'connector-remediation-jira-started',
    ]);
    expect(overview.connectorRemediationSummary.recentRecords.map((record) => record.id)).toEqual([
      'connector-remediation-jira-resolved',
      'connector-remediation-plane-replayed',
      'connector-remediation-jira-started',
    ]);
  });

  it('surfaces pending human approval outbox items as an approval queue', () => {
    const governanceApproval = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-21T12:12:00.000Z',
    );
    const interactionRecord: KnowledgeInteractionRecord = {
      id: 'knowledge-interaction-callback-conflict-budget-approval',
      direction: 'knowledge_to_cognitive_os',
      status: 'received',
      summary: '知识库发现预算委员会定义与当前 ROI 证明材料冲突。',
      channelId: 'channel-sales',
      opportunityId: 'opp-budget-roi',
      knowledgeBaseRef: 'knowledge-budget-approval',
      ontologyRefs: ['ontology:budget-approval'],
      sourceRefs: ['opportunity:opp-budget-roi'],
      createdAt: '2026-05-21T12:10:00.000Z',
      updatedAt: '2026-05-21T12:10:00.000Z',
    };
    const signal: Signal = {
      id: 'signal-knowledge-callback-callback-conflict-budget-approval',
      title: interactionRecord.summary,
      summary: interactionRecord.summary,
      signalType: 'risk',
      sourceRef: {
        type: 'knowledge_callback',
        id: 'callback-conflict-budget-approval',
      },
      channelIds: ['channel-sales'],
      evidenceRefs: interactionRecord.sourceRefs,
      ontologyRefs: interactionRecord.ontologyRefs,
      confidence: 0.86,
      heat: 0.82,
      status: 'new',
      recommendedAction: 'request_human_review',
      sensitivity: 'internal',
      permission: {
        visibility: 'channel_members',
        sourceChannelId: 'channel-sales',
        requiresSourceChannelAdminConfirmation: true,
        requiresTargetChannelAdminConfirmation: true,
      },
      tags: ['ontologyConflictDetected'],
      relatedIdeaIds: [],
      createdAt: interactionRecord.createdAt,
      updatedAt: interactionRecord.updatedAt,
    };
    const knowledgeApproval = createKnowledgeCallbackReviewOutboxItem(
      interactionRecord,
      signal,
      '2026-05-21T12:11:00.000Z',
    );

    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-21T12:13:00.000Z',
      workflowOutboxItems: [governanceApproval, knowledgeApproval],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.approvalQueue).toEqual([
      expect.objectContaining({
        id: governanceApproval.id,
        createdAt: '2026-05-21T12:12:00.000Z',
        operation: 'channel_member_invite',
        requestedBy: '产品经理',
        requiredRole: 'channel_admin',
        sourceType: 'GovernanceDecision',
        status: 'queued',
        summary: '审批频道治理动作：邀请运营负责人加入频道',
      }),
      expect.objectContaining({
        id: knowledgeApproval.id,
        operation: 'knowledge_callback_review',
        requestedBy: 'Knowledge OS',
        requiredRole: 'channel_admin',
        sourceType: 'KnowledgeInteractionRecord',
        targetId: interactionRecord.id,
        targetType: 'KnowledgeInteractionRecord',
      }),
    ]);
  });

  it('keeps concrete affected resource ids in the resource mutation audit trail', () => {
    const validationActionReceipt: BackendResourceMutationBatchReceipt = {
      id: 'resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1',
      idempotencyKey:
        'resource-batch:validation-experiment-action:default:action-experiment-validation-dossier-idea-roi-1',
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

    const overview = buildWorkerOperationsOverview({
      backendResourceMutationReceipts: [validationActionReceipt],
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-24T08:32:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.resourceMutationAuditTrail[0]).toMatchObject({
      affectedResources: [
        'actions:action-experiment-validation-dossier-idea-roi-1',
        'audit_events:audit-validation-experiment-action-queued-action-experiment-validation-dossier-idea-roi-1',
      ],
      replayCount: 1,
      replayLabel:
        '重复命中 1 次，最近 resource-batch-validation-experiment-action-action-experiment-validation-dossier-idea-roi-1-replay-2026-05-24T08-31-00-000Z',
    });
  });

  it('summarizes validation experiment actions for operations follow-up', () => {
    const validationActions: ActionItem[] = [
      {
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
      },
      {
        id: 'action-experiment-validation-dossier-idea-retention-1',
        origin: {
          channelId: 'channel-c2b',
          dossierId: 'validation-dossier-idea-retention',
          experimentId: 'experiment-validation-dossier-idea-retention-1',
          ideaId: 'idea-retention',
          label: '验证实验 · 留存提醒',
          sourceRefs: ['idea:idea-retention'],
          type: 'ValidationExperiment',
        },
        priority: 'P0',
        riskLevel: 'L2',
        status: 'Blocked',
        title: '运行验证实验：留存提醒',
      },
      {
        id: 'action-manual-channel-cleanup',
        priority: 'P2',
        riskLevel: 'L0',
        status: 'Running',
        title: '手动整理频道材料',
      },
    ];

    const overview = buildWorkerOperationsOverview({
      actions: validationActions,
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-24T08:32:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.validationExperimentSummary).toEqual({
      blocked: 1,
      completed: 0,
      needsHuman: 0,
      running: 0,
      suggested: 1,
      total: 2,
    });
  });

  it('summarizes research playbook task actions for operations follow-up', () => {
    const researchActions: ActionItem[] = [
      {
        id: 'action-research-task-market',
        origin: {
          channelId: 'channel-sales',
          dossierId: 'ird-idea-roi-1970-01-01',
          ideaId: 'idea-roi',
          label: 'Playbook 调研 · 行业化 ROI 证明材料',
          playbookId: 'business-feasibility-deep-dive',
          researchTaskId: 'research-task-market',
          skillId: 'market-landscape-research',
          sourceRefs: ['idea:idea-roi', 'research-playbook:business-feasibility-deep-dive'],
          type: 'ResearchPlaybookTask',
        },
        priority: 'P1',
        riskLevel: 'L1',
        status: 'Suggested',
        title: '执行调研任务：市场格局研究',
      },
      {
        id: 'action-research-task-evidence',
        origin: {
          channelId: 'channel-sales',
          ideaId: 'idea-roi',
          label: 'Playbook 调研 · 行业化 ROI 证明材料',
          playbookId: 'business-feasibility-deep-dive',
          researchTaskId: 'research-task-evidence',
          skillId: 'evidence-review',
          sourceRefs: ['idea:idea-roi'],
          type: 'ResearchPlaybookTask',
        },
        priority: 'P1',
        riskLevel: 'L1',
        status: 'Completed',
        title: '执行调研任务：证据综述',
      },
      {
        id: 'action-validation-control',
        origin: {
          label: '验证实验 · 控制组',
          sourceRefs: ['idea:idea-roi'],
          type: 'ValidationExperiment',
        },
        priority: 'P2',
        riskLevel: 'L1',
        status: 'Completed',
        title: '运行验证实验：控制组',
      },
    ];

    const overview = buildWorkerOperationsOverview({
      actions: researchActions,
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-24T08:32:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.researchPlaybookTaskSummary).toEqual({
      blocked: 0,
      completed: 1,
      needsHuman: 0,
      running: 0,
      suggested: 1,
      total: 2,
    });
  });

  it('summarizes innovation objects and folds knowledge failures into the unified failure list', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const restrictedSignal = {
      ...snapshot.signals[0],
      id: 'signal-restricted-high-heat',
      title: '受限信号需要管理员确认',
      sensitivity: 'restricted' as const,
      status: 'new' as const,
      recommendedAction: 'request_human_review' as const,
      heat: 92,
    };
    const failedKnowledgeInteraction = {
      ...snapshot.knowledgeInteractionRecords[0],
      id: 'knowledge-interaction-failed',
      opportunityId: snapshot.opportunities[0].id,
      status: 'failed' as const,
      summary: '知识平台本体冲突回调处理失败',
    };
    const agentTraceProjection = buildAgentTraceProjection([
      {
        id: 'agent-run-project-translator',
        actor: 'AI 项目转译员',
        approvalStatus: 'pending',
        channelId: 'channel-sales',
        ideaId: 'idea-roi',
        inputRefs: ['package:pip-idea-roi'],
        outputRefs: [],
        riskLevel: 'L3',
        startedAt: '2026-05-21T12:07:00.000Z',
        status: 'blocked',
        taskKind: 'discussion_intervention',
      },
    ]);

    const overview = buildWorkerOperationsOverview({
      agentTraceProjection,
      backendWorkerCycles: [],
      connectorJobs: [],
      knowledgeInteractions: [failedKnowledgeInteraction],
      now: '2026-05-21T12:08:00.000Z',
      opportunities: snapshot.opportunities,
      signals: [restrictedSignal, ...snapshot.signals.slice(1)],
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.innovationSummary).toMatchObject({
      signals: {
        total: snapshot.signals.length,
        restricted: 1,
        highHeat: 1,
      },
      opportunities: {
        total: snapshot.opportunities.length,
      },
      knowledgeInteractions: {
        total: 1,
        failed: 1,
      },
      agentTraces: {
        total: 1,
        highRisk: 1,
        approvalRequired: 1,
      },
    });
    expect(overview.failureSignals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          affectedObjectLabel: snapshot.opportunities[0].title,
          id: 'knowledge-interaction-failed',
          ownerRole: '知识库联络人',
          retryable: true,
          source: 'knowledge_platform',
          severity: 'critical',
          reason: '知识平台本体冲突回调处理失败',
        }),
        expect.objectContaining({
          affectedObjectLabel: '受限信号需要管理员确认',
          id: 'signal-restricted-high-heat',
          source: 'innovation_signal',
          ownerRole: '频道管理员',
          retryable: false,
          severity: 'critical',
          label: 'restricted signal · request_human_review',
        }),
      ]),
    );
  });

  it('summarizes project status callbacks and review readiness for operations', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const completedWorkOrders = workOrders.map((workOrder) => ({
      ...workOrder,
      status: 'completed' as const,
    }));
    const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
    const planeRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(handoff, 'plane'),
    );
    const planeJob = runProjectManagementConnectorJob(
      buildProjectManagementConnectorJob(planeRequest),
      planeRequest,
      'connector-worker',
    ).item;
    const jiraRequest = buildProjectManagementConnectorRequest(buildProjectManagementAdapterPayload(handoff, 'jira'));
    const blockedJiraJob = {
      ...buildProjectManagementConnectorJob(jiraRequest),
      id: 'connector-job-status-callback-blocked-jira',
      status: 'blocked' as const,
      updatedAt: '2026-05-24T09:05:00.000Z',
      retryable: false,
      receipt: {
        id: 'receipt-status-callback-blocked-jira',
        requestId: jiraRequest.id,
        adapterPayloadId: jiraRequest.adapterPayloadId,
        targetSystem: 'jira' as const,
        status: 'blocked' as const,
        idempotencyKey: jiraRequest.idempotencyKey,
        attempt: 1,
        submittedAt: '2026-05-24T09:05:00.000Z',
        externalProjectId: 'jira-pip-idea-roi',
        externalItemIds: [],
        externalDocumentIds: [],
        errorCode: 'PROJECT_STATUS_BLOCKED',
        errorMessage: 'Jira 回写显示上线验收被阻塞。',
      },
      lastErrorCode: 'PROJECT_STATUS_BLOCKED',
      lastErrorMessage: 'Jira 回写显示上线验收被阻塞。',
    };

    const overview = buildWorkerOperationsOverview({
      auditEvents: [
        {
          id: 'audit-project-management-status-plane',
          action: 'project_management.status_callback_received',
          actor: 'plane-webhook',
          targetId: planeJob.id,
          targetType: 'ProjectManagementConnectorJob',
          summary: 'plane-webhook接收 plane 项目状态回写：needs_review',
          createdAt: '2026-05-24T09:00:00.000Z',
        },
        {
          id: 'audit-project-management-status-jira',
          action: 'project_management.status_callback_received',
          actor: 'jira-webhook',
          targetId: blockedJiraJob.id,
          targetType: 'ProjectManagementConnectorJob',
          summary: 'jira-webhook接收 jira 项目状态回写：blocked',
          createdAt: '2026-05-24T09:05:00.000Z',
        },
        {
          id: 'audit-project-management-polling-jira',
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
        },
      ],
      backendWorkerCycles: [],
      connectorJobs: [planeJob, blockedJiraJob],
      now: '2026-05-24T09:10:00.000Z',
      productionWorkOrders: completedWorkOrders,
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.projectStatusSummary).toEqual({
      blockedOrFailed: 1,
      callbackOverdue: 0,
      callbacksReceived: 2,
      completedWorkOrders: completedWorkOrders.length,
      documentSyncRate: 100,
      latestCallbackAt: '2026-05-24T09:05:00.000Z',
      latestPollingRunAt: '2026-05-24T09:06:00.000Z',
      pollingFailures: 1,
      pollingRuns: 1,
      readyForReview: 1,
      syncedProjects: 1,
      totalWorkOrders: completedWorkOrders.length,
      waitingForCallback: 0,
    });
    expect(overview.projectStatusProjects).toEqual([
      expect.objectContaining({
        blockedReason: 'Jira 回写显示上线验收被阻塞。',
        completedWorkOrders: completedWorkOrders.length,
        documentSyncRate: 0,
        externalProjectId: 'jira-pip-idea-roi',
        id: blockedJiraJob.id,
        latestCallbackAt: '2026-05-24T09:05:00.000Z',
        nextAction: '排查外部项目阻塞原因',
        readiness: 'blocked',
        status: 'blocked',
        targetSystem: 'jira',
        totalWorkOrders: completedWorkOrders.length,
      }),
      expect.objectContaining({
        completedWorkOrders: completedWorkOrders.length,
        documentSyncRate: 100,
        externalProjectId: planeJob.receipt?.externalProjectId,
        id: planeJob.id,
        ideaId: projectPackage.ideaId,
        latestCallbackAt: '2026-05-24T09:00:00.000Z',
        nextAction: '生成复盘分析并邀请项目成员',
        pipelineId: pipeline.id,
        projectPackageId: projectPackage.packageId,
        readiness: 'ready_for_review',
        status: 'accepted',
        targetSystem: 'plane',
        totalWorkOrders: completedWorkOrders.length,
      }),
    ]);
    expect(overview.failureSignals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          affectedObjectLabel: 'jira-pip-idea-roi',
          id: 'project-status-connector-job-status-callback-blocked-jira',
          label: 'project status · blocked',
          ownerRole: '项目交接管理员',
          retryable: false,
          severity: 'critical',
          source: 'project_status',
          reason: 'Jira 回写显示上线验收被阻塞。',
        }),
      ]),
    );
  });

  it('counts review readiness per synced project instead of requiring every workspace work order to be complete', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const firstIdea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const secondIdea =
      snapshot.ideas.find((item) => item.id !== firstIdea.id) ??
      ({
        ...firstIdea,
        id: 'idea-second-project',
        title: '第二个未完成项目',
      });
    const firstPackage = {
      ...buildProjectInitiationPackage(firstIdea),
      status: 'approved' as const,
    };
    const secondPackage = {
      ...buildProjectInitiationPackage(secondIdea),
      status: 'approved' as const,
    };
    const firstPipeline = buildProductionPipeline(firstPackage);
    const secondPipeline = buildProductionPipeline(secondPackage);
    const firstWorkOrders = buildProductionWorkOrders(firstPipeline).map((workOrder) => ({
      ...workOrder,
      status: 'completed' as const,
    }));
    const secondWorkOrders = buildProductionWorkOrders(secondPipeline);
    const firstRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(buildProjectHandoffPayload(firstPackage, firstPipeline), 'plane'),
    );
    const secondRequest = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(buildProjectHandoffPayload(secondPackage, secondPipeline), 'jira'),
    );
    const firstJob = runProjectManagementConnectorJob(
      buildProjectManagementConnectorJob(firstRequest),
      firstRequest,
      'connector-worker',
    ).item;
    const secondJob = runProjectManagementConnectorJob(
      buildProjectManagementConnectorJob(secondRequest),
      secondRequest,
      'connector-worker',
    ).item;

    const overview = buildWorkerOperationsOverview({
      auditEvents: [
        {
          id: 'audit-project-management-status-ready-project',
          action: 'project_management.status_callback_received',
          actor: 'plane-webhook',
          targetId: firstJob.id,
          targetType: 'ProjectManagementConnectorJob',
          summary: 'plane-webhook接收 plane 项目状态回写：needs_review',
          createdAt: '2026-05-24T09:00:00.000Z',
        },
        {
          id: 'audit-project-management-status-incomplete-project',
          action: 'project_management.status_callback_received',
          actor: 'jira-webhook',
          targetId: secondJob.id,
          targetType: 'ProjectManagementConnectorJob',
          summary: 'jira-webhook接收 jira 项目状态回写：launched',
          createdAt: '2026-05-24T09:05:00.000Z',
        },
      ],
      backendWorkerCycles: [],
      connectorJobs: [firstJob, secondJob],
      now: '2026-05-24T09:10:00.000Z',
      productionWorkOrders: [...firstWorkOrders, ...secondWorkOrders],
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.projectStatusSummary.readyForReview).toBe(1);
    expect(overview.projectStatusSummary.syncedProjects).toBe(2);
    expect(overview.projectStatusSummary.completedWorkOrders).toBe(firstWorkOrders.length);
    expect(overview.projectStatusSummary.totalWorkOrders).toBe(firstWorkOrders.length + secondWorkOrders.length);
  });

  it('surfaces accepted external projects that have not sent a status callback within the SLA', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-24T08:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const projectPackage = {
      ...buildProjectInitiationPackage(idea),
      status: 'approved' as const,
    };
    const pipeline = buildProductionPipeline(projectPackage);
    const workOrders = buildProductionWorkOrders(pipeline);
    const request = buildProjectManagementConnectorRequest(
      buildProjectManagementAdapterPayload(buildProjectHandoffPayload(projectPackage, pipeline), 'plane'),
    );
    const job = {
      ...runProjectManagementConnectorJob(
        buildProjectManagementConnectorJob(request),
        request,
        'connector-worker',
      ).item,
      updatedAt: '2026-05-22T08:00:00.000Z',
    };

    const overview = buildWorkerOperationsOverview({
      auditEvents: [],
      backendWorkerCycles: [],
      connectorJobs: [job],
      now: '2026-05-24T09:10:00.000Z',
      productionWorkOrders: workOrders,
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.projectStatusSummary).toMatchObject({
      callbackOverdue: 1,
      callbacksReceived: 0,
      readyForReview: 0,
      syncedProjects: 1,
      waitingForCallback: 1,
    });
    expect(overview.projectStatusProjects).toEqual([
      expect.objectContaining({
        externalProjectId: 'plane-pip-idea-roi',
        ideaId: projectPackage.ideaId,
        latestCallbackAt: undefined,
        nextAction: '催办项目管理系统状态回写',
        readiness: 'waiting_for_callback',
        status: 'accepted',
      }),
    ]);
    expect(overview.health).toBe('attention');
    expect(overview.failureSignals).toEqual([
      expect.objectContaining({
        affectedObjectLabel: 'plane-pip-idea-roi',
        id: `project-status-overdue-${job.id}`,
        label: 'project status · callback overdue',
        ownerRole: '项目交接管理员',
        retryable: false,
        severity: 'attention',
        source: 'project_status',
        reason: '外部项目已同步超过 24 小时但未收到状态回写',
      }),
    ]);
  });

  it('surfaces stale knowledge callbacks that have not been reviewed', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      knowledgeInteractions: [
        {
          id: 'knowledge-interaction-stale',
          direction: 'knowledge_to_cognitive_os',
          status: 'received',
          summary: '知识平台发现本体冲突，等待频道管理员确认。',
          ontologyRefs: ['ontology:budget-approval'],
          opportunityId: snapshot.opportunities[0].id,
          sourceRefs: ['opportunity:opp-budget-roi'],
          createdAt: '2026-05-21T08:00:00.000Z',
          updatedAt: '2026-05-21T08:00:00.000Z',
        },
      ],
      now: '2026-05-22T09:00:00.000Z',
      opportunities: snapshot.opportunities,
      signals: [],
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.failureSignals).toEqual([
      expect.objectContaining({
        id: 'stale-knowledge-interaction-stale',
        label: 'knowledge platform · pending review overdue',
        ownerRole: '频道管理员',
        source: 'knowledge_platform',
        severity: 'critical',
      }),
    ]);
  });

  it('overlays backend innovation operations without dropping infrastructure failures', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const failedOutbox = transitionWorkflowOutboxItem(
      createActionApprovalOutboxItem(snapshot.actions[0], 'channel-admin', 'approve', '2026-05-21T12:01:00.000Z'),
      'fail',
      '2026-05-21T12:02:00.000Z',
      '外部审批归档失败',
    );
    const localOverview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      knowledgeInteractions: [
        {
          id: 'local-knowledge-failure',
          direction: 'knowledge_to_cognitive_os',
          status: 'failed',
          summary: '本地投影中的知识失败',
          ontologyRefs: [],
          sourceRefs: [],
          createdAt: '2026-05-21T12:00:00.000Z',
          updatedAt: '2026-05-21T12:00:00.000Z',
        },
      ],
      now: '2026-05-21T12:08:00.000Z',
      signals: [
        {
          ...snapshot.signals[0],
          id: 'local-restricted-signal',
          heat: 92,
          recommendedAction: 'request_human_review',
          sensitivity: 'restricted',
        },
      ],
      workflowOutboxItems: [failedOutbox],
      workflowOutboxWorkerRuns: [],
    });
    const merged = mergeInnovationOperationsReadModel(localOverview, {
      failureSignals: [
        {
          affectedObjectLabel: '后端机会对象',
          id: 'backend-knowledge-failure',
          label: 'knowledge platform · failed',
          ownerRole: '知识库联络人',
          reason: '后端 read model 中的知识失败',
          retryable: true,
          severity: 'critical',
          source: 'knowledge_platform',
        },
      ],
      summary: {
        agentTraces: {
          approvalRequired: 1,
          highRisk: 1,
          total: 2,
        },
        knowledgeInteractions: {
          failed: 1,
          pending: 0,
          synced: 0,
          total: 1,
        },
        opportunities: {
          archivedOrDismissed: 0,
          inProject: 0,
          readyForProject: 1,
          reviewing: 0,
          total: 3,
        },
        signals: {
          highHeat: 2,
          pendingHumanReview: 1,
          restricted: 1,
          total: 5,
        },
      },
    });

    expect(merged.innovationSummary.signals.total).toBe(5);
    expect(merged.failureSignals).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: failedOutbox.id,
          source: 'workflow_outbox',
        }),
        expect.objectContaining({
          id: 'backend-knowledge-failure',
          source: 'knowledge_platform',
        }),
      ]),
    );
    expect(merged.failureSignals.some((signal) => signal.id === 'local-knowledge-failure')).toBe(false);
    expect(merged.failureSignals.some((signal) => signal.id === 'local-restricted-signal')).toBe(false);
  });

  it('prefers backend-computed worker operations overview before overlaying backend innovation operations', () => {
    const localOverview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-24T10:00:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });
    const backendOverview = {
      ...localOverview,
      health: 'attention' as const,
      projectStatusSummary: {
        ...localOverview.projectStatusSummary,
        callbackOverdue: 1,
        syncedProjects: 1,
        waitingForCallback: 1,
      },
      failureSignals: [
        {
          affectedObjectLabel: 'plane-pip-idea-roi',
          id: 'project-status-overdue-connector-job-plane',
          label: 'project status · callback overdue',
          ownerRole: '项目交接管理员',
          reason: '外部项目已同步超过 24 小时但未收到状态回写',
          retryable: false,
          severity: 'attention' as const,
          source: 'project_status' as const,
        },
      ],
    };

    const effective = resolveEffectiveWorkerOperationsOverview({
      backendInnovationOperations: {
        failureSignals: [
          {
            affectedObjectLabel: '知识冲突',
            id: 'backend-knowledge-failure',
            label: 'knowledge platform · failed',
            ownerRole: '知识库联络人',
            reason: '知识平台本体冲突回调处理失败',
            retryable: true,
            severity: 'critical',
            source: 'knowledge_platform',
          },
        ],
        summary: {
          agentTraces: {
            approvalRequired: 0,
            highRisk: 0,
            total: 0,
          },
          knowledgeInteractions: {
            failed: 1,
            pending: 0,
            synced: 0,
            total: 1,
          },
          opportunities: {
            archivedOrDismissed: 0,
            inProject: 0,
            readyForProject: 0,
            reviewing: 1,
            total: 1,
          },
          signals: {
            highHeat: 0,
            pendingHumanReview: 0,
            restricted: 0,
            total: 0,
          },
        },
      },
      backendWorkerOperationsOverview: backendOverview,
      localOverview,
    });

    expect(effective.health).toBe('attention');
    expect(effective.projectStatusSummary).toMatchObject({
      callbackOverdue: 1,
      syncedProjects: 1,
      waitingForCallback: 1,
    });
    expect(effective.failureSignals).toEqual([
      expect.objectContaining({
        id: 'project-status-overdue-connector-job-plane',
        source: 'project_status',
      }),
      expect.objectContaining({
        id: 'backend-knowledge-failure',
        source: 'knowledge_platform',
      }),
    ]);
    expect(effective.innovationSummary.knowledgeInteractions.failed).toBe(1);
  });

  it('surfaces closed governance approvals as a review history', () => {
    const governanceApproval = createGovernanceApprovalOutboxItem(
      {
        actor: '产品经理',
        actorRole: 'channel_member',
        allowed: false,
        operation: 'channel_member_invite',
        reason: '频道成员邀请、移出、角色调整和 AI 角色管理必须由本频道管理员确认。',
        requiredApproval: true,
        requiredRole: 'channel_admin',
      },
      {
        channelId: 'channel-sales',
        requestedActionLabel: '邀请运营负责人加入频道',
        targetId: 'channel-sales',
        targetType: 'ChannelMember',
      },
      '2026-05-21T12:12:00.000Z',
    );
    const reviewedApproval = transitionWorkflowOutboxItem(
      {
        ...governanceApproval,
        payload: {
          ...governanceApproval.payload,
          approvalDecision: 'rejected',
          rejectionReason: '频道已有同职责负责人',
          reviewedAt: '2026-05-21T12:18:00.000Z',
          reviewedBy: '销售负责人',
          reviewedById: 'member-sales-owner',
        },
      },
      'succeed',
      '2026-05-21T12:18:00.000Z',
    );

    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-21T12:19:00.000Z',
      workflowOutboxItems: [reviewedApproval],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.approvalQueue).toEqual([]);
    expect(overview.approvalHistory).toEqual([
      expect.objectContaining({
        id: reviewedApproval.id,
        decision: 'rejected',
        rejectionReason: '频道已有同职责负责人',
        requestedBy: '产品经理',
        reviewedAt: '2026-05-21T12:18:00.000Z',
        reviewedBy: '销售负责人',
        status: 'succeeded',
        summary: '审批频道治理动作：邀请运营负责人加入频道',
      }),
    ]);
  });

  it('surfaces backend resource mutation failures as operations failure signals', () => {
    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-21T12:21:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
      auditEvents: [
        {
          id: 'audit-backend-resource-failed-mutation-create-channel-sales',
          action: 'backend_resource.mutation_failed',
          actor: 'Cognitive OS Client',
          targetId: 'mutation-create-channel-sales',
          targetType: 'BackendResourceMutation',
          summary: '后端资源写入失败：创建频道（channels:channel-sales）- HTTP 503',
          createdAt: '2026-05-21T12:20:00.000Z',
        },
      ],
    });

    expect(overview.health).toBe('attention');
    expect(overview.failureSignals).toEqual([
      {
        affectedObjectLabel: 'BackendResourceMutation:mutation-create-channel-sales',
        id: 'audit-backend-resource-failed-mutation-create-channel-sales',
        label: 'backend resource · mutation failed',
        ownerRole: '平台管理员',
        retryable: false,
        severity: 'critical',
        source: 'backend_resource',
        reason: '后端资源写入失败：创建频道（channels:channel-sales）- HTTP 503',
      },
    ]);
    expect(overview.governanceSummary.recentAuditTraces[0]).toMatchObject({
      action: 'backend_resource.mutation_failed',
      relatedRisk: 'high',
    });
  });

  it('summarizes Canvas and List governance discovery findings for operators', () => {
    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-21T12:26:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
      auditEvents: [
        {
          id: 'audit-governance-dlp-canvas-secret',
          action: 'channel_artifact.governance_discovery_recorded',
          actor: 'user-member',
          channelId: 'channel-sales',
          createdAt: '2026-05-21T12:25:00.000Z',
          metadata: {
            artifactType: 'canvas_block',
            evidencePreview: '客户预算系统临时凭证 secret://[redacted]',
            exportEligibility: 'blocked',
            findingId: 'governance-dlp-credential_secret_reference-canvas_block-canvas-block-secret',
            hook: 'dlp',
            legalHoldRecommended: true,
            policyId: 'credential_secret_reference',
            recommendedAction: 'restrict_export',
            retentionCategory: 'regulated',
            severity: 'restricted',
          },
          permissionScope: ['channel:channel-sales'],
          sourceRefs: ['channel:channel-sales', 'canvas-block:canvas-block-secret'],
          summary: '凭证或密钥线索：客户预算系统临时凭证 secret://[redacted]',
          targetId: 'canvas-block-secret',
          targetType: 'ChannelCanvasBlock',
        },
        {
          id: 'audit-governance-discovery-list-link',
          action: 'channel_artifact.governance_discovery_recorded',
          actor: 'user-member',
          channelId: 'channel-sales',
          createdAt: '2026-05-21T12:24:00.000Z',
          metadata: {
            artifactType: 'list_item',
            evidencePreview: '外部证据 https://example.com/case',
            exportEligibility: 'eligible',
            findingId: 'governance-discovery-external_evidence_reference-list_item-list-item-evidence',
            hook: 'discovery',
            legalHoldRecommended: true,
            policyId: 'external_evidence_reference',
            recommendedAction: 'preserve_evidence',
            retentionCategory: 'evidence',
            severity: 'info',
          },
          permissionScope: ['channel:channel-sales'],
          sourceRefs: ['channel:channel-sales', 'list-item:list-item-evidence'],
          summary: '外部证据引用：外部证据 https://example.com/case',
          targetId: 'list-item-evidence',
          targetType: 'ChannelListItem',
        },
      ],
    });

    expect(overview.governanceSummary.workArtifactDiscovery).toMatchObject({
      byHook: {
        discovery: 1,
        dlp: 1,
      },
      bySeverity: {
        info: 1,
        restricted: 1,
        review: 0,
      },
      byExportEligibility: {
        blocked: 1,
        eligible: 1,
        review_required: 0,
      },
      byRecommendedAction: {
        preserve_evidence: 1,
        restrict_export: 1,
        review_before_share: 0,
        unknown: 0,
      },
      byRetentionCategory: {
        evidence: 1,
        regulated: 1,
        standard: 0,
      },
      legalHoldRecommendedCount: 2,
      operatorAttentionCount: 1,
      total: 2,
    });
    expect(overview.governanceSummary.workArtifactDiscovery.recentFindings).toEqual([
      expect.objectContaining({
        actor: 'user-member',
        artifactType: 'canvas_block',
        evidencePreview: '客户预算系统临时凭证 secret://[redacted]',
        exportEligibility: 'blocked',
        hook: 'dlp',
        id: 'audit-governance-dlp-canvas-secret',
        legalHoldRecommended: true,
        policyId: 'credential_secret_reference',
        recommendedAction: 'restrict_export',
        retentionCategory: 'regulated',
        severity: 'restricted',
        targetId: 'canvas-block-secret',
        targetType: 'ChannelCanvasBlock',
      }),
      expect.objectContaining({
        artifactType: 'list_item',
        exportEligibility: 'eligible',
        hook: 'discovery',
        id: 'audit-governance-discovery-list-link',
        legalHoldRecommended: true,
        retentionCategory: 'evidence',
        severity: 'info',
      }),
    ]);
    expect(overview.governanceSummary.recentAuditTraces[0]).toMatchObject({
      action: 'channel_artifact.governance_discovery_recorded',
      relatedRisk: 'high',
    });
  });

  it('summarizes permission-filtered search answer audit traces for operators', () => {
    const overview = buildWorkerOperationsOverview({
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-21T12:30:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
      auditEvents: [
        {
          id: 'audit-search-answer-renewal-risk',
          action: 'search.answer_generated',
          actor: 'member-sales-owner',
          createdAt: '2026-05-21T12:29:00.000Z',
          metadata: {
            filteredCandidateCount: 2,
            filteredPermissionScope: ['channel:channel-private-margin'],
            permissionTraceAvailable: true,
            query: 'renewal risk',
            selectedCitationCount: 3,
            visibleCandidateCount: 4,
            visiblePermissionScope: ['channel:channel-sales'],
          },
          sourceRefs: [
            'search-query:renewal risk',
            'message:message-sales-renewal-risk',
            'channel:channel-sales',
            'channel:channel-private-margin',
          ],
          summary: 'member-sales-owner 生成搜索回答：renewal risk',
          targetId: 'search-answer:renewal-risk',
          targetType: 'SignalHubSearchAnswer',
        },
        {
          id: 'audit-search-answer-roi',
          action: 'search.answer_generated',
          actor: 'member-sales-owner',
          createdAt: '2026-05-21T12:28:00.000Z',
          metadata: {
            filteredCandidateCount: 0,
            permissionTraceAvailable: true,
            query: 'ROI',
            selectedCitationCount: 2,
            visibleCandidateCount: 2,
            visiblePermissionScope: ['channel:channel-sales'],
          },
          sourceRefs: ['search-query:ROI', 'message:message-sales-2', 'channel:channel-sales'],
          summary: 'member-sales-owner 生成搜索回答：ROI',
          targetId: 'search-answer:roi',
          targetType: 'SignalHubSearchAnswer',
        },
      ],
    });

    expect(overview.governanceSummary.searchAnswerTrace).toMatchObject({
      filteredCandidateCount: 2,
      permissionTraceAvailableCount: 2,
      selectedCitationCount: 5,
      total: 2,
      visibleCandidateCount: 6,
    });
    expect(overview.governanceSummary.searchAnswerTrace.filteredPermissionScope).toEqual([
      'channel:channel-private-margin',
    ]);
    expect(overview.governanceSummary.searchAnswerTrace.recentAnswers).toEqual([
      expect.objectContaining({
        id: 'audit-search-answer-renewal-risk',
        actor: 'member-sales-owner',
        filteredCandidateCount: 2,
        query: 'renewal risk',
        selectedCitationCount: 3,
        visibleCandidateCount: 4,
      }),
      expect.objectContaining({
        id: 'audit-search-answer-roi',
        filteredCandidateCount: 0,
        query: 'ROI',
      }),
    ]);
    expect(overview.governanceSummary.recentAuditTraces[0]).toMatchObject({
      action: 'search.answer_generated',
      relatedRisk: 'high',
    });
  });

  it('summarizes backend resource mutation batch receipts for operations triage', () => {
    const overview = buildWorkerOperationsOverview({
      backendResourceMutationReceipts: [
        {
          id: 'resource-batch-partial',
          idempotencyKey: 'resource-batch:partial',
          operation: '创建频道资源包',
          status: 'partial',
          startedAt: '2026-05-21T12:20:00.000Z',
          completedAt: '2026-05-21T12:20:00.000Z',
          succeededCount: 1,
          failedCount: 1,
          skippedCount: 1,
          steps: [
            {
              id: 'upsert-channel',
              operation: 'upsert',
              resourceId: 'channel-growth',
              tableName: 'channels',
              status: 'succeeded',
              completedAt: '2026-05-21T12:20:00.000Z',
            },
            {
              id: 'upsert-member',
              operation: 'upsert',
              resourceId: 'member-growth-admin',
              tableName: 'channel_members',
              status: 'failed',
              completedAt: '2026-05-21T12:20:00.000Z',
              errorMessage: 'HTTP 409',
            },
          ],
        },
        {
          id: 'resource-batch-succeeded',
          idempotencyKey: 'resource-batch:succeeded',
          operation: '更新频道摘要',
          status: 'succeeded',
          startedAt: '2026-05-21T12:10:00.000Z',
          completedAt: '2026-05-21T12:10:00.000Z',
          replayCount: 3,
          lastReplayedAt: '2026-05-21T12:19:00.000Z',
          lastReplayBatchId: 'resource-batch-succeeded-replay',
          succeededCount: 2,
          failedCount: 0,
          skippedCount: 0,
          steps: [],
        },
      ],
      backendWorkerCycles: [],
      connectorJobs: [],
      now: '2026-05-21T12:21:00.000Z',
      workflowOutboxItems: [],
      workflowOutboxWorkerRuns: [],
    });

    expect(overview.health).toBe('attention');
    expect(overview.resourceMutationSummary).toMatchObject({
      total: 2,
      succeeded: 1,
      partial: 1,
      failed: 0,
      idempotentReplays: 3,
      latestReceiptId: 'resource-batch-partial',
    });
    expect(overview.recentResourceMutationReceipts.map((receipt) => receipt.id)).toEqual([
      'resource-batch-partial',
      'resource-batch-succeeded',
    ]);
    expect(overview.resourceMutationAuditTrail).toEqual([
      expect.objectContaining({
        id: 'resource-batch-partial',
        affectedResourceCount: 2,
        affectedTables: ['channels', 'channel_members'],
        health: 'critical',
        failedStepLabel: 'upsert-member · channel_members:member-growth-admin · HTTP 409',
        replayLabel: '无重复命中',
        skippedStepIds: [],
      }),
      expect.objectContaining({
        id: 'resource-batch-succeeded',
        affectedResourceCount: 0,
        affectedTables: [],
        health: 'healthy',
        failedStepLabel: undefined,
        replayLabel: '重复命中 3 次，最近 resource-batch-succeeded-replay',
        skippedStepIds: [],
      }),
    ]);
    expect(overview.failureSignals).toEqual([
      expect.objectContaining({
        id: 'resource-batch-partial',
        label: '创建频道资源包 · partial',
        source: 'backend_resource',
        reason: '失败 1，跳过 1；首个失败步骤 upsert-member（channel_members:member-growth-admin）- HTTP 409',
      }),
    ]);
  });
});
