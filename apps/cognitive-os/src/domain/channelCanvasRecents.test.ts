import { describe, expect, it } from 'vitest';
import {
  getChannelCanvasRecentSourceRef,
  getRecentChannelCanvases,
  recordChannelCanvasRecentVisit,
} from './channelCanvasRecents';
import type { ChannelCanvas } from './types';

const buildCanvas = ({
  id,
  sourceRefs = ['channel:channel-sales'],
  title = 'Idea 验证文档',
}: {
  id: string;
  sourceRefs?: string[];
  title?: string;
}): ChannelCanvas => ({
  id,
  channelId: 'channel-sales',
  createdAt: '2026-06-20T05:00:00.000Z',
  createdBy: 'member-sales-owner',
  directoryPath: [],
  permissions: {
    allowExport: true,
    editorMemberIds: ['member-sales-owner'],
    viewerMemberIds: [],
    visibility: 'channel_members',
  },
  purpose: 'idea_validation',
  sourceRefs,
  status: 'active',
  title,
  updatedAt: '2026-06-20T05:00:00.000Z',
  updatedBy: 'member-sales-owner',
});

describe('channel canvas recents', () => {
  it('records the latest visit for one actor without removing another actor recent', () => {
    const canvas = buildCanvas({
      id: 'canvas-sales-validation',
      sourceRefs: [
        'channel:channel-sales',
        getChannelCanvasRecentSourceRef('member-sales-owner', 1000),
        getChannelCanvasRecentSourceRef('member-sales-analyst', 1500),
      ],
    });

    const nextCanvas = recordChannelCanvasRecentVisit({
      actorId: 'member-sales-owner',
      canvas,
      visitedAtMs: 2000,
    });

    expect(nextCanvas.sourceRefs).toEqual([
      'channel:channel-sales',
      getChannelCanvasRecentSourceRef('member-sales-analyst', 1500),
      getChannelCanvasRecentSourceRef('member-sales-owner', 2000),
    ]);
  });

  it('returns recent canvases sorted by latest visit and capped by limit', () => {
    const canvases = [
      buildCanvas({
        id: 'canvas-a',
        sourceRefs: ['channel:channel-sales', getChannelCanvasRecentSourceRef('member-sales-owner', 1000)],
        title: 'A',
      }),
      buildCanvas({
        id: 'canvas-b',
        sourceRefs: ['channel:channel-sales', getChannelCanvasRecentSourceRef('member-sales-owner', 3000)],
        title: 'B',
      }),
      buildCanvas({
        id: 'canvas-c',
        sourceRefs: ['channel:channel-sales', getChannelCanvasRecentSourceRef('member-sales-owner', 2000)],
        title: 'C',
      }),
    ];

    expect(getRecentChannelCanvases({ actorId: 'member-sales-owner', canvases, limit: 2 }).map((entry) => entry.canvas.id))
      .toEqual(['canvas-b', 'canvas-c']);
  });
});
