import { useState } from 'react';
import { ExternalLink, FileText, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import type { ChannelCanvas, ChannelCanvasBlock } from '../domain/types';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

export function ChannelCanvasDocumentTabs({
  activeCanvasId,
  blocksByCanvasId,
  canvases,
  isDirectoryOpen,
  openCanvasIds,
  onCloseCanvas,
  onOpenCanvasInNewPage,
  onReorderCanvasTabs,
  onSelectCanvas,
  onToggleDirectory,
}: {
  activeCanvasId?: string;
  blocksByCanvasId: Map<string, ChannelCanvasBlock[]>;
  canvases: ChannelCanvas[];
  isDirectoryOpen: boolean;
  openCanvasIds: string[];
  onCloseCanvas: (canvasId: string) => void;
  onOpenCanvasInNewPage: (canvasId: string) => void;
  onReorderCanvasTabs: (sourceCanvasId: string, targetCanvasId: string) => void;
  onSelectCanvas: (canvasId: string) => void;
  onToggleDirectory: () => void;
}) {
  const [draggedCanvasId, setDraggedCanvasId] = useState<string | null>(null);
  const [dropTargetCanvasId, setDropTargetCanvasId] = useState<string | null>(null);
  const openCanvases = openCanvasIds
    .map((canvasId) => canvases.find((canvas) => canvas.id === canvasId))
    .filter((canvas): canvas is ChannelCanvas => Boolean(canvas));

  return (
    <div className="slack-canvas-tabs-shell">
      <button
        aria-label={isDirectoryOpen ? '隐藏目录' : '显示目录'}
        aria-pressed={isDirectoryOpen}
        className={`slack-artifact-directory-toggle${isDirectoryOpen ? ' active' : ''}`}
        onClick={onToggleDirectory}
        title={isDirectoryOpen ? '隐藏目录' : '显示目录'}
        type="button"
      >
        {isDirectoryOpen ? <PanelLeftClose size={14} aria-hidden="true" /> : <PanelLeftOpen size={14} aria-hidden="true" />}
        <span>目录</span>
      </button>
      <div className="slack-canvas-tabs" role="tablist" aria-label="频道文档">
        {openCanvases.map((canvas) => {
          const blocks = blocksByCanvasId.get(canvas.id) ?? [];
          const documentTitle = formatChannelDocumentTitle(canvas.title);
          const isActive = canvas.id === activeCanvasId;
          const isDropTarget = dropTargetCanvasId === canvas.id && draggedCanvasId !== canvas.id;

          return (
            <div className={`slack-artifact-tab-chip${isActive ? ' active' : ''}${isDropTarget ? ' drag-target' : ''}`} key={canvas.id}>
              <button
                aria-label={documentTitle}
                aria-selected={isActive}
                className="slack-artifact-tab-button"
                draggable
                onClick={() => onSelectCanvas(canvas.id)}
                onDragEnd={() => {
                  setDraggedCanvasId(null);
                  setDropTargetCanvasId(null);
                }}
                onDragOver={(event) => {
                  if (!draggedCanvasId || draggedCanvasId === canvas.id) {
                    return;
                  }

                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  setDropTargetCanvasId(canvas.id);
                }}
                onDragStart={(event) => {
                  setDraggedCanvasId(canvas.id);
                  setDropTargetCanvasId(canvas.id);
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', canvas.id);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const sourceCanvasId = event.dataTransfer.getData('text/plain') || draggedCanvasId;
                  if (sourceCanvasId && sourceCanvasId !== canvas.id) {
                    onReorderCanvasTabs(sourceCanvasId, canvas.id);
                  }
                  setDraggedCanvasId(null);
                  setDropTargetCanvasId(null);
                }}
                role="tab"
                title="拖拽调整标签页顺序"
                type="button"
              >
                <FileText size={14} aria-hidden="true" />
                <span className="slack-artifact-tab-title">{documentTitle}</span>
                <strong className="slack-artifact-tab-count">{blocks.length}</strong>
              </button>
              <span className="slack-artifact-tab-actions">
                <button
                  aria-label={`在新页面打开文档：${documentTitle}`}
                  className="slack-artifact-tab-action"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpenCanvasInNewPage(canvas.id);
                  }}
                  title="在新页面打开"
                  type="button"
                >
                  <ExternalLink size={12} aria-hidden="true" />
                </button>
                <button
                  aria-label={`关闭文档：${documentTitle}`}
                  className="slack-artifact-tab-action close"
                  onClick={(event) => {
                    event.stopPropagation();
                    onCloseCanvas(canvas.id);
                  }}
                  title="关闭"
                  type="button"
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
