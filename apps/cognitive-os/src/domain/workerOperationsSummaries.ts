import type { BackendResourceMutationBatchReceipt } from './backendResourceMutations';
import type {
  ActionItem,
  AgentRuntimeRun,
  AgentTraceProjection,
  ChannelWorkflowRun,
  ChannelWorkflowRunStatus,
  ConnectorRemediationRecord,
  KnowledgeInteractionRecord,
  Opportunity,
  Signal,
} from './types';
import type {
  ActionOperationsSummary,
  AgentRuntimeOperationsSummary,
  ConnectorRemediationOperationsSummary,
  InnovationOperationsSummary,
  ResourceMutationAuditTrailEntry,
  ResourceMutationOperationsSummary,
  WorkflowRunOperationsEntry,
  WorkflowRunOperationsSummary,
} from './workerOperations';

export const summarizeAgentRuntimeRuns = (runs: AgentRuntimeRun[]): AgentRuntimeOperationsSummary => {
  const latestRun = [...runs].sort((left, right) =>
    (right.completedAt ?? right.startedAt).localeCompare(left.completedAt ?? left.startedAt),
  )[0];

  return {
    total: runs.length,
    succeeded: runs.filter((run) => run.status === 'succeeded').length,
    failed: runs.filter((run) => run.status === 'failed').length,
    blocked: runs.filter((run) => run.status === 'blocked').length,
    running: runs.filter((run) => run.status === 'running' || run.status === 'queued').length,
    latestRunId: latestRun?.id,
  };
};

const workflowRunStatuses: ChannelWorkflowRunStatus[] = [
  'complete',
  'in_progress',
  'workflow_error',
  'canceled',
  'awaiting_user_action',
];

const sortWorkflowRunsByStartedAt = (runs: ChannelWorkflowRun[]) =>
  [...runs].sort((left, right) => right.startedAt.localeCompare(left.startedAt));

const buildWorkflowRunOperationsEntry = (run: ChannelWorkflowRun): WorkflowRunOperationsEntry => {
  const waitingStepCount = run.stepResults.filter((step) =>
    ['awaiting_user_action', 'blocked', 'waiting_external_receipt'].includes(step.status),
  ).length;
  const failedStepCount = run.stepResults.filter((step) => step.status === 'workflow_error').length;
  const hasWaitingExternalReceipt = run.stepResults.some((step) => step.status === 'waiting_external_receipt');
  const hasUserActionStep = run.stepResults.some((step) =>
    ['awaiting_user_action', 'blocked'].includes(step.status),
  );
  const nextOperatorAction: WorkflowRunOperationsEntry['nextOperatorAction'] =
    run.status === 'workflow_error'
      ? run.retryAvailable
        ? 'retry_run'
        : 'inspect_failure'
      : run.status === 'awaiting_user_action' || hasUserActionStep
        ? 'collect_user_input'
        : hasWaitingExternalReceipt
          ? 'record_external_receipt'
          : run.status === 'in_progress'
            ? 'monitor'
            : 'none';

  return {
    id: run.id,
    channelId: run.channelId,
    completedAt: run.completedAt,
    draftId: run.draftId,
    failedStepCount,
    failureReason: run.failureReason,
    nextOperatorAction,
    retryAvailable: run.retryAvailable,
    retryCount: run.retryCount,
    sourceRefs: run.sourceRefs,
    startedAt: run.startedAt,
    status: run.status,
    title: run.title,
    trigger: run.trigger,
    waitingStepCount,
  };
};

export const summarizeChannelWorkflowRuns = (runs: ChannelWorkflowRun[]): WorkflowRunOperationsSummary => {
  const byStatus = Object.fromEntries(workflowRunStatuses.map((status) => [status, 0])) as Record<
    ChannelWorkflowRunStatus,
    number
  >;

  runs.forEach((run) => {
    byStatus[run.status] += 1;
  });

  const entries = sortWorkflowRunsByStartedAt(runs).map(buildWorkflowRunOperationsEntry);
  const attentionRuns = entries.filter((entry) =>
    ['collect_user_input', 'inspect_failure', 'record_external_receipt', 'retry_run'].includes(
      entry.nextOperatorAction,
    ),
  );

  return {
    attentionRuns: attentionRuns.slice(0, 8),
    byStatus,
    operatorAttentionCount: attentionRuns.length,
    recentRuns: entries.slice(0, 8),
    retryable: runs.filter((run) => run.retryAvailable).length,
    total: runs.length,
    waitingExternalReceipt: runs.filter((run) =>
      run.stepResults.some((step) => step.status === 'waiting_external_receipt'),
    ).length,
  };
};

const sortConnectorRemediationRecords = (records: ConnectorRemediationRecord[]) =>
  [...records].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));

export const summarizeConnectorRemediationRecords = (
  records: ConnectorRemediationRecord[],
): ConnectorRemediationOperationsSummary => {
  const byStatus: ConnectorRemediationOperationsSummary['byStatus'] = {
    replayed: 0,
    resolved: 0,
    started: 0,
  };
  const byKind: ConnectorRemediationOperationsSummary['byKind'] = {};
  const byTargetSystem: ConnectorRemediationOperationsSummary['byTargetSystem'] = {};

  records.forEach((record) => {
    byStatus[record.status] += 1;
    byKind[record.remediationKind] = (byKind[record.remediationKind] ?? 0) + 1;
    byTargetSystem[record.targetSystem] = (byTargetSystem[record.targetSystem] ?? 0) + 1;
  });

  const sortedRecords = sortConnectorRemediationRecords(records);
  const recentRecords = sortedRecords.slice(0, 6);
  const unresolvedRecords = sortedRecords.filter((record) => record.status === 'started').slice(0, 6);

  return {
    byKind,
    byStatus,
    byTargetSystem,
    recentRecords,
    replayQueuedCount: records.filter((record) => record.replayTriggered && record.replayJobStatus === 'queued').length,
    replayTriggeredCount: records.filter((record) => record.replayTriggered).length,
    total: records.length,
    unresolvedCount: records.filter((record) => record.status === 'started').length,
    unresolvedRecords,
  };
};

export const sortResourceMutationReceipts = (receipts: BackendResourceMutationBatchReceipt[]) =>
  [...receipts].sort((left, right) => right.completedAt.localeCompare(left.completedAt));

export const summarizeResourceMutationReceipts = (
  receipts: BackendResourceMutationBatchReceipt[],
): ResourceMutationOperationsSummary => {
  const latestReceipt = sortResourceMutationReceipts(receipts)[0];

  return {
    total: receipts.length,
    succeeded: receipts.filter((receipt) => receipt.status === 'succeeded').length,
    partial: receipts.filter((receipt) => receipt.status === 'partial').length,
    failed: receipts.filter((receipt) => receipt.status === 'failed').length,
    idempotentReplays: receipts.reduce((sum, receipt) => sum + (receipt.replayCount ?? 0), 0),
    latestReceiptId: latestReceipt?.id,
  };
};

export const summarizeActionsByOriginType = (
  actions: ActionItem[],
  originType: NonNullable<ActionItem['origin']>['type'],
): ActionOperationsSummary => {
  const filteredActions = actions.filter((action) => action.origin?.type === originType);

  return {
    total: filteredActions.length,
    suggested: filteredActions.filter((action) => action.status === 'Suggested').length,
    needsHuman: filteredActions.filter((action) => action.status === 'NeedsHuman').length,
    running: filteredActions.filter((action) => action.status === 'Approved' || action.status === 'Running').length,
    blocked: filteredActions.filter((action) => action.status === 'Blocked').length,
    completed: filteredActions.filter((action) => action.status === 'Completed').length,
  };
};

const formatResourceMutationStep = (
  step: BackendResourceMutationBatchReceipt['steps'][number] | undefined,
) =>
  step
    ? `${step.id} · ${step.tableName}:${step.resourceId ?? 'unknown'}${step.errorMessage ? ` · ${step.errorMessage}` : ''}`
    : undefined;

export const buildResourceMutationAuditTrail = (
  receipts: BackendResourceMutationBatchReceipt[],
): ResourceMutationAuditTrailEntry[] =>
  sortResourceMutationReceipts(receipts)
    .slice(0, 6)
    .map((receipt) => {
      const affectedTables = [...new Set(receipt.steps.map((step) => step.tableName))];
      const affectedResources = receipt.steps.map(
        (step) => `${step.tableName}:${step.resourceId ?? step.id}`,
      );
      const failedStep = receipt.steps.find((step) => step.status === 'failed');
      const replayCount = receipt.replayCount ?? 0;

      return {
        id: receipt.id,
        operation: receipt.operation,
        status: receipt.status,
        completedAt: receipt.completedAt,
        health: receipt.status === 'succeeded' ? 'healthy' : 'critical',
        affectedTables,
        affectedResources,
        affectedResourceCount: receipt.steps.length,
        succeededCount: receipt.succeededCount,
        failedCount: receipt.failedCount,
        skippedCount: receipt.skippedCount,
        replayCount,
        replayLabel:
          replayCount > 0
            ? `重复命中 ${replayCount} 次${receipt.lastReplayBatchId ? `，最近 ${receipt.lastReplayBatchId}` : ''}`
            : '无重复命中',
        failedStepLabel: formatResourceMutationStep(failedStep),
        skippedStepIds: receipt.steps.filter((step) => step.status === 'skipped').map((step) => step.id),
        idempotencyKey: receipt.idempotencyKey,
      };
    });



export const buildInnovationSummary = ({
  agentTraceProjection,
  knowledgeInteractions,
  opportunities,
  signals,
}: {
  agentTraceProjection?: AgentTraceProjection;
  knowledgeInteractions: KnowledgeInteractionRecord[];
  opportunities: Opportunity[];
  signals: Signal[];
}): InnovationOperationsSummary => ({
  signals: {
    total: signals.length,
    restricted: signals.filter((signal) => signal.sensitivity === 'restricted').length,
    highHeat: signals.filter((signal) => signal.heat >= 80).length,
    pendingHumanReview: signals.filter((signal) => signal.recommendedAction === 'request_human_review').length,
  },
  opportunities: {
    total: opportunities.length,
    readyForProject: opportunities.filter((opportunity) => opportunity.status === 'ready_for_project').length,
    inProject: opportunities.filter((opportunity) => opportunity.status === 'in_project').length,
    reviewing: opportunities.filter((opportunity) => opportunity.status === 'reviewing').length,
    archivedOrDismissed: opportunities.filter((opportunity) =>
      ['archived', 'dismissed'].includes(opportunity.status),
    ).length,
  },
  knowledgeInteractions: {
    total: knowledgeInteractions.length,
    failed: knowledgeInteractions.filter((interaction) => interaction.status === 'failed').length,
    pending: knowledgeInteractions.filter((interaction) => ['received', 'proposed'].includes(interaction.status)).length,
    synced: knowledgeInteractions.filter((interaction) => interaction.status === 'synced').length,
  },
  agentTraces: {
    total: agentTraceProjection?.total ?? 0,
    highRisk: agentTraceProjection?.highRiskCount ?? 0,
    approvalRequired: agentTraceProjection?.approvalRequiredCount ?? 0,
  },
});
