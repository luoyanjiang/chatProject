import { describe, expect, it } from 'vitest';
import { materializeChannelWorkArtifactsForTemplate } from './channelWorkArtifacts';

describe('channel work artifacts', () => {
  it('materializes opportunity discovery canvas and signal list defaults', () => {
    const result = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      sourceRefs: ['idea:idea-roi'],
      templateKind: 'opportunity_discovery',
    });

    expect(result.canvases).toEqual([
      expect.objectContaining({
        id: 'canvas-channel-sales-opportunity_discovery',
        channelId: 'channel-sales',
        purpose: 'opportunity_discovery',
        sourceRefs: ['channel:channel-sales', 'template:opportunity_discovery', 'idea:idea-roi'],
        title: '机会发现画布',
      }),
    ]);
    expect(result.canvasBlocks.map((block) => block.kind)).toEqual(['note', 'evidence']);
    expect(result.lists).toEqual([
      expect.objectContaining({
        id: 'list-channel-sales-signal_tracker',
        kind: 'signal_tracker',
        title: '信号追踪表',
      }),
    ]);
    expect(result.lists[0].fields.map((field) => field.id)).toEqual(['source', 'confidence', 'owner', 'status']);
    expect(result.listItems).toEqual([]);
  });

  it('materializes idea validation canvas plus experiment and decision lists', () => {
    const result = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      sourceRefs: ['idea:idea-roi', 'idea:idea-roi'],
      templateKind: 'idea_validation',
    });

    expect(result.canvases[0]).toMatchObject({
      id: 'canvas-channel-sales-idea_validation',
      purpose: 'idea_validation',
      sourceRefs: ['channel:channel-sales', 'template:idea_validation', 'idea:idea-roi'],
      title: 'Idea 验证画布',
    });
    expect(result.canvasBlocks.map((block) => block.kind)).toEqual(['assumption', 'experiment']);
    expect(result.lists.map((list) => list.kind)).toEqual(['experiment_tracker', 'decision_tracker']);
    expect(result.lists.flatMap((list) => list.fields.map((field) => field.id))).toEqual(
      expect.arrayContaining(['hypothesis', 'metric', 'decision', 'risk']),
    );
  });

  it('keeps unsupported templates empty until later P2/P3 slices implement them', () => {
    const result = materializeChannelWorkArtifactsForTemplate({
      actorId: 'member-sales-owner',
      channelId: 'channel-sales',
      now: '2026-05-28T10:00:00.000Z',
      templateKind: 'project_handoff',
    });

    expect(result).toEqual({
      canvasBlocks: [],
      canvases: [],
      listItems: [],
      lists: [],
    });
  });
});
