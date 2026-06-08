import type { CognitiveOsBackendWorkflowCommand } from '../domain/backendApi';
import {
  emptyIdeaCandidateFeedbackCounts,
  type IdeaCandidateFeedbackCounts,
  type IdeaCandidateFeedbackKind,
} from '../domain/channelInsights';
import type {
  AuditEvent,
  Channel,
  ChannelIdeaCandidate,
  ChannelKnowledgePacket,
  ChannelWorkspace,
  IdeaRecord,
  KnowledgeCandidate,
} from '../domain/types';
import {
  applyChannelIdeaCandidateReview,
  applyChannelKnowledgePacketReview,
  type WorkflowEffect,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateChannelContentReviewActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applyWorkflowEffects: (effects: WorkflowEffect[]) => void;
  channelIdeaCandidate: ChannelIdeaCandidate;
  channelIdeaCandidateStatuses: Record<string, ChannelIdeaCandidate['reviewStatus']>;
  channelKnowledgePacket: ChannelKnowledgePacket;
  channelKnowledgePacketStatuses: Record<string, ChannelKnowledgePacket['reviewStatus']>;
  channelWorkspace: ChannelWorkspace;
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  openIdeaWorkspace: (ideaId: string) => void;
  openKnowledgeWorkspace: () => void;
  runBackendWorkflowCommand: (command: CognitiveOsBackendWorkflowCommand) => boolean;
  selectedChannel: Channel;
  setChannelIdeaCandidateFeedbackCounts: StateSetter<Record<string, IdeaCandidateFeedbackCounts>>;
  setChannelIdeaCandidateStatuses: StateSetter<Record<string, ChannelIdeaCandidate['reviewStatus']>>;
  setChannelKnowledgePacketStatuses: StateSetter<Record<string, ChannelKnowledgePacket['reviewStatus']>>;
  setIdeaRows: StateSetter<IdeaRecord[]>;
  setKnowledgeCandidates: StateSetter<KnowledgeCandidate[]>;
}

export function createChannelContentReviewActions({
  addAuditEvent,
  applyWorkflowEffects,
  channelIdeaCandidate,
  channelIdeaCandidateStatuses,
  channelKnowledgePacket,
  channelKnowledgePacketStatuses,
  channelWorkspace,
  enqueueOutboxItems,
  ideaRows,
  knowledgeCandidates,
  openIdeaWorkspace,
  openKnowledgeWorkspace,
  runBackendWorkflowCommand,
  selectedChannel,
  setChannelIdeaCandidateFeedbackCounts,
  setChannelIdeaCandidateStatuses,
  setChannelKnowledgePacketStatuses,
  setIdeaRows,
  setKnowledgeCandidates,
}: CreateChannelContentReviewActionsOptions) {
  const resolveReviewActorName = () => channelWorkspace.admins[0]?.name ?? '频道管理员';

  const handleChannelKnowledgePacketReview = (decision: 'approve' | 'reject') => {
    const actor = resolveReviewActorName();
    if (
      runBackendWorkflowCommand({
        type: 'channel_knowledge_packet_review',
        channelId: selectedChannel.id,
        actor,
        decision,
      })
    ) {
      return;
    }

    const result = applyChannelKnowledgePacketReview({
      actor,
      channelKnowledgePacketStatuses,
      decision,
      packet: channelKnowledgePacket,
    });

    setChannelKnowledgePacketStatuses(result.patch.channelKnowledgePacketStatuses);
    enqueueOutboxItems(result.outboxItems);
    if (decision === 'approve') {
      openKnowledgeWorkspace();
    } else {
      applyWorkflowEffects(result.effects);
    }
    addAuditEvent(result.auditEvent);
  };

  const handleChannelIdeaCandidateReview = (decision: 'accept' | 'reject') => {
    const actor = resolveReviewActorName();
    if (
      runBackendWorkflowCommand({
        type: 'channel_idea_candidate_review',
        channelId: selectedChannel.id,
        actor,
        decision,
      })
    ) {
      return;
    }

    const result = applyChannelIdeaCandidateReview({
      actor,
      candidate: channelIdeaCandidate,
      channelIdeaCandidateStatuses,
      decision,
      ideaRows,
      knowledgeCandidates,
    });

    setChannelIdeaCandidateStatuses(result.patch.channelIdeaCandidateStatuses);
    setIdeaRows(result.patch.ideaRows);
    setKnowledgeCandidates(result.patch.knowledgeCandidates);
    enqueueOutboxItems(result.outboxItems);
    if (decision === 'accept') {
      openIdeaWorkspace(channelIdeaCandidate.idea.id);
    } else {
      applyWorkflowEffects(result.effects);
    }
    addAuditEvent(result.auditEvent);
  };

  const handleIdeaCandidateFeedback = (reaction: IdeaCandidateFeedbackKind) => {
    setChannelIdeaCandidateFeedbackCounts((current) => {
      const currentCounts = current[channelIdeaCandidate.id] ?? emptyIdeaCandidateFeedbackCounts;

      return {
        ...current,
        [channelIdeaCandidate.id]: {
          ...currentCounts,
          [reaction]: currentCounts[reaction] + 1,
        },
      };
    });
  };

  return {
    handleChannelIdeaCandidateReview,
    handleChannelKnowledgePacketReview,
    handleIdeaCandidateFeedback,
  };
}
