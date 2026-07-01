import {
  useEffect,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type ReactNode,
} from 'react';
import {
  Bookmark,
  CirclePause,
  Clock3,
  ExternalLink,
  FileText,
  MessageSquareText,
  MoreHorizontal,
  SmilePlus,
  Sparkles,
} from 'lucide-react';

import type { AgentOutputEvaluationPayload } from './AgentOutputCard';
import { AgentOutputCard, type AgentOutputCardActionSuggestion } from './AgentOutputCard';
import { Badge } from './commonUi';
import {
  formatChannelMessageRichTextBody,
  isChannelMessageRichTextBody,
  sanitizeChannelMessageRichTextHtml,
  stripChannelMessageHtmlToText,
} from './channelMessageRichTextModel';
import type { ChannelMessageBlockLinkPreview } from './channelMessageArtifactPreviewModel';
import {
  ChannelMessageHumanInputActions,
  type ChannelMessageHumanInputSubmission,
  type ChannelMessageHumanInputSubmissionResult,
} from './ChannelMessageHumanInputActions';
import type { ChannelMember, ChannelMessage, ChannelWorkflowStepButton } from '../domain/types';

const channelMessageReactionOptions = [
  { aliases: ['like', 'thumbs up'], category: '常用', emoji: '👍', key: 'like', label: '赞' },
  { aliases: ['seen', 'watch'], category: '常用', emoji: '👀', key: 'eyes', label: '已看' },
  { aliases: ['agree', 'yes'], category: '工作', emoji: '✅', key: 'agree', label: '同意' },
  { aliases: ['question', 'help'], category: '工作', emoji: '❓', key: 'question', label: '疑问' },
  { aliases: ['idea', 'lightbulb'], category: '工作', emoji: '💡', key: 'idea', label: '好点子' },
  { aliases: ['risk', 'warning'], category: '工作', emoji: '⚠️', key: 'risk', label: '风险' },
  { aliases: ['celebrate', 'party'], ariaLabel: '庆祝 🎉', category: '庆祝', emoji: '🎉', key: '🎉', label: '庆祝' },
  { aliases: ['clap', 'applause'], ariaLabel: '鼓掌 👏', category: '庆祝', emoji: '👏', key: '👏', label: '鼓掌' },
  { aliases: ['rocket', 'launch'], ariaLabel: '推进 🚀', category: '庆祝', emoji: '🚀', key: '🚀', label: '推进' },
  { aliases: ['pin'], ariaLabel: '标记 📌', category: '常用', emoji: '📌', key: '📌', label: '标记' },
];

const channelMessageReactionCategories = ['全部', '常用', '工作', '庆祝'];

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
  if (isChannelMessageRichTextBody(content)) {
    return (
      <div
        className="message-rich-content"
        dangerouslySetInnerHTML={{ __html: formatChannelMessageRichTextBody(content) }}
      />
    );
  }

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

const getWorkflowActionHref = (action: ChannelWorkflowStepButton) => {
  const candidate = (action.href ?? (action.kind === 'external_link' ? action.value : '')).trim();

  if (!candidate) {
    return undefined;
  }

  return /^https?:\/\//i.test(candidate) || candidate.startsWith('/') ? candidate : undefined;
};

const getWorkflowActionClassName = (action: ChannelWorkflowStepButton) =>
  [
    'message-workflow-action',
    `message-workflow-action-${action.kind ?? 'workflow_action'}`,
    `message-workflow-action-${action.variant ?? 'secondary'}`,
  ].join(' ');

const hasAgentHubExecutionSourceRef = (message: ChannelMessage) =>
  (message.sourceRefs ?? []).some(
    (sourceRef) => sourceRef.startsWith('agenthub:execution:') || sourceRef.startsWith('agenthub-execution:'),
  );

const createAgentOutputWorkflowActionId = (action: ChannelWorkflowStepButton) =>
  `workflow-action:${action.value || action.label}`;

const getAgentOutputWorkflowActionRiskLevel = (
  action: ChannelWorkflowStepButton,
): AgentOutputCardActionSuggestion['riskLevel'] => {
  if (action.variant === 'danger') {
    return 'L2';
  }

  if (action.kind === 'external_link') {
    return 'L1';
  }

  return 'L0';
};

export interface ChannelMessageAgentHubShortcutResult {
  executionId?: string;
  receiptId?: string;
  statusLabel?: string;
}

export function ChannelMessageBubble({
  currentActorId,
  isLinkCopied = false,
  isLinkedMessage = false,
  isExperimentItemCreated = false,
  experimentListLinkCount = 0,
  isMarkedForLater = false,
  isSaved = false,
  isSignalMarked = false,
  isThreadFollowed = false,
  isThreadUnread = false,
  blockLinkPreviews = [],
  message,
  mentionedMembers = [],
  onCreateDiscussion,
  onCreateCanvasBlock,
  onCreateExperimentListItem,
  onCreateThread,
  onCopyLink,
  onDelete,
  onEdit,
  onEvaluateAgentOutput,
  onMarkSignal,
  onOpenSummary,
  onOpenBlockLinkPreview,
  onPin,
  onRecommendAgent,
  onReply,
  onSubmitHumanInput,
  onSuggestAgentImprovement,
  onTriggerAgentHubMessageShortcut,
  onToggleLater,
  onVotePoll,
  onToggleReaction,
  onToggleSaved,
  onToggleThreadFollow,
  threadFollowerCount,
  onOpenThreadSummary,
  threadPreviewReplies = [],
  threadReplyCount = 0,
}: {
  currentActorId?: string;
  isLinkCopied?: boolean;
  isLinkedMessage?: boolean;
  isExperimentItemCreated?: boolean;
  experimentListLinkCount?: number;
  isMarkedForLater?: boolean;
  isSaved?: boolean;
  isSignalMarked?: boolean;
  isThreadFollowed?: boolean;
  isThreadUnread?: boolean;
  blockLinkPreviews?: ChannelMessageBlockLinkPreview[];
  message: ChannelMessage;
  mentionedMembers?: ChannelMember[];
  onCreateDiscussion?: () => void;
  onCreateCanvasBlock?: () => void;
  onCreateExperimentListItem?: () => void;
  onCreateThread?: () => void;
  onCopyLink?: () => void;
  onDelete?: () => void;
  onEdit?: (content: string) => void;
  onEvaluateAgentOutput?: (payload: AgentOutputEvaluationPayload) => void;
  onMarkSignal?: () => void;
  onOpenSummary: () => void;
  onOpenBlockLinkPreview?: (preview: ChannelMessageBlockLinkPreview) => void;
  onPin?: () => void;
  onRecommendAgent?: (agentId: string) => void;
  onReply?: () => void;
  onSubmitHumanInput?: (
    submission: ChannelMessageHumanInputSubmission,
  ) => Promise<ChannelMessageHumanInputSubmissionResult | void> | ChannelMessageHumanInputSubmissionResult | void;
  onSuggestAgentImprovement?: (payload: { outputId: string; summary: string }) => void;
  onTriggerAgentHubMessageShortcut?: (
    prompt?: string,
  ) => Promise<ChannelMessageAgentHubShortcutResult | void> | ChannelMessageAgentHubShortcutResult | void;
  onToggleLater?: () => void;
  onVotePoll?: (optionId: string) => void;
  onToggleReaction?: (reactionKey: string) => void;
  onToggleSaved?: () => void;
  onToggleThreadFollow?: () => void;
  onOpenThreadSummary?: () => void;
  threadFollowerCount?: number;
  threadPreviewReplies?: ChannelMessage[];
  threadReplyCount?: number;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.content);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isAgentShortcutDialogOpen, setIsAgentShortcutDialogOpen] = useState(false);
  const [isAgentShortcutSubmitting, setIsAgentShortcutSubmitting] = useState(false);
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
  const [isReactionPickerOpen, setIsReactionPickerOpen] = useState(false);
  const [isSlackMoreActionsOpen, setIsSlackMoreActionsOpen] = useState(false);
  const [isSlackReactionPickerOpen, setIsSlackReactionPickerOpen] = useState(false);
  const [isThreadPreviewOpen, setIsThreadPreviewOpen] = useState(false);
  const [reactionCategory, setReactionCategory] = useState('全部');
  const [reactionSearchQuery, setReactionSearchQuery] = useState('');
  const [agentShortcutPrompt, setAgentShortcutPrompt] = useState('请基于这条消息给出分析和下一步建议。');
  const [agentShortcutReceipt, setAgentShortcutReceipt] = useState<ChannelMessageAgentHubShortcutResult | undefined>();
  const [agentShortcutError, setAgentShortcutError] = useState('');
  const [slackToolbarStatus, setSlackToolbarStatus] = useState('');
  const messageRef = useRef<HTMLElement | null>(null);
  const editFormRef = useRef<HTMLFormElement | null>(null);
  const editInputRef = useRef<HTMLDivElement | null>(null);
  const reactionButtonRef = useRef<HTMLButtonElement | null>(null);
  const moreActionsButtonRef = useRef<HTMLButtonElement | null>(null);
  const slackReactionButtonRef = useRef<HTMLButtonElement | null>(null);
  const slackMoreActionsButtonRef = useRef<HTMLButtonElement | null>(null);
  const createdAt = new Date(message.createdAt);
  const timeLabel = createdAt.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const messageAccessibleText = stripChannelMessageHtmlToText(message.content) || message.content;
  const canOpenSummary = message.kind === 'summary_card' || message.kind === 'ai_insight';
  const isAgentOutputMessage = message.kind === 'ai_insight';
  const normalizedEditDraft = formatChannelMessageRichTextBody(editDraft);
  const normalizedMessageContent = formatChannelMessageRichTextBody(message.content);
  const editDraftText = stripChannelMessageHtmlToText(normalizedEditDraft);
  const currentPollVoteOptionId = message.poll?.options.find((option) =>
    currentActorId ? option.voterIds.includes(currentActorId) : false,
  )?.id;
  const reactionsByKey = new Map((message.reactionSummary ?? []).map((reaction) => [reaction.key, reaction]));
  const likeReactionCount = reactionsByKey.get('like')?.userIds.length ?? 0;
  const normalizedReactionSearchQuery = reactionSearchQuery.trim().toLowerCase();
  const filteredReactionOptions = channelMessageReactionOptions.filter((reaction) => {
    const matchesCategory = reactionCategory === '全部' || reaction.category === reactionCategory;
    const matchesQuery =
      !normalizedReactionSearchQuery ||
      [reaction.label, reaction.emoji, reaction.key, ...reaction.aliases]
        .join(' ')
        .toLowerCase()
        .includes(normalizedReactionSearchQuery);

    return matchesCategory && matchesQuery;
  });
  const visibleNonLikeReactions = (message.reactionSummary ?? [])
    .filter((reaction) => reaction.key !== 'like' && reaction.userIds.length > 0)
    .map((reaction) => ({
      key: reaction.key,
      label: reaction.label,
      count: reaction.userIds.length,
    }));
  const canSaveEdit = editDraftText.trim().length > 0 && normalizedEditDraft !== normalizedMessageContent;
  const workflowActions = message.workflowActions ?? [];
  const humanWorkflowAction = workflowActions.find((action) => action.kind === 'human_input');
  const agentOutputWorkflowActions = isAgentOutputMessage
    ? workflowActions.filter((action) => action.kind !== 'human_input')
    : [];
  const visibleWorkflowActions = isAgentOutputMessage
    ? workflowActions.filter((action) => action.kind === 'human_input' || Boolean(getWorkflowActionHref(action)))
    : workflowActions;
  const canFollowUpAgentHubReply = Boolean(onReply) && hasAgentHubExecutionSourceRef(message);
  const hasThread = typeof threadFollowerCount === 'number';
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
    Boolean(onTriggerAgentHubMessageShortcut) ||
    Boolean(onReply) ||
    Boolean(onToggleReaction) ||
    hasSecondaryActions;
  const agentOutputSourceRefs = [
    ...new Set([
      `channel:${message.channelId}`,
      `channel-message:${message.id}`,
      ...(message.sourceRefs ?? []),
    ]),
  ];
  const channelAgentId = `channel-agent-${message.authorId}`;
  const visibleThreadPreviewReplies = threadPreviewReplies.slice(-2);
  const experimentListActionLabel = isExperimentItemCreated
    ? '已加入全部 List'
    : experimentListLinkCount > 0
      ? `已加入 ${experimentListLinkCount} 个 List`
      : '加入 List';
  const quickReactionTooltip = '添加赞';
  const reactionPickerTooltip = '添加反应';
  const replyTooltip = onCreateThread ? '在线程中回复' : '引用回复';
  const savedTooltip = isSaved ? '取消收藏' : '收藏';
  const laterTooltip = isMarkedForLater ? '取消稍后处理' : '稍后处理';
  const askAgentTooltip = 'Ask Agent';
  const moreTooltip = '更多操作';
  const agentOutputWorkflowActionSuggestions: AgentOutputCardActionSuggestion[] = agentOutputWorkflowActions.map(
    (action) => ({
      description: action.description ?? action.label,
      id: createAgentOutputWorkflowActionId(action),
      label: action.label,
      riskLevel: getAgentOutputWorkflowActionRiskLevel(action),
      status: 'pending_confirmation',
    }),
  );
  const localAgentOutputActionSuggestions: AgentOutputCardActionSuggestion[] = [
    onCreateDiscussion &&
    !agentOutputWorkflowActions.some(
      (action) => action.value === 'signalhub:create_discussion' || action.label === '创建讨论',
    )
      ? {
          description: '把这条 Agent 输出转成可跟进的频道讨论。',
          id: 'create-discussion',
          label: '创建讨论',
          riskLevel: 'L1',
          status: 'pending_confirmation',
        }
      : undefined,
    onCreateCanvasBlock &&
    !agentOutputWorkflowActions.some(
      (action) => action.value === 'signalhub:write_canvas_block' || action.label === '写入文档',
    )
      ? {
          description: '把这条 Agent 输出写入频道文档，供人工继续编辑确认。',
          id: 'write-document',
          label: '写入文档',
          riskLevel: 'L1',
          status: 'pending_confirmation',
        }
      : undefined,
    onCreateThread &&
    !agentOutputWorkflowActions.some(
      (action) => action.value === 'signalhub:create_thread' || action.label === '创建线程' || action.label === '打开线程',
    )
      ? {
          description: '围绕这条 Agent 输出开启线程，沉淀后续追问和补充证据。',
          id: 'create-thread',
          label: hasThread ? '打开线程' : '创建线程',
          riskLevel: 'L0',
          status: 'pending_confirmation',
        }
      : undefined,
    onCreateExperimentListItem &&
    !agentOutputWorkflowActions.some(
      (action) => action.value === 'signalhub:create_list_item' || action.label === experimentListActionLabel,
    )
      ? {
          description: '把这条 Agent 输出转成 List 条目，进入后续跟踪。',
          id: 'create-list-item',
          label: experimentListActionLabel,
          riskLevel: 'L1',
          status: isExperimentItemCreated ? 'confirmed' : 'pending_confirmation',
        }
      : undefined,
  ].filter((action): action is AgentOutputCardActionSuggestion => Boolean(action));
  const agentOutputActionSuggestions: AgentOutputCardActionSuggestion[] = [
    ...agentOutputWorkflowActionSuggestions,
    ...localAgentOutputActionSuggestions,
  ];

  const renderPoll = () => {
    if (!message.poll) {
      return null;
    }

    const totalVotes = message.poll.options.reduce((sum, option) => sum + option.voterIds.length, 0);

    return (
      <div className="message-poll" role="radiogroup" aria-label={message.poll.title}>
        <div className="message-poll-heading">
          <strong>{message.poll.title}</strong>
          <span>{totalVotes} 票</span>
        </div>
        <div className="message-poll-options">
          {message.poll.options.map((option) => {
            const voteCount = option.voterIds.length;

            return (
              <label className="message-poll-option" key={option.id}>
                <input
                  aria-label={`${option.label}，${voteCount} 票`}
                  checked={currentPollVoteOptionId === option.id}
                  disabled={!onVotePoll}
                  name={message.poll?.id}
                  onChange={() => onVotePoll?.(option.id)}
                  type="radio"
                />
                <span>{option.label}</span>
                <strong>{voteCount} 票</strong>
              </label>
            );
          })}
        </div>
      </div>
    );
  };

  const handleSlackToolbarAction = (status: string, action?: () => void) => {
    action?.();
    setSlackToolbarStatus(status);
  };
  const handleSlackToolbarMenuAction = (status: string, action?: () => void) => {
    handleSlackToolbarAction(status, action);
    setIsSlackMoreActionsOpen(false);
  };
  const handleSlackToggleSaved = () => {
    handleSlackToolbarAction(isSaved ? '已取消收藏' : '已收藏消息', onToggleSaved);
  };
  const handleSlackToggleLater = () => {
    handleSlackToolbarAction(isMarkedForLater ? '已取消稍后处理' : '已标记稍后处理', onToggleLater);
  };
  const handleSlackReply = () => {
    if (onCreateThread) {
      handleSlackToolbarAction('已打开线程', onCreateThread);
      return;
    }

    handleSlackToolbarAction('已引用消息', onReply);
  };
  const handleSlackQuickReaction = () => {
    handleSlackToolbarAction('已添加反应', () => onToggleReaction?.('like'));
  };
  const handleOpenAgentShortcutDialog = () => {
    setIsAgentShortcutDialogOpen(true);
    setAgentShortcutError('');
    setIsMoreActionsOpen(false);
    setIsReactionPickerOpen(false);
    setIsSlackMoreActionsOpen(false);
    setIsSlackReactionPickerOpen(false);
  };
  const handleAgentShortcutSubmit = async () => {
    if (!onTriggerAgentHubMessageShortcut || isAgentShortcutSubmitting) {
      return;
    }

    const prompt = agentShortcutPrompt.trim();
    setIsAgentShortcutSubmitting(true);
    setAgentShortcutError('');

    try {
      const result = await onTriggerAgentHubMessageShortcut(prompt || undefined);
      setAgentShortcutReceipt(result ?? { statusLabel: 'AgentHub 已接收' });
      setIsAgentShortcutDialogOpen(false);
    } catch {
      setAgentShortcutError('AgentHub 触发失败');
    } finally {
      setIsAgentShortcutSubmitting(false);
    }
  };
  const handleAgentOutputAction = (actionId: string) => {
    if (actionId.startsWith('workflow-action:')) {
      const workflowAction = agentOutputWorkflowActions.find(
        (action) => createAgentOutputWorkflowActionId(action) === actionId,
      );

      if (!workflowAction) {
        return;
      }

      if (workflowAction.value === 'signalhub:create_discussion' || workflowAction.label === '创建讨论') {
        onCreateDiscussion?.();
        setSlackToolbarStatus(`已选择动作：${workflowAction.label}`);
        return;
      }

      if (workflowAction.value === 'signalhub:write_canvas_block' || workflowAction.label === '写入文档') {
        onCreateCanvasBlock?.();
        setSlackToolbarStatus(`已选择动作：${workflowAction.label}`);
        return;
      }

      if (
        workflowAction.value === 'signalhub:create_thread' ||
        workflowAction.label === '创建线程' ||
        workflowAction.label === '打开线程'
      ) {
        onCreateThread?.();
        setSlackToolbarStatus(`已选择动作：${workflowAction.label}`);
        return;
      }

      if (workflowAction.value === 'signalhub:create_list_item' || workflowAction.label === experimentListActionLabel) {
        onCreateExperimentListItem?.();
        setSlackToolbarStatus(`已选择动作：${workflowAction.label}`);
        return;
      }

      setSlackToolbarStatus(`已选择动作：${workflowAction.label}`);
      return;
    }

    if (actionId === 'create-discussion') {
      onCreateDiscussion?.();
      return;
    }

    if (actionId === 'write-document') {
      onCreateCanvasBlock?.();
      return;
    }

    if (actionId === 'create-thread') {
      onCreateThread?.();
      return;
    }

    if (actionId === 'create-list-item') {
      onCreateExperimentListItem?.();
    }
  };
  const handleEvaluateAgentOutput = (payload: AgentOutputEvaluationPayload) => {
    onEvaluateAgentOutput?.(payload);
    setSlackToolbarStatus('Agent 反馈已记录');
  };
  const handleRecommendAgent = (agentId: string) => {
    onRecommendAgent?.(agentId);
    setSlackToolbarStatus('Agent 推荐已记录');
  };
  const handleSuggestAgentImprovement = (payload: { outputId: string; summary: string }) => {
    onSuggestAgentImprovement?.(payload);
    setSlackToolbarStatus('Agent 改进建议已记录');
  };
  const handleReactionSelect = (
    reaction: (typeof channelMessageReactionOptions)[number],
    onClose: () => void,
    shouldUpdateToolbarStatus: boolean,
  ) => {
    onToggleReaction?.(reaction.key);
    if (shouldUpdateToolbarStatus) {
      setSlackToolbarStatus(`已切换${reaction.label}反应`);
    }
    onClose();
  };
  const renderReactionMenu = (className: string, onClose: () => void, shouldUpdateToolbarStatus: boolean) => (
    <span className={className} role="menu" aria-label={`消息反应：${messageAccessibleText}`}>
      <label className="message-reaction-search">
        <span>搜索</span>
        <input
          aria-label="搜索消息表情反应"
          onChange={(event) => setReactionSearchQuery(event.target.value)}
          placeholder="搜索表情或含义"
          type="search"
          value={reactionSearchQuery}
        />
      </label>
      <span className="message-reaction-categories" role="group" aria-label="消息表情分类">
        {channelMessageReactionCategories.map((category) => (
          <button
            aria-pressed={reactionCategory === category}
            className={reactionCategory === category ? 'active' : undefined}
            key={category}
            onClick={() => setReactionCategory(category)}
            type="button"
          >
            {category}
          </button>
        ))}
      </span>
      <span className="message-reaction-results">
        {filteredReactionOptions.map((reaction) => (
          <button
            aria-label={reaction.ariaLabel ?? reaction.label}
            className={reactionsByKey.has(reaction.key) ? 'active' : undefined}
            key={reaction.key}
            onClick={() => handleReactionSelect(reaction, onClose, shouldUpdateToolbarStatus)}
            role="menuitem"
            type="button"
          >
            <span aria-hidden="true">{reaction.emoji}</span>
            <strong>{reaction.label}</strong>
          </button>
        ))}
        {filteredReactionOptions.length === 0 && <em>没有匹配的表情</em>}
      </span>
    </span>
  );

  useEffect(() => {
    if (!isMoreActionsOpen && !isReactionPickerOpen && !isSlackMoreActionsOpen && !isSlackReactionPickerOpen) {
      return undefined;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;

      if (!(target instanceof Node) || messageRef.current?.contains(target)) {
        return;
      }

      setIsMoreActionsOpen(false);
      setIsReactionPickerOpen(false);
      setIsSlackMoreActionsOpen(false);
      setIsSlackReactionPickerOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);

    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isMoreActionsOpen, isReactionPickerOpen, isSlackMoreActionsOpen, isSlackReactionPickerOpen]);

  useEffect(() => {
    if (!isMoreActionsOpen && !isReactionPickerOpen && !isSlackMoreActionsOpen && !isSlackReactionPickerOpen) {
      return undefined;
    }

    const getMenuItems = () =>
      Array.from(
        messageRef.current?.querySelectorAll<HTMLButtonElement>('[role="menu"] [role="menuitem"]:not(:disabled)') ?? [],
      );

    const focusOpenMenuTrigger = () => {
      if (isSlackMoreActionsOpen) {
        slackMoreActionsButtonRef.current?.focus();
        return;
      }

      if (isSlackReactionPickerOpen) {
        slackReactionButtonRef.current?.focus();
        return;
      }

      if (isMoreActionsOpen) {
        moreActionsButtonRef.current?.focus();
        return;
      }

      if (isReactionPickerOpen) {
        reactionButtonRef.current?.focus();
      }
    };

    const closeOpenMenus = () => {
      setIsMoreActionsOpen(false);
      setIsReactionPickerOpen(false);
      setIsSlackMoreActionsOpen(false);
      setIsSlackReactionPickerOpen(false);
      focusOpenMenuTrigger();
    };

    const isEditableTarget = (target: EventTarget | null) =>
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable);

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (!(target instanceof Node) || !messageRef.current?.contains(target)) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        closeOpenMenus();
        return;
      }

      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        return;
      }

      if (isEditableTarget(target)) {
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
  }, [isMoreActionsOpen, isReactionPickerOpen, isSlackMoreActionsOpen, isSlackReactionPickerOpen]);

  useEffect(() => {
    if (!isEditing || !editInputRef.current) {
      return;
    }

    const nextDraft = formatChannelMessageRichTextBody(message.content);
    editInputRef.current.innerHTML = nextDraft;
    setEditDraft((currentDraft) => (currentDraft === nextDraft ? currentDraft : nextDraft));
  }, [isEditing, message.content]);

  const handleThreadPreviewBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
      return;
    }

    setIsThreadPreviewOpen(false);
  };

  return (
    <article
      aria-label={`频道消息：${messageAccessibleText}`}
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
        {hasActions && (
          <div className="message-slack-toolbar" role="toolbar" aria-label={`Slack 式消息工具：${messageAccessibleText}`}>
            {onToggleReaction && (
              <>
                <button
                  aria-label="快速添加赞反应"
                  className="message-toolbar-icon-button"
                  data-tooltip={quickReactionTooltip}
                  onClick={handleSlackQuickReaction}
                  title={quickReactionTooltip}
                  type="button"
                >
                  <SmilePlus size={14} aria-hidden="true" />
                </button>
                <span className="message-reaction-picker">
                  <button
                    aria-expanded={isSlackReactionPickerOpen}
                    aria-label="打开消息表情反应"
                    className={`message-toolbar-icon-button${isSlackReactionPickerOpen ? ' active' : ''}`}
                    data-tooltip={reactionPickerTooltip}
                    onClick={() => {
                      setIsSlackReactionPickerOpen(!isSlackReactionPickerOpen);
                      setIsMoreActionsOpen(false);
                      setIsReactionPickerOpen(false);
                      setIsSlackMoreActionsOpen(false);
                    }}
                    ref={slackReactionButtonRef}
                    title={reactionPickerTooltip}
                    type="button"
                  >
                    <Sparkles size={14} aria-hidden="true" />
                  </button>
                  {isSlackReactionPickerOpen && (
                    renderReactionMenu(
                      'message-reaction-menu slack-toolbar-menu slack-toolbar-popover-surface',
                      () => setIsSlackReactionPickerOpen(false),
                      true,
                    )
                  )}
                </span>
              </>
            )}
            {(onCreateThread || onReply) && (
              <button
                aria-label={onCreateThread ? '在线程中回复' : '引用回复'}
                className="message-toolbar-icon-button"
                data-tooltip={replyTooltip}
                onClick={handleSlackReply}
                title={replyTooltip}
                type="button"
              >
                <MessageSquareText size={14} aria-hidden="true" />
              </button>
            )}
            {onTriggerAgentHubMessageShortcut && (
              <button
                aria-label="Ask Agent 分析此消息"
                className="message-toolbar-icon-button"
                data-tooltip={askAgentTooltip}
                onClick={handleOpenAgentShortcutDialog}
                title={askAgentTooltip}
                type="button"
              >
                <Sparkles size={14} aria-hidden="true" />
              </button>
            )}
            {onToggleSaved && (
              <button
                aria-label={isSaved ? '取消收藏消息' : '收藏消息'}
                className={`message-toolbar-icon-button${isSaved ? ' active' : ''}`}
                data-tooltip={savedTooltip}
                onClick={handleSlackToggleSaved}
                title={savedTooltip}
                type="button"
              >
                <Bookmark size={14} aria-hidden="true" />
              </button>
            )}
            {onToggleLater && (
              <button
                aria-label={isMarkedForLater ? '取消稍后处理消息' : '稍后处理消息'}
                className={`message-toolbar-icon-button${isMarkedForLater ? ' active' : ''}`}
                data-tooltip={laterTooltip}
                onClick={handleSlackToggleLater}
                title={laterTooltip}
                type="button"
              >
                <Clock3 size={14} aria-hidden="true" />
              </button>
            )}
            {hasSecondaryActions && (
              <span className="message-more-actions">
                <button
                  aria-expanded={isSlackMoreActionsOpen}
                  aria-label="打开消息更多操作"
                  className={`message-toolbar-icon-button${isSlackMoreActionsOpen ? ' active' : ''}`}
                  data-tooltip={moreTooltip}
                  onClick={() => {
                    setIsSlackMoreActionsOpen(!isSlackMoreActionsOpen);
                    setIsMoreActionsOpen(false);
                    setIsReactionPickerOpen(false);
                    setIsSlackReactionPickerOpen(false);
                  }}
                  ref={slackMoreActionsButtonRef}
                  title={moreTooltip}
                  type="button"
                >
                  <MoreHorizontal size={14} aria-hidden="true" />
                </button>
	                {isSlackMoreActionsOpen && (
	                  <span
	                    aria-label={`消息更多操作：${messageAccessibleText}`}
	                    className="message-more-menu slack-toolbar-menu slack-toolbar-popover-surface"
	                    role="menu"
	                  >
	                    {canOpenSummary && (
	                      <button onClick={() => handleSlackToolbarMenuAction('已打开每日洞察', onOpenSummary)} role="menuitem" type="button">
	                        打开每日洞察
	                      </button>
	                    )}
	                    {onCreateDiscussion && (
	                      <button onClick={() => handleSlackToolbarMenuAction('已创建讨论', onCreateDiscussion)} role="menuitem" type="button">
	                        创建讨论
	                      </button>
	                    )}
	                    {onReply && (
	                      <button onClick={() => handleSlackToolbarMenuAction('已引用消息', onReply)} role="menuitem" type="button">
	                        引用
	                      </button>
	                    )}
	                    {onCreateCanvasBlock && (
	                      <button onClick={() => handleSlackToolbarMenuAction('已写入文档', onCreateCanvasBlock)} role="menuitem" type="button">
	                        写入文档
	                      </button>
	                    )}
	                    {onCreateExperimentListItem && (
	                      <button
	                        disabled={isExperimentItemCreated}
	                        onClick={() =>
	                          handleSlackToolbarMenuAction(
	                            isExperimentItemCreated ? '已加入全部 List' : '已加入 List',
	                            onCreateExperimentListItem,
	                          )
	                        }
	                        role="menuitem"
	                        type="button"
	                      >
	                        {experimentListActionLabel}
	                      </button>
	                    )}
	                    {onPin && (
	                      <button onClick={() => handleSlackToolbarMenuAction('已置顶消息', onPin)} role="menuitem" type="button">
	                        置顶
	                      </button>
                    )}
                    {onCopyLink && (
                      <button onClick={() => handleSlackToolbarMenuAction('已复制消息链接', onCopyLink)} role="menuitem" type="button">
                        复制链接
                      </button>
                    )}
                    {onEdit && !isEditing && (
                      <button
                        onClick={() =>
                          handleSlackToolbarMenuAction('正在编辑消息', () => {
                            setEditDraft(formatChannelMessageRichTextBody(message.content));
                            setIsEditing(true);
                            requestAnimationFrame(() => editInputRef.current?.focus());
                          })
                        }
                        role="menuitem"
                        type="button"
                      >
                        编辑
                      </button>
                    )}
                    {onToggleSaved && (
                      <button onClick={() => handleSlackToolbarMenuAction(isSaved ? '已取消收藏' : '已收藏消息', onToggleSaved)} role="menuitem" type="button">
                        {isSaved ? '取消收藏' : '收藏'}
                      </button>
                    )}
                    {onToggleLater && (
                      <button onClick={() => handleSlackToolbarMenuAction(isMarkedForLater ? '已取消稍后处理' : '已标记稍后处理', onToggleLater)} role="menuitem" type="button">
                        {isMarkedForLater ? '取消稍后处理' : '稍后处理'}
                      </button>
                    )}
                    {onMarkSignal && (
                      <button
                        disabled={isSignalMarked}
                        onClick={() => handleSlackToolbarMenuAction(isSignalMarked ? '已标记信号' : '已标记为信号', onMarkSignal)}
                        role="menuitem"
                        type="button"
                      >
                        {isSignalMarked ? '已标记信号' : '标记为信号'}
                      </button>
                    )}
                    {onDelete && !isEditing && (
                      <button
                        className="danger"
                        onClick={() => handleSlackToolbarMenuAction('请确认删除消息', () => setIsDeleteConfirmOpen(true))}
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
          </div>
        )}
        {isAgentShortcutDialogOpen && (
          <div className="message-agenthub-shortcut-dialog" role="dialog" aria-label="Ask Agent" aria-modal="true">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void handleAgentShortcutSubmit();
              }}
            >
              <label>
                <span>补充指令</span>
                <textarea
                  aria-label="补充指令"
                  onChange={(event) => setAgentShortcutPrompt(event.target.value)}
                  rows={3}
                  value={agentShortcutPrompt}
                />
              </label>
              {agentShortcutError && <small role="alert">{agentShortcutError}</small>}
              <div className="message-agenthub-shortcut-actions" role="group" aria-label="Ask Agent 操作">
                <button className="primary-action compact-action" disabled={isAgentShortcutSubmitting} type="submit">
                  {isAgentShortcutSubmitting ? '提交中' : '提交给 AgentHub'}
                </button>
                <button
                  className="ghost-action compact-action"
                  disabled={isAgentShortcutSubmitting}
                  onClick={() => setIsAgentShortcutDialogOpen(false)}
                  type="button"
                >
                  取消
                </button>
              </div>
            </form>
          </div>
        )}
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
          <form
            aria-label="Slack 式消息编辑器"
            className="message-edit-panel"
            onSubmit={(event) => {
              event.preventDefault();
              if (!canSaveEdit) {
                return;
              }

              onEdit?.(normalizedEditDraft);
              setIsEditing(false);
            }}
            ref={editFormRef}
          >
            <div
              aria-label={`编辑消息：${messageAccessibleText}`}
              aria-multiline="true"
              className="message-edit-rich-input"
              contentEditable
              data-placeholder="编辑消息"
              onInput={(event) => {
                const nextDraft = sanitizeChannelMessageRichTextHtml(event.currentTarget.innerHTML);
                if (nextDraft !== event.currentTarget.innerHTML) {
                  event.currentTarget.innerHTML = nextDraft;
                }
                setEditDraft(nextDraft);
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || !event.ctrlKey) {
                  return;
                }

                event.preventDefault();
                const editForm = editFormRef.current;
                if (!editForm) {
                  return;
                }

                if (typeof editForm.requestSubmit === 'function') {
                  editForm.requestSubmit();
                  return;
                }

                editForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
              }}
              ref={editInputRef}
              role="textbox"
              suppressContentEditableWarning
            />
            <div className="message-edit-actions message-edit-footer-actions" role="group" aria-label="消息编辑操作">
              <button
                className="primary-action compact-action"
                disabled={!canSaveEdit}
                type="submit"
              >
                保存编辑
              </button>
              <button
                className="ghost-action compact-action"
                onClick={() => {
                  setEditDraft(formatChannelMessageRichTextBody(message.content));
                  setIsEditing(false);
                }}
                type="button"
              >
                取消编辑
              </button>
            </div>
          </form>
        ) : isAgentOutputMessage ? (
          <AgentOutputCard
            actionSuggestions={agentOutputActionSuggestions}
            agent={{
              id: channelAgentId,
              capabilities: ['频道洞察输出', message.authorRole],
              dataAccessLevel: 'read_permitted',
              description: '基于频道消息、上下文和记忆生成可审阅洞察。',
              maintainerId: 'signalhub-channel-agent',
              name: message.authorName,
              permissionScope: agentOutputSourceRefs,
              source: 'internal',
              status: 'active',
              supportedActions: ['create_discussion', 'write_document', 'create_thread', 'create_list_item'],
              supportedContextTypes: ['channel_messages', 'agent_memory', 'source_refs'],
              supportedOutputTypes: ['channel_insight'],
              version: 'signalhub-local',
            }}
            confirmationState="pending_human_confirmation"
            contextUsed={[`频道：${message.channelId}`, `类型：${message.kind}`, `角色：${message.authorRole}`]}
            output={{
              content: stripChannelMessageHtmlToText(message.content) || message.content,
              id: message.id,
              title: `${message.authorName} · ${message.id}`,
            }}
            presentation="compact"
            sourceRefs={agentOutputSourceRefs}
            statusMessage={slackToolbarStatus}
            onConfirmAction={handleAgentOutputAction}
            onEvaluate={handleEvaluateAgentOutput}
            onRecommend={handleRecommendAgent}
            onSuggestImprovement={handleSuggestAgentImprovement}
          />
        ) : (
          <div className="message-content">{renderChannelMessageContent(message.content, mentionedMembers)}</div>
        )}
        {renderPoll()}
        {canFollowUpAgentHubReply && (
          <div className="message-agenthub-followup-cta" role="group" aria-label="AgentHub 回复追问">
            <button
              className="message-workflow-action message-workflow-action-secondary"
              onClick={() => handleSlackToolbarAction('已打开追问输入', onReply)}
              title="在此 AgentHub 回复下追问"
              type="button"
            >
              追问 Agent
            </button>
          </div>
        )}
        {blockLinkPreviews.length > 0 && (
          <div className="message-artifact-previews" role="list" aria-label="消息中的文档块链接">
            {blockLinkPreviews.map((preview) => (
              <span className="message-artifact-preview-item" key={preview.id} role="listitem">
                <button
                  aria-label={`打开文档块：${preview.blockTitle}`}
                  className="message-artifact-preview-card"
                  onClick={() => onOpenBlockLinkPreview?.(preview)}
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
        )}
        {visibleWorkflowActions.length > 0 && (
          <div className="message-workflow-actions" role="group" aria-label="工作流消息动作">
            {humanWorkflowAction && (
              <div className="message-workflow-hitl-status" role="status">
                <CirclePause aria-hidden="true" size={14} />
                <span>
                  <strong>{humanWorkflowAction.statusLabel ?? '等待人工确认'}</strong>
                  <small>{humanWorkflowAction.description ?? '这个 AgentHub 执行需要人工确认后继续。'}</small>
                </span>
              </div>
            )}
            {humanWorkflowAction && onSubmitHumanInput && (
              <ChannelMessageHumanInputActions
                action={humanWorkflowAction}
                message={message}
                onSubmitHumanInput={onSubmitHumanInput}
                title={humanWorkflowAction.description ?? humanWorkflowAction.label}
              />
            )}
            <div className="message-workflow-action-list">
              {visibleWorkflowActions.map((action) => {
                const href = getWorkflowActionHref(action);
                const title = action.description ?? (href ? `打开：${action.label}` : action.label);

                if (action.kind === 'human_input' && onSubmitHumanInput) {
                  return null;
                }

                if (href) {
                  return (
                    <a
                      aria-label={`打开${action.label}`}
                      className={getWorkflowActionClassName(action)}
                      href={href}
                      key={`${action.label}-${action.value}`}
                      rel="noreferrer"
                      target={href.startsWith('/') ? undefined : '_blank'}
                      title={title}
                    >
                      <span>{action.label}</span>
                      <ExternalLink aria-hidden="true" size={13} />
                    </a>
                  );
                }

                return (
                  <button
                    aria-label={action.label}
                    className={getWorkflowActionClassName(action)}
                    key={`${action.label}-${action.value}`}
                    onClick={() =>
                      setSlackToolbarStatus(
                        action.kind === 'human_input'
                          ? '此动作需要在 AgentHub 或对应治理流中确认'
                          : `已选择动作：${action.label}`,
                      )
                    }
                    title={title}
                    type="button"
                  >
                    <span>{action.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {agentShortcutReceipt && (
          <div className="message-agenthub-shortcut-receipt" role="status">
            <strong>{agentShortcutReceipt.statusLabel ?? 'AgentHub 已接收'}</strong>
            {agentShortcutReceipt.executionId && <small>{agentShortcutReceipt.executionId}</small>}
            {agentShortcutReceipt.receiptId && <small>{agentShortcutReceipt.receiptId}</small>}
          </div>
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
        {(likeReactionCount > 0 || visibleNonLikeReactions.length > 0) && (
          <div className="message-reaction-summary" role="group" aria-label="消息反应汇总">
            {likeReactionCount > 0 && (
              <button
                aria-label={`消息点赞，当前 ${likeReactionCount}`}
                className="message-reaction-action"
                onClick={() => onToggleReaction?.('like')}
                type="button"
              >
                {`赞 ${likeReactionCount}`}
              </button>
            )}
            {visibleNonLikeReactions.map((reaction) => (
              <button
                aria-label={`消息反应 ${reaction.label}，当前 ${reaction.count}`}
                className="message-reaction-action active"
                key={reaction.key}
                onClick={() => onToggleReaction?.(reaction.key)}
                type="button"
              >
                {`${reaction.label} ${reaction.count}`}
              </button>
            ))}
          </div>
        )}
        {threadReplyCount > 0 && onOpenThreadSummary && (
          <div
            className="message-thread-summary-group"
            onBlur={handleThreadPreviewBlur}
            onFocus={() => setIsThreadPreviewOpen(true)}
            onMouseEnter={() => setIsThreadPreviewOpen(true)}
            onMouseLeave={() => setIsThreadPreviewOpen(false)}
          >
            <button
              aria-describedby={visibleThreadPreviewReplies.length > 0 ? `thread-preview-${message.id}` : undefined}
              className="message-thread-summary"
              onClick={onOpenThreadSummary}
              title="打开完整线程"
              type="button"
            >
              {isThreadUnread ? `查看 ${threadReplyCount} 条线程回复，未读` : `查看 ${threadReplyCount} 条线程回复`}
            </button>
            {isThreadPreviewOpen && visibleThreadPreviewReplies.length > 0 && (
              <div
                aria-label={`线程回复预览：${messageAccessibleText}`}
                className="message-thread-preview"
                id={`thread-preview-${message.id}`}
                role="note"
              >
                <div className="message-thread-preview-header">
                  <strong>{`${threadReplyCount} 条线程回复`}</strong>
                  <span>悬浮预览，点击可打开完整线程</span>
                </div>
                <div className="message-thread-preview-list">
                  {visibleThreadPreviewReplies.map((reply) => (
                    <article className="message-thread-preview-item" key={reply.id}>
                      <div className="message-thread-preview-meta">
                        <strong>{reply.authorName}</strong>
                        <span>
                          {new Date(reply.createdAt).toLocaleTimeString('zh-CN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p>{stripChannelMessageHtmlToText(reply.content) || reply.content}</p>
                    </article>
                  ))}
                </div>
                {threadReplyCount > visibleThreadPreviewReplies.length && (
                  <span className="message-thread-preview-more">
                    {`还有 ${threadReplyCount - visibleThreadPreviewReplies.length} 条回复`}
                  </span>
                )}
              </div>
            )}
          </div>
        )}
        {hasThread && (
          <div className="message-thread-follow-row" aria-label="消息线程关注状态">
            <span>{`${threadFollowerCount} 人关注`}</span>
            {onToggleThreadFollow && (
              <button className="message-thread-follow-action" onClick={onToggleThreadFollow} type="button">
                {isThreadFollowed ? '取消关注线程' : '关注线程'}
              </button>
            )}
          </div>
        )}
        {isDeleteConfirmOpen && (
          <div className="message-delete-confirm" role="dialog" aria-label={`确认删除消息：${messageAccessibleText}`}>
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
        {slackToolbarStatus && (
          <span className="message-slack-toolbar-status" role="status">
            {slackToolbarStatus}
          </span>
        )}
        {isLinkCopied && !slackToolbarStatus && (
          <span className="message-copy-status" role="status">
            已复制消息链接
          </span>
        )}
      </div>
    </article>
  );
}
