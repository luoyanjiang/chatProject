import { describe, expect, it } from 'vitest';
import { buildSignalHubSearchSubscriptionAuditEvent } from './signalHubSearchSubscriptionAudit';
import type { SignalHubSearchSubscription } from './signalHubSearchSubscriptions';

const subscription: SignalHubSearchSubscription = {
  createdAt: '2026-06-15T09:00:00.000Z',
  id: 'search-subscription-roi',
  lastSeenResultCount: 1,
  lastSeenSourceRefs: ['message:message-sales-2'],
  query: 'ROI',
  title: 'ROI',
};

describe('SignalHub search subscription audit events', () => {
  it('builds an auditable lifecycle event with search scope source refs', () => {
    const event = buildSignalHubSearchSubscriptionAuditEvent({
      actor: '我',
      currentResultCount: 2,
      currentSourceRefs: ['message:message-sales-2', 'message:message-sales-2', 'opportunity:opp-budget-roi'],
      now: '2026-06-15T10:10:00.000Z',
      operation: 'paused',
      subscription,
    });

    expect(event).toEqual({
      action: 'search.subscription_paused',
      actor: '我',
      createdAt: '2026-06-15T10:10:00.000Z',
      id: 'audit-search-subscription-paused-search-subscription-roi-20260615101000000',
      metadata: {
        currentResultCount: 2,
        operation: 'paused',
        query: 'ROI',
        sourceRefs: [
          'search-subscription:search-subscription-roi',
          'search-query:ROI',
          'message:message-sales-2',
          'opportunity:opp-budget-roi',
        ],
        title: 'ROI',
      },
      sourceRefs: [
        'search-subscription:search-subscription-roi',
        'search-query:ROI',
        'message:message-sales-2',
        'opportunity:opp-budget-roi',
      ],
      summary: '我 暂停搜索订阅提醒 ROI',
      targetId: 'search-subscription-roi',
      targetType: 'SignalHubSearchSubscription',
    });
  });
});
