import { useMemo, useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronRight, FileText, FolderClosed, FolderOpen } from 'lucide-react';
import type { ChannelCanvas } from '../domain/types';
import { buildChannelCanvasDirectoryTree, type ChannelCanvasDirectoryNode } from './channelCanvasDirectoryModel';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

export function ChannelCanvasDocumentDirectory({
  activeCanvasId,
  canvases,
  onRenameCanvas,
  onRenameDirectorySegment,
  onSelectCanvas,
}: {
  activeCanvasId?: string;
  canvases: ChannelCanvas[];
  onRenameCanvas: (canvasId: string, title: string) => void;
  onRenameDirectorySegment: (path: string[], title: string) => void;
  onSelectCanvas: (canvasId?: string) => void;
}) {
  const [collapsedFolderKeys, setCollapsedFolderKeys] = useState<string[]>([]);
  const [editingFolderKey, setEditingFolderKey] = useState<string | null>(null);
  const [editingCanvasId, setEditingCanvasId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const directoryTree = useMemo(() => buildChannelCanvasDirectoryTree(canvases), [canvases]);

  const toggleFolder = (folderKey: string) => {
    setCollapsedFolderKeys((current) =>
      current.includes(folderKey) ? current.filter((key) => key !== folderKey) : [...current, folderKey],
    );
  };

  const renderFolder = (node: ChannelCanvasDirectoryNode, depth: number) => {
    const isCollapsed = collapsedFolderKeys.includes(node.key);
    const isEditingFolder = editingFolderKey === node.key;

    return (
      <li className="slack-canvas-directory-node" key={node.key}>
        <div className="slack-canvas-directory-row" style={{ '--depth': `${depth}` } as CSSProperties}>
          <button
            aria-label={isCollapsed ? `展开目录：${node.label}` : `折叠目录：${node.label}`}
            className="slack-canvas-directory-toggle"
            onClick={() => toggleFolder(node.key)}
            type="button"
          >
            {isCollapsed ? <ChevronRight size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
          </button>
          <span className="slack-canvas-directory-icon" aria-hidden="true">
            {isCollapsed ? <FolderClosed size={14} /> : <FolderOpen size={14} />}
          </span>
          {isEditingFolder ? (
            <input
              aria-label={`重命名目录：${node.label}`}
              autoFocus
              className="slack-canvas-directory-rename-input"
              onBlur={() => {
                const nextTitle = editingValue.trim();
                if (nextTitle && nextTitle !== node.label) {
                  onRenameDirectorySegment(node.path, nextTitle);
                }
                setEditingFolderKey(null);
                setEditingValue('');
              }}
              onChange={(event) => setEditingValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                }
                if (event.key === 'Escape') {
                  setEditingFolderKey(null);
                  setEditingValue('');
                }
              }}
              value={editingValue}
            />
          ) : (
            <button
              className="slack-canvas-directory-label"
              onDoubleClick={() => {
                setEditingFolderKey(node.key);
                setEditingValue(node.label);
              }}
              type="button"
            >
              {node.label}
            </button>
          )}
        </div>
        {!isCollapsed && (
          <ul className="slack-canvas-directory-children">
            {[...node.children.values()]
              .sort((left, right) => left.label.localeCompare(right.label, 'zh-Hans-CN'))
              .map((child) => renderFolder(child, depth + 1))}
            {node.documents
              .slice()
              .sort((left, right) => formatChannelDocumentTitle(left.title).localeCompare(formatChannelDocumentTitle(right.title)))
              .map((canvas) => {
                const documentTitle = formatChannelDocumentTitle(canvas.title);
                const isEditingDocument = editingCanvasId === canvas.id;

                return (
                  <li className="slack-canvas-directory-node" key={canvas.id}>
                    <div className="slack-canvas-directory-row" style={{ '--depth': `${depth + 1}` } as CSSProperties}>
                      <span className="slack-canvas-directory-toggle spacer" aria-hidden="true" />
                      <span className="slack-canvas-directory-icon" aria-hidden="true">
                        <FileText size={14} />
                      </span>
                      {isEditingDocument ? (
                        <input
                          aria-label={`重命名文档：${documentTitle}`}
                          autoFocus
                          className="slack-canvas-directory-rename-input"
                          onBlur={() => {
                            const nextTitle = editingValue.trim();
                            if (nextTitle && nextTitle !== documentTitle) {
                              onRenameCanvas(canvas.id, nextTitle);
                            }
                            setEditingCanvasId(null);
                            setEditingValue('');
                          }}
                          onChange={(event) => setEditingValue(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.currentTarget.blur();
                            }
                            if (event.key === 'Escape') {
                              setEditingCanvasId(null);
                              setEditingValue('');
                            }
                          }}
                          value={editingValue}
                        />
                      ) : (
                        <button
                          className={canvas.id === activeCanvasId ? 'slack-canvas-directory-label active' : 'slack-canvas-directory-label'}
                          onClick={() => onSelectCanvas(canvas.id)}
                          onDoubleClick={() => {
                            setEditingCanvasId(canvas.id);
                            setEditingValue(documentTitle);
                          }}
                          type="button"
                        >
                          {documentTitle}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        )}
      </li>
    );
  };

  return (
    <nav className="slack-canvas-directory" aria-label="频道文档目录">
      <div className="slack-canvas-directory-heading">
        <FileText size={15} aria-hidden="true" />
        <strong>本频道目录</strong>
      </div>
      <div className="slack-canvas-directory-scroll">
        <ul className="slack-canvas-directory-tree">
          {Array.from(directoryTree.children.values()).map((node) => renderFolder(node, 0))}
        </ul>
      </div>
    </nav>
  );
}
