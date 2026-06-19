import { describe, expect, it } from 'vitest';
import type { ChannelCanvasBlock } from '../domain/types';
import { buildChannelCanvasDocumentOutlineItems } from './channelCanvasDocumentOutlineModel';

const createBlock = (patch: Partial<ChannelCanvasBlock>): ChannelCanvasBlock => ({
  body: '',
  canvasId: 'canvas-sales',
  channelId: 'channel-sales',
  createdAt: '2026-06-20T00:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'block-sales',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '',
  updatedAt: '2026-06-20T00:00:00.000Z',
  ...patch,
});

describe('buildChannelCanvasDocumentOutlineItems', () => {
  it('orders blocks and falls back to kind labels for untitled blocks', () => {
    const items = buildChannelCanvasDocumentOutlineItems([
      createBlock({ id: 'block-2', kind: 'experiment', order: 2, sourceRefs: ['message:sales-1'], title: '' }),
      createBlock({ id: 'block-1', kind: 'assumption', order: 1, title: '验证假设' }),
    ]);

    expect(items).toEqual([
      {
        blockId: 'block-1',
        kindLabel: '假设',
        position: 1,
        sourceCount: 0,
        title: '验证假设',
      },
      {
        blockId: 'block-2',
        kindLabel: '实验',
        position: 2,
        sourceCount: 1,
        title: '实验 2',
      },
    ]);
  });
});
