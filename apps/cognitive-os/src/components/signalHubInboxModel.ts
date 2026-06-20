import type { OpportunityRadarRow } from '../domain/opportunityRadar';
import type { SignalHubSearchSubscriptionEvaluation } from '../domain/signalHubSearchSubscriptions';
import type {
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelList,
  ChannelListItem,
  ChannelMessage,
  ChannelThread,
  ContextSignalProjection,
  Opportunity,
  Signal,
} from '../domain/types';
import type {
  WorkflowGenerationCandidate,
  WorkflowGenerationRiskSummary,
  WorkflowGenerationValidationIssue,
} from '../domain/workflowGeneration';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { UserChannelPreference } from '../domain/workspaceNavigation';
import { getChannelCanvasComments } from './channelCanvasDiscussionModel';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';
import type { SignalHubInboxItem } from './SignalHubInboxView';

export interface BuildSignalHubInboxItemsInput {
  activeActorId: string;
  activeWorkflowOpportunity?: Opportunity;
  aiEvent?: Pick<AuditEvent, 'createdAt' | 'id'>;
  auditEvents?: AuditEvent[];
  canvases: ChannelCanvas[];
  channel: Channel;
  channelPreference?: UserChannelPreference;
  contextSignals?: ContextSignalProjection[];
  lists: ChannelList[];
  listItems: ChannelListItem[];
  messages: ChannelMessage[];
  opportunityRows: OpportunityRadarRow[];
  searchSubscriptionEvaluations?: SignalHubSearchSubscriptionEvaluation[];
  selectedOpportunityRow?: OpportunityRadarRow;
  signals?: Signal[];
  summaryUpdatedAt: string;
  threads: ChannelThread[];
  visibleChannels?: Channel[];
  workflowOutboxItems: WorkflowOutboxItem[];
}

interface ThreadArtifactActivity {
  labels: Set<string>;
  updatedAt: string;
}

type WorkflowGenerationInboxCandidate = WorkflowGenerationCandidate & {
  riskSummary?: WorkflowGenerationRiskSummary;
  validationIssues?: WorkflowGenerationValidationIssue[];
};

const threadRefsFrom = (sourceRefs: string[] = []) => sourceRefs.filter((sourceRef) => sourceRef.startsWith('thread:'));

const isObjectRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const metadataString = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const metadataStringArray = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];
  return isStringArray(value) ? value : [];
};

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter((value) => value.trim().length > 0)));

const normalizedStatus = (value: string | undefined) => value?.trim().toLocaleLowerCase();

const agentHumanReviewStatuses = new Set([
  'awaiting_human',
  'human_input_required',
  'paused_for_human',
  'pending_human',
  'pending_human_confirmation',
  'waiting_human',
]);

const connectorFailureActions = new Set<AuditEvent['action']>([
  'connector.blocked',
  'connector.failed',
  'connector.job_failed',
]);

const channelRefsFrom = (sourceRefs: string[] = []) =>
  sourceRefs
    .filter((sourceRef) => sourceRef.startsWith('channel:'))
    .map((sourceRef) => sourceRef.slice('channel:'.length));

const isContextSignalVisibleInChannel = (record: ContextSignalProjection, channelId: string) => {
  const channelRef = `channel:${channelId}`;
  const permissionScope = metadataStringArray(record.metadata, 'permissionScope');

  return (
    record.channelId === channelId ||
    record.sourceRefs.includes(channelRef) ||
    permissionScope.includes(channelRef)
  );
};

const isAuditEventVisibleInChannel = (event: AuditEvent, channelId: string) => {
  const channelRef = `channel:${channelId}`;
  const scopedChannelIds = [
    event.channelId,
    ...channelRefsFrom(event.sourceRefs),
    ...channelRefsFrom(event.permissionScope),
  ].filter((id): id is string => Boolean(id));

  return event.channelId === channelId || event.sourceRefs?.includes(channelRef) || event.permissionScope?.includes(channelRef) || scopedChannelIds.includes(channelId);
};

const isAgentHitlEvent = (event: AuditEvent, channelId: string) => {
  if (event.action !== 'agent.invoked' || !isAuditEventVisibleInChannel(event, channelId)) {
    return false;
  }

  const status = normalizedStatus(metadataString(event.metadata, 'status'));
  const result = normalizedStatus(metadataString(event.metadata, 'result') ?? event.result);

  return Boolean(
    (status && agentHumanReviewStatuses.has(status)) ||
    (result && agentHumanReviewStatuses.has(result)),
  );
};

const isConnectorFailureEvent = (event: AuditEvent, channelId: string) =>
  connectorFailureActions.has(event.action) && isAuditEventVisibleInChannel(event, channelId);

const isGovernanceFindingEvent = (event: AuditEvent, channelId: string) =>
  event.action === 'channel_artifact.governance_discovery_recorded' &&
  isAuditEventVisibleInChannel(event, channelId);

const contextSourceLabelFrom = (metadata: Record<string, unknown> | undefined, sourceRefs: string[]) =>
  metadataString(metadata, 'sourceSystem') ??
  metadataString(metadata, 'source') ??
  sourceRefs.find((sourceRef) => !sourceRef.startsWith('channel:'))?.split(':')[0] ??
  'Context Fabric';

const isWorkflowGenerationInboxCandidate = (value: unknown): value is WorkflowGenerationInboxCandidate => {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.modelRunId === 'string' &&
    typeof value.prompt === 'string' &&
    typeof value.title === 'string' &&
    typeof value.trigger === 'string' &&
    isStringArray(value.sourceRefs) &&
    isStringArray(value.steps)
  );
};

const getWorkflowGenerationIssueMessages = (candidate: WorkflowGenerationInboxCandidate) =>
  (candidate.validationIssues ?? []).map((issue) => issue.message).filter(Boolean);

const normalizeKeyword = (value: string) => value.trim().toLocaleLowerCase();

const messageMatchesNotificationKeyword = (message: ChannelMessage, keywords: string[]) => {
  const normalizedContent = normalizeKeyword(message.content);

  return keywords.find((keyword) => normalizedContent.includes(normalizeKeyword(keyword)));
};

const sortMessagesByCreatedAt = (left: ChannelMessage, right: ChannelMessage) =>
  left.createdAt.localeCompare(right.createdAt);

const threadActivityTimestamp = (thread: ChannelThread) => thread.lastReplyAt ?? thread.updatedAt ?? thread.createdAt;

const isPendingOutboxStatus = (status: WorkflowOutboxItem['status']) =>
  status === 'blocked' || status === 'queued' || status === 'running';

const isWorkflowApprovalOutboxItem = (item: WorkflowOutboxItem) => {
  if (
    item.kind !== 'human_approval' ||
    item.targetSystem !== 'human-approval' ||
    !isPendingOutboxStatus(item.status)
  ) {
    return false;
  }

  const operation = metadataString(item.payload, 'operation');
  const targetType = metadataString(item.payload, 'targetType');

  return (
    item.sourceType === 'ChannelWorkflowDraft' ||
    item.sourceType === 'ChannelWorkflowRun' ||
    targetType === 'ChannelWorkflowDraft' ||
    targetType === 'ChannelWorkflowRun' ||
    operation?.startsWith('channel_workflow') === true
  );
};

const workflowApprovalSourceLabel = (requiredRole?: string) => {
  if (requiredRole === 'super_admin') {
    return '超级管理员审批';
  }

  if (requiredRole === 'channel_admin') {
    return '频道管理员审批';
  }

  return 'Workflow 审批';
};

const workflowApprovalTargetRef = (item: WorkflowOutboxItem) => {
  const targetId = metadataString(item.payload, 'targetId') ?? item.sourceId;

  return item.sourceType === 'ChannelWorkflowRun'
    ? `channel-workflow-run:${targetId}`
    : `channel-workflow-draft:${targetId}`;
};

const addThreadArtifactLabel = (
  activitiesByThreadId: Map<string, ThreadArtifactActivity>,
  threadRef: string,
  label: string,
  updatedAt: string,
) => {
  const threadId = threadRef.slice('thread:'.length);
  const trimmedLabel = label.trim();

  if (!threadId || !trimmedLabel) {
    return;
  }

  const current = activitiesByThreadId.get(threadId) ?? { labels: new Set<string>(), updatedAt };
  current.labels.add(trimmedLabel);
  if (updatedAt.localeCompare(current.updatedAt) > 0) {
    current.updatedAt = updatedAt;
  }
  activitiesByThreadId.set(threadId, current);
};

const buildThreadArtifactActivities = ({
  canvases,
  channel,
  lists,
  listItems,
  signals,
}: {
  canvases: ChannelCanvas[];
  channel: Channel;
  lists: ChannelList[];
  listItems: ChannelListItem[];
  signals: Signal[];
}) => {
  const activitiesByThreadId = new Map<string, ThreadArtifactActivity>();
  const listById = new Map(lists.map((list) => [list.id, list]));

  for (const canvas of canvases) {
    if (canvas.channelId !== channel.id || canvas.status === 'archived') {
      continue;
    }

    for (const threadRef of threadRefsFrom(canvas.sourceRefs)) {
      addThreadArtifactLabel(
        activitiesByThreadId,
        threadRef,
        `文档：${formatChannelDocumentTitle(canvas.title)}`,
        canvas.updatedAt,
      );
    }
  }

  for (const item of listItems) {
    if (item.channelId !== channel.id || item.status === 'archived') {
      continue;
    }

    for (const threadRef of threadRefsFrom(item.sourceRefs)) {
      const list = listById.get(item.listId);
      addThreadArtifactLabel(activitiesByThreadId, threadRef, `List：${list?.title ?? item.title}`, item.updatedAt);
    }
  }

  for (const signal of signals) {
    if (!signal.channelIds.includes(channel.id)) {
      continue;
    }

    const threadRef =
      signal.sourceRef.type === 'channel_thread'
        ? `thread:${signal.sourceRef.id}`
        : signal.evidenceRefs.find((sourceRef) => sourceRef.startsWith('thread:'));
    if (!threadRef) {
      continue;
    }

    addThreadArtifactLabel(activitiesByThreadId, threadRef, `机会信号：${signal.title}`, signal.updatedAt);
  }

  return activitiesByThreadId;
};

export function buildSignalHubInboxItems({
  activeActorId,
  activeWorkflowOpportunity,
  aiEvent,
  auditEvents = [],
  canvases,
  channel,
  channelPreference,
  contextSignals = [],
  lists,
  listItems,
  messages,
  opportunityRows,
  searchSubscriptionEvaluations = [],
  selectedOpportunityRow,
  signals = [],
  summaryUpdatedAt,
  threads,
  visibleChannels,
  workflowOutboxItems,
}: BuildSignalHubInboxItemsInput): SignalHubInboxItem[] {
  const mentionedMessage = messages.find(
    (message) => message.channelId === channel.id && message.mentionedUserIds?.includes(activeActorId),
  );
  const firstChannelMessage =
    mentionedMessage ?? messages.find((message) => message.channelId === channel.id && !message.replyToMessageId);
  const activeList = lists.find((list) => list.channelId === channel.id && list.status !== 'archived');
  const activeListItem = activeList
    ? listItems.find((item) => item.listId === activeList.id && item.status !== 'archived')
    : listItems.find((item) => item.channelId === channel.id && item.status !== 'archived');
  const visibleChannelById = new Map(
    [...(visibleChannels ?? []), channel]
      .filter((item) => item.status !== 'Archived')
      .map((item) => [item.id, item]),
  );
  const reminderInboxItems: SignalHubInboxItem[] = messages
    .filter((message) => message.laterByUserIds?.includes(activeActorId))
    .map((message) => ({
      channel: visibleChannelById.get(message.channelId),
      message,
    }))
    .filter((item): item is { channel: Channel; message: ChannelMessage } => Boolean(item.channel))
    .sort((left, right) => sortMessagesByCreatedAt(left.message, right.message))
    .map(({ channel: reminderChannel, message }) => ({
      actionLabel: '打开消息',
      channelLabel: reminderChannel.name,
      createdAt: message.createdAt,
      id: `inbox-reminder-${message.id}`,
      kind: 'reminder' as const,
      priority: 'P1' as const,
      requiresAction: true,
      sourceLabel: '提醒队列',
      sourceRefs: [`channel:${reminderChannel.id}`, `message:${message.id}`],
      summary: message.content,
      title: '稍后处理提醒',
    }));
  const unreadThreads = threads
    .filter(
      (thread) =>
        thread.status !== 'archived' &&
        visibleChannelById.has(thread.channelId) &&
        thread.unreadByUserIds.includes(activeActorId),
    )
    .sort((left, right) => threadActivityTimestamp(right).localeCompare(threadActivityTimestamp(left)));
  const unreadThreadInboxItems: SignalHubInboxItem[] = unreadThreads.map((thread) => {
    const unreadThreadRootMessage = messages.find((message) => message.id === thread.rootMessageId);
    const unreadThreadLatestReply = messages
      .filter((message) => message.replyToMessageId === thread.rootMessageId)
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0];
    const threadChannel = visibleChannelById.get(thread.channelId) ?? channel;

    return {
      actionLabel: '打开线程',
      channelLabel: threadChannel.name,
      createdAt: threadActivityTimestamp(thread),
      id: `inbox-thread-${thread.id}`,
      kind: 'thread_reply' as const,
      priority: 'P1' as const,
      requiresAction: true,
      sourceLabel: '线程回复',
      sourceRefs: [`channel:${thread.channelId}`, `thread:${thread.id}`],
      summary:
        unreadThreadLatestReply?.content ??
        unreadThreadRootMessage?.content ??
        thread.title ??
        '你关注的线程有新回复，建议打开后继续处理。',
      title: '线程有新回复',
    };
  });
  const notificationKeywords = channelPreference?.notificationKeywords ?? [];
  const shouldSurfaceKeywordNotifications =
    notificationKeywords.length > 0 &&
    (channelPreference?.notificationLevel === 'all' || channelPreference?.notificationLevel === 'mentions');
  const keywordInboxItems: SignalHubInboxItem[] = shouldSurfaceKeywordNotifications
    ? messages
        .filter((message) => message.channelId === channel.id)
        .filter((message) => !message.mentionedUserIds?.includes(activeActorId))
        .map((message) => ({
          keyword: messageMatchesNotificationKeyword(message, notificationKeywords),
          message,
        }))
        .filter((item): item is { keyword: string; message: ChannelMessage } => Boolean(item.keyword))
        .map(({ message }) => ({
          actionLabel: '打开消息',
          channelLabel: channel.name,
          createdAt: message.createdAt,
          id: `inbox-keyword-${message.id}`,
          kind: 'mention' as const,
          priority: 'P1' as const,
          requiresAction: true,
          sourceLabel: '关键词命中',
          sourceRefs: [`channel:${channel.id}`, `message:${message.id}`],
          summary: message.content,
          title: '关键词消息需要确认',
        }))
    : [];
  const pendingOpportunityRow = selectedOpportunityRow ?? opportunityRows[0];
  const workflowApprovalOutboxItems = workflowOutboxItems.filter(isWorkflowApprovalOutboxItem);
  const workflowApprovalOutboxItemIds = new Set(workflowApprovalOutboxItems.map((item) => item.id));
  const nonWorkflowApprovalOutboxItems = workflowOutboxItems.filter(
    (item) => !workflowApprovalOutboxItemIds.has(item.id),
  );
  const workflowApprovalInboxItems: SignalHubInboxItem[] = workflowApprovalOutboxItems
    .flatMap((item) => {
      const approvalChannelId = metadataString(item.payload, 'channelId');
      const approvalChannel = approvalChannelId ? visibleChannelById.get(approvalChannelId) : channel;

      if (!approvalChannel) {
        return [];
      }

      const requiredRole = metadataString(item.payload, 'requiredRole');
      const requestedActionLabel = metadataString(item.payload, 'requestedActionLabel') ?? item.summary;
      const reason = metadataString(item.payload, 'reason');
      const sourceRefs = uniqueStrings([
        `channel:${approvalChannel.id}`,
        `workflow-outbox:${item.id}`,
        workflowApprovalTargetRef(item),
        ...metadataStringArray(item.payload, 'sourceRefs'),
      ]);

      return [{
        actionLabel: '查看审批',
        channelLabel: approvalChannel.name,
        createdAt: item.createdAt,
        id: `inbox-workflow-approval-${item.id}`,
        kind: 'workflow_approval' as const,
        priority: 'P0' as const,
        requiresAction: true,
        sourceLabel: workflowApprovalSourceLabel(requiredRole),
        sourceRefs,
        summary: [requestedActionLabel, item.status, reason].filter(Boolean).join(' · '),
        title: item.sourceType === 'ChannelWorkflowRun' ? 'Workflow 运行等待审批' : 'Workflow 发布等待审批',
      }];
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const pendingOutboxItem =
    nonWorkflowApprovalOutboxItems.find((item) => item.status === 'blocked' || item.status === 'queued') ??
    nonWorkflowApprovalOutboxItems[0];
  const channelRef = `channel:${channel.id}`;
  const workflowGenerationInboxItems: SignalHubInboxItem[] = auditEvents
    .filter((event) => event.action === 'channel_workflow.generation_candidate_created')
    .map((event) => ({
      event,
      candidate: event.metadata?.candidate,
    }))
    .filter(
      (item): item is { candidate: WorkflowGenerationInboxCandidate; event: AuditEvent } =>
        isWorkflowGenerationInboxCandidate(item.candidate) && item.candidate.sourceRefs.includes(channelRef),
    )
    .map(({ candidate, event }) => {
      const issueMessages = getWorkflowGenerationIssueMessages(candidate);
      const requiresHumanReview = Boolean(candidate.riskSummary?.requiresHumanReview);
      const riskLevel = candidate.riskSummary?.highestRiskLevel ?? 'L0';
      const reviewMessage = requiresHumanReview ? '需要 workflow manager 复核' : '可从 Workflow Builder 打开并继续编辑';
      const validationMessage =
        issueMessages.length > 0 ? `校验问题：${issueMessages.join('；')}` : '校验通过';

      return {
        actionLabel: '打开 Workflow Builder',
        channelLabel: channel.name,
        createdAt: event.createdAt,
        id: `inbox-workflow-generation-${candidate.id}`,
        kind: 'workflow_generation_review' as const,
        priority: requiresHumanReview ? ('high' as const) : ('normal' as const),
        requiresAction: requiresHumanReview || issueMessages.length > 0,
        sourceLabel: 'Workflow 生成',
        sourceRefs: candidate.sourceRefs,
        summary: `${reviewMessage} · 风险 ${riskLevel} · ${validationMessage} · ${candidate.prompt} · ${candidate.trigger}`,
        title: candidate.title,
      };
    });
  const contextSignalInboxItems: SignalHubInboxItem[] = contextSignals
    .filter((record) => record.severity === 'critical')
    .filter((record) => isContextSignalVisibleInChannel(record, channel.id))
    .map((record) => {
      const sourceLabel = contextSourceLabelFrom(record.metadata, record.sourceRefs);
      const topicName = metadataString(record.metadata, 'topicName') ?? metadataString(record.metadata, 'topic');

      return {
        actionLabel: '打开上下文',
        channelLabel: channel.name,
        createdAt: record.createdAt,
        id: `inbox-context-signal-${record.id}`,
        kind: 'context_signal_critical' as const,
        priority: 'P0' as const,
        requiresAction: true,
        sourceLabel,
        sourceRefs: record.sourceRefs,
        summary: `${topicName ? `${topicName} · ` : ''}${record.title} · ${record.summary}`,
        title: '关键上下文信号需要确认',
      };
    });
  const contextSubscriptionErrorItems: SignalHubInboxItem[] = auditEvents
    .filter((event) => event.action === 'context_topic.subscription_error')
    .filter((event) => isAuditEventVisibleInChannel(event, channel.id))
    .map((event) => {
      const sourceLabel = contextSourceLabelFrom(event.metadata, event.sourceRefs ?? []);
      const topicName = metadataString(event.metadata, 'topicName') ?? metadataString(event.metadata, 'topic');
      const error = metadataString(event.metadata, 'error') ?? event.result;

      return {
        actionLabel: '查看订阅健康',
        channelLabel: channel.name,
        createdAt: event.createdAt,
        id: `inbox-context-subscription-error-${event.id}`,
        kind: 'context_subscription_error' as const,
        priority: 'P1' as const,
        requiresAction: true,
        sourceLabel,
        sourceRefs: event.sourceRefs,
        summary: [topicName, event.summary, error].filter(Boolean).join(' · '),
        title: '上下文订阅异常',
      };
    });
  const searchSubscriptionInboxItems: SignalHubInboxItem[] = searchSubscriptionEvaluations
    .filter((evaluation) => evaluation.status === 'new_results' && evaluation.newResultCount > 0)
    .map((evaluation) => ({
      actionLabel: '打开搜索',
      channelLabel: channel.name,
      createdAt: summaryUpdatedAt,
      id: `inbox-search-subscription-${evaluation.subscription.id}`,
      kind: 'search_subscription_result' as const,
      priority: 'P1' as const,
      requiresAction: true,
      searchCurrentResultCount: evaluation.currentResultCount,
      searchCurrentSourceRefs: evaluation.currentSourceRefs,
      searchQuery: evaluation.subscription.query,
      searchSubscriptionId: evaluation.subscription.id,
      sourceLabel: '搜索订阅',
      sourceRefs: uniqueStrings([
        `search-subscription:${evaluation.subscription.id}`,
        ...evaluation.newSourceRefs,
      ]),
      summary: `${evaluation.summary} · query:${evaluation.subscription.query}`,
      title: '搜索订阅有新结果',
    }));
  const threadArtifactActivities = buildThreadArtifactActivities({
    canvases,
    channel,
    lists,
    listItems,
    signals,
  });
  const threadArtifactInboxItems = threads.flatMap((thread) => {
    if (thread.channelId !== channel.id || thread.status === 'archived') {
      return [];
    }

    const activity = threadArtifactActivities.get(thread.id);
    if (!activity || activity.labels.size === 0) {
      return [];
    }

    return [
      {
        actionLabel: '查看线程沉淀',
        channelLabel: channel.name,
        createdAt: activity.updatedAt,
        id: `inbox-thread-artifact-${thread.id}`,
        kind: 'thread_artifact' as const,
        priority: 'P2' as const,
        requiresAction: false,
        sourceLabel: '线程沉淀',
        summary: `已关联 ${[...activity.labels].join(' / ')}，建议从线程回看证据、补充上下文或继续推进机会判断。`,
        title: '线程已沉淀为工作产物',
      },
    ];
  });
  const documentCommentInboxItems: SignalHubInboxItem[] = canvases
    .filter((canvas) => canvas.channelId === channel.id && canvas.status !== 'archived')
    .flatMap((canvas) =>
      getChannelCanvasComments(canvas.sourceRefs)
        .filter((comment) => comment.status !== 'resolved')
        .map((comment) => ({
          actionLabel: '打开评论',
          channelLabel: channel.name,
          createdAt: comment.createdAt || canvas.updatedAt,
          id: `inbox-document-comment-${canvas.id}-${comment.id}`,
          kind: 'document_comment' as const,
          priority: 'P1' as const,
          requiresAction: true,
          sourceLabel: `文档：${formatChannelDocumentTitle(canvas.title)}`,
          sourceRefs: uniqueStrings([`channel:${channel.id}`, `canvas:${canvas.id}`, `canvas-comment:${comment.id}`]),
          summary: comment.text,
          title: '未解决文档评论等待处理',
        })),
    )
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const agentHitlInboxItems: SignalHubInboxItem[] = auditEvents
    .filter((event) => isAgentHitlEvent(event, channel.id))
    .map((event) => {
      const agentName = metadataString(event.metadata, 'agentName') ?? metadataString(event.metadata, 'agentId') ?? 'Agent';

      return {
        actionLabel: '处理 HITL',
        channelLabel: channel.name,
        createdAt: event.createdAt,
        id: `inbox-agent-hitl-${event.id}`,
        kind: 'agent_request' as const,
        priority: 'P0' as const,
        requiresAction: true,
        sourceLabel: 'AgentHub HITL',
        sourceRefs: uniqueStrings([`channel:${channel.id}`, ...(event.sourceRefs ?? []), `audit:${event.id}`]),
        summary: event.summary || `${agentName} 等待人工确认。`,
        title: 'Agent 等待人工确认',
      };
    });
  const aiEventInboxItems: SignalHubInboxItem[] = aiEvent
    ? [
        {
          actionLabel: '审核写入',
          channelLabel: channel.name,
          createdAt: aiEvent.createdAt,
          id: `inbox-agent-${aiEvent.id}`,
          kind: 'agent_request',
          priority: 'P0',
          requiresAction: true,
          sourceLabel: '文档讨论区',
          sourceRefs: [`channel:${channel.id}`, `audit:${aiEvent.id}`],
          summary: 'Agent 已基于当前上下文生成建议内容，需要人工确认后再写入文档或转成动作。',
          title: '写入文档前需要确认',
        },
      ]
    : [];
  const connectorFailureInboxItems: SignalHubInboxItem[] = auditEvents
    .filter((event) => isConnectorFailureEvent(event, channel.id))
    .map((event) => {
      const error = metadataString(event.metadata, 'error') ?? event.result;

      return {
        actionLabel: '查看修复',
        channelLabel: channel.name,
        createdAt: event.createdAt,
        id: `inbox-connector-failure-${event.id}`,
        kind: 'system' as const,
        priority: 'P0' as const,
        requiresAction: true,
        sourceLabel: '连接器失败',
        sourceRefs: uniqueStrings([`channel:${channel.id}`, ...(event.sourceRefs ?? []), `audit:${event.id}`]),
        summary: [event.summary, error].filter(Boolean).join(' · '),
        title: '连接器动作失败',
      };
    });
  const governanceFindingInboxItems: SignalHubInboxItem[] = auditEvents
    .filter((event) => isGovernanceFindingEvent(event, channel.id))
    .map((event) => {
      const severity = metadataString(event.metadata, 'severity');
      const recommendedAction = metadataString(event.metadata, 'recommendedAction');

      return {
        actionLabel: '查看治理发现',
        channelLabel: channel.name,
        createdAt: event.createdAt,
        id: `inbox-governance-finding-${event.id}`,
        kind: 'system' as const,
        priority: severity === 'critical' || severity === 'high' ? ('P0' as const) : ('P1' as const),
        requiresAction: true,
        sourceLabel: '治理发现',
        sourceRefs: uniqueStrings([`channel:${channel.id}`, ...(event.sourceRefs ?? []), `audit:${event.id}`]),
        summary: [severity, event.summary, recommendedAction].filter(Boolean).join(' · '),
        title: '治理发现需要确认',
      };
    });
  const outboxSystemInboxItems: SignalHubInboxItem[] = pendingOutboxItem
    ? [
        {
          actionLabel: '查看审批',
          channelLabel: channel.name,
          createdAt: pendingOutboxItem.createdAt,
          id: `inbox-system-${pendingOutboxItem.id}`,
          kind: 'system',
          priority: 'P0',
          requiresAction: true,
          sourceLabel: '系统审批',
          summary: `工作流意图 ${pendingOutboxItem.status}，需要管理员确认、修复或等待回执。`,
          title: '系统审批等待处理',
        },
      ]
    : [];

  return [
    {
      actionLabel: '打开消息',
      channelLabel: channel.name,
      createdAt: firstChannelMessage?.createdAt ?? summaryUpdatedAt,
      id: `inbox-mention-${firstChannelMessage?.id ?? channel.id}`,
      kind: 'mention',
      priority: 'P1',
      requiresAction: true,
      sourceLabel: mentionedMessage ? '提及我' : '频道讨论',
      sourceRefs: firstChannelMessage
        ? [`channel:${channel.id}`, `message:${firstChannelMessage.id}`]
        : [`channel:${channel.id}`],
      summary:
        firstChannelMessage?.content ??
        '频道中有新的提及和讨论需要你确认，处理后可继续沉淀为文档或机会线索。',
      title: mentionedMessage ? '频道消息提及你' : '频道消息需要你回应',
    },
    ...reminderInboxItems,
    ...keywordInboxItems,
    ...unreadThreadInboxItems,
    ...workflowApprovalInboxItems,
    ...threadArtifactInboxItems,
    ...documentCommentInboxItems,
    {
      actionLabel: '打开 List',
      channelLabel: channel.name,
      createdAt: activeListItem?.updatedAt ?? activeListItem?.createdAt ?? summaryUpdatedAt,
      id: `inbox-list-${activeListItem?.id ?? activeList?.id ?? channel.id}`,
      kind: 'list_assignment',
      priority: 'P1',
      requiresAction: true,
      sourceLabel: activeList ? `List：${activeList.title}` : '频道 List',
      summary: activeListItem
        ? `${activeListItem.title} 需要负责人补充字段、截止日期或处理状态。`
        : '当前频道有 List 条目需要补充字段或确认状态。',
      title: 'List 条目需要处理',
    },
    ...agentHitlInboxItems,
    ...aiEventInboxItems,
    ...contextSignalInboxItems,
    ...contextSubscriptionErrorItems,
    ...searchSubscriptionInboxItems,
    {
      actionLabel: '进入机会',
      channelLabel: pendingOpportunityRow?.channelNames[0] ?? channel.name,
      createdAt: summaryUpdatedAt,
      id: `inbox-opportunity-${pendingOpportunityRow?.id ?? activeWorkflowOpportunity?.id ?? channel.id}`,
      kind: 'opportunity',
      priority: 'P1',
      requiresAction: true,
      sourceLabel: '机会雷达',
      summary:
        pendingOpportunityRow?.summary ??
        activeWorkflowOpportunity?.summary ??
        '有待判断机会需要确认 owner、证据强度和下一步处理动作。',
      title: '机会待处理',
    },
    ...connectorFailureInboxItems,
    ...governanceFindingInboxItems,
    ...outboxSystemInboxItems,
    ...workflowGenerationInboxItems,
  ];
}
