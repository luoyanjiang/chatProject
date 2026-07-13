import { useEffect, useRef, type FormEvent } from 'react';
import { ExternalLink, FileText, ListPlus, Send, Sparkles, X } from 'lucide-react';

import {
  formatChannelMessageRichTextBody,
  sanitizeChannelMessageRichTextHtml,
  stripChannelMessageHtmlToText,
} from './channelMessageRichTextModel';
import type { ChannelMessageBlockLinkPreview } from './channelMessageArtifactPreviewModel';
import type { ChannelMessage, ChannelThread } from '../domain/types';
import type { ChannelThreadSummary } from '../domain/channelThreads';

export interface ChannelThreadRelatedArtifact {
  detail?: string;
  id: string;
  kind: 'document' | 'list' | 'signal';
  onOpen?: () => void;
  title: string;
}

const relatedArtifactLabelByKind: Record<ChannelThreadRelatedArtifact['kind'], string> = {
  document: '文档',
  list: 'List',
  signal: '机会信号',
};

function renderThreadMessageContent(content: string) {
  return (
    <div
      className="message-rich-content channel-thread-message-content"
      dangerouslySetInnerHTML={{ __html: formatChannelMessageRichTextBody(content) }}
    />
  );
}

function renderThreadBlockLinkPreviews({
  onOpen,
  previews,
}: {
  onOpen?: (preview: ChannelMessageBlockLinkPreview) => void;
  previews: ChannelMessageBlockLinkPreview[];
}) {
  if (previews.length === 0) {
    return null;
  }

  return (
    <div className="message-artifact-previews" role="list" aria-label="消息中的文档块链接">
      {previews.map((preview) => (
        <span className="message-artifact-preview-item" key={preview.id} role="listitem">
          <button
            aria-label={`打开文档块：${preview.blockTitle}`}
            className="message-artifact-preview-card"
            onClick={() => onOpen?.(preview)}
            title={`打开 ${preview.canvasTitle} / ${preview.blockTitle}`}
            type="button"
          >
            <span className="message-artifact-preview-icon" aria-hidden="true">
              <FileText size={15} />
            </span>
            <span className="message-artifact-preview-body">
              <strong>{preview.blockTitle}</strong>
              <span>{`${preview.canvasTitle} · ${preview.channelName}`}</span>
              {preview.blockExcerpt && <small>{preview.blockExcerpt}</small>}
            </span>
            <span className="message-artifact-preview-action">
              打开
              <ExternalLink size={12} aria-hidden="true" />
            </span>
          </button>
        </span>
      ))}
    </div>
  );
}

export function ChannelThreadDrawer({
  blockLinkPreviewsByMessageId = {},
  canSendReply,
  currentActorId,
  replyDraft,
  replies,
  relatedArtifacts = [],
  readByLabels = [],
  rootMessage,
  summary,
  thread,
  onClose,
  onCreateCanvasBlock,
  onCreateListItem,
  onGenerateSummary,
  onMarkOpportunity,
  onOpenBlockLinkPreview,
  onReplyDraftChange,
  onSubmit,
  onToggleFollow,
}: {
  blockLinkPreviewsByMessageId?: Record<string, ChannelMessageBlockLinkPreview[]>;
  canSendReply: boolean;
  currentActorId: string;
  replyDraft: string;
  replies: ChannelMessage[];
  relatedArtifacts?: ChannelThreadRelatedArtifact[];
  /** Phase 4b：已读该线程的其他成员显示名（实时回执驱动）。 */
  readByLabels?: string[];
  rootMessage: ChannelMessage | undefined;
  summary?: ChannelThreadSummary;
  thread: ChannelThread | undefined;
  onClose: () => void;
  onCreateCanvasBlock?: () => void;
  onCreateListItem?: () => void;
  onGenerateSummary?: () => void;
  onMarkOpportunity?: () => void;
  onOpenBlockLinkPreview?: (preview: ChannelMessageBlockLinkPreview) => void;
  onReplyDraftChange: (draft: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onToggleFollow?: () => void;
}) {
  const replyComposerRef = useRef<HTMLDivElement | null>(null);
  const replyComposerFormRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (!replyComposerRef.current) {
      return;
    }

    const nextDraft = replyDraft ? formatChannelMessageRichTextBody(replyDraft) : '';
    if (replyComposerRef.current.innerHTML !== nextDraft) {
      replyComposerRef.current.innerHTML = nextDraft;
    }
  }, [replyDraft]);

  if (!rootMessage) {
    return null;
  }

  const isFollowed = Boolean(thread && thread.followerIds.includes(currentActorId));
  const rootMessageAccessibleText = stripChannelMessageHtmlToText(rootMessage.content) || rootMessage.content;

  return (
    <aside className="channel-thread-drawer" aria-label={`线程：${rootMessageAccessibleText}`}>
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
        {renderThreadMessageContent(rootMessage.content)}
        {renderThreadBlockLinkPreviews({
          onOpen: onOpenBlockLinkPreview,
          previews: blockLinkPreviewsByMessageId[rootMessage.id] ?? [],
        })}
        <div className="channel-thread-source-refs" aria-label="线程来源">
          <span>{`message:${rootMessage.id}`}</span>
          {thread && <span>{`thread:${thread.id}`}</span>}
        </div>
      </article>
      <div className="channel-thread-meta" aria-label="线程状态">
        <span>{`${thread?.replyCount ?? replies.length} 条回复`}</span>
        <span>{`${thread?.followerIds.length ?? 1} 人关注`}</span>
        {thread && thread.unreadByUserIds.includes(currentActorId) && <span>未读</span>}
        {readByLabels.length > 0 && (
          <span
            className="channel-thread-read-by"
            title={`已读：${readByLabels.join('、')}`}
          >{`${readByLabels.length} 人已读 · ${readByLabels.slice(0, 2).join('、')}${readByLabels.length > 2 ? ' 等' : ''}`}</span>
        )}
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
      {relatedArtifacts.length > 0 && (
        <section className="channel-thread-related-artifacts" aria-label="线程相关沉淀">
          <h4>相关沉淀</h4>
          <div className="channel-thread-related-list">
            {relatedArtifacts.map((artifact) => {
              const label = relatedArtifactLabelByKind[artifact.kind];
              const openActionLabel = artifact.kind === 'list' ? '打开 List' : `打开${label}`;

              return (
                <article className="channel-thread-related-item" key={artifact.id}>
                  <div>
                    <span className={`channel-thread-related-kind ${artifact.kind}`}>{label}</span>
                    <strong>{artifact.title}</strong>
                    {artifact.detail && <small>{artifact.detail}</small>}
                  </div>
                  {artifact.onOpen && (
                    <button
                      aria-label={`${openActionLabel}：${artifact.title}`}
                      className="ghost-action compact-action"
                      onClick={artifact.onOpen}
                      type="button"
                    >
                      打开
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>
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
          replies.map((reply) => {
            const replyAccessibleText = stripChannelMessageHtmlToText(reply.content) || reply.content;

            return (
              <article aria-label={`线程回复：${replyAccessibleText}`} className="channel-thread-reply" key={reply.id}>
                <div className="thread-message-meta">
                  <strong>{reply.authorName}</strong>
                  <span>{reply.authorRole}</span>
                </div>
                {renderThreadMessageContent(reply.content)}
                {renderThreadBlockLinkPreviews({
                  onOpen: onOpenBlockLinkPreview,
                  previews: blockLinkPreviewsByMessageId[reply.id] ?? [],
                })}
              </article>
            );
          })
        ) : (
          <p className="empty-note">还没有回复，先补充一个上下文。</p>
        )}
      </div>
      <form className="channel-thread-composer" onSubmit={onSubmit} ref={replyComposerFormRef}>
        <div
          aria-label="线程回复输入"
          aria-multiline="true"
          className="thread-reply-rich-input"
          contentEditable
          data-placeholder="在线程里回复..."
          onInput={(event) => {
            const nextDraft = sanitizeChannelMessageRichTextHtml(event.currentTarget.innerHTML);
            if (nextDraft !== event.currentTarget.innerHTML) {
              event.currentTarget.innerHTML = nextDraft;
            }
            onReplyDraftChange(nextDraft);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || !event.ctrlKey) {
              return;
            }

            event.preventDefault();
            const composerForm = replyComposerFormRef.current;
            if (!composerForm) {
              return;
            }

            if (typeof composerForm.requestSubmit === 'function') {
              composerForm.requestSubmit();
              return;
            }

            composerForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          }}
          ref={replyComposerRef}
          role="textbox"
          suppressContentEditableWarning
        />
        <button className="primary-action" disabled={!canSendReply} type="submit">
          发送线程回复
          <Send size={15} aria-hidden="true" />
        </button>
      </form>
    </aside>
  );
}
