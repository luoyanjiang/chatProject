import type { ChannelCanvasDocumentDiscussionActionProposal } from './channelCanvasDiscussionModel';

export function ChannelCanvasDocumentActionConfirmation({
  actionCandidate,
  onCancel,
  onConfirm,
}: {
  actionCandidate?: ChannelCanvasDocumentDiscussionActionProposal;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!actionCandidate) {
    return null;
  }

  return (
    <div className="slack-list-confirmation-layer">
      <div
        aria-label={`确认跨系统动作：${actionCandidate.label}`}
        aria-modal="true"
        className="slack-list-confirmation-dialog channel-canvas-action-confirmation"
        role="dialog"
      >
        <h4>确认跨系统动作：{actionCandidate.label}</h4>
        <p>该动作只在 SignalHub 中记录请求意图，不会直接修改 {actionCandidate.targetSystem} 的核心数据。</p>
        <p>{actionCandidate.description}</p>
        <div className="slack-list-confirmation-actions">
          <button className="ghost-action compact-action" onClick={onCancel} type="button">
            取消
          </button>
          <button className="danger-action compact-action" onClick={onConfirm} type="button">
            确认执行
          </button>
        </div>
      </div>
    </div>
  );
}
