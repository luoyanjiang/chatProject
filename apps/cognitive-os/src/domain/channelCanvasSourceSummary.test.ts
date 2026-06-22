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
          count: 1,
          kind: 'message',
          label: '消息',
        },
        {
          blockIds: ['block-canvas-list'],
          blockTitles: ['竞品结论'],
          count: 1,
          kind: 'document',
          label: '文档',
        },
        {
          blockIds: ['block-canvas-list'],
          blockTitles: ['竞品结论'],
          count: 1,
          kind: 'list',
          label: 'List',
        },
        {
          blockIds: ['block-message-agent'],
          blockTitles: ['访谈证据'],
          count: 1,
          kind: 'agent',
          label: 'Agent',
        },
        {
          blockIds: ['block-empty-title'],
          blockTitles: ['未命名块'],
          count: 1,
          kind: 'knowledge',
          label: '知识',
        },
      ],
      sourcedBlockCount: 3,
      totalRefs: 5,
      unsourcedBlockIds: ['block-unsourced'],
      unsourcedBlockCount: 1,
      unsourcedBlockTitles: ['待补来源'],
    });
  });
});
