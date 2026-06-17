import { useMemo, useState, type CSSProperties } from 'react';
import { FolderInput, FolderPlus, X } from 'lucide-react';
import type { ChannelCanvasDirectoryEntry } from './channelCanvasDirectoryModel';
import { formatChannelCanvasDirectoryPathLabel } from './channelCanvasDirectoryModel';

export function ChannelCanvasDirectoryManagerDialog({
  activeCanvasTitle,
  currentPath,
  directoryEntries,
  onClose,
  onMoveCanvas,
}: {
  activeCanvasTitle: string;
  currentPath: string[];
  directoryEntries: ChannelCanvasDirectoryEntry[];
  onClose: () => void;
  onMoveCanvas: (directoryPath: string[]) => void;
}) {
  const fallbackEntries = useMemo(
    () =>
      directoryEntries.length > 0
        ? directoryEntries
        : [
            {
              depth: 0,
              key: currentPath.join('/'),
              label: currentPath[currentPath.length - 1] ?? '频道文档',
              path: currentPath,
            },
          ],
    [currentPath, directoryEntries],
  );
  const [selectedDirectoryKey, setSelectedDirectoryKey] = useState(currentPath.join('/'));
  const [newChildDirectoryName, setNewChildDirectoryName] = useState('');
  const selectedDirectory =
    fallbackEntries.find((entry) => entry.key === selectedDirectoryKey)?.path ?? currentPath;
  const normalizedChildDirectoryName = newChildDirectoryName.trim();
  const nextDirectoryPath = normalizedChildDirectoryName
    ? [...selectedDirectory, normalizedChildDirectoryName]
    : selectedDirectory;
  const isUnchanged =
    normalizedChildDirectoryName.length === 0 &&
    nextDirectoryPath.join('/') === currentPath.join('/');

  return (
    <div className="slack-list-confirmation-layer">
      <div
        aria-label={`整理文档目录：${activeCanvasTitle}`}
        aria-modal="true"
        className="slack-canvas-directory-manager-dialog"
        role="dialog"
      >
        <header className="slack-canvas-version-header">
          <div>
            <span className="slack-canvas-version-eyebrow">目录整理</span>
            <h4>{activeCanvasTitle}</h4>
            <p>选择目标目录，或在目标目录下新建子目录后移动当前文档。</p>
          </div>
          <button aria-label="关闭目录整理" className="slack-list-icon-button" onClick={onClose} type="button">
            <X size={16} aria-hidden="true" />
          </button>
        </header>

        <div className="slack-canvas-directory-manager-layout">
          <section className="slack-canvas-directory-manager-section" aria-label="当前文档目录">
            <span className="slack-canvas-directory-manager-label">当前目录</span>
            <strong>{formatChannelCanvasDirectoryPathLabel(currentPath)}</strong>
          </section>

          <section className="slack-canvas-directory-manager-section" aria-label="目标目录">
            <div className="slack-canvas-directory-manager-heading">
              <FolderInput size={14} aria-hidden="true" />
              <strong>目标目录</strong>
            </div>
            <div className="slack-canvas-directory-manager-options" role="radiogroup" aria-label="文档目标目录">
              {fallbackEntries.map((entry) => {
                const pathLabel = formatChannelCanvasDirectoryPathLabel(entry.path);

                return (
                  <label
                    className={
                      entry.key === selectedDirectoryKey
                        ? 'slack-canvas-directory-manager-option active'
                        : 'slack-canvas-directory-manager-option'
                    }
                    key={entry.key}
                    style={{ '--depth': `${entry.depth}` } as CSSProperties}
                  >
                    <input
                      aria-label={`选择目录：${pathLabel}`}
                      checked={entry.key === selectedDirectoryKey}
                      name="channel-canvas-directory"
                      onChange={() => setSelectedDirectoryKey(entry.key)}
                      type="radio"
                    />
                    <span>{pathLabel}</span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="slack-canvas-directory-manager-section" aria-label="新建子目录">
            <div className="slack-canvas-directory-manager-heading">
              <FolderPlus size={14} aria-hidden="true" />
              <strong>新建子目录</strong>
            </div>
            <input
              aria-label="新建子目录名称"
              className="slack-canvas-directory-manager-input"
              onChange={(event) => setNewChildDirectoryName(event.target.value)}
              placeholder="留空则直接移动到所选目录"
              type="text"
              value={newChildDirectoryName}
            />
            <p className="slack-canvas-directory-manager-preview">
              目标路径：{formatChannelCanvasDirectoryPathLabel(nextDirectoryPath)}
            </p>
          </section>
        </div>

        <div className="slack-list-confirmation-actions">
          <button className="ghost-action compact-action" onClick={onClose} type="button">
            取消
          </button>
          <button
            className="secondary-action compact-action"
            disabled={isUnchanged}
            onClick={() => onMoveCanvas(nextDirectoryPath)}
            type="button"
          >
            移动当前文档
          </button>
        </div>
      </div>
    </div>
  );
}
