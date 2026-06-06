import { Clipboard, Copy, Scissors, Trash2 } from 'lucide-react';
import type { ChannelCanvasBlock } from '../domain/types';

export function ChannelCanvasBlockOperationToolbar({
  blockTitle,
  clipboardBlocks,
  operationBlocks,
  onCopy,
  onCut,
  onDelete,
  onPaste,
}: {
  blockTitle: string;
  clipboardBlocks?: ChannelCanvasBlock[];
  operationBlocks: ChannelCanvasBlock[];
  onCopy: () => void;
  onCut: () => void;
  onDelete: () => void;
  onPaste: () => void;
}) {
  const operationBlockCount = operationBlocks.length;
  const operationTargetLabel = operationBlockCount > 1 ? `${operationBlockCount} 个块` : `${blockTitle} 块`;
  const pasteBlockCount = clipboardBlocks?.length ?? 0;
  const clipboardTitle =
    pasteBlockCount > 1
      ? `${pasteBlockCount} 个块`
      : clipboardBlocks?.[0]?.title.trim() || '无标题块';

  return (
    <div className="slack-canvas-block-operation-toolbar" role="toolbar" aria-label={`${operationTargetLabel}操作`}>
      <button
        aria-label={operationBlockCount > 1 ? `剪切选中的 ${operationBlockCount} 个块` : `剪切块：${blockTitle}`}
        onClick={onCut}
        title="剪切块"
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
      <button
        aria-label={operationBlockCount > 1 ? `删除选中的 ${operationBlockCount} 个块` : `删除块：${blockTitle}`}
        className="danger"
        onClick={onDelete}
        title="删除块"
        type="button"
      >
        <Trash2 size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
