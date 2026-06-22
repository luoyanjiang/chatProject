import type { AuditEvent, ConnectorWorkerRun, ProjectManagementConnectorJob } from './types';
import type { WorkerOperationsOverview } from './workerOperations';

export interface WorkerOperationsPrometheusMetricsInput {
  auditEvents?: AuditEvent[];
  connectorJobs?: ProjectManagementConnectorJob[];
  connectorWorkerRuns?: ConnectorWorkerRun[];
  overview: WorkerOperationsOverview;
  tenantId?: string;
  workspaceId: string;
}

const outboxStatuses = ['queued', 'running', 'succeeded', 'failed', 'blocked', 'dead_letter'] as const;
const connectorRemediationStatuses = ['started', 'resolved', 'replayed'] as const;

const escapeLabelValue = (value: string) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');

const labels = (values: Record<string, string>) =>
  `{${Object.entries(values)
    .map(([key, value]) => `${key}="${escapeLabelValue(value)}"`)
    .join(',')}}`;

const metricLine = (name: string, labelValues: Record<string, string>, value: number) =>
  `${name}${labels(labelValues)} ${Number.isFinite(value) ? value : 0}`;

const isoTimestampSeconds = (value: string | undefined) =>
  value ? Math.trunc(Date.parse(value) / 1000) : 0;

const countConnectorJobs = (connectorJobs: ProjectManagementConnectorJob[]) => {
  const counts = new Map<string, { status: ProjectManagementConnectorJob['status']; targetSystem: string; value: number }>();

  for (const job of connectorJobs) {
    const key = `${job.targetSystem}:${job.status}`;
    const existing = counts.get(key);
    counts.set(key, {
      status: job.status,
      targetSystem: job.targetSystem,
      value: (existing?.value ?? 0) + 1,
    });
  }

  return [...counts.values()].sort((left, right) =>
    `${left.targetSystem}:${left.status}`.localeCompare(`${right.targetSystem}:${right.status}`),
  );
};

export function buildWorkerOperationsPrometheusMetrics({
  auditEvents = [],
  connectorJobs = [],
  overview,
  tenantId = 'default',
  workspaceId,
}: WorkerOperationsPrometheusMetricsInput): string {
  const baseLabels = {
    tenant_id: tenantId,
    workspace_id: workspaceId,
  };
  const authorizationDeniedCount = auditEvents.filter((event) => event.action === 'enterprise.permission_denied').length;
  const lines: string[] = [
    '# HELP cognitive_os_worker_health Worker operations health state, one-hot encoded by health label.',
    '# TYPE cognitive_os_worker_health gauge',
    ...(['healthy', 'attention', 'critical'] as const).map((health) =>
      metricLine('cognitive_os_worker_health', { ...baseLabels, health }, overview.health === health ? 1 : 0),
    ),
    '# HELP cognitive_os_workflow_outbox_items Workflow outbox item count by status.',
    '# TYPE cognitive_os_workflow_outbox_items gauge',
    ...outboxStatuses.map((status) =>
      metricLine('cognitive_os_workflow_outbox_items', {
        ...baseLabels,
        status,
      }, overview.outboxSummary[status === 'dead_letter' ? 'deadLetter' : status]),
    ),
    '# HELP cognitive_os_workflow_outbox_retry_due Workflow outbox items whose retry time is due.',
    '# TYPE cognitive_os_workflow_outbox_retry_due gauge',
    metricLine('cognitive_os_workflow_outbox_retry_due', baseLabels, overview.workflowWorkerDeployment.retryCount),
    '# HELP cognitive_os_workflow_outbox_dead_letters Workflow outbox dead-letter count.',
    '# TYPE cognitive_os_workflow_outbox_dead_letters gauge',
    metricLine('cognitive_os_workflow_outbox_dead_letters', baseLabels, overview.workflowWorkerDeployment.deadLetterCount),
    '# HELP cognitive_os_worker_stale_count Workflow worker runs with stale heartbeat.',
    '# TYPE cognitive_os_worker_stale_count gauge',
    metricLine('cognitive_os_worker_stale_count', baseLabels, overview.workflowWorkerDeployment.staleWorkerCount),
    '# HELP cognitive_os_worker_active_leases Active workflow worker leases.',
    '# TYPE cognitive_os_worker_active_leases gauge',
    metricLine('cognitive_os_worker_active_leases', baseLabels, overview.workflowWorkerDeployment.activeLeaseCount),
    '# HELP cognitive_os_workflow_worker_failed_runs Workflow worker runs completed with failures, blocked items, or dead letters.',
    '# TYPE cognitive_os_workflow_worker_failed_runs gauge',
    metricLine('cognitive_os_workflow_worker_failed_runs', baseLabels, overview.workflowWorkerDeployment.failedRunCount),
    '# HELP cognitive_os_workflow_worker_retry_scheduled Workflow worker items scheduled for retry by recent run facts.',
    '# TYPE cognitive_os_workflow_worker_retry_scheduled gauge',
    metricLine('cognitive_os_workflow_worker_retry_scheduled', baseLabels, overview.workflowWorkerDeployment.retryScheduledCount),
    '# HELP cognitive_os_workflow_worker_latest_queue_depth Queue depth reported by the latest workflow worker run.',
    '# TYPE cognitive_os_workflow_worker_latest_queue_depth gauge',
    metricLine('cognitive_os_workflow_worker_latest_queue_depth', baseLabels, overview.latestOutboxRun?.queueDepthAtEnd ?? 0),
    '# HELP cognitive_os_approval_queue_depth Human approval queue depth.',
    '# TYPE cognitive_os_approval_queue_depth gauge',
    metricLine('cognitive_os_approval_queue_depth', baseLabels, overview.approvalQueue.length),
    '# HELP cognitive_os_connector_jobs Project management connector job count by target system and status.',
    '# TYPE cognitive_os_connector_jobs gauge',
    ...countConnectorJobs(connectorJobs).map((entry) =>
      metricLine(
        'cognitive_os_connector_jobs',
        {
          ...baseLabels,
          target_system: entry.targetSystem,
          status: entry.status,
        },
        entry.value,
      ),
    ),
    '# HELP cognitive_os_connector_job_dead_letters Project management connector jobs in dead-letter state.',
    '# TYPE cognitive_os_connector_job_dead_letters gauge',
    metricLine('cognitive_os_connector_job_dead_letters', baseLabels, overview.connectorSummary.deadLetter),
    '# HELP cognitive_os_connector_remediation_records Connector remediation record count by status.',
    '# TYPE cognitive_os_connector_remediation_records gauge',
    ...connectorRemediationStatuses.map((status) =>
      metricLine(
        'cognitive_os_connector_remediation_records',
        {
          ...baseLabels,
          status,
        },
        overview.connectorRemediationSummary.byStatus[status],
      ),
    ),
    '# HELP cognitive_os_connector_remediation_unresolved Connector remediation records still awaiting operator resolution.',
    '# TYPE cognitive_os_connector_remediation_unresolved gauge',
    metricLine(
      'cognitive_os_connector_remediation_unresolved',
      baseLabels,
      overview.connectorRemediationSummary.unresolvedCount,
    ),
    '# HELP cognitive_os_connector_worker_active_leases Active connector worker leases.',
    '# TYPE cognitive_os_connector_worker_active_leases gauge',
    metricLine('cognitive_os_connector_worker_active_leases', baseLabels, overview.connectorWorkerDeployment.activeLeaseCount),
    '# HELP cognitive_os_connector_worker_failed_runs Connector worker runs completed with failures, blocked jobs, or dead letters.',
    '# TYPE cognitive_os_connector_worker_failed_runs gauge',
    metricLine('cognitive_os_connector_worker_failed_runs', baseLabels, overview.connectorWorkerDeployment.failedRunCount),
    '# HELP cognitive_os_connector_worker_stale_count Connector worker runs with stale heartbeat.',
    '# TYPE cognitive_os_connector_worker_stale_count gauge',
    metricLine('cognitive_os_connector_worker_stale_count', baseLabels, overview.connectorWorkerDeployment.staleWorkerCount),
    '# HELP cognitive_os_project_status_polling_runs Jira project status polling run count observed by worker operations.',
    '# TYPE cognitive_os_project_status_polling_runs gauge',
    metricLine('cognitive_os_project_status_polling_runs', baseLabels, overview.projectStatusSummary.pollingRuns),
    '# HELP cognitive_os_project_status_polling_failures Jira project status polling runs with failed callback relays.',
    '# TYPE cognitive_os_project_status_polling_failures gauge',
    metricLine('cognitive_os_project_status_polling_failures', baseLabels, overview.projectStatusSummary.pollingFailures),
    '# HELP cognitive_os_project_status_latest_polling_run_timestamp_seconds Unix timestamp of the latest Jira project status polling run.',
    '# TYPE cognitive_os_project_status_latest_polling_run_timestamp_seconds gauge',
    metricLine(
      'cognitive_os_project_status_latest_polling_run_timestamp_seconds',
      baseLabels,
      isoTimestampSeconds(overview.projectStatusSummary.latestPollingRunAt),
    ),
    '# HELP cognitive_os_nexaos_agenthub_operations AgentHub integration operations count by status.',
    '# TYPE cognitive_os_nexaos_agenthub_operations gauge',
    metricLine('cognitive_os_nexaos_agenthub_operations', { ...baseLabels, status: 'queued' }, overview.nexaosIntegrationSummary.agentHub.outboundQueued),
    metricLine(
      'cognitive_os_nexaos_agenthub_operations',
      { ...baseLabels, status: 'retrying' },
      overview.nexaosIntegrationSummary.agentHub.outboundRetrying,
    ),
    metricLine(
      'cognitive_os_nexaos_agenthub_operations',
      { ...baseLabels, status: 'dead_letter' },
      overview.nexaosIntegrationSummary.agentHub.outboundDeadLetter,
    ),
    metricLine(
      'cognitive_os_nexaos_agenthub_operations',
      { ...baseLabels, status: 'succeeded' },
      overview.nexaosIntegrationSummary.agentHub.outboundSucceeded,
    ),
    metricLine(
      'cognitive_os_nexaos_agenthub_operations',
      { ...baseLabels, status: 'failed' },
      overview.nexaosIntegrationSummary.agentHub.outboundFailed,
    ),
    metricLine(
      'cognitive_os_nexaos_agenthub_operations',
      { ...baseLabels, status: 'hitl_pending' },
      overview.nexaosIntegrationSummary.agentHub.hitlPending,
    ),
    metricLine(
      'cognitive_os_nexaos_agenthub_operations',
      { ...baseLabels, status: 'hitl_submitted' },
      overview.nexaosIntegrationSummary.agentHub.hitlSubmitted,
    ),
    '# HELP cognitive_os_nexaos_ontocore_operations OntoCore integration operations count by kind.',
    '# TYPE cognitive_os_nexaos_ontocore_operations gauge',
    metricLine(
      'cognitive_os_nexaos_ontocore_operations',
      { ...baseLabels, kind: 'callbacks_received' },
      overview.nexaosIntegrationSummary.ontocore.callbacksReceived,
    ),
    metricLine(
      'cognitive_os_nexaos_ontocore_operations',
      { ...baseLabels, kind: 'callback_replays' },
      overview.nexaosIntegrationSummary.ontocore.callbackReplays,
    ),
    metricLine(
      'cognitive_os_nexaos_ontocore_operations',
      { ...baseLabels, kind: 'review_cards' },
      overview.nexaosIntegrationSummary.ontocore.reviewCards,
    ),
    '# HELP cognitive_os_nexaos_ontocore_fanout OntoCore callback fan-out count by target and status.',
    '# TYPE cognitive_os_nexaos_ontocore_fanout gauge',
    ...(['slack', 'jira'] as const).flatMap((target) =>
      (['succeeded', 'failed', 'skipped'] as const).map((status) =>
        metricLine(
          'cognitive_os_nexaos_ontocore_fanout',
          { ...baseLabels, target, status },
          overview.nexaosIntegrationSummary.ontocore.fanout[target][status],
        ),
      ),
    ),
    '# HELP cognitive_os_failure_signals Worker operations failure signal count.',
    '# TYPE cognitive_os_failure_signals gauge',
    metricLine('cognitive_os_failure_signals', baseLabels, overview.failureSignals.length),
    '# HELP cognitive_os_authorization_denied_total Enterprise authorization denied audit event count.',
    '# TYPE cognitive_os_authorization_denied_total counter',
    metricLine('cognitive_os_authorization_denied_total', baseLabels, authorizationDeniedCount),
  ];

  return `${lines.join('\n')}\n`;
}
