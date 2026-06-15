import { searchSignalHub, type SignalHubSearchRecord } from './signalHubSearch';

export type SignalHubSearchSubscriptionStatus = 'empty' | 'new_results' | 'paused' | 'steady';
export type SignalHubSearchSubscriptionNotificationStatus = 'active' | 'paused';

export interface SignalHubSearchSubscription {
  createdAt: string;
  id: string;
  lastSeenResultCount: number;
  lastSeenSourceRefs: string[];
  notificationStatus?: SignalHubSearchSubscriptionNotificationStatus;
  pausedAt?: string;
  query: string;
  title: string;
}

export interface SignalHubSearchSubscriptionEvaluation {
  currentResultCount: number;
  currentSourceRefs: string[];
  newResultCount: number;
  newSourceRefs: string[];
  status: SignalHubSearchSubscriptionStatus;
  subscription: SignalHubSearchSubscription;
  summary: string;
}

const compactTimestamp = (value: string) => value.replace(/\D/g, '');

const slugifyQuery = (query: string) =>
  query
    .trim()
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'search';

const sourceRefsFromResults = (results: SignalHubSearchRecord[]) => results.map((result) => result.sourceRef);

const isOwnLifecycleAuditResult = (result: SignalHubSearchRecord, subscriptionId: string) =>
  result.sourceRefs?.includes(`search-subscription:${subscriptionId}`) ?? false;

export function buildSignalHubSearchSubscription({
  now,
  query,
  results,
  title,
}: {
  now: string;
  query: string;
  results: SignalHubSearchRecord[];
  title?: string;
}): SignalHubSearchSubscription {
  const trimmedQuery = query.trim();
  const sourceRefs = sourceRefsFromResults(results);

  return {
    createdAt: now,
    id: `search-subscription-${slugifyQuery(trimmedQuery)}-${compactTimestamp(now)}`,
    lastSeenResultCount: results.length,
    lastSeenSourceRefs: sourceRefs,
    notificationStatus: 'active',
    query: trimmedQuery,
    title: title?.trim() || trimmedQuery,
  };
}

export function evaluateSignalHubSearchSubscriptions({
  index,
  subscriptions,
}: {
  index: SignalHubSearchRecord[];
  subscriptions: SignalHubSearchSubscription[];
}): SignalHubSearchSubscriptionEvaluation[] {
  return subscriptions.map((subscription) => {
    const currentResults = searchSignalHub(index, subscription.query).filter(
      (result) => !isOwnLifecycleAuditResult(result, subscription.id),
    );
    const currentSourceRefs = sourceRefsFromResults(currentResults);
    const seenSourceRefs = new Set(subscription.lastSeenSourceRefs);
    const newSourceRefs = currentSourceRefs.filter((sourceRef) => !seenSourceRefs.has(sourceRef));
    const isPaused = subscription.notificationStatus === 'paused';
    const status = isPaused
      ? 'paused'
      : currentResults.length === 0
        ? 'empty'
        : newSourceRefs.length > 0
          ? 'new_results'
          : 'steady';

    return {
      currentResultCount: currentResults.length,
      currentSourceRefs,
      newResultCount: newSourceRefs.length,
      newSourceRefs,
      status,
      subscription,
      summary:
        status === 'new_results'
          ? `${subscription.title} 有 ${newSourceRefs.length} 条新结果`
          : status === 'paused'
            ? `${subscription.title} 已暂停提醒`
          : `${subscription.title} 暂无新结果`,
    };
  });
}

export function markSignalHubSearchSubscriptionSeen({
  currentResultCount,
  currentSourceRefs,
  subscriptionId,
  subscriptions,
}: {
  currentResultCount: number;
  currentSourceRefs: string[];
  subscriptionId: string;
  subscriptions: SignalHubSearchSubscription[];
}): SignalHubSearchSubscription[] {
  const nextSourceRefs = Array.from(new Set(currentSourceRefs));

  return subscriptions.map((subscription) =>
    subscription.id === subscriptionId
      ? {
          ...subscription,
          lastSeenResultCount: currentResultCount,
          lastSeenSourceRefs: nextSourceRefs,
        }
      : subscription,
  );
}

export function pauseSignalHubSearchSubscription({
  now,
  subscriptionId,
  subscriptions,
}: {
  now: string;
  subscriptionId: string;
  subscriptions: SignalHubSearchSubscription[];
}): SignalHubSearchSubscription[] {
  return subscriptions.map((subscription) =>
    subscription.id === subscriptionId
      ? {
          ...subscription,
          notificationStatus: 'paused',
          pausedAt: now,
        }
      : subscription,
  );
}

export function resumeSignalHubSearchSubscription({
  subscriptionId,
  subscriptions,
}: {
  subscriptionId: string;
  subscriptions: SignalHubSearchSubscription[];
}): SignalHubSearchSubscription[] {
  return subscriptions.map((subscription) => {
    if (subscription.id !== subscriptionId) {
      return subscription;
    }

    const nextSubscription: SignalHubSearchSubscription = {
      ...subscription,
      notificationStatus: 'active',
    };

    delete nextSubscription.pausedAt;
    return nextSubscription;
  });
}

export function deleteSignalHubSearchSubscription({
  subscriptionId,
  subscriptions,
}: {
  subscriptionId: string;
  subscriptions: SignalHubSearchSubscription[];
}): SignalHubSearchSubscription[] {
  return subscriptions.filter((subscription) => subscription.id !== subscriptionId);
}
