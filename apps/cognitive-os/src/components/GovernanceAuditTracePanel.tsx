import { ShieldCheck } from 'lucide-react';

import { AuditEventDetailGrid } from './AuditEventDetails';
import { Badge, PanelHeader } from './commonUi';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

const emptyWorkArtifactDiscovery: WorkerOperationsOverview['governanceSummary']['workArtifactDiscovery'] = {
  byHook: {
    discovery: 0,
    dlp: 0,
  },
  bySeverity: {
    info: 0,
    restricted: 0,
    review: 0,
  },
  operatorAttentionCount: 0,
  recentFindings: [],
  total: 0,
};

export function GovernanceAuditTracePanel({
  operationsOverview,
}: {
  operationsOverview: WorkerOperationsOverview;
}) {
  const workArtifactDiscovery =
    operationsOverview.governanceSummary.workArtifactDiscovery ?? emptyWorkArtifactDiscovery;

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
      {workArtifactDiscovery.total > 0 ? (
        <>
          <div className="connector-job-summary" aria-label="治理发现">
            <div>
              <span>治理发现</span>
              <strong>{workArtifactDiscovery.total}</strong>
            </div>
            <div>
              <span>需处理</span>
              <strong>{`需处理 ${workArtifactDiscovery.operatorAttentionCount}`}</strong>
            </div>
            <div>
              <span>DLP</span>
              <strong>{workArtifactDiscovery.byHook.dlp}</strong>
            </div>
            <div>
              <span>Discovery</span>
              <strong>{workArtifactDiscovery.byHook.discovery}</strong>
            </div>
          </div>
          <div className="audit-list">
            {workArtifactDiscovery.recentFindings.map((finding) => (
              <article className="audit-row" key={finding.id}>
                <strong>{finding.policyId}</strong>
                <span>{finding.evidencePreview ?? finding.summary}</span>
                <div className="connector-config-meta">
                  <span>{finding.targetType}</span>
                  <span>{finding.artifactType}</span>
                  <span>{finding.recommendedAction}</span>
                </div>
                <Badge tone={finding.severity === 'info' ? 'accent' : 'warn'}>{finding.severity}</Badge>
              </article>
            ))}
          </div>
        </>
      ) : null}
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
