import type {
  ClipboardEvent,
  DragEvent,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
  Ref,
} from 'react';
import { useRef, useState } from 'react';
import type { ChannelCanvasBlock, ChannelList, ChannelListItem } from '../domain/types';
import type { ChannelCanvasComment, ChannelCanvasCommentInput } from './channelCanvasDiscussionModel';
import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import type { ChannelCanvasSlashCommandOption } from './channelCanvasBlockModel';
import type { ChannelCanvasRichTextSplit } from './channelCanvasRichTextSplitModel';
import type {
  ChannelCanvasBlockPatch,
  ChannelListItemPatch,
  ChannelListPatch,
} from './channelWorkArtifactTypes';
import {
  ChannelCanvasDocumentBlock,
  type ChannelCanvasDocumentBlockVariant,
} from './ChannelCanvasDocumentBlock';
import type { ChannelCanvasBlockLineSelectionSegment } from './ChannelCanvasBlockLineSelectionOverlay';
import type { ChannelCanvasBlockMarginBadge } from './channelCanvasDocumentTypographyModel';

export function ChannelCanvasDocumentBlockList({
  aiPreviewAnchorBlockId,
  blocks,
  canvasId,
  dragSelectionScope,
  getBlockMarginBadges,
  inlineSlashAnchorBlockId,
  inlineSlashCommandInputRef,
  inlineSlashCommandValue,
  isInlineSlashAgentRoleMenuOpen,
  isInlineSlashCommandMenuOpen,
  isNativeSelectionMode,
  lineSelectionSegments,
  listItems,
  lists,
  selectedBlockId,
  selectedBlockIds,
  showRefs = false,
  slashCommandOptions,
  variant,
  onAddBlock,
  onAddComment,
  onApplyCaretSlashCommandOption,
  onAskAi,
  onBackToBlockTypes,
  onBlockListPointerDown,
  onChangeInlineSlashValue,
  onCloseInlineSlash,
  onCreateList,
  onCreateListItem,
  onDeleteBlock,
  onExitToInsertLine,
  onFocusInlineSlash,
  onInlineSlashKeyDown,
  onInlineSlashPaste,
  onInviteAgent,
  onMergeBlockWithPrevious,
  onMoveCaretToAdjacentBlock,
  onRenderOperationToolbar,
  onReorderBlock,
  onRequestAiRewrite,
  onSelectBlock,
  onSelectFromEditorFocus,
  onSelectInlineSlashOption,
  onSelectSingleBlock,
  onShortcutKeyDown,
  onSplitBlock,
  onUpdateBlock,
  onUpdateList,
  onUpdateListItem,
  renderAiPreviewCard,
}: {
  /** AI 草案预览卡的锚点块：挂在该块下方；缺省或找不到时挂在文档末尾。 */
  aiPreviewAnchorBlockId?: string;
  blocks: ChannelCanvasBlock[];
  canvasId: string;
  dragSelectionScope?: ChannelCanvasDocumentBlockVariant;
  /** 角标降噪：块的来源 / 评论 / 锁标页边角标；未提供时不渲染。 */
  getBlockMarginBadges?: (block: ChannelCanvasBlock) => ChannelCanvasBlockMarginBadge[];
  inlineSlashAnchorBlockId?: string;
  inlineSlashCommandInputRef?: Ref<HTMLInputElement>;
  inlineSlashCommandValue: string;
  isInlineSlashAgentRoleMenuOpen: boolean;
  isInlineSlashCommandMenuOpen: boolean;
  isNativeSelectionMode: boolean;
  lineSelectionSegments: ChannelCanvasBlockLineSelectionSegment[];
  listItems: ChannelListItem[];
  lists: ChannelList[];
  selectedBlockId?: string;
  selectedBlockIds: string[];
  showRefs?: boolean;
  slashCommandOptions: ChannelCanvasSlashCommandOption[];
  variant: ChannelCanvasDocumentBlockVariant;
  onAddBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onAddComment: (comment: ChannelCanvasCommentInput) => ChannelCanvasComment | undefined;
  onApplyCaretSlashCommandOption?: (
    block: ChannelCanvasBlock,
    option: ChannelCanvasSlashCommandOption,
    context: { remainingBodyHtml: string },
  ) => void;
  /** 空行空格唤起 Ask AI：Enter 提交 prompt 交给 AI 预览流。 */
  onAskAi?: (block: ChannelCanvasBlock, prompt: string) => void;
  onBackToBlockTypes: () => void;
  onBlockListPointerDown: (event: PointerEvent<HTMLDivElement>, variant: ChannelCanvasDocumentBlockVariant) => void;
  onChangeInlineSlashValue: (value: string) => void;
  onCloseInlineSlash: () => void;
  onCreateList: () => string | undefined;
  onCreateListItem: (listId: string) => string | undefined;
  onDeleteBlock: (blockId: string) => void;
  onExitToInsertLine: (block: ChannelCanvasBlock) => void;
  onFocusInlineSlash: () => void;
  onInlineSlashKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onInlineSlashPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
  onInviteAgent: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onMergeBlockWithPrevious?: (block: ChannelCanvasBlock, currentBodyHtml: string) => boolean;
  onMoveCaretToAdjacentBlock?: (block: ChannelCanvasBlock, direction: 'down' | 'up') => boolean;
  onRenderOperationToolbar: (block: ChannelCanvasBlock, blockTitle: string) => ReactNode;
  onReorderBlock: (sourceBlockId: string, targetBlockId: string) => void;
  /** 浮栏「AI 改写」：把选区纯文本交给 AI 预览流生成整块改写草案。 */
  onRequestAiRewrite?: (block: ChannelCanvasBlock, context: { selectedText: string }) => void;
  onSelectBlock: (event: PointerEvent<HTMLElement>, block: ChannelCanvasBlock) => void;
  onSelectFromEditorFocus: (blockId: string) => void;
  onSelectInlineSlashOption: (option: ChannelCanvasSlashCommandOption, block: ChannelCanvasBlock) => void;
  onSelectSingleBlock: (blockId?: string) => void;
  onShortcutKeyDown: (event: KeyboardEvent<HTMLElement>, block: ChannelCanvasBlock) => void;
  onSplitBlock?: (block: ChannelCanvasBlock, split: ChannelCanvasRichTextSplit) => boolean;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
  /** 渲染 AI 草案预览卡（临时 UI 态，不落快照）；未提供时不渲染。 */
  renderAiPreviewCard?: () => ReactNode;
}) {
  const draggedBlockIdRef = useRef<string | undefined>(undefined);
  const [draggedBlockId, setDraggedBlockId] = useState<string | undefined>();
  const [dragOverBlockId, setDragOverBlockId] = useState<string | undefined>();
  const clearBlockDragState = () => {
    draggedBlockIdRef.current = undefined;
    setDraggedBlockId(undefined);
    setDragOverBlockId(undefined);
  };
  const startBlockDrag = (blockId: string) => {
    draggedBlockIdRef.current = blockId;
    setDraggedBlockId(blockId);
    setDragOverBlockId(blockId);
  };
  const handleBlockDragStart = (event: DragEvent<HTMLButtonElement>, block: ChannelCanvasBlock) => {
    startBlockDrag(block.id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', block.id);
  };
  const handleBlockDragOver = (event: DragEvent<HTMLElement>, blockId: string) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDragOverBlockId(blockId);
  };
  const handleBlockDrop = (event: DragEvent<HTMLElement>, targetBlockId: string) => {
    event.preventDefault();
    const sourceBlockId = draggedBlockIdRef.current ?? draggedBlockId ?? event.dataTransfer.getData('text/plain');
    if (sourceBlockId && sourceBlockId !== targetBlockId) {
      onReorderBlock(sourceBlockId, targetBlockId);
    }
    clearBlockDragState();
  };
  const handleBlockDragHandleMouseDown = (event: MouseEvent<HTMLButtonElement>, block: ChannelCanvasBlock) => {
    if (event.button !== 0) {
      return;
    }

    event.preventDefault();
    startBlockDrag(block.id);
  };
  const handleBlockMouseEnter = (blockId: string) => {
    if (!draggedBlockIdRef.current) {
      return;
    }

    setDragOverBlockId(blockId);
  };
  const handleBlockMouseUp = (targetBlockId: string) => {
    const sourceBlockId = draggedBlockIdRef.current;
    if (sourceBlockId && sourceBlockId !== targetBlockId) {
      onReorderBlock(sourceBlockId, targetBlockId);
    }
    clearBlockDragState();
  };

  const hasAiPreviewAnchor = Boolean(
    aiPreviewAnchorBlockId && blocks.some((block) => block.id === aiPreviewAnchorBlockId),
  );

  return (
    <div
      className={`slack-canvas-block-list${dragSelectionScope === variant ? ' drag-selecting' : ''}`}
      onPointerDown={(event) => onBlockListPointerDown(event, variant)}
    >
      {blocks.map((block) => {
        const blockTitle = block.title.trim() || '无标题块';
        const lineSelectionSegment = lineSelectionSegments.find((segment) => segment.blockId === block.id);
        const blockNode = (
          <ChannelCanvasDocumentBlock
            block={block}
            blockTitle={blockTitle}
            canvasId={canvasId}
            inlineSlashAnchorBlockId={inlineSlashAnchorBlockId}
            inlineSlashCommandInputRef={inlineSlashCommandInputRef}
            inlineSlashCommandValue={inlineSlashCommandValue}
            isInlineSlashAgentRoleMenuOpen={isInlineSlashAgentRoleMenuOpen}
            isInlineSlashCommandMenuOpen={isInlineSlashCommandMenuOpen}
            isDragging={draggedBlockId === block.id}
            isDragOver={dragOverBlockId === block.id && draggedBlockId !== block.id}
            isNativeSelectionMode={isNativeSelectionMode}
            key={block.id}
            lineSelectionSegment={lineSelectionSegment}
            listItems={listItems}
            lists={lists}
            marginBadges={getBlockMarginBadges?.(block)}
            operationToolbar={onRenderOperationToolbar(block, blockTitle)}
            selectedBlockId={selectedBlockId}
            selectedBlockIds={selectedBlockIds}
            showRefs={showRefs}
            slashCommandOptions={slashCommandOptions}
            variant={variant}
            onAddBlock={onAddBlock}
            onAddComment={onAddComment}
            onApplyCaretSlashCommandOption={onApplyCaretSlashCommandOption}
            onAskAi={onAskAi}
            onBackToBlockTypes={onBackToBlockTypes}
            onBlockDragEnd={clearBlockDragState}
            onBlockDragHandleMouseDown={handleBlockDragHandleMouseDown}
            onBlockDragOver={handleBlockDragOver}
            onBlockDragStart={handleBlockDragStart}
            onBlockDrop={handleBlockDrop}
            onBlockMouseEnter={handleBlockMouseEnter}
            onBlockMouseUp={handleBlockMouseUp}
            onChangeInlineSlashValue={onChangeInlineSlashValue}
            onCloseInlineSlash={onCloseInlineSlash}
            onCreateList={onCreateList}
            onCreateListItem={onCreateListItem}
            onDeleteBlock={onDeleteBlock}
            onExitToInsertLine={() => onExitToInsertLine(block)}
            onFocusInlineSlash={onFocusInlineSlash}
            onInlineSlashKeyDown={onInlineSlashKeyDown}
            onInlineSlashPaste={onInlineSlashPaste}
            onInviteAgent={onInviteAgent}
            onMergeBlockWithPrevious={onMergeBlockWithPrevious}
            onMoveCaretToAdjacentBlock={onMoveCaretToAdjacentBlock}
            onRequestAiRewrite={onRequestAiRewrite}
            onSelect={onSelectBlock}
            onSelectFromEditorFocus={onSelectFromEditorFocus}
            onSelectInlineSlashOption={onSelectInlineSlashOption}
            onSelectSingleBlock={onSelectSingleBlock}
            onShortcutKeyDown={onShortcutKeyDown}
            onSplitBlock={onSplitBlock}
            onUpdateBlock={onUpdateBlock}
            onUpdateList={onUpdateList}
            onUpdateListItem={onUpdateListItem}
          />
        );

        if (renderAiPreviewCard && hasAiPreviewAnchor && block.id === aiPreviewAnchorBlockId) {
          return (
            <div className="slack-canvas-block-with-ai-preview" key={block.id}>
              {blockNode}
              {renderAiPreviewCard()}
            </div>
          );
        }

        return blockNode;
      })}
      {renderAiPreviewCard && !hasAiPreviewAnchor ? renderAiPreviewCard() : null}
    </div>
  );
}
