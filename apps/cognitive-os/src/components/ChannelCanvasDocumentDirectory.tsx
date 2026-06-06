import { FileText } from 'lucide-react';
import type { ChannelCanvas } from '../domain/types';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

export function ChannelCanvasDocumentDirectory({
  activeCanvasId,
  canvases,
  onSelectCanvas,
}: {
  activeCanvasId?: string;
  canvases: ChannelCanvas[];
  onSelectCanvas: (canvasId?: string) => void;
}) {
  const firstCanvasId = canvases[0]?.id;

  return (
    <nav className="slack-canvas-directory" aria-label="频道文档目录">
      <div className="slack-canvas-directory-heading">
        <FileText size={15} aria-hidden="true" />
        <strong>本频道目录</strong>
      </div>
      <div className="slack-canvas-directory-group">
        <span>讨论群文档</span>
        <button className={activeCanvasId === firstCanvasId ? 'active' : undefined} onClick={() => onSelectCanvas(firstCanvasId)} type="button">
          预算审批叙事
        </button>
      </div>
      <div className="slack-canvas-directory-group">
        <span>频道文档</span>
        {canvases.map((canvas) => {
          const documentTitle = formatChannelDocumentTitle(canvas.title);

          return (
            <button
              className={canvas.id === activeCanvasId ? 'active' : undefined}
              key={canvas.id}
              onClick={() => onSelectCanvas(canvas.id)}
              type="button"
            >
              {documentTitle}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
