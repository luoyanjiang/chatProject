import { describe, expect, it } from 'vitest';

import type { AuditEvent, Channel, ChannelMember, ChannelMessage } from './types';
import {
  archiveChannel,
  archiveInactiveChannels,
  findInactiveChannelCandidates,
  restoreChannel,
} from './channelLifecycle';

const activeChannel = (id: string, name: string): Channel => ({
  id,
  name,
  type: '领域型',
  status: 'Active',
  aiMode: '协作',
  members: 1,
  summary: `${name} summary`,
});

const message = (channelId: string, createdAt: string): ChannelMessage => ({
  id: `message-${channelId}-${createdAt}`,
  channelId,
  authorId: 'member-1',
  authorKind: 'human',
  authorName: '频道管理员',
  authorRole: '频道管理员',
  content: 'activity',
  createdAt,
  kind: 'message',
});

describe('channel lifecycle archival', () => {
  it('finds and auto archives active channels with no activity for more than 90 days', () => {
    const stale = activeChannel('channel-stale', '旧频道');
    const recent = activeChannel('channel-recent', '近活跃频道');
    const archived = { ...activeChannel('channel-archived', '已归档频道'), status: 'Archived' as const };
    const channels = [stale, recent, archived];
    const messages = [
      message('channel-stale', '2026-01-01T00:00:00.000Z'),
      message('channel-recent', '2026-03-20T00:00:00.000Z'),
      message('channel-archived', '2026-01-01T00:00:00.000Z'),
    ];

    const candidates = findInactiveChannelCandidates({
      channels,
      messages,
      auditEvents: [],
      now: '2026-04-02T00:00:00.000Z',
    });

    expect(candidates.map((candidate) => candidate.channel.id)).toEqual(['channel-stale']);
    expect(candidates[0]).toMatchObject({
      inactiveDays: 91,
      lastActivityAt: '2026-01-01T00:00:00.000Z',
    });

    const result = archiveInactiveChannels({
      channels,
      messages,
      auditEvents: [],
      now: '2026-04-02T00:00:00.000Z',
    });

    expect(result.archivedChannelIds).toEqual(['channel-stale']);
    expect(result.channels.find((channel) => channel.id === 'channel-stale')?.status).toBe('Archived');
    expect(result.auditEvents).toHaveLength(1);
    expect(result.auditEvents[0]).toMatchObject({
      action: 'channel.auto_archived',
      actor: '系统自动归档',
      targetId: 'channel-stale',
      targetType: 'Channel',
    });
  });

  it('allows system admins and owning channel admins to archive channels', () => {
    const channel = activeChannel('channel-owned', '自营');
    const members: ChannelMember[] = [
      {
        id: 'member-owned-admin',
        channelId: channel.id,
        name: '自营负责人',
        kind: 'human',
        role: '频道创建者',
        presence: 'online',
        isAdmin: true,
      },
    ];

    expect(
      archiveChannel({
        actor: { id: 'system-admin', name: '系统管理员', role: 'system_admin' },
        channel,
        members,
        now: '2026-05-22T10:00:00.000Z',
      }).channel.status,
    ).toBe('Archived');

    expect(
      archiveChannel({
        actor: { id: 'member-owned-admin', name: '自营负责人', role: 'channel_admin' },
        channel,
        members,
        now: '2026-05-22T10:00:00.000Z',
      }).auditEvent.action,
    ).toBe('channel.archived');
  });

  it('allows system admins to restore every channel and channel admins to restore only their own channels', () => {
    const channel = { ...activeChannel('channel-owned', '自营'), status: 'Archived' as const };
    const members: ChannelMember[] = [
      {
        id: 'member-owned-admin',
        channelId: channel.id,
        name: '自营负责人',
        kind: 'human',
        role: '频道创建者',
        presence: 'online',
        isAdmin: true,
      },
    ];

    expect(
      restoreChannel({
        actor: { id: 'system-admin', name: '系统管理员', role: 'system_admin' },
        channel,
        members,
        now: '2026-05-22T10:00:00.000Z',
      }).channel.status,
    ).toBe('Active');

    expect(
      restoreChannel({
        actor: { id: 'member-owned-admin', name: '自营负责人', role: 'channel_admin' },
        channel,
        members,
        now: '2026-05-22T10:00:00.000Z',
      }).auditEvent.action,
    ).toBe('channel.restored');

    expect(() =>
      restoreChannel({
        actor: { id: 'member-other-admin', name: '其他负责人', role: 'channel_admin' },
        channel,
        members,
        now: '2026-05-22T10:00:00.000Z',
      }),
    ).toThrow('Actor cannot restore this channel.');
  });

  it('uses channel update audit events as activity when evaluating inactivity', () => {
    const channel = activeChannel('channel-updated', '最近更新频道');
    const auditEvents: AuditEvent[] = [
      {
        id: 'audit-channel-updated',
        action: 'channel.created',
        actor: '系统管理员',
        targetId: channel.id,
        targetType: 'Channel',
        summary: '频道更新',
        createdAt: '2026-03-28T00:00:00.000Z',
      },
    ];

    expect(
      findInactiveChannelCandidates({
        channels: [channel],
        messages: [message(channel.id, '2026-01-01T00:00:00.000Z')],
        auditEvents,
        now: '2026-04-02T00:00:00.000Z',
      }),
    ).toEqual([]);
  });
});
