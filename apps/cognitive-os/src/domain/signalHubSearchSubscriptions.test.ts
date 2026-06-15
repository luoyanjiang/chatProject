import { describe, expect, it } from 'vitest';
import type { SignalHubSearchRecord } from './signalHubSearch';
import {
  buildSignalHubSearchSubscription,
  evaluateSignalHubSearchSubscriptions,
  markSignalHubSearchSubscriptionSeen,
  type SignalHubSearchSubscription,
} from './signalHubSearchSubscriptions';

const roiResults: SignalHubSearchRecord[] = [
  {
    channelId: 'channel-sales',
    channelName: 'B2B Sales',
    id: 'message-sales-2',
    kind: 'message',
    score: 7,
    searchableText: 'roi 预算审批阻塞',
    sourceRef: 'message:message-sales-2',
    summary: '预算审批阻塞更接近 ROI 证明不足，需要补齐客户案例。',
    title: '销售负责人 · ROI 证明不足',
    updatedAt: '2026-06-15T10:00:00.000Z',
  },
  {
    channelId: 'channel-sales',
    channelName: 'B2B Sales',
    id: 'opp-budget-roi',
    kind: 'opportunity',
    score: 7,
    searchableText: 'roi 预算委员会 机会',
    sourceRef: 'opportunity:opp-budget-roi',
    summary: '预算委员会需要 ROI 证明包，机会热度较高。',
    title: '预算委员会 ROI 证明包',
    updatedAt: '2026-06-15T10:01:00.000Z',
  },
];

describe('SignalHub search subscriptions', () => {
  it('builds a saved search subscription from visible search results', () => {
    const subscription = buildSignalHubSearchSubscription({
      now: '2026-06-15T10:05:00.000Z',
      query: ' ROI ',
      results: roiResults,
    });

    expect(subscription).toMatchObject({
      createdAt: '2026-06-15T10:05:00.000Z',
      id: 'search-subscription-roi-20260615100500000',
      lastSeenResultCount: 2,
      lastSeenSourceRefs: ['message:message-sales-2', 'opportunity:opp-budget-roi'],
      query: 'ROI',
      title: 'ROI',
    });
  });

  it('evaluates saved searches and reports newly visible results', () => {
    const subscriptions: SignalHubSearchSubscription[] = [
      {
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'search-subscription-roi',
        lastSeenResultCount: 1,
        lastSeenSourceRefs: ['message:message-sales-2'],
        query: 'ROI',
        title: 'ROI 预算风险',
      },
    ];

    const evaluations = evaluateSignalHubSearchSubscriptions({
      index: roiResults,
      subscriptions,
    });

    expect(evaluations).toEqual([
      expect.objectContaining({
        currentResultCount: 2,
        newResultCount: 1,
        newSourceRefs: ['opportunity:opp-budget-roi'],
        status: 'new_results',
        summary: 'ROI 预算风险 有 1 条新结果',
        subscription: subscriptions[0],
      }),
    ]);
  });

  it('marks a saved search subscription seen from the current evaluation baseline', () => {
    const subscriptions: SignalHubSearchSubscription[] = [
      {
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'search-subscription-roi',
        lastSeenResultCount: 1,
        lastSeenSourceRefs: ['message:message-sales-2'],
        query: 'ROI',
        title: 'ROI 预算风险',
      },
      {
        createdAt: '2026-06-15T09:10:00.000Z',
        id: 'search-subscription-budget',
        lastSeenResultCount: 0,
        lastSeenSourceRefs: [],
        query: '预算',
        title: '预算',
      },
    ];

    const nextSubscriptions = markSignalHubSearchSubscriptionSeen({
      currentResultCount: roiResults.length,
      currentSourceRefs: roiResults.map((result) => result.sourceRef),
      subscriptionId: 'search-subscription-roi',
      subscriptions,
    });

    expect(nextSubscriptions[0]).toEqual({
      ...subscriptions[0],
      lastSeenResultCount: 2,
      lastSeenSourceRefs: ['message:message-sales-2', 'opportunity:opp-budget-roi'],
    });
    expect(nextSubscriptions[1]).toBe(subscriptions[1]);
  });
});
