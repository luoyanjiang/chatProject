import type { AgentOutputEvaluationPayload } from '../components/AgentOutputCard';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type {
  AgentFeedbackRating,
  AgentFeedbackRecord,
  AgentRecommendationProposal,
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
} from '../domain/types';

type PersistBackendResourceMutation = (
  mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
  options: BackendResourceMutationRunOptions,
) => void;

interface CreateChannelAgentUsageActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState?: (snapshot: CognitiveOsSnapshot) => void;
  channelActor?: ChannelMember;
  commandApi?: Pick<CognitiveOsBackendCommandApi, 'submitAgentFeedback' | 'submitAgentRecommendation'>;
  isBackendMode?: boolean;
  persistBackendResourceMutation: PersistBackendResourceMutation;
  selectedChannel?: Channel;
  setAgentFeedbackRecords?: (updater: (current: AgentFeedbackRecord[]) => AgentFeedbackRecord[]) => void;
  setAgentRecommendationProposals?: (
    updater: (current: AgentRecommendationProposal[]) => AgentRecommendationProposal[],
  ) => void;
  now?: () => string;
}

const createChannelAgentId = (message: ChannelMessage) => `channel-agent-${message.authorId}`;

const createChannelAgentUsageAuditEventId = (kind: string, outputId: string, createdAt: string) =>
  `audit-channel-agent-${kind}-${outputId}-${createdAt.replace(/[^a-zA-Z0-9]+/g, '-')}`;

const createStableKeySuffix = (value: string) => {
  let hash = 0;

  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }

  return Math.abs(hash).toString(36);
};

const uniqueStrings = (values: string[]) =>
  values.filter((value, index, allValues) => value.trim().length > 0 && allValues.indexOf(value) === index);

const mapAdoptionStatusToFeedbackRating = (
  adoptionStatus: AgentOutputEvaluationPayload['adoptionStatus'],
): AgentFeedbackRating => {
  if (adoptionStatus === 'accepted' || adoptionStatus === 'modified_accepted') {
    return 'useful';
  }

  if (adoptionStatus === 'partial') {
    return 'incomplete';
  }

  return 'incorrect';
};

export function createChannelAgentUsageActions({
  addAuditEvent,
  applySnapshotToState,
  channelActor,
  commandApi,
  isBackendMode = false,
  persistBackendResourceMutation,
  selectedChannel,
  setAgentFeedbackRecords,
  setAgentRecommendationProposals,
  now = () => new Date().toISOString(),
}: CreateChannelAgentUsageActionsOptions) {
  const actorLabel = channelActor?.name ?? channelActor?.id ?? 'SignalHub User';
  const actorId = channelActor?.id ?? 'signalhub-user';

  const recordAgentUsageAuditEvent = (event: AuditEvent, operation: string) => {
    addAuditEvent(event, { openPanel: false });
    persistBackendResourceMutation((api) => api.upsertResource('audit_events', event, event.id), {
      operation,
      resourceId: event.id,
      resourceTable: 'audit_events',
    });
  };

  const buildBaseMetadata = (message: ChannelMessage, agentId: string) => ({
    agentId,
    authorId: message.authorId,
    channelId: message.channelId,
    channelName: selectedChannel?.name,
    messageKind: message.kind,
    outputId: message.id,
    sourceRefs: message.sourceRefs ?? [],
  });

  const buildProjectionSourceRefs = (message: ChannelMessage) =>
    uniqueStrings([`channel:${message.channelId}`, `channel-message:${message.id}`, ...(message.sourceRefs ?? [])]);

  const upsertAgentFeedbackRecord = (record: AgentFeedbackRecord) => {
    setAgentFeedbackRecords?.((current) => [
      record,
      ...current.filter((candidate) => candidate.idempotencyKey !== record.idempotencyKey),
    ]);
  };

  const upsertAgentRecommendationProposal = (proposal: AgentRecommendationProposal) => {
    setAgentRecommendationProposals?.((current) => [
      proposal,
      ...current.filter((candidate) => candidate.idempotencyKey !== proposal.idempotencyKey),
    ]);
  };
  const persistAgentFeedbackProjection = (record: AgentFeedbackRecord) => {
    if (!commandApi || !isBackendMode) {
      return;
    }

    void commandApi
      .submitAgentFeedback(record.agentId, {
        actorId: record.actorId,
        ...(record.critique ? { critique: record.critique } : {}),
        idempotencyKey: record.idempotencyKey,
        ...(record.improvementSuggestion ? { improvementSuggestion: record.improvementSuggestion } : {}),
        outputId: record.outputId,
        rating: record.rating,
        ...(record.sessionId ? { sessionId: record.sessionId } : {}),
        sourceRefs: record.sourceRefs,
      })
      .then((response) => {
        applySnapshotToState?.(response.snapshot);
      })
      .catch(() => undefined);
  };
  const persistAgentRecommendationProjection = (proposal: AgentRecommendationProposal) => {
    if (!commandApi || !isBackendMode) {
      return;
    }

    void commandApi
      .submitAgentRecommendation(proposal.agentId, {
        actorId: proposal.actorId,
        confidence: proposal.confidence,
        idempotencyKey: proposal.idempotencyKey,
        reason: proposal.reason,
        sourceRefs: proposal.sourceRefs,
        targetScope: proposal.targetScope,
      })
      .then((response) => {
        applySnapshotToState?.(response.snapshot);
      })
      .catch(() => undefined);
  };

  const handleEvaluateChannelAgentOutput = (
    message: ChannelMessage,
    payload: AgentOutputEvaluationPayload,
  ) => {
    const createdAt = now();
    const agentId = createChannelAgentId(message);
    const rating = mapAdoptionStatusToFeedbackRating(payload.adoptionStatus);
    const idempotencyKey = `agent-feedback:${message.channelId}:${agentId}:${actorId}:${payload.outputId}:${rating}`;
    const feedbackRecord: AgentFeedbackRecord = {
      actorId,
      agentId,
      id: `agent-feedback-${createStableKeySuffix(idempotencyKey)}`,
      idempotencyKey,
      outputId: payload.outputId,
      rating,
      sourceRefs: buildProjectionSourceRefs(message),
      status: 'recorded',
      submittedAt: createdAt,
    };
    upsertAgentFeedbackRecord(feedbackRecord);
    recordAgentUsageAuditEvent(
      {
        action: 'agent_output.evaluated',
        actor: actorLabel,
        createdAt,
        id: createChannelAgentUsageAuditEventId('evaluated', payload.outputId, createdAt),
        metadata: {
          ...buildBaseMetadata(message, agentId),
          adoptionStatus: payload.adoptionStatus,
          scores: payload.scores,
        },
        summary: `Agent 输出已评价：${message.authorName} · ${payload.adoptionStatus}`,
        targetId: message.id,
        targetType: 'ChannelMessage',
      },
      '记录频道 Agent 输出评价',
    );
    persistAgentFeedbackProjection(feedbackRecord);
  };

  const handleRecommendChannelAgent = (message: ChannelMessage, agentId: string) => {
    const createdAt = now();
    const channelId = selectedChannel?.id ?? message.channelId;
    const channelName = selectedChannel?.name ?? message.channelId;
    const idempotencyKey = `agent-recommendation:${message.channelId}:${agentId}:${actorId}:${message.id}`;
    const recommendationProposal: AgentRecommendationProposal = {
      actorId,
      agentId,
      confidence: 0.82,
      createdAt,
      id: `agent-recommendation-${createStableKeySuffix(idempotencyKey)}`,
      idempotencyKey,
      reason: `${actorLabel} recommended Agent from channel ${channelName} after reviewing output ${message.id}.`,
      sourceRefs: buildProjectionSourceRefs(message),
      status: 'candidate',
      targetScope: {
        channelIds: [channelId],
        topicContext: [channelName],
      },
    };
    upsertAgentRecommendationProposal(recommendationProposal);
    recordAgentUsageAuditEvent(
      {
        action: 'agent_output.recommended',
        actor: actorLabel,
        createdAt,
        id: createChannelAgentUsageAuditEventId('recommended', message.id, createdAt),
        metadata: buildBaseMetadata(message, agentId),
        summary: `Agent 已被推荐：${message.authorName}`,
        targetId: message.id,
        targetType: 'ChannelMessage',
      },
      '记录频道 Agent 推荐',
    );
    persistAgentRecommendationProjection(recommendationProposal);
  };

  const handleSuggestChannelAgentImprovement = (
    message: ChannelMessage,
    payload: {
      outputId: string;
      summary: string;
    },
  ) => {
    const createdAt = now();
    const agentId = createChannelAgentId(message);
    const idempotencyKey = `agent-feedback:${message.channelId}:${agentId}:${actorId}:${payload.outputId}:improvement:${createStableKeySuffix(payload.summary)}`;
    const feedbackRecord: AgentFeedbackRecord = {
      actorId,
      agentId,
      id: `agent-feedback-${createStableKeySuffix(idempotencyKey)}`,
      idempotencyKey,
      improvementSuggestion: payload.summary,
      outputId: payload.outputId,
      rating: 'other',
      sourceRefs: buildProjectionSourceRefs(message),
      status: 'recorded',
      submittedAt: createdAt,
    };
    upsertAgentFeedbackRecord(feedbackRecord);
    recordAgentUsageAuditEvent(
      {
        action: 'agent_output.improvement_suggested',
        actor: actorLabel,
        createdAt,
        id: createChannelAgentUsageAuditEventId('improvement', payload.outputId, createdAt),
        metadata: {
          ...buildBaseMetadata(message, agentId),
          improvementSummary: payload.summary,
        },
        summary: `Agent 改进建议已记录：${payload.summary}`,
        targetId: message.id,
        targetType: 'ChannelMessage',
      },
      '记录频道 Agent 改进建议',
    );
    persistAgentFeedbackProjection(feedbackRecord);
  };

  return {
    handleEvaluateChannelAgentOutput,
    handleRecommendChannelAgent,
    handleSuggestChannelAgentImprovement,
  };
}
