import { RotateCcw, X } from 'lucide-react';
import type { ChannelCanvasBlock } from '../domain/types';

export function ChannelCanvasDeletedBlockRestoreBar({
  blocks,
  onDismiss,
  onRestore,
}: {
  blocks: ChannelCanvasBlock[];
  onDismiss: () => void;
  onRestore: () => void;
}) {
  const blockCount = blocks.length;
  const deletedBlockTitle = blocks[0]?.title.trim() || '无标题块';
  const deletedLabel = blockCount > 1 ? `${blockCount} 个块` : `“${deletedBlockTitle}”块`;

  return (
    <section className="slack-canvas-deleted-block-restore" aria-label="最近删除的文档块" aria-live="polite">
      <span>已删除 {deletedLabel}</span>
      <div>
        <button onClick={onRestore} type="button">
          <RotateCcw size={14} aria-hidden="true" />
          恢复
        </button>
        <button aria-label="关闭删除恢复提示" className="icon-button" onClick={onDismiss} title="关闭" type="button">
          <X size={14} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
