/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyChannelCanvasSelectionFormatAction,
  channelCanvasSelectionToolbarActions,
  channelCanvasSelectionToolbarEstimatedHeight,
  getChannelCanvasSelectionToolbarPlacement,
  getChannelCanvasSelectionToolbarRangeRect,
  isChannelCanvasSelectionToolbarFormatAction,
  shouldShowChannelCanvasSelectionToolbar,
  type ChannelCanvasSelectionToolbarAction,
} from './channelCanvasSelectionToolbarModel';

const getAction = (id: ChannelCanvasSelectionToolbarAction['id']) => {
  const action = channelCanvasSelectionToolbarActions.find((candidate) => candidate.id === id);
  if (!action || !isChannelCanvasSelectionToolbarFormatAction(action)) {
    throw new Error(`missing selection toolbar format action: ${id}`);
  }
  return action;
};

describe('channelCanvasSelectionToolbarActions', () => {
  it('exposes the formatting quartet plus the trailing AI rewrite action', () => {
    expect(channelCanvasSelectionToolbarActions.map((action) => action.id)).toEqual([
      'bold',
      'italic',
      'strike',
      'highlight',
      'ai_rewrite',
    ]);
    expect(channelCanvasSelectionToolbarActions.map((action) => action.label)).toEqual([
      '加粗',
      '斜体',
      '删除线',
      '高亮',
      'AI 改写',
    ]);
  });

  it('keeps the AI rewrite action out of the formatting actions', () => {
    const aiAction = channelCanvasSelectionToolbarActions.find((action) => action.id === 'ai_rewrite');
    expect(aiAction?.kind).toBe('ai');
    expect(aiAction && isChannelCanvasSelectionToolbarFormatAction(aiAction)).toBe(false);
    expect(
      channelCanvasSelectionToolbarActions
        .filter((action) => action.id !== 'ai_rewrite')
        .every((action) => isChannelCanvasSelectionToolbarFormatAction(action)),
    ).toBe(true);
  });
});

describe('shouldShowChannelCanvasSelectionToolbar', () => {
  const visibleRect = { bottom: 220, left: 40, right: 180, top: 200 };

  it('shows for an expanded selection inside the viewport', () => {
    expect(
      shouldShowChannelCanvasSelectionToolbar({
        isCollapsed: false,
        isComposing: false,
        selectionRect: visibleRect,
        viewportHeight: 800,
      }),
    ).toBe(true);
  });

  it('hides for a collapsed selection', () => {
    expect(
      shouldShowChannelCanvasSelectionToolbar({
        isCollapsed: true,
        isComposing: false,
        selectionRect: visibleRect,
        viewportHeight: 800,
      }),
    ).toBe(false);
  });

  it('hides while IME composition is active', () => {
    expect(
      shouldShowChannelCanvasSelectionToolbar({
        isCollapsed: false,
        isComposing: true,
        selectionRect: visibleRect,
        viewportHeight: 800,
      }),
    ).toBe(false);
  });

  it('hides when the selection scrolled above the viewport', () => {
    expect(
      shouldShowChannelCanvasSelectionToolbar({
        isCollapsed: false,
        isComposing: false,
        selectionRect: { bottom: -10, left: 40, right: 180, top: -30 },
        viewportHeight: 800,
      }),
    ).toBe(false);
  });

  it('hides when the selection scrolled below the viewport', () => {
    expect(
      shouldShowChannelCanvasSelectionToolbar({
        isCollapsed: false,
        isComposing: false,
        selectionRect: { bottom: 920, left: 40, right: 180, top: 900 },
        viewportHeight: 800,
      }),
    ).toBe(false);
  });

  it('keeps the zero rect visible as the no-layout jsdom fallback', () => {
    expect(
      shouldShowChannelCanvasSelectionToolbar({
        isCollapsed: false,
        isComposing: false,
        selectionRect: { bottom: 0, left: 0, right: 0, top: 0 },
        viewportHeight: 800,
      }),
    ).toBe(true);
  });
});

describe('getChannelCanvasSelectionToolbarPlacement', () => {
  it('centers the toolbar above the selection when there is room', () => {
    expect(
      getChannelCanvasSelectionToolbarPlacement({
        selectionRect: { bottom: 320, left: 100, right: 300, top: 300 },
        shellRect: { left: 40, top: 60 },
      }),
    ).toEqual({ left: 160, openBelow: false, top: 232 });
  });

  it('flips below the selection near the viewport top edge', () => {
    expect(
      getChannelCanvasSelectionToolbarPlacement({
        selectionRect: { bottom: 30, left: 100, right: 300, top: 10 },
        shellRect: { left: 40, top: 0 },
      }),
    ).toEqual({ left: 160, openBelow: true, top: 38 });
  });

  it('keeps enough room for the estimated toolbar height before flipping', () => {
    const snugTop = channelCanvasSelectionToolbarEstimatedHeight + 8;
    expect(
      getChannelCanvasSelectionToolbarPlacement({
        selectionRect: { bottom: snugTop + 20, left: 100, right: 300, top: snugTop },
        shellRect: { left: 0, top: 0 },
      }).openBelow,
    ).toBe(false);
  });

  it('never anchors past the left edge of the editor shell', () => {
    expect(
      getChannelCanvasSelectionToolbarPlacement({
        selectionRect: { bottom: 320, left: 0, right: 10, top: 300 },
        shellRect: { left: 40, top: 60 },
      }).left,
    ).toBe(0);
  });
});

describe('getChannelCanvasSelectionToolbarRangeRect', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('returns the range rect when the environment reports one', () => {
    const range = {
      commonAncestorContainer: document.body,
      getBoundingClientRect: () => ({ bottom: 40, left: 10, right: 90, top: 20 }),
    } as unknown as Range;

    expect(getChannelCanvasSelectionToolbarRangeRect(range)).toEqual({ bottom: 40, left: 10, right: 90, top: 20 });
  });

  it('falls back to the closest element rect when the range rect is empty', () => {
    const editor = document.createElement('div');
    editor.textContent = '选区内容';
    document.body.appendChild(editor);
    editor.getBoundingClientRect = () => ({ bottom: 64, left: 8, right: 208, top: 44 }) as DOMRect;

    const range = document.createRange();
    range.selectNodeContents(editor);

    expect(getChannelCanvasSelectionToolbarRangeRect(range)).toEqual({ bottom: 64, left: 8, right: 208, top: 44 });
  });
});

describe('applyChannelCanvasSelectionFormatAction', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    window.getSelection()?.removeAllRanges();
  });

  const createEditorWithSelection = (html: string, selectRange: (editor: HTMLElement) => Range) => {
    const editor = document.createElement('div');
    editor.innerHTML = html;
    document.body.appendChild(editor);
    const range = selectRange(editor);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    return { editor, range };
  };

  const selectTextSlice = (node: Node, start: number, end: number) => {
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    return range;
  };

  it('declines collapsed ranges', () => {
    const { editor, range } = createEditorWithSelection('普通文本', (root) =>
      selectTextSlice(root.firstChild as Node, 1, 1),
    );

    expect(applyChannelCanvasSelectionFormatAction(editor, range, getAction('bold'))).toBe(false);
    expect(editor.innerHTML).toBe('普通文本');
  });

  it('wraps only the selected slice with the fallback tag when execCommand is unavailable', () => {
    const { editor, range } = createEditorWithSelection('前缀重点后缀', (root) =>
      selectTextSlice(root.firstChild as Node, 2, 4),
    );

    expect(applyChannelCanvasSelectionFormatAction(editor, range, getAction('bold'))).toBe(true);
    expect(editor.innerHTML).toBe('前缀<strong>重点</strong>后缀');
    expect(window.getSelection()?.toString()).toBe('重点');
  });

  it('uses execCommand on the live selection when the environment provides it', () => {
    const execCommand = vi.fn().mockReturnValue(true);
    (document as unknown as { execCommand?: typeof execCommand }).execCommand = execCommand;
    try {
      const { editor, range } = createEditorWithSelection('前缀重点后缀', (root) =>
        selectTextSlice(root.firstChild as Node, 2, 4),
      );

      expect(applyChannelCanvasSelectionFormatAction(editor, range, getAction('strike'))).toBe(true);
      expect(execCommand).toHaveBeenCalledWith('strikeThrough', false, undefined);
      expect(editor.innerHTML).toBe('前缀重点后缀');
    } finally {
      delete (document as unknown as { execCommand?: typeof execCommand }).execCommand;
    }
  });

  it('highlights the selection with a mark element even when execCommand exists', () => {
    const execCommand = vi.fn().mockReturnValue(true);
    (document as unknown as { execCommand?: typeof execCommand }).execCommand = execCommand;
    try {
      const { editor, range } = createEditorWithSelection('前缀重点后缀', (root) =>
        selectTextSlice(root.firstChild as Node, 2, 4),
      );

      expect(applyChannelCanvasSelectionFormatAction(editor, range, getAction('highlight'))).toBe(true);
      expect(execCommand).not.toHaveBeenCalled();
      expect(editor.innerHTML).toBe('前缀<mark>重点</mark>后缀');
      expect(window.getSelection()?.toString()).toBe('重点');
    } finally {
      delete (document as unknown as { execCommand?: typeof execCommand }).execCommand;
    }
  });

  it('toggles an existing highlight off and keeps the text selected', () => {
    const { editor } = createEditorWithSelection('前缀<mark>重点</mark>后缀', (root) => {
      const markText = root.querySelector('mark')?.firstChild as Node;
      return selectTextSlice(markText, 0, 2);
    });

    const range = window.getSelection()?.getRangeAt(0) as Range;
    expect(applyChannelCanvasSelectionFormatAction(editor, range, getAction('highlight'))).toBe(true);
    expect(editor.innerHTML).toBe('前缀重点后缀');
    expect(window.getSelection()?.toString()).toBe('重点');
  });

  it('does not unwrap annotation marks when highlighting inside them', () => {
    const { editor } = createEditorWithSelection(
      '<mark class="slack-canvas-annotation-mark" data-comment-id="comment-1">重点批注</mark>',
      (root) => {
        const markText = root.querySelector('mark')?.firstChild as Node;
        return selectTextSlice(markText, 0, 2);
      },
    );

    const range = window.getSelection()?.getRangeAt(0) as Range;
    expect(applyChannelCanvasSelectionFormatAction(editor, range, getAction('highlight'))).toBe(true);
    expect(editor.querySelector('mark.slack-canvas-annotation-mark mark')?.textContent).toBe('重点');
  });

  it('wraps a selection that spans element boundaries', () => {
    const { editor } = createEditorWithSelection('前缀<strong>重点</strong>后缀', (root) => {
      const range = document.createRange();
      range.setStart(root.firstChild as Node, 1);
      range.setEnd(root.lastChild as Node, 1);
      return range;
    });

    const range = window.getSelection()?.getRangeAt(0) as Range;
    expect(applyChannelCanvasSelectionFormatAction(editor, range, getAction('italic'))).toBe(true);
    expect(editor.innerHTML).toBe('前<em>缀<strong>重点</strong>后</em>缀');
    expect(window.getSelection()?.toString()).toBe('缀重点后');
  });
});
