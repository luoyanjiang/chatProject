import { useState } from 'react';
import { Bot } from 'lucide-react';

import { Badge } from './commonUi';
import {
  canConfirmChannelCanvasActionPacket,
  channelCanvasActionPacketKindLabels,
  channelCanvasActionPacketPermissionDisclosure,
  channelCanvasActionPacketReadOnlyLabel,
  channelCanvasActionPacketStatusLabels,
  createChannelCanvasActionPacketSelection,
  getChannelCanvasActionPacketConfirmLabel,
  getChannelCanvasDocumentDiscussionActionPacket,
  isChannelCanvasReadOnlyActionKind,
  toggleChannelCanvasActionPacketSelection,
  type ChannelCanvasActionPacketStatus,
} from './channelCanvasActionPacketModel';
import type { ChannelCanvasDocumentDiscussionMessage } from './channelCanvasDiscussionModel';

const statusBadgeTones: Record<ChannelCanvasActionPacketStatus, 'accent' | 'neutral' | 'positive' | 'warn'> = {
  executed: 'positive',
  partially_executed: 'accent',
  pending: 'warn',
  rejected: 'neutral',
};

/**
 * 行动包行内 HITL 卡：Agent 讨论消息携带的动作提议在消息下方渲染为可逐项勾选的行动包，
 * 人工「确认执行/拒绝」后状态与回执持久化在讨论消息上；确认前不写入任何系统。
 */
export function ChannelCanvasActionPacketCard({
  message,
  onConfirm,
  onReject,
}: {
  message: ChannelCanvasDocumentDiscussionMessage;
  onConfirm: (messageId: string, selectedActionIds: string[]) => void;
  onReject: (messageId: string) => void;
}) {
  const proposals = message.actionProposals ?? [];
  const [selectedActionIds, setSelectedActionIds] = useState(() =>
    createChannelCanvasActionPacketSelection(proposals),
  );
  if (proposals.length === 0) {
    return null;
  }

  const packet = getChannelCanvasDocumentDiscussionActionPacket(message);
  const isPending = packet.status === 'pending';
  const receiptByActionId = new Map(packet.receipts.map((receipt) => [receipt.actionId, receipt]));

  return (
    <section
      aria-label={`行动包草案：${message.authorLabel}`}
      className="slack-canvas-action-packet-card"
      role="region"
    >
      <header className="slack-canvas-action-packet-header">
        <span className="slack-canvas-action-packet-avatar" aria-hidden="true">
          <Bot size={13} />
        </span>
        <strong>{message.authorLabel}</strong>
        <span className="slack-canvas-action-packet-kicker">行动包草案</span>
        <Badge tone={statusBadgeTones[packet.status]}>{channelCanvasActionPacketStatusLabels[packet.status]}</Badge>
      </header>

      <ul aria-label={`行动包动作清单：${message.authorLabel}`} className="slack-canvas-action-packet-items">
        {proposals.map((action) => {
          const kindLabel = channelCanvasActionPacketKindLabels[action.kind];
          const receipt = receiptByActionId.get(action.id);
          return (
            <li className="slack-canvas-action-packet-item" key={action.id}>
              {isPending ? (
                <input
                  aria-label={`选择动作：${kindLabel}`}
                  checked={selectedActionIds.includes(action.id)}
                  onChange={() =>
                    setSelectedActionIds((current) => toggleChannelCanvasActionPacketSelection(current, action.id))
                  }
                  type="checkbox"
                />
              ) : null}
              <div className="slack-canvas-action-packet-item-body">
                <div className="slack-canvas-action-packet-item-title">
                  <strong>{kindLabel}</strong>
                  {isChannelCanvasReadOnlyActionKind(action.kind) ? (
                    <span className="slack-canvas-action-packet-readonly">{channelCanvasActionPacketReadOnlyLabel}</span>
                  ) : null}
                </div>
                <p>{action.description}</p>
                {!isPending ? (
                  <small className="slack-canvas-action-packet-item-result">
                    {receipt ? receipt.summary : '未执行'}
                  </small>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="slack-canvas-action-packet-disclosure">{channelCanvasActionPacketPermissionDisclosure}</p>

      {isPending ? (
        <div aria-label={`行动包操作：${message.authorLabel}`} className="slack-canvas-action-packet-actions" role="group">
          <button
            className="primary-action compact-action"
            disabled={!canConfirmChannelCanvasActionPacket(packet, selectedActionIds)}
            onClick={() => onConfirm(message.id, selectedActionIds)}
            type="button"
          >
            {getChannelCanvasActionPacketConfirmLabel(proposals, selectedActionIds)}
          </button>
          <button className="ghost-action compact-action" onClick={() => onReject(message.id)} type="button">
            拒绝
          </button>
        </div>
      ) : null}

      {packet.receipts.length > 0 ? (
        <div aria-label={`执行回执：${message.authorLabel}`} className="slack-canvas-action-packet-receipts" role="group">
          {packet.receipts.map((receipt) => (
            <p key={receipt.actionId}>
              <span>{receipt.summary}</span>
              <code>回执 {receipt.receiptId}</code>
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
