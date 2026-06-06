import {
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
} from 'react';
import type {
  CognitiveOsBackendCommandApi,
  CognitiveOsBackendDocumentAgentDraftRequest,
} from '../domain/backendApi';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelWorkspace,
  ManagedAgentDefinition,
} from '../domain/types';
import {
  channelCanvasRoleAgentKeys,
  channelCanvasRoleAgentProfiles,
  createUiTemporalIdPart,
  formatChannelDocumentTitle,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import {
  formatChannelCanvasRichTextBody,
  sanitizeChannelCanvasRichTextHtml,
  stripChannelCanvasHtmlToText,
} from './channelCanvasRichTextModel';
import {
  getChannelCanvasVersions,
  serializeChannelCanvasVersionRef,
  type ChannelCanvasVersionSnapshot,
} from './channelCanvasVersionModel';
import {
  channelCanvasDocumentDiscussionParticipantsRefPrefix,
  channelCanvasDocumentDiscussionRefPrefix,
  createChannelCanvasDocumentDiscussionActionProposals,
  createEmptyChannelCanvasDocumentDiscussionParticipants,
  getChannelCanvasComments,
  getChannelCanvasDocumentDiscussionMessages,
  getChannelCanvasDocumentDiscussionParticipants,
  getVisibleChannelCanvasSourceRefs,
  serializeChannelCanvasCommentRef,
  serializeChannelCanvasDocumentDiscussionMessageRef,
  serializeChannelCanvasDocumentDiscussionParticipantsRef,
  type ChannelCanvasComment,
  type ChannelCanvasDocumentDiscussionActionProposal,
  type ChannelCanvasDocumentDiscussionMessage,
  type ChannelCanvasDocumentDiscussionParticipants,
} from './channelCanvasDiscussionModel';
import {
  downloadChannelCanvasDocument,
  type ChannelCanvasExportFormat,
} from './channelCanvasExportModel';
import { ChannelCanvasVersionHistoryDialog } from './ChannelCanvasVersionHistoryDialog';
import { ChannelCanvasDocumentDiscussionPanel } from './ChannelCanvasDocumentDiscussionPanel';
import { ChannelCanvasDocumentDirectory } from './ChannelCanvasDocumentDirectory';
import { ChannelCanvasDocumentTabs } from './ChannelCanvasDocumentTabs';
import { ChannelCanvasDocumentToolbar } from './ChannelCanvasDocumentToolbar';
import {
  ChannelCanvasDocumentArticle,
  ChannelCanvasDocumentHeader,
  ChannelCanvasEmptyState,
  ChannelCanvasMaximizedDocumentLayer,
} from './ChannelCanvasDocumentChrome';
import { ChannelCanvasDirectMediaFileInputs } from './ChannelCanvasDirectMediaFileInputs';
import { ChannelCanvasDocumentComments } from './ChannelCanvasDocumentComments';
import { ChannelCanvasBlockOperationToolbar } from './ChannelCanvasBlockOperationToolbar';
import { ChannelCanvasDeleteConfirmations } from './ChannelCanvasDeleteConfirmations';
import { ChannelCanvasDocumentActionConfirmation } from './ChannelCanvasDocumentActionConfirmation';
import { ChannelCanvasDocumentBlockList } from './ChannelCanvasDocumentBlockList';
import {
  ChannelCanvasAgentChatPanel,
  type ChannelCanvasAgentChatState,
} from './ChannelCanvasAgentChatPanel';
import { ChannelCanvasQuickInsert } from './ChannelCanvasQuickInsert';
import { useChannelCanvasBlockSelection } from './useChannelCanvasBlockSelection';
import { getChannelCanvasBlockInsertionOrdersBelow } from './channelCanvasBlockModel';
import { useChannelCanvasBlockCreation } from './useChannelCanvasBlockCreation';
import {
  createChannelCanvasManagedAgentActionBody,
  createChannelCanvasRoleAgentActionBody,
} from './channelCanvasAgentActionModel';

import type {
  ChannelCanvasBlockPatch,
  ChannelCanvasPatch,
  ChannelListCreateOptions,
  ChannelListItemPatch,
  ChannelListPatch,
} from './channelWorkArtifactTypes';

type ChannelCanvasDocumentDiscussionActionCandidate = {
  actionId: string;
  messageId: string;
};

type ChannelCanvasBlockClipboard = {
  blocks: ChannelCanvasBlock[];
  operation: 'copy' | 'cut';
};

export function ChannelCanvasSurface({
  documentAgentApi,
  focusCanvasId,
  managedAgents,
  workspace,
  onCreateCanvas,
  onCreateBlock,
  onCreateList,
  onCreateListItem,
  onCopyCanvas,
  onDeleteCanvas,
  onDeleteBlock,
  onFocusCanvasSettled,
  onUpdateBlock,
  onUpdateCanvas,
  onUpdateList,
  onUpdateListItem,
}: {
  documentAgentApi?: Pick<CognitiveOsBackendCommandApi, 'generateDocumentAgentDraft'>;
  focusCanvasId?: string;
  managedAgents: ManagedAgentDefinition[];
  workspace: ChannelWorkspace;
  onCreateCanvas: () => string | undefined;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateList: (options?: ChannelListCreateOptions) => string | undefined;
  onCreateListItem: (listId: string) => string | undefined;
  onCopyCanvas: (canvasId: string) => string | undefined;
  onDeleteCanvas: (canvasId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onFocusCanvasSettled?: (canvasId: string) => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
}) {
  const [activeCanvasId, setActiveCanvasId] = useState<string | undefined>(workspace.canvases[0]?.id);
  const [blockClipboard, setBlockClipboard] = useState<ChannelCanvasBlockClipboard | undefined>();
  const [deleteBlockCandidate, setDeleteBlockCandidate] = useState<ChannelCanvasBlock[] | undefined>();
  const {
    blockDragSelection,
    blockLineSelectionSegments,
    handleBlockListDragSelectPointerDown,
    handleSelectBlock,
    isBlockNativeSelectionMode,
    selectedBlockId,
    selectedBlockIds,
    selectBlockFromEditorFocus,
    selectSingleBlock,
    setBlockLineSelectionSegments,
    setSelectedBlockIds,
  } = useChannelCanvasBlockSelection();
  const [deleteCanvasCandidate, setDeleteCanvasCandidate] = useState<ChannelCanvas | undefined>();
  const [isDocumentMenuOpen, setIsDocumentMenuOpen] = useState(false);
  const [isDocumentMaximized, setIsDocumentMaximized] = useState(false);
  const [isVersionHistoryOpen, setIsVersionHistoryOpen] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<string | undefined>();
  const [compareVersionId, setCompareVersionId] = useState<string | undefined>();
  const [checkedVersionIds, setCheckedVersionIds] = useState<string[]>([]);
  const [agentChat, setAgentChat] = useState<ChannelCanvasAgentChatState | undefined>();
  const [documentDiscussionDraft, setDocumentDiscussionDraft] = useState('');
  const [isDocumentDiscussionMemberPickerOpen, setIsDocumentDiscussionMemberPickerOpen] = useState(false);
  const [isDocumentDiscussionAgentPickerOpen, setIsDocumentDiscussionAgentPickerOpen] = useState(false);
  const [documentDiscussionActionCandidate, setDocumentDiscussionActionCandidate] = useState<
    ChannelCanvasDocumentDiscussionActionCandidate | undefined
  >();
  const [documentCommentDraft, setDocumentCommentDraft] = useState('');
  const blocksByCanvasId = new Map<string, ChannelCanvasBlock[]>();
  for (const block of workspace.canvasBlocks) {
    const blocks = blocksByCanvasId.get(block.canvasId) ?? [];
    blocks.push(block);
    blocksByCanvasId.set(block.canvasId, blocks);
  }
  useEffect(() => {
    if (!focusCanvasId || !workspace.canvases.some((canvas) => canvas.id === focusCanvasId)) {
      return;
    }

    const focusTimer = window.setTimeout(() => {
      setActiveCanvasId(focusCanvasId);
      onFocusCanvasSettled?.(focusCanvasId);
    }, 0);

    return () => window.clearTimeout(focusTimer);
  }, [focusCanvasId, onFocusCanvasSettled, workspace.canvases]);
  const activeCanvas = workspace.canvases.find((canvas) => canvas.id === activeCanvasId) ?? workspace.canvases[0];
  const activeCanvasTitle = formatChannelDocumentTitle(activeCanvas?.title);
  const activeCanvasSourceRefs = activeCanvas?.sourceRefs;
  const activeCanvasComments = activeCanvas ? getChannelCanvasComments(activeCanvas.sourceRefs) : [];
  const activeCanvasVersions = activeCanvas ? getChannelCanvasVersions(activeCanvas.sourceRefs) : [];
  const selectedCanvasVersion =
    activeCanvasVersions.find((version) => version.id === selectedVersionId) ?? activeCanvasVersions.at(-1);
  const compareCanvasVersion =
    activeCanvasVersions.find((version) => version.id === compareVersionId) ??
    (compareVersionId ? selectedCanvasVersion : undefined);
  const persistedDocumentDiscussionMessages = useMemo(
    () => (activeCanvasSourceRefs ? getChannelCanvasDocumentDiscussionMessages(activeCanvasSourceRefs) : []),
    [activeCanvasSourceRefs],
  );
  const persistedDocumentDiscussionParticipants = useMemo(
    () =>
      activeCanvasSourceRefs
        ? getChannelCanvasDocumentDiscussionParticipants(activeCanvasSourceRefs)
        : createEmptyChannelCanvasDocumentDiscussionParticipants(),
    [activeCanvasSourceRefs],
  );
  const documentDiscussionManagedAgentIds = persistedDocumentDiscussionParticipants.managedAgentIds;
  const documentDiscussionMemberIds = persistedDocumentDiscussionParticipants.memberIds;
  const documentDiscussionMessages = persistedDocumentDiscussionMessages;
  const documentDiscussionRoleKeys = persistedDocumentDiscussionParticipants.roleKeys;
  const activeCanvasVisibleSourceRefs = activeCanvas ? getVisibleChannelCanvasSourceRefs(activeCanvas.sourceRefs) : [];
  const activeCanvasBlocks = activeCanvas
    ? [...(blocksByCanvasId.get(activeCanvas.id) ?? [])].sort((first, second) => first.order - second.order)
    : [];
  const activeCanvasCurrentVersion: ChannelCanvasVersionSnapshot | undefined = activeCanvas
    ? {
        blocks: activeCanvasBlocks.map((block) => ({
          body: block.body,
          kind: block.kind,
          order: block.order,
          title: block.title,
        })),
        createdAt: activeCanvas.updatedAt,
        id: `${activeCanvas.id}-current-version`,
        label: '当前版本',
        title: activeCanvas.title,
      }
    : undefined;
  const {
    closeInlineSlashCommand,
    handleCreateBlockByOption,
    handleDirectMediaFileChange,
    handleDocumentPaste,
    handleInlineSlashCommandBackToBlockTypes,
    handleInlineSlashCommandChange,
    handleInlineSlashCommandFocus,
    handleInlineSlashCommandKeyDown,
    handleInviteAgentFromSlashCommand,
    handleSlashCommandBackToBlockTypes,
    handleSlashCommandChange,
    handleSlashCommandFocus,
    handleSlashCommandKeyDown,
    inlineSlashAnchorBlockId,
    inlineSlashCommandInputRef,
    inlineSlashCommandValue,
    isInlineSlashAgentRoleMenuOpen,
    isInlineSlashCommandMenuOpen,
    isSlashAgentRoleMenuOpen,
    isSlashCommandMenuOpen,
    openInlineSlashCommandAfterBlock,
    slashCommandInputRef,
    slashCommandValue,
    visibleInlineSlashCommandOptions,
    visibleSlashCommandOptions,
  } = useChannelCanvasBlockCreation({
    activeCanvas,
    activeCanvasBlocks,
    lists: workspace.lists,
    onCreateBlock,
    onInviteAgentToDocumentDiscussion: handleInviteAgentToDocumentDiscussion,
    onUpdateBlock,
    selectSingleBlock,
  });
  const activeAgentProfile = agentChat ? channelCanvasRoleAgentProfiles[agentChat.roleKey] : undefined;
  const documentDiscussionHumanCandidates = workspace.participants.filter((member) => member.kind === 'human');
  const documentDiscussionMembers = documentDiscussionMemberIds
    .map((memberId) => documentDiscussionHumanCandidates.find((member) => member.id === memberId))
    .filter((member): member is (typeof documentDiscussionHumanCandidates)[number] => Boolean(member));
  const documentDiscussionAvailableMembers = documentDiscussionHumanCandidates.filter(
    (member) => !documentDiscussionMemberIds.includes(member.id),
  );
  const documentDiscussionAvailableAgentKeys = channelCanvasRoleAgentKeys.filter(
    (roleKey) => !documentDiscussionRoleKeys.includes(roleKey),
  );
  const activeManagedAgents = managedAgents.filter((agent) => agent.status === 'active');
  const documentDiscussionManagedAgents = documentDiscussionManagedAgentIds
    .map((agentId) => activeManagedAgents.find((agent) => agent.id === agentId))
    .filter((agent): agent is ManagedAgentDefinition => Boolean(agent));
  const documentDiscussionAvailableManagedAgents = activeManagedAgents.filter(
    (agent) => !documentDiscussionManagedAgentIds.includes(agent.id),
  );
  const activeDocumentDiscussionActionCandidateMessage = documentDiscussionMessages.find(
    (message) => message.id === documentDiscussionActionCandidate?.messageId,
  );
  const activeDocumentDiscussionActionCandidate = activeDocumentDiscussionActionCandidateMessage?.actionProposals?.find(
    (action) => action.id === documentDiscussionActionCandidate?.actionId,
  );

  useEffect(() => {
    if (!inlineSlashAnchorBlockId) {
      return;
    }

    inlineSlashCommandInputRef.current?.focus();
  }, [inlineSlashAnchorBlockId, inlineSlashCommandInputRef]);

  const agentDiscussionCollaborators: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['collaborators']> = [
    { label: '你', type: 'user' },
    ...(activeAgentProfile
      ? [
          {
            focus: activeAgentProfile.focus,
            label: activeAgentProfile.label,
            type: 'agent' as const,
          },
        ]
      : []),
  ];

  useEffect(() => {
    if (!isDocumentMenuOpen || typeof document === 'undefined') {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.slack-canvas-document-menu-shell')) {
        return;
      }
      setIsDocumentMenuOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isDocumentMenuOpen]);

  const getSelectedOperationBlocks = (targetBlock: ChannelCanvasBlock) => {
    const selectedBlockIdSet = new Set(selectedBlockIds);
    const selectedBlocks = activeCanvasBlocks.filter((block) => selectedBlockIdSet.has(block.id));

    return selectedBlockIdSet.has(targetBlock.id) && selectedBlocks.length > 0 ? selectedBlocks : [targetBlock];
  };

  const persistDocumentDiscussionState = ({
    managedAgentIds = documentDiscussionManagedAgentIds,
    memberIds = documentDiscussionMemberIds,
    messages = documentDiscussionMessages,
    roleKeys = documentDiscussionRoleKeys,
  }: {
    managedAgentIds?: string[];
    memberIds?: string[];
    messages?: ChannelCanvasDocumentDiscussionMessage[];
    roleKeys?: ChannelCanvasRoleAgentKey[];
  }) => {
    if (!activeCanvas) {
      return;
    }

    const participants: ChannelCanvasDocumentDiscussionParticipants = {
      managedAgentIds,
      memberIds,
      roleKeys,
    };

    onUpdateCanvas(activeCanvas.id, {
      sourceRefs: [
        ...activeCanvas.sourceRefs.filter(
          (ref) =>
            !ref.startsWith(channelCanvasDocumentDiscussionRefPrefix) &&
            !ref.startsWith(channelCanvasDocumentDiscussionParticipantsRefPrefix),
        ),
        serializeChannelCanvasDocumentDiscussionParticipantsRef(participants),
        ...messages.map(serializeChannelCanvasDocumentDiscussionMessageRef),
      ],
    });
  };

  const handleCreateDocument = () => {
    const canvasId = onCreateCanvas();
    if (canvasId) {
      setActiveCanvasId(canvasId);
      selectSingleBlock(undefined);
    }
    setIsDocumentMenuOpen(false);
  };

  const handleExportDocument = (format: ChannelCanvasExportFormat) => {
    if (!activeCanvas) {
      return;
    }

    downloadChannelCanvasDocument(activeCanvas, activeCanvasBlocks, format);
    setIsDocumentMenuOpen(false);
  };

  const handleSaveCurrentVersion = () => {
    if (!activeCanvas) {
      return;
    }

    const versionNumber = activeCanvasVersions.length + 1;
    const now = new Date().toISOString();
    const version: ChannelCanvasVersionSnapshot = {
      blocks: activeCanvasBlocks.map((block) => ({
        body: block.body,
        kind: block.kind,
        order: block.order,
        title: block.title,
      })),
      createdAt: now,
      id: `canvas-version-${activeCanvas.id}-${createUiTemporalIdPart()}`,
      label: `版本 ${versionNumber}`,
      title: activeCanvas.title,
    };

    onUpdateCanvas(activeCanvas.id, {
      sourceRefs: [...activeCanvas.sourceRefs, serializeChannelCanvasVersionRef(version)],
    });
    setSelectedVersionId(version.id);
    setCompareVersionId(undefined);
    setCheckedVersionIds([]);
    setIsDocumentMenuOpen(false);
  };

  const handleOpenVersionHistory = () => {
    setSelectedVersionId((current) => current ?? activeCanvasVersions.at(-1)?.id);
    setCompareVersionId(undefined);
    setCheckedVersionIds([]);
    setIsVersionHistoryOpen(true);
    setIsDocumentMenuOpen(false);
  };

  const handleToggleVersionComparison = (versionId: string) => {
    setSelectedVersionId(versionId);
    setCompareVersionId(undefined);
    setCheckedVersionIds((current) => {
      if (current.includes(versionId)) {
        return current.filter((checkedVersionId) => checkedVersionId !== versionId);
      }
      if (current.length >= 2) {
        return current;
      }
      return [...current, versionId];
    });
  };

  const handleRestoreVersion = (version: ChannelCanvasVersionSnapshot) => {
    if (!activeCanvas) {
      return;
    }

    onUpdateCanvas(activeCanvas.id, { title: version.title });
    let restoredFirstBlockId: string | undefined;
    version.blocks.forEach((versionBlock, index) => {
      const existingBlock = activeCanvasBlocks[index];
      if (existingBlock) {
        restoredFirstBlockId = restoredFirstBlockId ?? existingBlock.id;
        onUpdateBlock(existingBlock.id, {
          body: versionBlock.body,
          kind: versionBlock.kind,
          order: versionBlock.order,
          title: versionBlock.title,
        });
        return;
      }

      const createdBlockId = onCreateBlock(activeCanvas.id, versionBlock.kind);
      if (createdBlockId) {
        restoredFirstBlockId = restoredFirstBlockId ?? createdBlockId;
        onUpdateBlock(createdBlockId, {
          body: versionBlock.body,
          kind: versionBlock.kind,
          order: versionBlock.order,
          title: versionBlock.title,
        });
      }
    });
    activeCanvasBlocks.slice(version.blocks.length).forEach((block) => onDeleteBlock(block.id));
    selectSingleBlock(restoredFirstBlockId);
    setSelectedVersionId(version.id);
    setCompareVersionId(undefined);
    setIsVersionHistoryOpen(false);
  };

  const handleCopyDocument = () => {
    if (!activeCanvas) {
      return;
    }

    const copiedCanvasId = onCopyCanvas(activeCanvas.id);
    if (copiedCanvasId) {
      setActiveCanvasId(copiedCanvasId);
      selectSingleBlock(undefined);
    }
    setIsDocumentMenuOpen(false);
  };

  const handleConfirmDeleteDocument = (canvasId: string) => {
    const currentIndex = workspace.canvases.findIndex((canvas) => canvas.id === canvasId);
    const fallbackCanvas = workspace.canvases[currentIndex + 1] ?? workspace.canvases[currentIndex - 1];
    onDeleteCanvas(canvasId);
    setActiveCanvasId(fallbackCanvas?.id);
    selectSingleBlock(undefined);
    setDeleteCanvasCandidate(undefined);
    setIsDocumentMenuOpen(false);
    if (isDocumentMaximized) {
      setIsDocumentMaximized(false);
    }
  };

  function handleInviteAgentToDocumentDiscussion(roleKey: ChannelCanvasRoleAgentKey) {
    setAgentChat((current) => {
      const shouldKeepConversation = current?.roleKey === roleKey;
      return {
        isAgentPickerOpen: false,
        isUserPickerOpen: false,
        message: shouldKeepConversation ? current?.message : undefined,
        messages: shouldKeepConversation ? current?.messages ?? [] : [],
        participantMemberIds: [],
        participantRoleKeys: [roleKey],
        prompt: shouldKeepConversation ? current?.prompt ?? '' : '',
        roleKey,
        status: shouldKeepConversation && current?.status === 'generating' ? 'generating' : 'idle',
      };
    });
  }

  const handleAddDocumentDiscussionMember = (memberId: string) => {
    const nextMemberIds = documentDiscussionMemberIds.includes(memberId)
      ? documentDiscussionMemberIds
      : [...documentDiscussionMemberIds, memberId];
    persistDocumentDiscussionState({ memberIds: nextMemberIds });
    setIsDocumentDiscussionMemberPickerOpen(false);
  };

  const handleAddDocumentDiscussionAgent = (roleKey: ChannelCanvasRoleAgentKey) => {
    const nextRoleKeys = documentDiscussionRoleKeys.includes(roleKey)
      ? documentDiscussionRoleKeys
      : [...documentDiscussionRoleKeys, roleKey];
    persistDocumentDiscussionState({ roleKeys: nextRoleKeys });
    setIsDocumentDiscussionAgentPickerOpen(false);
  };

  const handleAddDocumentDiscussionManagedAgent = (agentId: string) => {
    const nextManagedAgentIds = documentDiscussionManagedAgentIds.includes(agentId)
      ? documentDiscussionManagedAgentIds
      : [...documentDiscussionManagedAgentIds, agentId];
    persistDocumentDiscussionState({ managedAgentIds: nextManagedAgentIds });
    setIsDocumentDiscussionAgentPickerOpen(false);
  };

  const handleSubmitDocumentDiscussionMessage = () => {
    const text = documentDiscussionDraft.trim();
    if (!text || !activeCanvas) {
      return;
    }

    const now = createUiTemporalIdPart();
    const contextSummary = activeCanvasBlocks
      .slice(0, 3)
      .map((block) => formatChannelDocumentTitle(block.title, '无标题块'))
      .join('、');
    const sharedContextText = `已读取当前文档 ${activeCanvasBlocks.length} 个内容块${contextSummary ? `：${contextSummary}` : ''}。`;
    const roleAgentReplies: ChannelCanvasDocumentDiscussionMessage[] = documentDiscussionRoleKeys.map((roleKey, index) => {
      const profile = channelCanvasRoleAgentProfiles[roleKey];
      const bodyToAppend = createChannelCanvasRoleAgentActionBody(roleKey, text, {
        blocks: activeCanvasBlocks,
        canvas: activeCanvas,
      });

      return {
        actionProposals: createChannelCanvasDocumentDiscussionActionProposals(profile.label),
        authorLabel: profile.label,
        authorType: 'agent',
        bodyToAppend,
        id: `document-discussion-${activeCanvas.id}-${now}-agent-${roleKey}-${index}`,
        text: `${sharedContextText}我会重点处理${profile.focus}。`,
        titleToAppend: `${profile.label} 讨论产出`,
      };
    });
    const managedAgentReplies: ChannelCanvasDocumentDiscussionMessage[] = documentDiscussionManagedAgents.map((agent, index) => ({
      actionProposals: createChannelCanvasDocumentDiscussionActionProposals(agent.name),
      authorLabel: agent.name,
      authorType: 'agent',
      bodyToAppend: createChannelCanvasManagedAgentActionBody(agent, text, {
        blocks: activeCanvasBlocks,
        canvas: activeCanvas,
      }),
      id: `document-discussion-${activeCanvas.id}-${now}-managed-${agent.id}-${index}`,
      text: `${sharedContextText}我会按“${agent.responsibility}”补充可执行内容。`,
      titleToAppend: `${agent.name} 讨论产出`,
    }));

    const nextMessages: ChannelCanvasDocumentDiscussionMessage[] = [
      ...documentDiscussionMessages,
      {
        authorLabel: '你',
        authorType: 'user',
        id: `document-discussion-${activeCanvas.id}-${now}-user`,
        text,
      },
      {
        authorLabel: '通用 AI',
        authorType: 'agent',
        id: `document-discussion-${activeCanvas.id}-${now}-general-ai`,
        text: `${sharedContextText}我会把讨论同步给已加入的成员和 Agent，并沉淀可写入文档的后续动作。`,
      },
      ...roleAgentReplies,
      ...managedAgentReplies,
    ];

    persistDocumentDiscussionState({ messages: nextMessages });
    setDocumentDiscussionDraft('');
  };

  const handleAppendDocumentDiscussionAgentMessage = (messageId: string) => {
    if (!activeCanvas) {
      return;
    }

    const message = documentDiscussionMessages.find((item) => item.id === messageId);
    if (!message?.bodyToAppend || message.isAppendedToDocument) {
      return;
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
    if (!createdBlockId) {
      return;
    }

    onUpdateBlock(createdBlockId, {
      body: message.bodyToAppend,
      title: message.titleToAppend ?? `${message.authorLabel} 讨论产出`,
    });
    selectSingleBlock(createdBlockId);
    const nextMessages = documentDiscussionMessages.map((item) =>
      item.id === messageId
        ? {
            ...item,
            actionProposals: item.actionProposals?.map((action) =>
              action.id === 'action-write-document'
                ? { ...action, resultLabel: '已写入文档', status: 'done' as const }
                : action,
            ),
            isAppendedToDocument: true,
          }
        : item,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
  };

  const updateDocumentDiscussionAction = (
    messageId: string,
    actionId: string,
    patch: Partial<Pick<ChannelCanvasDocumentDiscussionActionProposal, 'resultLabel' | 'status'>>,
  ) => {
    const nextMessages = documentDiscussionMessages.map((message) =>
      message.id === messageId
        ? {
            ...message,
            actionProposals: message.actionProposals?.map((action) =>
              action.id === actionId ? { ...action, ...patch } : action,
            ),
          }
        : message,
    );
    persistDocumentDiscussionState({ messages: nextMessages });
  };

  const executeDocumentDiscussionAction = (
    message: ChannelCanvasDocumentDiscussionMessage,
    action: ChannelCanvasDocumentDiscussionActionProposal,
  ) => {
    if (action.kind === 'create_list_item') {
      const targetList = workspace.lists.find((list) => list.status === 'active') ?? workspace.lists[0];
      const createdItemId = targetList ? onCreateListItem(targetList.id) : undefined;
      if (createdItemId) {
        onUpdateListItem(createdItemId, {
          title: `${message.authorLabel} 后续动作`,
        });
        updateDocumentDiscussionAction(message.id, action.id, {
          resultLabel: '已创建 List item',
          status: 'done',
        });
      }
      return;
    }

    updateDocumentDiscussionAction(message.id, action.id, {
      resultLabel: `已确认：${action.label}`,
      status: 'confirmed',
    });
  };

  const handleDocumentDiscussionAction = (messageId: string, actionId: string) => {
    const message = documentDiscussionMessages.find((item) => item.id === messageId);
    const action = message?.actionProposals?.find((item) => item.id === actionId);
    if (!message || !action || action.status === 'confirmed' || action.status === 'done') {
      return;
    }

    if (action.confirmationRequired) {
      setDocumentDiscussionActionCandidate({ actionId, messageId });
      return;
    }

    executeDocumentDiscussionAction(message, action);
  };

  const handleConfirmDocumentDiscussionAction = () => {
    const message = documentDiscussionMessages.find((item) => item.id === documentDiscussionActionCandidate?.messageId);
    const action = message?.actionProposals?.find((item) => item.id === documentDiscussionActionCandidate?.actionId);
    if (message && action) {
      executeDocumentDiscussionAction(message, action);
    }
    setDocumentDiscussionActionCandidate(undefined);
  };

  const handleGenerateAgentDocumentContent = async () => {
    if (!activeCanvas || !agentChat) {
      return;
    }

    const profile = channelCanvasRoleAgentProfiles[agentChat.roleKey];
    const userPrompt = agentChat.prompt.trim();
    if (!userPrompt) {
      return;
    }
    const conversationMessages: NonNullable<CognitiveOsBackendDocumentAgentDraftRequest['conversationMessages']> = [
      ...agentChat.messages.map((message) => ({
        content: message.text,
        role: message.role === 'agent' ? ('assistant' as const) : ('user' as const),
      })),
      { content: userPrompt, role: 'user' as const },
    ];
    const request: CognitiveOsBackendDocumentAgentDraftRequest = {
      collaborators: agentDiscussionCollaborators,
      conversationMessages,
      contextBlocks: activeCanvasBlocks.map((block) => ({
        body: stripChannelCanvasHtmlToText(block.body).slice(0, 1200),
        title: formatChannelDocumentTitle(block.title, '无标题块'),
      })),
      documentTitle: activeCanvasTitle,
      roleFocus: profile.focus,
      roleLabel: profile.label,
      userPrompt,
    };
    let body = createChannelCanvasRoleAgentActionBody(agentChat.roleKey, userPrompt, {
      blocks: activeCanvasBlocks,
      canvas: activeCanvas,
    });
    let status: ChannelCanvasAgentChatState['status'] = 'generated';
    let message = '原型模式：已用本地规则生成内容，并追加到当前文档。';

    if (documentAgentApi) {
      setAgentChat((current) => (current ? { ...current, message: '正在让 ChatGPT 生成内容...', status: 'generating' } : current));
      try {
        const response = await documentAgentApi.generateDocumentAgentDraft(request);
        body = sanitizeChannelCanvasRichTextHtml(formatChannelCanvasRichTextBody(response.content));
        status = 'generated';
        message = '已由 ChatGPT 真实模型生成内容，并追加到当前文档。';
      } catch (error) {
        const errorMessage = error instanceof Error && error.message.trim() ? error.message.trim() : undefined;
        const failureMessage = errorMessage
          ? `ChatGPT 调用失败（${errorMessage}），未写入本地模拟内容。`
          : 'ChatGPT 调用失败，未写入本地模拟内容。';
        setAgentChat((current) =>
          current
            ? {
                ...current,
                message: failureMessage,
                status: 'error',
              }
            : current,
        );
        return;
      }
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
    if (!createdBlockId) {
      return;
    }

    onUpdateBlock(createdBlockId, {
      body,
      title: profile.title,
    });
    selectSingleBlock(createdBlockId);
    const resultSummary = stripChannelCanvasHtmlToText(body)
      .replace(/[：:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const resultText = `已写入文档：${resultSummary.slice(0, 120)}`;
    const messageIdPrefix = `agent-chat-${createdBlockId}-${agentChat.messages.length}`;
    setAgentChat((current) =>
      current
        ? {
            ...current,
            message,
            messages: [
              ...agentChat.messages,
              {
                id: `${messageIdPrefix}-user`,
                role: 'user',
                speakerLabel: '你',
                text: userPrompt,
              },
              {
                id: `${messageIdPrefix}-result`,
                role: 'agent',
                roleKey: agentChat.roleKey,
                speakerLabel: profile.label,
                text: resultText,
              },
            ],
            prompt: '',
            status,
          }
        : current,
    );
  };

  const getBlockInsertionOrdersBelow = (targetBlock: ChannelCanvasBlock, insertedBlockCount: number) =>
    getChannelCanvasBlockInsertionOrdersBelow(activeCanvasBlocks, targetBlock, insertedBlockCount);

  const handleCopyBlocks = (operationBlocks: ChannelCanvasBlock[]) => {
    setBlockClipboard({ blocks: operationBlocks, operation: 'copy' });
    setSelectedBlockIds(operationBlocks.map((operationBlock) => operationBlock.id));
  };

  const handleCopyBlock = (block: ChannelCanvasBlock) => {
    handleCopyBlocks(getSelectedOperationBlocks(block));
  };

  const handleCutBlocks = (operationBlocks: ChannelCanvasBlock[]) => {
    const deletedBlockIds = new Set(operationBlocks.map((operationBlock) => operationBlock.id));
    const firstDeletedIndex = Math.min(
      ...operationBlocks.map((operationBlock) => activeCanvasBlocks.findIndex((candidate) => candidate.id === operationBlock.id)),
    );
    const fallbackBlock =
      activeCanvasBlocks.find((candidate, index) => index > firstDeletedIndex && !deletedBlockIds.has(candidate.id)) ??
      [...activeCanvasBlocks].reverse().find((candidate) => !deletedBlockIds.has(candidate.id));

    setBlockClipboard({ blocks: operationBlocks, operation: 'cut' });
    operationBlocks.forEach((operationBlock) => onDeleteBlock(operationBlock.id));
    selectSingleBlock(fallbackBlock?.id);
  };

  const handleCutBlock = (block: ChannelCanvasBlock) => {
    handleCutBlocks(getSelectedOperationBlocks(block));
  };

  const handlePasteBlockBelow = (targetBlock: ChannelCanvasBlock) => {
    if (!activeCanvas || !blockClipboard) {
      return;
    }

    const insertionOrders = getBlockInsertionOrdersBelow(targetBlock, blockClipboard.blocks.length);
    const pastedBlockIds: string[] = [];

    blockClipboard.blocks.forEach((clipboardBlock, index) => {
      const pastedBlockId = onCreateBlock(activeCanvas.id, clipboardBlock.kind);
      if (!pastedBlockId) {
        return;
      }

      onUpdateBlock(pastedBlockId, {
        body: clipboardBlock.body,
        kind: clipboardBlock.kind,
        order: insertionOrders[index],
        title: clipboardBlock.title,
      });
      pastedBlockIds.push(pastedBlockId);
    });

    if (pastedBlockIds.length > 0) {
      setBlockLineSelectionSegments([]);
      setSelectedBlockIds(pastedBlockIds);
    }
  };

  const handleBlockShortcutKeyDown = (event: KeyboardEvent<HTMLElement>, block: ChannelCanvasBlock) => {
    const target = event.target;
    if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }

    const shortcutKey = event.key.toLowerCase();
    const hasClipboardModifier = event.metaKey || event.ctrlKey;
    if (hasClipboardModifier && shortcutKey === 'c') {
      event.preventDefault();
      handleCopyBlock(block);
      return;
    }
    if (hasClipboardModifier && shortcutKey === 'x') {
      event.preventDefault();
      handleCutBlock(block);
      return;
    }
    if (hasClipboardModifier && shortcutKey === 'v') {
      event.preventDefault();
      handlePasteBlockBelow(block);
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      setDeleteBlockCandidate(getSelectedOperationBlocks(block));
    }
  };

  const renderBlockOperationToolbar = (block: ChannelCanvasBlock, blockTitle: string) => {
    if (block.id !== selectedBlockId) {
      return null;
    }

    const operationBlocks = getSelectedOperationBlocks(block);
    return (
      <ChannelCanvasBlockOperationToolbar
        blockTitle={blockTitle}
        clipboardBlocks={blockClipboard?.blocks}
        operationBlocks={operationBlocks}
        onCopy={() => handleCopyBlocks(operationBlocks)}
        onCut={() => handleCutBlocks(operationBlocks)}
        onDelete={() => setDeleteBlockCandidate(operationBlocks)}
        onPaste={() => handlePasteBlockBelow(block)}
      />
    );
  };

  const handleDeleteBlocks = (blockIds: string[]) => {
    const deletedBlockIds = new Set(blockIds);
    blockIds.forEach((blockId) => onDeleteBlock(blockId));
    setSelectedBlockIds((current) => current.filter((blockId) => !deletedBlockIds.has(blockId)));
    setBlockLineSelectionSegments((current) => current.filter((segment) => !deletedBlockIds.has(segment.blockId)));
    setDeleteBlockCandidate(undefined);
  };

  const handleAddCanvasComment = (commentInput: Omit<ChannelCanvasComment, 'createdAt' | 'id'>) => {
    if (!activeCanvas) {
      return undefined;
    }

    const commentText = commentInput.text.trim();
    if (!commentText) {
      return undefined;
    }

    const comment: ChannelCanvasComment = {
      ...commentInput,
      anchorText: commentInput.anchorText?.trim() || undefined,
      createdAt: new Date().toISOString(),
      id: `comment-${activeCanvas.id}-${createUiTemporalIdPart()}`,
      text: commentText,
    };
    onUpdateCanvas(activeCanvas.id, {
      sourceRefs: [...activeCanvas.sourceRefs, serializeChannelCanvasCommentRef(comment)],
    });

    return comment;
  };

  const handleSubmitDocumentComment = () => {
    const comment = handleAddCanvasComment({
      scope: 'document',
      text: documentCommentDraft,
    });
    if (comment) {
      setDocumentCommentDraft('');
    }
  };

  return (
    <section className="channel-work-artifacts slack-canvas-surface" aria-label="频道文档">
      <ChannelCanvasDirectMediaFileInputs onChange={handleDirectMediaFileChange} />
      {workspace.canvases.length === 0 ? (
        <ChannelCanvasEmptyState onCreateDocument={handleCreateDocument} />
      ) : (
        <div className="slack-canvas-page">
          <div className="slack-canvas-library-layout document-focused">
            <ChannelCanvasDocumentDirectory
              activeCanvasId={activeCanvas?.id}
              canvases={workspace.canvases}
              onSelectCanvas={setActiveCanvasId}
            />
            <div className="slack-canvas-editor-panel document-focused">
              <div className="slack-canvas-topbar">
                <ChannelCanvasDocumentTabs
                  activeCanvasId={activeCanvas?.id}
                  blocksByCanvasId={blocksByCanvasId}
                  canvases={workspace.canvases}
                  onSelectCanvas={setActiveCanvasId}
                />
                <ChannelCanvasDocumentToolbar
                  isDocumentMenuOpen={isDocumentMenuOpen}
                  onCopyDocument={handleCopyDocument}
                  onCreateDocument={handleCreateDocument}
                  onExportDocument={handleExportDocument}
                  onMaximizeDocument={() => setIsDocumentMaximized(true)}
                  onOpenVersionHistory={handleOpenVersionHistory}
                  onRequestDeleteDocument={() => {
                    if (activeCanvas) {
                      setDeleteCanvasCandidate(activeCanvas);
                    }
                    setIsDocumentMenuOpen(false);
                  }}
                  onSaveCurrentVersion={handleSaveCurrentVersion}
                  onToggleDocumentMenu={() => setIsDocumentMenuOpen((current) => !current)}
                />
              </div>

              {activeCanvas && (
                <ChannelCanvasDocumentArticle
                  blockCount={activeCanvasBlocks.length}
                  canvas={activeCanvas}
                  sourceRefs={activeCanvasVisibleSourceRefs}
                  title={activeCanvasTitle}
                  onChangeTitle={(title) => onUpdateCanvas(activeCanvas.id, { title })}
                  onPaste={handleDocumentPaste}
                >

              <ChannelCanvasDocumentBlockList
                blocks={activeCanvasBlocks}
                canvasId={activeCanvas.id}
                dragSelectionScope={blockDragSelection?.scope}
                inlineSlashAnchorBlockId={inlineSlashAnchorBlockId}
                inlineSlashCommandInputRef={inlineSlashCommandInputRef}
                inlineSlashCommandValue={inlineSlashCommandValue}
                isInlineSlashAgentRoleMenuOpen={isInlineSlashAgentRoleMenuOpen}
                isInlineSlashCommandMenuOpen={isInlineSlashCommandMenuOpen}
                isNativeSelectionMode={isBlockNativeSelectionMode}
                lineSelectionSegments={blockLineSelectionSegments}
                listItems={workspace.listItems}
                lists={workspace.lists}
                selectedBlockId={selectedBlockId}
                selectedBlockIds={selectedBlockIds}
                slashCommandOptions={visibleInlineSlashCommandOptions}
                variant="document"
                onAddBlock={onCreateBlock}
                onAddComment={handleAddCanvasComment}
                onBackToBlockTypes={handleInlineSlashCommandBackToBlockTypes}
                onBlockListPointerDown={handleBlockListDragSelectPointerDown}
                onChangeInlineSlashValue={handleInlineSlashCommandChange}
                onCloseInlineSlash={closeInlineSlashCommand}
                onCreateList={() => onCreateList({ preserveActiveTab: true })}
                onCreateListItem={onCreateListItem}
                onDeleteBlock={onDeleteBlock}
                onExitToInsertLine={openInlineSlashCommandAfterBlock}
                onFocusInlineSlash={handleInlineSlashCommandFocus}
                onInlineSlashKeyDown={handleInlineSlashCommandKeyDown}
                onInlineSlashPaste={handleDocumentPaste}
                onInviteAgent={handleInviteAgentFromSlashCommand}
                onRenderOperationToolbar={renderBlockOperationToolbar}
                onSelectBlock={handleSelectBlock}
                onSelectFromEditorFocus={selectBlockFromEditorFocus}
                onSelectInlineSlashOption={handleCreateBlockByOption}
                onSelectSingleBlock={selectSingleBlock}
                onShortcutKeyDown={handleBlockShortcutKeyDown}
                onUpdateBlock={onUpdateBlock}
                onUpdateList={onUpdateList}
                onUpdateListItem={onUpdateListItem}
              />

              <ChannelCanvasQuickInsert
                ariaLabel="输入 / 添加块"
                inputRef={slashCommandInputRef}
                isAgentRoleMenuOpen={isSlashAgentRoleMenuOpen}
                isMenuOpen={isSlashCommandMenuOpen}
                onBackToBlockTypes={handleSlashCommandBackToBlockTypes}
                onChangeValue={handleSlashCommandChange}
                onFocus={handleSlashCommandFocus}
                onInviteAgent={handleInviteAgentFromSlashCommand}
                onKeyDown={handleSlashCommandKeyDown}
                onPaste={handleDocumentPaste}
                onSelectOption={handleCreateBlockByOption}
                options={visibleSlashCommandOptions}
                value={slashCommandValue}
              />

              {agentChat && activeAgentProfile ? (
                <ChannelCanvasAgentChatPanel
                  agentChat={agentChat}
                  agentLabel={activeAgentProfile.label}
                  agentPrompt={activeAgentProfile.prompt}
                  onChangePrompt={(value) =>
                    setAgentChat((current) =>
                      current ? { ...current, message: undefined, prompt: value, status: 'idle' } : current,
                    )
                  }
                  onClose={() => setAgentChat(undefined)}
                  onGenerate={() => void handleGenerateAgentDocumentContent()}
                />
              ) : null}

              <ChannelCanvasDocumentComments
                activeCanvasTitle={activeCanvasTitle}
                comments={activeCanvasComments}
                draft={documentCommentDraft}
                onChangeDraft={setDocumentCommentDraft}
                onSubmit={handleSubmitDocumentComment}
              />
                </ChannelCanvasDocumentArticle>
              )}
            </div>
            {activeCanvas ? (
              <ChannelCanvasDocumentDiscussionPanel
                activeCanvasTitle={activeCanvasTitle}
                availableAgentKeys={documentDiscussionAvailableAgentKeys}
                availableManagedAgents={documentDiscussionAvailableManagedAgents}
                availableMembers={documentDiscussionAvailableMembers}
                draft={documentDiscussionDraft}
                isAgentPickerOpen={isDocumentDiscussionAgentPickerOpen}
                isMemberPickerOpen={isDocumentDiscussionMemberPickerOpen}
                managedAgents={documentDiscussionManagedAgents}
                members={documentDiscussionMembers}
                messages={documentDiscussionMessages}
                roleKeys={documentDiscussionRoleKeys}
                onAddAgent={handleAddDocumentDiscussionAgent}
                onAddManagedAgent={handleAddDocumentDiscussionManagedAgent}
                onAddMember={handleAddDocumentDiscussionMember}
                onAppendAgentMessage={handleAppendDocumentDiscussionAgentMessage}
                onChangeDraft={setDocumentDiscussionDraft}
                onRequestAction={handleDocumentDiscussionAction}
                onSubmitMessage={handleSubmitDocumentDiscussionMessage}
                onToggleAgentPicker={() => {
                  setIsDocumentDiscussionAgentPickerOpen((current) => !current);
                  setIsDocumentDiscussionMemberPickerOpen(false);
                }}
                onToggleMemberPicker={() => {
                  setIsDocumentDiscussionMemberPickerOpen((current) => !current);
                  setIsDocumentDiscussionAgentPickerOpen(false);
                }}
              />
            ) : null}
              <ChannelCanvasDocumentActionConfirmation
                actionCandidate={activeDocumentDiscussionActionCandidate}
                onCancel={() => setDocumentDiscussionActionCandidate(undefined)}
                onConfirm={handleConfirmDocumentDiscussionAction}
              />
	          </div>
	        </div>
      )}
      {isDocumentMaximized && activeCanvas && (
        <ChannelCanvasMaximizedDocumentLayer
          title={activeCanvasTitle}
          onClose={() => setIsDocumentMaximized(false)}
          onPaste={handleDocumentPaste}
        >
            <ChannelCanvasDocumentHeader
              blockCount={activeCanvasBlocks.length}
              canvas={activeCanvas}
              showPurpose={false}
              showUpdatedAt={false}
              title={activeCanvasTitle}
              useCanvasStatusTone={false}
              onChangeTitle={(title) => onUpdateCanvas(activeCanvas.id, { title })}
            />
            <ChannelCanvasDocumentBlockList
              blocks={activeCanvasBlocks}
              canvasId={activeCanvas.id}
              dragSelectionScope={blockDragSelection?.scope}
              inlineSlashAnchorBlockId={inlineSlashAnchorBlockId}
              inlineSlashCommandInputRef={inlineSlashCommandInputRef}
              inlineSlashCommandValue={inlineSlashCommandValue}
              isInlineSlashAgentRoleMenuOpen={isInlineSlashAgentRoleMenuOpen}
              isInlineSlashCommandMenuOpen={isInlineSlashCommandMenuOpen}
              isNativeSelectionMode={isBlockNativeSelectionMode}
              lineSelectionSegments={blockLineSelectionSegments}
              listItems={workspace.listItems}
              lists={workspace.lists}
              selectedBlockId={selectedBlockId}
              selectedBlockIds={selectedBlockIds}
              slashCommandOptions={visibleInlineSlashCommandOptions}
              variant="maximized"
              onAddBlock={onCreateBlock}
              onAddComment={handleAddCanvasComment}
              onBackToBlockTypes={handleInlineSlashCommandBackToBlockTypes}
              onBlockListPointerDown={handleBlockListDragSelectPointerDown}
              onChangeInlineSlashValue={handleInlineSlashCommandChange}
              onCloseInlineSlash={closeInlineSlashCommand}
              onCreateList={() => onCreateList({ preserveActiveTab: true })}
              onCreateListItem={onCreateListItem}
              onDeleteBlock={onDeleteBlock}
              onExitToInsertLine={openInlineSlashCommandAfterBlock}
              onFocusInlineSlash={handleInlineSlashCommandFocus}
              onInlineSlashKeyDown={handleInlineSlashCommandKeyDown}
              onInlineSlashPaste={handleDocumentPaste}
              onInviteAgent={handleInviteAgentFromSlashCommand}
              onRenderOperationToolbar={renderBlockOperationToolbar}
              onSelectBlock={handleSelectBlock}
              onSelectFromEditorFocus={selectBlockFromEditorFocus}
              onSelectInlineSlashOption={handleCreateBlockByOption}
              onSelectSingleBlock={selectSingleBlock}
              onShortcutKeyDown={handleBlockShortcutKeyDown}
              onUpdateBlock={onUpdateBlock}
              onUpdateList={onUpdateList}
              onUpdateListItem={onUpdateListItem}
            />
        </ChannelCanvasMaximizedDocumentLayer>
      )}
      {isVersionHistoryOpen && activeCanvas && (
        <ChannelCanvasVersionHistoryDialog
          activeCanvasCurrentVersion={activeCanvasCurrentVersion}
          activeCanvasTitle={activeCanvasTitle}
          activeCanvasVersions={activeCanvasVersions}
          checkedVersionIds={checkedVersionIds}
          compareCanvasVersion={compareCanvasVersion}
          selectedCanvasVersion={selectedCanvasVersion}
          onClose={() => setIsVersionHistoryOpen(false)}
          onCompareWithVersion={(versionId) => {
            setCheckedVersionIds([]);
            setCompareVersionId(versionId);
          }}
          onRestoreVersion={handleRestoreVersion}
          onSaveCurrentVersion={handleSaveCurrentVersion}
          onSelectVersion={(versionId) => {
            setSelectedVersionId(versionId);
            setCompareVersionId(undefined);
          }}
          onToggleVersionComparison={handleToggleVersionComparison}
        />
      )}
      <ChannelCanvasDeleteConfirmations
        deleteBlockCandidate={deleteBlockCandidate}
        deleteCanvasCandidate={deleteCanvasCandidate}
        onCancelDeleteBlocks={() => setDeleteBlockCandidate(undefined)}
        onCancelDeleteCanvas={() => setDeleteCanvasCandidate(undefined)}
        onConfirmDeleteBlocks={handleDeleteBlocks}
        onConfirmDeleteCanvas={handleConfirmDeleteDocument}
      />
    </section>
  );
}
