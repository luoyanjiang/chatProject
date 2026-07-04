import { describe, expect, it } from 'vitest';
import { buildChannelCanvasSourceSummary } from './channelCanvasSourceSummary';
import type { ChannelCanvasBlock } from './types';

const createBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  id: 'block-source',
  body: '记录当前文档引用的协作来源。',
  canvasId: 'canvas-sales-validation',
  channelId: 'channel-sales',
  createdAt: '2026-06-22T10:00:00.000Z',
  createdBy: 'member-sales-owner',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '引用摘要',
  updatedAt: '2026-06-22T10:00:00.000Z',
  ...patch,
});

describe('buildChannelCanvasSourceSummary', () => {
  it('dedupes source refs and groups them by collaboration context', () => {
    const summary = buildChannelCanvasSourceSummary({
      blocks: [
        createBlock({
          id: 'block-message-agent',
          sourceRefs: [
            'message:message-sales-source-summary',
            'agenthub:execution:exec-sales-summary',
            'message:message-sales-source-summary',
          ],
          title: '访谈证据',
        }),
        createBlock({
          id: 'block-canvas-list',
          sourceRefs: ['canvas:canvas-sales-competitive', 'list:list-sales-decisions'],
          title: '竞品结论',
        }),
        createBlock({
          id: 'block-empty-title',
          sourceRefs: ['knowledge:policy-roi'],
          title: '   ',
        }),
        createBlock({
          id: 'block-unsourced',
          sourceRefs: [],
          title: '待补来源',
        }),
      ],
    });

    expect(summary).toEqual({
      blockCount: 4,
      groups: [
        {
          blockIds: ['block-message-agent'],
          blockTitles: ['访谈证据'],
          blockCount: 1,
          blockOverflowCount: 0,
          count: 1,
          kind: 'message',
          label: '消息',
        },
        {
          blockIds: ['block-canvas-list'],
          blockTitles: ['竞品结论'],
          blockCount: 1,
          blockOverflowCount: 0,
          count: 1,
          kind: 'document',
          label: '文档',
        },
        {
          blockIds: ['block-canvas-list'],
          blockTitles: ['竞品结论'],
          blockCount: 1,
          blockOverflowCount: 0,
          count: 1,
          kind: 'list',
          label: 'List',
        },
        {
          blockIds: ['block-message-agent'],
          blockTitles: ['访谈证据'],
          blockCount: 1,
          blockOverflowCount: 0,
          count: 1,
          kind: 'agent',
          label: 'Agent',
        },
        {
          blockIds: ['block-empty-title'],
          blockTitles: ['未命名块'],
          blockCount: 1,
          blockOverflowCount: 0,
          count: 1,
          kind: 'knowledge',
          label: '知识',
        },
      ],
      hasAgentSourceContext: true,
      hasExternalSourceContext: false,
      hasKnowledgeSourceContext: true,
      multiBlockSourceContextCount: 0,
      multiBlockSourceContextLabels: [],
      multiBlockSourceContextOverflowCount: 0,
      reusedSourceContextLabels: [],
      reusedSourceContextOverflowCount: 0,
      reusedSourceRefCount: 0,
      sourceContextCount: 5,
      sourceContextLabels: ['消息', '文档', 'List'],
      sourceContextOverflowCount: 2,
      sourceCoverageStatus: 'partial',
      sourcedBlockCount: 3,
      totalRefs: 5,
      unsourcedBlockIds: ['block-unsourced'],
      unsourcedBlockCount: 1,
      unsourcedBlockOverflowCount: 0,
      unsourcedBlockTitles: ['待补来源'],
    });
  });

  it('reports compact overflow when source and pending-source block previews are truncated', () => {
    const summary = buildChannelCanvasSourceSummary({
      blockTitleLimit: 2,
      blocks: [
        createBlock({
          id: 'block-message-1',
          sourceRefs: ['message:customer-1'],
          title: '客户证据 A',
        }),
        createBlock({
          id: 'block-message-2',
          sourceRefs: ['message:customer-2'],
          title: '客户证据 B',
        }),
        createBlock({
          id: 'block-message-3',
          sourceRefs: ['message:customer-3'],
          title: '客户证据 C',
        }),
        createBlock({
          id: 'block-unsourced-1',
          sourceRefs: [],
          title: '待补来源 A',
        }),
        createBlock({
          id: 'block-unsourced-2',
          sourceRefs: [],
          title: '待补来源 B',
        }),
        createBlock({
          id: 'block-unsourced-3',
          sourceRefs: [],
          title: '待补来源 C',
        }),
      ],
    });

    expect(summary.groups.find((group) => group.kind === 'message')).toMatchObject({
      blockIds: ['block-message-1', 'block-message-2'],
      blockCount: 3,
      blockOverflowCount: 1,
      blockTitles: ['客户证据 A', '客户证据 B'],
    });
    expect(summary.unsourcedBlockIds).toEqual(['block-unsourced-1', 'block-unsourced-2']);
    expect(summary.unsourcedBlockOverflowCount).toBe(1);
    expect(summary.unsourcedBlockTitles).toEqual(['待补来源 A', '待补来源 B']);
    expect(summary.sourceContextCount).toBe(1);
    expect(summary.sourceContextLabels).toEqual(['消息']);
    expect(summary.sourceContextOverflowCount).toBe(0);
    expect(summary.sourceCoverageStatus).toBe('partial');
    expect(summary.multiBlockSourceContextCount).toBe(1);
    expect(summary.multiBlockSourceContextLabels).toEqual(['消息']);
    expect(summary.multiBlockSourceContextOverflowCount).toBe(0);
    expect(summary.reusedSourceRefCount).toBe(0);
    expect(summary.reusedSourceContextLabels).toEqual([]);
    expect(summary.reusedSourceContextOverflowCount).toBe(0);
    expect(summary.hasAgentSourceContext).toBe(false);
    expect(summary.hasExternalSourceContext).toBe(false);
    expect(summary.hasKnowledgeSourceContext).toBe(false);
  });

  it('marks source coverage complete when every document block has a source ref', () => {
    const summary = buildChannelCanvasSourceSummary({
      blocks: [
        createBlock({
          id: 'block-message-1',
          sourceRefs: ['message:customer-1'],
          title: '客户证据',
        }),
        createBlock({
          id: 'block-agent-1',
          sourceRefs: ['agenthub:execution:exec-1'],
          title: 'Agent 结论',
        }),
      ],
    });

    expect(summary.sourceCoverageStatus).toBe('complete');
    expect(summary.sourceContextCount).toBe(2);
    expect(summary.sourceContextLabels).toEqual(['消息', 'Agent']);
    expect(summary.sourceContextOverflowCount).toBe(0);
    expect(summary.hasAgentSourceContext).toBe(true);
    expect(summary.hasExternalSourceContext).toBe(false);
    expect(summary.hasKnowledgeSourceContext).toBe(false);
    expect(summary.sourcedBlockCount).toBe(2);
    expect(summary.unsourcedBlockCount).toBe(0);
  });

  it('classifies confirmed agent draft refs into the agent source group', () => {
    const summary = buildChannelCanvasSourceSummary({
      blocks: [
        createBlock({
          id: 'block-agent-draft',
          sourceRefs: ['agent:document-agent-product_manager', 'agent-draft:agent-draft-canvas-1-1719990000000'],
          title: '产品经理 Agent 产出',
        }),
      ],
    });

    const agentGroup = summary.groups.find((group) => group.kind === 'agent');

    expect(summary.hasAgentSourceContext).toBe(true);
    expect(agentGroup?.count).toBe(2);
    expect(summary.groups.find((group) => group.kind === 'other')).toBeUndefined();
  });

  it('flags external and knowledge source contexts for governance cues', () => {
    const summary = buildChannelCanvasSourceSummary({
      blocks: [
        createBlock({
          id: 'block-external',
          sourceRefs: ['external-scan-digest:digest-1'],
          title: '外部扫描',
        }),
        createBlock({
          id: 'block-knowledge',
          sourceRefs: ['ontocore:knowledge-page-1'],
          title: '知识页',
        }),
      ],
    });

    expect(summary.hasAgentSourceContext).toBe(false);
    expect(summary.hasExternalSourceContext).toBe(true);
    expect(summary.hasKnowledgeSourceContext).toBe(true);
    expect(summary.sourceContextCount).toBe(2);
    expect(summary.sourceContextLabels).toEqual(['知识', '外部']);
  });

  it('keeps every citing block when multiple blocks share one source ref', () => {
    const summary = buildChannelCanvasSourceSummary({
      blockTitleLimit: 2,
      blocks: [
        createBlock({
          id: 'block-shared-source-1',
          sourceRefs: ['message:shared-customer-signal', 'message:shared-customer-signal'],
          title: '客户证据 A',
        }),
        createBlock({
          id: 'block-shared-source-2',
          sourceRefs: ['message:shared-customer-signal'],
          title: '客户证据 B',
        }),
        createBlock({
          id: 'block-shared-source-3',
          sourceRefs: ['message:shared-customer-signal'],
          title: '客户证据 C',
        }),
      ],
    });

    const messageGroup = summary.groups.find((group) => group.kind === 'message');

    expect(summary.totalRefs).toBe(1);
    expect(messageGroup).toMatchObject({
      blockIds: ['block-shared-source-1', 'block-shared-source-2'],
      blockCount: 3,
      blockOverflowCount: 1,
      blockTitles: ['客户证据 A', '客户证据 B'],
      count: 1,
      label: '消息',
    });
    expect(summary.multiBlockSourceContextCount).toBe(1);
    expect(summary.multiBlockSourceContextLabels).toEqual(['消息']);
    expect(summary.multiBlockSourceContextOverflowCount).toBe(0);
    expect(summary.reusedSourceRefCount).toBe(1);
    expect(summary.reusedSourceContextLabels).toEqual(['消息']);
    expect(summary.reusedSourceContextOverflowCount).toBe(0);
  });
});
