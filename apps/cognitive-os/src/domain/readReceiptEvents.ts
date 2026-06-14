import type { AuditEvent, ChannelThread } from './types';

export interface ChannelThreadReadReceiptEvent {
  id: string;
  actorId: string;
  actorName: string;
  auditEventId: string;
  channelId: string;
  readAt: string;
  sourceRefs: string[];
  threadId: string;
}

export interface BuildChannelThreadReadReceiptEventsInput {
  auditEvents: AuditEvent[];
  channelId: string;
  limit?: number;
  since?: string;
  threads: ChannelThread[];
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

const readSourceRefs = (event: AuditEvent) =>
  uniqueStrings([
    ...(isStringArray(event.sourceRefs) ? event.sourceRefs : []),
    ...(isStringArray(event.metadata?.sourceRefs) ? event.metadata.sourceRefs : []),
  ]);

const readSourceRefValue = (sourceRefs: string[], prefix: string) => {
  const sourceRef = sourceRefs.find((candidate) => candidate.startsWith(prefix));

  return sourceRef ? sourceRef.slice(prefix.length) : undefined;
};

const clampEventLimit = (limit?: number) => {
  if (limit === undefined) {
    return 50;
  }

  return Math.max(0, Math.min(200, Math.trunc(limit)));
};

export function buildChannelThreadReadReceiptEvents({
  auditEvents,
  channelId,
  limit,
  since,
  threads,
}: BuildChannelThreadReadReceiptEventsInput): ChannelThreadReadReceiptEvent[] {
  const threadsById = new Map(threads.map((thread) => [thread.id, thread]));

  return auditEvents
    .flatMap((event): ChannelThreadReadReceiptEvent[] => {
      if (event.action !== 'channel.thread_read' || event.targetType !== 'ChannelThread') {
        return [];
      }

      const thread = threadsById.get(event.targetId);
      if (!thread || thread.channelId !== channelId) {
        return [];
      }

      const sourceRefs = readSourceRefs(event);
      const actorId = readSourceRefValue(sourceRefs, 'channel-member:');
      if (!actorId) {
        return [];
      }

      const receipt = thread.readReceiptsByUserId?.[actorId];
      const readAt = receipt?.readAt ?? event.createdAt;
      if (since && readAt <= since) {
        return [];
      }

      return [
        {
          id: `read-receipt:${event.id}`,
          actorId,
          actorName: event.actor,
          auditEventId: event.id,
          channelId: thread.channelId,
          readAt,
          sourceRefs: uniqueStrings([
            `channel:${thread.channelId}`,
            `channel-thread:${thread.id}`,
            `channel-member:${actorId}`,
            ...sourceRefs,
          ]),
          threadId: thread.id,
        },
      ];
    })
    .sort((left, right) => right.readAt.localeCompare(left.readAt) || right.auditEventId.localeCompare(left.auditEventId))
    .slice(0, clampEventLimit(limit));
}
