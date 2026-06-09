import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import type {
  ChannelCanvasBlock,
  ChannelWorkspace,
  ManagedAgentDefinition,
} from '../domain/types';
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
import { ChannelCanvasDeleteConfirmations } from './ChannelCanvasDeleteConfirmations';
import { ChannelCanvasDocumentActionConfirmation } from './ChannelCanvasDocumentActionConfirmation';
import { ChannelCanvasDocumentBlockList } from './ChannelCanvasDocumentBlockList';
import { ChannelCanvasAgentChatPanel } from './ChannelCanvasAgentChatPanel';
import { ChannelCanvasQuickInsert } from './ChannelCanvasQuickInsert';
import { ChannelSharingGovernancePanel } from './ChannelSharingGovernancePanel';
import { useChannelCanvasAgentChat } from './useChannelCanvasAgentChat';
import { useChannelCanvasBlockOperations } from './useChannelCanvasBlockOperations';
import { useChannelCanvasBlockSelection } from './useChannelCanvasBlockSelection';
import { useChannelCanvasBlockCreation } from './useChannelCanvasBlockCreation';
import { useChannelCanvasDocumentComments } from './useChannelCanvasDocumentComments';
import { useChannelCanvasDocumentContext } from './useChannelCanvasDocumentContext';
import { useChannelCanvasDocumentDiscussion } from './useChannelCanvasDocumentDiscussion';
import { useChannelCanvasDocumentLifecycle } from './useChannelCanvasDocumentLifecycle';

import type {
  ChannelCanvasBlockPatch,
  ChannelCanvasPatch,
  ChannelListCreateOptions,
  ChannelListItemPatch,
  ChannelListPatch,
} from './channelWorkArtifactTypes';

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
    activeCanvasVisibleSourceRefs,
    blocksByCanvasId,
    setActiveCanvasId,
  } = useChannelCanvasDocumentContext({
    focusCanvasId,
    onFocusCanvasSettled,
    workspace,
  });
  const {
    activeCanvasComments,
    documentCommentDraft,
    handleAddCanvasComment,
    handleSubmitDocumentComment,
    setDocumentCommentDraft,
  } = useChannelCanvasDocumentComments({
    activeCanvas,
    onUpdateCanvas,
  });
  const {
    deleteBlockCandidate,
    handleBlockShortcutKeyDown,
    handleCancelDeleteBlocks,
    handleDeleteBlocks,
    renderBlockOperationToolbar,
  } = useChannelCanvasBlockOperations({
    activeCanvas,
    activeCanvasBlocks,
    onCreateBlock,
    onDeleteBlock,
    onUpdateBlock,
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
                <>
                  <ChannelSharingGovernancePanel
                    artifactTitle={activeCanvasTitle}
                    channel={workspace.channel}
                    kind="document"
                    sourceCount={activeCanvas.sourceRefs.length}
                  />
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
                </>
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
        onCancelDeleteBlocks={handleCancelDeleteBlocks}
        onCancelDeleteCanvas={handleCancelDeleteDocument}
        onConfirmDeleteBlocks={handleDeleteBlocks}
        onConfirmDeleteCanvas={handleConfirmDeleteDocument}
      />
    </section>
  );
}
