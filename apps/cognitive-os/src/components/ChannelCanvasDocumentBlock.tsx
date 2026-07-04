import type {
  ClipboardEvent,
  DragEvent,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
  ReactNode,
  Ref,
} from 'react';
import { GripVertical, Plus } from 'lucide-react';
import type { ChannelCanvasBlock, ChannelList, ChannelListItem } from '../domain/types';
import type { ChannelCanvasComment, ChannelCanvasCommentInput } from './channelCanvasDiscussionModel';
import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import type { ChannelCanvasSlashCommandOption } from './channelCanvasBlockModel';
import type { ChannelCanvasRichTextSplit } from './channelCanvasRichTextSplitModel';
import type {
  ChannelCanvasBlockPatch,
  ChannelListItemPatch,
  ChannelListPatch,
} from './channelWorkArtifactTypes';
import { ChannelCanvasBlockContent } from './ChannelCanvasBlockContent';
import {
  ChannelCanvasBlockLineSelectionOverlay,
  type ChannelCanvasBlockLineSelectionSegment,
} from './ChannelCanvasBlockLineSelectionOverlay';
import { ChannelCanvasQuickInsert } from './ChannelCanvasQuickInsert';
import {
  getChannelCanvasChapterBlockClassName,
  type ChannelCanvasBlockMarginBadge,
} from './channelCanvasDocumentTypographyModel';
import { isChannelCanvasTableBlock } from './channelCanvasTableModel';

export type ChannelCanvasDocumentBlockVariant = 'document' | 'maximized';

export function ChannelCanvasDocumentBlock({
  block,
  blockTitle,
  canvasId,
  inlineSlashAnchorBlockId,
  inlineSlashCommandInputRef,
  inlineSlashCommandValue,
  isInlineSlashAgentRoleMenuOpen,
  isInlineSlashCommandMenuOpen,
  isDragging,
  isDragOver,
  isNativeSelectionMode,
  lineSelectionSegment,
  listItems,
  lists,
  marginBadges = [],
  operationToolbar,
  selectedBlockId,
  selectedBlockIds,
  showRefs = false,
  slashCommandOptions,
  variant,
  onAddBlock,
  onAddComment,
  onApplyCaretSlashCommandOption,
  onAskAi,
  onBackToBlockTypes,
  onBlockDragEnd,
  onBlockDragHandleMouseDown,
  onBlockDragOver,
  onBlockDragStart,
  onBlockDrop,
  onBlockMouseEnter,
  onBlockMouseUp,
  onChangeInlineSlashValue,
  onCloseInlineSlash,
  onCreateList,
  onCreateListItem,
  onDeleteBlock,
  onExitToInsertLine,
  onFocusInlineSlash,
  onInlineSlashKeyDown,
  onInlineSlashPaste,
  onInviteAgent,
  onMergeBlockWithPrevious,
  onMoveCaretToAdjacentBlock,
  onRequestAiRewrite,
  onSelect,
  onSelectFromEditorFocus,
  onSelectInlineSlashOption,
  onSelectSingleBlock,
  onShortcutKeyDown,
  onSplitBlock,
  onUpdateBlock,
  onUpdateList,
  onUpdateListItem,
}: {
  block: ChannelCanvasBlock;
  blockTitle: string;
  canvasId: string;
  inlineSlashAnchorBlockId?: string;
  inlineSlashCommandInputRef?: Ref<HTMLInputElement>;
  inlineSlashCommandValue: string;
  isInlineSlashAgentRoleMenuOpen: boolean;
  isInlineSlashCommandMenuOpen: boolean;
  isDragging?: boolean;
  isDragOver?: boolean;
  isNativeSelectionMode: boolean;
  lineSelectionSegment?: ChannelCanvasBlockLineSelectionSegment;
  listItems: ChannelListItem[];
  lists: ChannelList[];
  /** 角标降噪：页边低调角标（来源 / 评论 hover 现身，锁标默认弱化）。 */
  marginBadges?: ChannelCanvasBlockMarginBadge[];
  operationToolbar: ReactNode;
  selectedBlockId?: string;
  selectedBlockIds: string[];
  showRefs?: boolean;
  slashCommandOptions: ChannelCanvasSlashCommandOption[];
  variant: ChannelCanvasDocumentBlockVariant;
  onAddBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onAddComment: (comment: ChannelCanvasCommentInput) => ChannelCanvasComment | undefined;
  onApplyCaretSlashCommandOption?: (
    block: ChannelCanvasBlock,
    option: ChannelCanvasSlashCommandOption,
    context: { remainingBodyHtml: string },
  ) => void;
  /** 空行空格唤起 Ask AI：Enter 提交 prompt 交给 AI 预览流。 */
  onAskAi?: (block: ChannelCanvasBlock, prompt: string) => void;
  onBackToBlockTypes: () => void;
  onBlockDragEnd: () => void;
  onBlockDragHandleMouseDown: (event: MouseEvent<HTMLButtonElement>, block: ChannelCanvasBlock) => void;
  onBlockDragOver: (event: DragEvent<HTMLElement>, blockId: string) => void;
  onBlockDragStart: (event: DragEvent<HTMLButtonElement>, block: ChannelCanvasBlock) => void;
  onBlockDrop: (event: DragEvent<HTMLElement>, blockId: string) => void;
  onBlockMouseEnter: (blockId: string) => void;
  onBlockMouseUp: (blockId: string) => void;
  onChangeInlineSlashValue: (value: string) => void;
  onCloseInlineSlash: () => void;
  onCreateList: () => string | undefined;
  onCreateListItem: (listId: string) => string | undefined;
  onDeleteBlock: (blockId: string) => void;
  onExitToInsertLine: () => void;
  onFocusInlineSlash: () => void;
  onInlineSlashKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onInlineSlashPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
  onInviteAgent: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onMergeBlockWithPrevious?: (block: ChannelCanvasBlock, currentBodyHtml: string) => boolean;
  onMoveCaretToAdjacentBlock?: (block: ChannelCanvasBlock, direction: 'down' | 'up') => boolean;
  /** 浮栏「AI 改写」：把选区纯文本交给 AI 预览流生成整块改写草案。 */
  onRequestAiRewrite?: (block: ChannelCanvasBlock, context: { selectedText: string }) => void;
  onSelect: (event: PointerEvent<HTMLElement>, block: ChannelCanvasBlock) => void;
  onSelectFromEditorFocus: (blockId: string) => void;
  onSelectInlineSlashOption: (option: ChannelCanvasSlashCommandOption, block: ChannelCanvasBlock) => void;
  onSelectSingleBlock: (blockId?: string) => void;
  onShortcutKeyDown: (event: KeyboardEvent<HTMLElement>, block: ChannelCanvasBlock) => void;
  onSplitBlock?: (block: ChannelCanvasBlock, split: ChannelCanvasRichTextSplit) => boolean;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
}) {
  const isDocumentVariant = variant === 'document';
  const hasLineSelection = Boolean(lineSelectionSegment);
  const hasTableLineSelection = hasLineSelection && isChannelCanvasTableBlock(block);
  const chapterClassName = getChannelCanvasChapterBlockClassName(block);
  const blockClassName = `${isDocumentVariant ? 'slack-canvas-block-shell' : 'slack-canvas-maximized-block'}${
    chapterClassName ? ` ${chapterClassName}` : ''
  }${selectedBlockIds.includes(block.id) ? ' selected' : ''}${hasLineSelection ? ' line-selected' : ''}${
    hasTableLineSelection ? ' table-line-selected' : ''
  }${isDragging ? ' dragging' : ''}${isDragOver ? ' drag-over' : ''}`;

  return (
    <>
      <section
        aria-label={`文档块：${blockTitle}`}
        className={blockClassName}
        data-canvas-block-id={block.id}
        onDragOver={(event) => onBlockDragOver(event, block.id)}
        onDrop={(event) => onBlockDrop(event, block.id)}
        onKeyDown={(event) => onShortcutKeyDown(event, block)}
        onMouseEnter={() => onBlockMouseEnter(block.id)}
        onMouseUp={() => onBlockMouseUp(block.id)}
        onPointerDown={(event) => onSelect(event, block)}
        role="group"
        tabIndex={0}
      >
        <ChannelCanvasBlockLineSelectionOverlay blockId={block.id} segment={lineSelectionSegment} />
        {marginBadges.length > 0 ? (
          <div aria-label={`块角标：${blockTitle}`} className="slack-canvas-block-marginalia" role="note">
            {marginBadges.map((badge) => (
              <span className={badge.className} key={badge.key} title={badge.title}>
                {badge.label}
              </span>
            ))}
          </div>
        ) : null}
        {isDocumentVariant ? (
          <div className="slack-canvas-block-controls">
            <button
              aria-label={`添加块：${blockTitle}`}
              onClick={() => {
                const createdBlockId = onAddBlock(canvasId, 'note');
                if (createdBlockId) {
                  onSelectSingleBlock(createdBlockId);
                }
              }}
              type="button"
            >
              <Plus size={14} aria-hidden="true" />
            </button>
            <button
              aria-label={`拖拽块：${blockTitle}`}
              draggable
              onDragEnd={onBlockDragEnd}
              onDragStart={(event) => onBlockDragStart(event, block)}
              onMouseDown={(event) => onBlockDragHandleMouseDown(event, block)}
              title="拖拽调整块顺序"
              type="button"
            >
              <GripVertical size={14} aria-hidden="true" />
            </button>
          </div>
        ) : null}
        {operationToolbar}
        <ChannelCanvasBlockContent
          autoFocusTodoFirstItem={isDocumentVariant && block.id === selectedBlockId}
          block={block}
          blockTitle={blockTitle}
          isEditing={block.id === selectedBlockId}
          isNativeSelectionMode={isNativeSelectionMode}
          listItems={listItems}
          lists={lists}
          selectOnTitleFocus={isDocumentVariant}
          showRefs={showRefs}
          onAddComment={onAddComment}
          onApplyCaretSlashCommandOption={onApplyCaretSlashCommandOption}
          onAskAi={onAskAi}
          onCreateList={onCreateList}
          onCreateListItem={onCreateListItem}
          onDeleteBlock={onDeleteBlock}
          onExitToInsertLine={onExitToInsertLine}
          onInviteAgentFromSlashMenu={onInviteAgent}
          onMergeBlockWithPrevious={onMergeBlockWithPrevious}
          onMoveCaretToAdjacentBlock={onMoveCaretToAdjacentBlock}
          onRequestAiRewrite={onRequestAiRewrite}
          onSelect={() => onSelectFromEditorFocus(block.id)}
          onSplitBlock={onSplitBlock}
          onUpdateBlock={onUpdateBlock}
          onUpdateList={onUpdateList}
          onUpdateListItem={onUpdateListItem}
        />
      </section>
      {inlineSlashAnchorBlockId === block.id ? (
        <ChannelCanvasQuickInsert
          ariaLabel={`当前行输入 / 添加块：${blockTitle}`}
          className={`slack-canvas-inline-slash-command${isDocumentVariant ? '' : ' maximized'}`}
          inputRef={inlineSlashCommandInputRef}
          isAgentRoleMenuOpen={isInlineSlashAgentRoleMenuOpen}
          isMenuOpen={isInlineSlashCommandMenuOpen}
          onBackToBlockTypes={onBackToBlockTypes}
          onChangeValue={onChangeInlineSlashValue}
          onFocus={onFocusInlineSlash}
          onInviteAgent={(roleKey) => {
            onInviteAgent(roleKey);
            onCloseInlineSlash();
          }}
          onKeyDown={onInlineSlashKeyDown}
          onPaste={onInlineSlashPaste}
          onSelectOption={(option) => onSelectInlineSlashOption(option, block)}
          options={slashCommandOptions}
          value={inlineSlashCommandValue}
        />
      ) : null}
    </>
  );
}
