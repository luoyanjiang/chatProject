import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import type { ChannelCanvasBlock } from '../domain/types';
import type { ChannelCanvasBlockLineSelectionSegment } from './ChannelCanvasBlockLineSelectionOverlay';

export type ChannelCanvasBlockDragSelectionScope = 'document' | 'maximized';

type ChannelCanvasBlockDragSelection = {
  currentX: number;
  currentY: number;
  lineSegments: ChannelCanvasBlockLineSelectionSegment[];
  scope: ChannelCanvasBlockDragSelectionScope;
  startX: number;
  startY: number;
};

const CHANNEL_CANVAS_BLOCK_DRAG_SELECT_THRESHOLD_PX = 8;

export function useChannelCanvasBlockSelection() {
  const [selectedBlockIds, setSelectedBlockIds] = useState<string[]>([]);
  const [blockDragSelection, setBlockDragSelection] = useState<ChannelCanvasBlockDragSelection | undefined>();
  const [blockLineSelectionSegments, setBlockLineSelectionSegments] = useState<ChannelCanvasBlockLineSelectionSegment[]>([]);
  const [isBlockNativeSelectionMode, setIsBlockNativeSelectionMode] = useState(false);
  const isBlockMultiSelectModifierActiveRef = useRef(false);
  const shouldIgnoreNextBlockFocusSelectionRef = useRef(false);
  const blockDragSelectionRef = useRef<ChannelCanvasBlockDragSelection | undefined>(undefined);
  const blockDragSelectionContainerRef = useRef<HTMLElement | null>(null);
  const blockDragSelectionCleanupRef = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    if (typeof document === 'undefined') {
      return undefined;
    }

    const isMultiSelectKey = (event: globalThis.KeyboardEvent) =>
      event.key === 'Meta' || event.key === 'Control' || event.key === 'Shift';
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (isMultiSelectKey(event)) {
        isBlockMultiSelectModifierActiveRef.current = true;
      }
    };
    const handleKeyUp = (event: globalThis.KeyboardEvent) => {
      if (isMultiSelectKey(event)) {
        isBlockMultiSelectModifierActiveRef.current = false;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const selectSingleBlock = (blockId?: string) => {
    const nextSelectedBlockIds = blockId ? [blockId] : [];
    const hasSameSelectedBlocks =
      selectedBlockIds.length === nextSelectedBlockIds.length &&
      selectedBlockIds.every((selectedBlockId, index) => selectedBlockId === nextSelectedBlockIds[index]);

    if (!isBlockNativeSelectionMode && blockLineSelectionSegments.length === 0 && hasSameSelectedBlocks) {
      return;
    }

    if (isBlockNativeSelectionMode) {
      setIsBlockNativeSelectionMode(false);
    }
    if (blockLineSelectionSegments.length > 0) {
      setBlockLineSelectionSegments([]);
    }
    if (!hasSameSelectedBlocks) {
      setSelectedBlockIds(nextSelectedBlockIds);
    }
  };

  const selectBlockFromEditorFocus = (blockId: string) => {
    if (shouldIgnoreNextBlockFocusSelectionRef.current) {
      return;
    }

    selectSingleBlock(blockId);
  };

  const clearBlockDragSelectionListeners = () => {
    blockDragSelectionCleanupRef.current?.();
    blockDragSelectionCleanupRef.current = undefined;
  };

  const getBlockDragSelectionDistance = (
    selection: Pick<ChannelCanvasBlockDragSelection, 'currentX' | 'currentY' | 'startX' | 'startY'>,
  ) =>
    Math.hypot(selection.currentX - selection.startX, selection.currentY - selection.startY);

  const getBlockDragSelectionViewportRect = (
    selection: Pick<ChannelCanvasBlockDragSelection, 'currentX' | 'currentY' | 'startX' | 'startY'>,
  ) => ({
    bottom: Math.max(selection.startY, selection.currentY),
    left: Math.min(selection.startX, selection.currentX),
    right: Math.max(selection.startX, selection.currentX),
    top: Math.min(selection.startY, selection.currentY),
  });

  const getBlockLineSelectionSegmentsInsideDragSelection = (
    selection: Pick<ChannelCanvasBlockDragSelection, 'currentX' | 'currentY' | 'startX' | 'startY'>,
  ): ChannelCanvasBlockLineSelectionSegment[] => {
    if (getBlockDragSelectionDistance(selection) < CHANNEL_CANVAS_BLOCK_DRAG_SELECT_THRESHOLD_PX) {
      return [];
    }

    const container = blockDragSelectionContainerRef.current;
    if (!container) {
      return [];
    }

    const selectionRect = getBlockDragSelectionViewportRect(selection);
    return Array.from(container.querySelectorAll<HTMLElement>('[data-canvas-block-id]'))
      .map((blockElement) => {
        const blockRect = blockElement.getBoundingClientRect();
        const intersectionTop = Math.max(blockRect.top, selectionRect.top);
        const intersectionBottom = Math.min(blockRect.bottom, selectionRect.bottom);
        if (
          intersectionBottom <= intersectionTop ||
          blockRect.right < selectionRect.left ||
          blockRect.left > selectionRect.right
        ) {
          return undefined;
        }

        const contentElement = blockElement.querySelector<HTMLElement>('.slack-canvas-block-content');
        const contentRect = contentElement?.getBoundingClientRect();
        const contentWidth = contentRect && contentRect.width > 0 ? contentRect.width : blockRect.width;
        const contentLeft = contentRect && contentRect.width > 0 ? contentRect.left - blockRect.left : 0;

        return {
          blockId: blockElement.dataset.canvasBlockId ?? '',
          height: Math.max(intersectionBottom - intersectionTop, 1),
          left: contentLeft,
          top: Math.max(intersectionTop - blockRect.top, 0),
          width: contentWidth,
        };
      })
      .filter((segment): segment is ChannelCanvasBlockLineSelectionSegment => Boolean(segment?.blockId));
  };

  const getFirstTextNode = (node: Node): Text | undefined => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node as Text;
    }

    for (const childNode of Array.from(node.childNodes)) {
      const textNode = getFirstTextNode(childNode);
      if (textNode) {
        return textNode;
      }
    }

    return undefined;
  };

  const getLastTextNode = (node: Node): Text | undefined => {
    if (node.nodeType === Node.TEXT_NODE) {
      return node as Text;
    }

    const childNodes = Array.from(node.childNodes);
    for (let index = childNodes.length - 1; index >= 0; index -= 1) {
      const textNode = getLastTextNode(childNodes[index]);
      if (textNode) {
        return textNode;
      }
    }

    return undefined;
  };

  const getSelectableBlockContentElement = (blockElement: HTMLElement) =>
    blockElement.querySelector<HTMLElement>(
      [
        '.slack-canvas-block-body.rich',
        '.slack-canvas-todo-list-editor',
        '.slack-canvas-list-embed',
        '.slack-canvas-table-viewport table',
        '.slack-canvas-block-content',
      ].join(', '),
    );

  const getFallbackSelectionBoundary = (element: HTMLElement, boundary: 'end' | 'start') => {
    if (boundary === 'end') {
      const textNode = getLastTextNode(element);
      return textNode
        ? { node: textNode, offset: textNode.data.length }
        : { node: element, offset: element.childNodes.length };
    }

    const textNode = getFirstTextNode(element);
    return textNode ? { node: textNode, offset: 0 } : { node: element, offset: 0 };
  };

  const getSelectionBoundaryFromPoint = (element: HTMLElement, clientX: number, clientY: number) => {
    const ownerDocument = element.ownerDocument;
    const documentWithCaret = ownerDocument as Document & {
      caretPositionFromPoint?: (x: number, y: number) => { offset: number; offsetNode: Node } | null;
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
    };
    const rangeFromPoint = documentWithCaret.caretRangeFromPoint?.(clientX, clientY);
    if (rangeFromPoint && element.contains(rangeFromPoint.startContainer)) {
      return { node: rangeFromPoint.startContainer, offset: rangeFromPoint.startOffset };
    }

    const positionFromPoint = documentWithCaret.caretPositionFromPoint?.(clientX, clientY);
    if (positionFromPoint && element.contains(positionFromPoint.offsetNode)) {
      return { node: positionFromPoint.offsetNode, offset: positionFromPoint.offset };
    }

    return undefined;
  };

  const applyNativeBlockDragTextSelection = (
    selection: Pick<ChannelCanvasBlockDragSelection, 'currentX' | 'currentY' | 'startX' | 'startY'>,
    lineSegments: ChannelCanvasBlockLineSelectionSegment[],
  ) => {
    const container = blockDragSelectionContainerRef.current;
    if (!container || lineSegments.length === 0 || typeof window === 'undefined') {
      return;
    }

    const selectedBlockIdSet = new Set(lineSegments.map((segment) => segment.blockId));
    const selectedBlockElements = Array.from(container.querySelectorAll<HTMLElement>('[data-canvas-block-id]')).filter(
      (blockElement) => selectedBlockIdSet.has(blockElement.dataset.canvasBlockId ?? ''),
    );
    const firstBlockContent = selectedBlockElements.at(0)
      ? getSelectableBlockContentElement(selectedBlockElements[0])
      : undefined;
    const lastBlockElement = selectedBlockElements.at(-1);
    const lastBlockContent = lastBlockElement ? getSelectableBlockContentElement(lastBlockElement) : undefined;
    if (!firstBlockContent || !lastBlockContent) {
      return;
    }

    const hasMultipleSelectedBlocks = selectedBlockElements.length > 1;
    const startBoundary = hasMultipleSelectedBlocks
      ? getFallbackSelectionBoundary(firstBlockContent, 'start')
      : (getSelectionBoundaryFromPoint(firstBlockContent, selection.startX, selection.startY) ??
        getFallbackSelectionBoundary(firstBlockContent, 'start'));
    const endBoundary = hasMultipleSelectedBlocks
      ? getFallbackSelectionBoundary(lastBlockContent, 'end')
      : (getSelectionBoundaryFromPoint(lastBlockContent, selection.currentX, selection.currentY) ??
        getFallbackSelectionBoundary(lastBlockContent, 'end'));

    const nativeSelection = window.getSelection();
    if (!nativeSelection) {
      return;
    }

    try {
      const range = container.ownerDocument.createRange();
      range.setStart(startBoundary.node, startBoundary.offset);
      range.setEnd(endBoundary.node, endBoundary.offset);
      nativeSelection.removeAllRanges();
      nativeSelection.addRange(range);
    } catch {
      const fallbackRange = container.ownerDocument.createRange();
      fallbackRange.setStartBefore(firstBlockContent);
      fallbackRange.setEndAfter(lastBlockContent);
      nativeSelection.removeAllRanges();
      nativeSelection.addRange(fallbackRange);
    }
  };

  const updateBlockDragSelectionFromPoint = (clientX: number, clientY: number) => {
    const currentSelection = blockDragSelectionRef.current;
    if (!currentSelection) {
      return;
    }

    const nextSelectionBase: Omit<ChannelCanvasBlockDragSelection, 'lineSegments'> = {
      ...currentSelection,
      currentX: clientX,
      currentY: clientY,
    };
    const lineSegments = getBlockLineSelectionSegmentsInsideDragSelection(nextSelectionBase);
    const nextSelection: ChannelCanvasBlockDragSelection = {
      ...nextSelectionBase,
      lineSegments,
    };
    blockDragSelectionRef.current = nextSelection;
    setBlockDragSelection(nextSelection);
    setBlockLineSelectionSegments(lineSegments);

    const selectedDragBlockIds = lineSegments.map((segment) => segment.blockId);
    if (selectedDragBlockIds.length > 0) {
      flushSync(() => setIsBlockNativeSelectionMode(selectedDragBlockIds.length > 1));
      setSelectedBlockIds(selectedDragBlockIds);
      applyNativeBlockDragTextSelection(nextSelectionBase, lineSegments);
    }
  };

  const shouldIgnoreBlockDragSelectionTarget = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(
      target.closest(
        [
          'button',
          'input',
          'select',
          '.slack-canvas-table-editor',
          '.slack-canvas-block-operation-toolbar',
        ].join(', '),
      ),
    );

  const handleBlockListDragSelectPointerDown = (
    event: PointerEvent<HTMLElement>,
    scope: ChannelCanvasBlockDragSelectionScope,
  ) => {
    if (event.button !== 0 || shouldIgnoreBlockDragSelectionTarget(event.target)) {
      return;
    }

    clearBlockDragSelectionListeners();
    flushSync(() => setIsBlockNativeSelectionMode(false));
    blockDragSelectionContainerRef.current = event.currentTarget;
    const initialSelectionBase: Omit<ChannelCanvasBlockDragSelection, 'lineSegments'> = {
      currentX: event.clientX,
      currentY: event.clientY,
      scope,
      startX: event.clientX,
      startY: event.clientY,
    };
    const initialSelection: ChannelCanvasBlockDragSelection = {
      ...initialSelectionBase,
      lineSegments: [],
    };
    blockDragSelectionRef.current = initialSelection;
    setBlockDragSelection(undefined);
    setBlockLineSelectionSegments([]);
    event.currentTarget.setPointerCapture?.(event.pointerId);

    let isDragSelectionActive = false;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      const distance = Math.hypot(moveEvent.clientX - event.clientX, moveEvent.clientY - event.clientY);
      if (!isDragSelectionActive && distance < 4) {
        return;
      }

      isDragSelectionActive = true;
      moveEvent.preventDefault();
      updateBlockDragSelectionFromPoint(moveEvent.clientX, moveEvent.clientY);
    };
    const handlePointerUp = (upEvent: globalThis.PointerEvent) => {
      if (isDragSelectionActive) {
        updateBlockDragSelectionFromPoint(upEvent.clientX, upEvent.clientY);
      }
      blockDragSelectionRef.current = undefined;
      blockDragSelectionContainerRef.current = null;
      setBlockDragSelection(undefined);
      clearBlockDragSelectionListeners();
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp, { once: true });
    blockDragSelectionCleanupRef.current = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  };

  useEffect(
    () => () => {
      blockDragSelectionCleanupRef.current?.();
    },
    [],
  );

  const handleSelectBlock = (event: PointerEvent<HTMLElement>, block: ChannelCanvasBlock) => {
    const target = event.target;
    if (target instanceof Element && target.closest('.slack-canvas-block-operation-toolbar, .slack-canvas-block-controls')) {
      return;
    }

    if (event.metaKey || event.ctrlKey || event.shiftKey || isBlockMultiSelectModifierActiveRef.current) {
      event.preventDefault();
      shouldIgnoreNextBlockFocusSelectionRef.current = true;
      window.setTimeout(() => {
        shouldIgnoreNextBlockFocusSelectionRef.current = false;
      }, 0);
      setBlockLineSelectionSegments([]);
      setSelectedBlockIds((current) => {
        if (current.includes(block.id)) {
          const nextSelection = current.filter((blockId) => blockId !== block.id);
          return nextSelection.length > 0 ? nextSelection : [block.id];
        }

        return [...current, block.id];
      });
      return;
    }

    selectSingleBlock(block.id);
  };

  return {
    blockDragSelection,
    blockLineSelectionSegments,
    handleBlockListDragSelectPointerDown,
    handleSelectBlock,
    isBlockNativeSelectionMode,
    selectedBlockIds,
    selectedBlockId: selectedBlockIds.at(-1),
    selectBlockFromEditorFocus,
    selectSingleBlock,
    setBlockLineSelectionSegments,
    setSelectedBlockIds,
  };
}
