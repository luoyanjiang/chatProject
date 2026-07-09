import type { ChannelCanvasBlock } from '../domain/types';
import type { ChannelCanvasSlashCommandOption } from './channelCanvasBlockModel';
import { stripChannelCanvasHtmlToText } from './channelCanvasRichTextModel';

export const channelCanvasInlineSlashTriggerChars = ['/', '、'] as const;

export type ChannelCanvasInlineSlashTriggerChar = (typeof channelCanvasInlineSlashTriggerChars)[number];

export type ChannelCanvasInlineSlashTrigger = {
  triggerChar: ChannelCanvasInlineSlashTriggerChar;
  triggerOffset: number;
};

const isChannelCanvasInlineSlashTriggerChar = (value: string): value is ChannelCanvasInlineSlashTriggerChar =>
  (channelCanvasInlineSlashTriggerChars as readonly string[]).includes(value);

export const detectChannelCanvasInlineSlashTrigger = (
  prefixText: string,
): ChannelCanvasInlineSlashTrigger | undefined => {
  const triggerChar = prefixText.slice(-1);
  if (!isChannelCanvasInlineSlashTriggerChar(triggerChar)) {
    return undefined;
  }

  const charBeforeTrigger = prefixText.slice(-2, -1);
  if (charBeforeTrigger && !/\s/.test(charBeforeTrigger)) {
    return undefined;
  }

  return { triggerChar, triggerOffset: prefixText.length - 1 };
};

export const resolveChannelCanvasInlineSlashQuery = (
  prefixText: string,
  trigger: ChannelCanvasInlineSlashTrigger,
): string | undefined => {
  if (prefixText[trigger.triggerOffset] !== trigger.triggerChar) {
    return undefined;
  }

  const query = prefixText.slice(trigger.triggerOffset + 1);
  return query.includes('\n') ? undefined : query;
};

export const filterChannelCanvasInlineSlashOptions = (
  options: ChannelCanvasSlashCommandOption[],
  query: string,
): ChannelCanvasSlashCommandOption[] => {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return options;
  }

  return options.filter(
    (option) =>
      option.kind.includes(normalizedQuery) ||
      option.label.toLowerCase().includes(normalizedQuery) ||
      option.hint.toLowerCase().includes(normalizedQuery),
  );
};

export type ChannelCanvasInlineSlashMenuState = {
  highlightedIndex: number;
  isOpen: boolean;
  mode: 'agents' | 'blocks';
  query: string;
  trigger: ChannelCanvasInlineSlashTrigger;
};

export const closedChannelCanvasInlineSlashMenuState: ChannelCanvasInlineSlashMenuState = {
  highlightedIndex: 0,
  isOpen: false,
  mode: 'blocks',
  query: '',
  trigger: { triggerChar: '/', triggerOffset: 0 },
};

export type ChannelCanvasInlineSlashMenuAction =
  | { type: 'close' }
  | { type: 'enterAgentMode' }
  | { type: 'exitAgentMode' }
  | { itemCount: number; type: 'highlightNext' }
  | { itemCount: number; type: 'highlightPrevious' }
  | { trigger: ChannelCanvasInlineSlashTrigger; type: 'open' }
  | { query: string; type: 'setQuery' };

export const reduceChannelCanvasInlineSlashMenu = (
  state: ChannelCanvasInlineSlashMenuState,
  action: ChannelCanvasInlineSlashMenuAction,
): ChannelCanvasInlineSlashMenuState => {
  switch (action.type) {
    case 'open':
      return { highlightedIndex: 0, isOpen: true, mode: 'blocks', query: '', trigger: action.trigger };
    case 'close':
      return closedChannelCanvasInlineSlashMenuState;
    case 'setQuery':
      return state.isOpen ? { ...state, highlightedIndex: 0, query: action.query } : state;
    case 'highlightNext':
      return state.isOpen && action.itemCount > 0
        ? { ...state, highlightedIndex: (state.highlightedIndex + 1) % action.itemCount }
        : state;
    case 'highlightPrevious':
      return state.isOpen && action.itemCount > 0
        ? { ...state, highlightedIndex: (state.highlightedIndex - 1 + action.itemCount) % action.itemCount }
        : state;
    case 'enterAgentMode':
      return state.isOpen ? { ...state, highlightedIndex: 0, mode: 'agents' } : state;
    case 'exitAgentMode':
      return state.isOpen ? { ...state, highlightedIndex: 0, mode: 'blocks' } : state;
  }
};

export const channelCanvasInlineSlashMenuEstimatedHeight = 300;

const channelCanvasInlineSlashMenuCaretGap = 6;

export type ChannelCanvasInlineSlashMenuPlacement = {
  left: number;
  openUpward: boolean;
  top: number;
};

export const getChannelCanvasInlineSlashMenuPlacement = ({
  caretRect,
  shellRect,
  viewportHeight,
}: {
  caretRect: { bottom: number; left: number; top: number };
  shellRect: { left: number; top: number };
  viewportHeight: number;
}): ChannelCanvasInlineSlashMenuPlacement => {
  const spaceBelowCaret = viewportHeight - caretRect.bottom;
  const openUpward =
    spaceBelowCaret < channelCanvasInlineSlashMenuEstimatedHeight + channelCanvasInlineSlashMenuCaretGap &&
    caretRect.top > spaceBelowCaret;

  return {
    left: Math.max(0, caretRect.left - shellRect.left),
    openUpward,
    top: openUpward
      ? caretRect.top - shellRect.top - channelCanvasInlineSlashMenuCaretGap
      : caretRect.bottom - shellRect.top + channelCanvasInlineSlashMenuCaretGap,
  };
};

export const getChannelCanvasInlineSlashPrefixText = (editor: HTMLElement, caretRange: Range): string => {
  const prefixRange = document.createRange();
  prefixRange.selectNodeContents(editor);
  prefixRange.setEnd(caretRange.startContainer, caretRange.startOffset);
  const container = document.createElement('div');
  container.appendChild(prefixRange.cloneContents());
  container.querySelectorAll('br').forEach((lineBreak) => lineBreak.replaceWith('\n'));
  return container.textContent ?? '';
};

/**
 * jsdom 无真实排版，Range.getBoundingClientRect 可能缺失或返回零矩形；
 * 该薄封装在真实浏览器返回 caret 矩形，测试环境回退到最近元素矩形。
 */
export const getChannelCanvasInlineSlashCaretRect = (
  caretRange: Range,
): { bottom: number; left: number; top: number } => {
  try {
    if (typeof caretRange.getBoundingClientRect === 'function') {
      const caretRect = caretRange.getBoundingClientRect();
      if (caretRect && (caretRect.top !== 0 || caretRect.bottom !== 0 || caretRect.left !== 0)) {
        return caretRect;
      }
    }
  } catch {
    // 环境不支持 Range 矩形时走元素回退。
  }

  const container = caretRange.startContainer;
  const element = container instanceof HTMLElement ? container : container.parentElement;
  const elementRect = element?.getBoundingClientRect();
  return elementRect ?? { bottom: 0, left: 0, top: 0 };
};

const resolveChannelCanvasEditorTextPosition = (
  editor: HTMLElement,
  textOffset: number,
): { node: Text; offset: number } | undefined => {
  let remainingOffset = textOffset;
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const textNode = node as Text;
      if (remainingOffset <= textNode.data.length) {
        return { node: textNode, offset: remainingOffset };
      }
      remainingOffset -= textNode.data.length;
    } else if ((node as Element).tagName === 'BR') {
      remainingOffset -= 1;
    }
    node = walker.nextNode();
  }

  return undefined;
};

export const removeChannelCanvasInlineSlashCommandText = (
  editor: HTMLElement,
  trigger: ChannelCanvasInlineSlashTrigger,
  queryLength: number,
): boolean => {
  const startPosition = resolveChannelCanvasEditorTextPosition(editor, trigger.triggerOffset);
  const endPosition = resolveChannelCanvasEditorTextPosition(editor, trigger.triggerOffset + 1 + queryLength);
  if (!startPosition || !endPosition) {
    return false;
  }

  const removalRange = document.createRange();
  removalRange.setStart(startPosition.node, startPosition.offset);
  removalRange.setEnd(endPosition.node, endPosition.offset);
  removalRange.deleteContents();
  return true;
};

export const shouldConvertChannelCanvasBlockInPlaceFromSlashMenu = (
  block: Pick<ChannelCanvasBlock, 'kind' | 'title'>,
  option: ChannelCanvasSlashCommandOption,
  remainingBodyHtml: string,
): boolean => {
  if (option.opensAgentPicker || option.roleAgentKey || option.kind === 'image' || option.kind === 'attachment') {
    return false;
  }

  return (
    block.kind === 'note' &&
    block.title.trim().length === 0 &&
    stripChannelCanvasHtmlToText(remainingBodyHtml).trim().length === 0 &&
    !/<(br|img|li)\b/i.test(remainingBodyHtml)
  );
};
