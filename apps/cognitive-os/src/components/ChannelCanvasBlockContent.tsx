import { lazy, Suspense } from 'react';
import type { ChannelCanvasBlock, ChannelList, ChannelListItem } from '../domain/types';
import type { ChannelCanvasComment, ChannelCanvasCommentInput } from './channelCanvasDiscussionModel';
import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import { ChannelCanvasTodoBlockEditor } from './ChannelCanvasTodoBlockEditor';
import { ChannelCanvasRichTextBlockEditor } from './ChannelCanvasRichTextBlockEditor';
import { isChannelCanvasTodoBlock } from './channelCanvasTodoModel';
import {
  isChannelCanvasListBlock,
  isChannelCanvasMediaBlock,
  shouldShowChannelCanvasBlockTitleField,
  type ChannelCanvasSlashCommandOption,
} from './channelCanvasBlockModel';
import { isChannelCanvasTableBlock } from './channelCanvasTableModel';
import type { ChannelCanvasRichTextSplit } from './channelCanvasRichTextSplitModel';
import type {
  ChannelCanvasBlockPatch,
  ChannelListItemPatch,
  ChannelListPatch,
} from './channelWorkArtifactTypes';

const ChannelCanvasMediaBlockEditor = lazy(() =>
  import('./ChannelCanvasMediaBlockEditor').then((module) => ({ default: module.ChannelCanvasMediaBlockEditor })),
);
const ChannelCanvasTableBlockEditor = lazy(() =>
  import('./ChannelCanvasTableBlockEditor').then((module) => ({ default: module.ChannelCanvasTableBlockEditor })),
);
const ChannelCanvasListBlockEditor = lazy(() =>
  import('./ChannelCanvasListBlockEditor').then((module) => ({ default: module.ChannelCanvasListBlockEditor })),
);

export function ChannelCanvasBlockContent({
  autoFocusTodoFirstItem = false,
  block,
  blockTitle,
  isEditing,
  isNativeSelectionMode,
  listItems,
  lists,
  selectOnTitleFocus = false,
  showRefs = false,
  onAddComment,
  onApplyCaretSlashCommandOption,
  onCreateList,
  onCreateListItem,
  onDeleteBlock,
  onExitToInsertLine,
  onInviteAgentFromSlashMenu,
  onMergeBlockWithPrevious,
  onMoveCaretToAdjacentBlock,
  onSelect,
  onSplitBlock,
  onUpdateBlock,
  onUpdateList,
  onUpdateListItem,
}: {
  autoFocusTodoFirstItem?: boolean;
  block: ChannelCanvasBlock;
  blockTitle: string;
  isEditing: boolean;
  isNativeSelectionMode: boolean;
  listItems: ChannelListItem[];
  lists: ChannelList[];
  selectOnTitleFocus?: boolean;
  showRefs?: boolean;
  onAddComment: (comment: ChannelCanvasCommentInput) => ChannelCanvasComment | undefined;
  onApplyCaretSlashCommandOption?: (
    block: ChannelCanvasBlock,
    option: ChannelCanvasSlashCommandOption,
    context: { remainingBodyHtml: string },
  ) => void;
  onCreateList: () => string | undefined;
  onCreateListItem: (listId: string) => string | undefined;
  onDeleteBlock: (blockId: string) => void;
  onExitToInsertLine: () => void;
  onInviteAgentFromSlashMenu?: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onMergeBlockWithPrevious?: (block: ChannelCanvasBlock, currentBodyHtml: string) => boolean;
  onMoveCaretToAdjacentBlock?: (block: ChannelCanvasBlock, direction: 'down' | 'up') => boolean;
  onSelect?: () => void;
  onSplitBlock?: (block: ChannelCanvasBlock, split: ChannelCanvasRichTextSplit) => boolean;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
}) {
  const visibleBlockSourceRefs = showRefs ? block.sourceRefs : [];
  const linkedRefs = showRefs ? [...block.linkedIdeaIds, ...block.linkedSignalIds] : [];

  return (
    <div className="slack-canvas-block-content">
      {shouldShowChannelCanvasBlockTitleField(block) ? (
        <label className="slack-canvas-block-title-field">
          <span aria-hidden="true" />
          <input
            aria-label={`块标题：${blockTitle}`}
            onChange={(event) => onUpdateBlock(block.id, { title: event.target.value })}
            onFocus={selectOnTitleFocus ? onSelect : undefined}
            value={block.title}
          />
        </label>
      ) : null}
      <Suspense fallback={<div className="slack-canvas-block-loading">正在加载块编辑器...</div>}>
        {isChannelCanvasMediaBlock(block) ? (
          <ChannelCanvasMediaBlockEditor
            block={block}
            blockTitle={blockTitle}
            isEditing={isEditing}
            onSelect={onSelect}
            onUpdateBlock={onUpdateBlock}
          />
        ) : isChannelCanvasTodoBlock(block) ? (
          <ChannelCanvasTodoBlockEditor
            autoFocusFirstItem={autoFocusTodoFirstItem}
            block={block}
            blockTitle={blockTitle}
            onSelect={onSelect}
            onUpdateBlock={onUpdateBlock}
          />
        ) : isChannelCanvasTableBlock(block) ? (
          <ChannelCanvasTableBlockEditor
            block={block}
            blockTitle={blockTitle}
            onDeleteBlock={onDeleteBlock}
            onSelect={onSelect}
            onUpdateBlock={onUpdateBlock}
          />
        ) : isChannelCanvasListBlock(block) ? (
          <ChannelCanvasListBlockEditor
            block={block}
            listItems={listItems}
            lists={lists}
            onCreateList={onCreateList}
            onCreateItem={onCreateListItem}
            onUpdateBlock={onUpdateBlock}
            onUpdateList={onUpdateList}
            onUpdateItem={onUpdateListItem}
          />
        ) : (
          <ChannelCanvasRichTextBlockEditor
            block={block}
            blockTitle={blockTitle}
            isNativeSelectionMode={isNativeSelectionMode}
            onAddComment={onAddComment}
            onApplySlashMenuOption={
              onApplyCaretSlashCommandOption
                ? (option, context) => onApplyCaretSlashCommandOption(block, option, context)
                : undefined
            }
            onExitToInsertLine={onExitToInsertLine}
            onInviteAgentFromSlashMenu={onInviteAgentFromSlashMenu}
            onMergeWithPreviousBlock={
              onMergeBlockWithPrevious
                ? (currentBodyHtml) => onMergeBlockWithPrevious(block, currentBodyHtml)
                : undefined
            }
            onMoveCaretToAdjacentBlock={
              onMoveCaretToAdjacentBlock
                ? (direction) => onMoveCaretToAdjacentBlock(block, direction)
                : undefined
            }
            onSelect={onSelect}
            onSplitBlock={onSplitBlock ? (split) => onSplitBlock(block, split) : undefined}
            onUpdateBlock={onUpdateBlock}
          />
        )}
      </Suspense>
      {visibleBlockSourceRefs.length > 0 ? (
        <div className="artifact-ref-row" role="region" aria-label={`文档块来源：${blockTitle}`}>
          {visibleBlockSourceRefs.slice(0, 6).map((ref) => (
            <span key={ref}>{ref}</span>
          ))}
        </div>
      ) : null}
      {linkedRefs.length > 0 ? (
        <div className="artifact-ref-row">
          {linkedRefs.map((ref) => (
            <span key={ref}>{ref}</span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
