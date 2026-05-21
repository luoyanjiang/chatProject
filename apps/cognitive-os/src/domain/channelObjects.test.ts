import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import { buildChannelObjectIndex, buildChannelObjectIndexes } from './channelObjects';

describe('channel object model', () => {
  it('materializes opportunity lifecycle objects under a channel', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const index = buildChannelObjectIndex(snapshot, 'channel-sales', 'plane');

    expect(index).toMatchObject({
      channelId: 'channel-sales',
      channelName: '中型客户转化',
      targetSystem: 'plane',
    });
    expect(index.ideas.map((idea) => idea.id)).toEqual(['idea-roi']);
    expect(index.projectPackages.map((projectPackage) => projectPackage.ideaId)).toEqual(['idea-roi']);
    expect(index.handoffPayloads.map((handoff) => handoff.id)).toEqual(['handoff-pipeline-pip-idea-roi']);
    expect(index.reviewSessions.map((review) => review.id)).toEqual(['review-session-pip-idea-roi']);
    expect(index.handoffPayloads[0].targetSystem).toBe('project-management-system');
  });

  it('builds indexes for every channel without leaking objects across channels', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T00:00:00.000Z');
    const indexes = buildChannelObjectIndexes(snapshot, 'generic');
    const byChannel = new Map(indexes.map((index) => [index.channelId, index]));

    expect(byChannel.get('channel-sales')?.ideas.map((idea) => idea.id)).toEqual(['idea-roi']);
    expect(byChannel.get('channel-customer-insight')?.ideas.map((idea) => idea.id)).toEqual(['idea-channel-diff']);
    expect(byChannel.get('channel-review')?.ideas).toEqual([]);
    expect(byChannel.get('channel-review')?.projectPackages).toEqual([]);
  });
});
