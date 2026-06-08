import { useState } from 'react';
import { UserCheck, X } from 'lucide-react';

import { StructuredList } from './commonUi';
import { findRelatedActionAgentRun, workflowPayloadString } from './connectorOperationsModel';
import type { GovernanceApprovalDecision } from '../domain/governanceApproval';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { WorkerOperationsOverview } from '../domain/workerOperations';

type ApprovalRecord =
  | WorkerOperationsOverview['approvalQueue'][number]
  | WorkerOperationsOverview['approvalHistory'][number];

function isApprovalHistoryRecord(
  approval: ApprovalRecord,
): approval is WorkerOperationsOverview['approvalHistory'][number] {
  return 'decision' in approval;
}

export function GovernanceApprovalDetailDrawer({
  approval,
  reviewMode,
  workflowOutboxItems,
  onClose,
  onDecideGovernanceApproval,
}: {
  approval: ApprovalRecord | undefined;
  reviewMode: 'inspect' | 'reject';
  workflowOutboxItems: WorkflowOutboxItem[];
  onClose: () => void;
  onDecideGovernanceApproval: (
    itemId: string,
    decision: GovernanceApprovalDecision,
    rejectionReason?: string,
  ) => void;
}) {
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectionError, setRejectionError] = useState<string | undefined>();

  if (!approval) {
    return null;
  }

  const approvalHistory = isApprovalHistoryRecord(approval) ? approval : undefined;
  const selectedApprovalOutboxItem = workflowOutboxItems.find((item) => item.id === approval.id);
  const selectedApprovalPayload = selectedApprovalOutboxItem?.payload ?? {};
  const selectedApprovalRelatedAgentRun = findRelatedActionAgentRun(workflowOutboxItems, selectedApprovalOutboxItem);
  const selectedApprovalRequestPayload =
    selectedApprovalPayload.requestPayload &&
    typeof selectedApprovalPayload.requestPayload === 'object' &&
    !Array.isArray(selectedApprovalPayload.requestPayload)
      ? selectedApprovalPayload.requestPayload
      : selectedApprovalPayload;
  const selectedApprovalIsClosed = Boolean(approvalHistory);
  const selectedApprovalOntologyRefs = Array.isArray(selectedApprovalPayload.ontologyRefs)
    ? selectedApprovalPayload.ontologyRefs.filter((ref): ref is string => typeof ref === 'string')
    : [];
  const selectedApprovalSourceRefs = Array.isArray(selectedApprovalPayload.sourceRefs)
    ? selectedApprovalPayload.sourceRefs.filter((ref): ref is string => typeof ref === 'string')
    : [];
  const selectedApprovalSignalId =
    typeof selectedApprovalPayload.signalId === 'string' ? selectedApprovalPayload.signalId : undefined;
  const selectedApprovalOpportunityId =
    typeof selectedApprovalPayload.opportunityId === 'string' ? selectedApprovalPayload.opportunityId : undefined;
  const selectedApprovalKnowledgeBaseRef =
    typeof selectedApprovalPayload.knowledgeBaseRef === 'string' ? selectedApprovalPayload.knowledgeBaseRef : undefined;

  const submitApprovalDecision = (decision: GovernanceApprovalDecision) => {
    const normalizedReason = rejectionReason.trim();
    if (decision === 'reject' && !normalizedReason) {
      setRejectionError('请输入拒绝原因。');
      return;
    }

    void Promise.resolve(
      onDecideGovernanceApproval(
        approval.id,
        decision,
        decision === 'reject' ? normalizedReason : undefined,
      ),
    ).then(onClose);
  };

  return (
    <aside className="ai-event-drawer approval-detail-drawer" aria-label="审批详情">
      <div className="rail-header">
        <div className="rail-title">
          <UserCheck size={20} aria-hidden="true" />
          <div>
            <strong>审批详情</strong>
            <span>{selectedApprovalIsClosed ? '已处理审批' : '待频道管理员确认'}</span>
          </div>
        </div>
        <button className="icon-button" onClick={onClose} type="button" aria-label="关闭审批详情">
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      <section className="rail-section">
        <h2>{approval.summary}</h2>
        <StructuredList
          items={[
            ['请求人', approval.requestedBy],
            ['要求角色', approval.requiredRole],
            ['动作', approval.operation],
            ['目标对象', `${approval.targetType ?? approval.sourceType}:${approval.targetId ?? approval.id}`],
            ['创建时间', approval.createdAt],
          ]}
        />
      </section>

      {approvalHistory && (
        <section className="rail-section">
          <h2>处理结果</h2>
          <StructuredList
            items={[
              ['结果', approvalHistory.decision === 'approved' ? '已批准' : '已拒绝'],
              ['处理人', approvalHistory.reviewedBy],
              ['处理时间', approvalHistory.reviewedAt],
              ['拒绝原因', approvalHistory.rejectionReason ?? '无'],
            ]}
          />
        </section>
      )}

      {approval.sourceType === 'KnowledgeInteractionRecord' && (
        <section className="rail-section">
          <h2>知识回调上下文</h2>
          <StructuredList
            items={[
              ['知识库引用', selectedApprovalKnowledgeBaseRef ?? 'Knowledge OS'],
              ['关联机会', selectedApprovalOpportunityId ?? '未绑定'],
              ['生成信号', selectedApprovalSignalId ?? '未生成'],
              ['本体引用', selectedApprovalOntologyRefs.join('、') || '无'],
              ['来源引用', selectedApprovalSourceRefs.join('、') || '无'],
            ]}
          />
        </section>
      )}

      {approval.sourceType === 'ActionItem' && (
        <section className="rail-section">
          <h2>行动审批上下文</h2>
          <StructuredList
            items={[
              ['风险等级', workflowPayloadString(selectedApprovalPayload.riskLevel) ?? '未标注'],
              ['优先级', workflowPayloadString(selectedApprovalPayload.priority) ?? '未标注'],
              [
                'Agent Run',
                selectedApprovalRelatedAgentRun?.status === 'blocked'
                  ? '批准后放行 Agent Run'
                  : selectedApprovalRelatedAgentRun
                    ? `Agent Run ${selectedApprovalRelatedAgentRun.status}`
                    : '无',
              ],
            ]}
          />
        </section>
      )}

      {!selectedApprovalIsClosed && (
        <section className="rail-section">
          <h2>{reviewMode === 'reject' ? '拒绝审批' : '审批处理'}</h2>
          <label className="approval-reject-field">
            <span>拒绝原因</span>
            <textarea
              aria-label="拒绝原因"
              onChange={(event) => {
                setRejectionReason(event.target.value);
                setRejectionError(undefined);
              }}
              placeholder="说明拒绝原因，便于请求人和 AI 后续学习"
              rows={4}
              value={rejectionReason}
            />
          </label>
          {rejectionError && <p className="notice-text">{rejectionError}</p>}
          <div className="workflow-actions approval-detail-actions">
            <button className="primary-action" onClick={() => submitApprovalDecision('approve')} type="button">
              批准并执行
            </button>
            <button className="ghost-action" onClick={() => submitApprovalDecision('reject')} type="button">
              拒绝并关闭
            </button>
          </div>
        </section>
      )}

      <section className="rail-section">
        <h2>原始请求</h2>
        <pre className="approval-payload-preview">{JSON.stringify(selectedApprovalRequestPayload, null, 2)}</pre>
      </section>
    </aside>
  );
}
