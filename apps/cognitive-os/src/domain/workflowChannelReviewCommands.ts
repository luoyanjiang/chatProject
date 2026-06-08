import { reviewChannelIdeaCandidate, reviewChannelKnowledgePacket } from './selectors';
import { upsertById, type WorkflowCommandResult } from './workflowCommandTypes';
import { createIdeaKnowledgeCandidate } from './workflowIdeaCommandHelpers';
import { createKnowledgeSyncOutboxItem } from './workflowOutbox';
import type { ChannelIdeaCandidate, ChannelKnowledgePacket, IdeaRecord, KnowledgeCandidate } from './types';

export function applyChannelKnowledgePacketReview({
  actor,
  channelKnowledgePacketStatuses,
  decision,
  packet,
}: {
  actor: string;
  channelKnowledgePacketStatuses: Record<string, ChannelKnowledgePacket['reviewStatus']>;
  decision: 'approve' | 'reject';
  packet: ChannelKnowledgePacket;
}): WorkflowCommandResult<{
  channelKnowledgePacketStatuses: Record<string, ChannelKnowledgePacket['reviewStatus']>;
}> {
  const result = reviewChannelKnowledgePacket(packet, decision, actor);

  return {
    patch: {
      channelKnowledgePacketStatuses: {
        ...channelKnowledgePacketStatuses,
        [result.item.id]: result.item.reviewStatus,
      },
    },
    auditEvent: result.auditEvent,
    effects: result.item.reviewStatus === 'approved_for_sync' ? [{ type: 'open_view', view: 'knowledge' }] : [],
    outboxItems: result.item.reviewStatus === 'approved_for_sync' ? [createKnowledgeSyncOutboxItem(result.item)] : [],
  };
}

export function applyChannelIdeaCandidateReview({
  actor,
  candidate,
  channelIdeaCandidateStatuses,
  decision,
  ideaRows,
  knowledgeCandidates,
}: {
  actor: string;
  candidate: ChannelIdeaCandidate;
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  decision: 'accept' | 'reject';
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
}): WorkflowCommandResult<{
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
}> {
  const result = reviewChannelIdeaCandidate(candidate, decision, actor);
  const channelIdeaCandidateStatusPatch = {
    ...channelIdeaCandidateStatuses,
    [result.item.id]: result.item.reviewStatus,
  };

  if (decision === 'reject') {
    return {
      patch: {
        channelIdeaCandidateStatuses: channelIdeaCandidateStatusPatch,
        ideaRows,
        knowledgeCandidates,
      },
      auditEvent: result.auditEvent,
      effects: [],
      outboxItems: [],
    };
  }

  const knowledgeCandidate = createIdeaKnowledgeCandidate(result.item.idea);

  return {
    patch: {
      channelIdeaCandidateStatuses: channelIdeaCandidateStatusPatch,
      ideaRows: upsertById(ideaRows, result.item.idea),
      knowledgeCandidates: upsertById(knowledgeCandidates, knowledgeCandidate),
    },
    auditEvent: result.auditEvent,
    effects: [
      { type: 'focus_idea', ideaId: result.item.idea.id },
      { type: 'open_view', view: 'ideas' },
    ],
    outboxItems: [],
  };
}
