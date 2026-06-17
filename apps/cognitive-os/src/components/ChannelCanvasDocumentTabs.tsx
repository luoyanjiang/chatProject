import { FileText, X } from 'lucide-react';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

export function ChannelCanvasDocumentTabs({
  activeCanvasId,
  blocksByCanvasId,
  canvases,
  openCanvasIds,
  onCloseCanvas,
  onSelectCanvas,
}: {
  activeCanvasId?: string;
  blocksByCanvasId: Map<string, ChannelCanvasBlock[]>;
  canvases: ChannelCanvas[];
  openCanvasIds: string[];
  onCloseCanvas: (canvasId: string) => void;
  onSelectCanvas: (canvasId: string) => void;
}) {
  const openCanvases = openCanvasIds
    .map((canvasId) => canvases.find((canvas) => canvas.id === canvasId))
    .filter((canvas): canvas is ChannelCanvas => Boolean(canvas));

  return (
    <div className="slack-canvas-tabs" role="tablist" aria-label="频道文档">
      {openCanvases.map((canvas) => {
        const blocks = blocksByCanvasId.get(canvas.id) ?? [];
        const documentTitle = formatChannelDocumentTitle(canvas.title);

        return (
          <div
            aria-label={documentTitle}
            aria-selected={canvas.id === activeCanvasId}
            className={canvas.id === activeCanvasId ? 'active' : undefined}
            key={canvas.id}
            onClick={() => onSelectCanvas(canvas.id)}
            role="tab"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelectCanvas(canvas.id);
              }
            }}
          >
            <FileText size={14} aria-hidden="true" />
            <span>{documentTitle}</span>
            <strong>{blocks.length}</strong>
            <span className="slack-artifact-tab-close-shell">
              <button
                aria-label={`关闭文档：${documentTitle}`}
                className="slack-artifact-tab-close"
                onClick={(event) => {
                  event.stopPropagation();
                  onCloseCanvas(canvas.id);
                }}
                type="button"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}
