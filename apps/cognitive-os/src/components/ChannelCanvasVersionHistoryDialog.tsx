import { Fragment } from 'react';
import { History, X } from 'lucide-react';
import { stripChannelCanvasHtmlToText } from './channelCanvasRichTextModel';
import {
  formatChannelCanvasVersionTime,
  getChannelCanvasVersionCompareBlocks,
  getHigherChannelCanvasVersionId,
  type ChannelCanvasVersionDiffPart,
  type ChannelCanvasVersionSnapshot,
} from './channelCanvasVersionModel';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

const renderChannelCanvasVersionDiffParts = (parts: ChannelCanvasVersionDiffPart[]) => {
  if (parts.length === 0) {
    return '空内容';
  }

  return parts.map((part, index) =>
    part.tone === 'unchanged' ? (
      <Fragment key={`${part.tone}-${index}`}>{part.text}</Fragment>
    ) : (
      <span className={`slack-canvas-version-diff slack-canvas-version-diff-${part.tone}`} key={`${part.tone}-${index}`}>
        {part.text}
      </span>
    ),
  );
};

export function ChannelCanvasVersionHistoryDialog({
  activeCanvasCurrentVersion,
  activeCanvasTitle,
  activeCanvasVersions,
  checkedVersionIds,
  compareCanvasVersion,
  selectedCanvasVersion,
  onClose,
  onCompareWithVersion,
  onRestoreVersion,
  onSaveCurrentVersion,
  onSelectVersion,
  onToggleVersionComparison,
}: {
  activeCanvasCurrentVersion?: ChannelCanvasVersionSnapshot;
  activeCanvasTitle: string;
  activeCanvasVersions: ChannelCanvasVersionSnapshot[];
  checkedVersionIds: string[];
  compareCanvasVersion?: ChannelCanvasVersionSnapshot;
  selectedCanvasVersion?: ChannelCanvasVersionSnapshot;
  onClose: () => void;
  onCompareWithVersion: (versionId: string) => void;
  onRestoreVersion: (version: ChannelCanvasVersionSnapshot) => void;
  onSaveCurrentVersion: () => void;
  onSelectVersion: (versionId: string) => void;
  onToggleVersionComparison: (versionId: string) => void;
}) {
  const checkedCanvasVersions = checkedVersionIds
    .map((versionId) => activeCanvasVersions.find((version) => version.id === versionId))
    .filter((version): version is ChannelCanvasVersionSnapshot => Boolean(version))
    .slice(0, 2);

  return (
    <div className="slack-list-confirmation-layer">
      <div
        aria-label={`${activeCanvasTitle} 版本历史`}
        aria-modal="true"
        className="slack-canvas-version-dialog"
        role="dialog"
      >
        <header className="slack-canvas-version-header">
          <div>
            <span className="slack-canvas-version-eyebrow">版本管理</span>
            <h4>{activeCanvasTitle} 版本历史</h4>
            <p>保存当前文档快照后，可查看历史内容、与当前版本对比，并恢复到某个历史版本。</p>
          </div>
          <button aria-label="关闭版本历史" className="slack-list-icon-button" onClick={onClose} type="button">
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="slack-canvas-version-actions">
          <button className="secondary-action compact-action" onClick={onSaveCurrentVersion} type="button">
            <History size={14} aria-hidden="true" />
            保存当前版本
          </button>
          <span>{activeCanvasVersions.length} 个历史版本</span>
        </div>
        {activeCanvasVersions.length === 0 ? (
          <p className="empty-note">暂无历史版本。先保存当前版本，后续修改后即可对比和恢复。</p>
        ) : (
          <div className="slack-canvas-version-layout">
            <nav className="slack-canvas-version-list" aria-label={`${activeCanvasTitle} 历史版本列表`}>
              {[...activeCanvasVersions].reverse().map((version) => {
                const isCheckedForComparison = checkedVersionIds.includes(version.id);
                const isComparisonDisabled = !isCheckedForComparison && checkedVersionIds.length >= 2;
                return (
                  <div
                    className={
                      version.id === selectedCanvasVersion?.id
                        ? 'slack-canvas-version-list-item active'
                        : 'slack-canvas-version-list-item'
                    }
                    key={version.id}
                  >
                    <label className="slack-canvas-version-check">
                      <input
                        aria-label={`选择对比版本：${version.label}`}
                        checked={isCheckedForComparison}
                        disabled={isComparisonDisabled}
                        onChange={() => onToggleVersionComparison(version.id)}
                        type="checkbox"
                      />
                      <span>对比</span>
                    </label>
                    <button aria-label={`查看版本：${version.label}`} onClick={() => onSelectVersion(version.id)} type="button">
                      <strong>{version.label}</strong>
                      <span>{formatChannelCanvasVersionTime(version.createdAt)}</span>
                      <small>{version.blocks.length} 个块</small>
                    </button>
                  </div>
                );
              })}
            </nav>
            <div className="slack-canvas-version-detail">
              {selectedCanvasVersion ? (
                <>
                  <section
                    className="slack-canvas-version-preview"
                    aria-label={`${selectedCanvasVersion.label} 历史版本内容`}
                  >
                    <div className="slack-canvas-version-detail-heading">
                      <div>
                        <span>历史版本</span>
                        <h5>{selectedCanvasVersion.label}</h5>
                      </div>
                      <div className="slack-canvas-version-detail-actions">
                        <button
                          className="ghost-action compact-action"
                          onClick={() => onCompareWithVersion(selectedCanvasVersion.id)}
                          type="button"
                        >
                          对比版本：{selectedCanvasVersion.label}
                        </button>
                        <button
                          className="secondary-action compact-action"
                          onClick={() => onRestoreVersion(selectedCanvasVersion)}
                          type="button"
                        >
                          恢复此版本：{selectedCanvasVersion.label}
                        </button>
                      </div>
                    </div>
                    <p className="slack-canvas-version-title">标题：{formatChannelDocumentTitle(selectedCanvasVersion.title)}</p>
                    <div className="slack-canvas-version-blocks">
                      {selectedCanvasVersion.blocks.map((block, index) => (
                        <article key={`${selectedCanvasVersion.id}-${index}`}>
                          <strong>{block.title.trim() || '无标题块'}</strong>
                          <p>{stripChannelCanvasHtmlToText(block.body) || '空内容'}</p>
                        </article>
                      ))}
                    </div>
                  </section>
                  {checkedCanvasVersions.length === 2 ? (
                    <section
                      aria-label={`${checkedCanvasVersions[0].label} 与${checkedCanvasVersions[1].label} 对比`}
                      className="slack-canvas-version-compare"
                    >
                      {checkedCanvasVersions.map((version) => (
                        <div className="slack-canvas-version-compare-column" key={`${version.id}-checked-compare`}>
                          <h5>{version.label}</h5>
                          <div className="slack-canvas-version-compare-blocks">
                            {getChannelCanvasVersionCompareBlocks(
                              version,
                              version.id === checkedCanvasVersions[0].id ? checkedCanvasVersions[1] : checkedCanvasVersions[0],
                              getHigherChannelCanvasVersionId(checkedCanvasVersions[0], checkedCanvasVersions[1]),
                            ).map((block) => (
                              <article key={block.key}>
                                <strong>{block.title}</strong>
                                <p>{renderChannelCanvasVersionDiffParts(block.bodyParts)}</p>
                              </article>
                            ))}
                          </div>
                        </div>
                      ))}
                    </section>
                  ) : compareCanvasVersion && activeCanvasCurrentVersion ? (
                    <section
                      aria-label={`${compareCanvasVersion.label} 与当前版本对比`}
                      className="slack-canvas-version-compare"
                    >
                      <div className="slack-canvas-version-compare-column">
                        <h5>历史版本</h5>
                        <div className="slack-canvas-version-compare-blocks">
                          {getChannelCanvasVersionCompareBlocks(
                            compareCanvasVersion,
                            activeCanvasCurrentVersion,
                            activeCanvasCurrentVersion.id,
                          ).map((block) => (
                            <article key={block.key}>
                              <strong>{block.title}</strong>
                              <p>{renderChannelCanvasVersionDiffParts(block.bodyParts)}</p>
                            </article>
                          ))}
                        </div>
                      </div>
                      <div className="slack-canvas-version-compare-column">
                        <h5>当前版本</h5>
                        <div className="slack-canvas-version-compare-blocks">
                          {getChannelCanvasVersionCompareBlocks(
                            activeCanvasCurrentVersion,
                            compareCanvasVersion,
                            activeCanvasCurrentVersion.id,
                          ).map((block) => (
                            <article key={block.key}>
                              <strong>{block.title}</strong>
                              <p>{renderChannelCanvasVersionDiffParts(block.bodyParts)}</p>
                            </article>
                          ))}
                        </div>
                      </div>
                    </section>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
