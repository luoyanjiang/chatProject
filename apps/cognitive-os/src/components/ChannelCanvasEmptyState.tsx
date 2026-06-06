import { Plus } from 'lucide-react';

export function ChannelCanvasEmptyState({ onCreateDocument }: { onCreateDocument: () => void }) {
  return (
    <div className="slack-canvas-empty">
      <p className="empty-note">当前频道还没有文档。后续可从模板、讨论或决策创建。</p>
      <button className="secondary-action compact-action" onClick={onCreateDocument} type="button">
        <Plus size={14} aria-hidden="true" />
        新建文档
      </button>
    </div>
  );
}
