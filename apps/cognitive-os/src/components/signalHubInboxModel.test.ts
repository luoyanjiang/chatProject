import { describe, expect, it } from 'vitest';
import { buildOpportunityRadarRows } from '../domain/opportunityRadar';
import { createInitialCognitiveOsSnapshot } from '../domain/mockApi';
import type { ChannelCanvas, ChannelList, ChannelListItem, ChannelMessage, ChannelThread } from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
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
      sourceRefs: [],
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
      'mention',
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
});
