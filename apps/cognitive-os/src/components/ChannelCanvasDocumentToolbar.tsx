import {
  Copy,
  FileText,
  FolderInput,
  History,
  LayoutTemplate,
  MoreVertical,
  PanelTop,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  channelCanvasTemplates,
  type ChannelCanvasTemplate,
  type ChannelCanvasTemplateId,
} from '../domain/channelCanvasTemplates';
import type { ChannelCanvasExportFormat } from './channelCanvasExportModel';

export function ChannelCanvasDocumentToolbar({
  isDocumentMenuOpen,
  isTemplateMenuOpen,
  onCopyDocument,
  onCreateDocument,
  onCreateDocumentFromTemplate,
  onExportDocument,
  onMaximizeDocument,
  onOpenDirectoryManager,
  onOpenPermissions,
  onOpenVersionHistory,
  onRequestDeleteDocument,
  onSaveCurrentVersion,
  onToggleDocumentMenu,
  onToggleTemplateMenu,
  templates = channelCanvasTemplates,
}: {
  isDocumentMenuOpen: boolean;
  isTemplateMenuOpen: boolean;
  onCopyDocument: () => void;
  onCreateDocument: () => void;
  onCreateDocumentFromTemplate: (templateId: ChannelCanvasTemplateId) => void;
  onExportDocument: (format: ChannelCanvasExportFormat) => void;
  onMaximizeDocument: () => void;
  onOpenDirectoryManager: () => void;
  onOpenPermissions: () => void;
  onOpenVersionHistory: () => void;
  onRequestDeleteDocument: () => void;
  onSaveCurrentVersion: () => void;
  onToggleDocumentMenu: () => void;
  onToggleTemplateMenu: () => void;
  templates?: readonly ChannelCanvasTemplate[];
}) {
  return (
    <div className="slack-canvas-toolbar">
      <button className="secondary-action compact-action" onClick={onCreateDocument} type="button">
        <Plus size={14} aria-hidden="true" />
        新建文档
      </button>
      <div className="slack-canvas-template-menu-shell">
        <button
          aria-expanded={isTemplateMenuOpen}
          className="secondary-action compact-action"
          onClick={onToggleTemplateMenu}
          type="button"
        >
          <LayoutTemplate size={14} aria-hidden="true" />
          模板
        </button>
        {isTemplateMenuOpen && (
          <div className="slack-canvas-popover slack-canvas-template-popover" role="dialog" aria-label="文档模板中心">
            <div className="slack-canvas-popover-heading">
              <strong>文档模板</strong>
              <button aria-label="关闭模板中心" onClick={onToggleTemplateMenu} type="button">
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="slack-canvas-template-list">
              {templates.map((template) => (
                <button
                  aria-label={`使用模板：${template.title}`}
                  key={template.id}
                  onClick={() => onCreateDocumentFromTemplate(template.id)}
                  type="button"
                >
                  <span>
                    <strong>{template.title}</strong>
                    <small>{template.description}</small>
                  </span>
                  <em>{template.blocks.length} 块</em>
                </button>
              ))}
            </div>
            <p>模板只初始化当前频道文档，权限、导出和后续治理仍沿用频道 Canvas 设置。</p>
          </div>
        )}
      </div>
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
            <button onClick={() => onExportDocument('docx')} role="menuitem" type="button">
              <FileText size={14} aria-hidden="true" />
              导出为 DOCX
            </button>
            <button onClick={() => onExportDocument('markdown')} role="menuitem" type="button">
              <FileText size={14} aria-hidden="true" />
              导出为 Markdown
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
            <button onClick={onOpenPermissions} role="menuitem" type="button">
              <ShieldCheck size={14} aria-hidden="true" />
              权限设置
            </button>
            <button onClick={onOpenDirectoryManager} role="menuitem" type="button">
              <FolderInput size={14} aria-hidden="true" />
              整理目录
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
