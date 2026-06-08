import { DatabaseZap } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import { resourceMutationReceiptTone } from './connectorOperationsModel';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

export function ResourceMutationAuditPanel({
  operationsOverview,
}: {
  operationsOverview: WorkerOperationsOverview;
}) {
  return (
    <div className="panel wide">
      <PanelHeader
        icon={DatabaseZap}
        title="资源写入批次"
        detail={`${operationsOverview.resourceMutationSummary.total} 个批次`}
      />
      <div className="connector-job-summary">
        <div>
          <span>成功</span>
          <strong>{operationsOverview.resourceMutationSummary.succeeded}</strong>
        </div>
        <div>
          <span>部分成功</span>
          <strong>{operationsOverview.resourceMutationSummary.partial}</strong>
        </div>
        <div>
          <span>失败</span>
          <strong>{operationsOverview.resourceMutationSummary.failed}</strong>
        </div>
        <div>
          <span>重复命中</span>
          <strong>{operationsOverview.resourceMutationSummary.idempotentReplays}</strong>
        </div>
        <div>
          <span>最近回执</span>
          <strong>{operationsOverview.resourceMutationSummary.latestReceiptId ?? '无'}</strong>
        </div>
      </div>
      {operationsOverview.resourceMutationAuditTrail.length === 0 ? (
        <p className="body-copy">暂无资源写入批次回执。频道、成员、信息源和 connector 的资源化写入会在这里留下批次审计。</p>
      ) : (
        <div className="worker-cycle-list">
          {operationsOverview.resourceMutationAuditTrail.map((entry) => (
            <article className="connector-job-row" key={entry.id}>
              <div className="connector-job-main">
                <div className="connector-job-heading">
                  <div>
                    <h3>{entry.operation}</h3>
                    <p>
                      {entry.id} · {entry.completedAt}
                    </p>
                  </div>
                  <Badge tone={resourceMutationReceiptTone[entry.status]}>{entry.status}</Badge>
                </div>
                <div className="connector-job-meta">
                  <span>成功 {entry.succeededCount}</span>
                  <span>失败 {entry.failedCount}</span>
                  <span>跳过 {entry.skippedCount}</span>
                  <span>对象 {entry.affectedResourceCount}</span>
                  <span>表 {entry.affectedTables.join(' / ') || '无'}</span>
                  <span>{entry.replayLabel}</span>
                  {entry.failedStepLabel ? (
                    <span>首错 {entry.failedStepLabel}</span>
                  ) : entry.skippedStepIds.length > 0 ? (
                    <span>跳过 {entry.skippedStepIds.join(' / ')}</span>
                  ) : (
                    <span>{entry.idempotencyKey}</span>
                  )}
                </div>
                {entry.affectedResources.length > 0 && (
                  <div className="resource-ref-list" aria-label="受影响资源">
                    {entry.affectedResources.map((resourceRef) => (
                      <span className="source-ref-chip" key={resourceRef}>
                        {resourceRef}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
