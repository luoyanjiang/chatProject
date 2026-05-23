import { describe, expect, it } from 'vitest';
import { buildKnowledgeInteractionInbox } from './knowledgeInteractionInbox';
import { createInitialCognitiveOsSnapshot } from './mockApi';
import type { KnowledgeInteractionRecord, Signal } from './types';
import type { WorkflowOutboxItem } from './workflowOutbox';

describe('knowledge interaction inbox', () => {
  it('joins knowledge callbacks with generated signals and pending approval outbox items', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T10:00:00.000Z');
    const opportunity = snapshot.opportunities.find((item) => item.id === 'opp-budget-roi') ?? snapshot.opportunities[0];
    const record: KnowledgeInteractionRecord = {
      id: 'knowledge-interaction-callback-conflict-budget-approval',
      direction: 'knowledge_to_cognitive_os',
      status: 'received',
      summary: '知识库发现预算委员会定义与当前 ROI 证明材料冲突。',
      channelId: 'channel-sales',
      opportunityId: opportunity.id,
      knowledgeBaseRef: 'knowledge-budget-approval',
      ontologyRefs: ['ontology:budget-approval'],
      sourceRefs: [`opportunity:${opportunity.id}`],
      createdAt: '2026-05-23T10:12:00.000Z',
      updatedAt: '2026-05-23T10:12:00.000Z',
    };
    const signal: Signal = {
      id: 'signal-knowledge-callback-callback-conflict-budget-approval',
      title: record.summary,
      summary: record.summary,
      signalType: 'risk',
      sourceRef: {
        type: 'knowledge_callback',
        id: 'callback-conflict-budget-approval',
      },
      channelIds: ['channel-sales'],
      evidenceRefs: record.sourceRefs,
      ontologyRefs: record.ontologyRefs,
      confidence: 0.86,
      heat: 0.82,
      status: 'new',
      recommendedAction: 'request_human_review',
      sensitivity: 'internal',
      permission: {
        visibility: 'channel_members',
        sourceChannelId: 'channel-sales',
        requiresSourceChannelAdminConfirmation: true,
        requiresTargetChannelAdminConfirmation: true,
      },
      tags: ['ontologyConflictDetected'],
      relatedIdeaIds: [],
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
    const outboxItem: WorkflowOutboxItem = {
      id: 'outbox-human_approval-knowledge-interaction-callback-conflict-budget-approval',
      kind: 'human_approval',
      sourceId: record.id,
      sourceType: 'KnowledgeInteractionRecord',
      targetSystem: 'human-approval',
      status: 'queued',
      summary: '确认知识平台回调',
      payload: {},
      idempotencyKey: `knowledge_callback_review:${record.id}`,
      attempts: 0,
      maxAttempts: 3,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };

    expect(
      buildKnowledgeInteractionInbox({
        channels: snapshot.channels,
        interactions: [record],
        opportunities: snapshot.opportunities,
        outboxItems: [outboxItem],
        signals: [signal],
      }),
    ).toEqual([
      expect.objectContaining({
        id: record.id,
        callbackKind: 'ontologyConflictDetected',
        channelLabel: 'B2C',
        opportunityLabel: opportunity.title,
        pendingApproval: true,
        severity: 'critical',
        signalCount: 1,
      }),
    ]);
  });
});
