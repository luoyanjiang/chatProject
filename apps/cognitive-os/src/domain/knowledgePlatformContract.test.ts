import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  createMockKnowledgePlatformClient,
  handleKnowledgePlatformCallback,
} from './knowledgePlatformContract';

describe('knowledge platform contract', () => {
  it('searches context, resolves ontology refs, detects gaps, recommends patterns and syncs intake', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T10:00:00.000Z');
    const idea = snapshot.ideas.find((item) => item.id === 'idea-roi') ?? snapshot.ideas[0];
    const client = createMockKnowledgePlatformClient(snapshot, {
      now: () => '2026-05-23T10:05:00.000Z',
    });

    await expect(client.searchKnowledgeContext({ query: idea.title, channelId: idea.sourceChannelId })).resolves.toMatchObject({
      contexts: expect.arrayContaining([
        expect.objectContaining({
          ontologyRefs: expect.arrayContaining(['knowledge-budget-approval']),
        }),
      ]),
    });
    await expect(client.resolveOntologyRefs({ texts: ['预算审批', 'ROI 证明'] })).resolves.toMatchObject({
      ontologyRefs: expect.arrayContaining(['ontology:budget-approval', 'ontology:roi-proof']),
    });
    await expect(client.detectKnowledgeGaps({ idea })).resolves.toMatchObject({
      gaps: expect.arrayContaining([
        expect.objectContaining({
          recommendedAction: 'ask_ai_research',
        }),
      ]),
    });
    await expect(client.recommendReusablePatterns({ idea })).resolves.toMatchObject({
      patterns: expect.arrayContaining([
        expect.objectContaining({
          title: expect.stringContaining('ROI'),
        }),
      ]),
    });
    await expect(client.syncKnowledgeIntake({ channelId: idea.sourceChannelId, sourceRefs: ['idea:idea-roi'] })).resolves.toMatchObject({
      record: {
        direction: 'cognitive_os_to_knowledge',
        status: 'synced',
        sourceRefs: ['idea:idea-roi'],
      },
    });
  });

  it('turns knowledge callbacks into signals, blockers or recommended actions without mutating final state', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T10:00:00.000Z');

    const gap = handleKnowledgePlatformCallback(
      {
        id: 'callback-gap-roi',
        kind: 'knowledgeGapConfirmed',
        channelId: 'channel-sales',
        summary: '知识库确认预算审批 ROI 证明材料仍缺少行业样本。',
        ontologyRefs: ['ontology:roi-proof'],
        sourceRefs: ['idea:idea-roi'],
        occurredAt: '2026-05-23T10:10:00.000Z',
      },
      snapshot,
    );

    expect(gap.interactionRecord).toMatchObject({
      direction: 'knowledge_to_cognitive_os',
      id: 'knowledge-interaction-callback-gap-roi',
      status: 'received',
    });
    expect(gap.signals[0]).toMatchObject({
      channelIds: ['channel-sales'],
      recommendedAction: 'ask_ai_research',
      signalType: 'knowledge_gap',
      sourceRef: {
        type: 'knowledge_callback',
        id: 'callback-gap-roi',
      },
    });
    expect(gap.blockers).toEqual([]);
    expect(gap.snapshotPatch).toEqual({});

    const conflict = handleKnowledgePlatformCallback(
      {
        id: 'callback-conflict-roi',
        kind: 'ontologyConflictDetected',
        channelId: 'channel-sales',
        summary: '知识库发现“预算委员会”在 B2C 和 C2B 本体中的定义冲突。',
        ontologyRefs: ['ontology:budget-approval'],
        sourceRefs: ['opportunity:opp-budget-roi'],
        occurredAt: '2026-05-23T10:12:00.000Z',
      },
      snapshot,
    );

    expect(conflict.blockers).toEqual(['知识库发现“预算委员会”在 B2C 和 C2B 本体中的定义冲突。']);
    expect(conflict.recommendedActions).toEqual(['request_human_review']);
    expect(conflict.signals[0]).toMatchObject({
      recommendedAction: 'request_human_review',
      signalType: 'risk',
    });
  });
});
