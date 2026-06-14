import { describe, expect, it } from 'vitest';
import {
  buildContextSnapshot,
  linkContextSignal,
  summarizeSubscriptionHealth,
  type ContextSignal,
  type ContextTopic,
  type DataSubscription,
} from './contextFabric';

const paymentTopic: ContextTopic = {
  id: 'topic-payment',
  name: '支付重构',
  type: 'domain',
  entityRefs: [{ id: 'entity-payment', type: 'product', label: '支付' }],
  subscriptions: ['sub-jira-payment', 'sub-github-payment'],
  channelIds: ['channel-b2c'],
  opportunityRefs: ['opportunity-payment-timeout'],
  ownerIds: ['member-product-owner'],
  createdAt: '2026-06-11T00:00:00.000Z',
  updatedAt: '2026-06-11T00:00:00.000Z',
};

const signal = (overrides: Partial<ContextSignal>): ContextSignal => ({
  id: 'context-signal-default',
  topicId: paymentTopic.id,
  source: 'jira',
  sourceRecordId: 'JIRA-100',
  sourceUrl: 'https://jira.example.com/browse/JIRA-100',
  eventType: 'issue.updated',
  title: '支付超时影响 B2C 结算',
  summary: '客户反馈结算链路出现 3 秒以上延迟。',
  rawData: {
    externalStatus: 'In Progress',
    assignee: 'delivery-owner',
    mutableDeliveryState: true,
  },
  entities: paymentTopic.entityRefs,
  importance: 'high',
  status: 'new',
  linkedItems: [],
  receivedAt: '2026-06-11T08:00:00.000Z',
  sourceTimestamp: '2026-06-11T07:55:00.000Z',
  permissionScope: ['channel:channel-b2c'],
  ...overrides,
});

describe('context fabric domain', () => {
  it('builds permission-scoped context snapshots from topic signals', () => {
    const snapshot = buildContextSnapshot({
      topic: paymentTopic,
      signals: [
        signal({
          id: 'signal-jira-visible',
          source: 'jira',
          importance: 'high',
          sourceTimestamp: '2026-06-11T08:10:00.000Z',
        }),
        signal({
          id: 'signal-github-visible',
          source: 'github',
          sourceRecordId: 'PR-77',
          eventType: 'pull_request.opened',
          title: '支付网关重试策略 PR',
          importance: 'critical',
          sourceTimestamp: '2026-06-11T08:20:00.000Z',
        }),
        signal({
          id: 'signal-private-hidden',
          source: 'scan',
          title: '竞品支付策略扫描',
          permissionScope: ['channel:executive-private'],
          importance: 'critical',
          sourceTimestamp: '2026-06-11T08:30:00.000Z',
        }),
      ],
      permissionScope: ['channel:channel-b2c'],
      createdBy: 'member-product-owner',
      now: '2026-06-11T09:00:00.000Z',
      maxSignals: 2,
      importance: ['high', 'critical'],
    });

    expect(snapshot).toMatchObject({
      id: 'context-snapshot-topic-payment-2026-06-11t09-00-00-000z',
      topicId: 'topic-payment',
      name: '支付重构 上下文快照',
      createdBy: 'member-product-owner',
      createdAt: '2026-06-11T09:00:00.000Z',
      opportunityRefs: ['opportunity-payment-timeout'],
      signalIds: ['signal-github-visible', 'signal-jira-visible'],
    });
    expect(snapshot.description).toContain('2 条可见信号');
    expect(snapshot.description).toContain('支付重构');
    expect(snapshot.documentRefs).toEqual([]);
    expect(snapshot.decisionRefs).toEqual([]);
    expect(snapshot.usageRefs).toEqual([]);
  });

  it('links context signals to SignalHub work artifacts without copying external truth', () => {
    const originalSignal = signal({
      id: 'signal-jira-timeout',
      linkedItems: [{ type: 'message', id: 'message-payment-risk' }],
    });

    const linkedSignal = linkContextSignal(originalSignal, {
      type: 'document',
      id: 'canvas-payment-retro',
    });
    const replayedSignal = linkContextSignal(linkedSignal, {
      type: 'document',
      id: 'canvas-payment-retro',
    });

    expect(originalSignal.linkedItems).toEqual([{ type: 'message', id: 'message-payment-risk' }]);
    expect(linkedSignal.linkedItems).toEqual([
      { type: 'message', id: 'message-payment-risk' },
      { type: 'document', id: 'canvas-payment-retro' },
    ]);
    expect(replayedSignal.linkedItems).toEqual(linkedSignal.linkedItems);
    expect(linkedSignal.rawData).toBe(originalSignal.rawData);
    expect(linkedSignal.sourceRecordId).toBe('JIRA-100');
    expect(linkedSignal.sourceUrl).toBe('https://jira.example.com/browse/JIRA-100');
  });

  it('summarizes subscription health by source and topic', () => {
    const subscriptions: DataSubscription[] = [
      {
        id: 'sub-jira-payment',
        topicId: 'topic-payment',
        source: 'jira',
        filters: [{ field: 'label', operator: 'equals', value: 'payment' }],
        entityIds: ['entity-payment'],
        eventTypes: ['issue.updated'],
        pollingIntervalSeconds: 300,
        transformName: 'jira-payment-signal',
        permissionScope: ['channel:channel-b2c'],
        status: 'active',
        lastSyncAt: '2026-06-11T08:00:00.000Z',
      },
      {
        id: 'sub-github-payment',
        topicId: 'topic-payment',
        source: 'github',
        filters: [{ field: 'repo', operator: 'in', value: ['checkout', 'billing'] }],
        entityIds: ['entity-payment'],
        eventTypes: ['pull_request.opened'],
        webhookEndpoint: '/webhooks/context/github/payment',
        transformName: 'github-payment-signal',
        permissionScope: ['channel:channel-b2c'],
        status: 'error',
        errorLog: 'signature mismatch',
      },
      {
        id: 'sub-jira-ops',
        topicId: 'topic-ops',
        source: 'jira',
        filters: [{ field: 'component', operator: 'contains', value: 'ops' }],
        entityIds: ['entity-ops'],
        eventTypes: ['incident.created'],
        transformName: 'jira-ops-signal',
        permissionScope: ['channel:channel-ops'],
        status: 'paused',
      },
    ];

    expect(summarizeSubscriptionHealth(subscriptions)).toEqual([
      {
        topicId: 'topic-payment',
        active: 1,
        paused: 0,
        error: 1,
        sources: ['github', 'jira'],
      },
      {
        topicId: 'topic-ops',
        active: 0,
        paused: 1,
        error: 0,
        sources: ['jira'],
      },
    ]);
  });
});
