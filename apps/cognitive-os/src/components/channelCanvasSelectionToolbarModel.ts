export type ChannelCanvasSelectionToolbarActionId = 'ai_rewrite' | 'bold' | 'highlight' | 'italic' | 'strike';

export type ChannelCanvasSelectionToolbarFormatAction = {
  /** document.execCommand 命令名；高亮等无命令的动作走 DOM 包裹。 */
  command?: string;
  /** 无 execCommand 环境（如 jsdom）下包裹选区用的标签。 */
  fallbackTag: string;
  id: Exclude<ChannelCanvasSelectionToolbarActionId, 'ai_rewrite'>;
  kind: 'format';
  label: string;
};

/** AI 动作不做格式化：点击后取选区文本交给 AI 改写预览流（确认后整块替换）。 */
export type ChannelCanvasSelectionToolbarAiAction = {
  id: 'ai_rewrite';
  kind: 'ai';
  label: string;
};

export type ChannelCanvasSelectionToolbarAction =
  | ChannelCanvasSelectionToolbarAiAction
  | ChannelCanvasSelectionToolbarFormatAction;

export const isChannelCanvasSelectionToolbarFormatAction = (
  action: ChannelCanvasSelectionToolbarAction,
): action is ChannelCanvasSelectionToolbarFormatAction => action.kind === 'format';

/** 浮动工具栏动作列表：格式化四件套 + 末尾 AI 改写；后续任务（转换块类型/评论）继续向该数组追加。 */
export const channelCanvasSelectionToolbarActions: readonly ChannelCanvasSelectionToolbarAction[] = [
  { command: 'bold', fallbackTag: 'strong', id: 'bold', kind: 'format', label: '加粗' },
  { command: 'italic', fallbackTag: 'em', id: 'italic', kind: 'format', label: '斜体' },
  { command: 'strikeThrough', fallbackTag: 's', id: 'strike', kind: 'format', label: '删除线' },
  { fallbackTag: 'mark', id: 'highlight', kind: 'format', label: '高亮' },
  { id: 'ai_rewrite', kind: 'ai', label: 'AI 改写' },
];

export type ChannelCanvasSelectionToolbarRect = {
  bottom: number;
  left: number;
  right: number;
  top: number;
};

const isZeroChannelCanvasSelectionRect = (rect: ChannelCanvasSelectionToolbarRect) =>
  rect.bottom === 0 && rect.left === 0 && rect.right === 0 && rect.top === 0;

export const shouldShowChannelCanvasSelectionToolbar = ({
  isCollapsed,
  isComposing,
  selectionRect,
  viewportHeight,
}: {
  isCollapsed: boolean;
  isComposing: boolean;
  selectionRect: ChannelCanvasSelectionToolbarRect;
  viewportHeight: number;
}): boolean => {
  if (isCollapsed || isComposing) {
    return false;
  }

  // jsdom 无排版时所有矩形均为零矩形，视为“位置未知”而非“滚出视口”。
  if (isZeroChannelCanvasSelectionRect(selectionRect)) {
    return true;
  }

  return selectionRect.bottom > 0 && selectionRect.top < viewportHeight;
};

export const channelCanvasSelectionToolbarEstimatedHeight = 36;

const channelCanvasSelectionToolbarGap = 8;

export type ChannelCanvasSelectionToolbarPlacement = {
  left: number;
  openBelow: boolean;
  top: number;
};

export const getChannelCanvasSelectionToolbarPlacement = ({
  selectionRect,
  shellRect,
}: {
  selectionRect: ChannelCanvasSelectionToolbarRect;
  shellRect: { left: number; top: number };
}): ChannelCanvasSelectionToolbarPlacement => {
  const openBelow =
    selectionRect.top < channelCanvasSelectionToolbarEstimatedHeight + channelCanvasSelectionToolbarGap;

  return {
    left: Math.max(0, (selectionRect.left + selectionRect.right) / 2 - shellRect.left),
    openBelow,
    top: openBelow
      ? selectionRect.bottom - shellRect.top + channelCanvasSelectionToolbarGap
      : selectionRect.top - shellRect.top - channelCanvasSelectionToolbarGap,
  };
};

/**
 * 与 getChannelCanvasInlineSlashCaretRect 相同的回退策略：jsdom 无真实排版，
 * Range.getBoundingClientRect 可能缺失或返回零矩形，此时退回最近元素矩形。
 * 选区定位额外需要 right 以便水平居中。
 */
export const getChannelCanvasSelectionToolbarRangeRect = (range: Range): ChannelCanvasSelectionToolbarRect => {
  try {
    if (typeof range.getBoundingClientRect === 'function') {
      const rangeRect = range.getBoundingClientRect();
      if (rangeRect && (rangeRect.top !== 0 || rangeRect.bottom !== 0 || rangeRect.left !== 0 || rangeRect.right !== 0)) {
        return { bottom: rangeRect.bottom, left: rangeRect.left, right: rangeRect.right, top: rangeRect.top };
      }
    }
  } catch {
    // 环境不支持 Range 矩形时走元素回退。
  }

  const container = range.commonAncestorContainer;
  const element = container instanceof HTMLElement ? container : container.parentElement;
  const elementRect = element?.getBoundingClientRect();
  return elementRect
    ? { bottom: elementRect.bottom, left: elementRect.left, right: elementRect.right, top: elementRect.top }
    : { bottom: 0, left: 0, right: 0, top: 0 };
};

const selectChannelCanvasNodeSpan = (firstNode: Node, lastNode: Node) => {
  const selection = firstNode.ownerDocument?.defaultView?.getSelection();
  if (!selection || !firstNode.ownerDocument) {
    return;
  }

  const nextRange = firstNode.ownerDocument.createRange();
  nextRange.setStartBefore(firstNode);
  nextRange.setEndAfter(lastNode);
  selection.removeAllRanges();
  selection.addRange(nextRange);
};

const wrapChannelCanvasSelectionRange = (range: Range, element: HTMLElement) => {
  try {
    range.surroundContents(element);
  } catch {
    element.appendChild(range.extractContents());
    range.insertNode(element);
  }

  // 重选包裹元素的内容（而非元素本身），后续格式化嵌套在内层、
  // 高亮开关也能通过 commonAncestorContainer 找回 <mark>。
  const selection = element.ownerDocument.defaultView?.getSelection();
  if (selection) {
    const nextRange = element.ownerDocument.createRange();
    nextRange.selectNodeContents(element);
    selection.removeAllRanges();
    selection.addRange(nextRange);
  }
};

const findChannelCanvasSelectionHighlightMark = (editor: HTMLElement, range: Range): HTMLElement | undefined => {
  const container = range.commonAncestorContainer;
  const element = container instanceof HTMLElement ? container : container.parentElement;
  const mark = element?.closest('mark:not(.slack-canvas-annotation-mark)');
  return mark instanceof HTMLElement && editor.contains(mark) && mark !== editor ? mark : undefined;
};

const unwrapChannelCanvasSelectionHighlightMark = (mark: HTMLElement) => {
  const parent = mark.parentNode;
  const firstChild = mark.firstChild;
  const lastChild = mark.lastChild;
  if (!parent || !firstChild || !lastChild) {
    mark.remove();
    return;
  }

  while (mark.firstChild) {
    parent.insertBefore(mark.firstChild, mark);
  }
  parent.removeChild(mark);
  selectChannelCanvasNodeSpan(firstChild, lastChild);
};

/**
 * 只作用于传入的真实选区：有 execCommand 的浏览器沿用现役 execCommand 实现，
 * jsdom 等无 execCommand 环境用语义标签包裹选区；高亮固定产出 <mark>
 * （execCommand hiliteColor 产出的 background-color 内联样式会被 sanitize 剥离）。
 */
export const applyChannelCanvasSelectionFormatAction = (
  editor: HTMLElement,
  range: Range,
  action: ChannelCanvasSelectionToolbarFormatAction,
): boolean => {
  if (range.collapsed) {
    return false;
  }

  if (action.id === 'highlight') {
    const existingMark = findChannelCanvasSelectionHighlightMark(editor, range);
    if (existingMark) {
      unwrapChannelCanvasSelectionHighlightMark(existingMark);
    } else {
      wrapChannelCanvasSelectionRange(range, editor.ownerDocument.createElement('mark'));
    }
    return true;
  }

  if (action.command && typeof document.execCommand === 'function') {
    document.execCommand(action.command, false, undefined);
    return true;
  }

  wrapChannelCanvasSelectionRange(range, editor.ownerDocument.createElement(action.fallbackTag));
  return true;
};

/** 供选区级文字颜色沿用同一包裹回退（无 execCommand 环境）。 */
export const wrapChannelCanvasSelectionRangeWithColor = (range: Range, color: string) => {
  const span = range.startContainer.ownerDocument?.createElement('span');
  if (!span) {
    return;
  }

  span.style.color = color;
  wrapChannelCanvasSelectionRange(range, span);
};
