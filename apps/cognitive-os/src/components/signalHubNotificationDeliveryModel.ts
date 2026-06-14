import type { UserChannelPreference } from '../domain/workspaceNavigation';
import type { SignalHubInboxItem } from './SignalHubInboxView';

export type SignalHubNotificationDeliveryMode = 'digest' | 'immediate' | 'suppressed';
export type SignalHubNotificationDeliveryStatus = 'queued' | 'scheduled' | 'suppressed';

export interface SignalHubNotificationDeliveryItem {
  id: string;
  channelId?: string;
  channelLabel?: string;
  createdAt: string;
  deliveryMode: SignalHubNotificationDeliveryMode;
  inboxItemId: string;
  priority: SignalHubInboxItem['priority'];
  reason?: 'channel_muted' | 'mentions_only';
  sourceRefs: string[];
  status: SignalHubNotificationDeliveryStatus;
  title: string;
}

export interface SignalHubNotificationDeliverySummary {
  digestCount: number;
  immediateCount: number;
  items: SignalHubNotificationDeliveryItem[];
  latestImmediateAt?: string;
  suppressedCount: number;
  totalCount: number;
}

export interface BuildSignalHubNotificationDeliverySummaryInput {
  inboxItems: SignalHubInboxItem[];
  userChannelPreferences: Record<string, UserChannelPreference>;
}

const channelIdFromSourceRefs = (sourceRefs: string[] = []) =>
  sourceRefs.find((sourceRef) => sourceRef.startsWith('channel:'))?.slice('channel:'.length);

const isImmediateMentionOrThread = (item: SignalHubInboxItem) =>
  item.kind === 'thread_reply' || (item.kind === 'mention' && item.sourceLabel !== '频道讨论');

const latestTimestamp = (values: string[]) =>
  values.length > 0 ? [...values].sort((left, right) => right.localeCompare(left))[0] : undefined;

export function buildSignalHubNotificationDeliverySummary({
  inboxItems,
  userChannelPreferences,
}: BuildSignalHubNotificationDeliverySummaryInput): SignalHubNotificationDeliverySummary {
  const items = inboxItems
    .filter((item) => item.requiresAction)
    .map((item): SignalHubNotificationDeliveryItem => {
      const sourceRefs = item.sourceRefs ?? [];
      const channelId = channelIdFromSourceRefs(sourceRefs);
      const preference = channelId ? userChannelPreferences[channelId] : undefined;
      const notificationLevel = preference?.notificationLevel ?? 'all';

      if (notificationLevel === 'mute') {
        return {
          id: `notification-delivery-${item.id}`,
          channelId,
          channelLabel: item.channelLabel,
          createdAt: item.createdAt,
          deliveryMode: 'suppressed',
          inboxItemId: item.id,
          priority: item.priority,
          reason: 'channel_muted',
          sourceRefs,
          status: 'suppressed',
          title: item.title,
        };
      }

      if (notificationLevel === 'digest') {
        return {
          id: `notification-delivery-${item.id}`,
          channelId,
          channelLabel: item.channelLabel,
          createdAt: item.createdAt,
          deliveryMode: 'digest',
          inboxItemId: item.id,
          priority: item.priority,
          sourceRefs,
          status: 'scheduled',
          title: item.title,
        };
      }

      if (notificationLevel === 'mentions' && !isImmediateMentionOrThread(item)) {
        return {
          id: `notification-delivery-${item.id}`,
          channelId,
          channelLabel: item.channelLabel,
          createdAt: item.createdAt,
          deliveryMode: 'suppressed',
          inboxItemId: item.id,
          priority: item.priority,
          reason: 'mentions_only',
          sourceRefs,
          status: 'suppressed',
          title: item.title,
        };
      }

      return {
        id: `notification-delivery-${item.id}`,
        channelId,
        channelLabel: item.channelLabel,
        createdAt: item.createdAt,
        deliveryMode: 'immediate',
        inboxItemId: item.id,
        priority: item.priority,
        sourceRefs,
        status: 'queued',
        title: item.title,
      };
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  const immediateItems = items.filter((item) => item.deliveryMode === 'immediate');

  return {
    digestCount: items.filter((item) => item.deliveryMode === 'digest').length,
    immediateCount: immediateItems.length,
    items,
    latestImmediateAt: latestTimestamp(immediateItems.map((item) => item.createdAt)),
    suppressedCount: items.filter((item) => item.deliveryMode === 'suppressed').length,
    totalCount: items.length,
  };
}
