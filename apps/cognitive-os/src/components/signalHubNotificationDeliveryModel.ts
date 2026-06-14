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

export type SignalHubNotificationDeliveryIntentStatus = 'queued' | 'scheduled';
export type SignalHubNotificationDeliveryReceiptStatus =
  | 'delivered'
  | 'queued'
  | 'scheduled'
  | 'suppressed';

export interface SignalHubNotificationDeliveryIntent {
  id: string;
  channelId?: string;
  createdAt: string;
  deliveryItemId: string;
  deliveryMode: Exclude<SignalHubNotificationDeliveryMode, 'suppressed'>;
  idempotencyKey: string;
  inboxItemId: string;
  scheduledFor?: string;
  sourceRefs: string[];
  status: SignalHubNotificationDeliveryIntentStatus;
  title: string;
}

export interface SignalHubNotificationDeliveryReceipt {
  id: string;
  channelId?: string;
  deliveryItemId: string;
  deliveryMode: SignalHubNotificationDeliveryMode;
  idempotencyKey: string;
  inboxItemId: string;
  intentId?: string;
  reason?: SignalHubNotificationDeliveryItem['reason'];
  recordedAt: string;
  sourceRefs: string[];
  status: SignalHubNotificationDeliveryReceiptStatus;
}

export interface BuildSignalHubNotificationDeliveryBatchInput {
  digestScheduledFor?: string;
  existingReceipts?: SignalHubNotificationDeliveryReceipt[];
  items: SignalHubNotificationDeliveryItem[];
  now: string;
}

export interface SignalHubNotificationDeliveryBatch {
  intents: SignalHubNotificationDeliveryIntent[];
  receipts: SignalHubNotificationDeliveryReceipt[];
  replayedReceipts: SignalHubNotificationDeliveryReceipt[];
  skippedCount: number;
}

const channelIdFromSourceRefs = (sourceRefs: string[] = []) =>
  sourceRefs.find((sourceRef) => sourceRef.startsWith('channel:'))?.slice('channel:'.length);

const isImmediateMentionOrThread = (item: SignalHubInboxItem) =>
  item.kind === 'thread_reply' || (item.kind === 'mention' && item.sourceLabel !== '频道讨论');

const latestTimestamp = (values: string[]) =>
  values.length > 0 ? [...values].sort((left, right) => right.localeCompare(left))[0] : undefined;

const deliveryIdempotencyKey = (item: SignalHubNotificationDeliveryItem) =>
  `signalhub-notification-delivery:${item.deliveryMode}:${item.inboxItemId}`;

const deliveryIntentStatus = (
  mode: Exclude<SignalHubNotificationDeliveryMode, 'suppressed'>,
): SignalHubNotificationDeliveryIntentStatus => (mode === 'digest' ? 'scheduled' : 'queued');

const deliveryReceiptStatus = (item: SignalHubNotificationDeliveryItem): SignalHubNotificationDeliveryReceiptStatus => {
  if (item.deliveryMode === 'suppressed') {
    return 'suppressed';
  }

  return item.deliveryMode === 'digest' ? 'scheduled' : 'queued';
};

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

export function buildSignalHubNotificationDeliveryBatch({
  digestScheduledFor,
  existingReceipts = [],
  items,
  now,
}: BuildSignalHubNotificationDeliveryBatchInput): SignalHubNotificationDeliveryBatch {
  const existingReceiptByKey = new Map(existingReceipts.map((receipt) => [receipt.idempotencyKey, receipt]));
  const intents: SignalHubNotificationDeliveryIntent[] = [];
  const receipts: SignalHubNotificationDeliveryReceipt[] = [];
  const replayedReceipts: SignalHubNotificationDeliveryReceipt[] = [];

  for (const item of items) {
    const idempotencyKey = deliveryIdempotencyKey(item);
    const existingReceipt = existingReceiptByKey.get(idempotencyKey);

    if (existingReceipt) {
      replayedReceipts.push(existingReceipt);
      continue;
    }

    const receiptId = `notification-delivery-receipt-${item.inboxItemId}`;

    if (item.deliveryMode === 'suppressed') {
      receipts.push({
        id: receiptId,
        channelId: item.channelId,
        deliveryItemId: item.id,
        deliveryMode: item.deliveryMode,
        idempotencyKey,
        inboxItemId: item.inboxItemId,
        reason: item.reason,
        recordedAt: now,
        sourceRefs: item.sourceRefs,
        status: 'suppressed',
      });
      continue;
    }

    const intentId = `notification-delivery-intent-${item.inboxItemId}`;
    const status = deliveryIntentStatus(item.deliveryMode);
    intents.push({
      id: intentId,
      channelId: item.channelId,
      createdAt: now,
      deliveryItemId: item.id,
      deliveryMode: item.deliveryMode,
      idempotencyKey,
      inboxItemId: item.inboxItemId,
      ...(item.deliveryMode === 'digest' ? { scheduledFor: digestScheduledFor ?? now } : {}),
      sourceRefs: item.sourceRefs,
      status,
      title: item.title,
    });
    receipts.push({
      id: receiptId,
      channelId: item.channelId,
      deliveryItemId: item.id,
      deliveryMode: item.deliveryMode,
      idempotencyKey,
      inboxItemId: item.inboxItemId,
      intentId,
      recordedAt: now,
      sourceRefs: item.sourceRefs,
      status: deliveryReceiptStatus(item),
    });
  }

  return {
    intents,
    receipts,
    replayedReceipts,
    skippedCount: replayedReceipts.length,
  };
}
