import { useEffect, useRef, useState, type CSSProperties, type FocusEvent, type KeyboardEvent } from 'react';
import { Bold, Italic, List, MessageSquareText, MoreVertical, PaintBucket, Strikethrough } from 'lucide-react';
import type { ChannelCanvasBlock } from '../domain/types';
import type { ChannelCanvasComment, ChannelCanvasCommentInput } from './channelCanvasDiscussionModel';
import {
  channelCanvasTextColorOptions,
  escapeChannelCanvasRichText,
  formatChannelCanvasRichTextBody,
  sanitizeChannelCanvasRichTextHtml,
} from './channelCanvasRichTextModel';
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

type ChannelCanvasRichTextAction = 'bold' | 'bullet' | 'italic' | 'strike';

const isPlainChannelCanvasTextBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'note' && block.title.trim().length === 0;

export function ChannelCanvasRichTextBlockEditor({
  block,
  blockTitle,
  isNativeSelectionMode = false,
  onAddComment,
  onExitToInsertLine,
  onMergeWithPreviousBlock,
  onMoveCaretToAdjacentBlock,
  onSelect,
  onSplitBlock,
  onUpdateBlock,
}: {
  block: ChannelCanvasBlock;
  blockTitle: string;
  isNativeSelectionMode?: boolean;
  onAddComment: (comment: ChannelCanvasCommentInput) => ChannelCanvasComment | undefined;
  onExitToInsertLine?: () => void;
  onMergeWithPreviousBlock?: (currentBodyHtml: string) => boolean;
  onMoveCaretToAdjacentBlock?: (direction: 'down' | 'up') => boolean;
  onSelect?: () => void;
  onSplitBlock?: (split: ChannelCanvasRichTextSplit) => boolean;
  onUpdateBlock: (blockId: string, patch: Partial<Pick<ChannelCanvasBlock, 'body'>>) => void;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const editorShellRef = useRef<HTMLDivElement | null>(null);
  const savedAnnotationRangeRef = useRef<Range | undefined>(undefined);
  const [isEditorActive, setIsEditorActive] = useState(false);
  const [isColorPaletteOpen, setIsColorPaletteOpen] = useState(false);
  const [isFormatMenuOpen, setIsFormatMenuOpen] = useState(false);
  const [annotationAnchorText, setAnnotationAnchorText] = useState('');
  const [annotationDraft, setAnnotationDraft] = useState('');
  const [isAnnotationComposerOpen, setIsAnnotationComposerOpen] = useState(false);
  const normalizedBody = formatChannelCanvasRichTextBody(block.body);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || editor.innerHTML === normalizedBody) {
      return;
    }

    editor.innerHTML = normalizedBody;
  }, [block.id, normalizedBody]);

  useEffect(() => {
    if (!isEditorActive && !isColorPaletteOpen && !isFormatMenuOpen && !isAnnotationComposerOpen) {
      return undefined;
    }

    const handlePointerDownOutsideEditor = (event: globalThis.PointerEvent) => {
      const editorShell = editorShellRef.current;
      const target = event.target;
      if (editorShell && target instanceof Node && editorShell.contains(target)) {
        return;
      }

      setIsEditorActive(false);
      setIsColorPaletteOpen(false);
      setIsFormatMenuOpen(false);
    };

    window.addEventListener('pointerdown', handlePointerDownOutsideEditor);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDownOutsideEditor);
    };
  }, [isAnnotationComposerOpen, isColorPaletteOpen, isEditorActive, isFormatMenuOpen]);

  const persistEditorBody = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    onUpdateBlock(block.id, { body: sanitizeChannelCanvasRichTextHtml(editor.innerHTML) });
  };

  const handleEditorKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.nativeEvent.isComposing) {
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
      onUpdateBlock(block.id, { body: conversion.body });
      if (!conversion.rendersAsTodo) {
        editor.innerHTML = conversion.body;
        focusChannelCanvasEditorContentStart(editor);
      }
    }
  };

  const getSelectionRangeInsideEditor = () => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) {
      return undefined;
    }

    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) {
      return undefined;
    }

    return range;
  };

  const selectWholeEditorIfNeeded = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    const currentRange = getSelectionRangeInsideEditor();
    if (currentRange && !currentRange.collapsed) {
      return;
    }

    const range = document.createRange();
    range.selectNodeContents(editor);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  const applyFallbackRichTextAction = (action: ChannelCanvasRichTextAction, color?: string) => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    const currentHtml = editor.innerHTML || escapeChannelCanvasRichText(editor.textContent ?? '');
    if (action === 'bold') {
      editor.innerHTML = `<strong>${currentHtml}</strong>`;
    } else if (action === 'italic') {
      editor.innerHTML = `<em>${currentHtml}</em>`;
    } else if (action === 'strike') {
      editor.innerHTML = `<s>${currentHtml}</s>`;
    } else if (action === 'bullet') {
      const lines = (editor.textContent ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      editor.innerHTML = `<ul>${(lines.length > 0 ? lines : ['列表项'])
        .map((line) => `<li>${escapeChannelCanvasRichText(line)}</li>`)
        .join('')}</ul>`;
    }

    if (color) {
      editor.innerHTML = `<span style="color: ${color};">${editor.innerHTML}</span>`;
    }
  };

  const applyRichTextAction = (action: ChannelCanvasRichTextAction, color?: string) => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    selectWholeEditorIfNeeded();
    const commandByAction: Record<ChannelCanvasRichTextAction, string> = {
      bold: 'bold',
      bullet: 'insertUnorderedList',
      italic: 'italic',
      strike: 'strikeThrough',
    };

    if (typeof document.execCommand === 'function') {
      document.execCommand(commandByAction[action], false, color);
      if (color) {
        document.execCommand('foreColor', false, color);
      }
    } else {
      applyFallbackRichTextAction(action, color);
    }

    persistEditorBody();
    setIsColorPaletteOpen(false);
  };

  const applyTextColor = (color: string) => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    selectWholeEditorIfNeeded();
    if (typeof document.execCommand === 'function') {
      document.execCommand('foreColor', false, color);
    } else {
      applyFallbackRichTextAction('bold', color);
    }
    persistEditorBody();
    setIsColorPaletteOpen(false);
  };

  const openAnnotationComposer = () => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.focus();
    selectWholeEditorIfNeeded();
    const range = getSelectionRangeInsideEditor();
    savedAnnotationRangeRef.current = range?.cloneRange();
    setAnnotationAnchorText((range?.toString() || editor.textContent || blockTitle).trim());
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
        onFocus={handleEditorFocus}
        onInput={persistEditorBody}
        onKeyDown={handleEditorKeyDown}
        ref={editorRef}
        role="textbox"
        suppressContentEditableWarning
        tabIndex={0}
      />
      {isEditorActive ? (
        <div className="slack-canvas-format-toolbar" role="toolbar" aria-label={`块格式工具：${blockTitle}`}>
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
        </div>
      ) : null}
      {isFormatMenuOpen ? (
        <div className="slack-canvas-format-menu" role="menu" aria-label={`文本操作菜单：${blockTitle}`}>
          <button
            aria-label={`加粗：${blockTitle}`}
            onClick={() => applyRichTextAction('bold')}
            onMouseDown={(event) => event.preventDefault()}
            title="加粗"
            type="button"
          >
            <Bold size={14} aria-hidden="true" />
          </button>
          <button
            aria-label={`斜体：${blockTitle}`}
            onClick={() => applyRichTextAction('italic')}
            onMouseDown={(event) => event.preventDefault()}
            title="斜体"
            type="button"
          >
            <Italic size={14} aria-hidden="true" />
          </button>
          <button
            aria-label={`删除线：${blockTitle}`}
            onClick={() => applyRichTextAction('strike')}
            onMouseDown={(event) => event.preventDefault()}
            title="删除线"
            type="button"
          >
            <Strikethrough size={14} aria-hidden="true" />
          </button>
          <button
            aria-label={`项目符号：${blockTitle}`}
            onClick={() => applyRichTextAction('bullet')}
            onMouseDown={(event) => event.preventDefault()}
            title="项目符号"
            type="button"
          >
            <List size={14} aria-hidden="true" />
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
      ) : null}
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
