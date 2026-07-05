import {
  formatChannelCanvasRichTextBody,
  sanitizeChannelCanvasRichTextHtml,
  stripChannelCanvasHtmlToText,
} from './channelCanvasRichTextModel';

export type ChannelCanvasRichTextSplit = {
  afterHtml: string;
  beforeHtml: string;
};

const serializeRangeContents = (range: Range) => {
  const container = document.createElement('div');
  container.appendChild(range.cloneContents());
  return sanitizeChannelCanvasRichTextHtml(container.innerHTML);
};

export const splitChannelCanvasRichTextAtCaret = (
  editor: HTMLElement,
  caretRange: Range,
): ChannelCanvasRichTextSplit => {
  const beforeRange = document.createRange();
  beforeRange.selectNodeContents(editor);
  beforeRange.setEnd(caretRange.startContainer, caretRange.startOffset);
  const afterRange = document.createRange();
  afterRange.selectNodeContents(editor);
  afterRange.setStart(caretRange.startContainer, caretRange.startOffset);

  return {
    afterHtml: serializeRangeContents(afterRange),
    beforeHtml: serializeRangeContents(beforeRange),
  };
};

export const isChannelCanvasCaretAtEditorStart = (editor: HTMLElement, caretRange: Range) => {
  if (!caretRange.collapsed) {
    return false;
  }

  const prefixRange = document.createRange();
  prefixRange.selectNodeContents(editor);
  prefixRange.setEnd(caretRange.startContainer, caretRange.startOffset);
  const prefixContents = prefixRange.cloneContents();
  return !prefixContents.textContent && prefixContents.querySelectorAll('br, img, li').length === 0;
};

export const isChannelCanvasCaretAtEditorEnd = (editor: HTMLElement, caretRange: Range) => {
  if (!caretRange.collapsed) {
    return false;
  }

  const suffixRange = document.createRange();
  suffixRange.selectNodeContents(editor);
  suffixRange.setStart(caretRange.startContainer, caretRange.startOffset);
  const suffixContents = suffixRange.cloneContents();
  return !suffixContents.textContent && suffixContents.querySelectorAll('br, img, li').length === 0;
};

export const mergeChannelCanvasRichTextBodies = (previousBody: string, currentBody: string) => ({
  caretTextOffset: stripChannelCanvasHtmlToText(previousBody).length,
  mergedBody: `${formatChannelCanvasRichTextBody(previousBody)}${formatChannelCanvasRichTextBody(currentBody)}`,
});

export const focusChannelCanvasBlockBodyAtTextOffset = (blockId: string, textOffset: number) => {
  if (typeof window === 'undefined') {
    return;
  }

  window.requestAnimationFrame(() => {
    const blockElement = Array.from(document.querySelectorAll<HTMLElement>('[data-canvas-block-id]')).find(
      (element) => element.dataset.canvasBlockId === blockId,
    );
    const editor = blockElement?.querySelector<HTMLElement>('.slack-canvas-block-body[contenteditable="true"]');
    if (!editor) {
      return;
    }

    editor.focus();
    const selection = window.getSelection();
    if (!selection) {
      return;
    }

    const caretRange = document.createRange();
    caretRange.selectNodeContents(editor);
    caretRange.collapse(true);
    if (textOffset > 0) {
      const textWalker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
      let remainingOffset = textOffset;
      let isCaretPlaced = false;
      while (textWalker.nextNode()) {
        const textNode = textWalker.currentNode as Text;
        if (remainingOffset <= textNode.data.length) {
          caretRange.setStart(textNode, remainingOffset);
          caretRange.collapse(true);
          isCaretPlaced = true;
          break;
        }
        remainingOffset -= textNode.data.length;
      }
      if (!isCaretPlaced) {
        caretRange.selectNodeContents(editor);
        caretRange.collapse(false);
      }
    }
    selection.removeAllRanges();
    selection.addRange(caretRange);
  });
};
