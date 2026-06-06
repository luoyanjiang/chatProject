import type { ClipboardEvent, ReactNode } from 'react';
import { Plus } from 'lucide-react';
import type { ChannelCanvas } from '../domain/types';
import { Badge } from './commonUi';
import { normalizeChannelDocumentTitle } from './channelWorkArtifactModel';

const channelCanvasPurposeLabel: Record<ChannelCanvas['purpose'], string> = {
  custom: '自定义文档',
  idea_validation: 'Idea 验证',
  opportunity_discovery: '机会发现',
  post_launch_review: '复盘学习',
  project_handoff: '立项交接',
};

export function ChannelCanvasDocumentHeader({
  blockCount,
  canvas,
  showPurpose = true,
  showUpdatedAt = true,
  title,
  useCanvasStatusTone = true,
  onChangeTitle,
}: {
  blockCount: number;
  canvas: ChannelCanvas;
  showPurpose?: boolean;
  showUpdatedAt?: boolean;
  title: string;
  useCanvasStatusTone?: boolean;
  onChangeTitle: (title: string) => void;
}) {
  const saveTone = useCanvasStatusTone && canvas.status !== 'active' ? 'neutral' : 'positive';

  return (
    <header className="slack-canvas-document-header">
      <span className="slack-canvas-document-icon" aria-hidden="true">文</span>
      {showPurpose ? <span>{channelCanvasPurposeLabel[canvas.purpose]}</span> : null}
      <h3 aria-label={title}>
        <input
          aria-label="文档标题"
          className="slack-canvas-title-input"
          onChange={(event) => onChangeTitle(event.target.value)}
          value={normalizeChannelDocumentTitle(canvas.title)}
        />
      </h3>
      <div className="slack-canvas-meta">
        <Badge tone={saveTone}>自动保存</Badge>
        <span>{blockCount} 个内容块</span>
        {showUpdatedAt ? <span>更新于 {canvas.updatedAt.slice(0, 10)}</span> : null}
      </div>
    </header>
  );
}

export function ChannelCanvasDocumentArticle({
  blockCount,
  canvas,
  children,
  sourceRefs,
  title,
  onChangeTitle,
  onPaste,
}: {
  blockCount: number;
  canvas: ChannelCanvas;
  children: ReactNode;
  sourceRefs: string[];
  title: string;
  onChangeTitle: (title: string) => void;
  onPaste: (event: ClipboardEvent<HTMLElement>) => void;
}) {
  return (
    <article className="slack-canvas-document wide" aria-label={`${title} 文档`} onPaste={onPaste}>
      <ChannelCanvasDocumentHeader
        blockCount={blockCount}
        canvas={canvas}
        title={title}
        onChangeTitle={onChangeTitle}
      />

      <div className="artifact-ref-row" aria-label={`${title} 来源`}>
        {sourceRefs.slice(0, 5).map((ref) => (
          <span key={ref}>{ref}</span>
        ))}
      </div>

      {children}
    </article>
  );
}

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

export function ChannelCanvasMaximizedDocumentLayer({
  children,
  title,
  onClose,
  onPaste,
}: {
  children: ReactNode;
  title: string;
  onClose: () => void;
  onPaste: (event: ClipboardEvent<HTMLElement>) => void;
}) {
  return (
    <div className="slack-canvas-maximized-layer" role="region" aria-label="文档最大化">
      <div className="slack-canvas-maximized-topbar">
        <button className="ghost-action compact-action" onClick={onClose} type="button">
          退出最大化
        </button>
        <div>
          <strong>{title}</strong>
          <span>频道文档 · 自动保存</span>
        </div>
      </div>
      <article className="slack-canvas-document maximized" aria-label={`${title} 最大化编辑`} onPaste={onPaste}>
        {children}
      </article>
    </div>
  );
}
