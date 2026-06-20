import { describe, expect, it } from 'vitest';
import {
  getChannelCanvasFavoriteSourceRef,
  isChannelCanvasFavoritedBy,
  toggleChannelCanvasFavorite,
} from './channelCanvasFavorites';
import type { ChannelCanvas } from './types';

const buildCanvas = (sourceRefs: string[] = ['channel:channel-sales']): ChannelCanvas => ({
  id: 'canvas-sales-validation',
  channelId: 'channel-sales',
  createdAt: '2026-06-20T04:00:00.000Z',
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
  title: 'Idea 验证文档',
  updatedAt: '2026-06-20T04:00:00.000Z',
  updatedBy: 'member-sales-owner',
});

describe('channel canvas favorites', () => {
  it('adds a user-scoped favorite source ref', () => {
    const canvas = toggleChannelCanvasFavorite({
      actorId: 'member-sales-owner',
      canvas: buildCanvas(),
    });

    expect(canvas.sourceRefs).toContain(getChannelCanvasFavoriteSourceRef('member-sales-owner'));
    expect(isChannelCanvasFavoritedBy(canvas, 'member-sales-owner')).toBe(true);
    expect(isChannelCanvasFavoritedBy(canvas, 'member-sales-analyst')).toBe(false);
  });

  it('removes the current user favorite source ref without dropping other refs', () => {
    const canvas = toggleChannelCanvasFavorite({
      actorId: 'member-sales-owner',
      canvas: buildCanvas([
        'channel:channel-sales',
        getChannelCanvasFavoriteSourceRef('member-sales-owner'),
        getChannelCanvasFavoriteSourceRef('member-sales-analyst'),
      ]),
    });

    expect(canvas.sourceRefs).toEqual([
      'channel:channel-sales',
      getChannelCanvasFavoriteSourceRef('member-sales-analyst'),
    ]);
  });
});
