import { Copy, FileText, History, MoreVertical, PanelTop, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { ChannelCanvasExportFormat } from './channelCanvasExportModel';

export function ChannelCanvasDocumentToolbar({
  isDocumentMenuOpen,
  onCopyDocument,
  onCreateDocument,
  onExportDocument,
  onMaximizeDocument,
  onOpenVersionHistory,
  onRequestDeleteDocument,
  onSaveCurrentVersion,
  onToggleDocumentMenu,
}: {
  isDocumentMenuOpen: boolean;
  onCopyDocument: () => void;
  onCreateDocument: () => void;
  onExportDocument: (format: ChannelCanvasExportFormat) => void;
  onMaximizeDocument: () => void;
  onOpenVersionHistory: () => void;
  onRequestDeleteDocument: () => void;
  onSaveCurrentVersion: () => void;
  onToggleDocumentMenu: () => void;
}) {
  return (
    <div className="slack-canvas-toolbar">
      <button className="secondary-action compact-action" onClick={onCreateDocument} type="button">
        <Plus size={14} aria-hidden="true" />
        新建文档
      </button>
      <button className="ghost-action compact-action" type="button">
        打开目录
      </button>
      <button className="secondary-action compact-action" onClick={onMaximizeDocument} type="button">
        最大化文档
      </button>
      <div className="slack-canvas-document-menu-shell">
        <button
          aria-expanded={isDocumentMenuOpen}
          aria-label="文档更多操作"
          className="slack-list-icon-button"
          onClick={onToggleDocumentMenu}
          type="button"
        >
          <MoreVertical size={15} aria-hidden="true" />
        </button>
        {isDocumentMenuOpen && (
          <div aria-label="文档更多操作菜单" className="slack-list-column-menu slack-canvas-document-menu" role="menu">
            <button onClick={() => onExportDocument('word')} role="menuitem" type="button">
              <FileText size={14} aria-hidden="true" />
              导出为 Word
            </button>
            <button onClick={() => onExportDocument('pdf')} role="menuitem" type="button">
              <FileText size={14} aria-hidden="true" />
              导出为 PDF
            </button>
            <button onClick={() => onExportDocument('image')} role="menuitem" type="button">
              <PanelTop size={14} aria-hidden="true" />
              导出为图片
            </button>
            <span className="slack-canvas-document-menu-separator" aria-hidden="true" />
            <button onClick={onSaveCurrentVersion} role="menuitem" type="button">
              <History size={14} aria-hidden="true" />
              保存当前版本
            </button>
            <button onClick={onOpenVersionHistory} role="menuitem" type="button">
              <RotateCcw size={14} aria-hidden="true" />
              版本历史
            </button>
            <span className="slack-canvas-document-menu-separator" aria-hidden="true" />
            <button onClick={onCopyDocument} role="menuitem" type="button">
              <Copy size={14} aria-hidden="true" />
              复制文档
            </button>
            <button className="danger" onClick={onRequestDeleteDocument} role="menuitem" type="button">
              <Trash2 size={14} aria-hidden="true" />
              删除文档
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
