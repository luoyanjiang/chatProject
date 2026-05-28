import { describe, expect, it } from 'vitest';
import { buildChannelPinnedItem, upsertChannelPinnedItem } from './channelPins';

describe('channel pins', () => {
  it('builds a pinned item with a deterministic id from channel and source ref', () => {
    const pin = buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'channel-message:message-sales-1',
      label: 'ROI 材料',
      kind: 'message',
      pinnedBy: 'channel-admin',
      pinnedAt: '2026-05-28T02:00:00.000Z',
    });

    expect(pin).toEqual({
      id: 'pin-channel-sales-channel-message-message-sales-1',
      channelId: 'channel-sales',
      sourceRef: 'channel-message:message-sales-1',
      label: 'ROI 材料',
      kind: 'message',
      pinnedBy: 'channel-admin',
      pinnedAt: '2026-05-28T02:00:00.000Z',
    });
  });

  it('upserts by channel and source ref while preserving unrelated pins', () => {
    const existing = buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'channel-message:message-sales-1',
      label: '旧材料',
      kind: 'message',
      pinnedBy: 'channel-admin',
      pinnedAt: '2026-05-28T02:00:00.000Z',
    });
    const other = buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'discussion:roi',
      label: '讨论',
      kind: 'discussion',
      pinnedBy: 'sales-lead',
      pinnedAt: '2026-05-28T02:05:00.000Z',
    });
    const replacement = buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'channel-message:message-sales-1',
      label: '更新材料',
      kind: 'message',
      pinnedBy: 'sales-lead',
      pinnedAt: '2026-05-28T03:00:00.000Z',
    });

    expect(upsertChannelPinnedItem([existing, other], replacement)).toEqual([replacement, other]);
  });
});
