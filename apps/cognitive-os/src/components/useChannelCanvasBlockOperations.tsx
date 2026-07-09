import { useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { ChannelCanvasBlockOperationToolbar } from './ChannelCanvasBlockOperationToolbar';
import type { ChannelCanvasBlockLineSelectionSegment } from './ChannelCanvasBlockLineSelectionOverlay';
import type { ChannelCanvasCommentInput } from './channelCanvasDiscussionModel';
import {
  getChannelCanvasBlockInsertionOrdersBelow,
  getChannelCanvasBlockKindLabel,
} from './channelCanvasBlockModel';
import {
  focusChannelCanvasBlockBodyAtTextOffset,
  mergeChannelCanvasRichTextBodies,
  type ChannelCanvasRichTextSplit,
} from './channelCanvasRichTextSplitModel';
import { stripChannelCanvasHtmlToText } from './channelCanvasRichTextModel';
import { isChannelCanvasTableBlock } from './channelCanvasTableModel';
import { isChannelCanvasTodoBlock } from './channelCanvasTodoModel';
import type { ChannelCanvasBlockPatch } from './channelWorkArtifactTypes';

type ChannelCanvasBlockClipboard = {
  blocks: ChannelCanvasBlock[];
  operation: 'copy' | 'cut';
};

const sortChannelCanvasBlocksByOrder = (blocks: ChannelCanvasBlock[]) =>
  [...blocks].sort((first, second) => first.order - second.order);

const isChannelCanvasRichTextNoteBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'note' && !isChannelCanvasTodoBlock(block) && !isChannelCanvasTableBlock(block);

const createRestorableBlockPatch = (block: ChannelCanvasBlock): ChannelCanvasBlockPatch => ({
  body: block.body,
  kind: block.kind,
  linkedIdeaIds: block.linkedIdeaIds,
  linkedSignalIds: block.linkedSignalIds,
  noteFormat: block.noteFormat,
  order: block.order,
  sourceRefs: block.sourceRefs,
  title: block.title,
});

type UseChannelCanvasBlockOperationsOptions = {
  activeCanvas?: ChannelCanvas;
  activeCanvasBlocks: ChannelCanvasBlock[];
  onAddComment: (comment: ChannelCanvasCommentInput) => unknown;
  onCopyBlockLink: (block: ChannelCanvasBlock) => void;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onDeleteBlock: (blockId: string) => void;
  onStatusChange?: (message: string) => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  isBlockDeletionLocked?: (block: ChannelCanvasBlock) => boolean;
  selectSingleBlock: (blockId?: string) => void;
  selectedBlockId?: string;
  selectedBlockIds: string[];
  setBlockLineSelectionSegments: Dispatch<SetStateAction<ChannelCanvasBlockLineSelectionSegment[]>>;
  setSelectedBlockIds: Dispatch<SetStateAction<string[]>>;
};

export function useChannelCanvasBlockOperations({
  activeCanvas,
  activeCanvasBlocks,
  onAddComment,
  onCopyBlockLink,
  onCreateBlock,
  onDeleteBlock,
  onStatusChange = () => undefined,
  onUpdateBlock,
  isBlockDeletionLocked = () => false,
  selectSingleBlock,
  selectedBlockId,
  selectedBlockIds,
  setBlockLineSelectionSegments,
  setSelectedBlockIds,
}: UseChannelCanvasBlockOperationsOptions) {
  const [blockClipboard, setBlockClipboard] = useState<ChannelCanvasBlockClipboard | undefined>();
  const [deleteBlockCandidate, setDeleteBlockCandidate] = useState<ChannelCanvasBlock[] | undefined>();
  const [recentlyDeletedBlocks, setRecentlyDeletedBlocks] = useState<ChannelCanvasBlock[] | undefined>();
  const sortedActiveCanvasBlocks = sortChannelCanvasBlocksByOrder(activeCanvasBlocks);
  const getSelectedOperationBlocks = (targetBlock: ChannelCanvasBlock) => {
    const selectedBlockIdSet = new Set(selectedBlockIds);
    const selectedBlocks = activeCanvasBlocks.filter((block) => selectedBlockIdSet.has(block.id));

    return selectedBlockIdSet.has(targetBlock.id) && selectedBlocks.length > 0 ? selectedBlocks : [targetBlock];
  };
  const hasLockedBlocks = (blocks: ChannelCanvasBlock[]) => blocks.some(isBlockDeletionLocked);
  const notifyLockedBlocks = () => {
    onStatusChange('项目立项模板固定块不能删除，可编辑内容或新增补充块。');
  };

  const getAdjacentBlock = (block: ChannelCanvasBlock, direction: 'down' | 'up') => {
    const blockIndex = sortedActiveCanvasBlocks.findIndex((candidate) => candidate.id === block.id);
    if (blockIndex < 0) {
      return undefined;
    }

    return direction === 'up'
      ? sortedActiveCanvasBlocks[blockIndex - 1]
      : sortedActiveCanvasBlocks[blockIndex + 1];
  };

  const getBlockInsertionOrdersBelow = (targetBlock: ChannelCanvasBlock, insertedBlockCount: number) =>
    getChannelCanvasBlockInsertionOrdersBelow(activeCanvasBlocks, targetBlock, insertedBlockCount);

  const handleCopyBlocks = (operationBlocks: ChannelCanvasBlock[]) => {
    if (operationBlocks.length === 0) {
      return;
    }

    setBlockClipboard({ blocks: operationBlocks, operation: 'copy' });
    setSelectedBlockIds(operationBlocks.map((operationBlock) => operationBlock.id));
  };

  const handleCopyBlock = (block: ChannelCanvasBlock) => {
    handleCopyBlocks(getSelectedOperationBlocks(block));
  };

  const handleCutBlocks = (operationBlocks: ChannelCanvasBlock[]) => {
    if (operationBlocks.length === 0) {
      return;
    }
    if (hasLockedBlocks(operationBlocks)) {
      notifyLockedBlocks();
      return;
    }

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
        ...createRestorableBlockPatch(clipboardBlock),
        order: insertionOrders[index],
      });
      pastedBlockIds.push(pastedBlockId);
    });

    if (pastedBlockIds.length > 0) {
      setBlockLineSelectionSegments([]);
      setSelectedBlockIds(pastedBlockIds);
    }
  };

  const handleAddBlockComment = (block: ChannelCanvasBlock, blockTitle: string) => {
    onAddComment({
      anchorText: blockTitle,
      blockId: block.id,
      scope: 'annotation',
      text: `块评论：${blockTitle}`,
    });
  };

  const handleTransformBlocks = (operationBlocks: ChannelCanvasBlock[], kind: ChannelCanvasBlock['kind']) => {
    operationBlocks.forEach((operationBlock) => {
      if (operationBlock.kind !== kind) {
        onUpdateBlock(operationBlock.id, { kind });
      }
    });
    setSelectedBlockIds(operationBlocks.map((operationBlock) => operationBlock.id));
    onStatusChange(
      operationBlocks.length > 1
        ? `已将 ${operationBlocks.length} 个块转为${getChannelCanvasBlockKindLabel(kind)}`
        : `已转为${getChannelCanvasBlockKindLabel(kind)}`,
    );
  };

  const handleSplitBlock = (block: ChannelCanvasBlock, split: ChannelCanvasRichTextSplit) => {
    if (!activeCanvas || block.kind !== 'note') {
      return false;
    }

    const createdBlockId = onCreateBlock(activeCanvas.id, 'note');
    if (!createdBlockId) {
      return false;
    }

    onUpdateBlock(block.id, { body: split.beforeHtml });
    onUpdateBlock(createdBlockId, {
      body: split.afterHtml,
      order: getBlockInsertionOrdersBelow(block, 1)[0],
      title: '',
    });
    selectSingleBlock(createdBlockId);
    focusChannelCanvasBlockBodyAtTextOffset(createdBlockId, 0);
    return true;
  };

  const handleMergeBlockWithPrevious = (block: ChannelCanvasBlock, currentBodyHtml: string) => {
    if (block.kind !== 'note') {
      return false;
    }
    if (isBlockDeletionLocked(block)) {
      notifyLockedBlocks();
      return true;
    }

    const previousBlock = getAdjacentBlock(block, 'up');
    if (!previousBlock || previousBlock.kind !== 'note') {
      return false;
    }

    const { caretTextOffset, mergedBody } = mergeChannelCanvasRichTextBodies(previousBlock.body, currentBodyHtml);
    onUpdateBlock(previousBlock.id, { body: mergedBody });
    onDeleteBlock(block.id);
    setBlockLineSelectionSegments((current) => current.filter((segment) => segment.blockId !== block.id));
    selectSingleBlock(previousBlock.id);
    focusChannelCanvasBlockBodyAtTextOffset(previousBlock.id, caretTextOffset);
    return true;
  };

  const handleMoveCaretToAdjacentBlock = (block: ChannelCanvasBlock, direction: 'down' | 'up') => {
    if (block.kind !== 'note') {
      return false;
    }

    const adjacentBlock = getAdjacentBlock(block, direction);
    if (!adjacentBlock || !isChannelCanvasRichTextNoteBlock(adjacentBlock)) {
      return false;
    }

    selectSingleBlock(adjacentBlock.id);
    focusChannelCanvasBlockBodyAtTextOffset(
      adjacentBlock.id,
      direction === 'up' ? stripChannelCanvasHtmlToText(adjacentBlock.body).length : 0,
    );
    return true;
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
      const operationBlocks = getSelectedOperationBlocks(block);
      if (event.key === 'Backspace' && operationBlocks.length === 1 && operationBlocks[0].kind === 'note') {
        handleMergeBlockWithPrevious(operationBlocks[0], operationBlocks[0].body);
        return;
      }
      if (hasLockedBlocks(operationBlocks)) {
        notifyLockedBlocks();
        return;
      }
      setDeleteBlockCandidate(operationBlocks);
    }
  };

  const handleMoveBlock = (block: ChannelCanvasBlock, direction: 'down' | 'up') => {
    const adjacentBlock = getAdjacentBlock(block, direction);
    if (!adjacentBlock) {
      return;
    }

    onUpdateBlock(block.id, { order: adjacentBlock.order });
    onUpdateBlock(adjacentBlock.id, { order: block.order });
    selectSingleBlock(block.id);
    onStatusChange(direction === 'up' ? '已上移块' : '已下移块');
  };

  const handleReorderBlock = (sourceBlockId: string, targetBlockId: string) => {
    if (sourceBlockId === targetBlockId) {
      return;
    }

    const sourceIndex = sortedActiveCanvasBlocks.findIndex((block) => block.id === sourceBlockId);
    const targetIndex = sortedActiveCanvasBlocks.findIndex((block) => block.id === targetBlockId);
    const sourceBlock = sortedActiveCanvasBlocks[sourceIndex];
    if (!sourceBlock || sourceIndex < 0 || targetIndex < 0) {
      return;
    }

    const nextBlocks = sortedActiveCanvasBlocks.filter((block) => block.id !== sourceBlockId);
    const adjustedTargetIndex = sourceIndex < targetIndex ? targetIndex - 1 : targetIndex;
    nextBlocks.splice(adjustedTargetIndex, 0, sourceBlock);
    const orderedValues = sortedActiveCanvasBlocks.map((block) => block.order);

    nextBlocks.forEach((block, index) => {
      const nextOrder = orderedValues[index];
      if (typeof nextOrder === 'number' && block.order !== nextOrder) {
        onUpdateBlock(block.id, { order: nextOrder });
      }
    });
    selectSingleBlock(sourceBlock.id);
    onStatusChange(
      `已移动块：${sourceBlock.title.trim() || '无标题块'} 到第 ${
        nextBlocks.findIndex((block) => block.id === sourceBlock.id) + 1
      } 个位置`,
    );
  };

  const renderBlockOperationToolbar = (block: ChannelCanvasBlock, blockTitle: string) => {
    if (block.id !== selectedBlockId) {
      return null;
    }

    const operationBlocks = getSelectedOperationBlocks(block);
    const isSingleBlockOperation = operationBlocks.length === 1;
    const hasLockedOperationBlocks = hasLockedBlocks(operationBlocks);
    return (
      <ChannelCanvasBlockOperationToolbar
        blockTitle={blockTitle}
        clipboardBlocks={blockClipboard?.blocks}
        canCut={!hasLockedOperationBlocks}
        canDelete={!hasLockedOperationBlocks}
        canMoveDown={isSingleBlockOperation && Boolean(getAdjacentBlock(block, 'down'))}
        canMoveUp={isSingleBlockOperation && Boolean(getAdjacentBlock(block, 'up'))}
        operationBlocks={operationBlocks}
        onAddComment={() => handleAddBlockComment(block, blockTitle)}
        onCopy={() => handleCopyBlocks(operationBlocks)}
        onCopyLink={() => onCopyBlockLink(block)}
        onCut={() => handleCutBlocks(operationBlocks)}
        onDelete={() => {
          if (hasLockedOperationBlocks) {
            notifyLockedBlocks();
            return;
          }
          setDeleteBlockCandidate(operationBlocks);
        }}
        onMoveDown={() => handleMoveBlock(block, 'down')}
        onMoveUp={() => handleMoveBlock(block, 'up')}
        onPaste={() => handlePasteBlockBelow(block)}
        onTransform={(kind) => handleTransformBlocks(operationBlocks, kind)}
      />
    );
  };

  const handleDeleteBlocks = (blockIds: string[]) => {
    const requestedBlockIds = new Set(blockIds);
    const requestedBlocks = sortedActiveCanvasBlocks.filter((block) => requestedBlockIds.has(block.id));
    const deletedBlocks = requestedBlocks.filter((block) => !isBlockDeletionLocked(block));
    const deletedBlockIds = new Set(deletedBlocks.map((block) => block.id));

    if (deletedBlocks.length < requestedBlocks.length) {
      notifyLockedBlocks();
    }
    deletedBlocks.forEach((block) => onDeleteBlock(block.id));
    setSelectedBlockIds((current) => current.filter((blockId) => !deletedBlockIds.has(blockId)));
    setBlockLineSelectionSegments((current) => current.filter((segment) => !deletedBlockIds.has(segment.blockId)));
    if (deletedBlocks.length > 0) {
      setRecentlyDeletedBlocks(deletedBlocks);
      onStatusChange(deletedBlocks.length > 1 ? `已删除 ${deletedBlocks.length} 个块` : '已删除块');
    }
    setDeleteBlockCandidate(undefined);
  };

  const handleRestoreDeletedBlocks = () => {
    if (!activeCanvas || !recentlyDeletedBlocks || recentlyDeletedBlocks.length === 0) {
      return;
    }

    const restoredBlockIds: string[] = [];
    sortChannelCanvasBlocksByOrder(recentlyDeletedBlocks).forEach((deletedBlock) => {
      const restoredBlockId = onCreateBlock(activeCanvas.id, deletedBlock.kind);
      if (!restoredBlockId) {
        return;
      }

      onUpdateBlock(restoredBlockId, createRestorableBlockPatch(deletedBlock));
      restoredBlockIds.push(restoredBlockId);
    });

    if (restoredBlockIds.length === 0) {
      return;
    }

    setBlockLineSelectionSegments([]);
    setSelectedBlockIds(restoredBlockIds);
    setRecentlyDeletedBlocks(undefined);
    onStatusChange(restoredBlockIds.length > 1 ? `已恢复 ${restoredBlockIds.length} 个块` : '已恢复块');
  };

  return {
    deleteBlockCandidate,
    handleBlockShortcutKeyDown,
    handleCancelDeleteBlocks: () => setDeleteBlockCandidate(undefined),
    handleDeleteBlocks,
    handleDismissDeletedBlocks: () => setRecentlyDeletedBlocks(undefined),
    handleMergeBlockWithPrevious,
    handleMoveCaretToAdjacentBlock,
    handleReorderBlock,
    handleRestoreDeletedBlocks,
    handleSplitBlock,
    recentlyDeletedBlocks,
    renderBlockOperationToolbar,
  };
}
