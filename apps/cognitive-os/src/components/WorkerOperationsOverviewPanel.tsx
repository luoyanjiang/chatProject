import { Gauge, RefreshCw } from 'lucide-react';

import { PanelHeader } from './commonUi';
import type { CognitiveOsApiMode } from '../domain/backendApi';
import type { WorkerOperationsOverview, WorkflowRunOperatorAction } from '../domain/workerOperations';

const workflowOperatorActionLabel: Record<WorkflowRunOperatorAction, string> = {
  collect_user_input: '等待用户输入',
  inspect_failure: '检查失败原因',
  monitor: '观察运行',
  none: '无需处理',
  record_external_receipt: '等待外部回执',
  retry_run: '可重试',
};

export function WorkerOperationsOverviewPanel({
  apiMode,
  operationsOverview,
  onRunBackendWorkerCycle,
}: {
  apiMode: CognitiveOsApiMode;
  operationsOverview: WorkerOperationsOverview;
  onRunBackendWorkerCycle: () => void;
}) {
  const workerAttentionRows = [
    {
      detail: '检查 worker 心跳和 lease；死信项先在 Outbox 面板重放或标记。',
      label: 'Outbox Worker',
      meta: `过期 ${operationsOverview.workflowWorkerDeployment.staleWorkerCount} · 异常批次 ${operationsOverview.workflowWorkerDeployment.failedRunCount} · 死信 ${operationsOverview.workflowWorkerDeployment.deadLetterCount} · 到期重试 ${operationsOverview.workflowWorkerDeployment.retryCount}`,
      visible:
        operationsOverview.workflowWorkerDeployment.staleWorkerCount > 0 ||
        operationsOverview.workflowWorkerDeployment.failedRunCount > 0 ||
        operationsOverview.workflowWorkerDeployment.deadLetterCount > 0 ||
        operationsOverview.workflowWorkerDeployment.retryCount > 0,
    },
    {
      detail: '确认连接器权限、字段映射和目标系统回执后再重放。',
      label: 'Connector Worker',
      meta: `过期 ${operationsOverview.connectorWorkerDeployment.staleWorkerCount} · 异常批次 ${operationsOverview.connectorWorkerDeployment.failedRunCount} · 死信 ${operationsOverview.connectorWorkerDeployment.deadLetterCount} · 重试安排 ${operationsOverview.connectorWorkerDeployment.retryScheduledCount}`,
      visible:
        operationsOverview.connectorWorkerDeployment.staleWorkerCount > 0 ||
        operationsOverview.connectorWorkerDeployment.failedRunCount > 0 ||
        operationsOverview.connectorWorkerDeployment.deadLetterCount > 0 ||
        operationsOverview.connectorWorkerDeployment.retryScheduledCount > 0,
    },
  ].filter((row) => row.visible);

  return (
    <div className="panel wide">
      <PanelHeader
        icon={Gauge}
        title="后台运营总览"
        detail={apiMode.mode === 'backend' ? `后端 workspace ${apiMode.workspaceId}` : '本地模拟 workspace'}
      />
      <div className="worker-command-bar">
        <div className={`worker-health ${operationsOverview.health}`}>
          <strong>
            {operationsOverview.health === 'healthy'
              ? 'Healthy'
              : operationsOverview.health === 'attention'
                ? 'Attention'
                : 'Critical'}
          </strong>
          <span>
            待执行 {operationsOverview.pendingAutomationCount} · 到期重试 {operationsOverview.dueRetryCount} · 死信 {operationsOverview.deadLetterCount}
          </span>
        </div>
        <button className="primary-action" onClick={onRunBackendWorkerCycle} type="button">
          运行 Backend Cycle
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>
      {workerAttentionRows.length > 0 && (
        <details className="worker-attention-queue" open>
          <summary>
            <span>Worker 异常队列</span>
            <strong>{workerAttentionRows.length} 项需关注</strong>
          </summary>
          <div className="worker-attention-list" role="list" aria-label="Worker 异常队列">
            {workerAttentionRows.map((row) => (
              <article className="worker-attention-row" key={row.label} role="listitem">
                <div>
                  <strong>{row.label}</strong>
                  <span>{row.meta}</span>
                </div>
                <p>{row.detail}</p>
              </article>
            ))}
          </div>
        </details>
      )}
      <div className="connector-job-summary worker-summary">
        <div>
          <span>待执行</span>
          <strong>{operationsOverview.pendingAutomationCount}</strong>
        </div>
        <div>
          <span>到期重试</span>
          <strong>{operationsOverview.dueRetryCount}</strong>
        </div>
        <div>
          <span>死信</span>
          <strong>{operationsOverview.deadLetterCount}</strong>
        </div>
        <div>
          <span>人工介入</span>
          <strong>{operationsOverview.manualInterventionCount}</strong>
        </div>
        <div>
          <span>下次重试</span>
          <strong>{operationsOverview.nextRetryAt ?? '无'}</strong>
        </div>
        <div>
          <span>最近 Cycle</span>
          <strong>{operationsOverview.latestBackendCycle?.outboxProcessedCount ?? 0}+{operationsOverview.latestBackendCycle?.connectorProcessedCount ?? 0}</strong>
        </div>
        <div>
          <span>Outbox 队列深度</span>
          <strong>{operationsOverview.workflowWorkerDeployment.queueDepth}</strong>
        </div>
        <div>
          <span>最新 Worker</span>
          <strong>{operationsOverview.workflowWorkerDeployment.latestWorkerId ?? '无'}</strong>
        </div>
        <div>
          <span>Worker 心跳</span>
          <strong>{operationsOverview.workflowWorkerDeployment.latestHeartbeatAt ?? '无'}</strong>
        </div>
        <div>
          <span>过期 Worker</span>
          <strong>{operationsOverview.workflowWorkerDeployment.staleWorkerCount}</strong>
        </div>
        <div>
          <span>活跃 Lease</span>
          <strong>{operationsOverview.workflowWorkerDeployment.activeLeaseCount}</strong>
        </div>
        <div>
          <span>Outbox 异常批次</span>
          <strong>{operationsOverview.workflowWorkerDeployment.failedRunCount}</strong>
        </div>
        <div>
          <span>本轮重试安排</span>
          <strong>{operationsOverview.workflowWorkerDeployment.retryScheduledCount}</strong>
        </div>
        <div>
          <span>Connector Worker</span>
          <strong>{operationsOverview.connectorWorkerDeployment.latestWorkerId ?? '无'}</strong>
        </div>
        <div>
          <span>Connector Lease</span>
          <strong>{operationsOverview.connectorWorkerDeployment.activeLeaseCount}</strong>
        </div>
        <div>
          <span>Connector 异常批次</span>
          <strong>{operationsOverview.connectorWorkerDeployment.failedRunCount}</strong>
        </div>
        <div>
          <span>Connector 重试安排</span>
          <strong>{operationsOverview.connectorWorkerDeployment.retryScheduledCount}</strong>
        </div>
      </div>
      <div className="connector-job-summary worker-summary validation-action-summary">
        <div>
          <span>Workflow Runs</span>
          <strong>总数 {operationsOverview.workflowRunSummary.total}</strong>
        </div>
        <div>
          <span>运行中</span>
          <strong>{operationsOverview.workflowRunSummary.byStatus.in_progress}</strong>
        </div>
        <div>
          <span>等待人工</span>
          <strong>{operationsOverview.workflowRunSummary.byStatus.awaiting_user_action}</strong>
        </div>
        <div>
          <span>等待回执</span>
          <strong>{operationsOverview.workflowRunSummary.waitingExternalReceipt}</strong>
        </div>
        <div>
          <span>失败</span>
          <strong>{operationsOverview.workflowRunSummary.byStatus.workflow_error}</strong>
        </div>
        <div>
          <span>可重试</span>
          <strong>{operationsOverview.workflowRunSummary.retryable}</strong>
        </div>
      </div>
      {operationsOverview.workflowRunSummary.attentionRuns.length > 0 && (
        <div className="failure-signal-list">
          {operationsOverview.workflowRunSummary.attentionRuns.slice(0, 4).map((run) => (
            <article className="failure-signal-card" key={run.id}>
              <div>
                <strong>{run.title}</strong>
                <span>
                  {run.status} · {workflowOperatorActionLabel[run.nextOperatorAction]} · {run.startedAt}
                </span>
              </div>
              <p>{run.failureReason ?? `${run.waitingStepCount} 个步骤等待处理`}</p>
            </article>
          ))}
        </div>
      )}
      <div className="connector-job-summary worker-summary validation-action-summary">
        <div>
          <span>验证实验行动</span>
          <strong>总数 {operationsOverview.validationExperimentSummary.total}</strong>
        </div>
        <div>
          <span>待处理</span>
          <strong>待处理 {operationsOverview.validationExperimentSummary.suggested}</strong>
        </div>
        <div>
          <span>待审批</span>
          <strong>{operationsOverview.validationExperimentSummary.needsHuman}</strong>
        </div>
        <div>
          <span>运行中</span>
          <strong>{operationsOverview.validationExperimentSummary.running}</strong>
        </div>
        <div>
          <span>阻塞</span>
          <strong>阻塞 {operationsOverview.validationExperimentSummary.blocked}</strong>
        </div>
        <div>
          <span>完成</span>
          <strong>{operationsOverview.validationExperimentSummary.completed}</strong>
        </div>
      </div>
      <div className="connector-job-summary worker-summary validation-action-summary">
        <div>
          <span>Playbook 调研行动</span>
          <strong>调研总数 {operationsOverview.researchPlaybookTaskSummary.total}</strong>
        </div>
        <div>
          <span>调研待处理</span>
          <strong>调研待处理 {operationsOverview.researchPlaybookTaskSummary.suggested}</strong>
        </div>
        <div>
          <span>待审批</span>
          <strong>{operationsOverview.researchPlaybookTaskSummary.needsHuman}</strong>
        </div>
        <div>
          <span>运行中</span>
          <strong>{operationsOverview.researchPlaybookTaskSummary.running}</strong>
        </div>
        <div>
          <span>阻塞</span>
          <strong>阻塞 {operationsOverview.researchPlaybookTaskSummary.blocked}</strong>
        </div>
        <div>
          <span>完成</span>
          <strong>调研完成 {operationsOverview.researchPlaybookTaskSummary.completed}</strong>
        </div>
      </div>
    </div>
  );
}
