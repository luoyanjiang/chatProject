import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import {
  buildKnowledgePlatformRequestEnvelope,
  createMockKnowledgePlatformClient,
  handleKnowledgePlatformCallback,
  knowledgeInteractionRecordV2Example,
  knowledgeInteractionRecordV2JsonSchema,
  ontologyChangeTaskCreatedCallbackExample,
  knowledgePlatformCallbackV2Example,
  knowledgePlatformCallbackV2JsonSchema,
  knowledgePlatformRequestEnvelopeExample,
  knowledgePlatformRequestEnvelopeJsonSchema,
  mapKnowledgeInteractionRecordV2ToLegacy,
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

  it('builds v1 envelopes and maps v2 interaction records back to the legacy UI record', () => {
    const envelope = buildKnowledgePlatformRequestEnvelope({
      actor: 'knowledge-admin',
      idempotencyKey: 'knowledge-sync:review:1',
      operation: 'syncKnowledgeIntake',
      payload: {
        sourceRefs: ['review:idea-roi'],
      },
      permissionScope: 'channel:channel-sales',
      purpose: '同步复盘知识包',
      sensitivity: 'internal',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
      occurredAt: '2026-05-25T11:00:00.000Z',
    });

    expect(envelope).toMatchObject({
      schemaVersion: 'knowledge-platform.request.v1',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
      operation: 'syncKnowledgeIntake',
      permissionScope: 'channel:channel-sales',
      idempotencyKey: 'knowledge-sync:review:1',
    });

    expect(
      mapKnowledgeInteractionRecordV2ToLegacy({
        id: 'knowledge-interaction-v2-1',
        tenantId: 'tenant-acme',
        workspaceId: 'ws-1',
        direction: 'outbound_sync',
        operation: 'syncKnowledgeIntake',
        sourceObjectType: 'review',
        sourceObjectId: 'review-idea-roi',
        channelId: 'channel-sales',
        ideaId: 'idea-roi',
        projectPackageId: 'pip-idea-roi',
        reviewId: 'review-idea-roi',
        permissionScope: 'channel:channel-sales',
        sensitivity: 'internal',
        requestedBy: 'knowledge-admin',
        status: 'succeeded',
        linkedKnowledgeIds: ['knowledge:roi-pattern'],
        ontologyRefs: ['ontology:roi-proof'],
        sourceRefs: ['review:idea-roi'],
        createdAt: '2026-05-25T11:00:00.000Z',
        completedAt: '2026-05-25T11:01:00.000Z',
      }),
    ).toMatchObject({
      id: 'knowledge-interaction-v2-1',
      direction: 'cognitive_os_to_knowledge',
      status: 'synced',
      channelId: 'channel-sales',
      knowledgeBaseRef: 'knowledge:roi-pattern',
      ontologyRefs: ['ontology:roi-proof'],
      sourceRefs: ['review:idea-roi'],
    });
  });

  it('accepts extended knowledge callback kinds for intake and ontology updates', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T11:00:00.000Z');
    const intakeAccepted = handleKnowledgePlatformCallback(
      {
        id: 'callback-intake-accepted',
        kind: 'intakeAccepted',
        channelId: 'channel-sales',
        knowledgeBaseRef: 'knowledge:roi-pattern',
        summary: '知识平台已接收 ROI 复盘知识包。',
        ontologyRefs: ['ontology:roi-proof'],
        sourceRefs: ['review:idea-roi'],
        occurredAt: '2026-05-25T11:05:00.000Z',
      },
      snapshot,
    );
    const ontologyUpdated = handleKnowledgePlatformCallback(
      {
        id: 'callback-ontology-updated',
        kind: 'ontologyRefUpdated',
        channelId: 'channel-sales',
        summary: '知识平台更新了 ROI 证明本体引用。',
        ontologyRefs: ['ontology:roi-proof:v2'],
        sourceRefs: ['idea:idea-roi'],
        occurredAt: '2026-05-25T11:10:00.000Z',
      },
      snapshot,
    );

    expect(intakeAccepted.signals[0]).toMatchObject({
      recommendedAction: 'observe',
      signalType: 'reuse_pattern',
      tags: ['intakeAccepted'],
    });
    expect(ontologyUpdated.signals[0]).toMatchObject({
      recommendedAction: 'request_human_review',
      signalType: 'risk',
      tags: ['ontologyRefUpdated'],
    });
  });

  it('treats ontology change task callbacks as review-required ontology risk signals', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-18T10:10:00.000Z');
    const result = handleKnowledgePlatformCallback(ontologyChangeTaskCreatedCallbackExample, snapshot);

    expect(result.blockers).toEqual(['预算审批概念需要补充 ROI 证据链语义']);
    expect(result.recommendedActions).toEqual(['request_human_review']);
    expect(result.signals[0]).toMatchObject({
      recommendedAction: 'request_human_review',
      signalType: 'risk',
      tags: ['ontologyChangeTaskCreated'],
    });
    expect(result.interactionRecord.summary).toBe('预算审批概念需要补充 ROI 证据链语义');
  });

  it('publishes machine-readable schemas and examples for knowledge platform integration handoff', () => {
    expect(knowledgePlatformRequestEnvelopeJsonSchema.required).toContain('permissionScope');
    expect(knowledgePlatformRequestEnvelopeJsonSchema.required).toContain('idempotencyKey');
    expect(knowledgePlatformRequestEnvelopeJsonSchema.properties.operation.enum).toContain('syncKnowledgeIntake');
    expect(knowledgePlatformRequestEnvelopeJsonSchema.properties.sensitivity.enum).toEqual([
      'public',
      'internal',
      'confidential',
      'restricted',
    ]);

    expect(knowledgePlatformCallbackV2JsonSchema.required).toContain('linkedKnowledgeIds');
    expect(knowledgePlatformCallbackV2JsonSchema.properties.kind.enum).toContain('ontologyConflictDetected');
    expect(knowledgePlatformCallbackV2JsonSchema.properties.kind.enum).toContain('ontologyChangeTaskCreated');
    expect(knowledgePlatformCallbackV2Example).toMatchObject({
      schemaVersion: 'knowledge-platform.callback.v2',
      kind: 'ontologyConflictDetected',
      permissionScope: 'channel:channel-sales',
    });
    expect(ontologyChangeTaskCreatedCallbackExample).toMatchObject({
      kind: 'ontologyChangeTaskCreated',
      priority: 'high',
      reviewUrl: 'https://ontocore.example.com/tasks/ontology-task-pr-123',
    });

    expect(knowledgeInteractionRecordV2JsonSchema.properties.direction.enum).toEqual([
      'outbound_query',
      'outbound_sync',
      'inbound_callback',
    ]);
    expect(knowledgeInteractionRecordV2JsonSchema.properties.status.enum).toContain('blocked');
    expect(knowledgeInteractionRecordV2Example).toMatchObject({
      direction: 'outbound_sync',
      operation: 'syncKnowledgeIntake',
      status: 'succeeded',
    });
    expect(knowledgePlatformRequestEnvelopeExample.payload).toMatchObject({
      interactionRecordRef: 'knowledge-interaction-sync-review-idea-roi',
      sourceRefs: ['review:idea-roi'],
    });
  });
});
