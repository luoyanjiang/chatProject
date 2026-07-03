/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChannelCanvasBlock } from '../domain/types';
import { ChannelCanvasRichTextBlockEditor } from './ChannelCanvasRichTextBlockEditor';

const setCaret = (node: Node, offset: number) => {
  const caretRange = document.createRange();
  caretRange.setStart(node, offset);
  caretRange.collapse(true);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(caretRange);
};

const createBlock = (patch: Partial<ChannelCanvasBlock> = {}): ChannelCanvasBlock => ({
  body: '先写市场机会',
  canvasId: 'canvas-project-brd',
  channelId: 'channel-project-owned-cars',
  createdAt: '2026-06-25T08:00:00.000Z',
  createdBy: 'member-project-owner',
  id: 'block-market-opportunity',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  order: 1,
  sourceRefs: [],
  title: '市场机会',
  updatedAt: '2026-06-25T08:00:00.000Z',
  ...patch,
});

describe('ChannelCanvasRichTextBlockEditor', () => {
  afterEach(() => {
    cleanup();
  });

  it('only shows formatting controls while the block body is actively edited', async () => {
    render(
      <>
        <input aria-label="文档标题" />
        <ChannelCanvasRichTextBlockEditor
          block={createBlock()}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onSelect={vi.fn()}
          onUpdateBlock={vi.fn()}
        />
      </>,
    );

    expect(screen.queryByRole('toolbar', { name: '块格式工具：市场机会' })).toBeNull();

    await userEvent.click(screen.getByRole('textbox', { name: '编辑块：市场机会' }));
    const toolbar = screen.getByRole('toolbar', { name: '块格式工具：市场机会' });
    expect(within(toolbar).getByRole('button', { name: '文本操作：市场机会' })).toBeTruthy();

    await userEvent.click(screen.getByRole('textbox', { name: '文档标题' }));
    expect(screen.queryByRole('toolbar', { name: '块格式工具：市场机会' })).toBeNull();
  });

  it('keeps repeated Enter presses inside the current document block', () => {
    const handleExitToInsertLine = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onExitToInsertLine={handleExitToInsertLine}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(true);
    expect(handleExitToInsertLine).not.toHaveBeenCalled();
  });

  it('persists consecutive blank lines from the contenteditable body', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    editor.innerHTML = '第一段<br><br><br>第二段';
    fireEvent.input(editor);

    expect(handleUpdateBlock).toHaveBeenLastCalledWith('block-market-opportunity', {
      body: '第一段<br><br><br>第二段',
    });
  });

  it('splits the note block at the caret when Enter is pressed', () => {
    const handleSplitBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '第一段<br>第二段' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onSplitBlock={handleSplitBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.childNodes[2], 0);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(false);
    expect(handleSplitBlock).toHaveBeenCalledWith({ afterHtml: '第二段', beforeHtml: '第一段<br>' });
  });

  it('splits with an empty trailing body when Enter is pressed at the end', () => {
    const handleSplitBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onSplitBlock={handleSplitBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, '先写市场机会'.length);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(false);
    expect(handleSplitBlock).toHaveBeenCalledWith({ afterHtml: '', beforeHtml: '先写市场机会' });
  });

  it('keeps Shift+Enter as an in-block line break instead of splitting', () => {
    const handleSplitBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onSplitBlock={handleSplitBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 2);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter', shiftKey: true })).toBe(true);
    expect(handleSplitBlock).not.toHaveBeenCalled();
  });

  it('does not split while IME composition is active', () => {
    const handleSplitBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onSplitBlock={handleSplitBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 2);

    expect(
      fireEvent.keyDown(editor, { bubbles: true, cancelable: true, isComposing: true, key: 'Enter' }),
    ).toBe(true);
    expect(handleSplitBlock).not.toHaveBeenCalled();
  });

  it('requests a merge with the previous block when Backspace is pressed at the start', () => {
    const handleMergeWithPreviousBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMergeWithPreviousBlock={handleMergeWithPreviousBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 0);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Backspace' })).toBe(false);
    expect(handleMergeWithPreviousBlock).toHaveBeenCalledWith('先写市场机会');
  });

  it('keeps default Backspace behaviour when the caret is not at the start', () => {
    const handleMergeWithPreviousBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMergeWithPreviousBlock={handleMergeWithPreviousBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 2);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Backspace' })).toBe(true);
    expect(handleMergeWithPreviousBlock).not.toHaveBeenCalled();
  });

  it('leaves the caret in place when the merge request is declined', () => {
    const handleMergeWithPreviousBlock = vi.fn().mockReturnValue(false);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMergeWithPreviousBlock={handleMergeWithPreviousBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 0);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Backspace' })).toBe(true);
    expect(handleMergeWithPreviousBlock).toHaveBeenCalledWith('先写市场机会');
  });

  it('does not merge while IME composition is active', () => {
    const handleMergeWithPreviousBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMergeWithPreviousBlock={handleMergeWithPreviousBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 0);

    expect(
      fireEvent.keyDown(editor, { bubbles: true, cancelable: true, isComposing: true, key: 'Backspace' }),
    ).toBe(true);
    expect(handleMergeWithPreviousBlock).not.toHaveBeenCalled();
  });

  it('moves the caret to the previous block when ArrowUp is pressed at the start', () => {
    const handleMoveCaretToAdjacentBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 0);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowUp' })).toBe(false);
    expect(handleMoveCaretToAdjacentBlock).toHaveBeenCalledWith('up');
  });

  it('keeps default ArrowUp behaviour when the caret is not at the start', () => {
    const handleMoveCaretToAdjacentBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 2);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowUp' })).toBe(true);
    expect(handleMoveCaretToAdjacentBlock).not.toHaveBeenCalled();
  });

  it('moves the caret to the next block when ArrowDown is pressed at the end', () => {
    const handleMoveCaretToAdjacentBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, '先写市场机会'.length);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowDown' })).toBe(false);
    expect(handleMoveCaretToAdjacentBlock).toHaveBeenCalledWith('down');
  });

  it('keeps default ArrowDown behaviour when the caret is not at the end', () => {
    const handleMoveCaretToAdjacentBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 2);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowDown' })).toBe(true);
    expect(handleMoveCaretToAdjacentBlock).not.toHaveBeenCalled();
  });

  it('keeps default arrow behaviour when the caret move is declined', () => {
    const handleMoveCaretToAdjacentBlock = vi.fn().mockReturnValue(false);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 0);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowUp' })).toBe(true);
    expect(handleMoveCaretToAdjacentBlock).toHaveBeenCalledWith('up');
  });

  it('keeps default arrow behaviour while extending a selection with Shift', () => {
    const handleMoveCaretToAdjacentBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, '先写市场机会'.length);

    expect(
      fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowDown', shiftKey: true }),
    ).toBe(true);
    expect(handleMoveCaretToAdjacentBlock).not.toHaveBeenCalled();
  });

  it('does not move the caret across blocks while IME composition is active', () => {
    const handleMoveCaretToAdjacentBlock = vi.fn().mockReturnValue(true);
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock()}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 0);

    expect(
      fireEvent.keyDown(editor, { bubbles: true, cancelable: true, isComposing: true, key: 'ArrowUp' }),
    ).toBe(true);
    expect(handleMoveCaretToAdjacentBlock).not.toHaveBeenCalled();
  });

  it('hides legacy project BRD guidance that was persisted in old local data', () => {
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({
          body: '描述市场机会。\n\nAI 可根据频道讨论、已有 Canvas 文档、List、数据分析、用户调研、市场调研和竞对调研辅助补齐。本模板块为项目立项固定块，不建议删除。',
        })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={vi.fn()}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    expect(editor.textContent).toBe('描述市场机会。');
    expect(editor.textContent).not.toContain('不建议删除');
  });
});
