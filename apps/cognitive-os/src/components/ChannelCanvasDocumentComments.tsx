import { useMemo, useState } from 'react';
import type { ChannelCanvasComment } from './channelCanvasDiscussionModel';

type CommentFilter = 'all' | 'open' | 'resolved';

const commentFilterLabels: Record<CommentFilter, string> = {
  all: '全部',
  open: '未解决',
  resolved: '已解决',
};

export function ChannelCanvasDocumentComments({
  activeCanvasTitle,
  comments,
  draft,
  onChangeDraft,
  onFocusBlock,
  onReopen,
  onReply,
  onResolve,
  onSubmit,
}: {
  activeCanvasTitle: string;
  comments: ChannelCanvasComment[];
  draft: string;
  onChangeDraft: (value: string) => void;
  onFocusBlock?: (blockId: string) => void;
  onReopen: (commentId: string) => boolean;
  onReply: (commentId: string, text: string) => boolean;
  onResolve: (commentId: string) => boolean;
  onSubmit: () => boolean;
}) {
  const [activeFilter, setActiveFilter] = useState<CommentFilter>('open');
  const [expandedReplyCommentIds, setExpandedReplyCommentIds] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const commentCounts = useMemo(
    () => ({
      all: comments.length,
      open: comments.filter((comment) => comment.status !== 'resolved').length,
      resolved: comments.filter((comment) => comment.status === 'resolved').length,
    }),
    [comments],
  );
  const visibleComments = comments.filter((comment) => {
    if (activeFilter === 'open') {
      return comment.status !== 'resolved';
    }
    if (activeFilter === 'resolved') {
      return comment.status === 'resolved';
    }
    return true;
  });
  const emptyQueueFallbackFilter: CommentFilter | undefined =
    visibleComments.length === 0 && activeFilter !== 'resolved' && commentCounts.resolved > 0
      ? 'resolved'
      : visibleComments.length === 0 && activeFilter === 'resolved' && commentCounts.open > 0
        ? 'open'
        : undefined;
  const emptyQueueFallbackLabel = emptyQueueFallbackFilter
    ? `查看${commentFilterLabels[emptyQueueFallbackFilter]}评论`
    : undefined;
  const clearReplyDraft = (commentId: string) => {
    setReplyDrafts((current) => {
      if (!(commentId in current)) {
        return current;
      }
      const remainingDrafts = { ...current };
      delete remainingDrafts[commentId];
      return remainingDrafts;
    });
  };
  const collapseReplyComposer = (commentId: string) => {
    setExpandedReplyCommentIds((current) => {
      if (!current[commentId]) {
        return current;
      }
      const nextExpanded = { ...current };
      delete nextExpanded[commentId];
      return nextExpanded;
    });
  };
  const showReplyComposer = (commentId: string) => {
    setExpandedReplyCommentIds((current) => ({ ...current, [commentId]: true }));
  };
  const handleReply = (commentId: string) => {
    const text = replyDrafts[commentId] ?? '';
    if (!text.trim()) {
      return;
    }
    if (onReply(commentId, text)) {
      clearReplyDraft(commentId);
      collapseReplyComposer(commentId);
    }
  };
  const handleResolve = (commentId: string) => {
    if (onResolve(commentId)) {
      clearReplyDraft(commentId);
      collapseReplyComposer(commentId);
    }
  };
  const handleReopen = (commentId: string) => {
    if (onReopen(commentId)) {
      clearReplyDraft(commentId);
      collapseReplyComposer(commentId);
      setActiveFilter('open');
    }
  };
  const handleFocusBlock = (blockId?: string) => {
    if (blockId && onFocusBlock) {
      onFocusBlock(blockId);
    }
  };
  const handleSubmit = () => {
    if (!draft.trim()) {
      return;
    }
    if (onSubmit()) {
      setActiveFilter('open');
    }
  };

  return (
    <section className="slack-canvas-document-comments" aria-label={`${activeCanvasTitle} 文档评论`}>
      <div className="slack-canvas-document-comments-header">
        <strong>评论</strong>
        <span>未解决 {commentCounts.open} · 已解决 {commentCounts.resolved}</span>
      </div>
      <div className="slack-canvas-document-comment-tabs" role="tablist" aria-label="文档评论筛选">
        {(Object.keys(commentFilterLabels) as CommentFilter[]).map((filter) => (
          <button
            aria-label={`${commentFilterLabels[filter]} ${commentCounts[filter]}`}
            aria-selected={activeFilter === filter}
            className={activeFilter === filter ? 'active' : undefined}
            key={filter}
            onClick={() => setActiveFilter(filter)}
            role="tab"
            type="button"
          >
            {commentFilterLabels[filter]}
            <span>{commentCounts[filter]}</span>
          </button>
        ))}
      </div>
      {visibleComments.length > 0 ? (
        <div className="slack-canvas-document-comment-list">
          {visibleComments.map((comment) => (
            <article
              className={`slack-canvas-document-comment${comment.status === 'resolved' ? ' resolved' : ''}`}
              key={comment.id}
            >
              <div className="slack-canvas-document-comment-heading">
                <span>
                  <strong>{comment.scope === 'annotation' ? '批注' : '评论'}</strong>
                  <small>{comment.status === 'resolved' ? '已解决' : '未解决'}</small>
                </span>
                <time>{comment.createdAt.slice(0, 10)}</time>
              </div>
              {comment.anchorText ? <small>引用：{comment.anchorText}</small> : null}
              <p>{comment.text}</p>
              {(comment.replies ?? []).length > 0 ? (
                <div className="slack-canvas-document-comment-replies" aria-label="评论回复">
                  {(comment.replies ?? []).map((reply) => (
                    <div className="slack-canvas-document-comment-reply" key={reply.id}>
                      <span>
                        <strong>{reply.authorLabel ?? '回复'}</strong>
                        <time>{reply.createdAt.slice(0, 10)}</time>
                      </span>
                      <p>{reply.text}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="slack-canvas-document-comment-actions">
                {comment.blockId && onFocusBlock ? (
                  <button className="secondary-action compact-action" onClick={() => handleFocusBlock(comment.blockId)} type="button">
                    定位
                  </button>
                ) : null}
                {comment.status === 'resolved' ? (
                  <button className="secondary-action compact-action" onClick={() => handleReopen(comment.id)} type="button">
                    重新打开
                  </button>
                ) : (
                  <>
                    <button
                      aria-expanded={Boolean(expandedReplyCommentIds[comment.id])}
                      className="secondary-action compact-action"
                      onClick={() => showReplyComposer(comment.id)}
                      type="button"
                    >
                      回复
                    </button>
                    <button className="secondary-action compact-action" onClick={() => handleResolve(comment.id)} type="button">
                      解决
                    </button>
                  </>
                )}
              </div>
              {comment.status !== 'resolved' && (expandedReplyCommentIds[comment.id] || replyDrafts[comment.id]) ? (
                <div className="slack-canvas-document-comment-reply-composer">
                  <input
                    aria-label={`回复评论：${comment.text}`}
                    onChange={(event) =>
                      setReplyDrafts((current) => ({ ...current, [comment.id]: event.target.value }))
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        handleReply(comment.id);
                      }
                    }}
                    placeholder="回复此评论"
                    type="text"
                    value={replyDrafts[comment.id] ?? ''}
                  />
                  <button
                    className="secondary-action compact-action"
                    disabled={(replyDrafts[comment.id] ?? '').trim().length === 0}
                    onClick={() => handleReply(comment.id)}
                    type="button"
                  >
                    发送回复
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="slack-canvas-document-comment-empty" role="status">
          <span>{comments.length === 0 ? '暂无评论。' : `${commentFilterLabels[activeFilter]}里暂无评论。`}</span>
          {emptyQueueFallbackFilter && emptyQueueFallbackLabel ? (
            <button
              className="secondary-action compact-action"
              onClick={() => setActiveFilter(emptyQueueFallbackFilter)}
              type="button"
            >
              {emptyQueueFallbackLabel}
            </button>
          ) : null}
        </div>
      )}
      <div className="slack-canvas-document-comment-composer">
        <input
          aria-label="文档评论输入"
          onChange={(event) => onChangeDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="添加文档评论"
          type="text"
          value={draft}
        />
        <button className="secondary-action compact-action" disabled={draft.trim().length === 0} onClick={handleSubmit} type="button">
          发表评论
        </button>
      </div>
    </section>
  );
}
