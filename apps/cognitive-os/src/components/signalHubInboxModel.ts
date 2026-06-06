import type { OpportunityRadarRow } from '../domain/opportunityRadar';
import type {
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelList,
  ChannelListItem,
  ChannelMessage,
  ChannelThread,
  Opportunity,
} from '../domain/types';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';
import type { SignalHubInboxItem } from './SignalHubInboxView';

export interface BuildSignalHubInboxItemsInput {
  activeActorId: string;
  activeWorkflowOpportunity?: Opportunity;
  aiEvent?: Pick<AuditEvent, 'createdAt' | 'id'>;
  canvases: ChannelCanvas[];
  channel: Channel;
  lists: ChannelList[];
  listItems: ChannelListItem[];
  messages: ChannelMessage[];
  opportunityRows: OpportunityRadarRow[];
  selectedOpportunityRow?: OpportunityRadarRow;
  summaryUpdatedAt: string;
  threads: ChannelThread[];
  workflowOutboxItems: WorkflowOutboxItem[];
}

export function buildSignalHubInboxItems({
  activeActorId,
  activeWorkflowOpportunity,
  aiEvent,
  canvases,
  channel,
  lists,
  listItems,
  messages,
  opportunityRows,
  selectedOpportunityRow,
  summaryUpdatedAt,
  threads,
  workflowOutboxItems,
}: BuildSignalHubInboxItemsInput): SignalHubInboxItem[] {
  const mentionedMessage = messages.find(
    (message) => message.channelId === channel.id && message.mentionedUserIds?.includes(activeActorId),
  );
  const firstChannelMessage =
    mentionedMessage ?? messages.find((message) => message.channelId === channel.id && !message.replyToMessageId);
  const activeCanvas = canvases.find((canvas) => canvas.channelId === channel.id);
  const activeList = lists.find((list) => list.channelId === channel.id);
  const activeListItem = activeList
    ? listItems.find((item) => item.listId === activeList.id)
    : listItems[0];
  const laterMessage = messages.find(
    (message) => message.channelId === channel.id && message.laterByUserIds?.includes(activeActorId),
  );
  const unreadThread = threads.find(
    (thread) =>
      thread.channelId === channel.id &&
      thread.status !== 'archived' &&
      thread.unreadByUserIds.includes(activeActorId),
  );
  const unreadThreadRootMessage = unreadThread
    ? messages.find((message) => message.id === unreadThread.rootMessageId)
    : undefined;
  const unreadThreadLatestReply = unreadThread
    ? messages
        .filter((message) => message.replyToMessageId === unreadThread.rootMessageId)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))[0]
    : undefined;
  const pendingOpportunityRow = selectedOpportunityRow ?? opportunityRows[0];
  const pendingOutboxItem =
    workflowOutboxItems.find((item) => item.status === 'blocked' || item.status === 'queued') ??
    workflowOutboxItems[0];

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
      summary:
        firstChannelMessage?.content ??
        '频道中有新的提及和讨论需要你确认，处理后可继续沉淀为文档或机会线索。',
      title: mentionedMessage ? '频道消息提及你' : '频道消息需要你回应',
    },
    ...(laterMessage
      ? [
          {
            actionLabel: '打开消息',
            channelLabel: channel.name,
            createdAt: laterMessage.createdAt,
            id: `inbox-later-${laterMessage.id}`,
            kind: 'mention' as const,
            priority: 'P1' as const,
            requiresAction: true,
            sourceLabel: '稍后处理',
            summary: laterMessage.content,
            title: '稍后处理消息',
          },
        ]
      : []),
    ...(unreadThread
      ? [
          {
            actionLabel: '打开线程',
            channelLabel: channel.name,
            createdAt: unreadThread.updatedAt,
            id: `inbox-thread-${unreadThread.id}`,
            kind: 'thread_reply' as const,
            priority: 'P1' as const,
            requiresAction: true,
            sourceLabel: '线程回复',
            summary:
              unreadThreadLatestReply?.content ??
              unreadThreadRootMessage?.content ??
              unreadThread.title ??
              '你关注的线程有新回复，建议打开后继续处理。',
            title: '线程有新回复',
          },
        ]
      : []),
    {
      actionLabel: '打开文档',
      channelLabel: channel.name,
      createdAt: activeCanvas?.updatedAt ?? summaryUpdatedAt,
      id: `inbox-document-${activeCanvas?.id ?? channel.id}`,
      kind: 'document_comment',
      priority: 'P2',
      requiresAction: false,
      sourceLabel: activeCanvas ? `文档：${formatChannelDocumentTitle(activeCanvas.title)}` : '频道文档',
      summary: '文档中有新的批注或协作讨论，建议确认是否需要写入正文或转成待办。',
      title: '文档批注等待确认',
    },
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
    {
      actionLabel: '审核写入',
      channelLabel: channel.name,
      createdAt: aiEvent?.createdAt ?? summaryUpdatedAt,
      id: `inbox-agent-${aiEvent?.id ?? channel.id}`,
      kind: 'agent_request',
      priority: 'P0',
      requiresAction: true,
      sourceLabel: '文档讨论区',
      summary: 'Agent 已基于当前上下文生成建议内容，需要人工确认后再写入文档或转成动作。',
      title: '写入文档前需要确认',
    },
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
    {
      actionLabel: '查看审批',
      channelLabel: channel.name,
      createdAt: pendingOutboxItem?.createdAt ?? summaryUpdatedAt,
      id: `inbox-system-${pendingOutboxItem?.id ?? channel.id}`,
      kind: 'system',
      priority: 'P0',
      requiresAction: true,
      sourceLabel: '系统审批',
      summary: pendingOutboxItem
        ? `工作流意图 ${pendingOutboxItem.status}，需要管理员确认、修复或等待回执。`
        : '跨频道证据复用、外部协作或连接器动作需要权限确认。',
      title: '系统审批等待处理',
    },
  ];
}
