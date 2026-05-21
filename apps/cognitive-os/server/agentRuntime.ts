import { buildExternalScanDigest, buildChannelDailyInsight } from '../src/domain/channelInsights';
import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  buildChannelIdeaCandidate,
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildIdeaResearchDossier,
} from '../src/domain/selectors';
import type { AuditEvent, Channel, ChannelMember, ChannelMessage } from '../src/domain/types';
import { applyIdeaResearchCompletion } from '../src/domain/workflowCommands';

export type CognitiveOsAgentRuntimeTaskKind = 'discussion_intervention' | 'daily_summary' | 'idea_research';

export interface CognitiveOsAgentRuntimeTaskInput {
  snapshot: CognitiveOsSnapshot;
  kind: CognitiveOsAgentRuntimeTaskKind;
  actor?: string;
  channelId?: string;
  ideaId?: string;
  now: string;
}

export interface CognitiveOsAgentRuntimeTaskResult {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  createdMessages: ChannelMessage[];
}

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const makeAuditEvent = (
  action: AuditEvent['action'],
  actor: string,
  targetId: string,
  targetType: AuditEvent['targetType'],
  summary: string,
  now: string,
): AuditEvent => ({
  id: `audit-${targetId}-${action}-${compactTimestamp(now)}`,
  action,
  actor,
  createdAt: now,
  summary,
  targetId,
  targetType,
});

const findChannel = (snapshot: CognitiveOsSnapshot, channelId?: string): Channel | undefined =>
  snapshot.channels.find((channel) => channel.id === channelId) ?? snapshot.channels[0];

const findAiActor = (snapshot: CognitiveOsSnapshot, channelId: string, actor?: string): ChannelMember | undefined =>
  snapshot.channelMembers.find(
    (member) =>
      member.channelId === channelId &&
      member.kind === 'ai' &&
      (!actor || member.name === actor || member.id === actor || member.role === actor),
  ) ?? snapshot.channelMembers.find((member) => member.channelId === channelId && member.kind === 'ai');

const buildAgentMessage = ({
  actor,
  channelId,
  content,
  currentCount,
  kind,
  now,
}: {
  actor: ChannelMember;
  channelId: string;
  content: string;
  currentCount: number;
  kind: ChannelMessage['kind'];
  now: string;
}): ChannelMessage => ({
  id: `message-${channelId}-agent-${compactTimestamp(now)}-${currentCount + 1}`,
  channelId,
  authorId: actor.id,
  authorKind: 'ai',
  authorName: actor.name,
  authorRole: actor.role,
  content,
  createdAt: now,
  kind,
});

const appendRuntimeMessages = (
  snapshot: CognitiveOsSnapshot,
  messages: ChannelMessage[],
  auditEvent: AuditEvent,
): CognitiveOsSnapshot => ({
  ...snapshot,
  auditEvents: [auditEvent, ...snapshot.auditEvents.filter((event) => event.id !== auditEvent.id)].slice(0, 50),
  channelMessages: [...messages, ...snapshot.channelMessages.filter((message) => !messages.some((item) => item.id === message.id))],
});

const runDailySummary = ({
  actor,
  channelId,
  now,
  snapshot,
}: CognitiveOsAgentRuntimeTaskInput): CognitiveOsAgentRuntimeTaskResult => {
  const channel = findChannel(snapshot, channelId);

  if (!channel) {
    throw new Error('No channel is available for agent runtime.');
  }

  const aiActor = findAiActor(snapshot, channel.id, actor);
  if (!aiActor) {
    throw new Error(`Channel ${channel.id} has no AI actor available.`);
  }

  const workspace = buildChannelWorkspace(
    channel,
    snapshot.channelMembers,
    snapshot.channelMessages,
    snapshot.topics,
    snapshot.cognitiveDiffs,
    snapshot.actions,
  );
  const summary = buildChannelSummarySnapshot(workspace, snapshot.ideas, snapshot.knowledgeCandidates, now);
  const packet = buildChannelKnowledgePacket(workspace, summary, snapshot.ideas, snapshot.knowledgeCandidates, now);
  const candidate = buildChannelIdeaCandidate(workspace, summary, packet, now);
  const externalDigest = buildExternalScanDigest({
    channelId: channel.id,
    scanRuns: snapshot.externalInformationScanRuns,
    sources: snapshot.externalInformationSources,
  });
  const insight = buildChannelDailyInsight({
    candidate,
    externalDigest,
    externalSignals: externalDigest.signals,
    now,
    summary,
    workspace,
  });
  const message = buildAgentMessage({
    actor: aiActor,
    channelId: channel.id,
    content: [
      `每日摘要：${insight.internalSummary[0]}`,
      `变化：${insight.changes.map((change) => change.title).join('；') || '暂无显著变化'}`,
      `建议：${insight.recommendedActions[0] ?? candidate.nextAction}`,
    ].join('\n'),
    currentCount: snapshot.channelMessages.length,
    kind: 'summary_card',
    now,
  });
  const auditEvent = makeAuditEvent(
    'agent_runtime.daily_summary',
    aiActor.name,
    channel.id,
    'Channel',
    `${aiActor.name}生成频道每日摘要：${channel.name}`,
    now,
  );

  return {
    snapshot: appendRuntimeMessages(snapshot, [message], auditEvent),
    auditEvent,
    createdMessages: [message],
  };
};

const runDiscussionIntervention = ({
  actor,
  channelId,
  now,
  snapshot,
}: CognitiveOsAgentRuntimeTaskInput): CognitiveOsAgentRuntimeTaskResult => {
  const channel = findChannel(snapshot, channelId);

  if (!channel) {
    throw new Error('No channel is available for agent runtime.');
  }

  const aiActor = findAiActor(snapshot, channel.id, actor);
  if (!aiActor) {
    throw new Error(`Channel ${channel.id} has no AI actor available.`);
  }

  const message = buildAgentMessage({
    actor: aiActor,
    channelId: channel.id,
    content: '我捕捉到一个可继续验证的关联：当前讨论的阻塞点可能不是单一需求，而是角色、证据语言和决策场景之间的组合模式。',
    currentCount: snapshot.channelMessages.length,
    kind: 'ai_insight',
    now,
  });
  const auditEvent = makeAuditEvent(
    'agent_runtime.discussion_intervention',
    aiActor.name,
    channel.id,
    'Channel',
    `${aiActor.name}主动加入频道讨论：${channel.name}`,
    now,
  );

  return {
    snapshot: appendRuntimeMessages(snapshot, [message], auditEvent),
    auditEvent,
    createdMessages: [message],
  };
};

const runIdeaResearch = ({
  actor = 'AI 调研员',
  ideaId,
  now,
  snapshot,
}: CognitiveOsAgentRuntimeTaskInput): CognitiveOsAgentRuntimeTaskResult => {
  const idea = snapshot.ideas.find((item) => item.id === ideaId);

  if (!idea) {
    throw new Error(`Idea ${ideaId ?? ''} was not found.`);
  }

  const dossier = buildIdeaResearchDossier(idea, snapshot.cognitiveDiffs, snapshot.knowledgeCandidates, now);
  const result = applyIdeaResearchCompletion({
    actor,
    dossier,
    idea,
    ideaResearchDossierStatuses: snapshot.ideaResearchDossierStatuses,
    ideaRows: snapshot.ideas,
  });
  const auditEvent = {
    ...result.auditEvent,
    createdAt: now,
  };
  const nextSnapshot = {
    ...snapshot,
    ideaResearchDossierStatuses: result.patch.ideaResearchDossierStatuses,
    ideas: result.patch.ideaRows,
    auditEvents: [auditEvent, ...snapshot.auditEvents.filter((event) => event.id !== auditEvent.id)].slice(
      0,
      50,
    ),
  };

  return {
    snapshot: nextSnapshot,
    auditEvent,
    createdMessages: [],
  };
};

export function runCognitiveOsAgentRuntimeTask(
  input: CognitiveOsAgentRuntimeTaskInput,
): CognitiveOsAgentRuntimeTaskResult {
  if (input.kind === 'daily_summary') {
    return runDailySummary(input);
  }

  if (input.kind === 'discussion_intervention') {
    return runDiscussionIntervention(input);
  }

  return runIdeaResearch(input);
}
