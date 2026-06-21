import { describe, expect, it } from 'vitest';
import { buildChannelCanvasBacklinks } from './channelCanvasBacklinks';
import type { ChannelCanvas, ChannelCanvasBlock } from './types';

const createCanvas = (patch: Partial<ChannelCanvas>): ChannelCanvas => ({
  id: 'canvas-target',
  channelId: 'channel-sales',
  createdAt: '2026-06-22T10:00:00.000Z',
  createdBy: 'member-sales-owner',
  purpose: 'custom',
  sourceRefs: ['channel:channel-sales'],
  status: 'active',
  title: '目标文档',
  updatedAt: '2026-06-22T10:00:00.000Z',
  ...patch,
});

const createBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  id: 'block-source',
  body: '引用目标文档补充预算委员会证据。',
  canvasId: 'canvas-source',
  channelId: 'channel-sales',
  createdAt: '2026-06-22T10:00:00.000Z',
  createdBy: 'member-sales-owner',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: ['channel:channel-sales'],
  title: '引用目标文档',
  updatedAt: '2026-06-22T10:00:00.000Z',
  ...patch,
});

describe('buildChannelCanvasBacklinks', () => {
  it('returns blocks in other active documents that reference the target canvas', () => {
    const targetCanvas = createCanvas({ id: 'canvas-target', title: 'Idea 验证文档' });
    const sourceCanvas = createCanvas({ id: 'canvas-source', title: '竞品分析' });
    const archivedCanvas = createCanvas({ id: 'canvas-archived', status: 'archived', title: '归档文档' });
    const sourceBlock = createBlock({
      id: 'block-source',
      body: '引用目标文档补充预算委员会证据，并记录下一轮访谈问题。',
      sourceRefs: ['canvas:canvas-target', 'message:message-sales-1'],
    });

    expect(
      buildChannelCanvasBacklinks({
        blocks: [
          sourceBlock,
          createBlock({ id: 'block-self', canvasId: 'canvas-target', sourceRefs: ['canvas:canvas-target'] }),
          createBlock({ id: 'block-archived', canvasId: 'canvas-archived', sourceRefs: ['canvas:canvas-target'] }),
        ],
        canvasId: targetCanvas.id,
        canvases: [targetCanvas, sourceCanvas, archivedCanvas],
      }),
    ).toEqual([
      {
        blockId: 'block-source',
        blockKind: 'note',
        blockTitle: '引用目标文档',
        bodyPreview: '引用目标文档补充预算委员会证据，并记录下一轮访谈问题。',
        canvasId: 'canvas-source',
        canvasTitle: '竞品分析',
        sourceRefs: ['canvas:canvas-target', 'message:message-sales-1'],
      },
    ]);
  });
});
