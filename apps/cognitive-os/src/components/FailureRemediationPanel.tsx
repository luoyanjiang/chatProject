import { CircleAlert } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type { ConnectorRemediationActionOptions } from '../domain/connectorRemediation';
import type { WorkerOperationsOverview } from '../domain/workerOperations';
import type { AuditEvent, ConnectorRemediationRecord } from '../domain/types';

export function FailureRemediationPanel({
  auditEvents,
  connectorRemediationRecords,
  operationsOverview,
  onConnectorRemediationAction,
}: {
  auditEvents: AuditEvent[];
  connectorRemediationRecords: ConnectorRemediationRecord[];
  operationsOverview: WorkerOperationsOverview;
  onConnectorRemediationAction: (
    jobId: string,
    mode: ConnectorRemediationActionOptions['mode'],
    reason?: string,
  ) => void;
}) {
  const recentConnectorRemediationRecords = connectorRemediationRecords.slice(0, 5);

  return (
    <div className="panel wide">
      <PanelHeader
        icon={CircleAlert}
        title="失败、重试与 Dead-letter"
        detail={`${operationsOverview.failureSignals.length} 个风险信号`}
      />
      {operationsOverview.failureSignals.length === 0 ? (
        <p className="body-copy">当前没有失败、阻塞或死信项。运营视图会在这里聚合 outbox 和 connector 的可处置信号。</p>
      ) : (
        <div className="failure-signal-list">
          {operationsOverview.failureSignals.map((signal) => (
            <article className="artifact-row" key={signal.id}>
              <div>
                <div className="candidate-meta">
                  <Badge tone={signal.severity === 'critical' ? 'warn' : 'accent'}>{signal.severity}</Badge>
                  <Badge>{signal.source}</Badge>
                  <Badge tone={signal.retryable ? 'positive' : 'neutral'}>
                    {signal.retryable ? '可重试' : '需人工'}
                  </Badge>
                  {signal.errorClassLabel && <Badge tone="accent">{signal.errorClassLabel}</Badge>}
                  {signal.remediationLabel && <Badge tone="positive">{signal.remediationLabel}</Badge>}
                </div>
                <h3>{signal.label}</h3>
                <p>{signal.reason}</p>
                {signal.remediationDetail && <p>{signal.remediationDetail}</p>}
                <span>
                  Owner {signal.ownerRole} · 对象 {signal.affectedObjectLabel}
                  {signal.errorCode ? ` · 错误码 ${signal.errorCode}` : ''}
                  {signal.nextRetryAt ? ` · 下次 ${signal.nextRetryAt}` : ''}
                </span>
              </div>
              {signal.source === 'connector_job' && (
                <div className="workflow-actions connector-job-actions">
                  <button
                    className="ghost-action"
                    onClick={() =>
                      onConnectorRemediationAction(signal.id, 'start', signal.remediationDetail ?? signal.reason)
                    }
                    type="button"
                  >
                    记录处置 {signal.id}
                  </button>
                  <button
                    className="ghost-action"
                    onClick={() =>
                      onConnectorRemediationAction(signal.id, 'resolve', signal.remediationDetail ?? signal.reason)
                    }
                    type="button"
                  >
                    标记已解决 {signal.id}
                  </button>
                  <button
                    className="secondary-action"
                    onClick={() =>
                      onConnectorRemediationAction(
                        signal.id,
                        'resolve_and_replay',
                        signal.remediationDetail ?? signal.reason,
                      )
                    }
                    type="button"
                  >
                    处置并重放 {signal.id}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {operationsOverview.connectorRemediationSummary.total > 0 && (
        <div className="scanner-governance-audit">
          <div className="subsection-heading">
            <h3>连接器处置概览</h3>
            <span>按状态、系统和处置类型聚合，帮助运营人员盯住未完成处置。</span>
          </div>
          <div className="connector-job-summary">
            <div>
              <span>处置总数</span>
              <strong>{operationsOverview.connectorRemediationSummary.total}</strong>
            </div>
            <div>
              <span>未解决</span>
              <strong>{operationsOverview.connectorRemediationSummary.unresolvedCount}</strong>
            </div>
            <div>
              <span>已解决</span>
              <strong>{operationsOverview.connectorRemediationSummary.byStatus.resolved}</strong>
            </div>
            <div>
              <span>已重放</span>
              <strong>{operationsOverview.connectorRemediationSummary.byStatus.replayed}</strong>
            </div>
            <div>
              <span>触发重放</span>
              <strong>{operationsOverview.connectorRemediationSummary.replayTriggeredCount}</strong>
            </div>
            <div>
              <span>重放排队</span>
              <strong>{operationsOverview.connectorRemediationSummary.replayQueuedCount}</strong>
            </div>
          </div>
          {operationsOverview.connectorRemediationSummary.unresolvedRecords.length > 0 && (
            <div className="connector-config-meta">
              {operationsOverview.connectorRemediationSummary.unresolvedRecords.map((record) => (
                <span key={record.id}>
                  {record.jobId} · {record.remediationLabel} · {record.actor}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
      {recentConnectorRemediationRecords.length > 0 && (
        <div className="scanner-governance-audit">
          <div className="subsection-heading">
            <h3>最近处置记录</h3>
            <span>连接器故障处置、重放和审计事件会保留在这里。</span>
          </div>
          <div className="failure-signal-list">
            {recentConnectorRemediationRecords.map((record) => {
              const recordAuditActions = auditEvents
                .filter((event) => record.auditEventIds.includes(event.id))
                .map((event) => event.action);

              return (
                <article className="artifact-row" key={record.id}>
                  <div>
                    <strong>
                      {record.jobId} · {record.status}
                    </strong>
                    <span>
                      {record.remediationLabel} · {record.errorClassLabel} · {record.actor}
                    </span>
                    <small>{record.reason}</small>
                  </div>
                  <div className="candidate-meta">
                    <Badge tone={record.status === 'replayed' ? 'positive' : 'accent'}>
                      {record.remediationKind}
                    </Badge>
                    {recordAuditActions.map((action) => (
                      <Badge key={action} tone="neutral">
                        {action}
                      </Badge>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
