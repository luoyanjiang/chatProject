import { ListTree, X } from 'lucide-react';
import type { ChannelCanvasDocumentOutlineItem } from './channelCanvasDocumentOutlineModel';

export function ChannelCanvasDocumentOutlineMenu({
  activeBlockId,
  isOpen,
  items,
  onClose,
  onSelectItem,
  onToggle,
}: {
  activeBlockId?: string;
  isOpen: boolean;
  items: ChannelCanvasDocumentOutlineItem[];
  onClose: () => void;
  onSelectItem: (blockId: string) => void;
  onToggle: () => void;
}) {
  if (items.length <= 1) {
    return null;
  }

  return (
    <span className="slack-canvas-action-shell">
      <button
        aria-expanded={isOpen}
        aria-label={isOpen ? '关闭文档目录' : '打开文档目录'}
        className={isOpen ? 'active' : undefined}
        onClick={onToggle}
        title="文档目录"
        type="button"
      >
        <ListTree size={15} aria-hidden="true" />
        目录
      </button>
      {isOpen ? (
        <div className="slack-canvas-popover slack-canvas-outline-popover" role="menu" aria-label="文档目录">
          <div className="slack-canvas-popover-heading">
            <strong>文档目录</strong>
            <button aria-label="关闭文档目录" onClick={onClose} type="button">
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <div className="slack-canvas-outline-list">
            {items.map((item) => (
              <button
                aria-current={activeBlockId === item.blockId ? 'true' : undefined}
                key={item.blockId}
                onClick={() => onSelectItem(item.blockId)}
                role="menuitem"
                type="button"
              >
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {item.kindLabel} · 第 {item.position} 块
                  </small>
                </span>
                {item.sourceCount > 0 ? <em>{item.sourceCount} 来源</em> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </span>
  );
}
