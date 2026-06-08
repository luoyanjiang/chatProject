import { UserCheck } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import { findRelatedActionAgentRun } from './connectorOperationsModel';
import type { GovernanceApprovalDecision } from '../domain/governanceApproval';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

export function GovernanceApprovalQueuePanel({
  approvalQueue,
  workflowOutboxItems,
  onApprove,
  onOpenApprovalDetail,
}: {
  approvalQueue: WorkerOperationsOverview['approvalQueue'];
  workflowOutboxItems: WorkflowOutboxItem[];
  onApprove: (approvalId: string, decision: GovernanceApprovalDecision) => void;
  onOpenApprovalDetail: (approvalId: string, mode?: 'inspect' | 'reject') => void;
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={UserCheck} title="人工审批队列" detail={`${approvalQueue.length} 个待处理请求`} />
      {approvalQueue.length === 0 ? (
        <p className="body-copy">当前没有等待频道管理员处理的人工审批请求。</p>
      ) : (
        <div className="connector-job-list">
          {approvalQueue.map((request) => {
            const requestOutboxItem = workflowOutboxItems.find((item) => item.id === request.id);
            const relatedAgentRun = findRelatedActionAgentRun(workflowOutboxItems, requestOutboxItem);
            const relatedAgentRunLabel =
              relatedAgentRun?.status === 'blocked'
                ? '批准后放行 Agent Run'
                : relatedAgentRun
                  ? `Agent Run ${relatedAgentRun.status}`
                  : undefined;

            return (
              <article className="connector-job-row" key={request.id}>
                <div className="connector-job-main">
                  <div className="connector-job-heading">
                    <div>
                      <h3>{request.summary}</h3>
                      <p>
                        {request.operation} · {request.sourceType} · {request.createdAt}
                      </p>
                    </div>
                    <Badge tone={request.status === 'queued' ? 'warn' : request.status === 'failed' ? 'warn' : 'accent'}>
                      {request.status}
                    </Badge>
                  </div>
                  <div className="connector-job-meta">
                    <span>请求人 {request.requestedBy}</span>
                    <span>要求角色 {request.requiredRole}</span>
                    <span>原因 {request.reason || '等待管理员确认'}</span>
                    {relatedAgentRunLabel && <span>{relatedAgentRunLabel}</span>}
                  </div>
                </div>
                <div className="workflow-actions connector-job-actions">
                  <button className="secondary-action" onClick={() => onOpenApprovalDetail(request.id)} type="button">
                    详情
                  </button>
                  <button className="primary-action" onClick={() => onApprove(request.id, 'approve')} type="button">
                    批准
                  </button>
                  <button
                    className="ghost-action"
                    onClick={() => onOpenApprovalDetail(request.id, 'reject')}
                    type="button"
                  >
                    拒绝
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
