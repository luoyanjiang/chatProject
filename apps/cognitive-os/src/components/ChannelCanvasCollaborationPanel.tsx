import { Fragment, useEffect, type ReactNode } from 'react';
import { History, X } from 'lucide-react';
import {
  channelCanvasCollaborationTabLabels,
  shouldCloseChannelCanvasCollaborationPanelOnEscape,
  type ChannelCanvasCollaborationPanelBadges,
  type ChannelCanvasCollaborationTab,
} from './channelCanvasCollaborationPanelModel';
import {
  formatChannelCanvasVersionTime,
  getChannelCanvasVersionCompareBlocks,
  type ChannelCanvasVersionDiffPart,
  type ChannelCanvasVersionSnapshot,
} from './channelCanvasVersionModel';
import { formatChannelDocumentTitle } from './channelWorkArtifactModel';

const collaborationTabOrder: ChannelCanvasCollaborationTab[] = ['comments', 'evidence', 'versions', 'agent'];

/**
 * 文档右侧协作栏容器：评论 / 证据 / 版本 / Agent 四 tab 互斥单开（宽度 ≤330px，样式见
 * `.slack-canvas-collaboration-panel`）。互斥状态由 `channelCanvasCollaborationPanelModel` reducer 驱动，
 * 容器只负责挂载点：header + tablist + 当前 tab 内容；Esc（焦点不在输入框/contentEditable 时）收起整栏。
 */
export function ChannelCanvasCollaborationPanel({
  activeTab,
  badges,
  children,
  onClose,
  onSelectTab,
}: {
  activeTab: ChannelCanvasCollaborationTab;
  badges: ChannelCanvasCollaborationPanelBadges;
  children: ReactNode;
  onClose: () => void;
  onSelectTab: (tab: ChannelCanvasCollaborationTab) => void;
}) {
  useEffect(() => {
    if (typeof document === 'undefined') {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }
      if (!shouldCloseChannelCanvasCollaborationPanelOnEscape(event.target)) {
        return;
      }

      onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <aside aria-label="文档协作栏" className="slack-canvas-collaboration-panel">
      <div className="slack-floating-panel-header">
        <div>
          <span>文档协作栏</span>
          <strong>{channelCanvasCollaborationTabLabels[activeTab]}</strong>
        </div>
        <button
          aria-label="收起文档协作栏"
          className="icon-button"
          onClick={onClose}
          title="收起文档协作栏"
          type="button"
        >
          <X size={15} aria-hidden="true" />
        </button>
      </div>
      <div aria-label="文档协作栏模式" className="slack-canvas-side-panel-tabs" role="tablist">
        {collaborationTabOrder.map((tab) => (
          <button
            aria-selected={activeTab === tab}
            className={activeTab === tab ? 'active' : undefined}
            key={tab}
            onClick={() => onSelectTab(tab)}
            role="tab"
            type="button"
          >
            {channelCanvasCollaborationTabLabels[tab]}
            {tab === 'agent' ? null : <span>{badges[tab]}</span>}
          </button>
        ))}
      </div>
      <div className="slack-canvas-side-panel-body">{children}</div>
    </aside>
  );
}

const renderCollaborationVersionDiffParts = (parts: ChannelCanvasVersionDiffPart[]) => {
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

/**
 * 右栏「版本」tab：版本列表 + 选中版本相对当前版本的逐块 diff + 恢复；
 * 两个历史版本的并排全宽对比保留在版本历史对话框（「在对话框中对比」次级入口）。
 */
export function ChannelCanvasCollaborationVersionsPanel({
  activeCanvasTitle,
  currentVersion,
  selectedVersion,
  versions,
  onOpenVersionHistoryDialog,
  onRestoreVersion,
  onSaveCurrentVersion,
  onSelectVersion,
}: {
  activeCanvasTitle: string;
  currentVersion?: ChannelCanvasVersionSnapshot;
  selectedVersion?: ChannelCanvasVersionSnapshot;
  versions: ChannelCanvasVersionSnapshot[];
  onOpenVersionHistoryDialog: () => void;
  onRestoreVersion: (version: ChannelCanvasVersionSnapshot) => void;
  onSaveCurrentVersion: () => void;
  onSelectVersion: (versionId: string) => void;
}) {
  return (
    <section
      aria-label={`${activeCanvasTitle} 版本历史`}
      className="slack-canvas-collaboration-versions"
      role="region"
    >
      <div className="slack-canvas-version-actions">
        <button className="secondary-action compact-action" onClick={onSaveCurrentVersion} type="button">
          <History size={14} aria-hidden="true" />
          保存当前版本
        </button>
        <span>{versions.length} 个历史版本</span>
      </div>
      {versions.length === 0 ? (
        <p className="empty-note">暂无历史版本。先保存当前版本，后续修改后即可对比和恢复。</p>
      ) : (
        <>
          <nav aria-label={`${activeCanvasTitle} 历史版本列表`} className="slack-canvas-collaboration-version-list">
            {[...versions].reverse().map((version) => (
              <button
                aria-label={`查看版本：${version.label}`}
                className={version.id === selectedVersion?.id ? 'active' : undefined}
                key={version.id}
                onClick={() => onSelectVersion(version.id)}
                type="button"
              >
                <strong>{version.label}</strong>
                <span>{formatChannelCanvasVersionTime(version.createdAt)}</span>
                <small>{version.blocks.length} 个块</small>
              </button>
            ))}
          </nav>
          {selectedVersion ? (
            <section
              aria-label={`${selectedVersion.label} 与当前版本逐块对比`}
              className="slack-canvas-collaboration-version-diff"
              role="region"
            >
              <div className="slack-canvas-collaboration-version-diff-heading">
                <div>
                  <span>相对当前版本</span>
                  <h5>{selectedVersion.label}</h5>
                </div>
                <button
                  className="secondary-action compact-action"
                  onClick={() => onRestoreVersion(selectedVersion)}
                  type="button"
                >
                  恢复此版本：{selectedVersion.label}
                </button>
              </div>
              <p className="slack-canvas-version-title">标题：{formatChannelDocumentTitle(selectedVersion.title)}</p>
              <div className="slack-canvas-version-compare-blocks">
                {currentVersion
                  ? getChannelCanvasVersionCompareBlocks(selectedVersion, currentVersion, currentVersion.id).map(
                      (block) => (
                        <article key={block.key}>
                          <strong>{block.title}</strong>
                          <p>{renderCollaborationVersionDiffParts(block.bodyParts)}</p>
                        </article>
                      ),
                    )
                  : null}
              </div>
            </section>
          ) : null}
          <button className="ghost-action compact-action" onClick={onOpenVersionHistoryDialog} type="button">
            在对话框中对比
          </button>
        </>
      )}
    </section>
  );
}
