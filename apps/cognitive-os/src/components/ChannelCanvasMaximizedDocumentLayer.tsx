import type { ClipboardEvent, ReactNode } from 'react';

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
