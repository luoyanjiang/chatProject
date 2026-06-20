import { buildLocalAgentContextPack, resolveLocalAgentDefinition } from '../src/domain/localAgents';
import type { KnowledgePlatformCallback } from '../src/domain/knowledgePlatformContract';
import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import type { Channel, ManagedAgentDefinition } from '../src/domain/types';

export type AgentHubCertaintyLevel = 'high' | 'medium' | 'low';
export type AgentHubSourceSystem = 'github' | 'jira' | 'slack' | 'signalhub';
export type AgentHubSourceEventType =
  | 'code_merged'
  | 'requirement_released'
  | 'conversation_insight'
  | 'document_processed';

export interface AgentHubSourceEvent {
  sourceId?: string;
  sourceSystem: AgentHubSourceSystem;
  summary?: string;
  type: AgentHubSourceEventType;
}

export interface AgentHubExecutionRequest {
  agentId: string;
  channelId: string;
  requesterId?: string;
  workspaceId?: string;
  input: {
    attachments: Array<{ name?: string; url?: string }>;
    certaintyLevel: AgentHubCertaintyLevel;
    history: Array<{
      role?: 'assistant' | 'system' | 'user';
      author: string;
      content: string;
      createdAt: string;
    }>;
    injectedContext: Array<{
      id?: string;
      type?: string;
      content: string;
      metadata?: Record<string, unknown>;
      source: 'signalhub_assets' | 'ontocore';
      sourceId: string;
      sourceRef?: string;
      text?: string;
      title: string;
    }>;
    message: string;
    scopeContext?: Record<string, string>;
    sourceEvent: AgentHubSourceEvent;
  };
}

export interface ExternalWebhookExecutionTrigger {
  agentId?: string;
  attachments?: Array<{ name?: string; url?: string }>;
  certaintyLevel: AgentHubCertaintyLevel;
  channelId: string;
  excludeHistoryMessageIds?: string[];
  injectedContext?: AgentHubExecutionRequest['input']['injectedContext'];
  message: string;
  requesterId?: string;
  scopeContext?: Record<string, string | undefined>;
  sourceEvent: AgentHubSourceEvent;
  sourceRefs: string[];
  workspaceId?: string;
}

export interface AgentHubExecutionStatusChangedEvent {
  data: {
    agentId: string;
    channelId: string | null;
    executionId: string;
    orgId: string;
    output?: {
      citations?: string[];
      text?: string;
    };
    status: 'completed' | 'failed' | 'paused_for_human';
  };
  event: 'execution.status_changed';
  id: string;
  timestamp: string;
}

export interface AgentHubExecutionReplyAction {
  description?: string;
  href?: string;
  id?: string;
  kind?: 'workflow_action' | 'external_link' | 'human_input';
  label: string;
  statusLabel?: string;
  value: string;
  variant?: 'primary' | 'secondary' | 'danger';
}

export interface AgentHubExecutionReplyCitation {
  excerpt?: string;
  sourceRef?: string;
  title: string;
  url?: string;
}

export interface AgentHubExecutionRepliedEvent {
  data: {
    actions?: AgentHubExecutionReplyAction[];
    agentId: string;
    channelId: string;
    citations?: AgentHubExecutionReplyCitation[];
    executionId: string;
    orgId: string;
    rootMessageId?: string;
    status?: 'completed' | 'failed' | 'paused_for_human';
    text: string;
    threadId?: string;
  };
  event: 'execution.replied';
  id: string;
  idempotencyKey?: string;
  timestamp: string;
}

export interface AgentHubEvolutionSignalEvent {
  data: {
    insights: Array<{
      executionCount: number;
      importance: number;
      summary: string;
      theme: string;
    }>;
    orgId: string;
    period: string;
  };
  event: 'evolution.signal';
  id: string;
  timestamp?: string;
}

export type AgentHubWebhookEvent =
  | AgentHubExecutionRepliedEvent
  | AgentHubExecutionStatusChangedEvent
  | AgentHubEvolutionSignalEvent;

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const uniqueStrings = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))];

const truncateText = (value: string, maxLength: number) =>
  value.length > maxLength ? `${value.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…` : value;

const normalizeText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const normalizeArray = <T>(value: T[] | undefined) => (Array.isArray(value) ? value : []);

const summarizeListItems = ({
  snapshot,
  listId,
}: {
  listId: string;
  snapshot: CognitiveOsSnapshot;
}) =>
  snapshot.channelListItems
    .filter((item) => item.listId === listId)
    .slice(0, 5)
    .map((item) => item.title.trim())
    .filter(Boolean)
    .join(' / ');

export const selectChannelContractAgent = (
  snapshot: CognitiveOsSnapshot,
  channelId: string,
): ManagedAgentDefinition | undefined => {
  const channelAiMembers = snapshot.channelMembers.filter(
    (member) => member.channelId === channelId && member.kind === 'ai' && member.invitationStatus !== 'pending',
  );
  const activeAgents = snapshot.managedAgents.filter((agent) => agent.status === 'active');

  for (const member of channelAiMembers) {
    const matchedAgent = activeAgents.find(
      (agent) =>
        agent.id === member.id ||
        agent.name === member.name ||
        agent.templateName === member.role ||
        agent.name === member.role,
    );

    if (matchedAgent) {
      return matchedAgent;
    }
  }

  return activeAgents.find((agent) => agent.source === 'external') ?? activeAgents[0];
};

export const buildAgentHubExecutionRequest = ({
  agentId,
  attachments,
  certaintyLevel,
  channel,
  excludeHistoryMessageIds,
  injectedContext,
  message,
  now,
  requesterId,
  scopeContext,
  snapshot,
  sourceEvent,
  workspaceId,
}: {
  agentId: string;
  attachments?: Array<{ name?: string; url?: string }>;
  certaintyLevel: AgentHubCertaintyLevel;
  channel: Channel;
  excludeHistoryMessageIds?: string[];
  injectedContext?: AgentHubExecutionRequest['input']['injectedContext'];
  message: string;
  now: string;
  requesterId?: string;
  scopeContext?: Record<string, string | undefined>;
  snapshot: CognitiveOsSnapshot;
  sourceEvent: AgentHubSourceEvent;
  workspaceId?: string;
}): AgentHubExecutionRequest => {
  const localAgent = resolveLocalAgentDefinition(snapshot, agentId, 'discussion_intervention');
  const contextPack = buildLocalAgentContextPack({
    agent: localAgent,
    channelId: channel.id,
    now,
    snapshot,
    taskKind: 'discussion_intervention',
  });
  const canvasContext = snapshot.channelCanvases
    .filter((canvas) => canvas.channelId === channel.id && canvas.status === 'active')
    .slice(0, 2)
    .map((canvas) => {
      const blockSummary = snapshot.channelCanvasBlocks
        .filter((block) => block.canvasId === canvas.id)
        .slice(0, 5)
        .map((block) => normalizeText(block.title) || normalizeText(block.body))
        .filter(Boolean)
        .join(' / ');

      return {
        content: truncateText(blockSummary || '暂无正文。', 600),
        id: `ctx-canvas-${compactId(canvas.id)}`,
        source: 'signalhub_assets' as const,
        sourceId: `canvas:${canvas.id}`,
        sourceRef: `canvas:${canvas.id}`,
        text: truncateText(blockSummary || '暂无正文。', 600),
        title: normalizeText(canvas.title) || '频道文档',
        type: 'canvas',
      };
    });
  const listContext = snapshot.channelLists
    .filter((list) => list.channelId === channel.id && list.status === 'active')
    .slice(0, 2)
    .map((list) => {
      const summary = truncateText(summarizeListItems({ listId: list.id, snapshot }) || '暂无列表项。', 600);

      return {
        content: summary,
        id: `ctx-list-${compactId(list.id)}`,
        source: 'signalhub_assets' as const,
        sourceId: `list:${list.id}`,
        sourceRef: `list:${list.id}`,
        text: summary,
        title: normalizeText(list.title) || '频道 List',
        type: 'list',
      };
    });
  const memoryContext = contextPack.memories.slice(0, 3).map((memory) => ({
    content: truncateText(memory.summary, 400),
    id: `ctx-memory-${compactId(memory.id)}`,
    source: 'signalhub_assets' as const,
    sourceId: `memory:${memory.id}`,
    sourceRef: `memory:${memory.id}`,
    text: truncateText(memory.summary, 400),
    title: `记忆 · ${memory.horizon}`,
    type: 'memory',
  }));
  const excludedHistoryMessageIds = new Set((excludeHistoryMessageIds ?? []).map((id) => id.trim()).filter(Boolean));
  const history = contextPack.recentMessages
    .filter((item) => !excludedHistoryMessageIds.has(item.id))
    .slice(-10)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
    .map((item) => ({
      author: item.authorName,
      content: truncateText(item.content, 500),
      createdAt: item.createdAt,
      role: item.authorKind === 'ai' ? 'assistant' as const : 'user' as const,
    }));
  const normalizedScopeContext = Object.fromEntries(
    Object.entries(scopeContext ?? {})
      .map(([key, value]) => [key, normalizeText(value)] as const)
      .filter(([, value]) => Boolean(value)),
  );

  return {
    agentId: localAgent.id,
    channelId: channel.id,
    ...(requesterId ? { requesterId } : {}),
    ...(workspaceId ? { workspaceId } : {}),
    input: {
      attachments: attachments ?? [],
      certaintyLevel,
      history,
      injectedContext: [...(injectedContext ?? []), ...canvasContext, ...listContext, ...memoryContext].slice(0, 8),
      message,
      ...(Object.keys(normalizedScopeContext).length > 0 ? { scopeContext: normalizedScopeContext } : {}),
      sourceEvent,
    },
  };
};

export const buildAgentHubRunInputRefs = ({
  certaintyLevel,
  executionId,
  sourceEvent,
  sourceRefs,
}: {
  certaintyLevel: AgentHubCertaintyLevel;
  executionId: string;
  sourceEvent: AgentHubSourceEvent;
  sourceRefs: string[];
}) =>
  uniqueStrings([
    `agenthub-execution:${executionId}`,
    `certainty:${certaintyLevel}`,
    `source-event:${sourceEvent.sourceSystem}:${sourceEvent.type}${sourceEvent.sourceId ? `:${sourceEvent.sourceId}` : ''}`,
    ...sourceRefs,
  ]);

export const buildOntologyChangeChannelMessageContent = (callback: KnowledgePlatformCallback) => {
  const title = normalizeText(callback.title) || callback.summary;
  const description = normalizeText(callback.description) || callback.summary;
  const certaintyBasis = normalizeText(callback.certaintyBasis) || 'unknown';
  const priority = normalizeText(callback.priority) || 'medium';

  return [
    `🧠 Ontology Change Proposed: ${title}`,
    description,
    `Triggered by: ${certaintyBasis}`,
    `Priority: ${priority}`,
  ].join('\n');
};

export const buildOntologyChangeSlackText = (callback: KnowledgePlatformCallback) => {
  const title = normalizeText(callback.title) || callback.summary;
  const description = truncateText(normalizeText(callback.description) || callback.summary, 200);
  const certaintyBasis = normalizeText(callback.certaintyBasis) || 'unknown';
  const priority = normalizeText(callback.priority) || 'medium';
  const reviewUrl = normalizeText(callback.reviewUrl);

  return [
    `🧠 Ontology Change Proposed: ${title}`,
    description,
    `Triggered by: ${certaintyBasis}`,
    `Priority: ${priority}`,
    ...(reviewUrl ? [`👉 Review in OntoCore: ${reviewUrl}`] : []),
  ].join('\n');
};

export const buildOntologyChangeJiraIssueInput = ({
  callback,
  projectKey,
}: {
  callback: KnowledgePlatformCallback;
  projectKey: string;
}) => {
  const title = normalizeText(callback.title) || callback.summary;
  const description = normalizeText(callback.description) || callback.summary;
  const certaintyBasis = normalizeText(callback.certaintyBasis) || 'unknown';
  const reviewUrl = normalizeText(callback.reviewUrl);
  const priorityName = callback.priority === 'high' ? 'High' : callback.priority === 'low' ? 'Low' : 'Medium';

  return {
    fields: {
      description: `${description}\n\nReview URL: ${reviewUrl}\nTriggered by: ${certaintyBasis}`.trim(),
      labels: ['nexaos', 'ontology-change'],
      priority: {
        name: priorityName,
      },
      project: {
        key: projectKey,
      },
      summary: `[OntoCore] ${title}`,
    },
    reviewUrl,
  };
};

export const buildAgentHubExecutionMessageContent = (event: AgentHubExecutionStatusChangedEvent) => {
  const outputText = normalizeText(event.data.output?.text);

  if (event.data.status === 'paused_for_human') {
    return [outputText || 'AgentHub 执行已暂停，等待人工确认。', '状态：等待人工确认。'].join('\n\n');
  }

  if (event.data.status === 'failed') {
    return outputText || `AgentHub 执行失败：${event.data.executionId}`;
  }

  return outputText || `AgentHub 执行已完成：${event.data.executionId}`;
};

export const buildAgentHubReplyMessageContent = (event: AgentHubExecutionRepliedEvent) =>
  normalizeText(event.data.text) || `AgentHub 已回复：${event.data.executionId}`;

export const buildEvolutionSignalMessageContent = (event: AgentHubEvolutionSignalEvent) => {
  const insightLines = normalizeArray(event.data.insights)
    .slice(0, 4)
    .map(
      (insight, index) =>
        `${index + 1}. ${insight.theme} · ${insight.summary} · ${insight.executionCount} 次执行 · 重要度 ${insight.importance}`,
    );

  return [
    `AgentHub 演化信号 · ${event.data.period}`,
    ...(insightLines.length > 0 ? insightLines : ['暂无新的演化洞察。']),
  ].join('\n');
};

export const mapGitHubWebhookToExecutionTrigger = ({
  channelId,
  deliveryId,
  eventName,
  payload,
  workspaceId,
}: {
  channelId: string;
  deliveryId?: string;
  eventName: string;
  payload: Record<string, unknown>;
  workspaceId?: string;
}): ExternalWebhookExecutionTrigger | undefined => {
  const repository = payload.repository;
  const repositoryRecord = isRecord(repository) ? repository : undefined;
  const repositoryName =
    typeof repositoryRecord?.full_name === 'string'
      ? repositoryRecord.full_name
      : 'unknown-repository';

  if (eventName === 'pull_request') {
    const pullRequest = payload.pull_request;
    const pullRequestRecord = isRecord(pullRequest) ? pullRequest : undefined;
    const action = normalizeText(payload.action);
    const isMerged =
      pullRequestRecord &&
      (pullRequestRecord.merged === true || pullRequestRecord.merged === 'true');

    if (action === 'closed' && isMerged) {
      const prNumber =
        typeof pullRequestRecord?.number === 'number'
          ? pullRequestRecord.number
          : undefined;
      const prTitle =
        pullRequestRecord ? normalizeText(pullRequestRecord.title) : '';
      const sourceId = prNumber ? `pr-${prNumber}` : `delivery-${deliveryId ?? compactId(repositoryName)}`;

      return {
        certaintyLevel: 'high',
        channelId,
        message: `GitHub 合并 PR${prNumber ? ` #${prNumber}` : ''}：${prTitle || repositoryName}`,
        sourceEvent: {
          sourceId,
          sourceSystem: 'github',
          summary: `${repositoryName}${prNumber ? ` PR#${prNumber}` : ''}${prTitle ? ` · ${prTitle}` : ''}`,
          type: 'code_merged',
        },
        sourceRefs: uniqueStrings([
          `github:repository:${repositoryName}`,
          ...(prNumber ? [`github:pull_request:${prNumber}`] : []),
          ...(deliveryId ? [`github:delivery:${deliveryId}`] : []),
        ]),
        workspaceId,
      };
    }
  }

  if (eventName === 'release' && normalizeText(payload.action) === 'published') {
    const release = payload.release;
    const releaseRecord = isRecord(release) ? release : undefined;
    const tagName = releaseRecord ? normalizeText(releaseRecord.tag_name) : '';
    const releaseName = releaseRecord ? normalizeText(releaseRecord.name) : '';

    return {
      certaintyLevel: 'high',
      channelId,
      message: `GitHub 发布 Release：${releaseName || tagName || repositoryName}`,
      sourceEvent: {
        sourceId: tagName || releaseName || deliveryId,
        sourceSystem: 'github',
        summary: `${repositoryName} 发布 ${releaseName || tagName || 'release'}`,
        type: 'requirement_released',
      },
      sourceRefs: uniqueStrings([
        `github:repository:${repositoryName}`,
        ...(tagName ? [`github:release:${tagName}`] : []),
        ...(deliveryId ? [`github:delivery:${deliveryId}`] : []),
      ]),
      workspaceId,
    };
  }

  if (eventName === 'push') {
    const ref = normalizeText(payload.ref);
    const defaultBranch =
      repositoryRecord ? normalizeText(repositoryRecord.default_branch) : '';
    const after = normalizeText(payload.after);

    if (defaultBranch && ref === `refs/heads/${defaultBranch}`) {
      return {
        certaintyLevel: 'high',
        channelId,
        message: `GitHub 默认分支推送已到达：${repositoryName}${after ? ` @ ${after.slice(0, 8)}` : ''}`,
        sourceEvent: {
          sourceId: after || deliveryId,
          sourceSystem: 'github',
          summary: `${repositoryName} 默认分支已更新`,
          type: 'code_merged',
        },
        sourceRefs: uniqueStrings([
          `github:repository:${repositoryName}`,
          ...(after ? [`github:commit:${after}`] : []),
          ...(deliveryId ? [`github:delivery:${deliveryId}`] : []),
        ]),
        workspaceId,
      };
    }
  }

  return undefined;
};

export const mapJiraWebhookToExecutionTrigger = ({
  channelId,
  payload,
  workspaceId,
}: {
  channelId: string;
  payload: Record<string, unknown>;
  workspaceId?: string;
}): ExternalWebhookExecutionTrigger | undefined => {
  const issue = payload.issue;
  const issueRecord = isRecord(issue) ? issue : undefined;
  const issueFields = issueRecord && isRecord(issueRecord.fields)
    ? issueRecord.fields
    : undefined;
  const issueKey = issueRecord ? normalizeText(issueRecord.key) : '';
  const summary = issueFields ? normalizeText(issueFields.summary) : '';
  const issueType = issueFields && isRecord(issueFields.issuetype) ? issueFields.issuetype : undefined;
  const issueStatus = issueFields && isRecord(issueFields.status) ? issueFields.status : undefined;
  const issueTypeName =
    issueType
      ? normalizeText(issueType.name)
      : '';
  const statusName =
    issueStatus
      ? normalizeText(issueStatus.name)
      : '';
  const webhookEvent = normalizeText(payload.webhookEvent);
  const statusChangedToDone =
    webhookEvent === 'jira:issue_updated' &&
    (statusName.toLowerCase() === 'released' || statusName.toLowerCase() === 'done');

  if (statusChangedToDone) {
    return {
      certaintyLevel: 'high',
      channelId,
      message: `Jira 事项 ${issueKey || 'unknown'} 已进入 ${statusName || 'Done'}：${summary || '未命名事项'}`,
      sourceEvent: {
        sourceId: issueKey || undefined,
        sourceSystem: 'jira',
        summary: `${issueKey} · ${summary || statusName}`,
        type: 'requirement_released',
      },
      sourceRefs: uniqueStrings([...(issueKey ? [`jira:issue:${issueKey}`] : [])]),
      workspaceId,
    };
  }

  if (
    webhookEvent === 'jira:issue_created' &&
    (issueTypeName.toLowerCase() === 'epic' || issueTypeName.toLowerCase() === 'story')
  ) {
    return {
      certaintyLevel: 'medium',
      channelId,
      message: `Jira 新建 ${issueTypeName} ${issueKey || ''}：${summary || '未命名事项'}`.trim(),
      sourceEvent: {
        sourceId: issueKey || undefined,
        sourceSystem: 'jira',
        summary: `${issueKey} · ${summary || issueTypeName}`,
        type: 'conversation_insight',
      },
      sourceRefs: uniqueStrings([...(issueKey ? [`jira:issue:${issueKey}`] : [])]),
      workspaceId,
    };
  }

  return undefined;
};
