import { describe, expect, it } from 'vitest';
import {
  applyChannelDefaultCanvasSelection,
  getChannelDefaultCanvasSourceRef,
  isChannelDefaultCanvas,
  resolveChannelDefaultCanvasId,
} from './channelDefaultCanvas';
import type { ChannelCanvas } from './types';

const buildCanvas = (input: Partial<ChannelCanvas> & Pick<ChannelCanvas, 'id' | 'channelId'>): ChannelCanvas => ({
  id: input.id,
  channelId: input.channelId,
  createdAt: '2026-06-20T03:00:00.000Z',
  createdBy: 'member-sales-owner',
  directoryPath: [],
  permissions: {
    allowExport: true,
    editorMemberIds: ['member-sales-owner'],
    viewerMemberIds: [],
    visibility: 'channel_members',
  },
  purpose: 'custom',
  sourceRefs: input.sourceRefs ?? [`channel:${input.channelId}`],
  status: 'active',
  title: input.title ?? 'Idea 验证文档',
  updatedAt: '2026-06-20T03:00:00.000Z',
  updatedBy: 'member-sales-owner',
});

describe('channel default canvas', () => {
  it('marks exactly one canvas as the default for a channel', () => {
    const first = buildCanvas({
      id: 'canvas-sales-validation',
      channelId: 'channel-sales',
      sourceRefs: ['channel:channel-sales', getChannelDefaultCanvasSourceRef('channel-sales')],
    });
    const second = buildCanvas({
      id: 'canvas-sales-brief',
      channelId: 'channel-sales',
    });

    const canvases = applyChannelDefaultCanvasSelection({
      canvasId: second.id,
      canvases: [first, second],
      channelId: 'channel-sales',
    });

    expect(isChannelDefaultCanvas(canvases[0])).toBe(false);
    expect(isChannelDefaultCanvas(canvases[1])).toBe(true);
    expect(resolveChannelDefaultCanvasId(canvases)).toBe('canvas-sales-brief');
  });

  it('can clear the default canvas without touching other channels', () => {
    const salesCanvas = buildCanvas({
      id: 'canvas-sales-validation',
      channelId: 'channel-sales',
      sourceRefs: ['channel:channel-sales', getChannelDefaultCanvasSourceRef('channel-sales')],
    });
    const opsCanvas = buildCanvas({
      id: 'canvas-ops-review',
      channelId: 'channel-ops',
      sourceRefs: ['channel:channel-ops', getChannelDefaultCanvasSourceRef('channel-ops')],
    });

    const canvases = applyChannelDefaultCanvasSelection({
      canvases: [salesCanvas, opsCanvas],
      channelId: 'channel-sales',
    });

    expect(isChannelDefaultCanvas(canvases[0])).toBe(false);
    expect(isChannelDefaultCanvas(canvases[1])).toBe(true);
  });
});
