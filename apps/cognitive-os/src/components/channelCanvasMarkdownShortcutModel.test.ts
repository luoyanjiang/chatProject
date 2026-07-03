/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  convertChannelCanvasMarkdownShortcutBody,
  focusChannelCanvasEditorContentStart,
  getChannelCanvasMarkdownShortcutMarker,
} from './channelCanvasMarkdownShortcutModel';

const createEditorWithCaret = (
  html: string,
  locateCaret: (editor: HTMLElement) => { node: Node; offset: number },
) => {
  const editor = document.createElement('div');
  editor.innerHTML = html;
  document.body.appendChild(editor);
  const { node, offset } = locateCaret(editor);
  const caretRange = document.createRange();
  caretRange.setStart(node, offset);
  caretRange.collapse(true);
  return { caretRange, editor };
};

describe('getChannelCanvasMarkdownShortcutMarker', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('detects a bullet marker at the body start', () => {
    const { caretRange, editor } = createEditorWithCaret('-买菜', (root) => ({
      node: root.firstChild!,
      offset: 1,
    }));

    expect(getChannelCanvasMarkdownShortcutMarker(editor, caretRange)).toBe('-');
  });

  it('detects a two-character heading marker', () => {
    const { caretRange, editor } = createEditorWithCaret('##小节', (root) => ({
      node: root.firstChild!,
      offset: 2,
    }));

    expect(getChannelCanvasMarkdownShortcutMarker(editor, caretRange)).toBe('##');
  });

  it('detects a todo marker', () => {
    const { caretRange, editor } = createEditorWithCaret('[]买菜', (root) => ({
      node: root.firstChild!,
      offset: 2,
    }));

    expect(getChannelCanvasMarkdownShortcutMarker(editor, caretRange)).toBe('[]');
  });

  it('rejects a marker that does not start the body', () => {
    const { caretRange, editor } = createEditorWithCaret('说明-', (root) => ({
      node: root.firstChild!,
      offset: 3,
    }));

    expect(getChannelCanvasMarkdownShortcutMarker(editor, caretRange)).toBeUndefined();
  });

  it('rejects a marker on a later line', () => {
    const { caretRange, editor } = createEditorWithCaret('第一行<br>-', (root) => ({
      node: root.childNodes[2],
      offset: 1,
    }));

    expect(getChannelCanvasMarkdownShortcutMarker(editor, caretRange)).toBeUndefined();
  });

  it('rejects an expanded selection', () => {
    const editor = document.createElement('div');
    editor.innerHTML = '-买菜';
    document.body.appendChild(editor);
    const caretRange = document.createRange();
    caretRange.setStart(editor.firstChild!, 0);
    caretRange.setEnd(editor.firstChild!, 1);

    expect(getChannelCanvasMarkdownShortcutMarker(editor, caretRange)).toBeUndefined();
  });

  it('rejects unknown markers', () => {
    const { caretRange, editor } = createEditorWithCaret('+买菜', (root) => ({
      node: root.firstChild!,
      offset: 1,
    }));

    expect(getChannelCanvasMarkdownShortcutMarker(editor, caretRange)).toBeUndefined();
  });
});

describe('convertChannelCanvasMarkdownShortcutBody', () => {
  it('converts the first line into a bullet list and keeps the remaining lines', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('-', '买菜<br>做饭')).toEqual({
      body: '<ul><li>买菜</li></ul>做饭',
      rendersAsTodo: false,
    });
  });

  it('converts the asterisk marker into a bullet list', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('*', '买菜')).toEqual({
      body: '<ul><li>买菜</li></ul>',
      rendersAsTodo: false,
    });
  });

  it('keeps inline formatting inside the converted line', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('-', '<strong>重点</strong>事项')).toEqual({
      body: '<ul><li><strong>重点</strong>事项</li></ul>',
      rendersAsTodo: false,
    });
  });

  it('converts # into an h3 line', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('#', '本周目标')).toEqual({
      body: '<h3>本周目标</h3>',
      rendersAsTodo: false,
    });
  });

  it('converts ## into an h4 line', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('##', '小节')).toEqual({
      body: '<h4>小节</h4>',
      rendersAsTodo: false,
    });
  });

  it('converts > into a blockquote line', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('>', '引用一句话')).toEqual({
      body: '<blockquote>引用一句话</blockquote>',
      rendersAsTodo: false,
    });
  });

  it('converts [] into the todo body format per line', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('[]', '买菜<br>做饭')).toEqual({
      body: '- [ ] 买菜\n- [ ] 做饭',
      rendersAsTodo: true,
    });
  });

  it('creates an empty todo item when the body has no remaining text', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('[]', '')).toEqual({
      body: '- [ ] ',
      rendersAsTodo: true,
    });
  });

  it('returns undefined for unknown markers', () => {
    expect(convertChannelCanvasMarkdownShortcutBody('+', '买菜')).toBeUndefined();
  });
});

describe('focusChannelCanvasEditorContentStart', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('places the caret at the start of the first text content', () => {
    const editor = document.createElement('div');
    editor.innerHTML = '<h3>标题</h3>';
    document.body.appendChild(editor);

    focusChannelCanvasEditorContentStart(editor);

    const selection = window.getSelection();
    expect(selection?.anchorNode).toBe(editor.querySelector('h3')?.firstChild);
    expect(selection?.anchorOffset).toBe(0);
  });

  it('places the caret inside an empty list item', () => {
    const editor = document.createElement('div');
    editor.innerHTML = '<ul><li></li></ul>';
    document.body.appendChild(editor);

    focusChannelCanvasEditorContentStart(editor);

    const selection = window.getSelection();
    expect(selection?.anchorNode).toBe(editor.querySelector('li'));
    expect(selection?.anchorOffset).toBe(0);
  });
});
