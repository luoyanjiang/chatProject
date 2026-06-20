import { useState } from 'react';
import { Check, X } from 'lucide-react';

import type { ChannelMessage, ChannelWorkflowStepButton } from '../domain/types';

type ChannelMessageHumanInputDecision = 'approve' | 'reject';

export interface ChannelMessageHumanInputSubmission {
  action: ChannelWorkflowStepButton;
  comment?: string;
  decision: ChannelMessageHumanInputDecision;
  executionId: string;
  message: ChannelMessage;
}

export interface ChannelMessageHumanInputSubmissionResult {
  receiptId?: string;
  statusLabel?: string;
}

export function ChannelMessageHumanInputActions({
  action,
  message,
  onSubmitHumanInput,
  title,
}: {
  action: ChannelWorkflowStepButton;
  message: ChannelMessage;
  onSubmitHumanInput: (
    submission: ChannelMessageHumanInputSubmission,
  ) => Promise<ChannelMessageHumanInputSubmissionResult | void> | ChannelMessageHumanInputSubmissionResult | void;
  title: string;
}) {
  const [dialog, setDialog] = useState<{ decision: ChannelMessageHumanInputDecision }>();
  const [comment, setComment] = useState('');
  const [receipt, setReceipt] = useState<ChannelMessageHumanInputSubmissionResult>();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const openDialog = (decision: ChannelMessageHumanInputDecision) => {
    setDialog({ decision });
    setComment('');
    setError('');
  };
  const closeDialog = () => {
    if (isSubmitting) {
      return;
    }

    setDialog(undefined);
    setComment('');
  };
  const submitDecision = async () => {
    if (!dialog) {
      return;
    }

    const trimmedComment = comment.trim();
    setIsSubmitting(true);
    setError('');

    try {
      const result = await onSubmitHumanInput({
        action,
        comment: trimmedComment || undefined,
        decision: dialog.decision,
        executionId: action.value,
        message,
      });
      setReceipt(result ?? { statusLabel: dialog.decision === 'approve' ? '已提交批准' : '已提交拒绝' });
      setDialog(undefined);
      setComment('');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '提交失败，请稍后重试。');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="message-workflow-hitl-control">
      <span className="message-workflow-hitl-actions">
        <button
          aria-label="批准"
          className="message-workflow-action message-workflow-action-human_input message-workflow-action-primary"
          onClick={() => openDialog('approve')}
          title={title}
          type="button"
        >
          <Check aria-hidden="true" size={13} />
          <span>批准</span>
        </button>
        <button
          aria-label="拒绝"
          className="message-workflow-action message-workflow-action-human_input message-workflow-action-danger"
          onClick={() => openDialog('reject')}
          title={title}
          type="button"
        >
          <X aria-hidden="true" size={13} />
          <span>拒绝</span>
        </button>
      </span>
      {(receipt?.statusLabel || receipt?.receiptId) && (
        <div className="message-workflow-hitl-receipt" role="status">
          {receipt.statusLabel && <strong>{receipt.statusLabel}</strong>}
          {receipt.receiptId && <small>{receipt.receiptId}</small>}
        </div>
      )}
      {dialog && (
        <div className="message-hitl-dialog" role="dialog" aria-label="AgentHub 人工确认" aria-modal="true">
          <div className="message-hitl-dialog-header">
            <strong>{dialog.decision === 'approve' ? '批准 AgentHub 继续' : '拒绝 AgentHub 继续'}</strong>
            <button
              aria-label="关闭"
              className="icon-button compact-icon"
              disabled={isSubmitting}
              onClick={closeDialog}
              type="button"
            >
              <X aria-hidden="true" size={14} />
            </button>
          </div>
          <p>{action.description ?? '确认后 SignalHub 会把决策回传给 AgentHub。'}</p>
          <label className="message-hitl-comment-field">
            <span>确认说明</span>
            <textarea
              aria-label="确认说明"
              onChange={(event) => setComment(event.target.value)}
              placeholder="补充本次判断依据"
              rows={3}
              value={comment}
            />
          </label>
          {error && (
            <span className="message-hitl-error" role="alert">
              {error}
            </span>
          )}
          <div className="message-edit-actions">
            <button
              className="ghost-action compact-action"
              disabled={isSubmitting}
              onClick={closeDialog}
              type="button"
            >
              取消
            </button>
            <button
              className={dialog.decision === 'approve' ? 'primary-action compact-action' : 'danger-action compact-action'}
              disabled={isSubmitting}
              onClick={submitDecision}
              type="button"
            >
              {isSubmitting ? '提交中' : dialog.decision === 'approve' ? '提交批准' : '提交拒绝'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
