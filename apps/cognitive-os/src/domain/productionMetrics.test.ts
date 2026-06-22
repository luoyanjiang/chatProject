import { describe, expect, it } from 'vitest';
import { buildWorkerOperationsOverview } from './workerOperations';
import { buildWorkerOperationsPrometheusMetrics } from './productionMetrics';
import type {
  AuditEvent,
  AgentRuntimeRun,
  ConnectorRemediationRecord,
  ConnectorWorkerRun,
  ProjectManagementConnectorJob,
} from './types';
import type { WorkflowOutboxItem, WorkflowOutboxWorkerRun } from './workflowOutbox';

const baseOutbox: WorkflowOutboxItem = {
  id: 'outbox-project-handoff',
  attempts: 0,
  createdAt: '2026-05-25T12:00:00.000Z',
  idempotencyKey: 'project-handoff:pip-idea-roi:jira',
  kind: 'project_handoff',
  maxAttempts: 3,
  payload: {},
  sourceId: 'pip-idea-roi',
  sourceType: 'ProjectInitiationPackage',
  status: 'queued',
  summary: '推送 Jira 立项包',
  targetSystem: 'project-management-system',
  updatedAt: '2026-05-25T12:00:00.000Z',
};

describe('production metrics', () => {
  it('renders worker operations as Prometheus text metrics with tenant and workspace labels', () => {
    const dueRetryOutbox: WorkflowOutboxItem = {
      ...baseOutbox,
      id: 'outbox-knowledge-sync-retry',
      attempts: 1,
      idempotencyKey: 'knowledge-sync:review-idea-roi',
      kind: 'knowledge_sync',
      nextAttemptAt: '2026-05-25T12:04:00.000Z',
      sourceId: 'knowledge-interaction-sync-review-idea-roi',
      sourceType: 'KnowledgeInteractionRecord',
      status: 'failed',
      summary: '同步复盘知识包',
      targetSystem: 'external-knowledge-base',
    };
    const deadLetterOutbox: WorkflowOutboxItem = {
      ...baseOutbox,
      id: 'outbox-agent-run-dead',
      deadLetteredAt: '2026-05-25T12:03:00.000Z',
      idempotencyKey: 'agent-run:idea-roi',
      kind: 'agent_run',
      sourceId: 'idea-roi',
      sourceType: 'ActionItem',
      status: 'dead_letter',
      summary: 'AI 调研执行',
      targetSystem: 'agent-runtime',
    };
    const agentHubQueuedOutbox: WorkflowOutboxItem = {
      ...baseOutbox,
      id: 'outbox-agent-run-agenthub-queued',
      idempotencyKey: 'agenthub-execution:ws-prod:channel-sales:github:pr-123:high',
      kind: 'agent_run',
      sourceId: 'idea-roi',
      sourceType: 'ActionItem',
      status: 'queued',
      summary: 'AgentHub execution queued',
      targetSystem: 'agenthub',
    };
    const agentHubDeadLetterOutbox: WorkflowOutboxItem = {
      ...agentHubQueuedOutbox,
      id: 'outbox-agent-run-agenthub-dead',
      deadLetteredAt: '2026-05-25T12:05:00.000Z',
      idempotencyKey: 'agenthub-execution:ws-prod:channel-sales:github:pr-401:high',
      status: 'dead_letter',
      summary: 'AgentHub execution dead-lettered',
    };
    const agentHubPendingRun: AgentRuntimeRun = {
      id: 'agent-run-agenthub-hitl',
      actor: 'AgentHub',
      approvalStatus: 'pending',
      channelId: 'channel-sales',
      inputRefs: ['agenthub-execution:exec-agenthub-hitl'],
      outputRefs: ['message-agenthub-hitl'],
      riskLevel: 'L1',
      startedAt: '2026-05-25T12:01:00.000Z',
      status: 'blocked',
      taskKind: 'discussion_intervention',
    };
    const staleWorkerRun: WorkflowOutboxWorkerRun = {
      id: 'worker-run-stale',
      auditTrail: [],
      blockedCount: 0,
      claimedCount: 2,
      completedAt: '2026-05-25T11:40:00.000Z',
      deadLetterCount: 1,
      failedCount: 1,
      heartbeatAt: '2026-05-25T11:40:00.000Z',
      itemResults: [],
      leaseExpiresAt: '2026-05-25T11:45:00.000Z',
      processedCount: 0,
      queueDepthAtEnd: 2,
      queueDepthAtStart: 3,
      retryScheduledCount: 1,
      startedAt: '2026-05-25T11:40:00.000Z',
      status: 'completed_with_errors',
      succeededCount: 0,
      triggeredBy: 'outbox-worker-a',
      workerId: 'outbox-worker-a',
    };
    const failedJiraJob: ProjectManagementConnectorJob = {
      id: 'connector-job-jira-failed',
      adapterPayloadId: 'adapter-payload-jira',
      attempt: 1,
      idempotencyKey: 'project_handoff:pip-idea-roi:jira',
      maxAttempts: 3,
      queuedAt: '2026-05-25T12:00:00.000Z',
      requestId: 'connector-request-jira',
      retryable: true,
      status: 'failed',
      targetSystem: 'jira',
      updatedAt: '2026-05-25T12:01:00.000Z',
      nextRunAt: '2026-05-25T12:05:00.000Z',
    };
    const deadLetterJiraJob: ProjectManagementConnectorJob = {
      ...failedJiraJob,
      id: 'connector-job-jira-dead',
      retryable: false,
      status: 'dead_letter',
      deadLetteredAt: '2026-05-25T12:04:00.000Z',
      lastErrorCode: 'FIELD_MAPPING_INVALID',
      lastErrorMessage: 'Jira 字段映射缺失 assignee',
      nextRunAt: undefined,
    };
    const connectorWorkerRun: ConnectorWorkerRun = {
      id: 'connector-worker-run-jira',
      blockedCount: 0,
      claimedCount: 2,
      completedAt: '2026-05-25T12:04:00.000Z',
      deadLetterCount: 1,
      failedCount: 1,
      heartbeatAt: '2026-05-25T12:04:00.000Z',
      jobResults: [],
      leaseExpiresAt: '2026-05-25T12:09:00.000Z',
      processedCount: 2,
      startedAt: '2026-05-25T12:04:00.000Z',
      status: 'completed_with_errors',
      succeededCount: 1,
      workerId: 'connector-worker-pg',
    };
    const deniedAudit: AuditEvent = {
      id: 'audit-permission-denied',
      action: 'enterprise.permission_denied',
      actor: 'svc-scanner',
      targetId: 'scanner-result',
      targetType: 'enterprise_permission',
      summary: 'scanner service denied',
      createdAt: '2026-05-25T12:02:00.000Z',
    };
    const jiraPollingAudit: AuditEvent = {
      id: 'audit-jira-status-polling-pip-idea-roi',
      action: 'project_management.status_polling_run',
      actor: 'svc-jira-poller',
      targetId: 'jira-status-polling:pip-idea-roi',
      targetType: 'connector',
      summary: 'Jira polling checked project status updates.',
      createdAt: '2026-05-25T12:03:00.000Z',
      metadata: {
        failedCount: 1,
        projectPackageId: 'pip-idea-roi',
      },
    };
    const agentHubHitlAudit: AuditEvent = {
      id: 'audit-agenthub-hitl',
      action: 'agent.human_input_submitted',
      actor: 'member-sales-owner',
      createdAt: '2026-05-25T12:04:00.000Z',
      sourceRefs: ['agenthub-execution:exec-agenthub-hitl'],
      summary: 'member-sales-owner approved AgentHub HITL.',
      targetId: 'exec-agenthub-hitl',
      targetType: 'AgentInvocation',
    };
    const ontologyCallbackAudit: AuditEvent = {
      id: 'audit-ontology-callback',
      action: 'knowledge.callback_received',
      actor: 'OntoCore',
      createdAt: '2026-05-25T12:05:00.000Z',
      metadata: {
        callbackKind: 'ontologyChangeTaskCreated',
      },
      sourceRefs: ['knowledge-callback:callback-ontology-roi'],
      summary: 'OntoCore ontology callback received.',
      targetId: 'callback-ontology-roi',
      targetType: 'KnowledgeInteractionRecord',
    };
    const ontologyReviewCardAudit: AuditEvent = {
      id: 'audit-ontology-review-card',
      action: 'channel.message_sent',
      actor: 'OntoCore',
      createdAt: '2026-05-25T12:05:10.000Z',
      sourceRefs: ['knowledge-callback:callback-ontology-roi'],
      summary: 'OntoCore review card created.',
      targetId: 'message-ontology-review-card',
      targetType: 'ChannelMessage',
    };
    const slackFanoutAudit: AuditEvent = {
      id: 'audit-slack-fanout',
      action: 'knowledge.callback_fanout_succeeded',
      actor: 'SignalHub',
      createdAt: '2026-05-25T12:05:20.000Z',
      metadata: {
        fanoutTarget: 'slack',
      },
      sourceRefs: ['knowledge-callback:callback-ontology-roi'],
      summary: 'Slack fan-out succeeded.',
      targetId: 'callback-ontology-roi',
      targetType: 'KnowledgeInteractionRecord',
    };
    const jiraFanoutAudit: AuditEvent = {
      id: 'audit-jira-fanout',
      action: 'knowledge.callback_fanout_failed',
      actor: 'SignalHub',
      createdAt: '2026-05-25T12:05:30.000Z',
      metadata: {
        fanoutTarget: 'jira',
      },
      sourceRefs: ['knowledge-callback:callback-ontology-roi'],
      summary: 'Jira fan-out failed.',
      targetId: 'callback-ontology-roi',
      targetType: 'KnowledgeInteractionRecord',
    };
    const remediationRecord: ConnectorRemediationRecord = {
      actor: 'ops-admin',
      adapterPayloadId: deadLetterJiraJob.adapterPayloadId,
      auditEventIds: ['audit-connector-remediation-started'],
      createdAt: '2026-05-25T12:05:00.000Z',
      errorClassLabel: '配置错误',
      errorCode: 'FIELD_MAPPING_INVALID',
      id: 'connector-remediation-jira-dead',
      jobId: deadLetterJiraJob.id,
      reason: 'Jira 字段映射交给集成管理员处理',
      remediationDetail: '检查 Jira issue type / required fields / assignee 映射，修复后执行 connector job 重放。',
      remediationKind: 'fix_configuration',
      remediationLabel: '修字段映射',
      status: 'started',
      targetSystem: 'jira',
      updatedAt: '2026-05-25T12:05:00.000Z',
    };
    const overview = buildWorkerOperationsOverview({
      agentRuntimeRuns: [agentHubPendingRun],
      auditEvents: [
        deniedAudit,
        jiraPollingAudit,
        agentHubHitlAudit,
        ontologyCallbackAudit,
        ontologyReviewCardAudit,
        slackFanoutAudit,
        jiraFanoutAudit,
      ],
      backendWorkerCycles: [],
      connectorJobs: [failedJiraJob, deadLetterJiraJob],
      connectorRemediationRecords: [remediationRecord],
      connectorWorkerRuns: [connectorWorkerRun],
      now: '2026-05-25T12:06:00.000Z',
      workflowOutboxItems: [
        baseOutbox,
        dueRetryOutbox,
        deadLetterOutbox,
        agentHubQueuedOutbox,
        agentHubDeadLetterOutbox,
      ],
      workflowOutboxWorkerRuns: [staleWorkerRun],
    });

    const metrics = buildWorkerOperationsPrometheusMetrics({
      auditEvents: [
        deniedAudit,
        jiraPollingAudit,
        agentHubHitlAudit,
        ontologyCallbackAudit,
        ontologyReviewCardAudit,
        slackFanoutAudit,
        jiraFanoutAudit,
      ],
      connectorJobs: [failedJiraJob, deadLetterJiraJob],
      connectorWorkerRuns: [connectorWorkerRun],
      overview,
      tenantId: 'tenant-acme',
      workspaceId: 'ws-prod',
    });

    expect(metrics).toContain('# HELP cognitive_os_workflow_outbox_items Workflow outbox item count by status.');
    expect(metrics).toContain('cognitive_os_workflow_outbox_items{tenant_id="tenant-acme",workspace_id="ws-prod",status="queued"} 2');
    expect(metrics).toContain('cognitive_os_workflow_outbox_items{tenant_id="tenant-acme",workspace_id="ws-prod",status="dead_letter"} 2');
    expect(metrics).toContain('cognitive_os_workflow_outbox_retry_due{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_connector_jobs{tenant_id="tenant-acme",workspace_id="ws-prod",target_system="jira",status="failed"} 1');
    expect(metrics).toContain('cognitive_os_connector_jobs{tenant_id="tenant-acme",workspace_id="ws-prod",target_system="jira",status="dead_letter"} 1');
    expect(metrics).toContain('cognitive_os_connector_job_dead_letters{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_connector_remediation_records{tenant_id="tenant-acme",workspace_id="ws-prod",status="started"} 1');
    expect(metrics).toContain('cognitive_os_connector_remediation_unresolved{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_connector_worker_active_leases{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_connector_worker_failed_runs{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_workflow_worker_failed_runs{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_workflow_worker_retry_scheduled{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_workflow_worker_latest_queue_depth{tenant_id="tenant-acme",workspace_id="ws-prod"} 2');
    expect(metrics).toContain('cognitive_os_worker_stale_count{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_project_status_polling_runs{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain('cognitive_os_project_status_polling_failures{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
    expect(metrics).toContain(
      `cognitive_os_project_status_latest_polling_run_timestamp_seconds{tenant_id="tenant-acme",workspace_id="ws-prod"} ${Math.trunc(Date.parse('2026-05-25T12:03:00.000Z') / 1000)}`,
    );
    expect(metrics).toContain('cognitive_os_nexaos_agenthub_operations{tenant_id="tenant-acme",workspace_id="ws-prod",status="queued"} 1');
    expect(metrics).toContain(
      'cognitive_os_nexaos_agenthub_operations{tenant_id="tenant-acme",workspace_id="ws-prod",status="dead_letter"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_agenthub_operations{tenant_id="tenant-acme",workspace_id="ws-prod",status="hitl_pending"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_agenthub_operations{tenant_id="tenant-acme",workspace_id="ws-prod",status="hitl_submitted"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_ontocore_operations{tenant_id="tenant-acme",workspace_id="ws-prod",kind="callbacks_received"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_ontocore_operations{tenant_id="tenant-acme",workspace_id="ws-prod",kind="review_cards"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_ontocore_fanout{tenant_id="tenant-acme",workspace_id="ws-prod",target="slack",status="succeeded"} 1',
    );
    expect(metrics).toContain(
      'cognitive_os_nexaos_ontocore_fanout{tenant_id="tenant-acme",workspace_id="ws-prod",target="jira",status="failed"} 1',
    );
    expect(metrics).toContain('cognitive_os_authorization_denied_total{tenant_id="tenant-acme",workspace_id="ws-prod"} 1');
  });
});
