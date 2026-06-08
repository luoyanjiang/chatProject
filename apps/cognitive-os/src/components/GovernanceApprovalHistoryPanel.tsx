import { Clock } from 'lucide-react';

import { Badge, PanelHeader } from './commonUi';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

export function GovernanceApprovalHistoryPanel({
  approvalHistory,
  onOpenApprovalDetail,
}: {
  approvalHistory: WorkerOperationsOverview['approvalHistory'];
  onOpenApprovalDetail: (approvalId: string) => void;
}) {
  return (
    <div className="panel wide">
      <PanelHeader icon={Clock} title="审批历史" detail={`${approvalHistory.length} 条已处理`} />
      {approvalHistory.length === 0 ? (
        <p className="body-copy">暂无已处理审批。批准或拒绝后会在这里保留处理人、处理时间和原因。</p>
      ) : (
        <div className="connector-job-list">
          {approvalHistory.map((approval) => (
            <article className="connector-job-row" key={approval.id}>
              <div className="connector-job-main">
                <div className="connector-job-heading">
                  <div>
                    <h3>{approval.summary}</h3>
                    <p>
                      {approval.operation} · {approval.reviewedAt}
                    </p>
                  </div>
                  <Badge tone={approval.decision === 'approved' ? 'positive' : 'warn'}>
                    {approval.decision === 'approved' ? '已批准' : '已拒绝'}
                  </Badge>
                </div>
                <div className="connector-job-meta">
                  <span>请求人 {approval.requestedBy}</span>
                  <span>处理人 {approval.reviewedBy}</span>
                  <span>原因 {approval.rejectionReason ?? approval.reason ?? '已确认执行'}</span>
                </div>
              </div>
              <div className="workflow-actions connector-job-actions">
                <button className="secondary-action" onClick={() => onOpenApprovalDetail(approval.id)} type="button">
                  详情
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
