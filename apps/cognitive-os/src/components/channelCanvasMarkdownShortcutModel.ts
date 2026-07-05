import type { ChannelCanvasNoteFormat } from '../domain/types';
import { sanitizeChannelCanvasRichTextHtml } from './channelCanvasRichTextModel';
import { formatChannelCanvasTodoItems } from './channelCanvasTodoModel';

export type ChannelCanvasMarkdownShortcutConversion = {
  body: string;
  /** 转换后需要显式落到块上的 note 格式；缺省表示仍为富文本。 */
  noteFormat?: Extract<ChannelCanvasNoteFormat, 'todo'>;
};

const channelCanvasTodoShortcutMarker = '[]';

const lineTagByChannelCanvasMarkdownShortcutMarker: Record<string, string> = {
  '#': 'h3',
  '##': 'h4',
  '-': 'li',
  '*': 'li',
  '>': 'blockquote',
};

export const getChannelCanvasMarkdownShortcutMarker = (editor: HTMLElement, caretRange: Range) => {
  if (!caretRange.collapsed) {
    return undefined;
  }

  const prefixRange = document.createRange();
  prefixRange.selectNodeContents(editor);
  prefixRange.setEnd(caretRange.startContainer, caretRange.startOffset);
  const prefixContents = prefixRange.cloneContents();
  if (prefixContents.querySelectorAll('br, img, li').length > 0) {
    return undefined;
  }

  const prefixText = prefixContents.textContent ?? '';
  return prefixText === channelCanvasTodoShortcutMarker || prefixText in lineTagByChannelCanvasMarkdownShortcutMarker
    ? prefixText
    : undefined;
};

const splitLeadingChannelCanvasRichTextLine = (html: string) => {
  const lineBreakMatch = /<br\s*\/?>/i.exec(html);
  if (!lineBreakMatch) {
    return { firstLineHtml: html, restHtml: '' };
  }

  return {
    firstLineHtml: html.slice(0, lineBreakMatch.index),
    restHtml: html.slice(lineBreakMatch.index + lineBreakMatch[0].length),
  };
};

const stripChannelCanvasHtmlToTextLines = (html: string) => {
  const container = document.createElement('div');
  container.innerHTML = html.replace(/<br\s*\/?>/gi, '\n');
  return (container.textContent ?? '').split('\n');
};

export const convertChannelCanvasMarkdownShortcutBody = (
  marker: string,
  bodyHtmlAfterMarker: string,
): ChannelCanvasMarkdownShortcutConversion | undefined => {
  if (marker === channelCanvasTodoShortcutMarker) {
    const todoItems = stripChannelCanvasHtmlToTextLines(bodyHtmlAfterMarker).map((text) => ({
      checked: false,
      text,
    }));
    return { body: formatChannelCanvasTodoItems(todoItems), noteFormat: 'todo' };
  }

  const lineTag = lineTagByChannelCanvasMarkdownShortcutMarker[marker];
  if (!lineTag) {
    return undefined;
  }

  const { firstLineHtml, restHtml } = splitLeadingChannelCanvasRichTextLine(bodyHtmlAfterMarker);
  const convertedLine =
    lineTag === 'li' ? `<ul><li>${firstLineHtml}</li></ul>` : `<${lineTag}>${firstLineHtml}</${lineTag}>`;
  return { body: sanitizeChannelCanvasRichTextHtml(`${convertedLine}${restHtml}`) };
};

export const focusChannelCanvasEditorContentStart = (editor: HTMLElement) => {
  const selection = window.getSelection();
  if (!selection) {
    return;
  }

  let caretTarget: Node = editor;
  while (caretTarget.firstChild) {
    caretTarget = caretTarget.firstChild;
  }

  const caretRange = document.createRange();
  if (caretTarget.nodeType === Node.TEXT_NODE) {
    caretRange.setStart(caretTarget, 0);
  } else {
    caretRange.selectNodeContents(caretTarget);
  }
  caretRange.collapse(true);
  selection.removeAllRanges();
  selection.addRange(caretRange);
};
