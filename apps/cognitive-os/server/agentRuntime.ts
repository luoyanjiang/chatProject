import { buildExternalScanDigest, buildChannelDailyInsight } from '../src/domain/channelInsights';
import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  buildChannelIdeaCandidate,
  buildChannelKnowledgePacket,
  buildChannelSummarySnapshot,
  buildChannelWorkspace,
  buildIdeaResearchDossier,
} from '../src/domain/selectors';
import { recommendResearchPlaybookForIdea } from '../src/domain/researchPlaybooks';
import { buildLocalIdeaResearchArtifact } from '../src/domain/localAgentResearchArtifacts';
import {
  buildLocalAgentContextPack,
  buildLocalAgentMemoryRecords,
  resolveLocalAgentDefinition,
} from '../src/domain/localAgents';
import type {
  AgentRuntimeRun,
  AgentRuntimeTaskKind,
  AuditEvent,
  Channel,
  ChannelMember,
  ChannelMessage,
} from '../src/domain/types';
import { applyIdeaResearchCompletion } from '../src/domain/workflowCommands';

export type CognitiveOsAgentRuntimeTaskKind = AgentRuntimeTaskKind;

export interface CognitiveOsAgentRuntimeTaskInput {
  snapshot: CognitiveOsSnapshot;
  kind: CognitiveOsAgentRuntimeTaskKind;
  actor?: string;
  requestedBy?: string;
  channelId?: string;
  ideaId?: string;
  now: string;
}

export interface CognitiveOsAgentRuntimeTaskResult {
  snapshot: CognitiveOsSnapshot;
  auditEvent: AuditEvent;
  agentRun: AgentRuntimeRun;
  createdMessages: ChannelMessage[];
}

type InternalAgentRuntimeTaskResult = Omit<CognitiveOsAgentRuntimeTaskResult, 'agentRun'>;

const compactTimestamp = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');
const uniqueStrings = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))];
const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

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
}: CognitiveOsAgentRuntimeTaskInput): InternalAgentRuntimeTaskResult => {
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
  requestedBy,
  snapshot,
}: CognitiveOsAgentRuntimeTaskInput): InternalAgentRuntimeTaskResult => {
  const channel = findChannel(snapshot, channelId);

  if (!channel) {
    throw new Error('No channel is available for agent runtime.');
  }

  const localAgent = resolveLocalAgentDefinition(snapshot, actor, 'discussion_intervention');
  const contextPack = buildLocalAgentContextPack({
    agent: localAgent,
    channelId: channel.id,
    now,
    snapshot,
    taskKind: 'discussion_intervention',
  });
  const aiActor = findAiActor(snapshot, channel.id, localAgent.name);
  if (!aiActor) {
    throw new Error(`Channel ${channel.id} has no AI actor available.`);
  }
  const outputSummary = [
    '我捕捉到一个可继续验证的关联：角色、证据语言和决策场景之间存在组合模式。',
    `${localAgent.name}：${localAgent.responsibility}`,
    contextPack.skills.length > 0 ? `可用技能：${contextPack.skills.map((skill) => skill.name).join('、')}` : '',
    contextPack.memories.length > 0 ? `相关记忆：${contextPack.memories.map((memory) => memory.summary).join('；')}` : '',
    '建议：围绕当前上下文补齐可验证证据、反证材料和下一步人工确认点。',
  ]
    .filter(Boolean)
    .join('\n');
  const memoryRecords = buildLocalAgentMemoryRecords({
    agent: localAgent,
    channelId: channel.id,
    contextPack,
    now,
    outputSummary,
    sourceRefs: [`agent-runtime:${channel.id}:${compactTimestamp(now)}`],
  });

  const message = buildAgentMessage({
    actor: aiActor,
    channelId: channel.id,
    content: outputSummary,
    currentCount: snapshot.channelMessages.length,
    kind: 'ai_insight',
    now,
  });
  const auditEvent = {
    ...makeAuditEvent(
      'agent_runtime.discussion_intervention',
      localAgent.name,
      channel.id,
      'Channel',
      `${localAgent.name}主动加入频道讨论：${channel.name}`,
      now,
    ),
    metadata: {
      agentId: localAgent.id,
      channelId: channel.id,
      memoryRecordIds: memoryRecords.map((memory) => memory.id),
      requestedBy,
      skillIds: contextPack.skills.map((skill) => skill.id),
      sourceRefs: uniqueStrings([...contextPack.sourceRefs, ...memoryRecords.flatMap((memory) => memory.sourceRefs)]),
    },
  };
  const snapshotWithMessages = appendRuntimeMessages(snapshot, [message], auditEvent);

  return {
    snapshot: {
      ...snapshotWithMessages,
      agentMemories: [
        ...memoryRecords,
        ...snapshotWithMessages.agentMemories.filter(
          (memory) => !memoryRecords.some((nextMemory) => nextMemory.id === memory.id),
        ),
      ],
    },
    auditEvent,
    createdMessages: [message],
  };
};

const runIdeaResearch = ({
  actor = 'AI 调研员',
  ideaId,
  now,
  snapshot,
}: CognitiveOsAgentRuntimeTaskInput): InternalAgentRuntimeTaskResult => {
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

const buildAgentRuntimeRun = (
  input: CognitiveOsAgentRuntimeTaskInput,
  result: InternalAgentRuntimeTaskResult,
): AgentRuntimeRun => {
  const messageChannelId = result.createdMessages[0]?.channelId;
  const channelId = input.channelId ?? messageChannelId;
  const sourceIdea = input.ideaId ? input.snapshot.ideas.find((item) => item.id === input.ideaId) : undefined;
  const idea = input.ideaId ? result.snapshot.ideas.find((item) => item.id === input.ideaId) : undefined;
  const playbookRefs =
    input.kind === 'idea_research' && idea ? [`research-playbook:${recommendResearchPlaybookForIdea(idea).id}`] : [];
  const auditMetadataSourceRefs = isStringArray(result.auditEvent.metadata?.sourceRefs)
    ? result.auditEvent.metadata.sourceRefs
    : [];
  const inputRefs = uniqueStrings([
    ...(input.ideaId ? [`idea:${input.ideaId}`, ...playbookRefs] : channelId ? [`channel:${channelId}`] : []),
    ...auditMetadataSourceRefs,
  ]);
  const outputRefs =
    result.createdMessages.length > 0
      ? result.createdMessages.map((message) => message.id)
      : [result.auditEvent.targetId];
  const researchDossier =
    input.kind === 'idea_research' && sourceIdea
      ? buildIdeaResearchDossier(sourceIdea, input.snapshot.cognitiveDiffs, input.snapshot.knowledgeCandidates, input.now)
      : undefined;
  const researchArtifact =
    sourceIdea && researchDossier
      ? buildLocalIdeaResearchArtifact({
          dossier: researchDossier,
          idea: sourceIdea,
          now: input.now,
        })
      : undefined;

  return {
    id: `agent-run-${input.kind}-${input.ideaId ?? channelId ?? 'workspace'}-${compactTimestamp(input.now)}`,
    taskKind: input.kind,
    actor: result.auditEvent.actor,
    requestedBy: input.requestedBy,
    status: 'succeeded',
    startedAt: input.now,
    completedAt: input.now,
    channelId,
    ideaId: input.ideaId,
    inputRefs,
    outputRefs,
    outputSummary: researchArtifact?.summary ?? result.createdMessages[0]?.content,
    researchArtifacts: researchArtifact ? [researchArtifact] : undefined,
    auditEventId: result.auditEvent.id,
    riskLevel: input.kind === 'idea_research' ? 'L2' : 'L1',
    approvalStatus: 'not_required',
  };
};

const appendAgentRun = (
  result: InternalAgentRuntimeTaskResult,
  agentRun: AgentRuntimeRun,
): CognitiveOsAgentRuntimeTaskResult => ({
  ...result,
  agentRun,
  snapshot: {
    ...result.snapshot,
    agentRuntimeRuns: [
      agentRun,
      ...(result.snapshot.agentRuntimeRuns ?? []).filter((run) => run.id !== agentRun.id),
    ].slice(0, 100),
  },
});

export function runCognitiveOsAgentRuntimeTask(
  input: CognitiveOsAgentRuntimeTaskInput,
): CognitiveOsAgentRuntimeTaskResult {
  let result: InternalAgentRuntimeTaskResult;

  if (input.kind === 'daily_summary') {
    result = runDailySummary(input);
    return appendAgentRun(result, buildAgentRuntimeRun(input, result));
  }

  if (input.kind === 'discussion_intervention') {
    result = runDiscussionIntervention(input);
    return appendAgentRun(result, buildAgentRuntimeRun(input, result));
  }

  result = runIdeaResearch(input);
  return appendAgentRun(result, buildAgentRuntimeRun(input, result));
}
