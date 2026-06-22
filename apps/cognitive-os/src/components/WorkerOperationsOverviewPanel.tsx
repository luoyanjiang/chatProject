import { useState } from 'react';
import { ArrowDownToLine, Gauge, RefreshCw, X } from 'lucide-react';

import { PanelHeader, StructuredList } from './commonUi';
import type { AuditExportIntegrationFilter } from '../domain/auditExportFilters';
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

export type WorkerRemediationTarget = 'workflow' | 'connector';

type WorkerAttentionKind = WorkerRemediationTarget;
type WorkerAttentionDetailTab = 'evidence' | 'remediation';

interface WorkerAttentionTriggerItem {
  label: string;
  targetTab: WorkerAttentionDetailTab;
}

interface WorkerAttentionRow {
  actionLabel: string;
  detail: string;
  evidenceItems: Array<[string, string]>;
  kind: WorkerAttentionKind;
  label: string;
  meta: string;
  priority: number;
  remediationItems: string[];
  remediationStatusItems: Array<[string, string]>;
  signalItems?: string[];
  triggerItems?: WorkerAttentionTriggerItem[];
  visible: boolean;
}

export function WorkerOperationsOverviewPanel({
  apiMode,
  operationsOverview,
  onExportNexaosAudit,
  onOpenNexaosAuditEvent,
  onOpenRemediationTarget,
  onReplayWorkflowOutboxItem,
  onRunBackendWorkerCycle,
}: {
  apiMode: CognitiveOsApiMode;
  operationsOverview: WorkerOperationsOverview;
  onExportNexaosAudit: (integration: AuditExportIntegrationFilter) => void;
  onOpenNexaosAuditEvent: (auditEventId: string) => void;
  onOpenRemediationTarget: (target: WorkerRemediationTarget) => void;
  onReplayWorkflowOutboxItem: (itemId: string, reason: string) => void;
  onRunBackendWorkerCycle: () => void;
}) {
  const [selectedWorkerAttentionKind, setSelectedWorkerAttentionKind] = useState<WorkerAttentionKind | null>(null);
  const [workerAttentionDetailTab, setWorkerAttentionDetailTab] = useState<WorkerAttentionDetailTab>('evidence');
  const latestConnectorRemediation = operationsOverview.connectorRemediationSummary.recentRecords[0];
  const recentConnectorRemediationRecords = operationsOverview.connectorRemediationSummary.recentRecords.slice(0, 3);
  const nexaosIntegrationSummary = operationsOverview.nexaosIntegrationSummary;
  const nexaosIntegrationIssueCount =
    nexaosIntegrationSummary.agentHub.outboundDeadLetter +
    nexaosIntegrationSummary.agentHub.outboundFailed +
    nexaosIntegrationSummary.agentHub.hitlPending +
    nexaosIntegrationSummary.ontocore.fanout.slack.failed +
    nexaosIntegrationSummary.ontocore.fanout.jira.failed;
  const agentHubReplayOutboxItemId =
    nexaosIntegrationSummary.operatorTargets.agentHubDeadLetterOutboxItemId ??
    nexaosIntegrationSummary.operatorTargets.agentHubRetryOutboxItemId;
  const slackFanoutAuditEventId = nexaosIntegrationSummary.operatorTargets.slackFanoutAuditEventId;
  const jiraFanoutAuditEventId = nexaosIntegrationSummary.operatorTargets.jiraFanoutAuditEventId;
  const workerAttentionCandidates: WorkerAttentionRow[] = [
    {
      actionLabel: '定位 Workflow Outbox 处置面板',
      detail: '检查 worker 心跳和 lease；死信项先在 Outbox 面板重放或标记。',
      evidenceItems: [
        ['过期 Worker', String(operationsOverview.workflowWorkerDeployment.staleWorkerCount)],
        ['异常批次', String(operationsOverview.workflowWorkerDeployment.failedRunCount)],
        ['死信', String(operationsOverview.workflowWorkerDeployment.deadLetterCount)],
        ['到期重试', String(operationsOverview.workflowWorkerDeployment.retryCount)],
        ['最新心跳', operationsOverview.workflowWorkerDeployment.latestHeartbeatAt ?? '无'],
        ['活跃 Lease', String(operationsOverview.workflowWorkerDeployment.activeLeaseCount)],
        ['队列深度', String(operationsOverview.workflowWorkerDeployment.queueDepth)],
      ],
      kind: 'workflow',
      label: 'Outbox Worker',
      meta: `过期 ${operationsOverview.workflowWorkerDeployment.staleWorkerCount} · 异常批次 ${operationsOverview.workflowWorkerDeployment.failedRunCount} · 死信 ${operationsOverview.workflowWorkerDeployment.deadLetterCount} · 到期重试 ${operationsOverview.workflowWorkerDeployment.retryCount}`,
      priority:
        operationsOverview.workflowWorkerDeployment.deadLetterCount * 100 +
        operationsOverview.workflowWorkerDeployment.failedRunCount * 80 +
        operationsOverview.workflowWorkerDeployment.staleWorkerCount * 60 +
        operationsOverview.workflowWorkerDeployment.retryCount * 10,
      remediationItems: [
        '先检查 worker 进程和 Redis/Postgres 连接，再运行 Backend Cycle。',
        '死信项先在 Outbox 面板重放或标记，避免重复外部写入。',
        '如果 lease 持续过期，检查 worker 心跳和部署实例数量。',
      ],
      remediationStatusItems: [
        ['Outbox 死信', String(operationsOverview.outboxSummary.deadLetter)],
        ['Outbox 可重试', String(operationsOverview.outboxSummary.retryable)],
        ['阻塞', String(operationsOverview.outboxSummary.blocked)],
        ['最近批次', operationsOverview.latestOutboxRun?.id ?? '无'],
      ],
      triggerItems: [
        operationsOverview.workflowWorkerDeployment.deadLetterCount > 0
          ? {
              label: `死信 ${operationsOverview.workflowWorkerDeployment.deadLetterCount}`,
              targetTab: 'remediation',
            }
          : undefined,
        operationsOverview.workflowWorkerDeployment.failedRunCount > 0
          ? {
              label: `异常批次 ${operationsOverview.workflowWorkerDeployment.failedRunCount}`,
              targetTab: 'evidence',
            }
          : undefined,
        operationsOverview.workflowWorkerDeployment.staleWorkerCount > 0
          ? {
              label: `过期 Worker ${operationsOverview.workflowWorkerDeployment.staleWorkerCount}`,
              targetTab: 'evidence',
            }
          : undefined,
        operationsOverview.workflowWorkerDeployment.retryCount > 0
          ? {
              label: `到期重试 ${operationsOverview.workflowWorkerDeployment.retryCount}`,
              targetTab: 'remediation',
            }
          : undefined,
      ].filter((item): item is WorkerAttentionTriggerItem => Boolean(item)),
      visible:
        operationsOverview.workflowWorkerDeployment.staleWorkerCount > 0 ||
        operationsOverview.workflowWorkerDeployment.failedRunCount > 0 ||
        operationsOverview.workflowWorkerDeployment.deadLetterCount > 0 ||
        operationsOverview.workflowWorkerDeployment.retryCount > 0,
    },
    {
      actionLabel: '定位 Connector Dead-letter 处置面板',
      detail: '确认连接器权限、字段映射和目标系统回执后再重放。',
      evidenceItems: [
        ['过期 Worker', String(operationsOverview.connectorWorkerDeployment.staleWorkerCount)],
        ['异常批次', String(operationsOverview.connectorWorkerDeployment.failedRunCount)],
        ['死信', String(operationsOverview.connectorWorkerDeployment.deadLetterCount)],
        ['重试安排', String(operationsOverview.connectorWorkerDeployment.retryScheduledCount)],
        ['最新心跳', operationsOverview.connectorWorkerDeployment.latestHeartbeatAt ?? '无'],
        ['活跃 Lease', String(operationsOverview.connectorWorkerDeployment.activeLeaseCount)],
        ['队列深度', String(operationsOverview.connectorWorkerDeployment.queueDepth)],
      ],
      kind: 'connector',
      label: 'Connector Worker',
      meta: `过期 ${operationsOverview.connectorWorkerDeployment.staleWorkerCount} · 异常批次 ${operationsOverview.connectorWorkerDeployment.failedRunCount} · 死信 ${operationsOverview.connectorWorkerDeployment.deadLetterCount} · 重试安排 ${operationsOverview.connectorWorkerDeployment.retryScheduledCount}`,
      priority:
        operationsOverview.connectorWorkerDeployment.deadLetterCount * 100 +
        operationsOverview.connectorWorkerDeployment.failedRunCount * 80 +
        operationsOverview.connectorWorkerDeployment.staleWorkerCount * 60 +
        operationsOverview.connectorRemediationSummary.unresolvedCount * 50 +
        operationsOverview.connectorRemediationSummary.replayQueuedCount * 20 +
        operationsOverview.connectorWorkerDeployment.retryScheduledCount * 10 +
        operationsOverview.connectorWorkerDeployment.retryCount * 10,
      remediationItems: [
        '确认连接器配置、字段映射和目标系统权限，再从 Connector Jobs 面板重放。',
        '先核对外部 receipt，避免重复创建项目或 issue。',
        '重试安排堆积时优先查看目标系统限流和认证配置。',
      ],
      remediationStatusItems: [
        ['处置总数', String(operationsOverview.connectorRemediationSummary.total)],
        ['未解决', String(operationsOverview.connectorRemediationSummary.unresolvedCount)],
        ['重放排队', String(operationsOverview.connectorRemediationSummary.replayQueuedCount)],
        [
          '最近处置',
          latestConnectorRemediation
            ? `${latestConnectorRemediation.jobId} · ${latestConnectorRemediation.status}`
            : '无',
        ],
      ],
      signalItems: [
        operationsOverview.connectorRemediationSummary.unresolvedCount > 0
          ? `未解决处置 ${operationsOverview.connectorRemediationSummary.unresolvedCount}`
          : undefined,
        operationsOverview.connectorRemediationSummary.replayQueuedCount > 0
          ? `重放排队 ${operationsOverview.connectorRemediationSummary.replayQueuedCount}`
          : undefined,
      ].filter((item): item is string => Boolean(item)),
      triggerItems: [
        operationsOverview.connectorWorkerDeployment.deadLetterCount > 0
          ? {
              label: `死信 ${operationsOverview.connectorWorkerDeployment.deadLetterCount}`,
              targetTab: 'remediation',
            }
          : undefined,
        operationsOverview.connectorWorkerDeployment.failedRunCount > 0
          ? {
              label: `异常批次 ${operationsOverview.connectorWorkerDeployment.failedRunCount}`,
              targetTab: 'evidence',
            }
          : undefined,
        operationsOverview.connectorWorkerDeployment.staleWorkerCount > 0
          ? {
              label: `过期 Worker ${operationsOverview.connectorWorkerDeployment.staleWorkerCount}`,
              targetTab: 'evidence',
            }
          : undefined,
        operationsOverview.connectorWorkerDeployment.retryScheduledCount > 0
          ? {
              label: `重试安排 ${operationsOverview.connectorWorkerDeployment.retryScheduledCount}`,
              targetTab: 'remediation',
            }
          : undefined,
        operationsOverview.connectorRemediationSummary.unresolvedCount > 0
          ? {
              label: `未解决处置 ${operationsOverview.connectorRemediationSummary.unresolvedCount}`,
              targetTab: 'remediation',
            }
          : undefined,
        operationsOverview.connectorRemediationSummary.replayQueuedCount > 0
          ? {
              label: `重放排队 ${operationsOverview.connectorRemediationSummary.replayQueuedCount}`,
              targetTab: 'remediation',
            }
          : undefined,
      ].filter((item): item is WorkerAttentionTriggerItem => Boolean(item)),
      visible:
        operationsOverview.connectorWorkerDeployment.staleWorkerCount > 0 ||
        operationsOverview.connectorWorkerDeployment.failedRunCount > 0 ||
        operationsOverview.connectorWorkerDeployment.deadLetterCount > 0 ||
        operationsOverview.connectorWorkerDeployment.retryScheduledCount > 0 ||
        operationsOverview.connectorRemediationSummary.unresolvedCount > 0 ||
        operationsOverview.connectorRemediationSummary.replayQueuedCount > 0,
    },
  ];
  const workerAttentionRows = workerAttentionCandidates
    .map((row, index) => ({ index, row }))
    .filter(({ row }) => row.visible)
    .sort((left, right) => right.row.priority - left.row.priority || left.index - right.index)
    .map(({ row }) => row);
  const selectedWorkerAttention = workerAttentionRows.find((row) => row.kind === selectedWorkerAttentionKind);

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
                <div className="worker-attention-row-heading">
                  <div className="worker-attention-row-title">
                    <strong>{row.label}</strong>
                    <span>{row.meta}</span>
                  </div>
                  <button
                    className="secondary-action compact worker-attention-detail-action"
                    onClick={() => {
                      setSelectedWorkerAttentionKind(row.kind);
                      setWorkerAttentionDetailTab('evidence');
                    }}
                    type="button"
                    aria-label={`查看 ${row.label} 异常详情`}
                  >
                    查看详情
                  </button>
                </div>
                <p>{row.detail}</p>
                {row.signalItems && row.signalItems.length > 0 && (
                  <div className="worker-attention-signals" aria-label={`${row.label} 条件提示`}>
                    {row.signalItems.map((item) => (
                      <span key={item}>{item}</span>
                    ))}
                  </div>
                )}
                {row.triggerItems && row.triggerItems.length > 0 && (
                  <details className="worker-attention-trigger-fold">
                    <summary>
                      <span>触发原因</span>
                      <strong>{row.triggerItems.length} 项</strong>
                    </summary>
                    <div className="worker-attention-trigger-list">
                      {row.triggerItems.map((item) => (
                        <button
                          key={item.label}
                          onClick={() => {
                            setSelectedWorkerAttentionKind(row.kind);
                            setWorkerAttentionDetailTab(item.targetTab);
                          }}
                          type="button"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </details>
                )}
              </article>
            ))}
          </div>
        </details>
      )}
      {selectedWorkerAttention && (
        <aside className="ai-event-drawer worker-attention-detail-drawer" aria-label="Worker 异常详情" role="dialog">
          <div className="rail-header">
            <div className="rail-title">
              <Gauge size={20} aria-hidden="true" />
              <div>
                <strong>Worker 异常详情</strong>
                <span>{selectedWorkerAttention.label}</span>
              </div>
            </div>
            <button
              className="icon-button"
              onClick={() => setSelectedWorkerAttentionKind(null)}
              type="button"
              aria-label="关闭 Worker 异常详情"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>

          <section className="rail-section">
            <h2>{selectedWorkerAttention.label}</h2>
            <p>{selectedWorkerAttention.detail}</p>
            <div className="worker-attention-detail-tabs" role="tablist" aria-label="Worker 异常详情视图">
              {[
                ['evidence', '证据'],
                ['remediation', '处置'],
              ].map(([tab, label]) => (
                <button
                  className={workerAttentionDetailTab === tab ? 'active' : undefined}
                  key={tab}
                  onClick={() => setWorkerAttentionDetailTab(tab as WorkerAttentionDetailTab)}
                  role="tab"
                  type="button"
                  aria-selected={workerAttentionDetailTab === tab}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {workerAttentionDetailTab === 'evidence' ? (
            <section className="rail-section" role="tabpanel">
              <h2>运行证据</h2>
              <StructuredList items={selectedWorkerAttention.evidenceItems} />
            </section>
          ) : (
            <section className="rail-section" role="tabpanel">
              <h2>处置路径</h2>
              <div className="worker-attention-remediation-actions">
                {selectedWorkerAttention.kind === 'workflow' && (
                  <button className="primary-action compact" onClick={onRunBackendWorkerCycle} type="button">
                    从详情运行 Backend Cycle
                    <RefreshCw size={15} aria-hidden="true" />
                  </button>
                )}
                <button
                  className="secondary-action compact"
                  onClick={() => onOpenRemediationTarget(selectedWorkerAttention.kind)}
                  type="button"
                >
                  {selectedWorkerAttention.actionLabel}
                  <ArrowDownToLine size={15} aria-hidden="true" />
                </button>
              </div>
              <div
                className="worker-remediation-status-block"
                aria-label={`${selectedWorkerAttention.label} 处置状态`}
              >
                <strong>处置状态</strong>
                <div className="worker-remediation-status-grid">
                  {selectedWorkerAttention.remediationStatusItems.map(([label, value]) => (
                    <div key={label}>
                      <span>{label}</span>
                      <strong>{value}</strong>
                    </div>
                  ))}
                </div>
              </div>
              {selectedWorkerAttention.kind === 'connector' && recentConnectorRemediationRecords.length > 0 && (
                <details className="worker-remediation-history-fold">
                  <summary>
                    <span>最近处置记录</span>
                    <strong>{recentConnectorRemediationRecords.length} 条</strong>
                  </summary>
                  <div className="worker-remediation-history-list">
                    {recentConnectorRemediationRecords.map((record) => (
                      <article key={record.id}>
                        <strong>
                          {record.jobId} · {record.status}
                        </strong>
                        <span>
                          {record.remediationLabel} · {record.errorClassLabel}
                        </span>
                        <small>
                          {record.actor} · {record.updatedAt}
                        </small>
                      </article>
                    ))}
                  </div>
                </details>
              )}
              <ul className="worker-attention-remediation-list">
                {selectedWorkerAttention.remediationItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          )}
        </aside>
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
      <details className="worker-attention-queue nexaos-integration-operations" open>
        <summary>
          <span>NexaOS 集成运营</span>
          <strong>{nexaosIntegrationIssueCount > 0 ? `${nexaosIntegrationIssueCount} 项需关注` : '正常'}</strong>
        </summary>
        <div className="connector-job-summary worker-summary validation-action-summary">
          <div>
            <span>AgentHub 队列</span>
            <strong>{nexaosIntegrationSummary.agentHub.outboundQueued}</strong>
          </div>
          <div>
            <span>AgentHub 重试</span>
            <strong>{nexaosIntegrationSummary.agentHub.outboundRetrying}</strong>
          </div>
          <div>
            <span>AgentHub 死信</span>
            <strong>{nexaosIntegrationSummary.agentHub.outboundDeadLetter}</strong>
          </div>
          <div>
            <span>HITL 待确认</span>
            <strong>{nexaosIntegrationSummary.agentHub.hitlPending}</strong>
          </div>
          <div>
            <span>OntoCore 回调</span>
            <strong>{nexaosIntegrationSummary.ontocore.callbacksReceived}</strong>
          </div>
          <div>
            <span>回调重放</span>
            <strong>{nexaosIntegrationSummary.ontocore.callbackReplays}</strong>
          </div>
          <div>
            <span>Slack fan-out</span>
            <strong>
              {nexaosIntegrationSummary.ontocore.fanout.slack.succeeded}/
              {nexaosIntegrationSummary.ontocore.fanout.slack.failed}
            </strong>
          </div>
          <div>
            <span>Jira fan-out</span>
            <strong>
              {nexaosIntegrationSummary.ontocore.fanout.jira.succeeded}/
              {nexaosIntegrationSummary.ontocore.fanout.jira.failed}
            </strong>
          </div>
        </div>
        <div className="connector-job-meta">
          <span>最新 AgentHub Run {nexaosIntegrationSummary.agentHub.latestRunId ?? '无'}</span>
          <span>HITL 已提交 {nexaosIntegrationSummary.agentHub.hitlSubmitted}</span>
          <span>Review Cards {nexaosIntegrationSummary.ontocore.reviewCards}</span>
          <span>最新 OntoCore 回调 {nexaosIntegrationSummary.ontocore.latestCallbackAt ?? '无'}</span>
        </div>
        <div className="nexaos-integration-action-strip" aria-label="NexaOS 集成操作">
          <button className="secondary-action compact" onClick={() => onExportNexaosAudit('agenthub')} type="button">
            导出 AgentHub 证据
          </button>
          <button className="secondary-action compact" onClick={() => onExportNexaosAudit('ontocore')} type="button">
            导出 OntoCore 证据
          </button>
          {nexaosIntegrationSummary.ontocore.fanout.slack.failed > 0 && (
            <button className="secondary-action compact" onClick={() => onExportNexaosAudit('slack_fanout')} type="button">
              导出 Slack fan-out
            </button>
          )}
          {slackFanoutAuditEventId && (
            <button
              className="secondary-action compact"
              onClick={() => onOpenNexaosAuditEvent(slackFanoutAuditEventId)}
              type="button"
            >
              定位 Slack fan-out 审计 {slackFanoutAuditEventId}
            </button>
          )}
          {nexaosIntegrationSummary.ontocore.fanout.jira.failed > 0 && (
            <button className="secondary-action compact" onClick={() => onExportNexaosAudit('jira_fanout')} type="button">
              导出 Jira fan-out
            </button>
          )}
          {jiraFanoutAuditEventId && (
            <button
              className="secondary-action compact"
              onClick={() => onOpenNexaosAuditEvent(jiraFanoutAuditEventId)}
              type="button"
            >
              定位 Jira fan-out 审计 {jiraFanoutAuditEventId}
            </button>
          )}
          {agentHubReplayOutboxItemId && (
            <button
              className="primary-action compact"
              onClick={() => onReplayWorkflowOutboxItem(agentHubReplayOutboxItemId, 'AgentHub integration cause repaired')}
              type="button"
            >
              重放 AgentHub outbox {agentHubReplayOutboxItemId}
            </button>
          )}
          <button className="secondary-action compact" onClick={onRunBackendWorkerCycle} type="button">
            运行 Backend Cycle
            <RefreshCw size={15} aria-hidden="true" />
          </button>
        </div>
        {nexaosIntegrationSummary.operatorActions.length > 0 && (
          <details className="worker-attention-trigger-fold">
            <summary>
              <span>推荐处置</span>
              <strong>{nexaosIntegrationSummary.operatorActions.length} 项</strong>
            </summary>
            <ul className="worker-attention-remediation-list">
              {nexaosIntegrationSummary.operatorActions.map((action) => (
                <li key={action}>{action}</li>
              ))}
            </ul>
          </details>
        )}
      </details>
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
