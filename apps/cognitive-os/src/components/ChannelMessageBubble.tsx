import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { Badge } from './commonUi';
import type { ChannelMember, ChannelMessage } from '../domain/types';

const channelMessageReactionOptions = [
  { key: 'like', label: '赞' },
  { key: 'eyes', label: '已看' },
  { key: 'agree', label: '同意' },
  { key: 'question', label: '疑问' },
  { key: 'idea', label: '好点子' },
  { key: 'risk', label: '风险' },
];

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatAttachmentSize = (size: number) => {
  if (size < 1024) {
    return `${size} B`;
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(size < 10 * 1024 ? 1 : 0)} KB`;
  }

  return `${(size / (1024 * 1024)).toFixed(size < 10 * 1024 * 1024 ? 1 : 0)} MB`;
};

function renderChannelMessageContent(content: string, mentionedMembers: ChannelMember[]): ReactNode {
  if (mentionedMembers.length === 0) {
    return content;
  }

  const mentionLabels = [...new Set(mentionedMembers.map((member) => `@${member.name}`))]
    .filter(Boolean)
    .sort((left, right) => right.length - left.length);

  if (mentionLabels.length === 0) {
    return content;
  }

  const mentionNamesByLabel = new Map(mentionedMembers.map((member) => [`@${member.name}`, member.name]));
  const mentionPattern = new RegExp(`(${mentionLabels.map(escapeRegExp).join('|')})`, 'g');

  return content.split(mentionPattern).map((part, index) => {
    const mentionName = mentionNamesByLabel.get(part);
    if (!mentionName) {
      return part;
    }

    return (
      <span className="message-mention" aria-label={`提及成员：${mentionName}`} key={`${part}-${index}`}>
        {part}
      </span>
    );
  });
}

export function ChannelMessageBubble({
  isLinkCopied = false,
  isLinkedMessage = false,
  isExperimentItemCreated = false,
  isMarkedForLater = false,
  isSaved = false,
  isSignalMarked = false,
  isThreadUnread = false,
  message,
  mentionedMembers = [],
  onCreateDiscussion,
  onCreateCanvasBlock,
  onCreateExperimentListItem,
  onCreateThread,
  onCopyLink,
  onDelete,
  onEdit,
  onMarkSignal,
  onOpenSummary,
  onPin,
  onReply,
  onToggleLater,
  onToggleReaction,
  onToggleSaved,
  onOpenThreadSummary,
  threadReplyCount = 0,
}: {
  isLinkCopied?: boolean;
  isLinkedMessage?: boolean;
  isExperimentItemCreated?: boolean;
  isMarkedForLater?: boolean;
  isSaved?: boolean;
  isSignalMarked?: boolean;
  isThreadUnread?: boolean;
  message: ChannelMessage;
  mentionedMembers?: ChannelMember[];
  onCreateDiscussion?: () => void;
  onCreateCanvasBlock?: () => void;
  onCreateExperimentListItem?: () => void;
  onCreateThread?: () => void;
  onCopyLink?: () => void;
  onDelete?: () => void;
  onEdit?: (content: string) => void;
  onMarkSignal?: () => void;
  onOpenSummary: () => void;
  onPin?: () => void;
  onReply?: () => void;
  onToggleLater?: () => void;
  onToggleReaction?: (reactionKey: string) => void;
  onToggleSaved?: () => void;
  onOpenThreadSummary?: () => void;
  threadReplyCount?: number;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.content);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
  const [isReactionPickerOpen, setIsReactionPickerOpen] = useState(false);
  const messageRef = useRef<HTMLElement | null>(null);
  const moreActionsButtonRef = useRef<HTMLButtonElement | null>(null);
  const moreActionsMenuRef = useRef<HTMLSpanElement | null>(null);
  const createdAt = new Date(message.createdAt);
  const timeLabel = createdAt.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const canOpenSummary = message.kind === 'summary_card' || message.kind === 'ai_insight';
  const reactionsByKey = new Map((message.reactionSummary ?? []).map((reaction) => [reaction.key, reaction]));
  const likeReactionCount = reactionsByKey.get('like')?.userIds.length ?? 0;
  const visibleNonLikeReactions = channelMessageReactionOptions
    .filter((option) => option.key !== 'like')
    .map((option) => ({
      ...option,
      count: reactionsByKey.get(option.key)?.userIds.length ?? 0,
    }))
    .filter((option) => option.count > 0);
  const canSaveEdit = editDraft.trim().length > 0 && editDraft.trim() !== message.content;
  const hasSecondaryActions =
    Boolean(onCopyLink) ||
    Boolean(onDelete) ||
    Boolean(onEdit) ||
    Boolean(onMarkSignal) ||
    Boolean(onPin) ||
    Boolean(onToggleLater) ||
    Boolean(onToggleSaved);
  const hasActions =
    canOpenSummary ||
    Boolean(onCreateDiscussion) ||
    Boolean(onCreateCanvasBlock) ||
    Boolean(onCreateExperimentListItem) ||
    Boolean(onCreateThread) ||
    Boolean(onReply) ||
    Boolean(onToggleReaction) ||
    hasSecondaryActions;

  const handleMoreAction = (action: () => void) => {
    action();
    setIsMoreActionsOpen(false);
  };

  useEffect(() => {
    if (!isMoreActionsOpen && !isReactionPickerOpen) {
      return undefined;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;

      if (!(target instanceof Node) || messageRef.current?.contains(target)) {
        return;
      }

      setIsMoreActionsOpen(false);
      setIsReactionPickerOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);

    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isMoreActionsOpen, isReactionPickerOpen]);

  useEffect(() => {
    if (!isMoreActionsOpen) {
      return undefined;
    }

    const getMenuItems = () =>
      Array.from(
        moreActionsMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [],
      );

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || !messageRef.current?.contains(target)) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        setIsMoreActionsOpen(false);
        moreActionsButtonRef.current?.focus();
        return;
      }

      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        return;
      }

      const menuItems = getMenuItems();
      if (menuItems.length === 0) {
        return;
      }

      event.preventDefault();

      const activeIndex = menuItems.findIndex((item) => item === document.activeElement);
      if (event.key === 'Home') {
        menuItems[0]?.focus();
        return;
      }

      if (event.key === 'End') {
        menuItems[menuItems.length - 1]?.focus();
        return;
      }

      let nextIndex: number;
      if (activeIndex === -1) {
        nextIndex = event.key === 'ArrowDown' ? 0 : menuItems.length - 1;
      } else if (event.key === 'ArrowDown') {
        nextIndex = (activeIndex + 1) % menuItems.length;
      } else {
        nextIndex = (activeIndex - 1 + menuItems.length) % menuItems.length;
      }
      menuItems[nextIndex]?.focus();
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isMoreActionsOpen]);

  return (
    <article
      aria-label={`频道消息：${message.content}`}
      aria-current={isLinkedMessage ? 'true' : undefined}
      className={[
        'message',
        message.authorKind === 'ai' ? 'ai' : undefined,
        isLinkedMessage ? 'message-linked' : undefined,
      ]
        .filter(Boolean)
        .join(' ')}
      id={`message-${message.id}`}
      ref={messageRef}
      role="article"
    >
      <div className={message.authorKind === 'ai' ? 'avatar ai-avatar' : 'avatar'}>{message.authorName.slice(0, 1)}</div>
      <div className="message-body">
        <div className="message-meta">
          <strong>{message.authorName}</strong>
          <span>{message.authorRole} · {timeLabel}</span>
          {message.kind !== 'message' && <Badge tone={message.authorKind === 'ai' ? 'accent' : 'neutral'}>{message.kind}</Badge>}
          {message.editedAt && <Badge tone="neutral">已编辑</Badge>}
          {isLinkedMessage && <Badge tone="accent">当前链接定位</Badge>}
        </div>
        {message.replyToMessageId && (
          <div className="message-reply-preview" aria-label="引用消息">
            <strong>引用 {message.replyToAuthorName ?? '原消息'}</strong>
            {message.replyToContentPreview && <span>{message.replyToContentPreview}</span>}
          </div>
        )}
        {message.sharedPost && (
          <div className="message-shared-post" aria-label="分享帖子">
            <div>
              <Badge tone="accent">{message.sharedPost.sourceLabel ?? '分享'}</Badge>
              <strong>{message.sharedPost.title}</strong>
            </div>
            {message.sharedPost.url && (
              <a href={message.sharedPost.url} rel="noreferrer" target="_blank">
                {message.sharedPost.url}
              </a>
            )}
          </div>
        )}
        {isEditing ? (
          <div className="message-edit-panel">
            <textarea
              aria-label={`编辑消息：${message.content}`}
              onChange={(event) => setEditDraft(event.target.value)}
              rows={3}
              value={editDraft}
            />
            <div className="message-edit-actions">
              <button
                className="primary-action compact-action"
                disabled={!canSaveEdit}
                onClick={() => {
                  if (!canSaveEdit) {
                    return;
                  }

                  onEdit?.(editDraft);
                  setIsEditing(false);
                }}
                type="button"
              >
                保存编辑
              </button>
              <button
                className="ghost-action compact-action"
                onClick={() => {
                  setEditDraft(message.content);
                  setIsEditing(false);
                }}
                type="button"
              >
                取消编辑
              </button>
            </div>
          </div>
        ) : (
          <p className="message-content">{renderChannelMessageContent(message.content, mentionedMembers)}</p>
        )}
        {message.attachments && message.attachments.length > 0 && (
          <div className="message-attachments">
            {message.attachments.map((attachment) => (
              <figure
                aria-label={`附件：${attachment.name}`}
                className={attachment.kind === 'image' ? 'message-attachment-card image' : 'message-attachment-card'}
                key={attachment.id}
                role="figure"
              >
                {attachment.kind === 'image' ? (
                  <img alt={attachment.name} src={attachment.url ?? `data:${attachment.mimeType};filename=${attachment.name}`} />
                ) : (
                  <div className="message-attachment-file-icon" aria-hidden="true">
                    <span>{attachment.name.slice(0, 1).toUpperCase()}</span>
                  </div>
                )}
                <figcaption>
                  <strong>{attachment.name}</strong>
                  <span>{attachment.mimeType}</span>
                  <span>{formatAttachmentSize(attachment.size)}</span>
                  <span>{`上传者：${attachment.uploaderName}`}</span>
                  {attachment.sourceRefs.map((sourceRef) => (
                    <small key={sourceRef}>{sourceRef}</small>
                  ))}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
        {threadReplyCount > 0 && onOpenThreadSummary && (
          <button className="message-thread-summary" onClick={onOpenThreadSummary} type="button">
            {isThreadUnread ? `查看 ${threadReplyCount} 条线程回复，未读` : `查看 ${threadReplyCount} 条线程回复`}
          </button>
        )}
        {isDeleteConfirmOpen && (
          <div className="message-delete-confirm" role="dialog" aria-label={`确认删除消息：${message.content}`}>
            <strong>删除这条消息？</strong>
            <span>删除后会从当前频道消息流中移除，审计记录仍会保留。</span>
            <div className="message-edit-actions">
              <button
                className="ghost-action compact-action"
                onClick={() => setIsDeleteConfirmOpen(false)}
                type="button"
              >
                取消
              </button>
              <button
                className="danger-action compact-action"
                onClick={() => {
                  onDelete?.();
                  setIsDeleteConfirmOpen(false);
                }}
                type="button"
              >
                确认删除
              </button>
            </div>
          </div>
        )}
        {hasActions && (
          <div className="message-actions">
            {canOpenSummary && (
              <button className="ghost-action" onClick={onOpenSummary} type="button">
                打开每日洞察
              </button>
            )}
            {onReply && (
              <button className="ghost-action" onClick={onReply} type="button">
                引用
              </button>
            )}
            {onCreateThread && (
              <button className="message-suite-action" onClick={onCreateThread} type="button">
                创建线程
              </button>
            )}
            {onCreateDiscussion && (
              <button className="message-suite-action" onClick={onCreateDiscussion} type="button">
                创建讨论
              </button>
            )}
            {onCreateCanvasBlock && (
              <button className="message-suite-action" onClick={onCreateCanvasBlock} type="button">
                写入文档
              </button>
            )}
            {onCreateExperimentListItem && (
              <button
                className={isExperimentItemCreated ? 'ghost-action extracted' : 'message-suite-action'}
                disabled={isExperimentItemCreated}
                onClick={onCreateExperimentListItem}
                type="button"
              >
                {isExperimentItemCreated ? '已加入全部 List' : '加入 List'}
              </button>
            )}
            {onToggleReaction && (
              <>
                <button
                  aria-label={`消息点赞，当前 ${likeReactionCount}`}
                  className="message-reaction-action"
                  onClick={() => onToggleReaction('like')}
                  type="button"
                >
                  {`赞 ${likeReactionCount}`}
                </button>
                {visibleNonLikeReactions.map((reaction) => (
                  <button
                    aria-label={`消息反应 ${reaction.label}，当前 ${reaction.count}`}
                    className="message-reaction-action active"
                    key={reaction.key}
                    onClick={() => onToggleReaction(reaction.key)}
                    type="button"
                  >
                    {`${reaction.label} ${reaction.count}`}
                  </button>
                ))}
                <span className="message-reaction-picker">
                  <button
                    aria-expanded={isReactionPickerOpen}
                    className="message-suite-action"
                    onClick={() => setIsReactionPickerOpen((current) => !current)}
                    type="button"
                  >
                    添加反应
                  </button>
                  {isReactionPickerOpen && (
                    <span className="message-reaction-menu" role="menu" aria-label={`消息反应：${message.content}`}>
                      {channelMessageReactionOptions.map((reaction) => (
                        <button
                          className={reactionsByKey.has(reaction.key) ? 'active' : undefined}
                          key={reaction.key}
                          onClick={() => {
                            onToggleReaction(reaction.key);
                            setIsReactionPickerOpen(false);
                          }}
                          role="menuitem"
                          type="button"
                        >
                          {reaction.label}
                        </button>
                      ))}
                    </span>
                  )}
                </span>
              </>
            )}
            {hasSecondaryActions && (
              <span className="message-more-actions">
                <button
                  aria-expanded={isMoreActionsOpen}
                  className="message-suite-action"
                  onClick={() => setIsMoreActionsOpen((current) => !current)}
                  ref={moreActionsButtonRef}
                  type="button"
                >
                  更多操作
                </button>
                {isMoreActionsOpen && (
                  <span
                    aria-label={`消息更多操作：${message.content}`}
                    className="message-more-menu"
                    ref={moreActionsMenuRef}
                    role="menu"
                  >
                    {onPin && (
                      <button onClick={() => handleMoreAction(onPin)} role="menuitem" type="button">
                        置顶
                      </button>
                    )}
                    {onCopyLink && (
                      <button onClick={() => handleMoreAction(onCopyLink)} role="menuitem" type="button">
                        复制链接
                      </button>
                    )}
                    {onEdit && !isEditing && (
                      <button
                        onClick={() =>
                          handleMoreAction(() => {
                            setEditDraft(message.content);
                            setIsEditing(true);
                          })
                        }
                        role="menuitem"
                        type="button"
                      >
                        编辑
                      </button>
                    )}
                    {onToggleSaved && (
                      <button onClick={() => handleMoreAction(onToggleSaved)} role="menuitem" type="button">
                        {isSaved ? '取消收藏' : '收藏'}
                      </button>
                    )}
                    {onToggleLater && (
                      <button onClick={() => handleMoreAction(onToggleLater)} role="menuitem" type="button">
                        {isMarkedForLater ? '取消稍后处理' : '稍后处理'}
                      </button>
                    )}
                    {onMarkSignal && (
                      <button
                        disabled={isSignalMarked}
                        onClick={() => handleMoreAction(onMarkSignal)}
                        role="menuitem"
                        type="button"
                      >
                        {isSignalMarked ? '已标记信号' : '标记为信号'}
                      </button>
                    )}
                    {onDelete && !isEditing && (
                      <button
                        className="danger"
                        onClick={() => handleMoreAction(() => setIsDeleteConfirmOpen(true))}
                        role="menuitem"
                        type="button"
                      >
                        删除
                      </button>
                    )}
                  </span>
                )}
              </span>
            )}
            {isLinkCopied && (
              <span className="message-copy-status" role="status">
                已复制消息链接
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
