import { describe, expect, it } from 'vitest';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { searchChannelCanvasDocuments } from './channelCanvasDocumentSearchModel';

const createCanvas = (patch: Partial<ChannelCanvas>): ChannelCanvas => ({
  channelId: 'channel-sales',
  createdAt: '2026-06-20T00:00:00.000Z',
  createdBy: 'member-sales-owner',
  directoryPath: ['频道文档'],
  id: 'canvas-sales',
  permissions: {
    allowExport: true,
    editorMemberIds: ['member-sales-owner'],
    viewerMemberIds: [],
    visibility: 'channel_members',
  },
  purpose: 'custom',
  sourceRefs: [],
  status: 'active',
  title: 'Untitled',
  updatedAt: '2026-06-20T00:00:00.000Z',
  updatedBy: 'member-sales-owner',
  ...patch,
});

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

describe('searchChannelCanvasDocuments', () => {
  it('matches document titles, paths, block titles, and rich-text body', () => {
    const canvases = [
      createCanvas({ id: 'canvas-validation', title: 'Idea 验证文档' }),
      createCanvas({ directoryPath: ['频道文档', '预算会材料'], id: 'canvas-budget', title: '预算会准备' }),
      createCanvas({ id: 'canvas-archive', title: '归档' }),
    ];
    const blocksByCanvasId = new Map<string, ChannelCanvasBlock[]>([
      [
        'canvas-validation',
        [createBlock({ body: '<strong>补齐 ROI 证据</strong>', canvasId: 'canvas-validation', title: '验证假设' })],
      ],
      ['canvas-budget', [createBlock({ canvasId: 'canvas-budget', title: '会议议程' })]],
    ]);

    expect(
      searchChannelCanvasDocuments({
        blocksByCanvasId,
        canvases,
        query: 'ROI',
      }),
    ).toMatchObject([{ canvasId: 'canvas-validation', matchLabel: '验证假设' }]);
    expect(
      searchChannelCanvasDocuments({
        blocksByCanvasId,
        canvases,
        query: '预算会',
      }).map((result) => result.canvasId),
    ).toEqual(['canvas-budget']);
    expect(
      searchChannelCanvasDocuments({
        blocksByCanvasId,
        canvases,
        query: 'Idea',
      }).map((result) => result.matchLabel),
    ).toEqual(['标题匹配']);
  });

  it('returns no results for empty queries', () => {
    expect(
      searchChannelCanvasDocuments({
        blocksByCanvasId: new Map(),
        canvases: [createCanvas({ id: 'canvas-validation', title: 'Idea 验证文档' })],
        query: '   ',
      }),
    ).toEqual([]);
  });
});
