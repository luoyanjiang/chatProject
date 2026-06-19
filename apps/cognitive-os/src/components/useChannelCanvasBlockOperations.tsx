import { useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { ChannelCanvasBlockOperationToolbar } from './ChannelCanvasBlockOperationToolbar';
import type { ChannelCanvasBlockLineSelectionSegment } from './ChannelCanvasBlockLineSelectionOverlay';
import type { ChannelCanvasCommentInput } from './channelCanvasDiscussionModel';
import {
  getChannelCanvasBlockInsertionOrdersBelow,
  getChannelCanvasBlockKindLabel,
} from './channelCanvasBlockModel';
import type { ChannelCanvasBlockPatch } from './channelWorkArtifactTypes';

type ChannelCanvasBlockClipboard = {
  blocks: ChannelCanvasBlock[];
  operation: 'copy' | 'cut';
};

type UseChannelCanvasBlockOperationsOptions = {
  activeCanvas?: ChannelCanvas;
  activeCanvasBlocks: ChannelCanvasBlock[];
  onAddComment: (comment: ChannelCanvasCommentInput) => unknown;
  onCopyBlockLink: (block: ChannelCanvasBlock) => void;
  onCreateBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onDeleteBlock: (blockId: string) => void;
  onStatusChange?: (message: string) => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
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
  selectSingleBlock,
  selectedBlockId,
  selectedBlockIds,
  setBlockLineSelectionSegments,
  setSelectedBlockIds,
}: UseChannelCanvasBlockOperationsOptions) {
  const [blockClipboard, setBlockClipboard] = useState<ChannelCanvasBlockClipboard | undefined>();
  const [deleteBlockCandidate, setDeleteBlockCandidate] = useState<ChannelCanvasBlock[] | undefined>();
  const getSelectedOperationBlocks = (targetBlock: ChannelCanvasBlock) => {
    const selectedBlockIdSet = new Set(selectedBlockIds);
    const selectedBlocks = activeCanvasBlocks.filter((block) => selectedBlockIdSet.has(block.id));

    return selectedBlockIdSet.has(targetBlock.id) && selectedBlocks.length > 0 ? selectedBlocks : [targetBlock];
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
        onAddComment={() => handleAddBlockComment(block, blockTitle)}
        onCopy={() => handleCopyBlocks(operationBlocks)}
        onCopyLink={() => onCopyBlockLink(block)}
        onCut={() => handleCutBlocks(operationBlocks)}
        onDelete={() => setDeleteBlockCandidate(operationBlocks)}
        onPaste={() => handlePasteBlockBelow(block)}
        onTransform={(kind) => handleTransformBlocks(operationBlocks, kind)}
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

  return {
    deleteBlockCandidate,
    handleBlockShortcutKeyDown,
    handleCancelDeleteBlocks: () => setDeleteBlockCandidate(undefined),
    handleDeleteBlocks,
    renderBlockOperationToolbar,
  };
}
