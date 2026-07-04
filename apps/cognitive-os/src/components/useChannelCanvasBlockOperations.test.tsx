/**
 * @vitest-environment jsdom
 */
import type { KeyboardEvent } from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { focusChannelCanvasBlockBodyAtTextOffset } from './channelCanvasRichTextSplitModel';
import { useChannelCanvasBlockOperations } from './useChannelCanvasBlockOperations';

vi.mock('./channelCanvasRichTextSplitModel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./channelCanvasRichTextSplitModel')>();
  return { ...actual, focusChannelCanvasBlockBodyAtTextOffset: vi.fn() };
});

const createCanvas = (): ChannelCanvas => ({
  channelId: 'channel-project-owned-cars',
  createdAt: '2026-06-25T08:00:00.000Z',
  createdBy: 'member-project-owner',
  id: 'canvas-project-brd',
  purpose: 'custom',
  sourceRefs: [],
  status: 'active',
  title: '项目业务需求文档',
  updatedAt: '2026-06-25T08:00:00.000Z',
});

const createBlock = (patch: Partial<ChannelCanvasBlock> = {}): ChannelCanvasBlock => ({
  body: '正文内容',
  canvasId: 'canvas-project-brd',
  channelId: 'channel-project-owned-cars',
  createdAt: '2026-06-25T08:00:00.000Z',
  createdBy: 'member-project-owner',
  id: 'block-note',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '',
  updatedAt: '2026-06-25T08:00:00.000Z',
  ...patch,
});

const createBackspaceShortcutEvent = () =>
  ({
    ctrlKey: false,
    key: 'Backspace',
    metaKey: false,
    preventDefault: vi.fn(),
    target: document.createElement('section'),
  }) as unknown as KeyboardEvent<HTMLElement>;

const renderBlockOperations = ({
  blocks,
  isBlockDeletionLocked,
}: {
  blocks: ChannelCanvasBlock[];
  isBlockDeletionLocked?: (block: ChannelCanvasBlock) => boolean;
}) => {
  const onCreateBlock = vi.fn().mockReturnValue('block-created');
  const onDeleteBlock = vi.fn();
  const onStatusChange = vi.fn();
  const onUpdateBlock = vi.fn();
  const selectSingleBlock = vi.fn();
  const { result } = renderHook(() =>
    useChannelCanvasBlockOperations({
      activeCanvas: createCanvas(),
      activeCanvasBlocks: blocks,
      onAddComment: vi.fn(),
      onCopyBlockLink: vi.fn(),
      onCreateBlock,
      onDeleteBlock,
      onStatusChange,
      onUpdateBlock,
      isBlockDeletionLocked,
      selectSingleBlock,
      selectedBlockId: undefined,
      selectedBlockIds: [],
      setBlockLineSelectionSegments: vi.fn(),
      setSelectedBlockIds: vi.fn(),
    }),
  );

  return { onCreateBlock, onDeleteBlock, onStatusChange, onUpdateBlock, result, selectSingleBlock };
};

describe('useChannelCanvasBlockOperations split and merge', () => {
  it('splits a note block into the current block and a new note block below', () => {
    const firstBlock = createBlock({ body: '第一段<br>第二段', id: 'block-first', order: 1 });
    const secondBlock = createBlock({ body: '后续块', id: 'block-second', order: 2 });
    const { onCreateBlock, onUpdateBlock, result, selectSingleBlock } = renderBlockOperations({
      blocks: [firstBlock, secondBlock],
    });

    let handled = false;
    act(() => {
      handled = result.current.handleSplitBlock(firstBlock, { afterHtml: '第二段', beforeHtml: '第一段' });
    });

    expect(handled).toBe(true);
    expect(onCreateBlock).toHaveBeenCalledWith('canvas-project-brd', 'note');
    expect(onUpdateBlock).toHaveBeenCalledWith('block-first', { body: '第一段' });
    expect(onUpdateBlock).toHaveBeenCalledWith('block-created', { body: '第二段', order: 1.5, title: '' });
    expect(selectSingleBlock).toHaveBeenCalledWith('block-created');
  });

  it('does not split non-note blocks', () => {
    const evidenceBlock = createBlock({ id: 'block-evidence', kind: 'evidence' });
    const { onCreateBlock, result } = renderBlockOperations({ blocks: [evidenceBlock] });

    let handled = true;
    act(() => {
      handled = result.current.handleSplitBlock(evidenceBlock, { afterHtml: '后', beforeHtml: '前' });
    });

    expect(handled).toBe(false);
    expect(onCreateBlock).not.toHaveBeenCalled();
  });

  it('merges a note block into the previous note block without a confirmation dialog', () => {
    const firstBlock = createBlock({ body: '第一块', id: 'block-first', order: 1 });
    const secondBlock = createBlock({ body: '第二块', id: 'block-second', order: 2 });
    const { onDeleteBlock, onUpdateBlock, result, selectSingleBlock } = renderBlockOperations({
      blocks: [firstBlock, secondBlock],
    });

    let handled = false;
    act(() => {
      handled = result.current.handleMergeBlockWithPrevious(secondBlock, '第二块');
    });

    expect(handled).toBe(true);
    expect(onUpdateBlock).toHaveBeenCalledWith('block-first', { body: '第一块第二块' });
    expect(onDeleteBlock).toHaveBeenCalledWith('block-second');
    expect(selectSingleBlock).toHaveBeenCalledWith('block-first');
    expect(result.current.deleteBlockCandidate).toBeUndefined();
  });

  it('keeps the template guard for fixed blocks instead of merging', () => {
    const firstBlock = createBlock({ body: '第一块', id: 'block-first', order: 1 });
    const lockedBlock = createBlock({ body: '固定块', id: 'block-locked', order: 2 });
    const { onDeleteBlock, onStatusChange, onUpdateBlock, result } = renderBlockOperations({
      blocks: [firstBlock, lockedBlock],
      isBlockDeletionLocked: (block) => block.id === 'block-locked',
    });

    let handled = false;
    act(() => {
      handled = result.current.handleMergeBlockWithPrevious(lockedBlock, '固定块');
    });

    expect(handled).toBe(true);
    expect(onStatusChange).toHaveBeenCalledWith('项目立项模板固定块不能删除，可编辑内容或新增补充块。');
    expect(onUpdateBlock).not.toHaveBeenCalled();
    expect(onDeleteBlock).not.toHaveBeenCalled();
  });

  it('does nothing when the note block has no previous block', () => {
    const firstBlock = createBlock({ body: '第一块', id: 'block-first', order: 1 });
    const { onDeleteBlock, onUpdateBlock, result } = renderBlockOperations({ blocks: [firstBlock] });

    let handled = true;
    act(() => {
      handled = result.current.handleMergeBlockWithPrevious(firstBlock, '第一块');
    });

    expect(handled).toBe(false);
    expect(onUpdateBlock).not.toHaveBeenCalled();
    expect(onDeleteBlock).not.toHaveBeenCalled();
  });

  it('does nothing when the previous block is not a note block', () => {
    const listBlock = createBlock({ body: 'list:list-1', id: 'block-list', kind: 'list_ref', order: 1 });
    const noteBlock = createBlock({ body: '正文', id: 'block-note', order: 2 });
    const { onDeleteBlock, onUpdateBlock, result } = renderBlockOperations({ blocks: [listBlock, noteBlock] });

    let handled = true;
    act(() => {
      handled = result.current.handleMergeBlockWithPrevious(noteBlock, '正文');
    });

    expect(handled).toBe(false);
    expect(onUpdateBlock).not.toHaveBeenCalled();
    expect(onDeleteBlock).not.toHaveBeenCalled();
  });

  it('routes block-level Backspace on a note block to merge instead of the delete confirmation', () => {
    const firstBlock = createBlock({ body: '第一块', id: 'block-first', order: 1 });
    const emptyBlock = createBlock({ body: '', id: 'block-empty', order: 2 });
    const { onDeleteBlock, onUpdateBlock, result } = renderBlockOperations({ blocks: [firstBlock, emptyBlock] });

    act(() => {
      result.current.handleBlockShortcutKeyDown(createBackspaceShortcutEvent(), emptyBlock);
    });

    expect(onUpdateBlock).toHaveBeenCalledWith('block-first', { body: '第一块' });
    expect(onDeleteBlock).toHaveBeenCalledWith('block-empty');
    expect(result.current.deleteBlockCandidate).toBeUndefined();
  });

  it('keeps the delete confirmation for block-level Backspace on non-note blocks', () => {
    const firstBlock = createBlock({ body: '第一块', id: 'block-first', order: 1 });
    const evidenceBlock = createBlock({ body: '证据', id: 'block-evidence', kind: 'evidence', order: 2 });
    const { onDeleteBlock, result } = renderBlockOperations({ blocks: [firstBlock, evidenceBlock] });

    act(() => {
      result.current.handleBlockShortcutKeyDown(createBackspaceShortcutEvent(), evidenceBlock);
    });

    expect(onDeleteBlock).not.toHaveBeenCalled();
    expect(result.current.deleteBlockCandidate).toEqual([evidenceBlock]);
  });
});

describe('useChannelCanvasBlockOperations caret movement across blocks', () => {
  beforeEach(() => {
    vi.mocked(focusChannelCanvasBlockBodyAtTextOffset).mockClear();
  });

  it('moves the caret to the end of the previous note block', () => {
    const firstBlock = createBlock({ body: '第一行<br>第二行', id: 'block-first', order: 1 });
    const secondBlock = createBlock({ body: '第二块', id: 'block-second', order: 2 });
    const { result, selectSingleBlock } = renderBlockOperations({ blocks: [firstBlock, secondBlock] });

    let handled = false;
    act(() => {
      handled = result.current.handleMoveCaretToAdjacentBlock(secondBlock, 'up');
    });

    expect(handled).toBe(true);
    expect(selectSingleBlock).toHaveBeenCalledWith('block-first');
    expect(focusChannelCanvasBlockBodyAtTextOffset).toHaveBeenCalledWith('block-first', '第一行第二行'.length);
  });

  it('moves the caret to the start of the next note block', () => {
    const firstBlock = createBlock({ body: '第一块', id: 'block-first', order: 1 });
    const secondBlock = createBlock({ body: '第二块', id: 'block-second', order: 2 });
    const { result, selectSingleBlock } = renderBlockOperations({ blocks: [firstBlock, secondBlock] });

    let handled = false;
    act(() => {
      handled = result.current.handleMoveCaretToAdjacentBlock(firstBlock, 'down');
    });

    expect(handled).toBe(true);
    expect(selectSingleBlock).toHaveBeenCalledWith('block-second');
    expect(focusChannelCanvasBlockBodyAtTextOffset).toHaveBeenCalledWith('block-second', 0);
  });

  it('keeps default behaviour when there is no adjacent block', () => {
    const onlyBlock = createBlock({ body: '唯一块', id: 'block-only', order: 1 });
    const { result } = renderBlockOperations({ blocks: [onlyBlock] });

    let handledUp = true;
    let handledDown = true;
    act(() => {
      handledUp = result.current.handleMoveCaretToAdjacentBlock(onlyBlock, 'up');
      handledDown = result.current.handleMoveCaretToAdjacentBlock(onlyBlock, 'down');
    });

    expect(handledUp).toBe(false);
    expect(handledDown).toBe(false);
    expect(focusChannelCanvasBlockBodyAtTextOffset).not.toHaveBeenCalled();
  });

  it('keeps default behaviour when the adjacent block is not a note block', () => {
    const listBlock = createBlock({ body: 'list:list-1', id: 'block-list', kind: 'list_ref', order: 1 });
    const noteBlock = createBlock({ body: '正文', id: 'block-note', order: 2 });
    const { result } = renderBlockOperations({ blocks: [listBlock, noteBlock] });

    let handled = true;
    act(() => {
      handled = result.current.handleMoveCaretToAdjacentBlock(noteBlock, 'up');
    });

    expect(handled).toBe(false);
    expect(focusChannelCanvasBlockBodyAtTextOffset).not.toHaveBeenCalled();
  });

  it('keeps default behaviour when the adjacent note renders as a todo block', () => {
    const todoBlock = createBlock({ body: '- [ ] 待办项', id: 'block-todo', noteFormat: 'todo', order: 1 });
    const noteBlock = createBlock({ body: '正文', id: 'block-note', order: 2 });
    const { result } = renderBlockOperations({ blocks: [todoBlock, noteBlock] });

    let handled = true;
    act(() => {
      handled = result.current.handleMoveCaretToAdjacentBlock(noteBlock, 'up');
    });

    expect(handled).toBe(false);
    expect(focusChannelCanvasBlockBodyAtTextOffset).not.toHaveBeenCalled();
  });

  it('keeps default behaviour for non-note source blocks', () => {
    const firstBlock = createBlock({ body: '第一块', id: 'block-first', order: 1 });
    const evidenceBlock = createBlock({ body: '证据', id: 'block-evidence', kind: 'evidence', order: 2 });
    const { result } = renderBlockOperations({ blocks: [firstBlock, evidenceBlock] });

    let handled = true;
    act(() => {
      handled = result.current.handleMoveCaretToAdjacentBlock(evidenceBlock, 'up');
    });

    expect(handled).toBe(false);
    expect(focusChannelCanvasBlockBodyAtTextOffset).not.toHaveBeenCalled();
  });
});

describe('useChannelCanvasBlockOperations delete and restore', () => {
  it('keeps the explicit note format when restoring deleted todo blocks', () => {
    const todoBlock = createBlock({ body: '- [ ] 待办项', id: 'block-todo', noteFormat: 'todo', order: 1 });
    const { onCreateBlock, onUpdateBlock, result } = renderBlockOperations({ blocks: [todoBlock] });

    act(() => {
      result.current.handleDeleteBlocks(['block-todo']);
    });
    act(() => {
      result.current.handleRestoreDeletedBlocks();
    });

    expect(onCreateBlock).toHaveBeenCalledWith('canvas-project-brd', 'note');
    expect(onUpdateBlock).toHaveBeenCalledWith(
      'block-created',
      expect.objectContaining({ body: '- [ ] 待办项', noteFormat: 'todo' }),
    );
  });
});
