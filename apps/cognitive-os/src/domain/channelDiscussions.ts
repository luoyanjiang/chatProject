import type { ChannelDiscussion } from './types';

export interface BuildChannelDiscussionInput {
  actorId: string;
  channelId: string;
  now: string;
  sourceRefs: string[];
  title: string;
  topic: string;
  participantIds?: string[];
  sensitivity?: ChannelDiscussion['sensitivity'];
}

export interface CloseChannelDiscussionInput {
  discussion: ChannelDiscussion;
  now: string;
  outcome: ChannelDiscussion['outcome'];
  linkedSignalIds?: string[];
  linkedOpportunityIds?: string[];
  linkedIdeaIds?: string[];
}

const unique = <T>(items: T[]) => Array.from(new Set(items));

const compactSourceRefs = (sourceRefs: string[]) => {
  const compacted = sourceRefs
    .map((sourceRef) =>
      sourceRef
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, ''),
    )
    .filter(Boolean)
    .join('-');

  return compacted || 'manual';
};

export function buildChannelDiscussion(input: BuildChannelDiscussionInput): ChannelDiscussion {
  return {
    id: `discussion-${input.channelId}-${compactSourceRefs(input.sourceRefs)}`,
    parentChannelId: input.channelId,
    sourceRefs: [...input.sourceRefs],
    title: input.title,
    topic: input.topic,
    sensitivity: input.sensitivity ?? 'internal',
    participantIds: unique([input.actorId, ...(input.participantIds ?? [])]),
    status: 'open',
    outcome: 'none',
    linkedSignalIds: [],
    linkedOpportunityIds: [],
    linkedIdeaIds: [],
    createdBy: input.actorId,
    createdAt: input.now,
  };
}

export function closeChannelDiscussion(input: CloseChannelDiscussionInput): ChannelDiscussion {
  return {
    ...input.discussion,
    status: 'closed',
    outcome: input.outcome,
    linkedSignalIds: [...(input.linkedSignalIds ?? [])],
    linkedOpportunityIds: [...(input.linkedOpportunityIds ?? [])],
    linkedIdeaIds: [...(input.linkedIdeaIds ?? [])],
    closedAt: input.now,
  };
}
