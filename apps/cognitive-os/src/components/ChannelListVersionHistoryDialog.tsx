import { History, X } from 'lucide-react';
import type { ChannelListVersionSnapshot } from './channelListVersionModel';
import { formatChannelListVersionTime } from './channelListVersionModel';

export function ChannelListVersionHistoryDialog({
  activeListTitle,
  currentRowCount,
  selectedVersion,
  versions,
  onClose,
  onRestoreVersion,
  onSaveCurrentVersion,
  onSelectVersion,
}: {
  activeListTitle: string;
  currentRowCount: number;
  selectedVersion?: ChannelListVersionSnapshot;
  versions: ChannelListVersionSnapshot[];
  onClose: () => void;
  onRestoreVersion: (version: ChannelListVersionSnapshot) => void;
  onSaveCurrentVersion: () => void;
  onSelectVersion: (versionId: string) => void;
}) {
  return (
    <div className="slack-list-confirmation-layer">
      <div aria-label={`${activeListTitle} 版本历史`} aria-modal="true" className="slack-canvas-version-dialog" role="dialog">
        <header className="slack-canvas-version-header">
          <div>
            <span className="slack-canvas-version-eyebrow">版本管理</span>
            <h4>{activeListTitle} 版本历史</h4>
            <p>保存字段和行内容快照，后续可回看并恢复到历史版本。</p>
          </div>
          <button aria-label="关闭 List 版本历史" className="slack-list-icon-button" onClick={onClose} type="button">
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="slack-canvas-version-actions">
          <button className="secondary-action compact-action" onClick={onSaveCurrentVersion} type="button">
            <History size={14} aria-hidden="true" />
            保存当前版本
          </button>
          <span>{currentRowCount} 行 · {versions.length} 个历史版本</span>
        </div>
        {versions.length === 0 ? (
          <p className="empty-note">暂无历史版本。先保存当前版本，后续才能恢复。</p>
        ) : (
          <div className="slack-canvas-version-layout list-version-layout">
            <nav className="slack-canvas-version-list" aria-label={`${activeListTitle} 历史版本列表`}>
              {[...versions].reverse().map((version) => (
                <div
                  className={
                    version.id === selectedVersion?.id
                      ? 'slack-canvas-version-list-item active'
                      : 'slack-canvas-version-list-item'
                  }
                  key={version.id}
                >
                  <button aria-label={`查看版本：${version.label}`} onClick={() => onSelectVersion(version.id)} type="button">
                    <strong>{version.label}</strong>
                    <span>{formatChannelListVersionTime(version.createdAt)}</span>
                    <small>{version.rows.length} 行 · {version.fields.length} 列</small>
                  </button>
                </div>
              ))}
            </nav>
            <div className="slack-canvas-version-detail">
              {selectedVersion ? (
                <section className="slack-canvas-version-preview" aria-label={`${selectedVersion.label} 历史版本内容`}>
                  <div className="slack-canvas-version-detail-heading">
                    <div>
                      <span>历史版本</span>
                      <h5>{selectedVersion.label}</h5>
                    </div>
                    <div className="slack-canvas-version-detail-actions">
                      <button
                        className="secondary-action compact-action"
                        onClick={() => onRestoreVersion(selectedVersion)}
                        type="button"
                      >
                        恢复此版本
                      </button>
                    </div>
                  </div>
                  <p className="slack-canvas-version-title">标题：{selectedVersion.title}</p>
                  <div className="slack-list-version-field-summary">
                    {selectedVersion.fields.map((field) => (
                      <span key={field.id}>{field.label}</span>
                    ))}
                  </div>
                  <div className="slack-list-version-row-preview">
                    {selectedVersion.rows.slice(0, 8).map((row, index) => (
                      <article key={`${selectedVersion.id}-${index}`}>
                        <strong>{row.title || '无标题项目'}</strong>
                        <span>{row.status}</span>
                      </article>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
