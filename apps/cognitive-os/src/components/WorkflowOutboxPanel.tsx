import { RefreshCw } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import { workflowPayloadString } from './connectorOperationsModel';
import type { WorkflowOutboxItem, WorkflowOutboxSummary, WorkflowOutboxTransition } from '../domain/workflowOutbox';

export function WorkflowOutboxPanel({
  items,
  summary,
  onRunOutboxWorkerBatch,
  onOutboxTransition,
}: {
  items: WorkflowOutboxItem[];
  summary: WorkflowOutboxSummary;
  onRunOutboxWorkerBatch: () => void;
  onOutboxTransition: (itemId: string, transition: WorkflowOutboxTransition, errorMessage?: string) => void;
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={RefreshCw} title="Workflow Outbox" detail={`${summary.total} 个待处理意图`} />
      <div className="connector-job-summary">
        <div>
          <span>排队</span>
          <strong>{summary.queued}</strong>
        </div>
        <div>
          <span>运行</span>
          <strong>{summary.running}</strong>
        </div>
        <div>
          <span>完成</span>
          <strong>{summary.succeeded}</strong>
        </div>
        <div>
          <span>失败</span>
          <strong>{summary.failed}</strong>
        </div>
        <div>
          <span>阻塞</span>
          <strong>{summary.blocked}</strong>
        </div>
        <div>
          <span>死信</span>
          <strong>{summary.deadLetter}</strong>
        </div>
        <div>
          <span>可重试</span>
          <strong>{summary.retryable}</strong>
        </div>
      </div>
      <div className="workflow-actions">
        <button
          className="primary-action"
          disabled={summary.queued === 0}
          onClick={onRunOutboxWorkerBatch}
          type="button"
        >
          运行 Worker 批次
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>
      {items.length === 0 ? (
        <p className="body-copy">暂无待执行自动化意图。批准知识素材、立项或生产工单后会进入这里。</p>
      ) : (
        <div className="connector-job-list">
          {items.map((item) => {
            const researchTaskId = workflowPayloadString(item.payload.researchTaskId);
            const playbookId = workflowPayloadString(item.payload.playbookId);
            const skillId = workflowPayloadString(item.payload.skillId);

            return (
              <article className="connector-job-row" key={item.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{item.summary}</h3>
                      <p>
                        {item.kind} · {item.targetSystem}
                      </p>
                    </div>
                    <Badge
                      tone={
                        item.status === 'succeeded'
                          ? 'positive'
                          : item.status === 'failed' || item.status === 'blocked' || item.status === 'dead_letter'
                            ? 'warn'
                            : 'accent'
                      }
                    >
                      {item.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>来源 {item.sourceType}</span>
                    <span>对象 {item.sourceId}</span>
                    <span>
                      尝试 {item.attempts}/{item.maxAttempts}
                    </span>
                    <span>创建 {item.createdAt}</span>
                    <span>更新 {item.updatedAt}</span>
                    <span>幂等键 {item.idempotencyKey}</span>
                    <span>下次重试 {item.nextAttemptAt ?? '无'}</span>
                    <span>死信时间 {item.deadLetteredAt ?? '无'}</span>
                    {item.replayedAt && <span>重放 {item.replayedAt}</span>}
                    <span>阻塞原因 {item.blockedReason?.message ?? item.lastErrorMessage ?? '无'}</span>
                    {researchTaskId && <span>调研任务 {researchTaskId}</span>}
                    {playbookId && <span>Playbook {playbookId}</span>}
                    {skillId && <span>技能 {skillId}</span>}
                  </div>
                </div>
                <div className="workflow-actions connector-job-actions">
                  <button
                    className="secondary-action"
                    disabled={item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'start')}
                    type="button"
                  >
                    运行
                  </button>
                  <button
                    className="primary-action"
                    disabled={item.status !== 'running' && item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'succeed')}
                    type="button"
                  >
                    完成
                  </button>
                  <button
                    className="ghost-action"
                    disabled={item.status !== 'running' && item.status !== 'queued'}
                    onClick={() => onOutboxTransition(item.id, 'fail', '模拟 worker 执行失败')}
                    type="button"
                  >
                    模拟失败
                  </button>
                  <button
                    className="secondary-action"
                    disabled={item.status !== 'failed' && item.status !== 'blocked' && item.status !== 'dead_letter'}
                    onClick={() =>
                      onOutboxTransition(
                        item.id,
                        'retry',
                        item.status === 'dead_letter' ? '人工重放死信任务' : undefined,
                      )
                    }
                    type="button"
                  >
                    {item.status === 'dead_letter' ? '重放' : '重试'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
