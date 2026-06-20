import { describe, expect, it } from 'vitest';
import { buildSignalHubDirectoryDocuments } from './signalHubDirectoryDocuments';
import type { Channel, ChannelCanvas } from './types';

const buildChannel = (patch: Partial<Channel> & Pick<Channel, 'id' | 'name'>): Channel => {
  const { id, name, ...rest } = patch;

  return {
    aiMode: '协作',
    id,
    members: 4,
    name,
    status: patch.status ?? 'Active',
    summary: patch.summary ?? `${name} 协作频道`,
    type: '项目型',
    ...rest,
  };
};

const buildCanvas = (
  patch: Partial<ChannelCanvas> & Pick<ChannelCanvas, 'channelId' | 'id' | 'title'>,
): ChannelCanvas => ({
  channelId: patch.channelId,
  createdAt: '2026-06-20T06:00:00.000Z',
  createdBy: 'member-sales-owner',
  directoryPath: patch.directoryPath ?? ['频道文档'],
  id: patch.id,
  purpose: patch.purpose ?? 'custom',
  sourceRefs: patch.sourceRefs ?? [`channel:${patch.channelId}`],
  status: 'active',
  title: patch.title,
  updatedAt: '2026-06-20T06:00:00.000Z',
  updatedBy: 'member-sales-owner',
});

describe('signalHubDirectoryDocuments', () => {
  it('projects visible channel documents with path labels', () => {
    const documents = buildSignalHubDirectoryDocuments({
      canvases: [
        buildCanvas({
          channelId: 'channel-sales',
          directoryPath: ['频道文档', '验证档案'],
          id: 'canvas-sales-validation',
          title: 'Idea 验证文档',
        }),
        buildCanvas({
          channelId: 'channel-archived',
          id: 'canvas-archived',
          title: '归档文档',
        }),
      ],
      channels: [
        buildChannel({ id: 'channel-sales', name: 'B2C业务' }),
        buildChannel({ id: 'channel-archived', name: '归档频道', status: 'Archived' }),
      ],
    });

    expect(documents).toHaveLength(1);
    expect(documents[0]).toMatchObject({
      channel: { id: 'channel-sales' },
      canvas: { id: 'canvas-sales-validation' },
      pathLabel: '频道文档 / 验证档案 / Idea 验证文档',
    });
  });

  it('filters documents by channel, title, and path text', () => {
    const documents = buildSignalHubDirectoryDocuments({
      canvases: [
        buildCanvas({ channelId: 'channel-sales', id: 'canvas-sales-validation', title: 'Idea 验证文档' }),
        buildCanvas({ channelId: 'channel-ops', id: 'canvas-ops-review', title: '上线复盘' }),
      ],
      channels: [
        buildChannel({ id: 'channel-sales', name: 'B2C业务' }),
        buildChannel({ id: 'channel-ops', name: '运营复盘' }),
      ],
      query: '复盘',
    });

    expect(documents.map((document) => document.canvas.id)).toEqual(['canvas-ops-review']);
  });
});
