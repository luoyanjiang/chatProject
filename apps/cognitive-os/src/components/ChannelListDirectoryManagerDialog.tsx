import { useMemo, useState } from 'react';
import { FolderInput, X } from 'lucide-react';
import {
  formatChannelListDirectoryPathLabel,
  type ChannelListDirectoryEntry,
} from './channelListDirectoryModel';

export function ChannelListDirectoryManagerDialog({
  activeListTitle,
  currentPath,
  directoryEntries,
  onClose,
  onMoveList,
}: {
  activeListTitle: string;
  currentPath: string[];
  directoryEntries: ChannelListDirectoryEntry[];
  onClose: () => void;
  onMoveList: (directoryPath: string[]) => void;
}) {
  const [selectedDirectoryKey, setSelectedDirectoryKey] = useState(currentPath.join('/'));
  const [newDirectoryName, setNewDirectoryName] = useState('');

  const availableDirectories = useMemo(
    () =>
      directoryEntries.length > 0
        ? directoryEntries
        : [
            {
              depth: 0,
              key: currentPath.join('/'),
              label: currentPath.at(-1) ?? '频道清单',
              path: currentPath,
            },
          ],
    [currentPath, directoryEntries],
  );

  const selectedDirectory =
    availableDirectories.find((entry) => entry.key === selectedDirectoryKey) ??
    availableDirectories[0] ?? {
      depth: 0,
      key: currentPath.join('/'),
      label: currentPath.at(-1) ?? '频道清单',
      path: currentPath,
    };

  const handleSubmit = () => {
    const nextPath = [...selectedDirectory.path];
    const nextDirectoryName = newDirectoryName.trim();
    if (nextDirectoryName.length > 0) {
      nextPath.push(nextDirectoryName);
    }
    onMoveList(nextPath);
  };

  return (
    <div className="slack-list-confirmation-layer">
      <div
        aria-label={`整理 List 目录：${activeListTitle}`}
        aria-modal="true"
        className="slack-list-confirmation-dialog slack-canvas-directory-manager-dialog"
        role="dialog"
      >
        <header className="slack-canvas-version-header">
          <div>
            <span className="slack-canvas-version-eyebrow">目录整理</span>
            <h4>{activeListTitle}</h4>
            <p>把当前 List 移到已有目录，或者先补一个子目录再移动。</p>
          </div>
          <button
            aria-label="关闭 List 目录整理"
            className="slack-list-icon-button"
            onClick={onClose}
            type="button"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </header>
        <div className="slack-canvas-directory-manager-layout">
          <section className="slack-canvas-directory-manager-section" aria-label="当前 List 目录">
            <span className="slack-canvas-directory-manager-label">当前目录</span>
            <strong className="slack-canvas-directory-manager-preview">
              {formatChannelListDirectoryPathLabel(currentPath)}
            </strong>
          </section>
          <section className="slack-canvas-directory-manager-section" aria-label="目标 List 目录">
            <div className="slack-canvas-directory-manager-heading">
              <span className="slack-canvas-directory-manager-label">目标目录</span>
              <small>支持在选中目录下新建一级子目录。</small>
            </div>
            <div className="slack-canvas-directory-manager-options" role="radiogroup" aria-label="List 目标目录">
              {availableDirectories.map((entry) => {
                const label = formatChannelListDirectoryPathLabel(entry.path);
                return (
                  <label
                    className={
                      selectedDirectoryKey === entry.key
                        ? 'slack-canvas-directory-manager-option active'
                        : 'slack-canvas-directory-manager-option'
                    }
                    key={entry.key}
                  >
                    <input
                      aria-label={`选择目录：${label}`}
                      checked={selectedDirectoryKey === entry.key}
                      name="list-directory"
                      onChange={() => setSelectedDirectoryKey(entry.key)}
                      type="radio"
                    />
                    <span style={{ paddingLeft: `${entry.depth * 14}px` }}>{label}</span>
                  </label>
                );
              })}
            </div>
          </section>
          <section className="slack-canvas-directory-manager-section" aria-label="新建子目录">
            <span className="slack-canvas-directory-manager-label">新建子目录</span>
            <input
              aria-label="新建 List 子目录名称"
              className="slack-canvas-directory-manager-input"
              onChange={(event) => setNewDirectoryName(event.target.value)}
              placeholder="例如：审批异议澄清"
              type="text"
              value={newDirectoryName}
            />
          </section>
        </div>
        <div className="slack-list-confirmation-actions">
          <button className="ghost-action compact-action" onClick={onClose} type="button">
            取消
          </button>
          <button className="secondary-action compact-action" onClick={handleSubmit} type="button">
            <FolderInput size={14} aria-hidden="true" />
            移动当前 List
          </button>
        </div>
      </div>
    </div>
  );
}
