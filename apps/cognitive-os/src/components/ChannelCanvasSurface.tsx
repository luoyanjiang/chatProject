import {
  useEffect,
  useState,
  type KeyboardEvent,
} from 'react';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import type {
  ChannelCanvasBlock,
  ChannelWorkspace,
  ManagedAgentDefinition,
} from '../domain/types';
import {
  createUiTemporalIdPart,
  formatChannelDocumentTitle,
} from './channelWorkArtifactModel';
import {
  getChannelCanvasComments,
  getVisibleChannelCanvasSourceRefs,
  serializeChannelCanvasCommentRef,
  type ChannelCanvasComment,
} from './channelCanvasDiscussionModel';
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
import { ChannelCanvasAgentChatPanel } from './ChannelCanvasAgentChatPanel';
import { ChannelCanvasQuickInsert } from './ChannelCanvasQuickInsert';
import { useChannelCanvasAgentChat } from './useChannelCanvasAgentChat';
import { useChannelCanvasBlockSelection } from './useChannelCanvasBlockSelection';
import { getChannelCanvasBlockInsertionOrdersBelow } from './channelCanvasBlockModel';
import { useChannelCanvasBlockCreation } from './useChannelCanvasBlockCreation';
import { useChannelCanvasDocumentDiscussion } from './useChannelCanvasDocumentDiscussion';
import { useChannelCanvasDocumentLifecycle } from './useChannelCanvasDocumentLifecycle';

import type {
  ChannelCanvasBlockPatch,
  ChannelCanvasPatch,
  ChannelListCreateOptions,
  ChannelListItemPatch,
  ChannelListPatch,
} from './channelWorkArtifactTypes';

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
  const activeCanvasComments = activeCanvas ? getChannelCanvasComments(activeCanvas.sourceRefs) : [];
  const activeCanvasVisibleSourceRefs = activeCanvas ? getVisibleChannelCanvasSourceRefs(activeCanvas.sourceRefs) : [];
  const activeCanvasBlocks = activeCanvas
    ? [...(blocksByCanvasId.get(activeCanvas.id) ?? [])].sort((first, second) => first.order - second.order)
    : [];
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
    onCreateBlock,
    onCreateCanvas,
    onCopyCanvas,
    onDeleteBlock,
    onDeleteCanvas,
    onSelectCanvas: setActiveCanvasId,
    onUpdateBlock,
    onUpdateCanvas,
    selectSingleBlock,
  });
  const {
    activeAgentProfile,
    agentChat,
    handleChangeAgentChatPrompt,
    handleCloseAgentChat,
    handleGenerateAgentDocumentContent,
    handleInviteAgentToDocumentDiscussion,
  } = useChannelCanvasAgentChat({
    activeCanvas,
    activeCanvasBlocks,
    activeCanvasTitle,
    documentAgentApi,
    onCreateBlock,
    onUpdateBlock,
    selectSingleBlock,
  });
  const {
    activeDocumentDiscussionActionCandidate,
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
    handleCancelDocumentDiscussionAction,
    handleConfirmDocumentDiscussionAction,
    handleDocumentDiscussionAction,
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
    onUpdateBlock,
    onUpdateCanvas,
    onUpdateListItem,
    selectSingleBlock,
    workspace,
  });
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

  useEffect(() => {
    if (!inlineSlashAnchorBlockId) {
      return;
    }

    inlineSlashCommandInputRef.current?.focus();
  }, [inlineSlashAnchorBlockId, inlineSlashCommandInputRef]);

  const getSelectedOperationBlocks = (targetBlock: ChannelCanvasBlock) => {
    const selectedBlockIdSet = new Set(selectedBlockIds);
    const selectedBlocks = activeCanvasBlocks.filter((block) => selectedBlockIdSet.has(block.id));

    return selectedBlockIdSet.has(targetBlock.id) && selectedBlocks.length > 0 ? selectedBlocks : [targetBlock];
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
                  onMaximizeDocument={handleMaximizeDocument}
                  onOpenVersionHistory={handleOpenVersionHistory}
                  onRequestDeleteDocument={handleRequestDeleteDocument}
                  onSaveCurrentVersion={handleSaveCurrentVersion}
                  onToggleDocumentMenu={handleToggleDocumentMenu}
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
                  onChangePrompt={handleChangeAgentChatPrompt}
                  onClose={handleCloseAgentChat}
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
                onToggleAgentPicker={handleToggleDocumentDiscussionAgentPicker}
                onToggleMemberPicker={handleToggleDocumentDiscussionMemberPicker}
              />
            ) : null}
              <ChannelCanvasDocumentActionConfirmation
                actionCandidate={activeDocumentDiscussionActionCandidate}
                onCancel={handleCancelDocumentDiscussionAction}
                onConfirm={handleConfirmDocumentDiscussionAction}
              />
	          </div>
	        </div>
      )}
      {isDocumentMaximized && activeCanvas && (
        <ChannelCanvasMaximizedDocumentLayer
          title={activeCanvasTitle}
          onClose={handleCloseMaximizedDocument}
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
          onClose={handleCloseVersionHistory}
          onCompareWithVersion={handleCompareWithVersion}
          onRestoreVersion={handleRestoreVersion}
          onSaveCurrentVersion={handleSaveCurrentVersion}
          onSelectVersion={handleSelectVersion}
          onToggleVersionComparison={handleToggleVersionComparison}
        />
      )}
      <ChannelCanvasDeleteConfirmations
        deleteBlockCandidate={deleteBlockCandidate}
        deleteCanvasCandidate={deleteCanvasCandidate}
        onCancelDeleteBlocks={() => setDeleteBlockCandidate(undefined)}
        onCancelDeleteCanvas={handleCancelDeleteDocument}
        onConfirmDeleteBlocks={handleDeleteBlocks}
        onConfirmDeleteCanvas={handleConfirmDeleteDocument}
      />
    </section>
  );
}
