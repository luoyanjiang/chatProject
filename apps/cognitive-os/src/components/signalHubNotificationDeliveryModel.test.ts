import { describe, expect, it } from 'vitest';
import type { SignalHubInboxItem } from './SignalHubInboxView';
import {
  buildSignalHubNotificationDeliveryBatch,
  buildSignalHubNotificationDeliverySummary,
  type SignalHubNotificationDeliveryReceipt,
} from './signalHubNotificationDeliveryModel';
import type { UserChannelPreference } from '../domain/workspaceNavigation';

describe('buildSignalHubNotificationDeliverySummary', () => {
  it('projects inbox items into immediate, digest, and suppressed notification delivery states', () => {
    const inboxItems: SignalHubInboxItem[] = [
      {
        actionLabel: '打开消息',
        channelLabel: 'Sales',
        createdAt: '2026-06-14T15:00:00.000Z',
        id: 'inbox-mention-sales',
        kind: 'mention',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: '提及我',
        sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
        summary: '请确认 ROI 证明包。',
        title: '频道消息提及你',
      },
      {
        actionLabel: '打开线程',
        channelLabel: 'Support',
        createdAt: '2026-06-14T15:03:00.000Z',
        id: 'inbox-thread-support',
        kind: 'thread_reply',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: '线程回复',
        sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
        summary: '客户升级线程有新回复。',
        title: '线程有新回复',
      },
      {
        actionLabel: '打开消息',
        channelLabel: 'Finance',
        createdAt: '2026-06-14T15:05:00.000Z',
        id: 'inbox-mention-muted',
        kind: 'mention',
        priority: 'P1',
        requiresAction: true,
        sourceLabel: '提及我',
        sourceRefs: ['channel:channel-muted', 'message:message-muted-1'],
        summary: '静音频道里的消息。',
        title: '频道消息提及你',
      },
      {
        actionLabel: '查看线程沉淀',
        channelLabel: 'Sales',
        createdAt: '2026-06-14T15:06:00.000Z',
        id: 'inbox-thread-artifact',
        kind: 'thread_artifact',
        priority: 'P2',
        requiresAction: false,
        sourceLabel: '线程沉淀',
        sourceRefs: ['channel:channel-sales', 'thread:thread-sales-artifact'],
        summary: '线程已沉淀为工作产物。',
        title: '线程已沉淀为工作产物',
      },
    ];
    const userChannelPreferences: Record<string, UserChannelPreference> = {
      'channel-muted': {
        channelId: 'channel-muted',
        isFollowed: false,
        isJoined: true,
        isPinned: false,
        notificationLevel: 'mute',
      },
      'channel-sales': {
        channelId: 'channel-sales',
        isFollowed: false,
        isJoined: true,
        isPinned: true,
        notificationLevel: 'all',
      },
      'channel-support': {
        channelId: 'channel-support',
        isFollowed: true,
        isJoined: false,
        isPinned: false,
        notificationLevel: 'digest',
      },
    };

    const summary = buildSignalHubNotificationDeliverySummary({
      inboxItems,
      userChannelPreferences,
    });

    expect(summary).toMatchObject({
      digestCount: 1,
      immediateCount: 1,
      suppressedCount: 1,
      totalCount: 3,
    });
    expect(summary.latestImmediateAt).toBe('2026-06-14T15:00:00.000Z');
    expect(summary.items.map((item) => [item.inboxItemId, item.deliveryMode, item.status])).toEqual([
      ['inbox-mention-muted', 'suppressed', 'suppressed'],
      ['inbox-thread-support', 'digest', 'scheduled'],
      ['inbox-mention-sales', 'immediate', 'queued'],
    ]);
    expect(summary.items.find((item) => item.inboxItemId === 'inbox-mention-muted')).toMatchObject({
      channelId: 'channel-muted',
      reason: 'channel_muted',
    });
    expect(summary.items.some((item) => item.inboxItemId === 'inbox-thread-artifact')).toBe(false);
  });

  it('builds idempotent delivery intents and local receipts for auditable notification processing', () => {
    const deliverySummary = buildSignalHubNotificationDeliverySummary({
      inboxItems: [
        {
          actionLabel: '打开消息',
          channelLabel: 'Sales',
          createdAt: '2026-06-14T15:00:00.000Z',
          id: 'inbox-mention-sales',
          kind: 'mention',
          priority: 'P1',
          requiresAction: true,
          sourceLabel: '提及我',
          sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
          summary: '请确认 ROI 证明包。',
          title: '频道消息提及你',
        },
        {
          actionLabel: '打开线程',
          channelLabel: 'Support',
          createdAt: '2026-06-14T15:03:00.000Z',
          id: 'inbox-thread-support',
          kind: 'thread_reply',
          priority: 'P1',
          requiresAction: true,
          sourceLabel: '线程回复',
          sourceRefs: ['channel:channel-support', 'thread:thread-support-1'],
          summary: '客户升级线程有新回复。',
          title: '线程有新回复',
        },
        {
          actionLabel: '打开消息',
          channelLabel: 'Finance',
          createdAt: '2026-06-14T15:05:00.000Z',
          id: 'inbox-mention-muted',
          kind: 'mention',
          priority: 'P1',
          requiresAction: true,
          sourceLabel: '提及我',
          sourceRefs: ['channel:channel-muted', 'message:message-muted-1'],
          summary: '静音频道里的消息。',
          title: '频道消息提及你',
        },
      ],
      userChannelPreferences: {
        'channel-muted': {
          channelId: 'channel-muted',
          isFollowed: false,
          isJoined: true,
          isPinned: false,
          notificationLevel: 'mute',
        },
        'channel-sales': {
          channelId: 'channel-sales',
          isFollowed: false,
          isJoined: true,
          isPinned: true,
          notificationLevel: 'all',
        },
        'channel-support': {
          channelId: 'channel-support',
          isFollowed: true,
          isJoined: false,
          isPinned: false,
          notificationLevel: 'digest',
        },
      },
    });
    const deliveredReceipt: SignalHubNotificationDeliveryReceipt = {
      id: 'notification-delivery-receipt-inbox-mention-sales',
      channelId: 'channel-sales',
      deliveryItemId: 'notification-delivery-inbox-mention-sales',
      deliveryMode: 'immediate',
      idempotencyKey: 'signalhub-notification-delivery:immediate:inbox-mention-sales',
      inboxItemId: 'inbox-mention-sales',
      recordedAt: '2026-06-14T15:01:00.000Z',
      sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
      status: 'delivered',
    };

    const batch = buildSignalHubNotificationDeliveryBatch({
      digestScheduledFor: '2026-06-14T16:00:00.000Z',
      existingReceipts: [deliveredReceipt],
      items: deliverySummary.items,
      now: '2026-06-14T15:10:00.000Z',
    });

    expect(batch.intents).toEqual([
      expect.objectContaining({
        channelId: 'channel-support',
        deliveryItemId: 'notification-delivery-inbox-thread-support',
        deliveryMode: 'digest',
        id: 'notification-delivery-intent-inbox-thread-support',
        idempotencyKey: 'signalhub-notification-delivery:digest:inbox-thread-support',
        scheduledFor: '2026-06-14T16:00:00.000Z',
        status: 'scheduled',
      }),
    ]);
    expect(batch.receipts.map((receipt) => [receipt.inboxItemId, receipt.deliveryMode, receipt.status])).toEqual([
      ['inbox-mention-muted', 'suppressed', 'suppressed'],
      ['inbox-thread-support', 'digest', 'scheduled'],
    ]);
    expect(batch.receipts.find((receipt) => receipt.inboxItemId === 'inbox-mention-muted')).toMatchObject({
      reason: 'channel_muted',
      sourceRefs: ['channel:channel-muted', 'message:message-muted-1'],
    });
    expect(batch.replayedReceipts).toEqual([deliveredReceipt]);
    expect(batch.skippedCount).toBe(1);
  });
});
