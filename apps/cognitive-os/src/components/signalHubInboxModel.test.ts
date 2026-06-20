import { describe, expect, it } from 'vitest';
import { buildOpportunityRadarRows } from '../domain/opportunityRadar';
import { createInitialCognitiveOsSnapshot } from '../domain/mockApi';
import type { SignalHubSearchSubscriptionEvaluation } from '../domain/signalHubSearchSubscriptions';
import type {
  AuditEvent,
  ChannelCanvas,
  ChannelList,
  ChannelListItem,
  ChannelMessage,
  ChannelThread,
  ContextSignalProjection,
  Signal,
} from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type { UserChannelPreference } from '../domain/workspaceNavigation';
import { serializeChannelCanvasCommentRef } from './channelCanvasDiscussionModel';
import { buildSignalHubInboxItems } from './signalHubInboxModel';

describe('buildSignalHubInboxItems', () => {
  it('builds Slack-like inbox entries from channel collaboration artifacts', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const mentionMessage: ChannelMessage = {
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: channel.id,
      content: '请确认预算委员会 ROI 证明包是否进入机会判断。',
      createdAt: '2026-05-23T09:01:00.000Z',
      id: 'message-inbox-mention',
      kind: 'message',
      mentionedUserIds: [activeActorId],
    };
    const laterMessage: ChannelMessage = {
      ...mentionMessage,
      content: '稍后补充客户场景和约束条件。',
      createdAt: '2026-05-23T09:02:00.000Z',
      id: 'message-inbox-later',
      laterByUserIds: [activeActorId],
      mentionedUserIds: undefined,
    };
    const threadRootMessage: ChannelMessage = {
      ...mentionMessage,
      content: '线程根消息',
      createdAt: '2026-05-23T09:03:00.000Z',
      id: 'message-inbox-thread-root',
      mentionedUserIds: undefined,
    };
    const threadReplyMessage: ChannelMessage = {
      ...mentionMessage,
      content: '线程里有新的回复。',
      createdAt: '2026-05-23T09:04:00.000Z',
      id: 'message-inbox-thread-reply',
      mentionedUserIds: undefined,
      replyToMessageId: threadRootMessage.id,
    };
    const unreadThread: ChannelThread = {
      channelId: channel.id,
      createdAt: '2026-05-23T09:03:00.000Z',
      followerIds: [activeActorId],
      id: 'thread-inbox-unread',
      lastReplyAt: '2026-05-23T09:04:00.000Z',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      participantIds: [activeActorId],
      replyCount: 1,
      rootMessageId: threadRootMessage.id,
      status: 'active',
      title: '预算委员会 ROI 线程',
      unreadByUserIds: [activeActorId],
      updatedAt: '2026-05-23T09:04:00.000Z',
    };
    const canvas: ChannelCanvas = {
      channelId: channel.id,
      createdAt: '2026-05-23T09:05:00.000Z',
      createdBy: activeActorId,
      id: 'canvas-inbox-doc',
      purpose: 'idea_validation',
      sourceRefs: [
        serializeChannelCanvasCommentRef({
          createdAt: '2026-05-23T09:06:00.000Z',
          id: 'comment-inbox-doc-open',
          replies: [],
          scope: 'document',
          status: 'open',
          text: '补充 ROI 证据后再写入正文',
        }),
      ],
      status: 'active',
      title: 'Idea 验证文档',
      updatedAt: '2026-05-23T09:06:00.000Z',
    };
    const list: ChannelList = {
      channelId: channel.id,
      createdAt: '2026-05-23T09:07:00.000Z',
      createdBy: activeActorId,
      fields: [],
      id: 'list-inbox-work',
      kind: 'custom',
      sourceRefs: [],
      status: 'active',
      title: '验证任务',
      updatedAt: '2026-05-23T09:08:00.000Z',
    };
    const listItem: ChannelListItem = {
      channelId: channel.id,
      createdAt: '2026-05-23T09:09:00.000Z',
      createdBy: activeActorId,
      fieldValues: {},
      id: 'list-item-inbox-work',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      listId: list.id,
      order: 0,
      sourceRefs: [],
      status: 'open',
      title: '补齐 ROI 证据字段',
      updatedAt: '2026-05-23T09:10:00.000Z',
    };
    const blockedOutboxItem: WorkflowOutboxItem = {
      attempts: 0,
      createdAt: '2026-05-23T09:11:00.000Z',
      id: 'outbox-inbox-approval',
      idempotencyKey: 'outbox-inbox-approval',
      kind: 'human_approval',
      maxAttempts: 3,
      payload: {},
      sourceId: 'idea-validation',
      sourceType: 'ActionItem',
      status: 'blocked',
      summary: '等待管理员审批',
      targetSystem: 'human-approval',
      updatedAt: '2026-05-23T09:11:00.000Z',
    };
    const opportunityRows = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: snapshot.opportunities,
      signals: snapshot.signals,
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    const items = buildSignalHubInboxItems({
      activeActorId,
      activeWorkflowOpportunity: snapshot.opportunities[0],
      aiEvent: { createdAt: '2026-05-23T09:11:00.000Z', id: 'audit-agent-request' },
      canvases: [canvas],
      channel,
      lists: [list],
      listItems: [listItem],
      messages: [mentionMessage, laterMessage, threadRootMessage, threadReplyMessage],
      opportunityRows,
      selectedOpportunityRow: opportunityRows[0],
      summaryUpdatedAt: '2026-05-23T09:12:00.000Z',
      threads: [unreadThread],
      workflowOutboxItems: [blockedOutboxItem],
    });

    expect(items.map((item) => item.kind)).toEqual([
      'mention',
      'reminder',
      'thread_reply',
      'document_comment',
      'list_assignment',
      'agent_request',
      'opportunity',
      'system',
    ]);
    expect(items.find((item) => item.id === 'inbox-mention-message-inbox-mention')).toMatchObject({
      sourceLabel: '提及我',
      summary: mentionMessage.content,
      title: '频道消息提及你',
    });
    expect(items.find((item) => item.kind === 'document_comment')?.sourceLabel).toBe('文档：Idea 验证文档');
    expect(items.find((item) => item.kind === 'list_assignment')?.summary).toContain('补齐 ROI 证据字段');
    expect(items.find((item) => item.kind === 'agent_request')?.id).toBe('inbox-agent-audit-agent-request');
    expect(items.find((item) => item.kind === 'opportunity')?.id).toBe(`inbox-opportunity-${opportunityRows[0].id}`);
  });

  it('prioritizes unresolved document comments and Agent HITL requests over archive events', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-20T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const canvas: ChannelCanvas = {
      channelId: channel.id,
      createdAt: '2026-06-20T09:00:00.000Z',
      createdBy: activeActorId,
      id: 'canvas-inbox-hitl',
      purpose: 'idea_validation',
      sourceRefs: [
        serializeChannelCanvasCommentRef({
          createdAt: '2026-06-20T09:05:00.000Z',
          id: 'comment-open-hitl',
          replies: [],
          scope: 'document',
          status: 'open',
          text: '补 ROI 证据后再交给 Agent 执行',
        }),
        serializeChannelCanvasCommentRef({
          createdAt: '2026-06-20T09:06:00.000Z',
          id: 'comment-resolved-hitl',
          replies: [],
          resolvedAt: '2026-06-20T09:07:00.000Z',
          scope: 'document',
          status: 'resolved',
          text: '已解决的历史批注',
        }),
      ],
      status: 'active',
      title: 'ROI 证据文档',
      updatedAt: '2026-06-20T09:08:00.000Z',
    };
    const agentHitlEvent: AuditEvent = {
      action: 'agent.invoked',
      actor: 'agenthub',
      channelId: channel.id,
      createdAt: '2026-06-20T09:09:00.000Z',
      id: 'audit-agent-hitl',
      metadata: {
        agentName: 'Data Analyst',
        status: 'paused_for_human',
      },
      sourceRefs: [`channel:${channel.id}`, 'agenthub:execution:exec-hitl'],
      summary: 'Data Analyst 等待人工批准继续。',
      targetId: 'exec-hitl',
      targetType: 'AgentInvocation',
    };
    const archivedAgentEvent: AuditEvent = {
      ...agentHitlEvent,
      createdAt: '2026-06-20T09:10:00.000Z',
      id: 'audit-agent-archived',
      metadata: {
        agentName: 'Data Analyst',
        status: 'succeeded',
      },
      sourceRefs: [`channel:${channel.id}`, 'agenthub:execution:exec-done'],
      summary: 'Data Analyst 已完成。',
      targetId: 'exec-done',
    };

    const items = buildSignalHubInboxItems({
      activeActorId,
      auditEvents: [agentHitlEvent, archivedAgentEvent],
      canvases: [canvas],
      channel,
      lists: [],
      listItems: [],
      messages: [],
      opportunityRows: [],
      summaryUpdatedAt: '2026-06-20T09:11:00.000Z',
      threads: [],
      workflowOutboxItems: [],
    });

    const documentItems = items.filter((item) => item.kind === 'document_comment');
    const agentItems = items.filter((item) => item.kind === 'agent_request');

    expect(documentItems).toHaveLength(1);
    expect(documentItems[0]).toMatchObject({
      sourceLabel: '文档：ROI 证据文档',
      summary: '补 ROI 证据后再交给 Agent 执行',
      title: '未解决文档评论等待处理',
    });
    expect(items.map((item) => item.summary).join('\n')).not.toContain('已解决的历史批注');
    expect(agentItems).toHaveLength(1);
    expect(agentItems[0]).toMatchObject({
      sourceLabel: 'AgentHub HITL',
      summary: 'Data Analyst 等待人工批准继续。',
      title: 'Agent 等待人工确认',
    });
    expect(items.map((item) => item.sourceRefs ?? []).flat()).not.toContain('agenthub:execution:exec-done');
  });

  it('routes connector failures and unresolved governance findings into the system queue', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-20T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const connectorFailure: AuditEvent = {
      action: 'connector.job_failed',
      actor: 'Jira Connector',
      channelId: channel.id,
      createdAt: '2026-06-20T10:01:00.000Z',
      id: 'audit-connector-failed',
      metadata: {
        connectorName: 'Jira',
        error: 'missing project key mapping',
      },
      permissionScope: [`channel:${channel.id}`],
      result: 'failed',
      sourceRefs: [`channel:${channel.id}`, 'connector:jira', 'connector-job:job-failed'],
      summary: 'Jira 同步失败：missing project key mapping',
      targetId: 'job-failed',
      targetType: 'ProjectManagementConnectorJob',
    };
    const connectorSucceeded: AuditEvent = {
      ...connectorFailure,
      action: 'connector.job_succeeded',
      createdAt: '2026-06-20T10:02:00.000Z',
      id: 'audit-connector-succeeded',
      result: 'succeeded',
      sourceRefs: [`channel:${channel.id}`, 'connector:jira', 'connector-job:job-succeeded'],
      summary: 'Jira 同步完成。',
      targetId: 'job-succeeded',
    };
    const governanceFinding: AuditEvent = {
      action: 'channel_artifact.governance_discovery_recorded',
      actor: 'Governance Worker',
      channelId: channel.id,
      createdAt: '2026-06-20T10:03:00.000Z',
      id: 'audit-governance-finding',
      metadata: {
        findingId: 'finding-sensitive-pricing',
        recommendedAction: '确认是否需要限制导出',
        severity: 'high',
      },
      permissionScope: [`channel:${channel.id}`],
      sourceRefs: [`channel:${channel.id}`, 'canvas-block:block-sensitive-pricing'],
      summary: '敏感定价信息：需要确认导出边界',
      targetId: 'block-sensitive-pricing',
      targetType: 'ChannelCanvasBlock',
    };

    const items = buildSignalHubInboxItems({
      activeActorId,
      auditEvents: [connectorFailure, connectorSucceeded, governanceFinding],
      canvases: [],
      channel,
      lists: [],
      listItems: [],
      messages: [],
      opportunityRows: [],
      summaryUpdatedAt: '2026-06-20T10:04:00.000Z',
      threads: [],
      workflowOutboxItems: [],
    });

    const systemItems = items.filter((item) => item.kind === 'system');

    expect(systemItems.map((item) => item.id)).toEqual([
      'inbox-connector-failure-audit-connector-failed',
      'inbox-governance-finding-audit-governance-finding',
    ]);
    expect(systemItems[0]).toMatchObject({
      actionLabel: '查看修复',
      priority: 'P0',
      requiresAction: true,
      sourceLabel: '连接器失败',
      summary: 'Jira 同步失败：missing project key mapping · missing project key mapping',
      title: '连接器动作失败',
    });
    expect(systemItems[1]).toMatchObject({
      actionLabel: '查看治理发现',
      priority: 'P0',
      requiresAction: true,
      sourceLabel: '治理发现',
      summary: 'high · 敏感定价信息：需要确认导出边界 · 确认是否需要限制导出',
      title: '治理发现需要确认',
    });
    expect(items.map((item) => item.sourceRefs ?? []).flat()).not.toContain('connector-job:job-succeeded');
  });

  it('surfaces keyword notification matches as inbox activity', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T12:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const firstMessage: ChannelMessage = {
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: channel.id,
      content: '今天先同步常规客户跟进。',
      createdAt: '2026-06-14T12:01:00.000Z',
      id: 'message-keyword-normal',
      kind: 'message',
    };
    const keywordMessage: ChannelMessage = {
      ...firstMessage,
      content: '预算委员会要求补齐 ROI 证明包。',
      createdAt: '2026-06-14T12:02:00.000Z',
      id: 'message-keyword-roi',
    };
    const channelPreference: UserChannelPreference = {
      channelId: channel.id,
      isFollowed: false,
      isJoined: true,
      isPinned: true,
      notificationKeywords: ['ROI', '预算委员会'],
      notificationLevel: 'mentions',
    };
    const opportunityRows = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: [],
      signals: [],
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    const items = buildSignalHubInboxItems({
      activeActorId,
      auditEvents: [],
      canvases: [],
      channel,
      channelPreference,
      lists: [],
      listItems: [],
      messages: [firstMessage, keywordMessage],
      opportunityRows,
      summaryUpdatedAt: '2026-06-14T12:03:00.000Z',
      threads: [],
      workflowOutboxItems: [],
    });

    const keywordItem = items.find((item) => item.id === 'inbox-keyword-message-keyword-roi');
    expect(keywordItem).toMatchObject({
      actionLabel: '打开消息',
      channelLabel: channel.name,
      createdAt: keywordMessage.createdAt,
      kind: 'mention',
      priority: 'P1',
      requiresAction: true,
      sourceLabel: '关键词命中',
      summary: '预算委员会要求补齐 ROI 证明包。',
      title: '关键词消息需要确认',
    });
    expect(keywordItem?.sourceRefs).toEqual(['channel:channel-sales', 'message:message-keyword-roi']);
  });

  it('projects user later-marked messages into a visible reminder queue', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T13:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const supportChannel = {
      ...channel,
      id: 'channel-support',
      name: 'Support',
      summary: '客户支持协作频道',
    };
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const olderReminder: ChannelMessage = {
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: channel.id,
      content: '稍后检查 ROI 证明包是否补齐。',
      createdAt: '2026-06-14T13:01:00.000Z',
      id: 'message-reminder-roi',
      kind: 'message',
      laterByUserIds: [activeActorId],
    };
    const newerReminder: ChannelMessage = {
      ...olderReminder,
      channelId: supportChannel.id,
      content: '稍后回复客户支持升级说明。',
      createdAt: '2026-06-14T13:03:00.000Z',
      id: 'message-reminder-support',
    };
    const hiddenReminder: ChannelMessage = {
      ...olderReminder,
      channelId: 'channel-hidden-finance',
      content: 'secretMargin 稍后处理。',
      createdAt: '2026-06-14T13:04:00.000Z',
      id: 'message-reminder-hidden',
    };
    const opportunityRows = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: [],
      signals: [],
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    const items = buildSignalHubInboxItems({
      activeActorId,
      auditEvents: [],
      canvases: [],
      channel,
      lists: [],
      listItems: [],
      messages: [newerReminder, hiddenReminder, olderReminder],
      opportunityRows,
      summaryUpdatedAt: '2026-06-14T13:05:00.000Z',
      threads: [],
      visibleChannels: [channel, supportChannel],
      workflowOutboxItems: [],
    });

    const reminderItems = items.filter((item) => item.kind === 'reminder');
    expect(reminderItems).toHaveLength(2);
    expect(reminderItems.map((item) => item.id)).toEqual([
      'inbox-reminder-message-reminder-roi',
      'inbox-reminder-message-reminder-support',
    ]);
    expect(reminderItems[0]).toMatchObject({
      actionLabel: '打开消息',
      channelLabel: channel.name,
      priority: 'P1',
      requiresAction: true,
      sourceLabel: '提醒队列',
      summary: '稍后检查 ROI 证明包是否补齐。',
      title: '稍后处理提醒',
    });
    expect(reminderItems[0]?.sourceRefs).toEqual(['channel:channel-sales', 'message:message-reminder-roi']);
    expect(reminderItems[1]?.channelLabel).toBe('Support');
    expect(reminderItems[1]?.sourceRefs).toEqual(['channel:channel-support', 'message:message-reminder-support']);
    expect(items.some((item) => item.summary.includes('secretMargin'))).toBe(false);
  });

  it('surfaces unread thread activity across visible channels only', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T14:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const supportChannel = {
      ...channel,
      id: 'channel-support',
      name: 'Support',
      summary: '客户支持协作频道',
    };
    const hiddenChannel = {
      ...channel,
      id: 'channel-hidden-finance',
      name: 'Finance',
      summary: '财务私有频道',
    };
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const currentRoot: ChannelMessage = {
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: channel.id,
      content: '当前频道预算委员会 ROI 证明包。',
      createdAt: '2026-06-14T14:01:00.000Z',
      id: 'message-current-thread-root',
      kind: 'message',
    };
    const currentReply: ChannelMessage = {
      ...currentRoot,
      content: '当前频道线程新回复。',
      createdAt: '2026-06-14T14:02:00.000Z',
      id: 'message-current-thread-reply',
      replyToMessageId: currentRoot.id,
    };
    const supportRoot: ChannelMessage = {
      ...currentRoot,
      channelId: supportChannel.id,
      content: 'Support 升级说明。',
      createdAt: '2026-06-14T14:03:00.000Z',
      id: 'message-support-thread-root',
    };
    const supportReply: ChannelMessage = {
      ...supportRoot,
      content: 'Support 可见频道线程新回复。',
      createdAt: '2026-06-14T14:04:00.000Z',
      id: 'message-support-thread-reply',
      replyToMessageId: supportRoot.id,
    };
    const hiddenRoot: ChannelMessage = {
      ...currentRoot,
      channelId: hiddenChannel.id,
      content: 'secretMargin 财务私有线程。',
      createdAt: '2026-06-14T14:05:00.000Z',
      id: 'message-hidden-thread-root',
    };
    const currentThread: ChannelThread = {
      channelId: channel.id,
      createdAt: '2026-06-14T14:01:00.000Z',
      followerIds: [activeActorId],
      id: 'thread-current-unread',
      lastReplyAt: currentReply.createdAt,
      linkedIdeaIds: [],
      linkedSignalIds: [],
      participantIds: [activeActorId],
      replyCount: 1,
      rootMessageId: currentRoot.id,
      status: 'active',
      title: '当前频道 ROI 线程',
      unreadByUserIds: [activeActorId],
      updatedAt: currentReply.createdAt,
    };
    const supportThread: ChannelThread = {
      ...currentThread,
      channelId: supportChannel.id,
      id: 'thread-support-unread',
      lastReplyAt: supportReply.createdAt,
      rootMessageId: supportRoot.id,
      title: 'Support 升级线程',
      updatedAt: supportReply.createdAt,
    };
    const hiddenThread: ChannelThread = {
      ...currentThread,
      channelId: hiddenChannel.id,
      id: 'thread-hidden-unread',
      rootMessageId: hiddenRoot.id,
      title: 'secretMargin 私有线程',
    };
    const opportunityRows = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: [],
      signals: [],
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    const items = buildSignalHubInboxItems({
      activeActorId,
      auditEvents: [],
      canvases: [],
      channel,
      lists: [],
      listItems: [],
      messages: [currentRoot, currentReply, supportRoot, supportReply, hiddenRoot],
      opportunityRows,
      summaryUpdatedAt: '2026-06-14T14:06:00.000Z',
      threads: [hiddenThread, currentThread, supportThread],
      visibleChannels: [channel, supportChannel],
      workflowOutboxItems: [],
    });

    const threadItems = items.filter((item) => item.kind === 'thread_reply');
    expect(threadItems.map((item) => item.id)).toEqual([
      'inbox-thread-thread-support-unread',
      'inbox-thread-thread-current-unread',
    ]);
    expect(threadItems[0]).toMatchObject({
      actionLabel: '打开线程',
      channelLabel: 'Support',
      createdAt: supportReply.createdAt,
      priority: 'P1',
      requiresAction: true,
      sourceLabel: '线程回复',
      summary: 'Support 可见频道线程新回复。',
      title: '线程有新回复',
    });
    expect(threadItems[0]?.sourceRefs).toEqual(['channel:channel-support', 'thread:thread-support-unread']);
    expect(threadItems[1]?.sourceRefs).toEqual(['channel:channel-sales', 'thread:thread-current-unread']);
    expect(items.some((item) => item.summary.includes('secretMargin'))).toBe(false);
  });

  it('promotes Slack-core pending work into a unified activity queue shape', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T08:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const mentionMessage: ChannelMessage = {
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '频道成员',
      channelId: channel.id,
      content: '请 @我 确认客户成功续约风险是否进入工作流审批。',
      createdAt: '2026-06-15T08:01:00.000Z',
      id: 'message-core-mention',
      kind: 'message',
      mentionedUserIds: [activeActorId],
    };
    const threadRootMessage: ChannelMessage = {
      ...mentionMessage,
      content: '客户成功续约风险线程。',
      createdAt: '2026-06-15T08:02:00.000Z',
      id: 'message-core-thread-root',
      mentionedUserIds: undefined,
    };
    const threadReplyMessage: ChannelMessage = {
      ...mentionMessage,
      content: '线程补充了新的审批证据。',
      createdAt: '2026-06-15T08:03:00.000Z',
      id: 'message-core-thread-reply',
      mentionedUserIds: undefined,
      replyToMessageId: threadRootMessage.id,
    };
    const unreadThread: ChannelThread = {
      channelId: channel.id,
      createdAt: threadRootMessage.createdAt,
      followerIds: [activeActorId],
      id: 'thread-core-unread',
      lastReplyAt: threadReplyMessage.createdAt,
      linkedIdeaIds: [],
      linkedSignalIds: [],
      participantIds: [activeActorId],
      replyCount: 1,
      rootMessageId: threadRootMessage.id,
      status: 'active',
      title: '客户成功续约风险线程',
      unreadByUserIds: [activeActorId],
      updatedAt: threadReplyMessage.createdAt,
    };
    const workflowApproval: WorkflowOutboxItem = {
      attempts: 0,
      createdAt: '2026-06-15T08:04:00.000Z',
      id: 'outbox-core-workflow-approval',
      idempotencyKey: 'channel_workflow_publish_approval:workflow-draft-cs-renewal-risk',
      kind: 'human_approval',
      maxAttempts: 3,
      payload: {
        actor: '客户成功',
        channelId: channel.id,
        channelName: channel.name,
        operation: 'channel_workflow_publish',
        reason: '频道内工作流发布前需要频道管理员确认。',
        requestedActionLabel: '发布工作流：客户续约风险自动跟进',
        requiredRole: 'channel_admin',
        sourceRefs: [`channel:${channel.id}`, 'workflow-template:renewal-risk'],
        targetId: 'workflow-draft-cs-renewal-risk',
        targetType: 'ChannelWorkflowDraft',
        workflowScopeKind: 'channel',
      },
      sourceId: 'workflow-draft-cs-renewal-risk',
      sourceType: 'ChannelWorkflowDraft',
      status: 'blocked',
      summary: '频道管理员审批工作流：客户续约风险自动跟进',
      targetSystem: 'human-approval',
      updatedAt: '2026-06-15T08:04:00.000Z',
    };
    const opportunityRows = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: [],
      signals: [],
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    const items = buildSignalHubInboxItems({
      activeActorId,
      aiEvent: { createdAt: '2026-06-15T08:05:00.000Z', id: 'audit-core-agent-request' },
      auditEvents: [],
      canvases: [],
      channel,
      lists: [],
      listItems: [],
      messages: [mentionMessage, threadRootMessage, threadReplyMessage],
      opportunityRows,
      summaryUpdatedAt: '2026-06-15T08:06:00.000Z',
      threads: [unreadThread],
      visibleChannels: [channel],
      workflowOutboxItems: [workflowApproval],
    });

    const coreItems = items.filter((item) =>
      ['mention', 'thread_reply', 'workflow_approval', 'agent_request'].includes(item.kind),
    );
    expect(coreItems.map((item) => item.kind)).toEqual([
      'mention',
      'thread_reply',
      'workflow_approval',
      'agent_request',
    ]);
    expect(items.find((item) => item.id === 'inbox-workflow-approval-outbox-core-workflow-approval')).toMatchObject({
      actionLabel: '查看审批',
      channelLabel: channel.name,
      kind: 'workflow_approval',
      priority: 'P0',
      requiresAction: true,
      sourceLabel: '频道管理员审批',
      summary: expect.stringContaining('客户续约风险自动跟进'),
      title: 'Workflow 发布等待审批',
    });
    expect(
      items.find((item) => item.id === 'inbox-workflow-approval-outbox-core-workflow-approval')?.sourceRefs,
    ).toEqual([
      `channel:${channel.id}`,
      'workflow-outbox:outbox-core-workflow-approval',
      'channel-workflow-draft:workflow-draft-cs-renewal-risk',
      'workflow-template:renewal-risk',
    ]);
  });

  it('surfaces thread-linked work artifacts as thread activity', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-23T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const rootMessage: ChannelMessage = {
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: channel.id,
      content: '预算委员会需要 ROI 证明包和可复用案例。',
      createdAt: '2026-05-23T10:00:00.000Z',
      id: 'message-thread-artifact-root',
      kind: 'message',
    };
    const thread: ChannelThread = {
      channelId: channel.id,
      createdAt: '2026-05-23T10:01:00.000Z',
      followerIds: [activeActorId],
      id: 'thread-inbox-artifact',
      lastReplyAt: '2026-05-23T10:02:00.000Z',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      participantIds: [activeActorId],
      replyCount: 1,
      rootMessageId: rootMessage.id,
      status: 'active',
      title: '预算委员会 ROI 线程',
      unreadByUserIds: [],
      updatedAt: '2026-05-23T10:03:00.000Z',
    };
    const threadRef = `thread:${thread.id}`;
    const canvas: ChannelCanvas = {
      channelId: channel.id,
      createdAt: '2026-05-23T10:04:00.000Z',
      createdBy: activeActorId,
      id: 'canvas-thread-artifact',
      purpose: 'idea_validation',
      sourceRefs: [threadRef],
      status: 'active',
      title: 'Idea 验证文档',
      updatedAt: '2026-05-23T10:05:00.000Z',
    };
    const list: ChannelList = {
      channelId: channel.id,
      createdAt: '2026-05-23T10:06:00.000Z',
      createdBy: activeActorId,
      fields: [],
      id: 'list-thread-artifact',
      kind: 'experiment_tracker',
      sourceRefs: [],
      status: 'active',
      title: '项目任务表',
      updatedAt: '2026-05-23T10:07:00.000Z',
    };
    const listItem: ChannelListItem = {
      channelId: channel.id,
      createdAt: '2026-05-23T10:08:00.000Z',
      createdBy: activeActorId,
      fieldValues: {},
      id: 'list-item-thread-artifact',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      listId: list.id,
      order: 0,
      sourceRefs: [threadRef],
      status: 'open',
      title: '补齐 ROI 证据字段',
      updatedAt: '2026-05-23T10:09:00.000Z',
    };
    const threadSignal: Signal = {
      channelIds: [channel.id],
      confidence: 0.82,
      createdAt: '2026-05-23T10:10:00.000Z',
      evidenceRefs: [threadRef, `message:${rootMessage.id}`],
      heat: 74,
      id: 'signal-thread-artifact',
      ontologyRefs: [],
      permission: {
        requiresSourceChannelAdminConfirmation: false,
        requiresTargetChannelAdminConfirmation: false,
        sourceChannelId: channel.id,
        visibility: 'channel_members',
      },
      recommendedAction: 'promote_opportunity',
      relatedIdeaIds: [],
      sensitivity: 'internal',
      signalType: 'customer_pain',
      sourceRef: {
        id: thread.id,
        label: thread.title,
        type: 'channel_thread',
      },
      status: 'triaged',
      summary: '客户要求 ROI 证明包和复用案例。',
      tags: ['manual'],
      title: '预算委员会 ROI 材料机会信号',
      updatedAt: '2026-05-23T10:11:00.000Z',
    };
    const opportunityRows = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: snapshot.opportunities,
      signals: snapshot.signals,
      userChannelPreferences: snapshot.userChannelPreferences,
    });
    const input = {
      activeActorId,
      activeWorkflowOpportunity: snapshot.opportunities[0],
      canvases: [canvas],
      channel,
      lists: [list],
      listItems: [listItem],
      messages: [rootMessage],
      opportunityRows,
      selectedOpportunityRow: opportunityRows[0],
      signals: [threadSignal],
      summaryUpdatedAt: '2026-05-23T10:12:00.000Z',
      threads: [thread],
      workflowOutboxItems: [],
    };

    const items = buildSignalHubInboxItems(input);
    const artifactItem = items.find((item) => item.kind === 'thread_artifact');

    expect(artifactItem).toMatchObject({
      actionLabel: '查看线程沉淀',
      channelLabel: channel.name,
      id: 'inbox-thread-artifact-thread-inbox-artifact',
      priority: 'P2',
      requiresAction: false,
      sourceLabel: '线程沉淀',
      title: '线程已沉淀为工作产物',
    });
    expect(artifactItem?.createdAt).toBe('2026-05-23T10:11:00.000Z');
    expect(artifactItem?.summary).toContain('文档：Idea 验证文档');
    expect(artifactItem?.summary).toContain('List：项目任务表');
    expect(artifactItem?.summary).toContain('机会信号：预算委员会 ROI 材料机会信号');
  });

  it('surfaces context subscription errors and critical context signals in activity', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-14T09:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const criticalSignal: ContextSignalProjection = {
      actorId: activeActorId,
      channelId: channel.id,
      createdAt: '2026-06-14T09:10:00.000Z',
      id: 'context-signal-payment-jira',
      idempotencyKey: 'context-signal-payment-jira',
      metadata: {
        permissionScope: [`channel:${channel.id}`],
        sourceRecordId: 'PAY-100',
        sourceSystem: 'Jira',
        topicId: 'topic-payment-rebuild',
        topicName: '支付重构',
      },
      severity: 'critical',
      sourceRefs: [`channel:${channel.id}`, 'jira:PAY-100', 'topic:topic-payment-rebuild'],
      status: 'received',
      summary: 'Jira PAY-100 显示支付重构回调超时风险正在升级。',
      title: '支付重构回调超时风险',
    };
    const hiddenSignal: ContextSignalProjection = {
      ...criticalSignal,
      channelId: 'channel-private-risk',
      id: 'context-signal-private-margin',
      idempotencyKey: 'context-signal-private-margin',
      metadata: {
        permissionScope: ['channel:channel-private-risk'],
        sourceSystem: 'Jira',
        topicName: 'secretMargin',
      },
      sourceRefs: ['channel:channel-private-risk', 'jira:FIN-9'],
      summary: 'secretMargin 私有风险。',
      title: 'secretMargin 私有风险',
    };
    const subscriptionErrorEvent: AuditEvent = {
      action: 'context_topic.subscription_error' as AuditEvent['action'],
      actor: 'Context Fabric',
      channelId: channel.id,
      createdAt: '2026-06-14T09:15:00.000Z',
      id: 'audit-context-subscription-error',
      metadata: {
        error: 'signature mismatch',
        sourceRecordId: 'payment-service',
        sourceSystem: 'GitHub',
        topicName: '支付重构',
      },
      permissionScope: [`channel:${channel.id}`],
      sourceRefs: [`channel:${channel.id}`, 'subscription:github-payment-service', 'topic:topic-payment-rebuild'],
      summary: 'GitHub 支付重构订阅同步失败：signature mismatch',
      targetId: 'subscription-github-payment-service',
      targetType: 'ContextTopicSubscription',
    };
    const opportunityRows = buildOpportunityRadarRows({
      channels: snapshot.channels,
      opportunities: snapshot.opportunities,
      signals: snapshot.signals,
      userChannelPreferences: snapshot.userChannelPreferences,
    });

    const items = buildSignalHubInboxItems({
      activeActorId,
      activeWorkflowOpportunity: snapshot.opportunities[0],
      auditEvents: [subscriptionErrorEvent],
      canvases: [],
      channel,
      contextSignals: [criticalSignal, hiddenSignal],
      lists: [],
      listItems: [],
      messages: [],
      opportunityRows,
      selectedOpportunityRow: opportunityRows[0],
      summaryUpdatedAt: '2026-06-14T09:20:00.000Z',
      threads: [],
      workflowOutboxItems: [],
    });

    const criticalItem = items.find((item) => item.kind === 'context_signal_critical');
    expect(criticalItem).toMatchObject({
      actionLabel: '打开上下文',
      channelLabel: channel.name,
      priority: 'P0',
      requiresAction: true,
      sourceLabel: 'Jira',
      title: '关键上下文信号需要确认',
    });
    expect(criticalItem?.summary).toContain('支付重构回调超时风险');
    expect(criticalItem?.sourceRefs).toEqual(
      expect.arrayContaining([`channel:${channel.id}`, 'jira:PAY-100', 'topic:topic-payment-rebuild']),
    );
    expect(items.some((item) => item.summary.includes('secretMargin'))).toBe(false);

    const errorItem = items.find((item) => item.kind === 'context_subscription_error');
    expect(errorItem).toMatchObject({
      actionLabel: '查看订阅健康',
      channelLabel: channel.name,
      priority: 'P1',
      requiresAction: true,
      sourceLabel: 'GitHub',
      title: '上下文订阅异常',
    });
    expect(errorItem?.summary).toContain('支付重构');
    expect(errorItem?.summary).toContain('signature mismatch');
    expect(errorItem?.sourceRefs).toEqual(
      expect.arrayContaining([`channel:${channel.id}`, 'subscription:github-payment-service']),
    );
  });

  it('surfaces saved search subscription new results in the unified inbox queue', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-06-15T10:00:00.000Z');
    const channel = snapshot.channels.find((item) => item.id === 'channel-sales') ?? snapshot.channels[0];
    const activeActorId =
      snapshot.channelMembers.find((member) => member.channelId === channel.id && member.kind === 'human')?.id ??
      'member-sales-owner';
    const searchSubscriptionEvaluation: SignalHubSearchSubscriptionEvaluation = {
      currentResultCount: 2,
      currentSourceRefs: ['message:message-sales-2', 'opportunity:opp-budget-roi'],
      newResultCount: 1,
      newSourceRefs: ['opportunity:opp-budget-roi'],
      status: 'new_results',
      subscription: {
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'search-subscription-roi',
        lastSeenResultCount: 1,
        lastSeenSourceRefs: ['message:message-sales-2'],
        query: 'ROI',
        title: 'ROI 预算风险',
      },
      summary: 'ROI 预算风险 有 1 条新结果',
    };

    const items = buildSignalHubInboxItems({
      activeActorId,
      activeWorkflowOpportunity: snapshot.opportunities[0],
      auditEvents: [],
      canvases: [],
      channel,
      lists: [],
      listItems: [],
      messages: [],
      opportunityRows: [],
      searchSubscriptionEvaluations: [searchSubscriptionEvaluation],
      selectedOpportunityRow: undefined,
      summaryUpdatedAt: '2026-06-15T10:10:00.000Z',
      threads: [],
      workflowOutboxItems: [],
    });

    const subscriptionItem = items.find((item) => item.kind === 'search_subscription_result');
    expect(subscriptionItem).toMatchObject({
      actionLabel: '打开搜索',
      channelLabel: channel.name,
      createdAt: '2026-06-15T10:10:00.000Z',
      id: 'inbox-search-subscription-search-subscription-roi',
      priority: 'P1',
      requiresAction: true,
      searchCurrentSourceRefs: ['message:message-sales-2', 'opportunity:opp-budget-roi'],
      searchQuery: 'ROI',
      searchSubscriptionId: 'search-subscription-roi',
      sourceLabel: '搜索订阅',
      title: '搜索订阅有新结果',
    });
    expect(subscriptionItem?.summary).toContain('ROI 预算风险 有 1 条新结果');
    expect(subscriptionItem?.summary).toContain('ROI');
    expect(subscriptionItem?.sourceRefs).toEqual(
      expect.arrayContaining(['search-subscription:search-subscription-roi', 'opportunity:opp-budget-roi']),
    );
  });
});
