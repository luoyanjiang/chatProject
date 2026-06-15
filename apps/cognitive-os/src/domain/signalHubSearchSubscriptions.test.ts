import { describe, expect, it } from 'vitest';
import type { SignalHubSearchRecord } from './signalHubSearch';
import {
  buildSignalHubSearchSubscription,
  deleteSignalHubSearchSubscription,
  evaluateSignalHubSearchSubscriptions,
  markSignalHubSearchSubscriptionSeen,
  pauseSignalHubSearchSubscription,
  resumeSignalHubSearchSubscription,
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

  it('ignores its own subscription lifecycle audit records while evaluating new results', () => {
    const subscriptions: SignalHubSearchSubscription[] = [
      {
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'search-subscription-roi',
        lastSeenResultCount: 1,
        lastSeenSourceRefs: ['message:message-sales-2'],
        query: 'ROI',
        title: 'ROI',
      },
    ];
    const auditResult: SignalHubSearchRecord = {
      id: 'audit-search-subscription-created',
      kind: 'approval',
      searchableText: '我 创建搜索订阅 ROI',
      sourceRef: 'audit:audit-search-subscription-created',
      sourceRefs: ['search-subscription:search-subscription-roi', 'search-query:ROI'],
      summary: '我 创建搜索订阅 ROI',
      title: '我 创建搜索订阅 ROI',
      updatedAt: '2026-06-15T10:00:00.000Z',
    };

    const evaluations = evaluateSignalHubSearchSubscriptions({
      index: [...roiResults, auditResult],
      subscriptions,
    });

    expect(evaluations[0]).toEqual(
      expect.objectContaining({
        currentResultCount: 2,
        currentSourceRefs: expect.arrayContaining(['message:message-sales-2', 'opportunity:opp-budget-roi']),
        newResultCount: 1,
        newSourceRefs: ['opportunity:opp-budget-roi'],
      }),
    );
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

  it('pauses and resumes a saved search subscription without moving its seen baseline', () => {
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

    const pausedSubscriptions = pauseSignalHubSearchSubscription({
      now: '2026-06-15T10:10:00.000Z',
      subscriptionId: 'search-subscription-roi',
      subscriptions,
    });
    const pausedEvaluations = evaluateSignalHubSearchSubscriptions({
      index: roiResults,
      subscriptions: pausedSubscriptions,
    });

    expect(pausedSubscriptions[0]).toEqual({
      ...subscriptions[0],
      notificationStatus: 'paused',
      pausedAt: '2026-06-15T10:10:00.000Z',
    });
    expect(pausedEvaluations[0]).toEqual(
      expect.objectContaining({
        newResultCount: 1,
        newSourceRefs: ['opportunity:opp-budget-roi'],
        status: 'paused',
        summary: 'ROI 预算风险 已暂停提醒',
      }),
    );

    const resumedSubscriptions = resumeSignalHubSearchSubscription({
      subscriptionId: 'search-subscription-roi',
      subscriptions: pausedSubscriptions,
    });
    const resumedEvaluations = evaluateSignalHubSearchSubscriptions({
      index: roiResults,
      subscriptions: resumedSubscriptions,
    });

    expect(resumedSubscriptions[0]).toEqual({
      ...subscriptions[0],
      notificationStatus: 'active',
    });
    expect(resumedEvaluations[0]).toEqual(
      expect.objectContaining({
        newResultCount: 1,
        status: 'new_results',
      }),
    );
  });

  it('keeps a paused subscription paused even when the current query has no results', () => {
    const subscriptions: SignalHubSearchSubscription[] = [
      {
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'search-subscription-unknown',
        lastSeenResultCount: 0,
        lastSeenSourceRefs: [],
        notificationStatus: 'paused',
        pausedAt: '2026-06-15T10:10:00.000Z',
        query: '不存在的线索',
        title: '未知线索',
      },
    ];

    const evaluations = evaluateSignalHubSearchSubscriptions({
      index: roiResults,
      subscriptions,
    });

    expect(evaluations[0]).toEqual(
      expect.objectContaining({
        currentResultCount: 0,
        newResultCount: 0,
        status: 'paused',
        summary: '未知线索 已暂停提醒',
      }),
    );
  });

  it('deletes a saved search subscription by id', () => {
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

    expect(
      deleteSignalHubSearchSubscription({
        subscriptionId: 'search-subscription-roi',
        subscriptions,
      }),
    ).toEqual([subscriptions[1]]);
  });
});
