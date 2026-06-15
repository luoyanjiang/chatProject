import type { SignalHubSearchSubscription } from './signalHubSearchSubscriptions';
import type { AuditEvent } from './types';

export type SignalHubSearchSubscriptionAuditOperation = 'created' | 'deleted' | 'paused' | 'resumed' | 'seen';

const auditActionByOperation = {
  created: 'search.subscription_created',
  deleted: 'search.subscription_deleted',
  paused: 'search.subscription_paused',
  resumed: 'search.subscription_resumed',
  seen: 'search.subscription_seen',
} satisfies Record<SignalHubSearchSubscriptionAuditOperation, AuditEvent['action']>;

const operationSummaryByOperation = {
  created: '创建搜索订阅',
  deleted: '取消搜索订阅',
  paused: '暂停搜索订阅提醒',
  resumed: '恢复搜索订阅提醒',
  seen: '标记搜索订阅新增结果已读',
} satisfies Record<SignalHubSearchSubscriptionAuditOperation, string>;

const compactTimestamp = (value: string) => value.replace(/\D/g, '');

export function buildSignalHubSearchSubscriptionAuditEvent({
  actor,
  currentResultCount,
  currentSourceRefs = [],
  now,
  operation,
  subscription,
}: {
  actor: string;
  currentResultCount?: number;
  currentSourceRefs?: string[];
  now: string;
  operation: SignalHubSearchSubscriptionAuditOperation;
  subscription: SignalHubSearchSubscription;
}): AuditEvent {
  const sourceRefs = Array.from(
    new Set([
      `search-subscription:${subscription.id}`,
      `search-query:${subscription.query}`,
      ...currentSourceRefs,
    ]),
  );

  return {
    action: auditActionByOperation[operation],
    actor,
    createdAt: now,
    id: `audit-search-subscription-${operation}-${subscription.id}-${compactTimestamp(now)}`,
    metadata: {
      currentResultCount,
      operation,
      query: subscription.query,
      sourceRefs,
      title: subscription.title,
    },
    sourceRefs,
    summary: `${actor} ${operationSummaryByOperation[operation]} ${subscription.title}`,
    targetId: subscription.id,
    targetType: 'SignalHubSearchSubscription',
  };
}
