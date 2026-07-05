/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
  isChannelCanvasCaretAtEditorEnd,
  isChannelCanvasCaretAtEditorStart,
  mergeChannelCanvasRichTextBodies,
  splitChannelCanvasRichTextAtCaret,
} from './channelCanvasRichTextSplitModel';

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

describe('channelCanvasRichTextSplitModel', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('splits the body html at a caret on a line boundary', () => {
    const { caretRange, editor } = createEditorWithCaret('第一段<br>第二段', (root) => ({
      node: root.childNodes[2],
      offset: 0,
    }));

    expect(splitChannelCanvasRichTextAtCaret(editor, caretRange)).toEqual({
      afterHtml: '第二段',
      beforeHtml: '第一段<br>',
    });
  });

  it('splits inside formatted text without losing inline formatting', () => {
    const { caretRange, editor } = createEditorWithCaret('<strong>加粗内容</strong>补充', (root) => ({
      node: root.firstChild!.firstChild!,
      offset: 2,
    }));

    expect(splitChannelCanvasRichTextAtCaret(editor, caretRange)).toEqual({
      afterHtml: '<strong>内容</strong>补充',
      beforeHtml: '<strong>加粗</strong>',
    });
  });

  it('produces an empty trailing body when the caret sits at the end', () => {
    const { caretRange, editor } = createEditorWithCaret('先写市场机会', (root) => ({
      node: root.firstChild!,
      offset: 6,
    }));

    expect(splitChannelCanvasRichTextAtCaret(editor, caretRange)).toEqual({
      afterHtml: '',
      beforeHtml: '先写市场机会',
    });
  });

  it('detects a caret at the editor start', () => {
    const { caretRange, editor } = createEditorWithCaret('先写市场机会', (root) => ({
      node: root.firstChild!,
      offset: 0,
    }));

    expect(isChannelCanvasCaretAtEditorStart(editor, caretRange)).toBe(true);
  });

  it('rejects a caret in the middle of the body', () => {
    const { caretRange, editor } = createEditorWithCaret('先写市场机会', (root) => ({
      node: root.firstChild!,
      offset: 2,
    }));

    expect(isChannelCanvasCaretAtEditorStart(editor, caretRange)).toBe(false);
  });

  it('rejects a caret placed after a leading line break', () => {
    const { caretRange, editor } = createEditorWithCaret('<br>第二行', (root) => ({
      node: root.childNodes[1],
      offset: 0,
    }));

    expect(isChannelCanvasCaretAtEditorStart(editor, caretRange)).toBe(false);
  });

  it('detects a caret at the editor end', () => {
    const { caretRange, editor } = createEditorWithCaret('先写市场机会', (root) => ({
      node: root.firstChild!,
      offset: 6,
    }));

    expect(isChannelCanvasCaretAtEditorEnd(editor, caretRange)).toBe(true);
  });

  it('detects a caret at the end of trailing inline formatting', () => {
    const { caretRange, editor } = createEditorWithCaret('前文<strong>加粗</strong>', (root) => ({
      node: root.lastChild!.firstChild!,
      offset: 2,
    }));

    expect(isChannelCanvasCaretAtEditorEnd(editor, caretRange)).toBe(true);
  });

  it('rejects an end caret in the middle of the body', () => {
    const { caretRange, editor } = createEditorWithCaret('先写市场机会', (root) => ({
      node: root.firstChild!,
      offset: 2,
    }));

    expect(isChannelCanvasCaretAtEditorEnd(editor, caretRange)).toBe(false);
  });

  it('rejects an end caret placed before a trailing line break', () => {
    const { caretRange, editor } = createEditorWithCaret('第一行<br>', (root) => ({
      node: root.firstChild!,
      offset: 3,
    }));

    expect(isChannelCanvasCaretAtEditorEnd(editor, caretRange)).toBe(false);
  });

  it('rejects an expanded selection as an end caret', () => {
    const editor = document.createElement('div');
    editor.innerHTML = '先写市场机会';
    document.body.appendChild(editor);
    const caretRange = document.createRange();
    caretRange.setStart(editor.firstChild!, 2);
    caretRange.setEnd(editor.firstChild!, 6);

    expect(isChannelCanvasCaretAtEditorEnd(editor, caretRange)).toBe(false);
  });

  it('merges two note bodies and reports the caret offset at the join point', () => {
    expect(mergeChannelCanvasRichTextBodies('第一段', '第二段')).toEqual({
      caretTextOffset: 3,
      mergedBody: '第一段第二段',
    });
  });

  it('keeps the previous body when the merged block is empty', () => {
    expect(mergeChannelCanvasRichTextBodies('第一行<br>第二行', '')).toEqual({
      caretTextOffset: 6,
      mergedBody: '第一行<br>第二行',
    });
  });

  it('converts legacy plain-text bodies before merging', () => {
    expect(mergeChannelCanvasRichTextBodies('第一行\n第二行', '后续')).toEqual({
      caretTextOffset: 6,
      mergedBody: '第一行<br>第二行后续',
    });
  });
});
