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

  it('converts a leading "[]" into the todo body format when space is typed', () => {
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
    expect(handleUpdateBlock).toHaveBeenCalledWith('block-market-opportunity', { body: '- [ ] 买菜' });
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
