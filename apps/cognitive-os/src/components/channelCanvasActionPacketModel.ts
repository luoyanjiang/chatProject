import type {
  ChannelCanvasActionPacketReceipt,
  ChannelCanvasActionPacketState,
  ChannelCanvasActionPacketStatus,
  ChannelCanvasDocumentDiscussionActionKind,
  ChannelCanvasDocumentDiscussionActionProposal,
  ChannelCanvasDocumentDiscussionMessage,
} from '../domain/types';

export type {
  ChannelCanvasActionPacketReceipt,
  ChannelCanvasActionPacketState,
  ChannelCanvasActionPacketStatus,
} from '../domain/types';

/** 行动包状态 pill 文案。 */
export const channelCanvasActionPacketStatusLabels: Record<ChannelCanvasActionPacketStatus, string> = {
  executed: '已执行',
  partially_executed: '部分执行',
  pending: '需人工确认',
  rejected: '已拒绝',
};

/** 四类动作的中文名（按 kind 显示，不依赖提案自带 label）。 */
export const channelCanvasActionPacketKindLabels: Record<ChannelCanvasDocumentDiscussionActionKind, string> = {
  create_list_item: '新建 List 条目',
  handoff_deliveryhub: '交接 DeliveryHub',
  propose_opportunity: '提议机会',
  query_ontocore: '查询 OntoCore',
};

/** 权限披露固定文案（对齐已接受的 demo）。 */
export const channelCanvasActionPacketPermissionDisclosure = '权限披露：Agent 仅有草案权 · 写入需你确认 · 全程审计';

/** 只读动作标记：查询类动作不写入任何系统，不算入需确认项。 */
export const channelCanvasActionPacketReadOnlyLabel = '只读 · 无需确认';

export const isChannelCanvasReadOnlyActionKind = (kind: ChannelCanvasDocumentDiscussionActionKind) =>
  kind === 'query_ontocore';

export const createChannelCanvasActionPacket = (): ChannelCanvasActionPacketState => ({
  receipts: [],
  status: 'pending',
});

/**
 * 读取消息上的行动包状态。2.4 之前逐项确认留下的旧 per-action status（confirmed/done）
 * 派生为已执行/部分执行的包状态，历史数据不会在新卡片上重新变成可确认。
 */
export const getChannelCanvasDocumentDiscussionActionPacket = (
  message: Pick<ChannelCanvasDocumentDiscussionMessage, 'actionPacket' | 'actionProposals'>,
): ChannelCanvasActionPacketState => {
  if (message.actionPacket) {
    return message.actionPacket;
  }

  const proposals = message.actionProposals ?? [];
  const decidedProposals = proposals.filter(
    (proposal) => proposal.status === 'confirmed' || proposal.status === 'done',
  );
  if (decidedProposals.length === 0) {
    return createChannelCanvasActionPacket();
  }

  return {
    receipts: decidedProposals.map((proposal) => ({
      actionId: proposal.id,
      receiptId: proposal.id,
      summary: proposal.resultLabel ?? `已确认：${proposal.label}`,
    })),
    status: decidedProposals.length === proposals.length ? 'executed' : 'partially_executed',
  };
};

export type ChannelCanvasActionPacketEvent =
  | { decidedAt: string; receipts: ChannelCanvasActionPacketReceipt[]; totalActionCount: number; type: 'confirm' }
  | { decidedAt: string; type: 'reject' };

/**
 * 行动包状态机：pending →（确认，按回执覆盖面）executed | partially_executed，或（拒绝）rejected。
 * 已决定的包不可再变更；确认但没有任何回执时保持 pending（执行方应先勾选至少一项）。
 */
export const reduceChannelCanvasActionPacket = (
  state: ChannelCanvasActionPacketState,
  event: ChannelCanvasActionPacketEvent,
): ChannelCanvasActionPacketState => {
  if (state.status !== 'pending') {
    return state;
  }

  switch (event.type) {
    case 'confirm':
      if (event.receipts.length === 0) {
        return state;
      }

      return {
        decidedAt: event.decidedAt,
        receipts: event.receipts,
        status: event.receipts.length >= event.totalActionCount ? 'executed' : 'partially_executed',
      };
    case 'reject':
      return { ...state, decidedAt: event.decidedAt, status: 'rejected' };
  }
};

/** 单项勾选默认全选。 */
export const createChannelCanvasActionPacketSelection = (
  proposals: ChannelCanvasDocumentDiscussionActionProposal[],
) => proposals.map((proposal) => proposal.id);

export const toggleChannelCanvasActionPacketSelection = (selectedActionIds: string[], actionId: string) =>
  selectedActionIds.includes(actionId)
    ? selectedActionIds.filter((id) => id !== actionId)
    : [...selectedActionIds, actionId];

/** 确认按钮文案：N 只统计选中的需确认（非只读）项；只剩查询时可直接执行。 */
export const getChannelCanvasActionPacketConfirmLabel = (
  proposals: ChannelCanvasDocumentDiscussionActionProposal[],
  selectedActionIds: string[],
) => {
  const selectedProposals = proposals.filter((proposal) => selectedActionIds.includes(proposal.id));
  const confirmableCount = selectedProposals.filter(
    (proposal) => !isChannelCanvasReadOnlyActionKind(proposal.kind),
  ).length;
  if (confirmableCount === 0 && selectedProposals.length > 0) {
    return '执行只读查询';
  }

  return `确认执行 ${confirmableCount} 项`;
};

export const canConfirmChannelCanvasActionPacket = (
  packet: ChannelCanvasActionPacketState,
  selectedActionIds: string[],
) => packet.status === 'pending' && selectedActionIds.length > 0;
