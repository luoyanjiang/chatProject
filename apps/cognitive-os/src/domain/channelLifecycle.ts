import type { AuditEvent, Channel, ChannelMember, ChannelMessage } from './types';

export interface ChannelLifecycleActor {
  id: string;
  name: string;
  role: 'system_admin' | 'channel_admin';
}

export interface ChannelInactivityCandidate {
  channel: Channel;
  inactiveDays: number;
  lastActivityAt: string;
}

export interface ChannelLifecycleMutationInput {
  actor: ChannelLifecycleActor;
  channel: Channel;
  members: ChannelMember[];
  now: string;
}

export interface ChannelLifecycleMutationResult {
  auditEvent: AuditEvent;
  channel: Channel;
}

export interface InactiveChannelArchiveInput {
  auditEvents: AuditEvent[];
  channels: Channel[];
  inactiveDays?: number;
  messages: ChannelMessage[];
  now: string;
}

export interface InactiveChannelArchiveResult {
  archivedChannelIds: string[];
  auditEvents: AuditEvent[];
  channels: Channel[];
}

const millisecondsPerDay = 24 * 60 * 60 * 1000;
const defaultInactiveDays = 90;

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

function diffDays(left: string, right: string): number {
  return Math.floor((new Date(right).getTime() - new Date(left).getTime()) / millisecondsPerDay);
}

function latest(values: string[]): string | undefined {
  return values.filter(Boolean).sort().at(-1);
}

function getChannelActivityDates(channel: Channel, messages: ChannelMessage[], auditEvents: AuditEvent[]): string[] {
  return [
    ...messages.filter((message) => message.channelId === channel.id).map((message) => message.createdAt),
    ...auditEvents
      .filter((event) => event.targetType === 'Channel' && event.targetId === channel.id)
      .map((event) => event.createdAt),
  ];
}

function isOwningChannelAdmin(actor: ChannelLifecycleActor, channel: Channel, members: ChannelMember[]): boolean {
  return (
    actor.role === 'channel_admin' &&
    members.some((member) => member.channelId === channel.id && member.id === actor.id && member.isAdmin)
  );
}

function assertCanArchive(actor: ChannelLifecycleActor, channel: Channel, members: ChannelMember[]) {
  if (actor.role === 'system_admin' || isOwningChannelAdmin(actor, channel, members)) {
    return;
  }

  throw new Error('Actor cannot archive this channel.');
}

function assertCanRestore(actor: ChannelLifecycleActor, channel: Channel, members: ChannelMember[]) {
  if (actor.role === 'system_admin' || isOwningChannelAdmin(actor, channel, members)) {
    return;
  }

  throw new Error('Actor cannot restore this channel.');
}

export function findInactiveChannelCandidates({
  auditEvents,
  channels,
  inactiveDays = defaultInactiveDays,
  messages,
  now,
}: InactiveChannelArchiveInput): ChannelInactivityCandidate[] {
  return channels.flatMap((channel) => {
    if (channel.status === 'Archived') {
      return [];
    }

    const lastActivityAt = latest(getChannelActivityDates(channel, messages, auditEvents));
    if (!lastActivityAt) {
      return [];
    }

    const inactiveDayCount = diffDays(lastActivityAt, now);
    if (inactiveDayCount <= inactiveDays) {
      return [];
    }

    return [
      {
        channel,
        inactiveDays: inactiveDayCount,
        lastActivityAt,
      },
    ];
  });
}

export function archiveChannel({
  actor,
  channel,
  members,
  now,
}: ChannelLifecycleMutationInput): ChannelLifecycleMutationResult {
  assertCanArchive(actor, channel, members);

  return {
    auditEvent: {
      id: `audit-${channel.id}-archived-${compactTimestamp(now)}`,
      action: 'channel.archived',
      actor: actor.name,
      targetId: channel.id,
      targetType: 'Channel',
      summary: `${actor.name} 归档频道 ${channel.name}`,
      createdAt: now,
    },
    channel: {
      ...channel,
      status: 'Archived',
    },
  };
}

export function restoreChannel({
  actor,
  channel,
  members,
  now,
}: ChannelLifecycleMutationInput): ChannelLifecycleMutationResult {
  assertCanRestore(actor, channel, members);

  return {
    auditEvent: {
      id: `audit-${channel.id}-restored-${compactTimestamp(now)}`,
      action: 'channel.restored',
      actor: actor.name,
      targetId: channel.id,
      targetType: 'Channel',
      summary: `${actor.name} 恢复频道 ${channel.name}`,
      createdAt: now,
    },
    channel: {
      ...channel,
      status: 'Active',
    },
  };
}

export function archiveInactiveChannels({
  auditEvents,
  channels,
  inactiveDays = defaultInactiveDays,
  messages,
  now,
}: InactiveChannelArchiveInput): InactiveChannelArchiveResult {
  const candidates = findInactiveChannelCandidates({
    auditEvents,
    channels,
    inactiveDays,
    messages,
    now,
  });
  const candidateIds = new Set(candidates.map((candidate) => candidate.channel.id));
  const newAuditEvents = candidates.map((candidate) => ({
    id: `audit-${candidate.channel.id}-auto-archived-${compactTimestamp(now)}`,
    action: 'channel.auto_archived' as const,
    actor: '系统自动归档',
    targetId: candidate.channel.id,
    targetType: 'Channel' as const,
    summary: `频道 ${candidate.channel.name} 超过 ${candidate.inactiveDays} 天无更新或发言，系统自动归档`,
    createdAt: now,
  }));

  return {
    archivedChannelIds: [...candidateIds],
    auditEvents: newAuditEvents,
    channels: channels.map((channel) =>
      candidateIds.has(channel.id)
        ? {
            ...channel,
            status: 'Archived',
          }
        : channel,
    ),
  };
}
