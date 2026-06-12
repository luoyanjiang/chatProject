import { ShieldCheck } from 'lucide-react';

import { AuditEventDetailGrid } from './AuditEventDetails';
import { Badge, PanelHeader } from './commonUi';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

export function GovernanceAuditTracePanel({
  operationsOverview,
}: {
  operationsOverview: WorkerOperationsOverview;
}) {
  return (
    <div className="panel wide" role="region" aria-label="治理与审计追踪">
      <PanelHeader
        icon={ShieldCheck}
        title="治理与审计追踪"
        detail={`${operationsOverview.governanceSummary.auditTraceCount} 条审计`}
      />
      <div className="connector-job-summary">
        <div>
          <span>待审批</span>
          <strong>{operationsOverview.governanceSummary.approvalRequiredCount}</strong>
        </div>
        <div>
          <span>保护资源</span>
          <strong>{operationsOverview.governanceSummary.protectedResources.length}</strong>
        </div>
        <div>
          <span>最近审计</span>
          <strong>{operationsOverview.governanceSummary.recentAuditTraces.length}</strong>
        </div>
      </div>
      <div className="connector-config-meta">
        {operationsOverview.governanceSummary.protectedResources.map((resource) => (
          <span key={resource}>{resource}</span>
        ))}
      </div>
      {operationsOverview.governanceSummary.recentAuditTraces.length === 0 ? (
        <p className="body-copy">暂无审计事件。审批、立项、交接、工单和知识同步动作会进入这里。</p>
      ) : (
        <div className="audit-list">
          {operationsOverview.governanceSummary.recentAuditTraces.map((trace) => (
            <article className="audit-row" key={trace.id}>
              <strong>{trace.action}</strong>
              <span>{`${trace.targetLabel} · ${trace.summary}`}</span>
              <AuditEventDetailGrid event={trace} />
              <Badge tone={trace.relatedRisk === 'high' ? 'warn' : 'accent'}>{trace.actor}</Badge>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
