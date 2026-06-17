import { useMemo, useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronRight, FolderClosed, FolderOpen, Rows3 } from 'lucide-react';
import type { ChannelList } from '../domain/types';
import { buildChannelListDirectoryTree, type ChannelListDirectoryNode } from './channelListDirectoryModel';

const formatChannelListTitle = (title: string) => title.trim() || '未命名表格';

export function ChannelListDirectory({
  activeListId,
  lists,
  onRenameDirectorySegment,
  onRenameList,
  onSelectList,
}: {
  activeListId?: string | null;
  lists: ChannelList[];
  onRenameDirectorySegment: (path: string[], title: string) => void;
  onRenameList: (listId: string, title: string) => void;
  onSelectList: (listId: string) => void;
}) {
  const [collapsedFolderKeys, setCollapsedFolderKeys] = useState<string[]>([]);
  const [editingFolderKey, setEditingFolderKey] = useState<string | null>(null);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const directoryTree = useMemo(() => buildChannelListDirectoryTree(lists), [lists]);

  const toggleFolder = (folderKey: string) => {
    setCollapsedFolderKeys((current) =>
      current.includes(folderKey) ? current.filter((key) => key !== folderKey) : [...current, folderKey],
    );
  };

  const renderFolder = (node: ChannelListDirectoryNode, depth: number) => {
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
        {!isCollapsed ? (
          <ul className="slack-canvas-directory-children">
            {[...node.children.values()]
              .sort((left, right) => left.label.localeCompare(right.label, 'zh-Hans-CN'))
              .map((child) => renderFolder(child, depth + 1))}
            {node.lists
              .slice()
              .sort((left, right) => formatChannelListTitle(left.title).localeCompare(formatChannelListTitle(right.title), 'zh-Hans-CN'))
              .map((list) => {
                const listTitle = formatChannelListTitle(list.title);
                const isEditingList = editingListId === list.id;

                return (
                  <li className="slack-canvas-directory-node" key={list.id}>
                    <div className="slack-canvas-directory-row" style={{ '--depth': `${depth + 1}` } as CSSProperties}>
                      <span className="slack-canvas-directory-toggle spacer" aria-hidden="true" />
                      <span className="slack-canvas-directory-icon" aria-hidden="true">
                        <Rows3 size={14} />
                      </span>
                      {isEditingList ? (
                        <input
                          aria-label={`重命名 List：${listTitle}`}
                          autoFocus
                          className="slack-canvas-directory-rename-input"
                          onBlur={() => {
                            const nextTitle = editingValue.trim();
                            if (nextTitle && nextTitle !== listTitle) {
                              onRenameList(list.id, nextTitle);
                            }
                            setEditingListId(null);
                            setEditingValue('');
                          }}
                          onChange={(event) => setEditingValue(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.currentTarget.blur();
                            }
                            if (event.key === 'Escape') {
                              setEditingListId(null);
                              setEditingValue('');
                            }
                          }}
                          value={editingValue}
                        />
                      ) : (
                        <button
                          className={
                            list.id === activeListId ? 'slack-canvas-directory-label active' : 'slack-canvas-directory-label'
                          }
                          onClick={() => onSelectList(list.id)}
                          onDoubleClick={() => {
                            setEditingListId(list.id);
                            setEditingValue(listTitle);
                          }}
                          type="button"
                        >
                          {listTitle}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
          </ul>
        ) : null}
      </li>
    );
  };

  return (
    <nav className="slack-canvas-directory" aria-label="频道 List 目录">
      <div className="slack-canvas-directory-heading">
        <Rows3 size={15} aria-hidden="true" />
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
