import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Download,
  History,
  Maximize2,
  MessageSquareText,
  MoreVertical,
  MoveHorizontal,
  NotebookTabs,
  Pin,
  PinOff,
  Save,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  StarOff,
  Trash2,
  X,
} from 'lucide-react';
import type { AppOfflineSyncState } from '../domain/appOfflineSyncModel';
import type { CognitiveOsBackendCommandApi, CognitiveOsOntoCoreResolveResult } from '../domain/backendApi';
import type { DocumentAgentBusinessContext } from '../domain/documentAgentBusinessContext';
import {
  buildChannelCanvasBacklinks,
  type ChannelCanvasBacklink,
} from '../domain/channelCanvasBacklinks';
import {
  buildChannelCanvasSourceSummary,
  type ChannelCanvasSourceSummaryGroup,
} from '../domain/channelCanvasSourceSummary';
import { isChannelCanvasFavoritedBy } from '../domain/channelCanvasFavorites';
import { getRecentChannelCanvases } from '../domain/channelCanvasRecents';
import { isChannelDefaultCanvas } from '../domain/channelDefaultCanvas';
import {
  channelCanvasTemplates,
  isProjectBrdCanvas,
  projectBrdSubmittedSourceRef,
  type ChannelCanvasTemplateId,
} from '../domain/channelCanvasTemplates';
import { evaluateChannelCanvasBlockDeletion } from '../domain/channelCanvasTemplateGuards';
import {
  defaultChannelCanvasDocumentWidthKey,
  getChannelCanvasDocumentWidth,
  getChannelCanvasDocumentWidthToggleTitle,
  type ChannelCanvasDocumentWidthKey,
} from '../domain/channelCanvasDocumentWidthModel';
import {
  buildProjectBrdDocumentFromCanvas,
  reviewProjectBrdReadiness,
  type ProjectBrdReadinessReview,
} from '../domain/projectChannelGovernance';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelList,
  ChannelWorkspace,
  ManagedAgentDefinition,
} from '../domain/types';
import { ChannelCanvasOfflineBanner } from './ChannelCanvasOfflineBanner';
import { ChannelCanvasDocumentDirectory } from './ChannelCanvasDocumentDirectory';
import { ChannelCanvasDocumentOutlineMenu } from './ChannelCanvasDocumentOutlineMenu';
import { ChannelCanvasDocumentTabs } from './ChannelCanvasDocumentTabs';
import { ChannelCanvasDocumentToolbar } from './ChannelCanvasDocumentToolbar';
import {
  ChannelCanvasDocumentArticle,
  ChannelCanvasDocumentHeader,
  ChannelCanvasEmptyState,
  ChannelCanvasMaximizedDocumentLayer,
} from './ChannelCanvasDocumentChrome';
import { ChannelCanvasDirectMediaFileInputs } from './ChannelCanvasDirectMediaFileInputs';
import { ChannelCanvasDeleteConfirmations } from './ChannelCanvasDeleteConfirmations';
import { ChannelCanvasDeletedBlockRestoreBar } from './ChannelCanvasDeletedBlockRestoreBar';
import { ChannelCanvasDocumentBlockList } from './ChannelCanvasDocumentBlockList';
import type {
  ChannelCanvasEvidenceExcerpt,
  ChannelCanvasEvidenceGap,
} from './channelCanvasEvidenceWorkbenchModel';
import { ChannelCanvasAgentChatPanel } from './ChannelCanvasAgentChatPanel';
import { ChannelCanvasAiPreviewCard } from './ChannelCanvasAiPreviewCard';
import {
  ChannelCanvasCollaborationPanel,
  ChannelCanvasCollaborationVersionsPanel,
} from './ChannelCanvasCollaborationPanel';
import {
  buildChannelCanvasCollaborationPanelBadges,
  initialChannelCanvasCollaborationPanelState,
  reduceChannelCanvasCollaborationPanel,
  type ChannelCanvasCollaborationTab,
} from './channelCanvasCollaborationPanelModel';
import {
  channelCanvasDefaultDocumentAgentKey,
  type ChannelCanvasRoleAgentKey,
} from './channelWorkArtifactModel';
import {
  getChannelCanvasAiPreviewAnchorBlockId,
  isChannelCanvasAiPreviewPending,
} from './channelCanvasAiPreviewModel';
import { buildChannelCanvasBlockMarginBadges } from './channelCanvasDocumentTypographyModel';
import type { ChannelCanvasExportFormat } from './channelCanvasExportModel';
import { ChannelCanvasQuickInsert } from './ChannelCanvasQuickInsert';
import {
  buildChannelArtifactPageUrl,
  parseChannelArtifactPageHash,
} from './channelArtifactPageModel';
import {
  getChannelCanvasDirectoryEntries,
  getChannelCanvasDirectoryPath,
} from './channelCanvasDirectoryModel';
import { buildChannelCanvasDocumentOutlineItems } from './channelCanvasDocumentOutlineModel';
import { useChannelCanvasAgentChat } from './useChannelCanvasAgentChat';
import { useChannelCanvasBlockOperations } from './useChannelCanvasBlockOperations';
import { useChannelCanvasBlockSelection } from './useChannelCanvasBlockSelection';
import { useChannelCanvasBlockCreation } from './useChannelCanvasBlockCreation';
import { useChannelCanvasDocumentComments } from './useChannelCanvasDocumentComments';
import { useChannelCanvasDocumentContext } from './useChannelCanvasDocumentContext';
import { useChannelCanvasDocumentDiscussion } from './useChannelCanvasDocumentDiscussion';
import { useChannelCanvasDocumentLifecycle } from './useChannelCanvasDocumentLifecycle';

import type {
  ChannelCanvasActionPacketDecisionPayload,
  ChannelCanvasActionPacketDownstreamInput,
  ChannelCanvasActionPacketDownstreamResult,
  ChannelCanvasAgentDraftAppliedPayload,
  ChannelCanvasBlockPatch,
  ChannelCanvasExportedPayload,
  ChannelCanvasPatch,
  ChannelListCreateOptions,
  ChannelListItemPatch,
  ChannelListPatch,
} from './channelWorkArtifactTypes';

const ChannelCanvasVersionHistoryDialog = lazy(() =>
  import('./ChannelCanvasVersionHistoryDialog').then((module) => ({
    default: module.ChannelCanvasVersionHistoryDialog,
  })),
);
const ChannelCanvasDirectoryManagerDialog = lazy(() =>
  import('./ChannelCanvasDirectoryManagerDialog').then((module) => ({
    default: module.ChannelCanvasDirectoryManagerDialog,
  })),
);
const ChannelCanvasDocumentDiscussionPanel = lazy(() =>
  import('./ChannelCanvasDocumentDiscussionPanel').then((module) => ({
    default: module.ChannelCanvasDocumentDiscussionPanel,
  })),
);
const ChannelCanvasDocumentComments = lazy(() =>
  import('./ChannelCanvasDocumentComments').then((module) => ({ default: module.ChannelCanvasDocumentComments })),
);
const ChannelCanvasEvidenceWorkbench = lazy(() =>
  import('./ChannelCanvasEvidenceWorkbench').then((module) => ({ default: module.ChannelCanvasEvidenceWorkbench })),
);
const ChannelArtifactPermissionsPanel = lazy(() =>
  import('./ChannelArtifactPermissionsPanel').then((module) => ({ default: module.ChannelArtifactPermissionsPanel })),
);

type CanvasSidePanelMode = 'discussion' | 'sharing';

export interface ProjectBrdCanvasSubmissionRequest {
  blocks: ChannelCanvasBlock[];
  canvas: ChannelCanvas;
  readiness: ProjectBrdReadinessReview;
}

export interface ProjectBrdCanvasSubmissionResult {
  statusMessage: string;
  submitted: boolean;
}

const getInitialCanvasFocusStatus = (focusBlockId?: string) => {
  if (focusBlockId) {
    return '已定位文档块';
  }
  if (typeof window === 'undefined') {
    return '';
  }
  const artifactHashRequest = parseChannelArtifactPageHash(window.location.hash);
  if (artifactHashRequest?.kind === 'canvas' && artifactHashRequest.blockId) {
    return '已定位文档块';
  }
  return window.location.hash.startsWith('#channel-canvas-block=') ? '已定位文档块' : '';
};

export function ChannelCanvasSurface({
  businessContext,
  documentAgentApi,
  documentWidth = defaultChannelCanvasDocumentWidthKey,
  focusBlockId,
  focusCanvasId,
  managedAgents,
  offlineSync,
  workspace,
  onCreateCanvas,
  onCreateBlock,
  onCreateCanvasFromTemplate,
  onCreateList,
  onCreateListItem,
  onCopyCanvas,
  onDeleteCanvas,
  onDeleteBlock,
  onExecuteCanvasActionPacketDownstream,
  onFocusBlockSettled,
  onFocusCanvasSettled,
  onRecordCanvasActionPacketDecision,
  onRecordCanvasAgentDraftApplied,
  onRecordCanvasExported,
  onRecordCanvasRecent,
  onResolveOntoCoreRefs,
  onToggleCanvasDefault,
  onToggleCanvasFavorite,
  onToggleCanvasPin,
  onToggleDocumentWidth,
  onSubmitProjectInitiation,
  onUpdateBlock,
  onUpdateCanvas,
  onUpdateList,
  onUpdateListItem,
}: {
  /** 业务上下文回喂包（优先级/证据/OntoCore/复盘）；透传给文档 Agent 请求，缺省即不回喂。 */
  businessContext?: DocumentAgentBusinessContext;
  documentAgentApi?: Pick<CognitiveOsBackendCommandApi, 'generateDocumentAgentDraft'>;
  /** 文档内容列宽度（标准 820 / 超宽 1120），缺省标准宽。 */
  documentWidth?: ChannelCanvasDocumentWidthKey;
  focusBlockId?: string;
  focusCanvasId?: string;
  managedAgents: ManagedAgentDefinition[];
  /** 离线编辑保护提示条数据源；mock 模式缺省（本地快照即真相，不显示离线条）。 */
  offlineSync?: {
    onRetrySync?: () => void;
    state: AppOfflineSyncState;
  };
  workspace: ChannelWorkspace;
  onCreateCanvas: () => string | undefined;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onCreateCanvasFromTemplate: (templateId: ChannelCanvasTemplateId) => string | undefined;
  onCreateList: (options?: ChannelListCreateOptions) => string | undefined;
  onCreateListItem: (listId: string, options?: { preserveActiveTab?: boolean }) => string | undefined;
  onCopyCanvas: (canvasId: string) => string | undefined;
  onDeleteCanvas: (canvasId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  /** 行动包写入类下游意图动作执行器（handoff→connector job、propose→opportunity）；缺省时降级为意图占位回执。 */
  onExecuteCanvasActionPacketDownstream?: (
    input: ChannelCanvasActionPacketDownstreamInput,
  ) => ChannelCanvasActionPacketDownstreamResult | undefined;
  onFocusBlockSettled?: (blockId: string) => void;
  onFocusCanvasSettled?: (canvasId: string) => void;
  /** 行动包经人工确认执行/拒绝后记录审计（缺省时仅执行与持久化，不记审计）。 */
  onRecordCanvasActionPacketDecision?: (payload: ChannelCanvasActionPacketDecisionPayload) => void;
  /** AI 草案经人工确认写入文档块后记录审计（缺省时仅写入不记审计）。 */
  onRecordCanvasAgentDraftApplied?: (payload: ChannelCanvasAgentDraftAppliedPayload) => void;
  /** 文档导出（PDF/Word/Markdown/长图）后记录审计（缺省时仅下载不记审计）。 */
  onRecordCanvasExported?: (payload: ChannelCanvasExportedPayload) => void;
  onRecordCanvasRecent: (canvasId: string) => void;
  /** OntoCore 实体解析器（backend 模式注入）；缺省时文档 `ontocore:` 来源为纯角标不弹卡。 */
  onResolveOntoCoreRefs?: (rids: string[]) => Promise<CognitiveOsOntoCoreResolveResult>;
  onToggleCanvasDefault: (canvasId: string) => 'set' | 'unset' | undefined;
  onToggleCanvasFavorite: (canvasId: string) => 'added' | 'removed' | undefined;
  onToggleCanvasPin: (canvasId: string) => 'pinned' | 'unpinned' | undefined;
  /** 文档工具区「宽度」切换（标准 / 超宽循环）；缺省时不渲染切换按钮。 */
  onToggleDocumentWidth?: () => void;
  onSubmitProjectInitiation?: (request: ProjectBrdCanvasSubmissionRequest) => ProjectBrdCanvasSubmissionResult | undefined;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateCanvas: (canvasId: string, patch: ChannelCanvasPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
}) {
  const workspaceMembers = useMemo(() => {
    const members = [...workspace.admins, ...workspace.participants, ...workspace.aiParticipants];
    return Array.from(new Map(members.map((member) => [member.id, member])).values());
  }, [workspace.admins, workspace.aiParticipants, workspace.participants]);
  const workspaceMemberNameById = useMemo(
    () => new Map(workspaceMembers.map((member) => [member.id, member.name])),
    [workspaceMembers],
  );
  const workspaceActorId = workspace.admins[0]?.id ?? workspace.participants[0]?.id ?? workspace.aiParticipants[0]?.id;
  const [isSlackShareOpen, setIsSlackShareOpen] = useState(false);
  const [isSlackMoreOpen, setIsSlackMoreOpen] = useState(false);
  const [isCanvasOutlineOpen, setIsCanvasOutlineOpen] = useState(false);
  const [isTemplateMenuOpen, setIsTemplateMenuOpen] = useState(false);
  const [canvasSidePanelMode, setCanvasSidePanelMode] = useState<CanvasSidePanelMode | null>(null);
  const [collaborationPanelState, dispatchCollaborationPanel] = useReducer(
    reduceChannelCanvasCollaborationPanel,
    initialChannelCanvasCollaborationPanelState,
  );
  const activeCollaborationTab = collaborationPanelState.activeTab;
  const handleCloseCollaborationPanel = useCallback(() => dispatchCollaborationPanel({ type: 'close' }), []);
  const [slackCanvasStatus, setSlackCanvasStatus] = useState(() => getInitialCanvasFocusStatus(focusBlockId));
  const [pendingBacklinkFocusBlockId, setPendingBacklinkFocusBlockId] = useState<string | undefined>();
  const [isDirectoryOpen, setIsDirectoryOpen] = useState(false);
  const [isDirectoryManagerOpen, setIsDirectoryManagerOpen] = useState(false);
  const lastFocusedBlockIdRef = useRef<string | undefined>(undefined);
  const [openCanvasIds, setOpenCanvasIds] = useState<string[]>(
    focusCanvasId ? [focusCanvasId] : workspace.canvases[0] ? [workspace.canvases[0].id] : [],
  );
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
  const {
    activeCanvas,
    activeCanvasBlocks,
    activeCanvasTitle,
    blocksByCanvasId,
    setActiveCanvasId,
  } = useChannelCanvasDocumentContext({
    focusCanvasId,
    onFocusCanvasSettled,
    workspace,
  });
  const activeCanvasCreatorLabel = activeCanvas
    ? workspaceMemberNameById.get(activeCanvas.createdBy) ?? activeCanvas.createdBy
    : '';
  const activeCanvasLastEditorLabel = activeCanvas
    ? workspaceMemberNameById.get(activeCanvas.updatedBy ?? activeCanvas.createdBy) ??
      activeCanvas.updatedBy ??
      activeCanvas.createdBy
    : '';
  const evidenceGapTargetList = useMemo(
    () =>
      workspace.lists.find((list) => list.status === 'active' && list.kind === 'experiment_tracker') ??
      workspace.lists.find((list) => list.status === 'active'),
    [workspace.lists],
  );
  const activeCanvasPathSegments = activeCanvas
    ? [...getChannelCanvasDirectoryPath(activeCanvas), activeCanvasTitle]
    : [];
  const visibleCanvasTemplates = useMemo(
    () =>
      workspace.channel.type === '项目型'
        ? channelCanvasTemplates
        : channelCanvasTemplates.filter((template) => template.id !== 'project_brd'),
    [workspace.channel.type],
  );
  const activeCanvasPinSourceRef = activeCanvas ? `canvas:${activeCanvas.id}` : '';
  const isActiveCanvasPinned = Boolean(
    activeCanvas &&
      workspace.pinnedItems.some(
        (item) => item.channelId === activeCanvas.channelId && item.sourceRef === activeCanvasPinSourceRef,
      ),
  );
  const isActiveCanvasDefault = Boolean(activeCanvas && isChannelDefaultCanvas(activeCanvas));
  const isActiveCanvasFavorited = Boolean(
    activeCanvas && isChannelCanvasFavoritedBy(activeCanvas, workspaceActorId),
  );
  const favoriteCanvasIds = useMemo(
    () =>
      workspaceActorId
        ? workspace.canvases
            .filter((canvas) => isChannelCanvasFavoritedBy(canvas, workspaceActorId))
            .map((canvas) => canvas.id)
        : [],
    [workspace.canvases, workspaceActorId],
  );
  const recentCanvases = useMemo(
    () => getRecentChannelCanvases({ actorId: workspaceActorId, canvases: workspace.canvases }),
    [workspace.canvases, workspaceActorId],
  );
  const lastRecordedCanvasIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!activeCanvas?.id || lastRecordedCanvasIdRef.current === activeCanvas.id) {
      return;
    }

    lastRecordedCanvasIdRef.current = activeCanvas.id;
    onRecordCanvasRecent(activeCanvas.id);
  }, [activeCanvas?.id, onRecordCanvasRecent]);
  const activeCanvasOutlineItems = useMemo(
    () => buildChannelCanvasDocumentOutlineItems(activeCanvasBlocks),
    [activeCanvasBlocks],
  );
  const activeCanvasBacklinks = useMemo(
    () =>
      activeCanvas
        ? buildChannelCanvasBacklinks({
            blocks: workspace.canvasBlocks,
            canvasId: activeCanvas.id,
            canvases: workspace.canvases,
          })
        : [],
    [activeCanvas, workspace.canvasBlocks, workspace.canvases],
  );
  const activeCanvasSourceSummary = useMemo(
    () => buildChannelCanvasSourceSummary({ blocks: activeCanvasBlocks }),
    [activeCanvasBlocks],
  );
  const isActiveCanvasProjectBrd = isProjectBrdCanvas(activeCanvas);
  const activeProjectBrdReadiness = useMemo(() => {
    if (!activeCanvas || !isActiveCanvasProjectBrd) {
      return undefined;
    }

    return reviewProjectBrdReadiness(
      buildProjectBrdDocumentFromCanvas({
        blocks: activeCanvasBlocks,
        canvas: activeCanvas,
        projectTitle: workspace.channel.name,
      }),
    );
  }, [activeCanvas, activeCanvasBlocks, isActiveCanvasProjectBrd, workspace.channel.name]);
  const isActiveCanvasProjectBrdSubmitted = Boolean(activeCanvas?.sourceRefs.includes(projectBrdSubmittedSourceRef));
  const isProjectBrdBlockDeletionLocked = useCallback(
    (block: ChannelCanvasBlock) =>
      Boolean(activeCanvas) &&
      !evaluateChannelCanvasBlockDeletion({
        block,
        canvas: activeCanvas,
      }).allowed,
    [activeCanvas],
  );
  const handleSubmitProjectInitiation = () => {
    if (!activeCanvas || !isActiveCanvasProjectBrd || !activeProjectBrdReadiness) {
      return;
    }

    const submissionResult = onSubmitProjectInitiation?.({
      blocks: activeCanvasBlocks,
      canvas: activeCanvas,
      readiness: activeProjectBrdReadiness,
    });

    const shouldMarkSubmitted = submissionResult?.submitted ?? true;

    if (shouldMarkSubmitted && !isActiveCanvasProjectBrdSubmitted) {
      onUpdateCanvas(activeCanvas.id, {
        sourceRefs: [...activeCanvas.sourceRefs, projectBrdSubmittedSourceRef],
        updatedBy: workspaceActorId,
      });
    }
    setSlackCanvasStatus(submissionResult?.statusMessage ?? '已提交立项申请，等待项目管理频道评审池处理');
  };
  const handleDeleteCanvasBlockRequest = useCallback(
    (blockId: string) => {
      const targetBlock = activeCanvasBlocks.find((block) => block.id === blockId);
      if (targetBlock && isProjectBrdBlockDeletionLocked(targetBlock)) {
        setSlackCanvasStatus('项目立项模板固定块不能删除，可编辑内容或新增补充块。');
        return;
      }

      onDeleteBlock(blockId);
    },
    [activeCanvasBlocks, isProjectBrdBlockDeletionLocked, onDeleteBlock],
  );
  const isCanvasSidePanelOpen = canvasSidePanelMode !== null;
  const {
    activeCanvasComments,
    documentCommentDraft,
    handleAddCanvasComment,
    handleReopenCanvasComment,
    handleReplyCanvasComment,
    handleResolveCanvasComment,
    handleSubmitDocumentComment,
    setDocumentCommentDraft,
  } = useChannelCanvasDocumentComments({
    activeCanvas,
    onUpdateCanvas,
  });
  /** 角标降噪（3.4）：来源数 / 评论数 / 固定锁标收敛为页边低调角标，hover 才现身；数据源沿用现有评论与 BRD 守卫。 */
  const canvasCommentCountByBlockId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const comment of activeCanvasComments) {
      if (comment.blockId) {
        counts.set(comment.blockId, (counts.get(comment.blockId) ?? 0) + 1);
      }
    }
    return counts;
  }, [activeCanvasComments]);
  const getBlockMarginBadges = useCallback(
    (block: ChannelCanvasBlock) =>
      buildChannelCanvasBlockMarginBadges({
        commentCount: canvasCommentCountByBlockId.get(block.id) ?? 0,
        isLocked: isProjectBrdBlockDeletionLocked(block),
        sourceRefCount: block.sourceRefs.length,
      }),
    [canvasCommentCountByBlockId, isProjectBrdBlockDeletionLocked],
  );
  const handleCreateEvidenceExcerptAnnotation = (excerpt: ChannelCanvasEvidenceExcerpt) => {
    const sourceSummary = excerpt.sourceRefs.slice(0, 2).join('、') || '待补来源';
    const comment = handleAddCanvasComment({
      anchorText: excerpt.text,
      scope: 'annotation',
      text: `证据摘录待复核：${excerpt.label}；来源 ${sourceSummary}`,
    });
    if (comment) {
      setSlackCanvasStatus('已将摘录加入文档批注');
      return true;
    }

    return false;
  };
  const buildEvidenceGapFieldValues = (list: ChannelList, title: string) =>
    Object.fromEntries(
      list.fields.flatMap((field) => {
        if (['decision', 'hypothesis', 'name', 'title'].includes(field.id)) {
          return [[field.id, title]];
        }
        if (field.id === 'metric') {
          return [[field.id, '补齐可追溯来源']];
        }
        return [];
      }),
    );
  const handleCreateEvidenceGapListItem = (gap: ChannelCanvasEvidenceGap) => {
    if (!evidenceGapTargetList) {
      setSlackCanvasStatus('先创建频道 List 后再生成待补项');
      return false;
    }

    const createdItemId = onCreateListItem(evidenceGapTargetList.id, { preserveActiveTab: true });
    if (!createdItemId) {
      setSlackCanvasStatus('未能创建待补证据 List 项');
      return false;
    }

    const title = `补证据：${gap.label}`;
    onUpdateListItem(createdItemId, {
      fieldValues: buildEvidenceGapFieldValues(evidenceGapTargetList, title),
      title,
    });
    setSlackCanvasStatus(`已写入 ${evidenceGapTargetList.title}`);
    return true;
  };
  const handleAddBlockOperationComment = (comment: Parameters<typeof handleAddCanvasComment>[0]) => {
    const createdComment = handleAddCanvasComment(comment);
    if (createdComment) {
      dispatchCollaborationPanel({ tab: 'comments', type: 'openTab' });
      setCanvasSidePanelMode(null);
      setSlackCanvasStatus('已为文档块添加评论');
    }
    return createdComment;
  };
  const focusCanvasBlock = useCallback(
    (blockId: string, statusLabel = '已定位文档块') => {
      selectSingleBlock(blockId);
      setIsCanvasOutlineOpen(false);
      setSlackCanvasStatus(statusLabel);

      if (typeof window === 'undefined') {
        return;
      }

      window.requestAnimationFrame(() => {
        const targetBlockElement = Array.from(document.querySelectorAll<HTMLElement>('[data-canvas-block-id]')).find(
          (element) => element.dataset.canvasBlockId === blockId,
        );
        targetBlockElement?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
        targetBlockElement?.focus?.({ preventScroll: true });
      });
    },
    [selectSingleBlock],
  );
  const handleCopyBlockLink = (block: ChannelCanvasBlock) => {
    const blockLink = buildChannelArtifactPageUrl({
      artifactId: block.canvasId,
      blockId: block.id,
      channelId: workspace.channel.id,
      kind: 'canvas',
    });
    void navigator.clipboard?.writeText(blockLink).catch(() => undefined);
    setSlackCanvasStatus('已复制块链接');
  };
  const handleSelectCanvasOutlineBlock = (blockId: string) => {
    focusCanvasBlock(blockId);
  };
  const legacyHashPrefix = '#channel-canvas-block=';
  const legacyFocusBlockId =
    typeof window !== 'undefined' && window.location.hash.startsWith(legacyHashPrefix)
      ? decodeURIComponent(window.location.hash.slice(legacyHashPrefix.length))
      : undefined;
  const artifactHashRequest =
    typeof window !== 'undefined' ? parseChannelArtifactPageHash(window.location.hash) : undefined;
  const artifactHashBlockId =
    artifactHashRequest?.kind === 'canvas' && artifactHashRequest.artifactId === activeCanvas?.id
      ? artifactHashRequest.blockId
      : undefined;
  const requestedFocusBlockId = pendingBacklinkFocusBlockId ?? focusBlockId ?? artifactHashBlockId ?? legacyFocusBlockId;
  const visibleSelectedBlockIds = useMemo(() => {
    if (!requestedFocusBlockId || !activeCanvasBlocks.some((block) => block.id === requestedFocusBlockId)) {
      return selectedBlockIds;
    }

    return Array.from(new Set([...selectedBlockIds, requestedFocusBlockId]));
  }, [activeCanvasBlocks, requestedFocusBlockId, selectedBlockIds]);

  useEffect(() => {
    const targetBlockId = requestedFocusBlockId;
    if (!targetBlockId) {
      lastFocusedBlockIdRef.current = undefined;
      return undefined;
    }
    if (!activeCanvasBlocks.some((block) => block.id === targetBlockId)) {
      return undefined;
    }
    if (lastFocusedBlockIdRef.current === targetBlockId) {
      return undefined;
    }

    if (typeof window === 'undefined') {
      return undefined;
    }

    const focusTimer = window.setTimeout(() => {
      if (lastFocusedBlockIdRef.current === targetBlockId) {
        return;
      }

      lastFocusedBlockIdRef.current = targetBlockId;
      focusCanvasBlock(targetBlockId);
      onFocusBlockSettled?.(targetBlockId);
      if (pendingBacklinkFocusBlockId === targetBlockId) {
        setPendingBacklinkFocusBlockId(undefined);
        setSlackCanvasStatus('已定位引用块');
      }

      if (legacyFocusBlockId || artifactHashBlockId) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      }
    });

    return () => window.clearTimeout(focusTimer);
  }, [
    activeCanvasBlocks,
    artifactHashBlockId,
    focusCanvasBlock,
    legacyFocusBlockId,
    onFocusBlockSettled,
    pendingBacklinkFocusBlockId,
    requestedFocusBlockId,
  ]);
  const {
    deleteBlockCandidate,
    handleBlockShortcutKeyDown,
    handleCancelDeleteBlocks,
    handleDeleteBlocks,
    handleDismissDeletedBlocks,
    handleMergeBlockWithPrevious,
    handleMoveCaretToAdjacentBlock,
    handleReorderBlock,
    handleRestoreDeletedBlocks,
    handleSplitBlock,
    recentlyDeletedBlocks,
    renderBlockOperationToolbar,
  } = useChannelCanvasBlockOperations({
    activeCanvas,
    activeCanvasBlocks,
    onAddComment: handleAddBlockOperationComment,
    onCopyBlockLink: handleCopyBlockLink,
    onCreateBlock,
    onDeleteBlock: handleDeleteCanvasBlockRequest,
    onStatusChange: setSlackCanvasStatus,
    onUpdateBlock,
    isBlockDeletionLocked: isProjectBrdBlockDeletionLocked,
    selectSingleBlock,
    selectedBlockId,
    selectedBlockIds,
    setBlockLineSelectionSegments,
    setSelectedBlockIds,
  });
  const {
    activeCanvasCurrentVersion,
    activeCanvasVersions,
    checkedVersionIds,
    compareCanvasVersion,
    deleteCanvasCandidate,
    handleCancelDeleteDocument,
    handleCloseMaximizedDocument,
    handleCloseVersionHistory,
    handleCompareWithVersion,
    handleConfirmDeleteDocument,
    handleCopyDocument,
    handleCreateDocument,
    handleExportDocument,
    handleMaximizeDocument,
    handleOpenVersionHistory,
    handleRequestDeleteDocument,
    handleRestoreVersion,
    handleSaveCurrentVersion,
    handleSelectVersion,
    handleToggleDocumentMenu,
    handleToggleVersionComparison,
    isDocumentMaximized,
    isDocumentMenuOpen,
    isVersionHistoryOpen,
    selectedCanvasVersion,
  } = useChannelCanvasDocumentLifecycle({
    activeCanvas,
    activeCanvasBlocks,
    canvases: workspace.canvases,
    exportOptions: {
      creatorLabel: activeCanvasCreatorLabel,
      lastEditorLabel: activeCanvasLastEditorLabel,
      listItems: workspace.listItems,
      lists: workspace.lists,
      pathSegments: activeCanvasPathSegments,
    },
    onCreateBlock,
    onCreateCanvas,
    onCopyCanvas,
    onDeleteBlock: handleDeleteCanvasBlockRequest,
    onDeleteCanvas,
    onRecordExported: onRecordCanvasExported,
    onSelectCanvas: (canvasId) => {
      setActiveCanvasId(canvasId);
      if (canvasId) {
        setOpenCanvasIds((current) => (current.includes(canvasId) ? current : [...current, canvasId]));
      }
    },
    onUpdateBlock,
    onUpdateCanvas,
    selectSingleBlock,
  });
  const collaborationPanelBadges = useMemo(
    () =>
      buildChannelCanvasCollaborationPanelBadges({
        comments: activeCanvasComments,
        sourceRefs: activeCanvas
          ? [...activeCanvas.sourceRefs, ...activeCanvasBlocks.flatMap((block) => block.sourceRefs)]
          : [],
        versionCount: activeCanvasVersions.length,
      }),
    [activeCanvas, activeCanvasBlocks, activeCanvasComments, activeCanvasVersions.length],
  );
  const visibleOpenCanvasIds = (() => {
    const validCanvasIds = new Set(workspace.canvases.map((canvas) => canvas.id));
    const filtered = openCanvasIds.filter((canvasId) => validCanvasIds.has(canvasId));
    if (activeCanvas?.id && !filtered.includes(activeCanvas.id)) {
      filtered.push(activeCanvas.id);
    }
    return filtered.length > 0 ? filtered : (workspace.canvases[0] ? [workspace.canvases[0].id] : []);
  })();

  const handleSelectCanvas = (canvasId?: string) => {
    setActiveCanvasId(canvasId);
    if (canvasId) {
      setOpenCanvasIds((current) => (current.includes(canvasId) ? current : [...current, canvasId]));
    }
  };

  const handleOpenCanvasBacklink = (backlink: ChannelCanvasBacklink) => {
    setActiveCanvasId(backlink.canvasId);
    setOpenCanvasIds((current) => (current.includes(backlink.canvasId) ? current : [...current, backlink.canvasId]));
    setPendingBacklinkFocusBlockId(backlink.blockId);
    setIsCanvasOutlineOpen(false);
    setSlackCanvasStatus('已打开引用文档');
  };
  const handleFocusCanvasSourceGroup = (group: ChannelCanvasSourceSummaryGroup) => {
    const targetBlockId = group.blockIds[0];
    if (!targetBlockId) {
      return;
    }

    focusCanvasBlock(targetBlockId, '已定位引用来源块');
  };
  const handleFocusCanvasUnsourcedBlock = (blockId: string) => {
    focusCanvasBlock(blockId, '已定位待补来源块');
  };

  const handleCloseCanvasTab = (canvasId: string) => {
    setOpenCanvasIds((current) => {
      if (current.length <= 1) {
        return current;
      }

      const nextOpenCanvasIds = current.filter((id) => id !== canvasId);
      if (activeCanvas?.id === canvasId) {
        setActiveCanvasId(nextOpenCanvasIds[nextOpenCanvasIds.length - 1]);
      }

      return nextOpenCanvasIds;
    });
  };

  const handleReorderCanvasTabs = (sourceCanvasId: string, targetCanvasId: string) => {
    if (sourceCanvasId === targetCanvasId) {
      return;
    }

    setOpenCanvasIds((current) => {
      const validCanvasIds = current.filter((canvasId) => workspace.canvases.some((canvas) => canvas.id === canvasId));
      if (activeCanvas?.id && !validCanvasIds.includes(activeCanvas.id)) {
        validCanvasIds.push(activeCanvas.id);
      }

      const sourceIndex = validCanvasIds.indexOf(sourceCanvasId);
      const targetIndex = validCanvasIds.indexOf(targetCanvasId);
      if (sourceIndex < 0 || targetIndex < 0) {
        return current;
      }

      const nextCanvasIds = [...validCanvasIds];
      const [movedCanvasId] = nextCanvasIds.splice(sourceIndex, 1);
      nextCanvasIds.splice(targetIndex, 0, movedCanvasId);
      return nextCanvasIds;
    });
  };

  const handleOpenCanvasInNewPage = (canvasId: string) => {
    if (typeof window === 'undefined') {
      return;
    }

    window.open(
      buildChannelArtifactPageUrl({
        artifactId: canvasId,
        channelId: workspace.channel.id,
        kind: 'canvas',
      }),
      '_blank',
      'noopener,noreferrer',
    );
  };

  const handleRenameCanvas = (canvasId: string, title: string) => {
    onUpdateCanvas(canvasId, { title, updatedBy: workspaceActorId });
  };

  const handleRenameDirectorySegment = (path: string[], title: string) => {
    const nextTitle = title.trim();
    if (!nextTitle) {
      return;
    }

    const prefix = path.join('/');
    for (const canvas of workspace.canvases) {
      const currentPath = getChannelCanvasDirectoryPath(canvas);
      if (currentPath.slice(0, path.length).join('/') !== prefix) {
        continue;
      }

      const nextPath = [...currentPath];
      nextPath[path.length - 1] = nextTitle;
      onUpdateCanvas(canvas.id, { directoryPath: nextPath, updatedBy: workspaceActorId });
    }
  };

  const handleMoveCanvasToDirectory = (directoryPath: string[]) => {
    if (!activeCanvas) {
      return;
    }

    onUpdateCanvas(activeCanvas.id, { directoryPath, updatedBy: workspaceActorId });
    setIsDirectoryManagerOpen(false);
    setIsDirectoryOpen(true);
  };

  const handleCreateDocumentFromTemplate = (templateId: ChannelCanvasTemplateId) => {
    const canvasId = onCreateCanvasFromTemplate(templateId);
    if (!canvasId) {
      setSlackCanvasStatus('未能从模板创建文档');
      return;
    }

    setActiveCanvasId(canvasId);
    setOpenCanvasIds((current) => (current.includes(canvasId) ? current : [...current, canvasId]));
    selectSingleBlock(undefined);
    setIsTemplateMenuOpen(false);
    setIsDirectoryOpen(true);
    setSlackCanvasStatus('已从模板创建文档');
  };

  const directoryEntries = useMemo(() => getChannelCanvasDirectoryEntries(workspace.canvases), [workspace.canvases]);
  const {
    activeAgentProfile,
    agentChat,
    agentDraftPreview,
    handleApplyAgentDraftPreview,
    handleAskAgentInEmptyBlock,
    handleChangeAgentChatPrompt,
    handleCloseAgentChat,
    handleDiscardAgentDraftPreview,
    handleGenerateAgentDocumentContent,
    handleInviteAgentToDocumentDiscussion,
    handleRegenerateAgentDraftPreview,
    handleRewriteAgentDocumentSelection,
    handleStartAgentDocumentReview,
  } = useChannelCanvasAgentChat({
    activeCanvas,
    activeCanvasBlocks,
    activeCanvasTitle,
    businessContext,
    documentAgentApi,
    onCreateBlock,
    onRecordAgentDraftApplied: onRecordCanvasAgentDraftApplied,
    onResolveOntoCoreRefs,
    onUpdateBlock,
    selectSingleBlock,
  });
  /** 打开右栏指定 tab（幂等）：与旧文档辅助栏（讨论/权限浮层）互斥；Agent tab 无会话时自动启用默认文档 Agent。 */
  const openCollaborationTab = (tab: ChannelCanvasCollaborationTab) => {
    if (tab === 'agent' && !agentChat) {
      handleInviteAgentToDocumentDiscussion(channelCanvasDefaultDocumentAgentKey);
    }
    dispatchCollaborationPanel({ tab, type: 'openTab' });
    setCanvasSidePanelMode(null);
    setIsSlackShareOpen(false);
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  /** 顶部入口按钮：点击未开 tab=打开（互斥切换），点击已开 tab=关闭右栏。 */
  const handleToggleCollaborationTab = (tab: ChannelCanvasCollaborationTab) => {
    if (tab === 'agent' && activeCollaborationTab !== 'agent' && !agentChat) {
      handleInviteAgentToDocumentDiscussion(channelCanvasDefaultDocumentAgentKey);
    }
    dispatchCollaborationPanel({ tab, type: 'toggleTab' });
    setCanvasSidePanelMode(null);
    setIsSlackShareOpen(false);
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  /** 文档内邀请 Agent（/ 菜单、快捷插入行）后，右栏 Agent tab 即为对话挂载点。 */
  const handleInviteAgentToDocumentFromEditor = (roleKey: ChannelCanvasRoleAgentKey) => {
    handleInviteAgentToDocumentDiscussion(roleKey);
    dispatchCollaborationPanel({ tab: 'agent', type: 'openTab' });
    setCanvasSidePanelMode(null);
  };
  // 预览卡是临时 UI 态（不落快照）：仅在当前文档且草案未确认/未丢弃时渲染。
  const visibleAgentDraftPreview =
    isChannelCanvasAiPreviewPending(agentDraftPreview) && agentDraftPreview.canvasId === activeCanvas?.id
      ? agentDraftPreview
      : undefined;
  const agentDraftPreviewAnchorBlockId = visibleAgentDraftPreview
    ? getChannelCanvasAiPreviewAnchorBlockId(visibleAgentDraftPreview)
    : undefined;
  const renderAgentDraftPreviewCard = visibleAgentDraftPreview
    ? () => (
        <ChannelCanvasAiPreviewCard
          preview={visibleAgentDraftPreview}
          onApply={handleApplyAgentDraftPreview}
          onDiscard={handleDiscardAgentDraftPreview}
          onRegenerate={() => void handleRegenerateAgentDraftPreview()}
        />
      )
    : undefined;
  /** 浮栏「AI 改写」：选区文本→默认文档 Agent 改写草案，预览卡锚定所在块；对话在右栏 Agent tab 展示。 */
  const handleRequestBlockAiRewrite = (block: ChannelCanvasBlock, context: { selectedText: string }) => {
    dispatchCollaborationPanel({ tab: 'agent', type: 'openTab' });
    setCanvasSidePanelMode(null);
    void handleRewriteAgentDocumentSelection({ blockId: block.id, selectedText: context.selectedText });
  };
  /** 空行空格唤起 Ask AI：prompt→默认文档 Agent 草案，确认「替换原文」即空块原地写入；对话在右栏 Agent tab 展示。 */
  const handleAskAiInEmptyBlock = (block: ChannelCanvasBlock, prompt: string) => {
    dispatchCollaborationPanel({ tab: 'agent', type: 'openTab' });
    setCanvasSidePanelMode(null);
    void handleAskAgentInEmptyBlock({ blockId: block.id, prompt });
  };
  const handleRequestEvidenceGapAgentReview = (gap: ChannelCanvasEvidenceGap) => {
    const prompt = [
      `请从数据分析师视角审阅当前文档的证据缺口：${gap.label}`,
      `文档：${activeCanvasTitle}`,
      '请输出：需要补充的数据来源、可验证指标、最小实验或访谈方法，以及哪些结论应保持低置信度。',
      '先给审阅建议，不要直接假设缺失证据已经存在。',
    ].join('\n');
    handleStartAgentDocumentReview('data_analyst', prompt);
    dispatchCollaborationPanel({ tab: 'agent', type: 'openTab' });
    setCanvasSidePanelMode(null);
    setSlackCanvasStatus('已打开数据分析师 Agent 审阅请求');
    return true;
  };
  const {
    documentDiscussionAvailableAgentKeys,
    documentDiscussionAvailableManagedAgents,
    documentDiscussionAvailableMembers,
    documentDiscussionDraft,
    documentDiscussionManagedAgents,
    documentDiscussionMembers,
    documentDiscussionMessages,
    documentDiscussionRoleKeys,
    handleAddDocumentDiscussionAgent,
    handleAddDocumentDiscussionManagedAgent,
    handleAddDocumentDiscussionMember,
    handleAppendDocumentDiscussionAgentMessage,
    handleConfirmDocumentDiscussionActionPacket,
    handleRejectDocumentDiscussionActionPacket,
    handleSubmitDocumentDiscussionMessage,
    handleToggleDocumentDiscussionAgentPicker,
    handleToggleDocumentDiscussionMemberPicker,
    isDocumentDiscussionAgentPickerOpen,
    isDocumentDiscussionMemberPickerOpen,
    setDocumentDiscussionDraft,
  } = useChannelCanvasDocumentDiscussion({
    activeCanvas,
    activeCanvasBlocks,
    managedAgents,
    onCreateBlock,
    onCreateListItem,
    onExecuteActionPacketDownstream: onExecuteCanvasActionPacketDownstream,
    onRecordActionPacketDecision: onRecordCanvasActionPacketDecision,
    onResolveOntoCoreRefs,
    onUpdateBlock,
    onUpdateCanvas,
    onUpdateListItem,
    selectSingleBlock,
    workspace,
  });
  const {
    closeInlineSlashCommand,
    handleApplyCaretSlashCommandOption,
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
    onInviteAgentToDocumentDiscussion: handleInviteAgentToDocumentFromEditor,
    onUpdateBlock,
    selectSingleBlock,
  });
  const handleSlackCopyShareLink = () => {
    setSlackCanvasStatus('已复制文档链接');
    setIsSlackShareOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  const handleSlackSaveVersion = () => {
    handleSaveCurrentVersion();
    setSlackCanvasStatus('已保存当前版本');
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  /** ⋯ 菜单「导出」组：四种格式共用现有导出通道（下载 + 审计），仅状态文案区分格式。 */
  const handleSlackExport = (format: ChannelCanvasExportFormat = 'pdf') => {
    const exportLabelByFormat: Record<ChannelCanvasExportFormat, string> = {
      docx: '已导出 Word 文档',
      image: '已导出文档长图',
      markdown: '已导出 Markdown 文档',
      pdf: '已导出 PDF 文档',
    };
    handleExportDocument(format);
    setSlackCanvasStatus(exportLabelByFormat[format]);
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  /** ⋯ 菜单「文档」组：复制块链接映射块工具栏既有能力，作用于当前选中块（缺省第一个块）。 */
  const handleSlackCopyActiveBlockLink = () => {
    const targetBlock =
      activeCanvasBlocks.find((block) => block.id === selectedBlockId) ?? activeCanvasBlocks[0];
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
    if (!targetBlock) {
      setSlackCanvasStatus('当前文档没有可复制链接的块');
      return;
    }
    handleCopyBlockLink(targetBlock);
  };
  /** ⋯ 菜单「文档」组：分享与权限映射既有权限面板（ChannelArtifactPermissionsPanel）。 */
  const handleSlackOpenSharingPermissions = () => {
    setCanvasSidePanelMode('sharing');
    dispatchCollaborationPanel({ type: 'close' });
    setSlackCanvasStatus('已打开分享与权限');
    setIsSlackShareOpen(false);
    setIsSlackMoreOpen(false);
  };
  /** ⋯ 菜单「文档」组：全屏映射既有最大化文档能力。 */
  const handleSlackMaximizeDocument = () => {
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
    handleMaximizeDocument();
  };
  const handleSlackToggleCanvasPin = () => {
    if (!activeCanvas) {
      return;
    }

    const result = onToggleCanvasPin(activeCanvas.id);
    setSlackCanvasStatus(
      result === 'pinned' ? '已固定文档到频道' : result === 'unpinned' ? '已取消固定文档' : '未能固定文档',
    );
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  const handleSlackToggleCanvasDefault = () => {
    if (!activeCanvas) {
      return;
    }

    const result = onToggleCanvasDefault(activeCanvas.id);
    setSlackCanvasStatus(
      result === 'set' ? '已设为频道默认文档' : result === 'unset' ? '已取消默认文档' : '未能设置默认文档',
    );
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  const handleSlackToggleCanvasFavorite = () => {
    if (!activeCanvas) {
      return;
    }

    const result = onToggleCanvasFavorite(activeCanvas.id);
    setSlackCanvasStatus(
      result === 'added' ? '已收藏文档' : result === 'removed' ? '已取消收藏文档' : '未能收藏文档',
    );
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  const handleToggleCanvasSidePanel = (mode: CanvasSidePanelMode) => {
    setCanvasSidePanelMode((current) => (current === mode ? null : mode));
    dispatchCollaborationPanel({ type: 'close' });
    setIsSlackShareOpen(false);
    setIsSlackMoreOpen(false);
    setIsCanvasOutlineOpen(false);
  };
  const isCollaborationPanelVisible = Boolean(activeCanvas && activeCollaborationTab);
  /** 右栏四入口（带计数徽标），文档工具区与最大化顶栏共用同一组按钮。 */
  const renderCollaborationEntryButtons = () => (
    <>
      <button
        aria-label={activeCollaborationTab === 'comments' ? '收起文档评论' : '打开文档评论'}
        className={activeCollaborationTab === 'comments' ? 'active' : undefined}
        onClick={() => handleToggleCollaborationTab('comments')}
        title={activeCollaborationTab === 'comments' ? '收起文档评论' : '打开文档评论'}
        type="button"
      >
        <MessageSquareText size={15} aria-hidden="true" />
        评论
        <span className="slack-canvas-collaboration-count">{collaborationPanelBadges.comments}</span>
      </button>
      <button
        aria-label={activeCollaborationTab === 'evidence' ? '收起证据工作台' : '打开证据工作台'}
        className={activeCollaborationTab === 'evidence' ? 'active' : undefined}
        onClick={() => handleToggleCollaborationTab('evidence')}
        title={activeCollaborationTab === 'evidence' ? '收起证据工作台' : '打开证据工作台'}
        type="button"
      >
        <NotebookTabs size={15} aria-hidden="true" />
        证据
        <span className="slack-canvas-collaboration-count">{collaborationPanelBadges.evidence}</span>
      </button>
      <button
        aria-label={activeCollaborationTab === 'versions' ? '收起版本历史' : '打开版本历史'}
        className={activeCollaborationTab === 'versions' ? 'active' : undefined}
        onClick={() => handleToggleCollaborationTab('versions')}
        title={activeCollaborationTab === 'versions' ? '收起版本历史' : '打开版本历史'}
        type="button"
      >
        <History size={15} aria-hidden="true" />
        版本
        <span className="slack-canvas-collaboration-count">{collaborationPanelBadges.versions}</span>
      </button>
      <button
        aria-label={activeCollaborationTab === 'agent' ? '收起文档 Agent' : '打开文档 Agent'}
        className={activeCollaborationTab === 'agent' ? 'active' : undefined}
        onClick={() => handleToggleCollaborationTab('agent')}
        title={activeCollaborationTab === 'agent' ? '收起文档 Agent' : '打开文档 Agent'}
        type="button"
      >
        <Sparkles size={15} aria-hidden="true" />
        Agent
      </button>
    </>
  );
  /** 右栏容器：互斥单开，评论/证据/版本/Agent 现有面板原样挂载；文档路径与最大化路径二选一渲染。 */
  const collaborationPanelNode =
    activeCanvas && activeCollaborationTab ? (
      <ChannelCanvasCollaborationPanel
        activeTab={activeCollaborationTab}
        badges={collaborationPanelBadges}
        onClose={handleCloseCollaborationPanel}
        onSelectTab={openCollaborationTab}
      >
        <Suspense fallback={<div className="slack-canvas-side-panel-loading">正在加载文档协作栏...</div>}>
          {activeCollaborationTab === 'comments' ? (
            <aside className="slack-canvas-comment-dock" aria-label="Slack 式文档评论抽屉" role="complementary">
              <ChannelCanvasDocumentComments
                activeCanvasTitle={activeCanvasTitle}
                comments={activeCanvasComments}
                draft={documentCommentDraft}
                onChangeDraft={setDocumentCommentDraft}
                onFocusBlock={focusCanvasBlock}
                onReopen={handleReopenCanvasComment}
                onReply={handleReplyCanvasComment}
                onResolve={handleResolveCanvasComment}
                onSubmit={handleSubmitDocumentComment}
              />
            </aside>
          ) : null}
          {activeCollaborationTab === 'evidence' ? (
            <ChannelCanvasEvidenceWorkbench
              blocks={activeCanvasBlocks}
              canCreateGapListItem={Boolean(evidenceGapTargetList)}
              canvas={activeCanvas}
              gapListTargetLabel={evidenceGapTargetList?.title}
              messages={workspace.messages}
              onCreateAnnotation={handleCreateEvidenceExcerptAnnotation}
              onCreateGapListItem={handleCreateEvidenceGapListItem}
              onRequestGapAgentReview={handleRequestEvidenceGapAgentReview}
              onResolveOntoCoreRefs={onResolveOntoCoreRefs}
            />
          ) : null}
          {activeCollaborationTab === 'versions' ? (
            <ChannelCanvasCollaborationVersionsPanel
              activeCanvasTitle={activeCanvasTitle}
              currentVersion={activeCanvasCurrentVersion}
              selectedVersion={selectedCanvasVersion}
              versions={activeCanvasVersions}
              onOpenVersionHistoryDialog={handleOpenVersionHistory}
              onRestoreVersion={handleRestoreVersion}
              onSaveCurrentVersion={handleSaveCurrentVersion}
              onSelectVersion={handleSelectVersion}
            />
          ) : null}
          {activeCollaborationTab === 'agent' ? (
            agentChat && activeAgentProfile ? (
              <ChannelCanvasAgentChatPanel
                agentChat={agentChat}
                agentLabel={activeAgentProfile.label}
                agentPrompt={activeAgentProfile.prompt}
                onChangePrompt={handleChangeAgentChatPrompt}
                onClose={() => {
                  handleCloseAgentChat();
                  handleCloseCollaborationPanel();
                }}
                onConfirmAgentOutput={() => handleApplyAgentDraftPreview('insert_below')}
                onGenerate={() => void handleGenerateAgentDocumentContent()}
              />
            ) : (
              <p className="empty-note">从 / 菜单邀请 Agent，或选中正文使用 AI 改写，即可在这里继续对话。</p>
            )
          ) : null}
        </Suspense>
      </ChannelCanvasCollaborationPanel>
    ) : null;

  return (
    <section className="channel-work-artifacts slack-canvas-surface" aria-label="频道文档">
      <ChannelCanvasDirectMediaFileInputs onChange={handleDirectMediaFileChange} />
      {offlineSync ? (
        <ChannelCanvasOfflineBanner onRetrySync={offlineSync.onRetrySync} state={offlineSync.state} />
      ) : null}
      {workspace.canvases.length === 0 ? (
        <ChannelCanvasEmptyState onCreateDocument={handleCreateDocument} />
      ) : (
        <div className="slack-canvas-page">
          <div
            className={`slack-canvas-library-layout document-focused${isDirectoryOpen ? '' : ' directory-collapsed'}${
              isCollaborationPanelVisible && !isDocumentMaximized ? ' collaboration-open' : ''
            }`}
          >
            {isDirectoryOpen ? (
              <ChannelCanvasDocumentDirectory
                activeCanvasId={activeCanvas?.id}
                blocksByCanvasId={blocksByCanvasId}
                canvases={workspace.canvases}
                favoriteCanvasIds={favoriteCanvasIds}
                recentCanvases={recentCanvases}
                onRenameCanvas={handleRenameCanvas}
                onRenameDirectorySegment={handleRenameDirectorySegment}
                onSelectCanvas={handleSelectCanvas}
              />
            ) : null}
            <div className="slack-canvas-editor-panel document-focused">
              <div className="slack-canvas-topbar">
                <ChannelCanvasDocumentTabs
                  activeCanvasId={activeCanvas?.id}
                  blocksByCanvasId={blocksByCanvasId}
                  canvases={workspace.canvases}
                  isDirectoryOpen={isDirectoryOpen}
                  openCanvasIds={visibleOpenCanvasIds}
                  onCloseCanvas={handleCloseCanvasTab}
                  onOpenCanvasInNewPage={handleOpenCanvasInNewPage}
                  onReorderCanvasTabs={handleReorderCanvasTabs}
                  onSelectCanvas={handleSelectCanvas}
                  onToggleDirectory={() => setIsDirectoryOpen((current) => !current)}
                />
                <ChannelCanvasDocumentToolbar
                  isDocumentMenuOpen={isDocumentMenuOpen}
                  isTemplateMenuOpen={isTemplateMenuOpen}
                  onCopyDocument={handleCopyDocument}
                  onCreateDocument={handleCreateDocument}
                  onCreateDocumentFromTemplate={handleCreateDocumentFromTemplate}
                  onExportDocument={handleExportDocument}
                  onMaximizeDocument={handleMaximizeDocument}
                  onOpenDirectoryManager={() => {
                    if (isDocumentMenuOpen) {
                      handleToggleDocumentMenu();
                    }
                    setIsDirectoryManagerOpen(true);
                    setIsSlackMoreOpen(false);
                  }}
                  onOpenPermissions={() => {
                    if (isDocumentMenuOpen) {
                      handleToggleDocumentMenu();
                    }
                    setCanvasSidePanelMode('sharing');
                    dispatchCollaborationPanel({ type: 'close' });
                    setIsSlackShareOpen(false);
                    setIsSlackMoreOpen(false);
                  }}
                  onOpenVersionHistory={() => {
                    if (isDocumentMenuOpen) {
                      handleToggleDocumentMenu();
                    }
                    openCollaborationTab('versions');
                  }}
                  onRequestDeleteDocument={handleRequestDeleteDocument}
                  onSaveCurrentVersion={handleSaveCurrentVersion}
                  onToggleDocumentMenu={() => {
                    setIsTemplateMenuOpen(false);
                    handleToggleDocumentMenu();
                  }}
                  onToggleTemplateMenu={() => {
                    setIsTemplateMenuOpen((current) => !current);
                    if (isDocumentMenuOpen) {
                      handleToggleDocumentMenu();
                    }
                    setIsSlackShareOpen(false);
                    setIsSlackMoreOpen(false);
                    setIsCanvasOutlineOpen(false);
                  }}
                  templates={visibleCanvasTemplates}
                />
              </div>

              {activeCanvas && (
                <>
                  <section className="slack-canvas-action-strip" aria-label="Slack 式文档操作">
                    <div>
                      <strong>{activeCanvasTitle}</strong>
                      <span>{activeCanvasBlocks.length} 个块 · {activeCanvasComments.length} 条评论</span>
                    </div>
                    <div className="slack-canvas-action-buttons">
                      <ChannelCanvasDocumentOutlineMenu
                        activeBlockId={selectedBlockId}
                        isOpen={isCanvasOutlineOpen}
                        items={activeCanvasOutlineItems}
                        onClose={() => setIsCanvasOutlineOpen(false)}
                        onSelectItem={handleSelectCanvasOutlineBlock}
                        onToggle={() => {
                          setIsCanvasOutlineOpen((current) => !current);
                          setIsSlackShareOpen(false);
                          setIsSlackMoreOpen(false);
                        }}
                      />
                      {isActiveCanvasProjectBrd ? (
                        <>
                          {activeProjectBrdReadiness ? (
                            <span
                              aria-label="AI 立项预检"
                              className={`project-brd-readiness-chip ${activeProjectBrdReadiness.readyToSubmit ? 'ready' : 'blocked'}`}
                            >
                              AI 预检 {activeProjectBrdReadiness.score}% ·{' '}
                              {activeProjectBrdReadiness.readyToSubmit
                                ? '可提交'
                                : `${activeProjectBrdReadiness.findings.length} 项待补`}
                            </span>
                          ) : null}
                          <button
                            className={isActiveCanvasProjectBrdSubmitted ? 'active' : undefined}
                            onClick={handleSubmitProjectInitiation}
                            title={isActiveCanvasProjectBrdSubmitted ? '已申请立项' : '申请立项'}
                            type="button"
                          >
                            <Send size={15} aria-hidden="true" />
                            {isActiveCanvasProjectBrdSubmitted ? '已申请立项' : '申请立项'}
                          </button>
                        </>
                      ) : null}
                      <span className="slack-canvas-action-shell">
                        <button
                          aria-label="分享文档"
                          aria-expanded={isSlackShareOpen}
                          className={isSlackShareOpen || canvasSidePanelMode === 'sharing' ? 'active' : undefined}
                          onClick={() => {
                            setCanvasSidePanelMode('sharing');
                            dispatchCollaborationPanel({ type: 'close' });
                            setIsSlackShareOpen((current) => !current);
                            setIsSlackMoreOpen(false);
                            setIsCanvasOutlineOpen(false);
                          }}
                          title="分享文档"
                          type="button"
                        >
                          <Share2 size={15} aria-hidden="true" />
                          分享
                        </button>
                        {isSlackShareOpen && (
                          <div className="slack-canvas-popover" role="dialog" aria-label="分享文档">
                            <div className="slack-canvas-popover-heading">
                              <strong>分享到频道</strong>
                              <button aria-label="关闭分享菜单" onClick={() => setIsSlackShareOpen(false)} type="button">
                                <X size={14} aria-hidden="true" />
                              </button>
                            </div>
                            <p>使用当前频道权限分享文档，不改变 OntoCore 或 DeliveryHub 权威状态。</p>
                            <div className="slack-canvas-share-grid">
                              <span>{workspace.channel.name}</span>
                              <span>{workspace.admins.length + workspace.participants.length} members</span>
                              <span>{activeCanvas.sourceRefs.length} sources</span>
                            </div>
                            <button className="primary-action compact-action" onClick={handleSlackCopyShareLink} type="button">
                              复制文档链接
                            </button>
                          </div>
                        )}
                      </span>
                      <button
                        aria-label={canvasSidePanelMode === 'discussion' ? '收起文档讨论' : '打开文档讨论'}
                        className={canvasSidePanelMode === 'discussion' ? 'active' : undefined}
                        onClick={() => handleToggleCanvasSidePanel('discussion')}
                        title={canvasSidePanelMode === 'discussion' ? '收起文档讨论' : '打开文档讨论'}
                        type="button"
                      >
                        <MessageSquareText size={15} aria-hidden="true" />
                        讨论
                      </button>
                      {renderCollaborationEntryButtons()}
                      {onToggleDocumentWidth ? (
                        <button
                          aria-label="切换文档宽度"
                          className={documentWidth === 'wide' ? 'active' : undefined}
                          onClick={onToggleDocumentWidth}
                          title={getChannelCanvasDocumentWidthToggleTitle(documentWidth)}
                          type="button"
                        >
                          <MoveHorizontal size={15} aria-hidden="true" />
                          {getChannelCanvasDocumentWidth(documentWidth).label}
                        </button>
                      ) : null}
                      <button onClick={handleMaximizeDocument} type="button">
                        <Maximize2 size={15} aria-hidden="true" />
                        全屏
                      </button>
                      <span className="slack-canvas-action-shell">
                        <button
                          aria-expanded={isSlackMoreOpen}
                          className={isSlackMoreOpen ? 'active' : undefined}
                          onClick={() => {
                            setIsSlackMoreOpen((current) => !current);
                            setIsSlackShareOpen(false);
                            setIsCanvasOutlineOpen(false);
                          }}
                          type="button"
                        >
                          <MoreVertical size={15} aria-hidden="true" />
                          更多
                        </button>
                        {isSlackMoreOpen && (
                          <div className="slack-canvas-popover menu" role="menu" aria-label="文档 Slack 更多操作">
                            {/* 分组一 · 导出：四种格式全部映射既有导出通道（下载 + format 审计）。 */}
                            <span className="slack-canvas-menu-group-label" role="presentation">
                              导出
                            </span>
                            <button onClick={() => handleSlackExport('pdf')} role="menuitem" type="button">
                              <Download size={14} aria-hidden="true" />
                              导出 PDF
                            </button>
                            <button onClick={() => handleSlackExport('docx')} role="menuitem" type="button">
                              <Download size={14} aria-hidden="true" />
                              导出 Word (.docx)
                            </button>
                            <button onClick={() => handleSlackExport('markdown')} role="menuitem" type="button">
                              <Download size={14} aria-hidden="true" />
                              导出 Markdown
                            </button>
                            <button onClick={() => handleSlackExport('image')} role="menuitem" type="button">
                              <Download size={14} aria-hidden="true" />
                              导出长图
                            </button>
                            {/* 分组二 · 文档：全部映射既有能力（收藏/默认/固定/权限面板/块链接/最大化）。 */}
                            <span className="slack-canvas-menu-group-label" role="presentation">
                              文档
                            </span>
                            <button onClick={handleSlackSaveVersion} role="menuitem" type="button">
                              <Save size={14} aria-hidden="true" />
                              保存版本
                            </button>
                            <button onClick={handleSlackToggleCanvasFavorite} role="menuitem" type="button">
                              {isActiveCanvasFavorited ? (
                                <BookmarkCheck size={14} aria-hidden="true" />
                              ) : (
                                <Bookmark size={14} aria-hidden="true" />
                              )}
                              {isActiveCanvasFavorited ? '取消收藏' : '收藏文档'}
                            </button>
                            <button onClick={handleSlackToggleCanvasDefault} role="menuitem" type="button">
                              {isActiveCanvasDefault ? (
                                <StarOff size={14} aria-hidden="true" />
                              ) : (
                                <Star size={14} aria-hidden="true" />
                              )}
                              {isActiveCanvasDefault ? '取消默认打开' : '设为默认打开'}
                            </button>
                            <button onClick={handleSlackToggleCanvasPin} role="menuitem" type="button">
                              {isActiveCanvasPinned ? (
                                <PinOff size={14} aria-hidden="true" />
                              ) : (
                                <Pin size={14} aria-hidden="true" />
                              )}
                              {isActiveCanvasPinned ? '取消固定' : '固定到频道'}
                            </button>
                            <button onClick={handleSlackOpenSharingPermissions} role="menuitem" type="button">
                              <ShieldCheck size={14} aria-hidden="true" />
                              分享与权限
                            </button>
                            <button onClick={handleSlackCopyActiveBlockLink} role="menuitem" type="button">
                              <Share2 size={14} aria-hidden="true" />
                              复制块链接
                            </button>
                            <button onClick={handleSlackMaximizeDocument} role="menuitem" type="button">
                              <Maximize2 size={14} aria-hidden="true" />
                              全屏
                            </button>
                            <button
                              className="danger"
                              onClick={() => {
                                handleRequestDeleteDocument();
                                setIsSlackMoreOpen(false);
                              }}
                              role="menuitem"
                              type="button"
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              删除文档
                            </button>
                          </div>
                        )}
                      </span>
                    </div>
                    {slackCanvasStatus && <span className="slack-canvas-action-status">{slackCanvasStatus}</span>}
                  </section>
                  {recentlyDeletedBlocks && recentlyDeletedBlocks.length > 0 ? (
                    <ChannelCanvasDeletedBlockRestoreBar
                      blocks={recentlyDeletedBlocks}
                      onDismiss={handleDismissDeletedBlocks}
                      onRestore={handleRestoreDeletedBlocks}
                    />
                  ) : null}
                  <ChannelCanvasDocumentArticle
                    backlinks={activeCanvasBacklinks}
                    blockCount={activeCanvasBlocks.length}
                    canvas={activeCanvas}
                    creatorLabel={activeCanvasCreatorLabel}
                    lastEditorLabel={activeCanvasLastEditorLabel}
                    pathSegments={activeCanvasPathSegments}
                    sourceSummary={activeCanvasSourceSummary}
                    title={activeCanvasTitle}
                    widthKey={documentWidth}
                    onChangeTitle={(title) => onUpdateCanvas(activeCanvas.id, { title, updatedBy: workspaceActorId })}
                    onFocusSourceGroup={handleFocusCanvasSourceGroup}
                    onFocusUnsourcedBlock={handleFocusCanvasUnsourcedBlock}
                    onOpenBacklink={handleOpenCanvasBacklink}
                    onPaste={handleDocumentPaste}
                  >

              <ChannelCanvasDocumentBlockList
                aiPreviewAnchorBlockId={agentDraftPreviewAnchorBlockId}
                blocks={activeCanvasBlocks}
                canvasId={activeCanvas.id}
                dragSelectionScope={blockDragSelection?.scope}
                getBlockMarginBadges={getBlockMarginBadges}
                inlineSlashAnchorBlockId={inlineSlashAnchorBlockId}
                inlineSlashCommandInputRef={inlineSlashCommandInputRef}
                inlineSlashCommandValue={inlineSlashCommandValue}
                isInlineSlashAgentRoleMenuOpen={isInlineSlashAgentRoleMenuOpen}
                isInlineSlashCommandMenuOpen={isInlineSlashCommandMenuOpen}
                isNativeSelectionMode={isBlockNativeSelectionMode}
                lineSelectionSegments={blockLineSelectionSegments}
                listItems={workspace.listItems}
                lists={workspace.lists}
                renderAiPreviewCard={renderAgentDraftPreviewCard}
                selectedBlockId={selectedBlockId}
                selectedBlockIds={visibleSelectedBlockIds}
                showRefs={false}
                slashCommandOptions={visibleInlineSlashCommandOptions}
                variant="document"
                onAddBlock={onCreateBlock}
                onAddComment={handleAddCanvasComment}
                onApplyCaretSlashCommandOption={handleApplyCaretSlashCommandOption}
                onAskAi={handleAskAiInEmptyBlock}
                onBackToBlockTypes={handleInlineSlashCommandBackToBlockTypes}
                onBlockListPointerDown={handleBlockListDragSelectPointerDown}
                onChangeInlineSlashValue={handleInlineSlashCommandChange}
                onCloseInlineSlash={closeInlineSlashCommand}
                onCreateList={() => onCreateList({ preserveActiveTab: true })}
                onCreateListItem={onCreateListItem}
                onDeleteBlock={handleDeleteCanvasBlockRequest}
                onExitToInsertLine={openInlineSlashCommandAfterBlock}
                onFocusInlineSlash={handleInlineSlashCommandFocus}
                onInlineSlashKeyDown={handleInlineSlashCommandKeyDown}
                onInlineSlashPaste={handleDocumentPaste}
                onInviteAgent={handleInviteAgentFromSlashCommand}
                onMergeBlockWithPrevious={handleMergeBlockWithPrevious}
                onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
                onRenderOperationToolbar={renderBlockOperationToolbar}
                onReorderBlock={handleReorderBlock}
                onRequestAiRewrite={handleRequestBlockAiRewrite}
                onSelectBlock={handleSelectBlock}
                onSelectFromEditorFocus={selectBlockFromEditorFocus}
                onSelectInlineSlashOption={handleCreateBlockByOption}
                onSelectSingleBlock={selectSingleBlock}
                onShortcutKeyDown={handleBlockShortcutKeyDown}
                onSplitBlock={handleSplitBlock}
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

              {activeCanvas && isCanvasSidePanelOpen && (
                <aside className="slack-canvas-side-panel floating" aria-label="文档辅助栏">
                  <div className="slack-floating-panel-header">
                    <div>
                      <span>文档辅助栏</span>
                      <strong>{canvasSidePanelMode === 'discussion' ? '讨论' : '权限'}</strong>
                    </div>
                    <button
                      aria-label="收起文档辅助栏"
                      className="icon-button"
                      onClick={() => setCanvasSidePanelMode(null)}
                      title="收起文档辅助栏"
                      type="button"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                  <div className="slack-canvas-side-panel-tabs" role="tablist" aria-label="文档辅助栏模式">
                    <button
                      aria-selected={canvasSidePanelMode === 'discussion'}
                      className={canvasSidePanelMode === 'discussion' ? 'active' : undefined}
                      onClick={() => setCanvasSidePanelMode('discussion')}
                      role="tab"
                      type="button"
                    >
                      讨论
                    </button>
                    <button
                      aria-selected={canvasSidePanelMode === 'sharing'}
                      className={canvasSidePanelMode === 'sharing' ? 'active' : undefined}
                      onClick={() => setCanvasSidePanelMode('sharing')}
                      role="tab"
                      type="button"
                    >
                      权限
                    </button>
                  </div>
                  <div className="slack-canvas-side-panel-body">
                    <Suspense fallback={<div className="slack-canvas-side-panel-loading">正在加载文档辅助栏...</div>}>
                      {canvasSidePanelMode === 'discussion' ? (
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
                          onConfirmActionPacket={handleConfirmDocumentDiscussionActionPacket}
                          onRejectActionPacket={handleRejectDocumentDiscussionActionPacket}
                          onSubmitMessage={handleSubmitDocumentDiscussionMessage}
                          onToggleAgentPicker={handleToggleDocumentDiscussionAgentPicker}
                          onToggleMemberPicker={handleToggleDocumentDiscussionMemberPicker}
                        />
                      ) : null}
                      {canvasSidePanelMode === 'sharing' ? (
                        <ChannelArtifactPermissionsPanel
                          artifactTitle={activeCanvasTitle}
                          channel={workspace.channel}
                          kind="document"
                          members={workspaceMembers}
                          onChangePermissions={(permissions) => onUpdateCanvas(activeCanvas.id, { permissions })}
                          permissions={
                            activeCanvas.permissions ?? {
                              allowExport: true,
                              editorMemberIds: [activeCanvas.createdBy],
                              viewerMemberIds: [],
                              visibility: 'channel_members',
                            }
                          }
                          sourceCount={activeCanvas.sourceRefs.length}
                        />
                      ) : null}
                    </Suspense>
                  </div>
                </aside>
              )}
                  </ChannelCanvasDocumentArticle>
                </>
              )}
            </div>
            {!isDocumentMaximized ? collaborationPanelNode : null}
          </div>
        </div>
      )}
      {isDocumentMaximized && activeCanvas && (
        <ChannelCanvasMaximizedDocumentLayer
          actions={<div className="slack-canvas-action-buttons">{renderCollaborationEntryButtons()}</div>}
          sideRail={collaborationPanelNode}
          title={activeCanvasTitle}
          widthKey={documentWidth}
          onClose={handleCloseMaximizedDocument}
          onPaste={handleDocumentPaste}
        >
            <ChannelCanvasDocumentHeader
              blockCount={activeCanvasBlocks.length}
              canvas={activeCanvas}
              creatorLabel={activeCanvasCreatorLabel}
              lastEditorLabel={activeCanvasLastEditorLabel}
              pathSegments={activeCanvasPathSegments}
              showPurpose={false}
              showUpdatedAt={false}
              title={activeCanvasTitle}
              useCanvasStatusTone={false}
              onChangeTitle={(title) => onUpdateCanvas(activeCanvas.id, { title, updatedBy: workspaceActorId })}
            />
            {recentlyDeletedBlocks && recentlyDeletedBlocks.length > 0 ? (
              <ChannelCanvasDeletedBlockRestoreBar
                blocks={recentlyDeletedBlocks}
                onDismiss={handleDismissDeletedBlocks}
                onRestore={handleRestoreDeletedBlocks}
              />
            ) : null}
            <ChannelCanvasDocumentBlockList
              aiPreviewAnchorBlockId={agentDraftPreviewAnchorBlockId}
              blocks={activeCanvasBlocks}
              canvasId={activeCanvas.id}
              dragSelectionScope={blockDragSelection?.scope}
              getBlockMarginBadges={getBlockMarginBadges}
              inlineSlashAnchorBlockId={inlineSlashAnchorBlockId}
              inlineSlashCommandInputRef={inlineSlashCommandInputRef}
              inlineSlashCommandValue={inlineSlashCommandValue}
              isInlineSlashAgentRoleMenuOpen={isInlineSlashAgentRoleMenuOpen}
              isInlineSlashCommandMenuOpen={isInlineSlashCommandMenuOpen}
              isNativeSelectionMode={isBlockNativeSelectionMode}
              lineSelectionSegments={blockLineSelectionSegments}
              listItems={workspace.listItems}
              lists={workspace.lists}
              renderAiPreviewCard={renderAgentDraftPreviewCard}
              selectedBlockId={selectedBlockId}
              selectedBlockIds={visibleSelectedBlockIds}
              showRefs={false}
              slashCommandOptions={visibleInlineSlashCommandOptions}
              variant="maximized"
              onAddBlock={onCreateBlock}
              onAddComment={handleAddCanvasComment}
              onApplyCaretSlashCommandOption={handleApplyCaretSlashCommandOption}
              onAskAi={handleAskAiInEmptyBlock}
              onBackToBlockTypes={handleInlineSlashCommandBackToBlockTypes}
              onBlockListPointerDown={handleBlockListDragSelectPointerDown}
              onChangeInlineSlashValue={handleInlineSlashCommandChange}
              onCloseInlineSlash={closeInlineSlashCommand}
              onCreateList={() => onCreateList({ preserveActiveTab: true })}
              onCreateListItem={onCreateListItem}
              onDeleteBlock={handleDeleteCanvasBlockRequest}
              onExitToInsertLine={openInlineSlashCommandAfterBlock}
              onFocusInlineSlash={handleInlineSlashCommandFocus}
              onInlineSlashKeyDown={handleInlineSlashCommandKeyDown}
              onInlineSlashPaste={handleDocumentPaste}
              onInviteAgent={handleInviteAgentFromSlashCommand}
              onMergeBlockWithPrevious={handleMergeBlockWithPrevious}
              onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
              onRenderOperationToolbar={renderBlockOperationToolbar}
              onReorderBlock={handleReorderBlock}
              onRequestAiRewrite={handleRequestBlockAiRewrite}
              onSelectBlock={handleSelectBlock}
              onSelectFromEditorFocus={selectBlockFromEditorFocus}
              onSelectInlineSlashOption={handleCreateBlockByOption}
              onSelectSingleBlock={selectSingleBlock}
              onShortcutKeyDown={handleBlockShortcutKeyDown}
              onSplitBlock={handleSplitBlock}
              onUpdateBlock={onUpdateBlock}
              onUpdateList={onUpdateList}
              onUpdateListItem={onUpdateListItem}
            />
        </ChannelCanvasMaximizedDocumentLayer>
      )}
      {isVersionHistoryOpen && activeCanvas && (
        <Suspense fallback={<div className="modal-overlay">正在加载版本历史...</div>}>
          <ChannelCanvasVersionHistoryDialog
            activeCanvasCurrentVersion={activeCanvasCurrentVersion}
            activeCanvasTitle={activeCanvasTitle}
            activeCanvasVersions={activeCanvasVersions}
            checkedVersionIds={checkedVersionIds}
            compareCanvasVersion={compareCanvasVersion}
            selectedCanvasVersion={selectedCanvasVersion}
            onClose={handleCloseVersionHistory}
            onCompareWithVersion={handleCompareWithVersion}
            onRestoreVersion={handleRestoreVersion}
            onSaveCurrentVersion={handleSaveCurrentVersion}
            onSelectVersion={handleSelectVersion}
            onToggleVersionComparison={handleToggleVersionComparison}
          />
        </Suspense>
      )}
      {isDirectoryManagerOpen && activeCanvas ? (
        <Suspense fallback={<div className="modal-overlay">正在加载目录管理...</div>}>
          <ChannelCanvasDirectoryManagerDialog
            activeCanvasTitle={activeCanvasTitle}
            currentPath={getChannelCanvasDirectoryPath(activeCanvas)}
            directoryEntries={directoryEntries}
            onClose={() => setIsDirectoryManagerOpen(false)}
            onMoveCanvas={handleMoveCanvasToDirectory}
          />
        </Suspense>
      ) : null}
      <ChannelCanvasDeleteConfirmations
        deleteBlockCandidate={deleteBlockCandidate}
        deleteCanvasCandidate={deleteCanvasCandidate}
        onCancelDeleteBlocks={handleCancelDeleteBlocks}
        onCancelDeleteCanvas={handleCancelDeleteDocument}
        onConfirmDeleteBlocks={handleDeleteBlocks}
        onConfirmDeleteCanvas={handleConfirmDeleteDocument}
      />
    </section>
  );
}
