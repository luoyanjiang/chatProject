import { ShieldCheck } from 'lucide-react';

import { AuditEventDetailGrid } from './AuditEventDetails';
import { Badge, PanelHeader } from './commonUi';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

const emptyWorkArtifactDiscovery: WorkerOperationsOverview['governanceSummary']['workArtifactDiscovery'] = {
  byExportEligibility: {
    blocked: 0,
    eligible: 0,
    review_required: 0,
  },
  byHook: {
    discovery: 0,
    dlp: 0,
  },
  byRecommendedAction: {
    preserve_evidence: 0,
    restrict_export: 0,
    review_before_share: 0,
    unknown: 0,
  },
  byRetentionCategory: {
    evidence: 0,
    regulated: 0,
    standard: 0,
  },
  bySeverity: {
    info: 0,
    restricted: 0,
    review: 0,
  },
  legalHoldRecommendedCount: 0,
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
  const searchAnswerTrace = operationsOverview.governanceSummary.searchAnswerTrace;
  const visibleAuditTraces = operationsOverview.governanceSummary.recentAuditTraces.filter(
    (trace) => trace.action !== 'channel_artifact.governance_discovery_recorded' || workArtifactDiscovery.total === 0,
  );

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
      {searchAnswerTrace.total > 0 ? (
        <section aria-label="AI 搜索回答审计">
          <div className="connector-job-summary">
            <div>
              <span>AI 搜索回答</span>
              <strong>{searchAnswerTrace.total}</strong>
            </div>
            <div>
              <span>权限过滤候选</span>
              <strong>{searchAnswerTrace.filteredCandidateCount}</strong>
            </div>
            <div>
              <span>可见候选</span>
              <strong>{searchAnswerTrace.visibleCandidateCount}</strong>
            </div>
            <div>
              <span>引用数</span>
              <strong>{searchAnswerTrace.selectedCitationCount}</strong>
            </div>
          </div>
          <div className="connector-config-meta">
            <span>{`Trace 可用 ${searchAnswerTrace.permissionTraceAvailableCount}`}</span>
            <span>{`过滤范围 ${searchAnswerTrace.filteredPermissionScope.length}`}</span>
          </div>
          <div className="audit-list">
            {searchAnswerTrace.recentAnswers.map((answer) => (
              <article className="audit-row" key={answer.id}>
                <strong>{answer.query}</strong>
                <span>{`${answer.targetId} · 可见候选 ${answer.visibleCandidateCount} · 权限过滤 ${answer.filteredCandidateCount} · 引用 ${answer.selectedCitationCount}`}</span>
                <div className="connector-config-meta">
                  {answer.visiblePermissionScope.map((scope) => (
                    <span key={`${answer.id}-${scope}`}>{scope}</span>
                  ))}
                  {answer.filteredPermissionScope.map((scope) => (
                    <span key={`${answer.id}-filtered-${scope}`}>{scope}</span>
                  ))}
                </div>
                <Badge tone={answer.filteredCandidateCount > 0 ? 'warn' : 'accent'}>{answer.actor}</Badge>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      {workArtifactDiscovery.total > 0 ? (
        <section aria-label="治理发现">
          <div className="connector-job-summary">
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
            <div>
              <span>Legal hold</span>
              <strong>{workArtifactDiscovery.legalHoldRecommendedCount}</strong>
            </div>
            <div>
              <span>Export blocked</span>
              <strong>{workArtifactDiscovery.byExportEligibility.blocked}</strong>
            </div>
          </div>
          <div className="connector-config-meta">
            <span>{`regulated ${workArtifactDiscovery.byRetentionCategory.regulated}`}</span>
            <span>{`evidence ${workArtifactDiscovery.byRetentionCategory.evidence}`}</span>
            <span>{`review export ${workArtifactDiscovery.byExportEligibility.review_required}`}</span>
            <span>{`preserve ${workArtifactDiscovery.byRecommendedAction.preserve_evidence}`}</span>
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
                  <span>{finding.retentionCategory}</span>
                  <span>{finding.exportEligibility}</span>
                  {finding.legalHoldRecommended && <span>legal hold</span>}
                </div>
                <Badge tone={finding.severity === 'info' ? 'accent' : 'warn'}>{finding.severity}</Badge>
              </article>
            ))}
          </div>
        </section>
      ) : null}
      {visibleAuditTraces.length === 0 ? (
        <p className="body-copy">暂无其他审计事件。审批、立项、交接、工单和知识同步动作会进入这里。</p>
      ) : (
        <div className="audit-list">
          {visibleAuditTraces.map((trace) => (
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
