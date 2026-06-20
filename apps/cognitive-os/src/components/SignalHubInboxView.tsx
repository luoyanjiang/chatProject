import {
  Bot,
  CheckCircle2,
  Clock3,
  FileText,
  Inbox,
  ListChecks,
  MessageCircle,
  Network,
  Search,
  ShieldCheck,
  Sparkles,
  Workflow,
} from 'lucide-react';
import type { SignalHubReadStateOverview } from '../domain/signalHubReadState';
import type { SignalHubNotificationDeliverySummary } from './signalHubNotificationDeliveryModel';

export type SignalHubInboxItemKind =
  | 'mention'
  | 'reminder'
  | 'thread_reply'
  | 'thread_artifact'
  | 'document_comment'
  | 'list_assignment'
  | 'agent_request'
  | 'workflow_approval'
  | 'workflow_generation_review'
  | 'context_signal_critical'
  | 'context_subscription_error'
  | 'search_subscription_result'
  | 'agent_evaluation_request'
  | 'agent_improvement_update'
  | 'agent_recommendation_adopted'
  | 'personal_agent_review'
  | 'opportunity'
  | 'system';

export type SignalHubInboxFilterKey =
  | 'all'
  | 'mentions'
  | 'reminders'
  | 'pending'
  | 'threads'
  | 'workflows'
  | 'comments'
  | 'agent'
  | 'search_subscriptions'
  | 'opportunities'
  | 'system'
  | 'cleared';

export interface SignalHubInboxItem {
  id: string;
  kind: SignalHubInboxItemKind;
  title: string;
  summary: string;
  sourceLabel: string;
  channelLabel?: string;
  createdAt: string;
  priority: 'P0' | 'P1' | 'P2' | 'high' | 'normal';
  requiresAction: boolean;
  actionLabel: string;
  sourceRefs?: string[];
  searchCurrentResultCount?: number;
  searchCurrentSourceRefs?: string[];
  searchQuery?: string;
  searchSubscriptionId?: string;
}

const inboxKindLabelByKind: Record<SignalHubInboxItemKind, string> = {
  agent_request: 'Agent 请求',
  agent_evaluation_request: 'Agent 评价',
  agent_improvement_update: 'Agent 改进',
  agent_recommendation_adopted: 'Agent 推荐',
  context_signal_critical: '关键上下文',
  context_subscription_error: '订阅异常',
  search_subscription_result: '搜索订阅',
  document_comment: '文档批注',
  list_assignment: 'List 分配',
  mention: '提及我',
  reminder: '提醒队列',
  personal_agent_review: '个人 Agent',
  workflow_generation_review: 'Workflow 生成',
  workflow_approval: 'Workflow 审批',
  thread_artifact: '线程沉淀',
  thread_reply: '线程回复',
  opportunity: '机会待处理',
  system: '系统审批',
};

const inboxKindIconByKind: Record<SignalHubInboxItemKind, typeof MessageCircle> = {
  agent_request: Bot,
  agent_evaluation_request: Bot,
  agent_improvement_update: Bot,
  agent_recommendation_adopted: Bot,
  context_signal_critical: Network,
  context_subscription_error: ShieldCheck,
  search_subscription_result: Search,
  document_comment: FileText,
  list_assignment: ListChecks,
  mention: MessageCircle,
  reminder: Clock3,
  personal_agent_review: Bot,
  workflow_generation_review: Workflow,
  workflow_approval: Workflow,
  thread_artifact: FileText,
  thread_reply: MessageCircle,
  opportunity: Sparkles,
  system: ShieldCheck,
};

const filterOptions: Array<{ key: SignalHubInboxFilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'mentions', label: '提及我' },
  { key: 'reminders', label: '提醒' },
  { key: 'pending', label: '待处理' },
  { key: 'threads', label: '线程' },
  { key: 'workflows', label: 'Workflow' },
  { key: 'comments', label: '评论' },
  { key: 'agent', label: 'Agent' },
  { key: 'search_subscriptions', label: '搜索订阅' },
  { key: 'opportunities', label: '机会' },
  { key: 'system', label: '系统' },
  { key: 'cleared', label: '已清理' },
];

function filterInboxItems(
  items: SignalHubInboxItem[],
  handledItemIds: Set<string>,
  activeFilter: SignalHubInboxFilterKey,
) {
  return items.filter((item) => {
    const isHandled = handledItemIds.has(item.id);

    if (activeFilter === 'cleared') {
      return isHandled;
    }

    if (isHandled) {
      return false;
    }

    if (activeFilter === 'all') {
      return true;
    }

    if (activeFilter === 'mentions') {
      return item.kind === 'mention';
    }

    if (activeFilter === 'reminders') {
      return item.kind === 'reminder';
    }

    if (activeFilter === 'pending') {
      return item.requiresAction;
    }

    if (activeFilter === 'threads') {
      return item.kind === 'thread_reply' || item.kind === 'thread_artifact';
    }

    if (activeFilter === 'workflows') {
      return item.kind === 'workflow_approval' || item.kind === 'workflow_generation_review';
    }

    if (activeFilter === 'comments') {
      return item.kind === 'document_comment' || item.kind === 'thread_reply';
    }

    if (activeFilter === 'agent') {
      return (
        item.kind === 'agent_request' ||
        item.kind === 'agent_evaluation_request' ||
        item.kind === 'agent_improvement_update' ||
        item.kind === 'agent_recommendation_adopted' ||
        item.kind === 'personal_agent_review'
      );
    }

    if (activeFilter === 'search_subscriptions') {
      return item.kind === 'search_subscription_result';
    }

    if (activeFilter === 'opportunities') {
      return item.kind === 'opportunity';
    }

    return (
      item.kind === 'system' ||
      item.kind === 'context_signal_critical' ||
      item.kind === 'context_subscription_error'
    );
  });
}

const isDirectMentionItem = (item: SignalHubInboxItem) => item.kind === 'mention' && item.sourceLabel === '提及我';

const isAgentInboxItem = (item: SignalHubInboxItem) =>
  item.kind === 'agent_request' ||
  item.kind === 'agent_evaluation_request' ||
  item.kind === 'agent_improvement_update' ||
  item.kind === 'agent_recommendation_adopted' ||
  item.kind === 'personal_agent_review';

const isCoreActivityQueueItem = (item: SignalHubInboxItem) =>
  item.requiresAction &&
  (isDirectMentionItem(item) ||
    item.kind === 'thread_reply' ||
    item.kind === 'workflow_approval' ||
    item.kind === 'agent_request' ||
    item.kind === 'search_subscription_result');

function formatInboxTime(timestamp: string) {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) {
    return timestamp;
  }

  return new Intl.DateTimeFormat('zh-CN', {
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
  }).format(date);
}

export function SignalHubInboxView({
  activeFilter,
  handledItemIds,
  items,
  notificationDeliverySummary,
  onFilterChange,
  onOpenItem,
  onMarkHandled,
  readStateOverview,
}: {
  activeFilter: SignalHubInboxFilterKey;
  handledItemIds: string[];
  items: SignalHubInboxItem[];
  notificationDeliverySummary?: SignalHubNotificationDeliverySummary;
  onFilterChange: (filter: SignalHubInboxFilterKey) => void;
  onOpenItem?: (item: SignalHubInboxItem) => void;
  onMarkHandled: (itemId: string) => void;
  readStateOverview?: SignalHubReadStateOverview;
}) {
  const handledIdSet = new Set(handledItemIds);
  const visibleItems = filterInboxItems(items, handledIdSet, activeFilter);
  const openItems = items.filter((item) => !handledIdSet.has(item.id));
  const handledCount = handledItemIds.length;
  const mentionCount = openItems.filter((item) => item.kind === 'mention').length;
  const reminderCount = openItems.filter((item) => item.kind === 'reminder').length;
  const directMentionCount = openItems.filter(isDirectMentionItem).length;
  const threadReplyCount = openItems.filter((item) => item.kind === 'thread_reply').length;
  const commentCount = openItems.filter(
    (item) => item.kind === 'document_comment' || item.kind === 'thread_reply',
  ).length;
  const listCount = openItems.filter((item) => item.kind === 'list_assignment').length;
  const agentCount = openItems.filter(isAgentInboxItem).length;
  const agentRequestCount = openItems.filter((item) => item.kind === 'agent_request').length;
  const workflowApprovalCount = openItems.filter((item) => item.kind === 'workflow_approval').length;
  const searchSubscriptionCount = openItems.filter((item) => item.kind === 'search_subscription_result').length;
  const opportunityCount = openItems.filter((item) => item.kind === 'opportunity').length;
  const systemCount = openItems.filter(
    (item) =>
      item.kind === 'system' ||
      item.kind === 'context_signal_critical' ||
      item.kind === 'context_subscription_error',
  ).length;
  const pendingCount = openItems.filter((item) => item.requiresAction).length;
  const coreQueueCount = openItems.filter(isCoreActivityQueueItem).length;

  return (
    <section className="signalhub-inbox" aria-label="SignalHub 收件箱">
      <div className="signalhub-inbox-header">
        <div>
          <span className="module-kicker">
            <Inbox size={16} aria-hidden="true" />
            Activity
          </span>
          <h2>收件箱</h2>
          <p>聚合你在频道、文档、Lists、Agent、机会和系统审批里需要响应的事项。</p>
        </div>
        <div className="signalhub-inbox-total" aria-label="收件箱待处理总览">
          <strong>{openItems.length}</strong>
          <span>待处理</span>
          <small>{`已清理 ${handledCount}`}</small>
        </div>
      </div>

      {readStateOverview && (
        <section className="signalhub-read-state-overview" aria-label="跨频道未读总览">
          <div>
            <span>Read state</span>
            <strong>跨频道未读</strong>
            <small>{`${readStateOverview.visibleChannelCount} 个可见频道`}</small>
          </div>
          <div className="signalhub-read-state-metrics">
            <ReadStateMetric label="未读频道" value={readStateOverview.unreadChannelCount} />
            <ReadStateMetric label="未读线程" value={readStateOverview.unreadThreadCount} />
            <ReadStateMetric label="关注线程" value={readStateOverview.followedUnreadThreadCount} />
          </div>
          {readStateOverview.channelSummaries[0] && (
            <div className="signalhub-read-state-latest">
              <span>最近未读</span>
              <strong>{readStateOverview.channelSummaries[0].channelLabel}</strong>
              <small>
                {`${readStateOverview.channelSummaries[0].latestThreadTitle ?? '未命名线程'} · ${
                  readStateOverview.channelSummaries[0].unreadThreadCount
                } 条未读线程`}
              </small>
            </div>
          )}
        </section>
      )}

      {notificationDeliverySummary && notificationDeliverySummary.totalCount > 0 && (
        <section className="signalhub-read-state-overview" aria-label="通知投递状态">
          <div>
            <span>Notification delivery</span>
            <strong>通知投递</strong>
            <small>{`${notificationDeliverySummary.totalCount} 个投递决策`}</small>
          </div>
          <div className="signalhub-read-state-metrics">
            <ReadStateMetric label="即时投递" value={notificationDeliverySummary.immediateCount} />
            <ReadStateMetric label="摘要投递" value={notificationDeliverySummary.digestCount} />
            <ReadStateMetric label="已抑制" value={notificationDeliverySummary.suppressedCount} />
          </div>
          {notificationDeliverySummary.latestImmediateAt && (
            <div className="signalhub-read-state-latest">
              <span>最近即时</span>
              <strong>{formatInboxTime(notificationDeliverySummary.latestImmediateAt)}</strong>
              <small>queued</small>
            </div>
          )}
        </section>
      )}

      <section className="signalhub-core-activity-queue" aria-label="核心待处理队列">
        <div className="signalhub-core-activity-heading">
          <span>Activity Queue</span>
          <strong>{coreQueueCount}</strong>
          <small>@我、线程回复、Workflow 审批、Agent 请求、搜索订阅</small>
        </div>
        <div className="signalhub-core-activity-metrics">
          <InboxSummaryCard label="提及我" value={directMentionCount} />
          <InboxSummaryCard label="线程回复" value={threadReplyCount} />
          <InboxSummaryCard label="Workflow 审批" value={workflowApprovalCount} />
          <InboxSummaryCard label="Agent 请求" value={agentRequestCount} />
          <InboxSummaryCard label="搜索订阅" value={searchSubscriptionCount} />
        </div>
      </section>

      <div className="signalhub-inbox-summary-grid" aria-label="收件箱分类统计">
        <InboxSummaryCard label="提及我" value={mentionCount} />
        <InboxSummaryCard label="提醒队列" value={reminderCount} />
        <InboxSummaryCard label="文档批注" value={commentCount} />
        <InboxSummaryCard label="List 分配" value={listCount} />
        <InboxSummaryCard label="Workflow 审批" value={workflowApprovalCount} />
        <InboxSummaryCard label="Agent 请求" value={agentCount} />
        <InboxSummaryCard label="搜索订阅" value={searchSubscriptionCount} />
        <InboxSummaryCard label="机会待处理" value={opportunityCount} />
        <InboxSummaryCard label="系统审批" value={systemCount} />
      </div>

      <div className="signalhub-inbox-filterbar" role="toolbar" aria-label="收件箱筛选">
        {filterOptions.map((filter) => (
          <button
            className={activeFilter === filter.key ? 'active' : undefined}
            key={filter.key}
            onClick={() => onFilterChange(filter.key)}
            type="button"
          >
            {filter.label}
          </button>
        ))}
        <span>{`待处理 ${pendingCount}`}</span>
        <span>{`已清理 ${handledCount}`}</span>
      </div>

      <div className="signalhub-inbox-list" aria-label="收件箱事项列表">
        {visibleItems.length > 0 ? (
          visibleItems.map((item) => {
            const Icon = inboxKindIconByKind[item.kind];
            const isHandled = handledIdSet.has(item.id);

            return (
              <article className={isHandled ? 'signalhub-inbox-item handled' : 'signalhub-inbox-item'} key={item.id}>
                <div className="signalhub-inbox-kind">
                  <Icon size={18} aria-hidden="true" />
                  <span>{inboxKindLabelByKind[item.kind]}</span>
                </div>
                <div className="signalhub-inbox-item-main">
                  <div className="signalhub-inbox-item-title">
                    <strong>{item.title}</strong>
                    <span>{item.priority}</span>
                  </div>
                  <p>{item.summary}</p>
                  <div className="signalhub-inbox-meta">
                    <span>{item.sourceLabel}</span>
                    {item.channelLabel && <span>{item.channelLabel}</span>}
                    {item.sourceRefs && item.sourceRefs.length > 0 && (
                      <details className="signalhub-inbox-source-refs">
                        <summary>{`来源 ${item.sourceRefs.length}`}</summary>
                        <div>
                          {item.sourceRefs.map((sourceRef) => (
                            <span key={`${item.id}-${sourceRef}`}>{sourceRef}</span>
                          ))}
                        </div>
                      </details>
                    )}
                    <span>{formatInboxTime(item.createdAt)}</span>
                  </div>
                </div>
                <div className="signalhub-inbox-actions">
                  <button
                    className="secondary-action compact-action"
                    onClick={() => onOpenItem?.(item)}
                    type="button"
                  >
                    {item.actionLabel}
                  </button>
                  {!isHandled && (
                    <button
                      className="ghost-action compact-action"
                      onClick={() => onMarkHandled(item.id)}
                      type="button"
                    >
                      {`标记已处理：${item.title}`}
                    </button>
                  )}
                  {isHandled && (
                    <span className="signalhub-inbox-handled">
                      <CheckCircle2 size={14} aria-hidden="true" />
                      已处理
                    </span>
                  )}
                </div>
              </article>
            );
          })
        ) : (
          <div className="signalhub-inbox-empty">
            <CheckCircle2 size={20} aria-hidden="true" />
            <strong>当前筛选下没有待处理事项</strong>
            <p>清理动作只影响收件箱状态，不删除原始消息、文档、List 或机会记录。</p>
          </div>
        )}
      </div>
    </section>
  );
}

function InboxSummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="signalhub-inbox-summary-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ReadStateMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="signalhub-read-state-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
