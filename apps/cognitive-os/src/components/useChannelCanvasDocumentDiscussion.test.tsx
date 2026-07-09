/**
 * @vitest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  ChannelCanvas,
  ChannelCanvasDocumentDiscussionMessage,
  ChannelList,
  ChannelWorkspace,
} from '../domain/types';
import type { CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';
import { createChannelCanvasDocumentDiscussionActionProposals } from './channelCanvasDiscussionModel';
import { useChannelCanvasDocumentDiscussion } from './useChannelCanvasDocumentDiscussion';

const proposals = createChannelCanvasDocumentDiscussionActionProposals('架构师 Agent');
const actionIdByKind = Object.fromEntries(proposals.map((action) => [action.kind, action.id])) as Record<
  string,
  string
>;

const message: ChannelCanvasDocumentDiscussionMessage = {
  actionProposals: proposals,
  authorAgentRef: 'agent:document-agent-architect',
  authorLabel: '架构师 Agent',
  authorType: 'agent',
  id: 'discussion-msg-1',
  text: '把当前风险拆成后续动作并准备跨系统协作',
};

const canvas: ChannelCanvas = {
  channelId: 'channel-sales',
  createdAt: '2026-07-05T00:00:00.000Z',
  createdBy: 'member-1',
  discussionMessages: [message],
  id: 'canvas-idea',
  purpose: 'idea_validation',
  sourceRefs: ['ontocore:ri.ontology.main.object.account-42'],
  status: 'active',
  title: 'Idea 验证文档',
  updatedAt: '2026-07-05T00:00:00.000Z',
};

const activeList = { id: 'list-1', status: 'active', title: '任务表' } as unknown as ChannelList;
const workspace = { lists: [activeList], participants: [] } as unknown as Pick<
  ChannelWorkspace,
  'lists' | 'participants'
>;

const resolvedResult: CognitiveOsOntoCoreResolveResult = {
  configured: true,
  notFound: [],
  items: [
    {
      rid: 'ri.ontology.main.object.account-42',
      objectTypeRid: 'ri.ontology.main.object-type.account',
      ontologyRid: 'ri.ontology.main.ontology.core',
      primaryKey: 'account-42',
      displayName: 'Acme 大客户',
      summary: '战略客户',
      keyProps: [],
      url: 'https://ontocore.example.com/objects/account-42',
      asOf: '2026-07-05T00:00:00.000Z',
      markings: [],
    },
  ],
};

function renderDiscussionHook(
  overrides: Partial<Parameters<typeof useChannelCanvasDocumentDiscussion>[0]> = {},
) {
  const onCreateListItem = vi.fn().mockReturnValue('list-item-created');
  const onUpdateListItem = vi.fn();
  const onUpdateCanvas = vi.fn();
  const onRecordActionPacketDecision = vi.fn();
  const rendered = renderHook(() =>
    useChannelCanvasDocumentDiscussion({
      activeCanvas: canvas,
      activeCanvasBlocks: [],
      managedAgents: [],
      onCreateBlock: vi.fn(),
      onCreateListItem,
      onRecordActionPacketDecision,
      onUpdateBlock: vi.fn(),
      onUpdateCanvas,
      onUpdateListItem,
      selectSingleBlock: vi.fn(),
      workspace,
      ...overrides,
    }),
  );
  return { rendered, onCreateListItem, onUpdateListItem, onUpdateCanvas, onRecordActionPacketDecision };
}

const confirm = async (
  rendered: ReturnType<typeof renderDiscussionHook>['rendered'],
  actionIds: string[],
) => {
  await act(async () => {
    await rendered.result.current.handleConfirmDocumentDiscussionActionPacket(message.id, actionIds);
  });
};

describe('useChannelCanvasDocumentDiscussion action packet execution', () => {
  it('keeps create_list_item as the real-execution template', async () => {
    const { rendered, onCreateListItem, onRecordActionPacketDecision } = renderDiscussionHook();
    await confirm(rendered, [actionIdByKind.create_list_item]);

    expect(onCreateListItem).toHaveBeenCalledWith('list-1');
    const receipts = onRecordActionPacketDecision.mock.calls[0][0].receipts;
    expect(receipts).toHaveLength(1);
    expect(receipts[0]).toMatchObject({
      receiptId: 'list-item-created',
      summary: '已创建 List 条目：架构师 Agent 后续动作',
    });
  });

  it('routes handoff and propose to the downstream executor and records real receipts', async () => {
    const onExecuteActionPacketDownstream = vi.fn((input) =>
      input.kind === 'handoff_deliveryhub'
        ? { receiptId: 'connector-job-x', summary: '已提交交接 · job connector-job-x · 待执行系统回执' }
        : { receiptId: 'opp-1', summary: '已提议机会：Idea 验证文档 · 架构师 Agent 机会提案' },
    );
    const { rendered, onRecordActionPacketDecision } = renderDiscussionHook({ onExecuteActionPacketDownstream });
    await confirm(rendered, [actionIdByKind.handoff_deliveryhub, actionIdByKind.propose_opportunity]);

    expect(onExecuteActionPacketDownstream).toHaveBeenCalledTimes(2);
    expect(onExecuteActionPacketDownstream.mock.calls[0][0]).toMatchObject({
      agentRef: 'agent:document-agent-architect',
      canvasId: 'canvas-idea',
      canvasTitle: 'Idea 验证文档',
      messageId: 'discussion-msg-1',
    });
    const receipts = onRecordActionPacketDecision.mock.calls[0][0].receipts;
    expect(receipts.map((receipt: { receiptId: string }) => receipt.receiptId).sort()).toEqual([
      'connector-job-x',
      'opp-1',
    ]);
  });

  it('resolves query_ontocore into an entity-summary receipt via the resolver', async () => {
    const onResolveOntoCoreRefs = vi.fn().mockResolvedValue(resolvedResult);
    const { rendered, onRecordActionPacketDecision } = renderDiscussionHook({ onResolveOntoCoreRefs });
    await confirm(rendered, [actionIdByKind.query_ontocore]);

    expect(onResolveOntoCoreRefs).toHaveBeenCalledWith(['ri.ontology.main.object.account-42']);
    const receipts = onRecordActionPacketDecision.mock.calls[0][0].receipts;
    expect(receipts[0].summary).toBe(
      '已解析 1 个 OntoCore 实体：Acme 大客户（ri.ontology.main.object-type.account）',
    );
  });

  it('degrades gracefully when OntoCore and downstream executor are not wired', async () => {
    const { rendered, onRecordActionPacketDecision } = renderDiscussionHook();
    await confirm(rendered, [
      actionIdByKind.query_ontocore,
      actionIdByKind.handoff_deliveryhub,
      actionIdByKind.propose_opportunity,
    ]);

    const receipts = onRecordActionPacketDecision.mock.calls[0][0].receipts;
    const summaries = receipts.map((receipt: { summary: string }) => receipt.summary);
    // 未接入不阻塞：三项仍产出降级回执
    expect(receipts).toHaveLength(3);
    expect(summaries).toContain('OntoCore 未接入，已记录只读查询意图');
    expect(summaries).toContain('已记录交接意图，等待 DeliveryHub 确认接收');
    expect(summaries).toContain('已记录机会提案，等待人工进入机会流程');
  });
});
