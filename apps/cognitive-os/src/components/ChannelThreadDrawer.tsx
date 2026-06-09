import { type FormEvent } from 'react';
import { FileText, ListPlus, Send, Sparkles, X } from 'lucide-react';

import type { ChannelMessage, ChannelThread } from '../domain/types';
import type { ChannelThreadSummary } from '../domain/channelThreads';

export function ChannelThreadDrawer({
  canSendReply,
  currentActorId,
  replyDraft,
  replies,
  rootMessage,
  summary,
  thread,
  onClose,
  onCreateCanvasBlock,
  onCreateListItem,
  onGenerateSummary,
  onMarkOpportunity,
  onReplyDraftChange,
  onSubmit,
  onToggleFollow,
}: {
  canSendReply: boolean;
  currentActorId: string;
  replyDraft: string;
  replies: ChannelMessage[];
  rootMessage: ChannelMessage | undefined;
  summary?: ChannelThreadSummary;
  thread: ChannelThread | undefined;
  onClose: () => void;
  onCreateCanvasBlock?: () => void;
  onCreateListItem?: () => void;
  onGenerateSummary?: () => void;
  onMarkOpportunity?: () => void;
  onReplyDraftChange: (draft: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onToggleFollow?: () => void;
}) {
  if (!rootMessage) {
    return null;
  }

  const isFollowed = Boolean(thread && thread.followerIds.includes(currentActorId));

  return (
    <aside className="channel-thread-drawer" aria-label={`线程：${rootMessage.content}`}>
      <div className="channel-thread-header">
        <div>
          <span>Thread</span>
          <h3>线程</h3>
        </div>
        <button aria-label="关闭线程" className="icon-button" onClick={onClose} type="button">
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <article className="channel-thread-root">
        <div className="thread-message-meta">
          <strong>{rootMessage.authorName}</strong>
          <span>{rootMessage.authorRole}</span>
        </div>
        <p>{rootMessage.content}</p>
        <div className="channel-thread-source-refs" aria-label="线程来源">
          <span>{`message:${rootMessage.id}`}</span>
          {thread && <span>{`thread:${thread.id}`}</span>}
        </div>
      </article>
      <div className="channel-thread-meta" aria-label="线程状态">
        <span>{`${thread?.replyCount ?? replies.length} 条回复`}</span>
        <span>{`${thread?.followerIds.length ?? 1} 人关注`}</span>
        {thread && thread.unreadByUserIds.includes(currentActorId) && <span>未读</span>}
        {onToggleFollow && (
          <button className="channel-thread-follow-action" onClick={onToggleFollow} type="button">
            {isFollowed ? '取消关注线程' : '关注线程'}
          </button>
        )}
      </div>
      {(onCreateCanvasBlock || onCreateListItem || onMarkOpportunity) && (
        <div className="channel-thread-link-actions" aria-label="线程关联动作">
          {onCreateCanvasBlock && (
            <button className="ghost-action compact-action" onClick={onCreateCanvasBlock} type="button">
              写入文档
              <FileText size={14} aria-hidden="true" />
            </button>
          )}
          {onCreateListItem && (
            <button className="ghost-action compact-action" onClick={onCreateListItem} type="button">
              加入 List
              <ListPlus size={14} aria-hidden="true" />
            </button>
          )}
          {onMarkOpportunity && (
            <button className="ghost-action compact-action" onClick={onMarkOpportunity} type="button">
              标记为机会
              <Sparkles size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {onGenerateSummary && (
        <section className="channel-thread-ai-summary-panel">
          <button className="ghost-action compact-action" onClick={onGenerateSummary} type="button">
            {summary ? '刷新 AI 线程摘要' : '生成 AI 线程摘要'}
            <Sparkles size={14} aria-hidden="true" />
          </button>
          {summary && (
            <div className="channel-thread-ai-summary" role="region" aria-label="AI 线程摘要">
              <h4>AI 线程摘要</h4>
              <p>
                <strong>直接来源</strong>
                {summary.directSummary}
              </p>
              <p>
                <strong>AI 推断</strong>
                {summary.inference}
              </p>
              <p>
                <strong>缺口提示</strong>
                {summary.openQuestion}
              </p>
              <ul aria-label="摘要引用来源">
                {summary.citations.map((citation) => (
                  <li key={citation.sourceRef}>
                    <span>{citation.sourceRef}</span>
                    <small>{citation.excerpt}</small>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
      <div className="channel-thread-replies" aria-label="线程回复列表">
        {replies.length > 0 ? (
          replies.map((reply) => (
            <article className="channel-thread-reply" key={reply.id}>
              <div className="thread-message-meta">
                <strong>{reply.authorName}</strong>
                <span>{reply.authorRole}</span>
              </div>
              <p>{reply.content}</p>
            </article>
          ))
        ) : (
          <p className="empty-note">还没有回复，先补充一个上下文。</p>
        )}
      </div>
      <form className="channel-thread-composer" onSubmit={onSubmit}>
        <textarea
          aria-label="线程回复输入"
          onChange={(event) => onReplyDraftChange(event.target.value)}
          placeholder="在线程里回复..."
          rows={2}
          value={replyDraft}
        />
        <button className="primary-action" disabled={!canSendReply} type="submit">
          发送线程回复
          <Send size={15} aria-hidden="true" />
        </button>
      </form>
    </aside>
  );
}
