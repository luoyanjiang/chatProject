import { useState } from 'react';
import { ArrowDown, ArrowUp, Clipboard, Copy, Link2, MessageSquareText, MoreVertical, Scissors, Trash2 } from 'lucide-react';
import type { ChannelCanvasBlock } from '../domain/types';
import {
  channelCanvasBlockTransformOptions,
  getChannelCanvasBlockKindLabel,
} from './channelCanvasBlockModel';

export function ChannelCanvasBlockOperationToolbar({
  blockTitle,
  clipboardBlocks,
  operationBlocks,
  canCut = true,
  canDelete = true,
  canMoveDown,
  canMoveUp,
  onAddComment,
  onCopy,
  onCopyLink,
  onCut,
  onDelete,
  onMoveDown,
  onMoveUp,
  onPaste,
  onTransform,
}: {
  blockTitle: string;
  clipboardBlocks?: ChannelCanvasBlock[];
  canCut?: boolean;
  canDelete?: boolean;
  operationBlocks: ChannelCanvasBlock[];
  canMoveDown: boolean;
  canMoveUp: boolean;
  onAddComment: () => void;
  onCopy: () => void;
  onCopyLink: () => void;
  onCut: () => void;
  onDelete: () => void;
  onMoveDown: () => void;
  onMoveUp: () => void;
  onPaste: () => void;
  onTransform: (kind: ChannelCanvasBlock['kind']) => void;
}) {
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const operationBlockCount = operationBlocks.length;
  const operationTargetLabel = operationBlockCount > 1 ? `${operationBlockCount} 个块` : `${blockTitle} 块`;
  const pasteBlockCount = clipboardBlocks?.length ?? 0;
  const clipboardTitle =
    pasteBlockCount > 1
      ? `${pasteBlockCount} 个块`
      : clipboardBlocks?.[0]?.title.trim() || '无标题块';
  const isSingleBlockOperation = operationBlockCount === 1;
  const activeKind = operationBlocks[0]?.kind;
  const handleMoreAction = (action: () => void) => {
    action();
    setIsMoreMenuOpen(false);
  };

  return (
    <div
      className={`slack-canvas-block-operation-toolbar${isMoreMenuOpen ? ' menu-open' : ''}`}
      role="toolbar"
      aria-label={`${operationTargetLabel}操作`}
    >
      <button
        aria-label={operationBlockCount > 1 ? `剪切选中的 ${operationBlockCount} 个块` : `剪切块：${blockTitle}`}
        disabled={!canCut}
        onClick={onCut}
        title={canCut ? '剪切块' : '项目立项模板固定块不能剪切'}
        type="button"
      >
        <Scissors size={14} aria-hidden="true" />
      </button>
      <button
        aria-label={operationBlockCount > 1 ? `复制选中的 ${operationBlockCount} 个块` : `复制块：${blockTitle}`}
        onClick={onCopy}
        title="复制块"
        type="button"
      >
        <Copy size={14} aria-hidden="true" />
      </button>
      <button
        aria-label={pasteBlockCount > 1 ? `粘贴 ${pasteBlockCount} 个块到下方：${blockTitle}` : `粘贴块到下方：${blockTitle}`}
        disabled={!clipboardBlocks}
        onClick={onPaste}
        title={clipboardBlocks ? `粘贴：${clipboardTitle}` : '剪贴板为空'}
        type="button"
      >
        <Clipboard size={14} aria-hidden="true" />
      </button>
      <span className="slack-canvas-block-operation-more">
        <button
          aria-expanded={isMoreMenuOpen}
          aria-label={operationBlockCount > 1 ? `打开选中 ${operationBlockCount} 个块的更多操作` : `打开块更多操作：${blockTitle}`}
          onClick={() => setIsMoreMenuOpen((current) => !current)}
          title="更多块操作"
          type="button"
        >
          <MoreVertical size={14} aria-hidden="true" />
        </button>
        {isMoreMenuOpen ? (
          <div className="slack-canvas-block-operation-menu" role="menu" aria-label={`${operationTargetLabel}更多操作`}>
            <button
              disabled={!isSingleBlockOperation || !canMoveUp}
              onClick={() => handleMoreAction(onMoveUp)}
              role="menuitem"
              title={canMoveUp ? '上移块' : '已经是第一个块'}
              type="button"
            >
              <ArrowUp size={14} aria-hidden="true" />
              上移
            </button>
            <button
              disabled={!isSingleBlockOperation || !canMoveDown}
              onClick={() => handleMoreAction(onMoveDown)}
              role="menuitem"
              title={canMoveDown ? '下移块' : '已经是最后一个块'}
              type="button"
            >
              <ArrowDown size={14} aria-hidden="true" />
              下移
            </button>
            <button
              disabled={!isSingleBlockOperation}
              onClick={() => handleMoreAction(onCopyLink)}
              role="menuitem"
              title={isSingleBlockOperation ? '复制块链接' : '一次只能复制一个块链接'}
              type="button"
            >
              <Link2 size={14} aria-hidden="true" />
              复制块链接
            </button>
            <button
              disabled={!isSingleBlockOperation}
              onClick={() => handleMoreAction(onAddComment)}
              role="menuitem"
              title={isSingleBlockOperation ? '评论此块' : '一次只能评论一个块'}
              type="button"
            >
              <MessageSquareText size={14} aria-hidden="true" />
              评论
            </button>
            <div className="slack-canvas-block-operation-menu-section" aria-label="转类型">
              <span>转类型</span>
              {channelCanvasBlockTransformOptions.map((option) => (
                <button
                  aria-current={activeKind === option.kind ? 'true' : undefined}
                  disabled={operationBlocks.every((block) => block.kind === option.kind)}
                  key={option.kind}
                  onClick={() => handleMoreAction(() => onTransform(option.kind))}
                  role="menuitem"
                  type="button"
                >
                  {getChannelCanvasBlockKindLabel(option.kind)}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </span>
      <button
        aria-label={operationBlockCount > 1 ? `删除选中的 ${operationBlockCount} 个块` : `删除块：${blockTitle}`}
        className="danger"
        disabled={!canDelete}
        onClick={onDelete}
        title={canDelete ? '删除块' : '项目立项模板固定块不能删除'}
        type="button"
      >
        <Trash2 size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
