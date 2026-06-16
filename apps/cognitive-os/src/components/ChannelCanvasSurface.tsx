import { useState } from 'react';
import {
  Download,
  History,
  Maximize2,
  MessageSquareText,
  MoreVertical,
  Save,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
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

type CanvasSidePanelMode = 'discussion' | 'comments' | 'sharing';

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
  const [isSlackShareOpen, setIsSlackShareOpen] = useState(false);
  const [isSlackMoreOpen, setIsSlackMoreOpen] = useState(false);
  const [canvasSidePanelMode, setCanvasSidePanelMode] = useState<CanvasSidePanelMode>('discussion');
  const [slackCanvasStatus, setSlackCanvasStatus] = useState('');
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
  const handleSlackCopyShareLink = () => {
    setSlackCanvasStatus('已复制文档链接');
    setIsSlackShareOpen(false);
  };
  const handleSlackSaveVersion = () => {
    handleSaveCurrentVersion();
    setSlackCanvasStatus('已保存当前版本');
    setIsSlackMoreOpen(false);
  };
  const handleSlackExport = () => {
    handleExportDocument('pdf');
    setSlackCanvasStatus('已生成 PDF 导出记录');
    setIsSlackMoreOpen(false);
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
                <>
                  <section className="slack-canvas-action-strip" aria-label="Slack 式文档操作">
                    <div>
                      <strong>{activeCanvasTitle}</strong>
                      <span>{activeCanvasBlocks.length} 个块 · {activeCanvasComments.length} 条评论</span>
                    </div>
                    <div className="slack-canvas-action-buttons">
                      <span className="slack-canvas-action-shell">
                        <button
                          aria-expanded={isSlackShareOpen}
                          className={isSlackShareOpen || canvasSidePanelMode === 'sharing' ? 'active' : undefined}
                          onClick={() => {
                            setCanvasSidePanelMode('sharing');
                            setIsSlackShareOpen((current) => !current);
                            setIsSlackMoreOpen(false);
                          }}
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
                        className={canvasSidePanelMode === 'comments' ? 'active' : undefined}
                        onClick={() => {
                          setCanvasSidePanelMode('comments');
                          setIsSlackShareOpen(false);
                          setIsSlackMoreOpen(false);
                        }}
                        type="button"
                      >
                        <MessageSquareText size={15} aria-hidden="true" />
                        评论
                      </button>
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
                          }}
                          type="button"
                        >
                          <MoreVertical size={15} aria-hidden="true" />
                          更多
                        </button>
                        {isSlackMoreOpen && (
                          <div className="slack-canvas-popover menu" role="menu" aria-label="文档 Slack 更多操作">
                            <button onClick={handleSlackSaveVersion} role="menuitem" type="button">
                              <Save size={14} aria-hidden="true" />
                              保存版本
                            </button>
                            <button
                              onClick={() => {
                                handleOpenVersionHistory();
                                setIsSlackMoreOpen(false);
                              }}
                              role="menuitem"
                              type="button"
                            >
                              <History size={14} aria-hidden="true" />
                              版本历史
                            </button>
                            <button onClick={handleSlackExport} role="menuitem" type="button">
                              <Download size={14} aria-hidden="true" />
                              导出 PDF
                            </button>
                            <button
                              onClick={() => {
                                setCanvasSidePanelMode('sharing');
                                setSlackCanvasStatus('频道治理权限已确认');
                                setIsSlackMoreOpen(false);
                              }}
                              role="menuitem"
                              type="button"
                            >
                              <ShieldCheck size={14} aria-hidden="true" />
                              检查共享权限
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
                  </ChannelCanvasDocumentArticle>
                </>
              )}
            </div>
            {activeCanvas ? (
              <aside className="slack-canvas-side-panel" aria-label="文档辅助栏">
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
                    aria-selected={canvasSidePanelMode === 'comments'}
                    className={canvasSidePanelMode === 'comments' ? 'active' : undefined}
                    onClick={() => setCanvasSidePanelMode('comments')}
                    role="tab"
                    type="button"
                  >
                    评论
                    <span>{activeCanvasComments.length}</span>
                  </button>
                  <button
                    aria-selected={canvasSidePanelMode === 'sharing'}
                    className={canvasSidePanelMode === 'sharing' ? 'active' : undefined}
                    onClick={() => setCanvasSidePanelMode('sharing')}
                    role="tab"
                    type="button"
                  >
                    共享
                  </button>
                </div>
                <div className="slack-canvas-side-panel-body">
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
                      onRequestAction={handleDocumentDiscussionAction}
                      onSubmitMessage={handleSubmitDocumentDiscussionMessage}
                      onToggleAgentPicker={handleToggleDocumentDiscussionAgentPicker}
                      onToggleMemberPicker={handleToggleDocumentDiscussionMemberPicker}
                    />
                  ) : null}
                  {canvasSidePanelMode === 'comments' ? (
                    <aside className="slack-canvas-comment-dock" aria-label="Slack 式文档评论抽屉" role="complementary">
                      <ChannelCanvasDocumentComments
                        activeCanvasTitle={activeCanvasTitle}
                        comments={activeCanvasComments}
                        draft={documentCommentDraft}
                        onChangeDraft={setDocumentCommentDraft}
                        onSubmit={handleSubmitDocumentComment}
                      />
                    </aside>
                  ) : null}
                  {canvasSidePanelMode === 'sharing' ? (
                    <ChannelSharingGovernancePanel
                      artifactTitle={activeCanvasTitle}
                      channel={workspace.channel}
                      kind="document"
                      sourceCount={activeCanvas.sourceRefs.length}
                    />
                  ) : null}
                </div>
              </aside>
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
