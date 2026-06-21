import { describe, expect, it, vi } from 'vitest';

import { createChannelAgentUsageActions } from './appChannelAgentUsageActions';
import type { AgentOutputEvaluationPayload } from '../components/AgentOutputCard';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import type {
  AgentFeedbackRecord,
  AgentRecommendationProposal,
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
} from '../domain/types';

const message: ChannelMessage = {
  authorId: 'ai-role-market-analyst',
  authorKind: 'ai',
  authorName: 'AI 专家同事',
  authorRole: '专家同事',
  channelId: 'channel-sales',
  content: '预算审批阻塞更接近 ROI 证明不足。',
  createdAt: '2026-05-24T08:00:00.000Z',
  id: 'message-ai-roi-gap',
  kind: 'ai_insight',
  sourceRefs: ['channel:channel-sales', 'skill:roi-evidence'],
};

const channelActor: ChannelMember = {
  channelId: 'channel-sales',
  id: 'member-sales-owner',
  kind: 'human',
  name: '销售负责人',
  presence: 'online',
  role: '频道管理员',
};

const selectedChannel = {
  id: 'channel-sales',
  name: 'B2C业务',
} as Channel;

const evaluationPayload: AgentOutputEvaluationPayload = {
  adoptionStatus: 'accepted',
  outputId: message.id,
  scores: {
    accuracy: 5,
    actionability: 5,
    contextUsage: 5,
    overallSatisfaction: 5,
    relevance: 5,
  },
};

describe('createChannelAgentUsageActions', () => {
  it('records channel agent output evaluation recommendation and improvement as audit events', async () => {
    const addedEvents: AuditEvent[] = [];
    const persistedEvents: AuditEvent[] = [];
    let feedbackRecords: AgentFeedbackRecord[] = [];
    let recommendationProposals: AgentRecommendationProposal[] = [];
    const addAuditEvent = vi.fn((event: AuditEvent) => {
      addedEvents.push(event);
    });
    const upsertResource = vi.fn(async (_tableName: string, row: AuditEvent) => {
      persistedEvents.push(row);
      return row;
    });
    const applySnapshotToState = vi.fn();
    const submitAgentFeedback = vi.fn(async () => ({ snapshot: { marker: 'feedback-snapshot' } }));
    const submitAgentRecommendation = vi.fn(async () => ({ snapshot: { marker: 'recommendation-snapshot' } }));
    const persistBackendResourceMutation = vi.fn(
      (mutation: (api: BackendResourceMutationApi) => Promise<unknown>) => {
        const backendApi = {
          deleteResource: vi.fn(async () => undefined),
          patchResource: vi.fn(async () => ({})),
          upsertResource,
        } as unknown as BackendResourceMutationApi;
        void mutation(backendApi);
      },
    );
    const nowValues = [
      '2026-06-12T06:00:00.000Z',
      '2026-06-12T06:01:00.000Z',
      '2026-06-12T06:02:00.000Z',
    ];

    const actions = createChannelAgentUsageActions({
      addAuditEvent,
      applySnapshotToState,
      channelActor,
      commandApi: {
        submitAgentFeedback,
        submitAgentRecommendation,
      } as unknown as Pick<CognitiveOsBackendCommandApi, 'submitAgentFeedback' | 'submitAgentRecommendation'>,
      isBackendMode: true,
      now: () => nowValues.shift() ?? '2026-06-12T06:03:00.000Z',
      persistBackendResourceMutation,
      selectedChannel,
      setAgentFeedbackRecords: (updater) => {
        feedbackRecords = updater(feedbackRecords);
      },
      setAgentRecommendationProposals: (updater) => {
        recommendationProposals = updater(recommendationProposals);
      },
    });

    actions.handleEvaluateChannelAgentOutput(message, evaluationPayload);
    actions.handleRecommendChannelAgent(message, 'channel-agent-ai-role-market-analyst');
    actions.handleSuggestChannelAgentImprovement(message, {
      outputId: message.id,
      summary: '补充预算委员会反证来源',
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(addAuditEvent).toHaveBeenCalledTimes(3);
    expect(addAuditEvent).toHaveBeenNthCalledWith(1, expect.any(Object), { openPanel: false });
    expect(persistBackendResourceMutation).toHaveBeenCalledTimes(3);
    expect(persistBackendResourceMutation).toHaveBeenNthCalledWith(
      1,
      expect.any(Function),
      expect.objectContaining({
        operation: '记录频道 Agent 输出评价',
        resourceTable: 'audit_events',
      }),
    );
    expect(upsertResource).toHaveBeenCalledTimes(3);
    expect(upsertResource).toHaveBeenNthCalledWith(1, 'audit_events', addedEvents[0], addedEvents[0].id);
    expect(persistedEvents).toEqual(addedEvents);
    expect(submitAgentFeedback).toHaveBeenCalledTimes(2);
    expect(submitAgentFeedback).toHaveBeenNthCalledWith(1, 'channel-agent-ai-role-market-analyst', {
      actorId: 'member-sales-owner',
      idempotencyKey: feedbackRecords[1].idempotencyKey,
      outputId: 'message-ai-roi-gap',
      rating: 'useful',
      sourceRefs: ['channel:channel-sales', 'channel-message:message-ai-roi-gap', 'skill:roi-evidence'],
    });
    expect(submitAgentRecommendation).toHaveBeenCalledWith('channel-agent-ai-role-market-analyst', {
      actorId: 'member-sales-owner',
      confidence: 0.82,
      idempotencyKey: recommendationProposals[0].idempotencyKey,
      reason: '销售负责人 recommended Agent from channel B2C业务 after reviewing output message-ai-roi-gap.',
      sourceRefs: ['channel:channel-sales', 'channel-message:message-ai-roi-gap', 'skill:roi-evidence'],
      targetScope: {
        channelIds: ['channel-sales'],
        topicContext: ['B2C业务'],
      },
    });
    expect(applySnapshotToState).toHaveBeenCalledWith({ marker: 'feedback-snapshot' });
    expect(applySnapshotToState).toHaveBeenCalledWith({ marker: 'recommendation-snapshot' });
    expect(addedEvents.map((event) => event.action)).toEqual([
      'agent_output.evaluated',
      'agent_output.recommended',
      'agent_output.improvement_suggested',
    ]);
    expect(addedEvents[0]).toMatchObject({
      actor: '销售负责人',
      metadata: {
        adoptionStatus: 'accepted',
        agentId: 'channel-agent-ai-role-market-analyst',
        channelId: 'channel-sales',
        channelName: 'B2C业务',
        outputId: 'message-ai-roi-gap',
        scores: evaluationPayload.scores,
        sourceRefs: ['channel:channel-sales', 'skill:roi-evidence'],
      },
      summary: 'Agent 输出已评价：AI 专家同事 · accepted',
      targetId: 'message-ai-roi-gap',
      targetType: 'ChannelMessage',
    });
    expect(addedEvents[2].metadata).toMatchObject({
      improvementSummary: '补充预算委员会反证来源',
    });
    expect(feedbackRecords).toHaveLength(2);
    expect(feedbackRecords[0]).toMatchObject({
      actorId: 'member-sales-owner',
      agentId: 'channel-agent-ai-role-market-analyst',
      improvementSuggestion: '补充预算委员会反证来源',
      outputId: 'message-ai-roi-gap',
      rating: 'other',
      sourceRefs: ['channel:channel-sales', 'channel-message:message-ai-roi-gap', 'skill:roi-evidence'],
      status: 'recorded',
    });
    expect(feedbackRecords[1]).toMatchObject({
      actorId: 'member-sales-owner',
      agentId: 'channel-agent-ai-role-market-analyst',
      outputId: 'message-ai-roi-gap',
      rating: 'useful',
      sourceRefs: ['channel:channel-sales', 'channel-message:message-ai-roi-gap', 'skill:roi-evidence'],
      status: 'recorded',
    });
    expect(recommendationProposals).toHaveLength(1);
    expect(recommendationProposals[0]).toMatchObject({
      actorId: 'member-sales-owner',
      agentId: 'channel-agent-ai-role-market-analyst',
      confidence: 0.82,
      reason: '销售负责人 recommended Agent from channel B2C业务 after reviewing output message-ai-roi-gap.',
      sourceRefs: ['channel:channel-sales', 'channel-message:message-ai-roi-gap', 'skill:roi-evidence'],
      status: 'candidate',
      targetScope: {
        channelIds: ['channel-sales'],
        topicContext: ['B2C业务'],
      },
    });
  });
});
