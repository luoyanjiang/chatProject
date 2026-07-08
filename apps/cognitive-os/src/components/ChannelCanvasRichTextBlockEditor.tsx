import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import {
  Bold,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  List,
  ListOrdered,
  MessageSquareText,
  MoreVertical,
  PaintBucket,
  Sparkles,
  Strikethrough,
} from 'lucide-react';
import type { ChannelCanvasBlock } from '../domain/types';
import type { ChannelCanvasComment, ChannelCanvasCommentInput } from './channelCanvasDiscussionModel';
import { channelCanvasRoleAgentKeys, type ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import { channelCanvasSlashCommandOptions, type ChannelCanvasSlashCommandOption } from './channelCanvasBlockModel';
import { ChannelCanvasSlashCommandMenu } from './ChannelCanvasSlashCommandMenu';
import {
  channelCanvasTextColorOptions,
  escapeChannelCanvasRichText,
  formatChannelCanvasRichTextBody,
  sanitizeChannelCanvasRichTextHtml,
} from './channelCanvasRichTextModel';
import {
  closedChannelCanvasInlineSlashMenuState,
  detectChannelCanvasInlineSlashTrigger,
  filterChannelCanvasInlineSlashOptions,
  getChannelCanvasInlineSlashCaretRect,
  getChannelCanvasInlineSlashMenuPlacement,
  getChannelCanvasInlineSlashPrefixText,
  reduceChannelCanvasInlineSlashMenu,
  removeChannelCanvasInlineSlashCommandText,
  resolveChannelCanvasInlineSlashQuery,
  type ChannelCanvasInlineSlashMenuAction,
  type ChannelCanvasInlineSlashMenuPlacement,
} from './channelCanvasInlineSlashModel';
import {
  convertChannelCanvasMarkdownShortcutBody,
  focusChannelCanvasEditorContentStart,
  getChannelCanvasMarkdownShortcutMarker,
} from './channelCanvasMarkdownShortcutModel';
import {
  isChannelCanvasCaretAtEditorEnd,
  isChannelCanvasCaretAtEditorStart,
  splitChannelCanvasRichTextAtCaret,
  type ChannelCanvasRichTextSplit,
} from './channelCanvasRichTextSplitModel';
import {
  applyChannelCanvasSelectionFormatAction,
  channelCanvasSelectionToolbarActions,
  getChannelCanvasSelectionToolbarPlacement,
  getChannelCanvasSelectionToolbarRangeRect,
  isChannelCanvasSelectionToolbarFormatAction,
  shouldShowChannelCanvasSelectionToolbar,
  wrapChannelCanvasSelectionRangeWithColor,
  type ChannelCanvasSelectionToolbarActionId,
  type ChannelCanvasSelectionToolbarFormatAction,
  type ChannelCanvasSelectionToolbarPlacement,
} from './channelCanvasSelectionToolbarModel';
import { shouldOpenChannelCanvasAskAiOnSpace } from './channelCanvasAskAiModel';

const isPlainChannelCanvasTextBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'note' && block.title.trim().length === 0;

const channelCanvasSelectionToolbarIconById: Record<
  Exclude<ChannelCanvasSelectionToolbarActionId, 'ai_rewrite'>,
  typeof Bold
> = {
  bold: Bold,
  highlight: Highlighter,
  italic: Italic,
  strike: Strikethrough,
};

const getChannelCanvasSelectionRangeInsideEditor = (editor: HTMLElement): Range | undefined => {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    return undefined;
  }

  const range = selection.getRangeAt(0);
  return editor.contains(range.commonAncestorContainer) ? range : undefined;
};

export function ChannelCanvasRichTextBlockEditor({
  block,
  blockTitle,
  isNativeSelectionMode = false,
  onAddComment,
  onApplySlashMenuOption,
  onAskAi,
  onExitToInsertLine,
  onInviteAgentFromSlashMenu,
  onMergeWithPreviousBlock,
  onMoveCaretToAdjacentBlock,
  onRequestAiRewrite,
  onSelect,
  onSplitBlock,
  onUpdateBlock,
  slashCommandOptions = channelCanvasSlashCommandOptions,
}: {
  block: ChannelCanvasBlock;
  blockTitle: string;
  isNativeSelectionMode?: boolean;
  onAddComment: (comment: ChannelCanvasCommentInput) => ChannelCanvasComment | undefined;
  onApplySlashMenuOption?: (
    option: ChannelCanvasSlashCommandOption,
    context: { remainingBodyHtml: string },
  ) => void;
  /** 空行空格唤起 Ask AI：Enter 提交 prompt 交给 AI 预览流；未提供时不启用。 */
  onAskAi?: (prompt: string) => void;
  onExitToInsertLine?: () => void;
  onInviteAgentFromSlashMenu?: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onMergeWithPreviousBlock?: (currentBodyHtml: string) => boolean;
  onMoveCaretToAdjacentBlock?: (direction: 'down' | 'up') => boolean;
  /** 浮栏「AI 改写」：把选区纯文本交给 AI 预览流生成整块改写草案；未提供时不渲染该按钮。 */
  onRequestAiRewrite?: (context: { selectedText: string }) => void;
  onSelect?: () => void;
  onSplitBlock?: (split: ChannelCanvasRichTextSplit) => boolean;
  onUpdateBlock: (blockId: string, patch: Partial<Pick<ChannelCanvasBlock, 'body' | 'noteFormat'>>) => void;
  slashCommandOptions?: ChannelCanvasSlashCommandOption[];
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const formatToolbarRef = useRef<HTMLDivElement | null>(null);
  const editorShellRef = useRef<HTMLDivElement | null>(null);
  const savedAnnotationRangeRef = useRef<Range | undefined>(undefined);
  const [isEditorActive, setIsEditorActive] = useState(false);
  const [isColorPaletteOpen, setIsColorPaletteOpen] = useState(false);
  const [isFormatMenuOpen, setIsFormatMenuOpen] = useState(false);
  const [annotationAnchorText, setAnnotationAnchorText] = useState('');
  const [annotationDraft, setAnnotationDraft] = useState('');
  const [isAnnotationComposerOpen, setIsAnnotationComposerOpen] = useState(false);
  const [slashMenu, setSlashMenu] = useState(closedChannelCanvasInlineSlashMenuState);
  const [slashMenuPlacement, setSlashMenuPlacement] = useState<ChannelCanvasInlineSlashMenuPlacement | undefined>();
  const [selectionToolbarPlacement, setSelectionToolbarPlacement] = useState<
    ChannelCanvasSelectionToolbarPlacement | undefined
  >();
  const [askAiDraft, setAskAiDraft] = useState<string | undefined>();
  const [askAiPlacement, setAskAiPlacement] = useState<ChannelCanvasInlineSlashMenuPlacement | undefined>();
  const askAiInputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);
  const selectionToolbarSyncTimerRef = useRef<number | undefined>(undefined);
  const isSelectionToolbarOpen = selectionToolbarPlacement !== undefined;
  const isAskAiOpen = askAiDraft !== undefined;
  const normalizedBody = formatChannelCanvasRichTextBody(block.body);
  const isSlashMenuEnabled = Boolean(onApplySlashMenuOption);
  const visibleSelectionToolbarActions = channelCanvasSelectionToolbarActions.filter(
    (action) => action.kind !== 'ai' || Boolean(onRequestAiRewrite),
  );
  const filteredSlashMenuOptions = filterChannelCanvasInlineSlashOptions(slashCommandOptions, slashMenu.query);
  const slashMenuItemCount =
    slashMenu.mode === 'agents' ? channelCanvasRoleAgentKeys.length + 1 : filteredSlashMenuOptions.length;

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || editor.innerHTML === normalizedBody) {
      return;
    }

    editor.innerHTML = normalizedBody;
  }, [block.id, normalizedBody]);

  const hideSelectionToolbar = useCallback(() => {
    setSelectionToolbarPlacement((current) => (current === undefined ? current : undefined));
  }, []);

  const syncSelectionToolbar = useCallback(() => {
    const editor = editorRef.current;
    const editorShell = editorShellRef.current;
    if (!editor || !editorShell || typeof window === 'undefined') {
      hideSelectionToolbar();
      return;
    }

    const selectionRange = getChannelCanvasSelectionRangeInsideEditor(editor);
    if (!selectionRange) {
      hideSelectionToolbar();
      return;
    }

    const selectionRect = getChannelCanvasSelectionToolbarRangeRect(selectionRange);
    if (
      !shouldShowChannelCanvasSelectionToolbar({
        isCollapsed: selectionRange.collapsed,
        isComposing: isComposingRef.current,
        selectionRect,
        viewportHeight: window.innerHeight,
      })
    ) {
      hideSelectionToolbar();
      return;
    }

    const nextPlacement = getChannelCanvasSelectionToolbarPlacement({
      selectionRect,
      shellRect: editorShell.getBoundingClientRect(),
    });
    setSelectionToolbarPlacement((current) =>
      current &&
      current.left === nextPlacement.left &&
      current.openBelow === nextPlacement.openBelow &&
      current.top === nextPlacement.top
        ? current
        : nextPlacement,
    );
  }, [hideSelectionToolbar]);

  useEffect(() => {
    if (
      !isEditorActive &&
      !isColorPaletteOpen &&
      !isFormatMenuOpen &&
      !isAnnotationComposerOpen &&
      !slashMenu.isOpen &&
      !isSelectionToolbarOpen &&
      !isAskAiOpen
    ) {
      return undefined;
    }

    const handlePointerDownOutsideEditor = (event: globalThis.PointerEvent) => {
      const editorShell = editorShellRef.current;
      const target = event.target;
      if (editorShell && target instanceof Node && editorShell.contains(target)) {
        // 点在编辑区内、但落在格式浮层之外（正文或块内其它区域）→ 收起「更多」下拉与颜色面板，
        // 满足「点其他编辑区，下拉列表应该消失」；点在浮层内部（含各按钮）则保持不动，交给按钮自身处理。
        const formatToolbar = formatToolbarRef.current;
        const insideFormatToolbar = formatToolbar && target instanceof Node && formatToolbar.contains(target);
        if ((isFormatMenuOpen || isColorPaletteOpen) && !insideFormatToolbar) {
          setIsFormatMenuOpen(false);
          setIsColorPaletteOpen(false);
        }
        return;
      }

      setIsEditorActive(false);
      setIsColorPaletteOpen(false);
      setIsFormatMenuOpen(false);
      setSlashMenu(closedChannelCanvasInlineSlashMenuState);
      setAskAiDraft(undefined);
      hideSelectionToolbar();
    };

    window.addEventListener('pointerdown', handlePointerDownOutsideEditor);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDownOutsideEditor);
    };
  }, [
    hideSelectionToolbar,
    isAnnotationComposerOpen,
    isAskAiOpen,
    isColorPaletteOpen,
    isEditorActive,
    isFormatMenuOpen,
    isSelectionToolbarOpen,
    slashMenu.isOpen,
  ]);

  useEffect(() => {
    if (isAskAiOpen) {
      askAiInputRef.current?.focus();
    }
  }, [isAskAiOpen]);

  useEffect(() => {
    if (!isEditorActive) {
      return undefined;
    }

    const scheduleSelectionToolbarSync = () => {
      window.clearTimeout(selectionToolbarSyncTimerRef.current);
      selectionToolbarSyncTimerRef.current = window.setTimeout(syncSelectionToolbar, 120);
    };

    document.addEventListener('selectionchange', scheduleSelectionToolbarSync);
    return () => {
      window.clearTimeout(selectionToolbarSyncTimerRef.current);
      document.removeEventListener('selectionchange', scheduleSelectionToolbarSync);
    };
  }, [isEditorActive, syncSelectionToolbar]);

  useEffect(() => {
    if (!isSelectionToolbarOpen) {
      return undefined;
    }

    const handleViewportScroll = () => syncSelectionToolbar();
    window.addEventListener('scroll', handleViewportScroll, true);
    return () => {
      window.removeEventListener('scroll', handleViewportScroll, true);
    };
  }, [isSelectionToolbarOpen, syncSelectionToolbar]);

  const persistEditorBody = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    onUpdateBlock(block.id, { body: sanitizeChannelCanvasRichTextHtml(editor.innerHTML) });
  };

  const dispatchSlashMenu = (action: ChannelCanvasInlineSlashMenuAction) =>
    setSlashMenu((current) => reduceChannelCanvasInlineSlashMenu(current, action));

  const closeSlashMenu = () => setSlashMenu(closedChannelCanvasInlineSlashMenuState);

  const computeSlashMenuPlacement = (caretRange: Range) => {
    const editorShell = editorShellRef.current;
    if (!editorShell || typeof window === 'undefined') {
      return undefined;
    }

    return getChannelCanvasInlineSlashMenuPlacement({
      caretRect: getChannelCanvasInlineSlashCaretRect(caretRange),
      shellRect: editorShell.getBoundingClientRect(),
      viewportHeight: window.innerHeight,
    });
  };

  const syncSlashMenuWithCaret = () => {
    if (!isSlashMenuEnabled) {
      return;
    }

    const editor = editorRef.current;
    const caretRange = getSelectionRangeInsideEditor();
    if (!editor || !caretRange || !caretRange.collapsed) {
      if (slashMenu.isOpen) {
        closeSlashMenu();
      }
      return;
    }

    const prefixText = getChannelCanvasInlineSlashPrefixText(editor, caretRange);
    if (slashMenu.isOpen) {
      const query = resolveChannelCanvasInlineSlashQuery(prefixText, slashMenu.trigger);
      if (query === undefined) {
        closeSlashMenu();
        return;
      }

      dispatchSlashMenu({ query, type: 'setQuery' });
      setSlashMenuPlacement(computeSlashMenuPlacement(caretRange));
      return;
    }

    const trigger = detectChannelCanvasInlineSlashTrigger(prefixText);
    if (!trigger) {
      return;
    }

    setSlashMenuPlacement(computeSlashMenuPlacement(caretRange));
    dispatchSlashMenu({ trigger, type: 'open' });
  };

  const completeSlashMenuSelection = () => {
    const editor = editorRef.current;
    if (!editor) {
      return undefined;
    }

    removeChannelCanvasInlineSlashCommandText(editor, slashMenu.trigger, slashMenu.query.length);
    const remainingBodyHtml = sanitizeChannelCanvasRichTextHtml(editor.innerHTML);
    onUpdateBlock(block.id, { body: remainingBodyHtml });
    closeSlashMenu();
    return remainingBodyHtml;
  };

  const applySlashMenuOption = (option: ChannelCanvasSlashCommandOption) => {
    if (option.opensAgentPicker) {
      dispatchSlashMenu({ type: 'enterAgentMode' });
      return;
    }

    const remainingBodyHtml = completeSlashMenuSelection();
    if (remainingBodyHtml === undefined) {
      return;
    }

    onApplySlashMenuOption?.(option, { remainingBodyHtml });
  };

  const inviteAgentFromSlashMenu = (roleKey: ChannelCanvasRoleAgentKey) => {
    if (completeSlashMenuSelection() === undefined) {
      return;
    }

    onInviteAgentFromSlashMenu?.(roleKey);
  };

  const applyHighlightedSlashMenuItem = () => {
    if (slashMenu.mode === 'agents') {
      if (slashMenu.highlightedIndex === 0) {
        dispatchSlashMenu({ type: 'exitAgentMode' });
        return;
      }

      const roleKey = channelCanvasRoleAgentKeys[slashMenu.highlightedIndex - 1];
      if (roleKey) {
        inviteAgentFromSlashMenu(roleKey);
      }
      return;
    }

    const option = filteredSlashMenuOptions[slashMenu.highlightedIndex];
    if (!option) {
      closeSlashMenu();
      return;
    }

    applySlashMenuOption(option);
  };

  const handleSlashMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      dispatchSlashMenu({
        itemCount: slashMenuItemCount,
        type: event.key === 'ArrowDown' ? 'highlightNext' : 'highlightPrevious',
      });
      return true;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      closeSlashMenu();
      return true;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      applyHighlightedSlashMenuItem();
      return true;
    }

    return false;
  };

  const handleEditorInput = (event: FormEvent<HTMLDivElement>) => {
    persistEditorBody();
    if (!(event.nativeEvent as InputEvent).isComposing) {
      syncSlashMenuWithCaret();
      syncSelectionToolbar();
    }
  };

  const handleEditorCompositionStart = () => {
    isComposingRef.current = true;
    hideSelectionToolbar();
  };

  const handleEditorCompositionEnd = () => {
    isComposingRef.current = false;
    syncSlashMenuWithCaret();
    syncSelectionToolbar();
  };

  const handleEditorKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }

    if (slashMenu.isOpen && handleSlashMenuKeyDown(event)) {
      return;
    }

    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      persistEditorBody();
      onExitToInsertLine?.();
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      const editor = editorRef.current;
      const caretRange = getSelectionRangeInsideEditor();
      if (!onSplitBlock || !editor || !caretRange || !caretRange.collapsed) {
        return;
      }

      if (onSplitBlock(splitChannelCanvasRichTextAtCaret(editor, caretRange))) {
        event.preventDefault();
      }
      return;
    }

    if (event.key === 'Backspace') {
      const editor = editorRef.current;
      const caretRange = getSelectionRangeInsideEditor();
      if (
        !onMergeWithPreviousBlock ||
        !editor ||
        !caretRange ||
        !isChannelCanvasCaretAtEditorStart(editor, caretRange)
      ) {
        return;
      }

      if (onMergeWithPreviousBlock(sanitizeChannelCanvasRichTextHtml(editor.innerHTML))) {
        event.preventDefault();
      }
      return;
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }

      const editor = editorRef.current;
      const caretRange = getSelectionRangeInsideEditor();
      if (!onMoveCaretToAdjacentBlock || !editor || !caretRange) {
        return;
      }

      const direction = event.key === 'ArrowUp' ? 'up' : 'down';
      const isCaretAtBoundary =
        direction === 'up'
          ? isChannelCanvasCaretAtEditorStart(editor, caretRange)
          : isChannelCanvasCaretAtEditorEnd(editor, caretRange);
      if (isCaretAtBoundary && onMoveCaretToAdjacentBlock(direction)) {
        event.preventDefault();
      }
      return;
    }

    if (event.key === ' ' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const editor = editorRef.current;
      const caretRange = getSelectionRangeInsideEditor();
      if (!editor || !caretRange) {
        return;
      }

      if (
        onAskAi &&
        shouldOpenChannelCanvasAskAiOnSpace({
          block,
          editor,
          isComposing: isComposingRef.current,
          isSlashMenuOpen: slashMenu.isOpen,
        })
      ) {
        // 吞掉触发空格，正文保持空行；Esc 关闭后无需还原。
        event.preventDefault();
        setAskAiPlacement(computeSlashMenuPlacement(caretRange));
        setAskAiDraft('');
        return;
      }

      const marker = getChannelCanvasMarkdownShortcutMarker(editor, caretRange);
      if (!marker) {
        return;
      }

      const conversion = convertChannelCanvasMarkdownShortcutBody(
        marker,
        splitChannelCanvasRichTextAtCaret(editor, caretRange).afterHtml,
      );
      if (!conversion) {
        return;
      }

      event.preventDefault();
      onUpdateBlock(
        block.id,
        conversion.noteFormat ? { body: conversion.body, noteFormat: conversion.noteFormat } : { body: conversion.body },
      );
      if (!conversion.noteFormat) {
        editor.innerHTML = conversion.body;
        focusChannelCanvasEditorContentStart(editor);
      }
    }
  };

  const getSelectionRangeInsideEditor = () => {
    const editor = editorRef.current;
    return editor ? getChannelCanvasSelectionRangeInsideEditor(editor) : undefined;
  };

  const applySelectionToolbarAction = (action: ChannelCanvasSelectionToolbarFormatAction) => {
    const editor = editorRef.current;
    const selectionRange = getSelectionRangeInsideEditor();
    if (!editor || !selectionRange) {
      return;
    }

    if (!applyChannelCanvasSelectionFormatAction(editor, selectionRange, action)) {
      return;
    }

    persistEditorBody();
    syncSelectionToolbar();
  };

  /** 浮栏 AI 改写：取选区纯文本交给预览流，浮栏随之隐藏（预览卡出现在目标块下方）。 */
  const requestAiRewriteForSelection = () => {
    const selectionRange = getSelectionRangeInsideEditor();
    const selectedText = selectionRange && !selectionRange.collapsed ? selectionRange.toString().trim() : '';
    if (!onRequestAiRewrite || !selectedText) {
      return;
    }

    hideSelectionToolbar();
    onRequestAiRewrite({ selectedText });
  };

  const closeAskAi = () => {
    setAskAiDraft(undefined);
    editorRef.current?.focus();
  };

  const handleAskAiInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      closeAskAi();
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const prompt = (askAiDraft ?? '').trim();
      if (!prompt) {
        return;
      }

      setAskAiDraft(undefined);
      onAskAi?.(prompt);
    }
  };

  const applyBulletList = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    if (typeof document.execCommand === 'function') {
      document.execCommand('insertUnorderedList', false, undefined);
    } else {
      const lines = (editor.textContent ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      editor.innerHTML = `<ul>${(lines.length > 0 ? lines : ['列表项'])
        .map((line) => `<li>${escapeChannelCanvasRichText(line)}</li>`)
        .join('')}</ul>`;
    }

    persistEditorBody();
    setIsColorPaletteOpen(false);
  };

  const applyNumberedList = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    if (typeof document.execCommand === 'function') {
      document.execCommand('insertOrderedList', false, undefined);
    } else {
      const lines = (editor.textContent ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      editor.innerHTML = `<ol>${(lines.length > 0 ? lines : ['列表项'])
        .map((line) => `<li>${escapeChannelCanvasRichText(line)}</li>`)
        .join('')}</ol>`;
    }

    persistEditorBody();
    setIsColorPaletteOpen(false);
  };

  // 缩进 / 减少缩进：主要用于列表项的层级（execCommand 会生成嵌套 <ul>/<ol>，通过消毒白名单）。
  // 段落层级的行内 margin 会被消毒器剥离，故对非列表段落缩进不保证持久，符合既有的「只允许 color 行内样式」口径。
  const applyIndent = () => {
    const editor = editorRef.current;
    if (!editor || typeof document.execCommand !== 'function') {
      return;
    }

    editor.focus();
    document.execCommand('indent', false, undefined);
    persistEditorBody();
    setIsColorPaletteOpen(false);
  };

  const applyOutdent = () => {
    const editor = editorRef.current;
    if (!editor || typeof document.execCommand !== 'function') {
      return;
    }

    editor.focus();
    document.execCommand('outdent', false, undefined);
    persistEditorBody();
    setIsColorPaletteOpen(false);
  };

  const applyTextColor = (color: string) => {
    const selectionRange = getSelectionRangeInsideEditor();
    setIsColorPaletteOpen(false);
    if (!selectionRange || selectionRange.collapsed) {
      return;
    }

    if (typeof document.execCommand === 'function') {
      document.execCommand('foreColor', false, color);
    } else {
      wrapChannelCanvasSelectionRangeWithColor(selectionRange, color);
    }

    persistEditorBody();
    syncSelectionToolbar();
  };

  const openAnnotationComposer = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    const selectionRange = getSelectionRangeInsideEditor();
    let annotationRange = selectionRange && !selectionRange.collapsed ? selectionRange.cloneRange() : undefined;
    if (!annotationRange) {
      // 无选区时批注锚定整块正文（批注不是格式化，保留整块回退）。
      annotationRange = document.createRange();
      annotationRange.selectNodeContents(editor);
    }

    savedAnnotationRangeRef.current = annotationRange;
    setAnnotationAnchorText((annotationRange.toString() || editor.textContent || blockTitle).trim());
    setAnnotationDraft('');
    setIsAnnotationComposerOpen(true);
  };

  const saveAnnotation = () => {
    const annotationText = annotationDraft.trim();
    if (!annotationText) {
      return;
    }

    const comment = onAddComment({
      anchorText: annotationAnchorText,
      blockId: block.id,
      scope: 'annotation',
      text: annotationText,
    });
    const editor = editorRef.current;
    const savedRange = savedAnnotationRangeRef.current;
    if (comment && editor && savedRange) {
      const marker = document.createElement('mark');
      marker.className = 'slack-canvas-annotation-mark';
      marker.dataset.commentId = comment.id;
      try {
        savedRange.surroundContents(marker);
      } catch {
        marker.textContent = savedRange.toString() || annotationAnchorText;
        savedRange.deleteContents();
        savedRange.insertNode(marker);
      }
      persistEditorBody();
    }

    savedAnnotationRangeRef.current = undefined;
    setAnnotationDraft('');
    setIsAnnotationComposerOpen(false);
  };

  const handleEditorFocus = () => {
    setIsEditorActive(true);
    onSelect?.();
  };

  const handleEditorShellBlur = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget;
    if (nextTarget instanceof Node && event.currentTarget.contains(nextTarget)) {
      return;
    }

    setIsEditorActive(false);
    setIsColorPaletteOpen(false);
    setIsFormatMenuOpen(false);
    setSlashMenu(closedChannelCanvasInlineSlashMenuState);
    setAskAiDraft(undefined);
    hideSelectionToolbar();
  };

  return (
    <div
      className={`slack-canvas-rich-text-editor${isEditorActive ? ' active' : ''}`}
      onBlur={handleEditorShellBlur}
      ref={editorShellRef}
    >
      <div
        aria-label={`编辑块：${blockTitle}`}
        aria-multiline="true"
        className={`slack-canvas-block-body rich${isPlainChannelCanvasTextBlock(block) ? ' compact' : ''}`}
        contentEditable={!isNativeSelectionMode}
        data-placeholder="输入内容"
        onClick={slashMenu.isOpen ? syncSlashMenuWithCaret : undefined}
        onCompositionEnd={handleEditorCompositionEnd}
        onCompositionStart={handleEditorCompositionStart}
        onFocus={handleEditorFocus}
        onInput={handleEditorInput}
        onKeyDown={handleEditorKeyDown}
        onKeyUp={syncSelectionToolbar}
        onMouseUp={syncSelectionToolbar}
        ref={editorRef}
        role="textbox"
        suppressContentEditableWarning
        tabIndex={0}
      />
      {selectionToolbarPlacement ? (
        <div
          aria-label={`选区格式工具：${blockTitle}`}
          className={`slack-canvas-selection-toolbar${selectionToolbarPlacement.openBelow ? ' open-below' : ''}`}
          onMouseDown={(event) => event.preventDefault()}
          role="toolbar"
          style={{ left: selectionToolbarPlacement.left, top: selectionToolbarPlacement.top }}
        >
          {visibleSelectionToolbarActions.map((action) => {
            if (!isChannelCanvasSelectionToolbarFormatAction(action)) {
              return (
                <button
                  aria-label={`${action.label}：${blockTitle}`}
                  className="ai-action"
                  key={action.id}
                  onClick={requestAiRewriteForSelection}
                  onMouseDown={(event) => event.preventDefault()}
                  title={action.label}
                  type="button"
                >
                  <Sparkles size={13} aria-hidden="true" />
                  {action.label}
                </button>
              );
            }

            const ActionIcon = channelCanvasSelectionToolbarIconById[action.id];
            return (
              <button
                aria-label={`${action.label}：${blockTitle}`}
                key={action.id}
                onClick={() => applySelectionToolbarAction(action)}
                onMouseDown={(event) => event.preventDefault()}
                title={action.label}
                type="button"
              >
                <ActionIcon size={14} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      ) : null}
      {isAskAiOpen ? (
        <div
          aria-label={`Ask AI：${blockTitle}`}
          className={`slack-canvas-ask-ai${askAiPlacement?.openUpward ? ' open-upward' : ''}`}
          role="region"
          style={{ left: askAiPlacement?.left ?? 0, top: askAiPlacement?.top ?? 0 }}
        >
          <Sparkles size={14} aria-hidden="true" />
          <input
            aria-label={`Ask AI 输入：${blockTitle}`}
            onChange={(event) => setAskAiDraft(event.target.value)}
            onKeyDown={handleAskAiInputKeyDown}
            placeholder="告诉 AI 要写什么，Enter 生成草案，Esc 取消"
            ref={askAiInputRef}
            type="text"
            value={askAiDraft}
          />
        </div>
      ) : null}
      {slashMenu.isOpen ? (
        <div
          className={`slack-canvas-caret-slash-menu${slashMenuPlacement?.openUpward ? ' open-upward' : ''}`}
          style={{ left: slashMenuPlacement?.left ?? 0, top: slashMenuPlacement?.top ?? 0 }}
        >
          <ChannelCanvasSlashCommandMenu
            ariaLabel={`正文插入菜单：${blockTitle}`}
            highlightedIndex={slashMenu.highlightedIndex}
            isAgentRoleMenuOpen={slashMenu.mode === 'agents'}
            onBackToBlockTypes={() => dispatchSlashMenu({ type: 'exitAgentMode' })}
            onInviteAgent={inviteAgentFromSlashMenu}
            onSelectOption={applySlashMenuOption}
            options={filteredSlashMenuOptions}
          />
        </div>
      ) : null}
      {isEditorActive ? (
        <div
          className="slack-canvas-format-toolbar"
          ref={formatToolbarRef}
          role="toolbar"
          aria-label={`块格式工具：${blockTitle}`}
        >
          <button
            aria-expanded={isFormatMenuOpen}
            aria-label={`文本操作：${blockTitle}`}
            onClick={() => {
              setIsFormatMenuOpen((current) => !current);
              setIsColorPaletteOpen(false);
            }}
            onMouseDown={(event) => event.preventDefault()}
            title="文本操作"
            type="button"
          >
            <MoreVertical size={14} aria-hidden="true" />
          </button>
          {/* 浮层下拉：绝对定位在切换按钮下方、不再挤占正文；所在块通过 :has() 抬升层级，保证盖在下方段落之上。 */}
          {isFormatMenuOpen ? (
            <div className="slack-canvas-format-menu" role="menu" aria-label={`文本操作菜单：${blockTitle}`}>
              <div className="slack-canvas-format-menu-row">
                <button
                  aria-label={`项目符号：${blockTitle}`}
                  onClick={applyBulletList}
                  onMouseDown={(event) => event.preventDefault()}
                  title="项目符号"
                  type="button"
                >
                  <List size={14} aria-hidden="true" />
                </button>
                <button
                  aria-label={`编号列表：${blockTitle}`}
                  onClick={applyNumberedList}
                  onMouseDown={(event) => event.preventDefault()}
                  title="编号列表"
                  type="button"
                >
                  <ListOrdered size={14} aria-hidden="true" />
                </button>
                <button
                  aria-label={`增加缩进：${blockTitle}`}
                  onClick={applyIndent}
                  onMouseDown={(event) => event.preventDefault()}
                  title="增加缩进"
                  type="button"
                >
                  <IndentIncrease size={14} aria-hidden="true" />
                </button>
                <button
                  aria-label={`减少缩进：${blockTitle}`}
                  onClick={applyOutdent}
                  onMouseDown={(event) => event.preventDefault()}
                  title="减少缩进"
                  type="button"
                >
                  <IndentDecrease size={14} aria-hidden="true" />
                </button>
                <button
                  aria-expanded={isColorPaletteOpen}
                  aria-label={`文字颜色：${blockTitle}`}
                  onClick={() => setIsColorPaletteOpen((current) => !current)}
                  onMouseDown={(event) => event.preventDefault()}
                  title="文字颜色"
                  type="button"
                >
                  <PaintBucket size={14} aria-hidden="true" />
                </button>
                <button
                  aria-label={`批注：${blockTitle}`}
                  onClick={openAnnotationComposer}
                  onMouseDown={(event) => event.preventDefault()}
                  title="批注"
                  type="button"
                >
                  <MessageSquareText size={14} aria-hidden="true" />
                </button>
              </div>
              {isColorPaletteOpen ? (
                <div className="slack-canvas-text-color-palette" role="menu" aria-label={`文字颜色：${blockTitle}`}>
                  {channelCanvasTextColorOptions.map((option) => (
                    <button
                      aria-label={`设置文字颜色为${option.label}：${blockTitle}`}
                      key={option.color}
                      onClick={() => applyTextColor(option.color)}
                      onMouseDown={(event) => event.preventDefault()}
                      style={{ '--text-swatch-color': option.color } as CSSProperties}
                      type="button"
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
      {isAnnotationComposerOpen ? (
        <div className="slack-canvas-annotation-composer" role="region" aria-label={`批注输入：${blockTitle}`}>
          <span>批注到：{annotationAnchorText || blockTitle}</span>
          <input
            aria-label={`批注内容：${blockTitle}`}
            onChange={(event) => setAnnotationDraft(event.target.value)}
            placeholder="输入批注意见"
            type="text"
            value={annotationDraft}
          />
          <button className="secondary-action compact-action" onClick={saveAnnotation} type="button">
            保存批注
          </button>
        </div>
      ) : null}
    </div>
  );
}
