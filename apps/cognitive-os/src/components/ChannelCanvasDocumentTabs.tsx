import { FileText } from 'lucide-react';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

export function ChannelCanvasDocumentTabs({
  activeCanvasId,
  blocksByCanvasId,
  canvases,
  onSelectCanvas,
}: {
  activeCanvasId?: string;
  blocksByCanvasId: Map<string, ChannelCanvasBlock[]>;
  canvases: ChannelCanvas[];
  onSelectCanvas: (canvasId: string) => void;
}) {
  return (
    <div className="slack-canvas-tabs" role="tablist" aria-label="频道文档">
      {canvases.map((canvas) => {
        const blocks = blocksByCanvasId.get(canvas.id) ?? [];
        const documentTitle = formatChannelDocumentTitle(canvas.title);

        return (
          <button
            aria-label={documentTitle}
            aria-selected={canvas.id === activeCanvasId}
            className={canvas.id === activeCanvasId ? 'active' : undefined}
            key={canvas.id}
            onClick={() => onSelectCanvas(canvas.id)}
            role="tab"
            type="button"
          >
            <FileText size={14} aria-hidden="true" />
            <span>{documentTitle}</span>
            <strong>{blocks.length}</strong>
          </button>
        );
      })}
    </div>
  );
}
