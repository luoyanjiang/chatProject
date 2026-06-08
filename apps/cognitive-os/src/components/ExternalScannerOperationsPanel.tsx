import { Search } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import { externalScannerHealthTone } from './connectorOperationsModel';
import type { ExternalScannerOperationsOverview } from '../domain/externalScannerOperations';
import type { AuditEvent } from '../domain/types';

export function ExternalScannerOperationsPanel({
  externalScannerOperations,
  governanceAuditEvents,
  onResolveExternalSourcePolicy,
}: {
  externalScannerOperations: ExternalScannerOperationsOverview;
  governanceAuditEvents: AuditEvent[];
  onResolveExternalSourcePolicy: (sourceId: string, decision: 'approve' | 'keep_blocked') => void;
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={Search} title="External Scanner Service" detail="独立扫描服务运行面" />
      <div className="worker-command-bar">
        <div className={`worker-health ${externalScannerOperations.health}`}>
          <strong>
            {externalScannerOperations.health === 'healthy'
              ? 'Healthy'
              : externalScannerOperations.health === 'attention'
                ? 'Attention'
                : 'Critical'}
          </strong>
          <span>
            信息源 {externalScannerOperations.enabledSourceCount}/{externalScannerOperations.sourceCount} · 健康 {externalScannerOperations.healthySourceCount} · 信号 {externalScannerOperations.signalCount}
          </span>
        </div>
        <Badge tone={externalScannerHealthTone[externalScannerOperations.health]}>
          {externalScannerOperations.latestRunAt ?? '暂无扫描'}
        </Badge>
      </div>
      <div className="connector-job-summary worker-summary">
        <div>
          <span>启用源</span>
          <strong>{externalScannerOperations.enabledSourceCount}</strong>
        </div>
        <div>
          <span>健康源</span>
          <strong>{externalScannerOperations.healthySourceCount}</strong>
        </div>
        <div>
          <span>过期源</span>
          <strong>{externalScannerOperations.staleSources.length}</strong>
        </div>
        <div>
          <span>失败运行</span>
          <strong>{externalScannerOperations.failedRunCount}</strong>
        </div>
        <div>
          <span>失败 Job</span>
          <strong>{externalScannerOperations.failedJobCount}</strong>
        </div>
        <div>
          <span>待派发</span>
          <strong>{externalScannerOperations.pendingJobCount}</strong>
        </div>
        <div>
          <span>合规阻断</span>
          <strong>{externalScannerOperations.blockedSourceCount}</strong>
        </div>
        <div>
          <span>需法务复核</span>
          <strong>{externalScannerOperations.legalReviewSourceCount}</strong>
        </div>
      </div>
      <div className="failure-signal-list">
        {externalScannerOperations.recommendedActions.map((action) => (
          <article className="artifact-row" key={action}>
            <span>{action}</span>
            <Badge tone={externalScannerHealthTone[externalScannerOperations.health]}>scanner</Badge>
          </article>
        ))}
      </div>
      {externalScannerOperations.governanceSources.length > 0 && (
        <div className="scanner-governance-queue">
          <div className="subsection-heading">
            <h3>合规治理队列</h3>
            <span>批准后才允许进入独立扫描服务执行，阻断源保留审计线索。</span>
          </div>
          <div className="failure-signal-list">
            {externalScannerOperations.governanceSources.map((source) => {
              const sourcePolicyGate = source.sourcePolicyGate ?? 'approved';
              const isBlocked = sourcePolicyGate === 'blocked' || source.robotsStatus === 'disallowed';
              const isApproved = sourcePolicyGate === 'approved' && source.enabled;

              return (
                <article className="artifact-row scanner-governance-row" key={source.id}>
                  <div>
                    <strong>{source.name}</strong>
                    <span>{source.name} · {sourcePolicyGate} · {source.enabled ? 'enabled' : 'disabled'}</span>
                    <small>{source.sourcePolicyReason ?? source.robotsStatus ?? '等待合规确认'}</small>
                  </div>
                  <div className="package-actions">
                    <button
                      aria-label={`批准 ${source.name} 扫描`}
                      className="secondary-action"
                      disabled={isApproved}
                      onClick={() => onResolveExternalSourcePolicy(source.id, 'approve')}
                      type="button"
                    >
                      批准扫描
                    </button>
                    <button
                      aria-label={`保持 ${source.name} 阻断`}
                      className="ghost-action"
                      disabled={isBlocked && !source.enabled}
                      onClick={() => onResolveExternalSourcePolicy(source.id, 'keep_blocked')}
                      type="button"
                    >
                      保持阻断
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
      {externalScannerOperations.staleSources.length > 0 && (
        <div className="connector-config-meta">
          {externalScannerOperations.staleSources.slice(0, 4).map((source) => (
            <span key={source.id}>
              {source.name} · {source.cadence} · {source.lastScannedAt ?? '未扫描'}
            </span>
          ))}
        </div>
      )}
      {governanceAuditEvents.length > 0 && (
        <div className="scanner-governance-audit">
          <div className="subsection-heading">
            <h3>最近治理记录</h3>
            <span>合规批准、阻断和 blocked 入队拦截都会写入审计。</span>
          </div>
          <div className="failure-signal-list">
            {governanceAuditEvents.map((event) => (
              <article className="artifact-row" key={event.id}>
                <div>
                  <strong>{event.action}</strong>
                  <span>{event.summary}</span>
                </div>
                <Badge tone={event.action === 'external_source.policy_approved' ? 'positive' : 'warn'}>
                  {event.actor}
                </Badge>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
