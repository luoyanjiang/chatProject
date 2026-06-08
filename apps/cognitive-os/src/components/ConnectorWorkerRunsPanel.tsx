import { Network } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type { ConnectorWorkerRun } from '../domain/types';

export function ConnectorWorkerRunsPanel({
  runs,
}: {
  runs: ConnectorWorkerRun[];
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={Network} title="Connector Worker 运行记录" detail={`${runs.length} 个批次`} />
      {runs.length === 0 ? (
        <p className="body-copy">暂无 connector worker 批次记录。运行 Postgres connector worker 后会在这里保留项目管理连接器的批次回执。</p>
      ) : (
        <div className="connector-job-list">
          {runs.slice(0, 4).map((run) => (
            <article className="connector-job-row" key={run.id}>
              <div className="connector-job-main">
                <div className="connector-job-heading">
                  <div>
                    <h3>{run.id}</h3>
                    <p>
                      {run.workerId} · {run.startedAt}
                    </p>
                  </div>
                  <Badge tone={run.status === 'completed' ? 'positive' : run.status === 'idle' ? 'neutral' : 'warn'}>
                    {run.status}
                  </Badge>
                </div>
                <div className="connector-job-meta">
                  <span>Claim {run.claimedCount}</span>
                  <span>处理 {run.processedCount}</span>
                  <span>成功 {run.succeededCount}</span>
                  <span>失败 {run.failedCount}</span>
                  <span>阻塞 {run.blockedCount}</span>
                  <span>死信 {run.deadLetterCount}</span>
                  <span>重试安排 {run.retryScheduledCount ?? 0}</span>
                  <span>心跳 {run.heartbeatAt ?? run.completedAt}</span>
                  <span>Lease {run.leaseExpiresAt ?? '无'}</span>
                  <span>
                    队列 {run.queueDepthAtStart ?? 0} → {run.queueDepthAtEnd ?? 0}
                  </span>
                </div>
                <div className="connector-job-list">
                  {run.jobResults.slice(0, 5).map((item) => (
                    <div className="artifact-row" key={`${run.id}-${item.jobId}`}>
                      <span>
                        {item.targetSystem} · {item.requestId}
                        {item.errorCode ? ` · ${item.errorCode}` : ''}
                      </span>
                      <Badge
                        tone={
                          item.status === 'succeeded'
                            ? 'positive'
                            : item.status === 'queued' || item.status === 'running'
                              ? 'accent'
                              : 'warn'
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
