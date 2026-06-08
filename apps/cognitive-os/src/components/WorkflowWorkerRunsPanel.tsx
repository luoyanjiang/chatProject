import { Activity } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type { WorkflowOutboxWorkerRun } from '../domain/workflowOutbox';

export function WorkflowWorkerRunsPanel({
  runs,
}: {
  runs: WorkflowOutboxWorkerRun[];
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={Activity} title="Worker 执行记录" detail={`${runs.length} 个批次`} />
      {runs.length === 0 ? (
        <p className="body-copy">暂无 worker 批次记录。运行 Workflow Outbox 批次后会在这里保留逐项回执。</p>
      ) : (
        <div className="connector-job-list">
          {runs.slice(0, 4).map((run) => (
            <article className="connector-job-row" key={run.id}>
              <div className="connector-job-main">
                <div className="connector-job-heading">
                  <div>
                    <h3>{run.id}</h3>
                    <p>
                      {run.triggeredBy} · {run.startedAt}
                    </p>
                  </div>
                  <Badge tone={run.status === 'completed' ? 'positive' : run.status === 'idle' ? 'neutral' : 'warn'}>
                    {run.status}
                  </Badge>
                </div>
                <div className="connector-job-meta">
                  <span>Claim {run.claimedCount ?? run.processedCount}</span>
                  <span>处理 {run.processedCount}</span>
                  <span>成功 {run.succeededCount}</span>
                  <span>失败 {run.failedCount}</span>
                  <span>阻塞 {run.blockedCount}</span>
                  <span>死信 {run.deadLetterCount ?? 0}</span>
                  <span>重试安排 {run.retryScheduledCount ?? 0}</span>
                  <span>Worker {run.workerId ?? run.triggeredBy}</span>
                  <span>心跳 {run.heartbeatAt ?? run.completedAt}</span>
                  <span>Lease {run.leaseExpiresAt ?? '无'}</span>
                  <span>
                    队列 {run.queueDepthAtStart ?? 0} → {run.queueDepthAtEnd ?? 0}
                  </span>
                  <span>完成 {run.completedAt}</span>
                </div>
                <div className="connector-job-list">
                  {run.itemResults.map((item) => (
                    <div className="artifact-row" key={`${run.id}-${item.outboxItemId}`}>
                      <span>
                        {item.kind} · {item.sourceType} · {item.idempotencyKey}
                        {item.reasonCode ? ` · ${item.reasonCode}` : ''}
                      </span>
                      <Badge tone={item.status === 'succeeded' ? 'positive' : 'warn'}>{item.status}</Badge>
                    </div>
                  ))}
                </div>
                <div className="connector-job-list">
                  {run.auditTrail.slice(0, 5).map((event) => (
                    <div className="artifact-row" key={event.id}>
                      <span>
                        {event.eventType} · {event.message}
                      </span>
                      <Badge>{event.actor}</Badge>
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
