import type {
  ClipboardEvent,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
  Ref,
} from 'react';
import type { ChannelCanvasBlock, ChannelList, ChannelListItem } from '../domain/types';
import type { ChannelCanvasComment, ChannelCanvasCommentInput } from './channelCanvasDiscussionModel';
import type { ChannelCanvasRoleAgentKey } from './channelWorkArtifactModel';
import type { ChannelCanvasSlashCommandOption } from './channelCanvasBlockModel';
import type {
  ChannelCanvasBlockPatch,
  ChannelListItemPatch,
  ChannelListPatch,
} from './channelWorkArtifactTypes';
import {
  ChannelCanvasDocumentBlock,
  type ChannelCanvasDocumentBlockVariant,
} from './ChannelCanvasDocumentBlock';
import type { ChannelCanvasBlockLineSelectionSegment } from './ChannelCanvasBlockLineSelectionOverlay';

export function ChannelCanvasDocumentBlockList({
  blocks,
  canvasId,
  dragSelectionScope,
  inlineSlashAnchorBlockId,
  inlineSlashCommandInputRef,
  inlineSlashCommandValue,
  isInlineSlashAgentRoleMenuOpen,
  isInlineSlashCommandMenuOpen,
  isNativeSelectionMode,
  lineSelectionSegments,
  listItems,
  lists,
  selectedBlockId,
  selectedBlockIds,
  showRefs = false,
  slashCommandOptions,
  variant,
  onAddBlock,
  onAddComment,
  onBackToBlockTypes,
  onBlockListPointerDown,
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
  onRenderOperationToolbar,
  onSelectBlock,
  onSelectFromEditorFocus,
  onSelectInlineSlashOption,
  onSelectSingleBlock,
  onShortcutKeyDown,
  onUpdateBlock,
  onUpdateList,
  onUpdateListItem,
}: {
  blocks: ChannelCanvasBlock[];
  canvasId: string;
  dragSelectionScope?: ChannelCanvasDocumentBlockVariant;
  inlineSlashAnchorBlockId?: string;
  inlineSlashCommandInputRef?: Ref<HTMLInputElement>;
  inlineSlashCommandValue: string;
  isInlineSlashAgentRoleMenuOpen: boolean;
  isInlineSlashCommandMenuOpen: boolean;
  isNativeSelectionMode: boolean;
  lineSelectionSegments: ChannelCanvasBlockLineSelectionSegment[];
  listItems: ChannelListItem[];
  lists: ChannelList[];
  selectedBlockId?: string;
  selectedBlockIds: string[];
  showRefs?: boolean;
  slashCommandOptions: ChannelCanvasSlashCommandOption[];
  variant: ChannelCanvasDocumentBlockVariant;
  onAddBlock: (canvasId: string, kind?: ChannelCanvasBlock['kind']) => string | undefined;
  onAddComment: (comment: ChannelCanvasCommentInput) => ChannelCanvasComment | undefined;
  onBackToBlockTypes: () => void;
  onBlockListPointerDown: (event: PointerEvent<HTMLDivElement>, variant: ChannelCanvasDocumentBlockVariant) => void;
  onChangeInlineSlashValue: (value: string) => void;
  onCloseInlineSlash: () => void;
  onCreateList: () => string | undefined;
  onCreateListItem: (listId: string) => string | undefined;
  onDeleteBlock: (blockId: string) => void;
  onExitToInsertLine: (block: ChannelCanvasBlock) => void;
  onFocusInlineSlash: () => void;
  onInlineSlashKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onInlineSlashPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
  onInviteAgent: (roleKey: ChannelCanvasRoleAgentKey) => void;
  onRenderOperationToolbar: (block: ChannelCanvasBlock, blockTitle: string) => ReactNode;
  onSelectBlock: (event: PointerEvent<HTMLElement>, block: ChannelCanvasBlock) => void;
  onSelectFromEditorFocus: (blockId: string) => void;
  onSelectInlineSlashOption: (option: ChannelCanvasSlashCommandOption, block: ChannelCanvasBlock) => void;
  onSelectSingleBlock: (blockId?: string) => void;
  onShortcutKeyDown: (event: KeyboardEvent<HTMLElement>, block: ChannelCanvasBlock) => void;
  onUpdateBlock: (blockId: string, patch: ChannelCanvasBlockPatch) => void;
  onUpdateList: (listId: string, patch: ChannelListPatch) => void;
  onUpdateListItem: (itemId: string, patch: ChannelListItemPatch) => void;
}) {
  return (
    <div
      className={`slack-canvas-block-list${dragSelectionScope === variant ? ' drag-selecting' : ''}`}
      onPointerDown={(event) => onBlockListPointerDown(event, variant)}
    >
      {blocks.map((block) => {
        const blockTitle = block.title.trim() || '无标题块';
        const lineSelectionSegment = lineSelectionSegments.find((segment) => segment.blockId === block.id);

        return (
          <ChannelCanvasDocumentBlock
            block={block}
            blockTitle={blockTitle}
            canvasId={canvasId}
            inlineSlashAnchorBlockId={inlineSlashAnchorBlockId}
            inlineSlashCommandInputRef={inlineSlashCommandInputRef}
            inlineSlashCommandValue={inlineSlashCommandValue}
            isInlineSlashAgentRoleMenuOpen={isInlineSlashAgentRoleMenuOpen}
            isInlineSlashCommandMenuOpen={isInlineSlashCommandMenuOpen}
            isNativeSelectionMode={isNativeSelectionMode}
            key={block.id}
            lineSelectionSegment={lineSelectionSegment}
            listItems={listItems}
            lists={lists}
            operationToolbar={onRenderOperationToolbar(block, blockTitle)}
            selectedBlockId={selectedBlockId}
            selectedBlockIds={selectedBlockIds}
            showRefs={showRefs}
            slashCommandOptions={slashCommandOptions}
            variant={variant}
            onAddBlock={onAddBlock}
            onAddComment={onAddComment}
            onBackToBlockTypes={onBackToBlockTypes}
            onChangeInlineSlashValue={onChangeInlineSlashValue}
            onCloseInlineSlash={onCloseInlineSlash}
            onCreateList={onCreateList}
            onCreateListItem={onCreateListItem}
            onDeleteBlock={onDeleteBlock}
            onExitToInsertLine={() => onExitToInsertLine(block)}
            onFocusInlineSlash={onFocusInlineSlash}
            onInlineSlashKeyDown={onInlineSlashKeyDown}
            onInlineSlashPaste={onInlineSlashPaste}
            onInviteAgent={onInviteAgent}
            onSelect={onSelectBlock}
            onSelectFromEditorFocus={onSelectFromEditorFocus}
            onSelectInlineSlashOption={onSelectInlineSlashOption}
            onSelectSingleBlock={onSelectSingleBlock}
            onShortcutKeyDown={onShortcutKeyDown}
            onUpdateBlock={onUpdateBlock}
            onUpdateList={onUpdateList}
            onUpdateListItem={onUpdateListItem}
          />
        );
      })}
    </div>
  );
}
