import { Clock } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type { BackendWorkerCycleRun } from '../domain/types';

export function BackendWorkerCyclePanel({
  backendWorkerCycles,
}: {
  backendWorkerCycles: BackendWorkerCycleRun[];
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={Clock} title="Backend Worker Cycle" detail={`${backendWorkerCycles.length} 次扫描`} />
      {backendWorkerCycles.length === 0 ? (
        <p className="body-copy">暂无 backend worker cycle 记录。点击运行后会记录本轮扫描的 workspace、outbox 和 connector 处理统计。</p>
      ) : (
        <div className="worker-cycle-list">
          {backendWorkerCycles.slice(0, 4).map((cycle) => (
            <article className="connector-job-row" key={cycle.id}>
              <div className="connector-job-main">
                <div className="connector-job-heading">
                  <div>
                    <h3>{cycle.id}</h3>
                    <p>{cycle.triggeredBy} · {cycle.startedAt}</p>
                  </div>
                  <Badge tone={cycle.connectorFailedCount > 0 ? 'warn' : 'positive'}>
                    {cycle.workspaceCount} workspace
                  </Badge>
                </div>
                <div className="connector-job-meta">
                  <span>Outbox {cycle.outboxProcessedCount}</span>
                  <span>Connector {cycle.connectorProcessedCount}</span>
                  <span>成功 {cycle.connectorSucceededCount}</span>
                  <span>失败 {cycle.connectorFailedCount}</span>
                  <span>完成 {cycle.completedAt}</span>
                  <span>范围 {cycle.workspaceResults.map((item) => item.workspaceId).join(' / ') || '无'}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
