/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChannelCanvasBlock } from '../domain/types';
import { ChannelCanvasRichTextBlockEditor } from './ChannelCanvasRichTextBlockEditor';

const selectionToolbarRectMock = vi.hoisted(() => ({
  current: undefined as { bottom: number; left: number; right: number; top: number } | undefined,
}));

vi.mock('./channelCanvasSelectionToolbarModel', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./channelCanvasSelectionToolbarModel')>();
  return {
    ...actual,
    getChannelCanvasSelectionToolbarRangeRect: (range: Range) =>
      selectionToolbarRectMock.current ?? actual.getChannelCanvasSelectionToolbarRangeRect(range),
  };
});

const setCaret = (node: Node, offset: number) => {
  const caretRange = document.createRange();
  caretRange.setStart(node, offset);
  caretRange.collapse(true);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(caretRange);
};

const setSelection = (startNode: Node, startOffset: number, endNode: Node, endOffset: number) => {
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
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
    selectionToolbarRectMock.current = undefined;
    window.getSelection()?.removeAllRanges();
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

  it('converts a leading "-" into a bullet list when space is typed', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '-买菜' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 1);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(false);
    expect(handleUpdateBlock).toHaveBeenCalledWith('block-market-opportunity', { body: '<ul><li>买菜</li></ul>' });
    expect(editor.innerHTML).toBe('<ul><li>买菜</li></ul>');

    const selection = window.getSelection();
    expect(selection?.anchorNode).toBe(editor.querySelector('li')?.firstChild);
    expect(selection?.anchorOffset).toBe(0);
  });

  it('converts a leading "[]" into an explicit todo block when space is typed', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '[]买菜' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 2);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(false);
    expect(handleUpdateBlock).toHaveBeenCalledWith('block-market-opportunity', {
      body: '- [ ] 买菜',
      noteFormat: 'todo',
    });
  });

  it('converts a leading "#" into an h3 heading when space is typed', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '#本周目标' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 1);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(false);
    expect(handleUpdateBlock).toHaveBeenCalledWith('block-market-opportunity', { body: '<h3>本周目标</h3>' });
    expect(editor.innerHTML).toBe('<h3>本周目标</h3>');
  });

  it('converts a leading "##" into an h4 heading when space is typed', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '##小节' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 2);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(false);
    expect(handleUpdateBlock).toHaveBeenCalledWith('block-market-opportunity', { body: '<h4>小节</h4>' });
  });

  it('converts a leading ">" into a blockquote when space is typed', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '>引用一句话' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 1);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(false);
    expect(handleUpdateBlock).toHaveBeenCalledWith('block-market-opportunity', {
      body: '<blockquote>引用一句话</blockquote>',
    });
  });

  it('keeps default space behaviour when the marker does not start the body', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '说明-' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 3);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(true);
    expect(handleUpdateBlock).not.toHaveBeenCalled();
  });

  it('keeps default space behaviour for a marker on a later line', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '第一行<br>-' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.childNodes[2], 1);

    expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(true);
    expect(handleUpdateBlock).not.toHaveBeenCalled();
  });

  it('does not convert markdown markers while IME composition is active', () => {
    const handleUpdateBlock = vi.fn();
    render(
      <ChannelCanvasRichTextBlockEditor
        block={createBlock({ body: '-买菜' })}
        blockTitle="市场机会"
        onAddComment={vi.fn()}
        onUpdateBlock={handleUpdateBlock}
      />,
    );

    const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
    setCaret(editor.firstChild as Node, 1);

    expect(
      fireEvent.keyDown(editor, { bubbles: true, cancelable: true, isComposing: true, key: ' ' }),
    ).toBe(true);
    expect(handleUpdateBlock).not.toHaveBeenCalled();
  });

  describe('inline slash menu', () => {
    const renderEditorWithSlashMenu = (body = '', overrides: Record<string, unknown> = {}) => {
      const handleApplySlashMenuOption = vi.fn();
      const handleInviteAgentFromSlashMenu = vi.fn();
      const handleMoveCaretToAdjacentBlock = vi.fn().mockReturnValue(true);
      const handleSplitBlock = vi.fn().mockReturnValue(true);
      const handleUpdateBlock = vi.fn();
      render(
        <>
          <input aria-label="文档标题" />
          <ChannelCanvasRichTextBlockEditor
            block={createBlock({ body })}
            blockTitle="市场机会"
            onAddComment={vi.fn()}
            onApplySlashMenuOption={handleApplySlashMenuOption}
            onInviteAgentFromSlashMenu={handleInviteAgentFromSlashMenu}
            onMoveCaretToAdjacentBlock={handleMoveCaretToAdjacentBlock}
            onSplitBlock={handleSplitBlock}
            onUpdateBlock={handleUpdateBlock}
            {...overrides}
          />
        </>,
      );

      return {
        editor: screen.getByRole('textbox', { name: '编辑块：市场机会' }),
        handleApplySlashMenuOption,
        handleInviteAgentFromSlashMenu,
        handleMoveCaretToAdjacentBlock,
        handleSplitBlock,
        handleUpdateBlock,
      };
    };

    const typeEditorContent = (editor: HTMLElement, html: string, caretNodeIndex: number, caretOffset: number) => {
      editor.innerHTML = html;
      setCaret(editor.childNodes[caretNodeIndex], caretOffset);
      fireEvent.input(editor);
    };

    const querySlashMenu = () => screen.queryByRole('menu', { name: '正文插入菜单：市场机会' });
    const getSlashMenu = () => screen.getByRole('menu', { name: '正文插入菜单：市场机会' });

    it('opens the menu when a slash is typed at the body start', () => {
      const { editor } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);

      const menu = getSlashMenu();
      expect(within(menu).getByRole('menuitem', { name: '文本' })).toBeTruthy();
      expect(within(menu).getByRole('menuitem', { name: 'List' })).toBeTruthy();
    });

    it('opens the menu when the Chinese enumeration comma is typed', () => {
      const { editor } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '、', 0, 1);

      expect(querySlashMenu()).toBeTruthy();
    });

    it('opens the menu at the start of a later line', () => {
      const { editor } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '第一行<br>/', 2, 1);

      expect(querySlashMenu()).toBeTruthy();
    });

    it('does not open inside a word such as a URL', () => {
      const { editor } = renderEditorWithSlashMenu();
      typeEditorContent(editor, 'https:/', 0, 7);

      expect(querySlashMenu()).toBeNull();
    });

    it('does not open while IME composition is active', () => {
      const { editor } = renderEditorWithSlashMenu();
      editor.innerHTML = '/';
      setCaret(editor.firstChild as Node, 1);
      fireEvent.input(editor, { isComposing: true });

      expect(querySlashMenu()).toBeNull();
    });

    it('filters the options while the query is typed', () => {
      const { editor } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);
      typeEditorContent(editor, '/标题', 0, 3);

      const menu = getSlashMenu();
      expect(within(menu).getAllByRole('menuitem')).toHaveLength(1);
      expect(within(menu).getByRole('menuitem', { name: '标题 1' })).toBeTruthy();
    });

    it('shows an empty hint when nothing matches', () => {
      const { editor } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);
      typeEditorContent(editor, '/zzz', 0, 4);

      expect(within(getSlashMenu()).getByText('无匹配')).toBeTruthy();
    });

    it('closes when the trigger character is deleted', () => {
      const { editor } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);
      expect(querySlashMenu()).toBeTruthy();

      editor.innerHTML = '';
      fireEvent.input(editor);
      expect(querySlashMenu()).toBeNull();
    });

    it('closes on Escape without touching the body text', () => {
      const { editor } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);

      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Escape' })).toBe(false);
      expect(querySlashMenu()).toBeNull();
      expect(editor.textContent).toBe('/');
    });

    it('closes when focus leaves the editor', async () => {
      const { editor } = renderEditorWithSlashMenu();
      await userEvent.click(editor);
      typeEditorContent(editor, '/', 0, 1);
      expect(querySlashMenu()).toBeTruthy();

      await userEvent.click(screen.getByRole('textbox', { name: '文档标题' }));
      expect(querySlashMenu()).toBeNull();
    });

    it('moves the highlight with the arrow keys and wraps around', () => {
      const { editor, handleMoveCaretToAdjacentBlock } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);

      const menuItems = within(getSlashMenu()).getAllByRole('menuitem');
      expect(menuItems[0].dataset.highlighted).toBe('true');

      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowDown' })).toBe(false);
      expect(within(getSlashMenu()).getAllByRole('menuitem')[1].dataset.highlighted).toBe('true');

      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowUp' })).toBe(false);
      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowUp' })).toBe(false);
      const wrappedItems = within(getSlashMenu()).getAllByRole('menuitem');
      expect(wrappedItems[wrappedItems.length - 1].dataset.highlighted).toBe('true');

      expect(handleMoveCaretToAdjacentBlock).not.toHaveBeenCalled();
    });

    it('applies the highlighted option with Enter instead of splitting', () => {
      const { editor, handleApplySlashMenuOption, handleSplitBlock, handleUpdateBlock } =
        renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);
      fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'ArrowDown' });

      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(false);
      expect(handleSplitBlock).not.toHaveBeenCalled();
      expect(handleApplySlashMenuOption).toHaveBeenCalledWith(
        expect.objectContaining({ label: '标题 1' }),
        { remainingBodyHtml: '' },
      );
      expect(handleUpdateBlock).toHaveBeenLastCalledWith('block-market-opportunity', { body: '' });
      expect(querySlashMenu()).toBeNull();
    });

    it('removes the trigger and query but keeps the remaining body on apply', () => {
      const { editor, handleApplySlashMenuOption } = renderEditorWithSlashMenu('先写结论 ');
      typeEditorContent(editor, '先写结论 /', 0, 6);
      typeEditorContent(editor, '先写结论 /标题', 0, 8);

      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(false);
      expect(handleApplySlashMenuOption).toHaveBeenCalledWith(
        expect.objectContaining({ label: '标题 1' }),
        { remainingBodyHtml: '先写结论 ' },
      );
      expect(editor.textContent).toBe('先写结论 ');
    });

    it('closes without applying when Enter is pressed on an empty result list', () => {
      const { editor, handleApplySlashMenuOption, handleSplitBlock } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);
      typeEditorContent(editor, '/zzz', 0, 4);

      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: 'Enter' })).toBe(false);
      expect(handleApplySlashMenuOption).not.toHaveBeenCalled();
      expect(handleSplitBlock).not.toHaveBeenCalled();
      expect(querySlashMenu()).toBeNull();
    });

    it('applies an option with a click', async () => {
      const { editor, handleApplySlashMenuOption } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);

      await userEvent.click(within(getSlashMenu()).getByRole('menuitem', { name: '待办事项' }));
      expect(handleApplySlashMenuOption).toHaveBeenCalledWith(
        expect.objectContaining({ label: '待办事项' }),
        { remainingBodyHtml: '' },
      );
    });

    it('switches into the agent role list and invites an agent', async () => {
      const { editor, handleApplySlashMenuOption, handleInviteAgentFromSlashMenu } = renderEditorWithSlashMenu();
      typeEditorContent(editor, '/', 0, 1);

      await userEvent.click(within(getSlashMenu()).getByRole('menuitem', { name: '邀请 Agent' }));
      expect(handleApplySlashMenuOption).not.toHaveBeenCalled();
      expect(within(getSlashMenu()).getByRole('menuitem', { name: '返回块类型' })).toBeTruthy();

      await userEvent.click(within(getSlashMenu()).getByRole('menuitem', { name: '产品经理 Agent' }));
      expect(handleInviteAgentFromSlashMenu).toHaveBeenCalledWith('product_manager');
      expect(editor.textContent).toBe('');
      expect(querySlashMenu()).toBeNull();
    });

    it('does not open when the apply callback is not wired', () => {
      const { editor } = renderEditorWithSlashMenu('', { onApplySlashMenuOption: undefined });
      typeEditorContent(editor, '/', 0, 1);

      expect(querySlashMenu()).toBeNull();
    });
  });

  describe('selection floating toolbar', () => {
    const renderEditor = (body = '前缀重点后缀') => {
      const handleUpdateBlock = vi.fn();
      render(
        <>
          <p>编辑器外的文本</p>
          <input aria-label="文档标题" />
          <ChannelCanvasRichTextBlockEditor
            block={createBlock({ body })}
            blockTitle="市场机会"
            onAddComment={vi.fn()}
            onUpdateBlock={handleUpdateBlock}
          />
        </>,
      );

      return {
        editor: screen.getByRole('textbox', { name: '编辑块：市场机会' }),
        handleUpdateBlock,
      };
    };

    const queryToolbar = () => screen.queryByRole('toolbar', { name: '选区格式工具：市场机会' });
    const getToolbar = () => screen.getByRole('toolbar', { name: '选区格式工具：市场机会' });

    const selectEditorSlice = (editor: HTMLElement, start: number, end: number) => {
      setSelection(editor.firstChild as Node, start, editor.firstChild as Node, end);
    };

    it('shows the toolbar with the formatting quartet on mouseup over an expanded selection', () => {
      const { editor } = renderEditor();
      selectEditorSlice(editor, 2, 4);

      fireEvent.mouseUp(editor);

      const toolbar = getToolbar();
      expect(within(toolbar).getByRole('button', { name: '加粗：市场机会' })).toBeTruthy();
      expect(within(toolbar).getByRole('button', { name: '斜体：市场机会' })).toBeTruthy();
      expect(within(toolbar).getByRole('button', { name: '删除线：市场机会' })).toBeTruthy();
      expect(within(toolbar).getByRole('button', { name: '高亮：市场机会' })).toBeTruthy();
    });

    it('stays hidden while the selection is collapsed', () => {
      const { editor } = renderEditor();
      setCaret(editor.firstChild as Node, 2);

      fireEvent.mouseUp(editor);

      expect(queryToolbar()).toBeNull();
    });

    it('shows the toolbar after extending the selection with Shift+arrow keyup', () => {
      const { editor } = renderEditor();
      selectEditorSlice(editor, 2, 4);

      fireEvent.keyUp(editor, { key: 'ArrowRight', shiftKey: true });

      expect(queryToolbar()).toBeTruthy();
    });

    it('hides the toolbar when the selection collapses again', () => {
      const { editor } = renderEditor();
      selectEditorSlice(editor, 2, 4);
      fireEvent.mouseUp(editor);
      expect(queryToolbar()).toBeTruthy();

      setCaret(editor.firstChild as Node, 4);
      fireEvent.keyUp(editor, { key: 'ArrowRight' });

      expect(queryToolbar()).toBeNull();
    });

    it('ignores selections that live outside the editor', () => {
      const { editor } = renderEditor();
      const outsideText = screen.getByText('编辑器外的文本').firstChild as Node;
      setSelection(outsideText, 0, outsideText, 3);

      fireEvent.mouseUp(editor);

      expect(queryToolbar()).toBeNull();
    });

    it('does not appear during IME composition and reappears after it ends', () => {
      const { editor } = renderEditor();
      fireEvent.compositionStart(editor);
      selectEditorSlice(editor, 2, 4);

      fireEvent.mouseUp(editor);
      expect(queryToolbar()).toBeNull();

      fireEvent.compositionEnd(editor);
      expect(queryToolbar()).toBeTruthy();
    });

    it('hides the toolbar when focus moves outside the editor shell', async () => {
      const { editor } = renderEditor();
      await userEvent.click(editor);
      selectEditorSlice(editor, 2, 4);
      fireEvent.mouseUp(editor);
      expect(queryToolbar()).toBeTruthy();

      await userEvent.click(screen.getByRole('textbox', { name: '文档标题' }));

      expect(queryToolbar()).toBeNull();
    });

    it('keeps focus and selection because toolbar mousedown is prevented', () => {
      const { editor } = renderEditor();
      selectEditorSlice(editor, 2, 4);
      fireEvent.mouseUp(editor);

      expect(
        fireEvent.mouseDown(within(getToolbar()).getByRole('button', { name: '加粗：市场机会' }), {
          bubbles: true,
          cancelable: true,
        }),
      ).toBe(false);
    });

    it('bolds only the selected slice, persists the body and keeps the toolbar open', () => {
      const { editor, handleUpdateBlock } = renderEditor();
      selectEditorSlice(editor, 2, 4);
      fireEvent.mouseUp(editor);

      fireEvent.click(within(getToolbar()).getByRole('button', { name: '加粗：市场机会' }));

      expect(editor.innerHTML).toBe('前缀<strong>重点</strong>后缀');
      expect(handleUpdateBlock).toHaveBeenLastCalledWith('block-market-opportunity', {
        body: '前缀<strong>重点</strong>后缀',
      });
      expect(window.getSelection()?.toString()).toBe('重点');
      expect(queryToolbar()).toBeTruthy();
    });

    it('stacks italic and strikethrough on the kept selection', () => {
      const { editor } = renderEditor();
      selectEditorSlice(editor, 2, 4);
      fireEvent.mouseUp(editor);

      fireEvent.click(within(getToolbar()).getByRole('button', { name: '斜体：市场机会' }));
      fireEvent.click(within(getToolbar()).getByRole('button', { name: '删除线：市场机会' }));

      expect(editor.innerHTML).toBe('前缀<em><s>重点</s></em>后缀');
      expect(window.getSelection()?.toString()).toBe('重点');
    });

    it('toggles the highlight mark from the toolbar', () => {
      const { editor, handleUpdateBlock } = renderEditor();
      selectEditorSlice(editor, 2, 4);
      fireEvent.mouseUp(editor);

      fireEvent.click(within(getToolbar()).getByRole('button', { name: '高亮：市场机会' }));
      expect(editor.innerHTML).toBe('前缀<mark>重点</mark>后缀');
      expect(handleUpdateBlock).toHaveBeenLastCalledWith('block-market-opportunity', {
        body: '前缀<mark>重点</mark>后缀',
      });

      fireEvent.click(within(getToolbar()).getByRole('button', { name: '高亮：市场机会' }));
      expect(editor.innerHTML).toBe('前缀重点后缀');
      expect(window.getSelection()?.toString()).toBe('重点');
    });

    it('positions the toolbar centered above the selection', () => {
      selectionToolbarRectMock.current = { bottom: 320, left: 100, right: 300, top: 300 };
      const { editor } = renderEditor();
      selectEditorSlice(editor, 2, 4);

      fireEvent.mouseUp(editor);

      const toolbar = getToolbar();
      expect(toolbar.classList.contains('open-below')).toBe(false);
      expect(toolbar.style.left).toBe('200px');
      expect(toolbar.style.top).toBe('292px');
    });

    it('flips below the selection near the viewport top edge', () => {
      selectionToolbarRectMock.current = { bottom: 30, left: 100, right: 300, top: 10 };
      const { editor } = renderEditor();
      selectEditorSlice(editor, 2, 4);

      fireEvent.mouseUp(editor);

      const toolbar = getToolbar();
      expect(toolbar.classList.contains('open-below')).toBe(true);
      expect(toolbar.style.top).toBe('38px');
    });

    it('hides the toolbar once the selection scrolls out of the viewport', () => {
      selectionToolbarRectMock.current = { bottom: 320, left: 100, right: 300, top: 300 };
      const { editor } = renderEditor();
      selectEditorSlice(editor, 2, 4);
      fireEvent.mouseUp(editor);
      expect(queryToolbar()).toBeTruthy();

      selectionToolbarRectMock.current = { bottom: -20, left: 100, right: 300, top: -40 };
      fireEvent.scroll(window);

      expect(queryToolbar()).toBeNull();
    });
  });

  describe('selection toolbar AI rewrite action', () => {
    const renderEditorWithAiRewrite = (overrides: Record<string, unknown> = {}) => {
      const handleRequestAiRewrite = vi.fn();
      const handleUpdateBlock = vi.fn();
      render(
        <ChannelCanvasRichTextBlockEditor
          block={createBlock({ body: '前缀重点后缀' })}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onRequestAiRewrite={handleRequestAiRewrite}
          onUpdateBlock={handleUpdateBlock}
          {...overrides}
        />,
      );

      return {
        editor: screen.getByRole('textbox', { name: '编辑块：市场机会' }),
        handleRequestAiRewrite,
        handleUpdateBlock,
      };
    };

    const openToolbarOverSelection = (editor: HTMLElement) => {
      setSelection(editor.firstChild as Node, 2, editor.firstChild as Node, 4);
      fireEvent.mouseUp(editor);
      return screen.getByRole('toolbar', { name: '选区格式工具：市场机会' });
    };

    it('appends the AI rewrite button after the formatting quartet', () => {
      const { editor } = renderEditorWithAiRewrite();
      const toolbar = openToolbarOverSelection(editor);

      const buttons = within(toolbar).getAllByRole('button');
      expect(buttons[buttons.length - 1]).toBe(within(toolbar).getByRole('button', { name: 'AI 改写：市场机会' }));
      expect(within(toolbar).getByRole('button', { name: 'AI 改写：市场机会' }).textContent).toContain('AI 改写');
    });

    it('hides the AI rewrite button when the callback is not wired', () => {
      const { editor } = renderEditorWithAiRewrite({ onRequestAiRewrite: undefined });
      const toolbar = openToolbarOverSelection(editor);

      expect(within(toolbar).queryByRole('button', { name: 'AI 改写：市场机会' })).toBeNull();
      expect(within(toolbar).getByRole('button', { name: '加粗：市场机会' })).toBeTruthy();
    });

    it('sends the selected text and hides the toolbar without touching the body', () => {
      const { editor, handleRequestAiRewrite, handleUpdateBlock } = renderEditorWithAiRewrite();
      const toolbar = openToolbarOverSelection(editor);

      fireEvent.click(within(toolbar).getByRole('button', { name: 'AI 改写：市场机会' }));

      expect(handleRequestAiRewrite).toHaveBeenCalledWith({ selectedText: '重点' });
      expect(handleUpdateBlock).not.toHaveBeenCalled();
      expect(editor.innerHTML).toBe('前缀重点后缀');
      expect(screen.queryByRole('toolbar', { name: '选区格式工具：市场机会' })).toBeNull();
    });
  });

  describe('empty line space Ask AI', () => {
    const renderEditorWithAskAi = (body = '', overrides: Record<string, unknown> = {}) => {
      const handleAskAi = vi.fn();
      const handleApplySlashMenuOption = vi.fn();
      const handleSplitBlock = vi.fn().mockReturnValue(true);
      const handleUpdateBlock = vi.fn();
      render(
        <ChannelCanvasRichTextBlockEditor
          block={createBlock({ body })}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onApplySlashMenuOption={handleApplySlashMenuOption}
          onAskAi={handleAskAi}
          onSplitBlock={handleSplitBlock}
          onUpdateBlock={handleUpdateBlock}
          {...overrides}
        />,
      );

      return {
        editor: screen.getByRole('textbox', { name: '编辑块：市场机会' }),
        handleApplySlashMenuOption,
        handleAskAi,
        handleSplitBlock,
        handleUpdateBlock,
      };
    };

    const queryAskAiInput = () => screen.queryByRole('textbox', { name: 'Ask AI 输入：市场机会' });
    const getAskAiInput = () => screen.getByRole('textbox', { name: 'Ask AI 输入：市场机会' });

    const pressSpaceOnEmptyEditor = (editor: HTMLElement) => {
      setCaret(editor, 0);
      return fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' });
    };

    it('opens the Ask AI input and swallows the space on an empty note body', () => {
      const { editor, handleUpdateBlock } = renderEditorWithAskAi();

      expect(pressSpaceOnEmptyEditor(editor)).toBe(false);

      const input = getAskAiInput();
      expect(document.activeElement).toBe(input);
      expect(editor.textContent).toBe('');
      expect(handleUpdateBlock).not.toHaveBeenCalled();
    });

    it('submits the prompt with Enter and closes the input', () => {
      const { editor, handleAskAi, handleSplitBlock } = renderEditorWithAskAi();
      pressSpaceOnEmptyEditor(editor);

      const input = getAskAiInput();
      fireEvent.change(input, { target: { value: '写一段竞品对比小结' } });
      fireEvent.keyDown(input, { bubbles: true, cancelable: true, key: 'Enter' });

      expect(handleAskAi).toHaveBeenCalledWith('写一段竞品对比小结');
      expect(handleSplitBlock).not.toHaveBeenCalled();
      expect(queryAskAiInput()).toBeNull();
    });

    it('keeps the input open when Enter is pressed without a prompt', () => {
      const { editor, handleAskAi } = renderEditorWithAskAi();
      pressSpaceOnEmptyEditor(editor);

      fireEvent.keyDown(getAskAiInput(), { bubbles: true, cancelable: true, key: 'Enter' });

      expect(handleAskAi).not.toHaveBeenCalled();
      expect(queryAskAiInput()).toBeTruthy();
    });

    it('does not submit while IME composition is active inside the input', () => {
      const { editor, handleAskAi } = renderEditorWithAskAi();
      pressSpaceOnEmptyEditor(editor);

      const input = getAskAiInput();
      fireEvent.change(input, { target: { value: '写点什么' } });
      fireEvent.keyDown(input, { bubbles: true, cancelable: true, isComposing: true, key: 'Enter' });

      expect(handleAskAi).not.toHaveBeenCalled();
      expect(queryAskAiInput()).toBeTruthy();
    });

    it('closes on Escape, restores focus and leaves the body untouched', () => {
      const { editor, handleAskAi, handleUpdateBlock } = renderEditorWithAskAi();
      pressSpaceOnEmptyEditor(editor);

      fireEvent.keyDown(getAskAiInput(), { bubbles: true, cancelable: true, key: 'Escape' });

      expect(queryAskAiInput()).toBeNull();
      expect(handleAskAi).not.toHaveBeenCalled();
      expect(handleUpdateBlock).not.toHaveBeenCalled();
      expect(editor.textContent).toBe('');
      expect(document.activeElement).toBe(editor);
    });

    it('keeps default space behaviour once the body has content', () => {
      const { editor } = renderEditorWithAskAi('已有内容');
      setCaret(editor.firstChild as Node, 4);

      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(true);
      expect(queryAskAiInput()).toBeNull();
    });

    it('does not open for non-note blocks', () => {
      const handleAskAi = vi.fn();
      render(
        <ChannelCanvasRichTextBlockEditor
          block={createBlock({ body: '', kind: 'evidence' })}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onAskAi={handleAskAi}
          onUpdateBlock={vi.fn()}
        />,
      );

      const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
      expect(pressSpaceOnEmptyEditor(editor)).toBe(true);
      expect(queryAskAiInput()).toBeNull();
    });

    it('does not open while IME composition is active', () => {
      const { editor } = renderEditorWithAskAi();
      setCaret(editor, 0);

      expect(
        fireEvent.keyDown(editor, { bubbles: true, cancelable: true, isComposing: true, key: ' ' }),
      ).toBe(true);
      expect(queryAskAiInput()).toBeNull();
    });

    it('does not open when the Ask AI callback is not wired', () => {
      const { editor } = renderEditorWithAskAi('', { onAskAi: undefined });

      expect(pressSpaceOnEmptyEditor(editor)).toBe(true);
      expect(queryAskAiInput()).toBeNull();
    });

    it('leaves the slash menu in charge while it is open', () => {
      const { editor } = renderEditorWithAskAi();
      editor.innerHTML = '/';
      setCaret(editor.firstChild as Node, 1);
      fireEvent.input(editor);
      expect(screen.queryByRole('menu', { name: '正文插入菜单：市场机会' })).toBeTruthy();

      expect(fireEvent.keyDown(editor, { bubbles: true, cancelable: true, key: ' ' })).toBe(true);
      expect(queryAskAiInput()).toBeNull();
      expect(screen.queryByRole('menu', { name: '正文插入菜单：市场机会' })).toBeTruthy();
    });

    it('does not open the slash menu from text typed into the Ask AI input', () => {
      const { editor } = renderEditorWithAskAi();
      pressSpaceOnEmptyEditor(editor);

      const input = getAskAiInput();
      fireEvent.change(input, { target: { value: '/' } });

      expect(screen.queryByRole('menu', { name: '正文插入菜单：市场机会' })).toBeNull();
      expect(queryAskAiInput()).toBeTruthy();
    });
  });

  describe('text action menu without duplicated formatting', () => {
    it('keeps only bullet, color and annotation entries in the ⋮ menu', async () => {
      render(
        <ChannelCanvasRichTextBlockEditor
          block={createBlock()}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onUpdateBlock={vi.fn()}
        />,
      );

      await userEvent.click(screen.getByRole('textbox', { name: '编辑块：市场机会' }));
      await userEvent.click(screen.getByRole('button', { name: '文本操作：市场机会' }));

      const menu = screen.getByRole('menu', { name: '文本操作菜单：市场机会' });
      expect(within(menu).getByRole('button', { name: '项目符号：市场机会' })).toBeTruthy();
      expect(within(menu).getByRole('button', { name: '编号列表：市场机会' })).toBeTruthy();
      expect(within(menu).getByRole('button', { name: '增加缩进：市场机会' })).toBeTruthy();
      expect(within(menu).getByRole('button', { name: '减少缩进：市场机会' })).toBeTruthy();
      expect(within(menu).getByRole('button', { name: '文字颜色：市场机会' })).toBeTruthy();
      expect(within(menu).getByRole('button', { name: '批注：市场机会' })).toBeTruthy();
      expect(within(menu).queryByRole('button', { name: '加粗：市场机会' })).toBeNull();
      expect(within(menu).queryByRole('button', { name: '斜体：市场机会' })).toBeNull();
      expect(within(menu).queryByRole('button', { name: '删除线：市场机会' })).toBeNull();
    });

    it('applies a numbered list to the block body via the format menu', async () => {
      const handleUpdateBlock = vi.fn();
      render(
        <ChannelCanvasRichTextBlockEditor
          block={createBlock({ body: '市场机会' })}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onUpdateBlock={handleUpdateBlock}
        />,
      );

      await userEvent.click(screen.getByRole('textbox', { name: '编辑块：市场机会' }));
      await userEvent.click(screen.getByRole('button', { name: '文本操作：市场机会' }));
      await userEvent.click(screen.getByRole('button', { name: '编号列表：市场机会' }));

      // jsdom 无 execCommand → 走确定性回退：把正文包成 <ol><li>，<ol> 已在消毒白名单内并落库。
      expect(handleUpdateBlock).toHaveBeenCalled();
      const lastCall = handleUpdateBlock.mock.calls.at(-1);
      expect(String(lastCall?.[1]?.body)).toContain('<ol>');
      expect(String(lastCall?.[1]?.body)).toContain('市场机会');
    });

    it('dismisses the format menu when clicking elsewhere in the editor', async () => {
      render(
        <ChannelCanvasRichTextBlockEditor
          block={createBlock({ body: '市场机会正文' })}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onUpdateBlock={vi.fn()}
        />,
      );

      const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
      await userEvent.click(editor);
      await userEvent.click(screen.getByRole('button', { name: '文本操作：市场机会' }));
      expect(screen.getByRole('menu', { name: '文本操作菜单：市场机会' })).toBeTruthy();

      // 点回正文（编辑区内、浮层之外）→ 下拉收起。
      await userEvent.pointer({ target: editor, keys: '[MouseLeft]' });
      expect(screen.queryByRole('menu', { name: '文本操作菜单：市场机会' })).toBeNull();
    });

    it('applies the text color to the current selection only', async () => {
      const handleUpdateBlock = vi.fn();
      render(
        <ChannelCanvasRichTextBlockEditor
          block={createBlock({ body: '前缀重点后缀' })}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onUpdateBlock={handleUpdateBlock}
        />,
      );

      const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
      await userEvent.click(editor);
      setSelection(editor.firstChild as Node, 2, editor.firstChild as Node, 4);

      await userEvent.click(screen.getByRole('button', { name: '文本操作：市场机会' }));
      await userEvent.click(screen.getByRole('button', { name: '文字颜色：市场机会' }));
      await userEvent.click(screen.getByRole('button', { name: '设置文字颜色为蓝色：市场机会' }));

      const coloredSpan = editor.querySelector('span');
      expect(coloredSpan?.textContent).toBe('重点');
      expect(coloredSpan?.getAttribute('style')).toMatch(/color:/);
      expect(editor.textContent).toBe('前缀重点后缀');
      expect(handleUpdateBlock).toHaveBeenCalled();
    });

    it('does not fall back to formatting the whole block without a selection', async () => {
      const handleUpdateBlock = vi.fn();
      render(
        <ChannelCanvasRichTextBlockEditor
          block={createBlock({ body: '前缀重点后缀' })}
          blockTitle="市场机会"
          onAddComment={vi.fn()}
          onUpdateBlock={handleUpdateBlock}
        />,
      );

      const editor = screen.getByRole('textbox', { name: '编辑块：市场机会' });
      await userEvent.click(editor);
      setCaret(editor.firstChild as Node, 2);

      await userEvent.click(screen.getByRole('button', { name: '文本操作：市场机会' }));
      await userEvent.click(screen.getByRole('button', { name: '文字颜色：市场机会' }));
      await userEvent.click(screen.getByRole('button', { name: '设置文字颜色为蓝色：市场机会' }));

      expect(editor.innerHTML).toBe('前缀重点后缀');
      expect(handleUpdateBlock).not.toHaveBeenCalled();
    });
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
