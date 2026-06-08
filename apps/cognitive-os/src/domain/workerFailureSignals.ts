import { classifyConnectorFailureForOperations } from './connectorRemediation';
import {
  isProjectStatusCallbackOverdue,
  isProjectStatusOperationsJob,
  projectStatusCallbackEvents,
} from './projectStatusOperations';
import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import { isWorkflowOutboxItemRetryable } from './workflowOutbox';
import type { WorkflowOutboxItem } from './workflowOutbox';
import type {
  AgentRuntimeRun,
  AuditEvent,
  KnowledgeInteractionRecord,
  Opportunity,
  ProjectManagementConnectorJob,
  Signal,
} from './types';
import type { WorkerOperationsFailureSignal } from './workerOperations';

const opportunityLabelById = (opportunities: Opportunity[]) =>
  new Map(opportunities.map((opportunity) => [opportunity.id, opportunity.title]));



export const buildFailureSignals = (
  workflowOutboxItems: WorkflowOutboxItem[],
  connectorJobs: ProjectManagementConnectorJob[],
  agentRuntimeRuns: AgentRuntimeRun[],
  auditEvents: AuditEvent[],
  backendResourceMutationReceipts: BackendResourceMutationBatchReceipt[],
  knowledgeInteractions: KnowledgeInteractionRecord[],
  opportunities: Opportunity[],
  signals: Signal[],
  now: string,
): WorkerOperationsFailureSignal[] => {
  const opportunityLabels = opportunityLabelById(opportunities);
  const outboxSignals = workflowOutboxItems
    .filter((item) => item.status === 'failed' || item.status === 'blocked' || item.status === 'dead_letter')
    .map((item) => ({
      id: item.id,
      label: `${item.kind} · ${item.status}`,
      affectedObjectLabel: `${item.sourceType}:${item.sourceId}`,
      ownerRole: item.sourceType === 'GovernanceDecision' ? '系统管理员' : '频道管理员',
      retryable: isWorkflowOutboxItemRetryable(item),
      severity: item.status === 'dead_letter' || item.status === 'blocked' ? 'critical' as const : 'attention' as const,
      source: 'workflow_outbox' as const,
      reason: item.blockedReason?.message ?? item.lastErrorMessage ?? '等待人工排查',
      nextRetryAt: item.nextAttemptAt,
    }));
  const connectorSignals = connectorJobs
    .filter((job) => job.status === 'failed' || job.status === 'blocked' || job.status === 'dead_letter')
    .map((job) => {
      const classification = classifyConnectorFailureForOperations(job);

      return {
        id: job.id,
        label: `${job.targetSystem} · ${job.status}`,
        affectedObjectLabel: job.adapterPayloadId,
        ownerRole: classification.ownerRole,
        retryable: job.status === 'failed' && job.retryable,
        severity: job.status === 'blocked' || job.status === 'dead_letter' ? 'critical' as const : 'attention' as const,
        source: 'connector_job' as const,
        reason: job.blockedReason?.message ?? job.lastErrorMessage ?? job.lastErrorCode ?? '等待 connector 回执',
        nextRetryAt: job.nextRunAt,
        errorCode: job.receipt?.errorCode ?? job.lastErrorCode,
        errorClassLabel: classification.errorClassLabel,
        remediationKind: classification.remediationKind,
        remediationLabel: classification.remediationLabel,
        remediationDetail: classification.remediationDetail,
      };
    });
  const projectStatusJobIds = new Set(projectStatusCallbackEvents(auditEvents).map((event) => event.targetId));
  const projectStatusSignals = connectorJobs
    .filter((job) => isProjectStatusOperationsJob(job, projectStatusJobIds))
    .filter((job) => ['blocked', 'failed'].includes(job.receipt?.status ?? job.status))
    .map((job) => ({
      id: `project-status-${job.id}`,
      label: `project status · ${job.receipt?.status ?? job.status}`,
      affectedObjectLabel: job.receipt?.externalProjectId ?? job.adapterPayloadId,
      ownerRole: '项目交接管理员',
      retryable: job.receipt?.status === 'failed' && job.retryable,
      severity: (job.receipt?.status ?? job.status) === 'blocked' ? 'critical' as const : 'attention' as const,
      source: 'project_status' as const,
      reason: job.receipt?.errorMessage ?? job.lastErrorMessage ?? '生产系统状态回写需要人工排查',
      nextRetryAt: job.nextRunAt,
    }));
  const overdueProjectStatusSignals = connectorJobs
    .filter((job) => isProjectStatusCallbackOverdue(job, projectStatusJobIds, now))
    .map((job) => ({
      id: `project-status-overdue-${job.id}`,
      label: 'project status · callback overdue',
      affectedObjectLabel: job.receipt?.externalProjectId ?? job.adapterPayloadId,
      ownerRole: '项目交接管理员',
      retryable: false,
      severity: 'attention' as const,
      source: 'project_status' as const,
      reason: '外部项目已同步超过 24 小时但未收到状态回写',
    }));
  const agentSignals = agentRuntimeRuns
    .filter((run) => run.status === 'failed' || run.status === 'blocked')
    .map((run) => ({
      id: run.id,
      label: `${run.taskKind} · ${run.status}`,
      affectedObjectLabel: run.ideaId ?? run.channelId ?? run.id,
      ownerRole: 'Agent Runtime 管理员',
      retryable: run.status === 'failed',
      severity: run.status === 'blocked' ? 'critical' as const : 'attention' as const,
      source: 'agent_runtime' as const,
      reason: run.error ?? '等待 Agent Runtime 排查',
    }));
  const backendResourceSignals = auditEvents
    .filter((event) => event.action === 'backend_resource.mutation_failed')
    .map((event) => ({
      id: event.id,
      label: 'backend resource · mutation failed',
      affectedObjectLabel: `${event.targetType}:${event.targetId}`,
      ownerRole: '平台管理员',
      retryable: false,
      severity: 'critical' as const,
      source: 'backend_resource' as const,
      reason: event.summary,
    }));
  const backendResourceReceiptSignals = backendResourceMutationReceipts
    .filter((receipt) => receipt.status === 'partial' || receipt.status === 'failed')
    .map((receipt) => {
      const firstFailedStep = receipt.steps.find((step) => step.status === 'failed');
      const firstFailedStepLabel = firstFailedStep
        ? `；首个失败步骤 ${firstFailedStep.id}（${firstFailedStep.tableName}:${firstFailedStep.resourceId ?? 'unknown'}）- ${
            firstFailedStep.errorMessage ?? '未知错误'
          }`
        : '';

      return {
        id: receipt.id,
        label: `${receipt.operation} · ${receipt.status}`,
        affectedObjectLabel: firstFailedStep
          ? `${firstFailedStep.tableName}:${firstFailedStep.resourceId ?? 'unknown'}`
          : receipt.operation,
        ownerRole: '平台管理员',
        retryable: receipt.status === 'failed' || receipt.status === 'partial',
        severity: receipt.status === 'failed' ? 'critical' as const : 'attention' as const,
        source: 'backend_resource' as const,
        reason: `失败 ${receipt.failedCount}，跳过 ${receipt.skippedCount}${firstFailedStepLabel}`,
      };
    });
  const knowledgePlatformSignals = knowledgeInteractions
    .filter((interaction) => interaction.status === 'failed')
    .map((interaction) => ({
      id: interaction.id,
      label: 'knowledge platform · failed',
      affectedObjectLabel:
        (interaction.opportunityId ? opportunityLabels.get(interaction.opportunityId) : undefined) ??
        interaction.knowledgeBaseRef ??
        interaction.id,
      ownerRole: '知识库联络人',
      retryable: true,
      severity: 'critical' as const,
      source: 'knowledge_platform' as const,
      reason: interaction.summary,
    }));
  const staleKnowledgePlatformSignals = knowledgeInteractions
    .filter(
      (interaction) =>
        ['received', 'proposed'].includes(interaction.status) &&
        Date.parse(interaction.updatedAt) <= Date.parse(now) - 24 * 60 * 60 * 1000,
    )
    .map((interaction) => ({
      id: `stale-${interaction.id}`,
      label: 'knowledge platform · pending review overdue',
      affectedObjectLabel:
        (interaction.opportunityId ? opportunityLabels.get(interaction.opportunityId) : undefined) ??
        interaction.knowledgeBaseRef ??
        interaction.id,
      ownerRole: '频道管理员',
      retryable: false,
      severity: 'critical' as const,
      source: 'knowledge_platform' as const,
      reason: `知识回调超过 24 小时未完成审批：${interaction.summary}`,
    }));
  const restrictedInnovationSignals = signals
    .filter(
      (signal) =>
        signal.sensitivity === 'restricted' &&
        signal.heat >= 80 &&
        signal.recommendedAction === 'request_human_review',
    )
    .map((signal) => ({
      id: signal.id,
      label: `restricted signal · ${signal.recommendedAction}`,
      affectedObjectLabel: signal.title,
      ownerRole: '频道管理员',
      retryable: false,
      severity: 'critical' as const,
      source: 'innovation_signal' as const,
      reason: signal.title,
    }));

  return [
    ...outboxSignals,
    ...connectorSignals,
    ...projectStatusSignals,
    ...overdueProjectStatusSignals,
    ...agentSignals,
    ...backendResourceSignals,
    ...backendResourceReceiptSignals,
    ...knowledgePlatformSignals,
    ...staleKnowledgePlatformSignals,
    ...restrictedInnovationSignals,
  ].slice(0, 8);
};
