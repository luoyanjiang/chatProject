import type { ChannelCanvasComment } from './channelCanvasDiscussionModel';

export function ChannelCanvasDocumentComments({
  activeCanvasTitle,
  comments,
  draft,
  onChangeDraft,
  onSubmit,
}: {
  activeCanvasTitle: string;
  comments: ChannelCanvasComment[];
  draft: string;
  onChangeDraft: (value: string) => void;
  onSubmit: () => void;
}) {
  return (
    <section className="slack-canvas-document-comments" aria-label={`${activeCanvasTitle} 文档评论`}>
      <div className="slack-canvas-document-comments-header">
        <strong>评论</strong>
        <span>{comments.length} 条</span>
      </div>
      {comments.length > 0 ? (
        <div className="slack-canvas-document-comment-list">
          {comments.map((comment) => (
            <article className="slack-canvas-document-comment" key={comment.id}>
              <div>
                <strong>{comment.scope === 'annotation' ? '批注' : '评论'}</strong>
                <time>{comment.createdAt.slice(0, 10)}</time>
              </div>
              {comment.anchorText ? <small>引用：{comment.anchorText}</small> : null}
              <p>{comment.text}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="slack-canvas-document-comment-empty">暂无评论。</p>
      )}
      <div className="slack-canvas-document-comment-composer">
        <input
          aria-label="文档评论输入"
          onChange={(event) => onChangeDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              onSubmit();
            }
          }}
          placeholder="添加文档评论"
          type="text"
          value={draft}
        />
        <button className="secondary-action compact-action" disabled={draft.trim().length === 0} onClick={onSubmit} type="button">
          发表评论
        </button>
      </div>
    </section>
  );
}
