import { describe, expect, it } from 'vitest';
import { createChannelCanvasDocumentDiscussionActionProposals } from './channelCanvasDiscussionModel';
import {
  canConfirmChannelCanvasActionPacket,
  channelCanvasActionPacketKindLabels,
  channelCanvasActionPacketPermissionDisclosure,
  channelCanvasActionPacketReadOnlyLabel,
  channelCanvasActionPacketStatusLabels,
  createChannelCanvasActionPacket,
  createChannelCanvasActionPacketSelection,
  getChannelCanvasActionPacketConfirmLabel,
  getChannelCanvasDocumentDiscussionActionPacket,
  isChannelCanvasReadOnlyActionKind,
  reduceChannelCanvasActionPacket,
  toggleChannelCanvasActionPacketSelection,
  type ChannelCanvasActionPacketReceipt,
} from './channelCanvasActionPacketModel';

const proposals = createChannelCanvasDocumentDiscussionActionProposals('架构师 Agent');

const createReceipt = (actionId: string): ChannelCanvasActionPacketReceipt => ({
  actionId,
  executedAt: '2026-07-04T09:00:00.000Z',
  receiptId: `receipt-${actionId}`,
  summary: `已执行：${actionId}`,
});

describe('channel canvas action packet model', () => {
  it('labels the four action kinds in chinese and marks query_ontocore as read-only', () => {
    expect(channelCanvasActionPacketKindLabels).toEqual({
      create_list_item: '新建 List 条目',
      handoff_deliveryhub: '交接 DeliveryHub',
      propose_opportunity: '提议机会',
      query_ontocore: '查询 OntoCore',
    });
    expect(isChannelCanvasReadOnlyActionKind('query_ontocore')).toBe(true);
    expect(isChannelCanvasReadOnlyActionKind('create_list_item')).toBe(false);
    expect(isChannelCanvasReadOnlyActionKind('handoff_deliveryhub')).toBe(false);
    expect(isChannelCanvasReadOnlyActionKind('propose_opportunity')).toBe(false);
    expect(channelCanvasActionPacketPermissionDisclosure).toBe('权限披露：Agent 仅有草案权 · 写入需你确认 · 全程审计');
    expect(channelCanvasActionPacketReadOnlyLabel).toBe('只读 · 无需确认');
    expect(channelCanvasActionPacketStatusLabels).toEqual({
      executed: '已执行',
      partially_executed: '部分执行',
      pending: '需人工确认',
      rejected: '已拒绝',
    });
  });

  it('moves pending packets to executed when every action produced a receipt', () => {
    const next = reduceChannelCanvasActionPacket(createChannelCanvasActionPacket(), {
      decidedAt: '2026-07-04T09:00:00.000Z',
      receipts: proposals.map((proposal) => createReceipt(proposal.id)),
      totalActionCount: proposals.length,
      type: 'confirm',
    });

    expect(next.status).toBe('executed');
    expect(next.decidedAt).toBe('2026-07-04T09:00:00.000Z');
    expect(next.receipts).toHaveLength(proposals.length);
  });

  it('moves pending packets to partially_executed when only some actions ran', () => {
    const next = reduceChannelCanvasActionPacket(createChannelCanvasActionPacket(), {
      decidedAt: '2026-07-04T09:00:00.000Z',
      receipts: [createReceipt('action-create-list-item')],
      totalActionCount: proposals.length,
      type: 'confirm',
    });

    expect(next.status).toBe('partially_executed');
    expect(next.receipts).toHaveLength(1);
  });

  it('keeps pending packets unchanged when a confirm produced no receipts', () => {
    const packet = createChannelCanvasActionPacket();
    expect(
      reduceChannelCanvasActionPacket(packet, {
        decidedAt: '2026-07-04T09:00:00.000Z',
        receipts: [],
        totalActionCount: proposals.length,
        type: 'confirm',
      }),
    ).toBe(packet);
  });

  it('rejects pending packets without receipts and locks decided packets', () => {
    const rejected = reduceChannelCanvasActionPacket(createChannelCanvasActionPacket(), {
      decidedAt: '2026-07-04T09:00:00.000Z',
      type: 'reject',
    });
    expect(rejected).toEqual({
      decidedAt: '2026-07-04T09:00:00.000Z',
      receipts: [],
      status: 'rejected',
    });

    expect(
      reduceChannelCanvasActionPacket(rejected, {
        decidedAt: '2026-07-04T10:00:00.000Z',
        receipts: [createReceipt('action-create-list-item')],
        totalActionCount: proposals.length,
        type: 'confirm',
      }),
    ).toBe(rejected);
    const executed = reduceChannelCanvasActionPacket(createChannelCanvasActionPacket(), {
      decidedAt: '2026-07-04T09:00:00.000Z',
      receipts: proposals.map((proposal) => createReceipt(proposal.id)),
      totalActionCount: proposals.length,
      type: 'confirm',
    });
    expect(reduceChannelCanvasActionPacket(executed, { decidedAt: '2026-07-04T10:00:00.000Z', type: 'reject' })).toBe(
      executed,
    );
  });

  it('selects every action by default and toggles single actions', () => {
    const selection = createChannelCanvasActionPacketSelection(proposals);
    expect(selection).toEqual(proposals.map((proposal) => proposal.id));

    const withoutHandoff = toggleChannelCanvasActionPacketSelection(selection, 'action-handoff-deliveryhub');
    expect(withoutHandoff).not.toContain('action-handoff-deliveryhub');
    expect(withoutHandoff).toHaveLength(proposals.length - 1);
    expect(toggleChannelCanvasActionPacketSelection(withoutHandoff, 'action-handoff-deliveryhub')).toContain(
      'action-handoff-deliveryhub',
    );
  });

  it('counts only confirmable actions in the confirm label and treats query-only selections as read-only runs', () => {
    const allSelected = createChannelCanvasActionPacketSelection(proposals);
    expect(getChannelCanvasActionPacketConfirmLabel(proposals, allSelected)).toBe('确认执行 3 项');
    expect(
      getChannelCanvasActionPacketConfirmLabel(
        proposals,
        toggleChannelCanvasActionPacketSelection(allSelected, 'action-handoff-deliveryhub'),
      ),
    ).toBe('确认执行 2 项');
    expect(getChannelCanvasActionPacketConfirmLabel(proposals, ['action-query-ontocore'])).toBe('执行只读查询');
    expect(getChannelCanvasActionPacketConfirmLabel(proposals, [])).toBe('确认执行 0 项');

    expect(canConfirmChannelCanvasActionPacket(createChannelCanvasActionPacket(), allSelected)).toBe(true);
    expect(canConfirmChannelCanvasActionPacket(createChannelCanvasActionPacket(), [])).toBe(false);
    expect(
      canConfirmChannelCanvasActionPacket({ receipts: [], status: 'rejected' }, allSelected),
    ).toBe(false);
  });

  it('reads the persisted packet from the message and derives legacy per-action statuses', () => {
    const persisted = {
      decidedAt: '2026-07-04T09:00:00.000Z',
      receipts: [createReceipt('action-create-list-item')],
      status: 'partially_executed' as const,
    };
    expect(getChannelCanvasDocumentDiscussionActionPacket({ actionPacket: persisted, actionProposals: proposals })).toBe(
      persisted,
    );

    expect(getChannelCanvasDocumentDiscussionActionPacket({ actionProposals: proposals })).toEqual({
      receipts: [],
      status: 'pending',
    });

    const legacyPartiallyDecided = proposals.map((proposal) =>
      proposal.id === 'action-create-list-item'
        ? { ...proposal, resultLabel: '已创建 List item', status: 'done' as const }
        : proposal,
    );
    expect(getChannelCanvasDocumentDiscussionActionPacket({ actionProposals: legacyPartiallyDecided })).toEqual({
      receipts: [
        {
          actionId: 'action-create-list-item',
          receiptId: 'action-create-list-item',
          summary: '已创建 List item',
        },
      ],
      status: 'partially_executed',
    });

    const legacyFullyDecided = proposals.map((proposal) => ({ ...proposal, status: 'confirmed' as const }));
    expect(getChannelCanvasDocumentDiscussionActionPacket({ actionProposals: legacyFullyDecided }).status).toBe(
      'executed',
    );
  });
});
