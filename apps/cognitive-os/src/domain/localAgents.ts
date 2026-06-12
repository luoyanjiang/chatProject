import type { CognitiveOsSnapshot } from './mockApi';
import type {
  AgentMemoryHorizon,
  AgentMemoryRecord,
  AgentRuntimeTaskKind,
  AgentSkillDefinition,
  ChannelMessage,
  ManagedAgentDefinition,
} from './types';

export interface LocalAgentContextPack {
  agent: ManagedAgentDefinition;
  channelId?: string;
  ideaId?: string;
  memories: AgentMemoryRecord[];
  prompt: string;
  recentMessages: ChannelMessage[];
  skills: AgentSkillDefinition[];
  sourceRefs: string[];
}

export interface BuildLocalAgentContextPackInput {
  agent: ManagedAgentDefinition;
  channelId?: string;
  ideaId?: string;
  now: string;
  snapshot: CognitiveOsSnapshot;
  taskKind: AgentRuntimeTaskKind;
}

export interface BuildLocalAgentMemoryRecordsInput {
  agent: ManagedAgentDefinition;
  channelId?: string;
  contextPack: LocalAgentContextPack;
  ideaId?: string;
  now: string;
  outputSummary: string;
  sourceRefs: string[];
}

const uniqueStrings = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))];

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const defaultContextPolicy: Required<ManagedAgentDefinition>['contextPolicy'] = {
  includeChannelMessages: true,
  includeMemories: true,
  maxMessages: 6,
  memoryHorizons: ['medium', 'long'],
  sourceRefs: [],
};

const defaultMemoryPolicy: Required<ManagedAgentDefinition>['memoryPolicy'] = {
  enabled: true,
  longTermImportanceThreshold: 0.8,
  maxRecords: 8,
  writeHorizon: 'medium',
};

export const buildFallbackLocalAgentDefinition = (
  agentId: string | undefined,
  taskKind: AgentRuntimeTaskKind,
): ManagedAgentDefinition => ({
  id: agentId?.trim() || `local-agent-${taskKind}`,
  contextPolicy: defaultContextPolicy,
  memoryPolicy: defaultMemoryPolicy,
  mode: '协作',
  name: agentId?.trim() || 'SignalHub 本地 Agent',
  promptTemplate: '你是 SignalHub 本地 Agent，请基于可见上下文、技能和记忆给出可审阅输出。',
  responsibility: '在 Agent Platform 上线前支撑 SignalHub 内部 Agent 穿透测试',
  scope: 'signalhub-local',
  skillIds: [],
  source: 'internal',
  status: 'active',
  templateName: 'SignalHub 本地 Agent',
});

export const resolveLocalAgentDefinition = (
  snapshot: CognitiveOsSnapshot,
  agentId: string | undefined,
  taskKind: AgentRuntimeTaskKind,
): ManagedAgentDefinition => {
  const normalizedAgentId = agentId?.trim();
  const agent = snapshot.managedAgents.find(
    (candidate) =>
      candidate.status === 'active' &&
      (candidate.id === normalizedAgentId || candidate.name === normalizedAgentId || candidate.templateName === normalizedAgentId),
  );

  return agent ?? buildFallbackLocalAgentDefinition(normalizedAgentId, taskKind);
};

export const resolveLocalAgentSkills = (
  snapshot: CognitiveOsSnapshot,
  agent: ManagedAgentDefinition,
  taskKind: AgentRuntimeTaskKind,
): AgentSkillDefinition[] => {
  const skillIds = new Set(agent.skillIds ?? []);

  return snapshot.agentSkills.filter(
    (skill) =>
      skillIds.has(skill.id) &&
      (skill.allowedTaskKinds.length === 0 || skill.allowedTaskKinds.includes(taskKind)),
  );
};

export const buildLocalAgentContextPack = ({
  agent,
  channelId,
  ideaId,
  snapshot,
  taskKind,
}: BuildLocalAgentContextPackInput): LocalAgentContextPack => {
  const contextPolicy = {
    ...defaultContextPolicy,
    ...agent.contextPolicy,
  };
  const skills = resolveLocalAgentSkills(snapshot, agent, taskKind);
  const recentMessages = contextPolicy.includeChannelMessages
    ? snapshot.channelMessages
        .filter((message) => !channelId || message.channelId === channelId)
        .slice(0, Math.max(0, contextPolicy.maxMessages))
    : [];
  const memories = contextPolicy.includeMemories
    ? snapshot.agentMemories
        .filter((memory) => memory.agentId === agent.id)
        .filter((memory) => !channelId || !memory.channelId || memory.channelId === channelId)
        .filter((memory) => !ideaId || !memory.ideaId || memory.ideaId === ideaId)
        .filter((memory) => contextPolicy.memoryHorizons.includes(memory.horizon))
        .sort((left, right) => right.importance - left.importance || right.updatedAt.localeCompare(left.updatedAt))
        .slice(0, Math.max(0, agent.memoryPolicy?.maxRecords ?? defaultMemoryPolicy.maxRecords))
    : [];
  const sourceRefs = uniqueStrings([
    ...(channelId ? [`channel:${channelId}`] : []),
    ...(ideaId ? [`idea:${ideaId}`] : []),
    ...contextPolicy.sourceRefs,
    ...skills.flatMap((skill) => skill.sourceRefs),
    ...memories.flatMap((memory) => memory.sourceRefs),
  ]);
  const prompt = [
    agent.promptTemplate ?? buildFallbackLocalAgentDefinition(agent.id, taskKind).promptTemplate,
    skills.length > 0 ? `技能：${skills.map((skill) => `${skill.name} - ${skill.promptSnippet}`).join('；')}` : '',
    memories.length > 0 ? `记忆：${memories.map((memory) => memory.summary).join('；')}` : '',
    recentMessages.length > 0 ? `上下文：${recentMessages.map((message) => message.content).join(' / ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    agent,
    channelId,
    ideaId,
    memories,
    prompt,
    recentMessages,
    skills,
    sourceRefs,
  };
};

export const buildLocalAgentMemoryRecords = ({
  agent,
  channelId,
  contextPack,
  ideaId,
  now,
  outputSummary,
  sourceRefs,
}: BuildLocalAgentMemoryRecordsInput): AgentMemoryRecord[] => {
  const policy = {
    ...defaultMemoryPolicy,
    ...agent.memoryPolicy,
  };

  if (!policy.enabled) {
    return [];
  }

  const horizons: AgentMemoryHorizon[] =
    policy.writeHorizon === 'both' ? ['medium', 'long'] : [policy.writeHorizon];
  const baseSourceRefs = uniqueStrings([...contextPack.sourceRefs, ...sourceRefs]);

  return horizons.map((horizon) => ({
    id: `agent-memory-${compactId(agent.id)}-${horizon}-${compactId(now)}`,
    agentId: agent.id,
    ...(channelId ? { channelId } : {}),
    ...(ideaId ? { ideaId } : {}),
    createdAt: now,
    horizon,
    importance: horizon === 'long' ? policy.longTermImportanceThreshold : 0.6,
    sourceRefs: baseSourceRefs,
    summary: outputSummary,
    updatedAt: now,
  }));
};
