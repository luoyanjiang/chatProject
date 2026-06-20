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

    expect(pin).toMatchObject({
      channelId: 'channel-sales',
      sourceRef: 'channel-message:message-sales-1',
      label: 'ROI 材料',
      kind: 'message',
      pinnedBy: 'channel-admin',
      pinnedAt: '2026-05-28T02:00:00.000Z',
    });
    expect(pin.id).toMatch(/^pin-channel-sales-channel-message-message-sales-1-[a-z0-9]+$/);
    expect(buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'channel-message:message-sales-1',
      label: 'ROI 材料',
      kind: 'message',
      pinnedBy: 'channel-admin',
      pinnedAt: '2026-05-28T02:00:00.000Z',
    }).id).toBe(pin.id);
  });

  it('supports channel document pins as first-class pinned items', () => {
    const pin = buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'canvas:canvas-sales-validation',
      label: 'Idea 验证文档',
      kind: 'canvas',
      pinnedBy: 'channel-admin',
      pinnedAt: '2026-06-20T02:00:00.000Z',
    });

    expect(pin).toMatchObject({
      channelId: 'channel-sales',
      sourceRef: 'canvas:canvas-sales-validation',
      label: 'Idea 验证文档',
      kind: 'canvas',
    });
    expect(pin.id).toMatch(/^pin-channel-sales-canvas-canvas-sales-validation-[a-z0-9]+$/);
  });

  it('keeps pin ids unique when source refs compact to the same readable segment', () => {
    const first = buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'message:a-b',
      label: '第一条',
      kind: 'message',
      pinnedBy: 'channel-admin',
      pinnedAt: '2026-05-28T02:00:00.000Z',
    });
    const second = buildChannelPinnedItem({
      channelId: 'channel-sales',
      sourceRef: 'message/a:b',
      label: '第二条',
      kind: 'message',
      pinnedBy: 'channel-admin',
      pinnedAt: '2026-05-28T02:01:00.000Z',
    });

    expect(first.id).toMatch(/^pin-channel-sales-message-a-b-[a-z0-9]+$/);
    expect(second.id).toMatch(/^pin-channel-sales-message-a-b-[a-z0-9]+$/);
    expect(first.id).not.toBe(second.id);
    expect(upsertChannelPinnedItem([first], second)).toEqual([first, second]);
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
