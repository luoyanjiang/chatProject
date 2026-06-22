import { useState, type FormEvent } from 'react';
import {
  ArrowUpDown,
  BookmarkPlus,
  ChevronDown,
  ExternalLink,
  Gauge,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  X,
} from 'lucide-react';

import type { ChannelList } from '../domain/types';
import { Badge } from './commonUi';
import {
  channelListSortDirectionOptions,
  channelListViewOptions,
  type ChannelListSortDirection,
  type ChannelListSortState,
  type ChannelListViewFilter,
} from './channelListModel';

const channelListKindLabel: Record<ChannelList['kind'], string> = {
  custom: '自定义表',
  decision_tracker: '决策追踪',
  experiment_tracker: '实验追踪',
  risk_tracker: '风险追踪',
  signal_tracker: '信号追踪',
};

export interface ChannelListSortableField {
  id: string;
  label: string;
}

export function ChannelListHeaderToolbar({
  activeList,
  activeListCreatorLabel,
  activeListFilterCount,
  activeListItemCount,
  activeListLastEditorLabel,
  activeListPathSegments,
  activeListSortLabel,
  activeListSourceCount,
  activeListTitle,
  activeListUpdatedAtLabel,
  activeListViewLabel,
  availableLists,
  filterableFields,
  isListLibraryOpen,
  isListFilterOpen,
  isListDirectoryOpen,
  isListSaveViewOpen,
  isListSearchOpen,
  isListSortOpen,
  isListViewMenuOpen,
  listFieldFilters,
  listItemCountsById,
  listSavedViewTitle,
  listSearchQuery,
  listSort,
  listViewFilter,
  openLists,
  normalizedListSearchQuery,
  sortableFields,
  visibleListRowCount,
  onCancelSaveListView,
  onChangeListSortDirection,
  onChangeListSortField,
  onClearFilters,
  onClearSearch,
  onClearSort,
  onCloseList,
  onCreateList,
  onOpenListInNewPage,
  onOpenList,
  onReorderOpenLists,
  onSaveListView,
  onSavedViewTitleChange,
  onSelectList,
  onSelectListViewFilter,
  onSearchQueryChange,
  onSetFieldFilter,
  onToggleListLibrary,
  onToggleListFilter,
  onToggleListDirectory,
  onToggleListSaveView,
  onToggleListSearch,
  onToggleListSort,
  onToggleListViewMenu,
  onUpdateTitle,
}: {
  activeList: ChannelList;
  activeListCreatorLabel: string;
  activeListFilterCount: number;
  activeListItemCount: number;
  activeListLastEditorLabel: string;
  activeListPathSegments: string[];
  activeListSortLabel: string | undefined;
  activeListSourceCount: number;
  activeListTitle: string;
  activeListUpdatedAtLabel: string;
  activeListViewLabel: string;
  availableLists: ChannelList[];
  filterableFields: ChannelList['fields'];
  isListLibraryOpen: boolean;
  isListFilterOpen: boolean;
  isListDirectoryOpen: boolean;
  isListSaveViewOpen: boolean;
  isListSearchOpen: boolean;
  isListSortOpen: boolean;
  isListViewMenuOpen: boolean;
  listFieldFilters: Record<string, string>;
  listItemCountsById: Map<string, number>;
  listSavedViewTitle: string;
  listSearchQuery: string;
  listSort: ChannelListSortState | undefined;
  listViewFilter: ChannelListViewFilter;
  openLists: ChannelList[];
  normalizedListSearchQuery: string;
  sortableFields: ChannelListSortableField[];
  visibleListRowCount: number;
  onCancelSaveListView: () => void;
  onChangeListSortDirection: (direction: ChannelListSortDirection) => void;
  onChangeListSortField: (fieldId: string) => void;
  onClearFilters: () => void;
  onClearSearch: () => void;
  onClearSort: () => void;
  onCloseList: (listId: string) => void;
  onCreateList: () => void;
  onOpenListInNewPage: (listId: string) => void;
  onOpenList: (listId: string) => void;
  onReorderOpenLists: (sourceListId: string, targetListId: string) => void;
  onSaveListView: (event: FormEvent<HTMLFormElement>) => void;
  onSavedViewTitleChange: (title: string) => void;
  onSelectList: (listId: string) => void;
  onSelectListViewFilter: (filter: ChannelListViewFilter) => void;
  onSearchQueryChange: (query: string) => void;
  onSetFieldFilter: (fieldId: string, value: string) => void;
  onToggleListLibrary: () => void;
  onToggleListFilter: () => void;
  onToggleListDirectory: () => void;
  onToggleListSaveView: () => void;
  onToggleListSearch: () => void;
  onToggleListSort: () => void;
  onToggleListViewMenu: () => void;
  onUpdateTitle: (title: string) => void;
}) {
  const [draggedListId, setDraggedListId] = useState<string | null>(null);
  const [dropTargetListId, setDropTargetListId] = useState<string | null>(null);

  return (
    <>
      <div className="slack-list-title-header">
        <div>
          <span>{channelListKindLabel[activeList.kind]}</span>
          <div className="slack-canvas-document-breadcrumb slack-list-directory-breadcrumb" aria-label="List 路径">
            {(activeListPathSegments.length > 0 ? activeListPathSegments : ['频道清单']).map((segment, index) => (
              <span key={`${segment}-${index}`}>{segment}</span>
            ))}
          </div>
          <h3 aria-label={activeListTitle}>
            <input
              aria-label="List 名称"
              className="slack-list-title-input"
              onChange={(event) => onUpdateTitle(event.target.value)}
              value={activeList.title}
            />
          </h3>
          <p>创建人 {activeListCreatorLabel} · 最后修改 {activeListLastEditorLabel} · 更新于 {activeListUpdatedAtLabel}</p>
        </div>
        <Badge tone="accent">
          {activeListItemCount} 项 · {activeListSourceCount} 来源
        </Badge>
      </div>

      <div className="slack-list-tabs-row">
        <div className="slack-list-tabs-shell">
          <button
            aria-label={isListDirectoryOpen ? '隐藏目录' : '显示目录'}
            aria-pressed={isListDirectoryOpen}
            className={`slack-artifact-directory-toggle${isListDirectoryOpen ? ' active' : ''}`}
            onClick={onToggleListDirectory}
            title={isListDirectoryOpen ? '隐藏目录' : '显示目录'}
            type="button"
          >
            {isListDirectoryOpen ? <PanelLeftClose size={14} aria-hidden="true" /> : <PanelLeftOpen size={14} aria-hidden="true" />}
            <span>目录</span>
          </button>
          <div className="slack-list-tabs" role="tablist" aria-label="频道工作表">
            {openLists.map((list) => {
              const listTitle = list.title.trim() || '未命名表格';
              const isActive = list.id === activeList.id;
              const isDropTarget = dropTargetListId === list.id && draggedListId !== list.id;

              return (
                <div className={`slack-artifact-tab-chip${isActive ? ' active' : ''}${isDropTarget ? ' drag-target' : ''}`} key={list.id}>
                  <button
                    aria-label={listTitle}
                    aria-selected={isActive}
                    className="slack-artifact-tab-button"
                    draggable
                    onClick={() => onSelectList(list.id)}
                    onDragEnd={() => {
                      setDraggedListId(null);
                      setDropTargetListId(null);
                    }}
                    onDragOver={(event) => {
                      if (!draggedListId || draggedListId === list.id) {
                        return;
                      }

                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDropTargetListId(list.id);
                    }}
                    onDragStart={(event) => {
                      setDraggedListId(list.id);
                      setDropTargetListId(list.id);
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', list.id);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      const sourceListId = event.dataTransfer.getData('text/plain') || draggedListId;
                      if (sourceListId && sourceListId !== list.id) {
                        onReorderOpenLists(sourceListId, list.id);
                      }
                      setDraggedListId(null);
                      setDropTargetListId(null);
                    }}
                    role="tab"
                    title="拖拽调整标签页顺序"
                    type="button"
                  >
                    <span className="slack-artifact-tab-title">{listTitle}</span>
                    <span className="slack-artifact-tab-count">{listItemCountsById.get(list.id) ?? 0}</span>
                  </button>
                  <span className="slack-artifact-tab-actions">
                    <button
                      aria-label={`在新页面打开 List：${listTitle}`}
                      className="slack-artifact-tab-action"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenListInNewPage(list.id);
                      }}
                      title="在新页面打开"
                      type="button"
                    >
                      <ExternalLink aria-hidden="true" size={12} />
                    </button>
                    <button
                      aria-label={`关闭 List：${listTitle}`}
                      className="slack-artifact-tab-action close"
                      onClick={(event) => {
                        event.stopPropagation();
                        onCloseList(list.id);
                      }}
                      title="关闭"
                      type="button"
                    >
                      <X aria-hidden="true" size={12} />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="slack-list-tab-actions">
          <div className="slack-list-library-shell">
            <button className="ghost-action compact-action" onClick={onToggleListLibrary} type="button">
              打开 List
            </button>
            {isListLibraryOpen && (
              <div className="slack-list-view-menu slack-list-library-menu" role="menu" aria-label="打开其他 List">
                {availableLists.length === 0 ? (
                  <span className="slack-list-library-empty">当前没有其他未打开的 List。</span>
                ) : (
                  availableLists.map((list) => (
                    <button key={list.id} onClick={() => onOpenList(list.id)} role="menuitem" type="button">
                      {list.title.trim() || '未命名表格'}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          <button className="slack-list-create-button" onClick={onCreateList} type="button">
            <Plus aria-hidden="true" size={14} />
            新建 List
          </button>
        </div>
      </div>

      <div className="slack-list-toolbar" role="toolbar" aria-label="List 操作">
        <span className="slack-list-view-control">
          <button
            aria-expanded={isListViewMenuOpen}
            aria-haspopup="menu"
            className="slack-list-view-select"
            onClick={onToggleListViewMenu}
            type="button"
          >
            {activeListViewLabel}
            <ChevronDown aria-hidden="true" size={14} />
          </button>
          {isListViewMenuOpen && (
            <div className="slack-list-view-menu" role="menu" aria-label="List 视图">
              {channelListViewOptions.map((option) => (
                <button
                  aria-checked={option.id === listViewFilter}
                  className={option.id === listViewFilter ? 'active' : undefined}
                  key={option.id}
                  onClick={() => onSelectListViewFilter(option.id)}
                  role="menuitem"
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </span>
        <div className={`slack-list-search-control${isListSearchOpen ? ' open' : ''}`}>
          <button
            aria-expanded={isListSearchOpen}
            className="slack-list-icon-button"
            onClick={onToggleListSearch}
            type="button"
            aria-label="搜索列表"
          >
            <Search aria-hidden="true" size={16} />
          </button>
          {isListSearchOpen && (
            <>
              <input
                aria-label="搜索列表内容"
                autoFocus
                onChange={(event) => onSearchQueryChange(event.target.value)}
                placeholder="搜索当前列表"
                role="searchbox"
                type="text"
                value={listSearchQuery}
              />
              {listSearchQuery.trim() && (
                <button
                  aria-label="清除搜索"
                  className="slack-list-search-clear"
                  onClick={onClearSearch}
                  type="button"
                >
                  <X aria-hidden="true" size={14} />
                </button>
              )}
            </>
          )}
        </div>
        <button
          aria-expanded={isListFilterOpen}
          className={`slack-list-icon-button${activeListFilterCount > 0 ? ' active' : ''}`}
          onClick={onToggleListFilter}
          type="button"
          aria-label="筛选列表"
        >
          <Gauge aria-hidden="true" size={16} />
        </button>
        <button
          aria-expanded={isListSortOpen}
          className={`slack-list-icon-button${listSort ? ' active' : ''}`}
          onClick={onToggleListSort}
          type="button"
          aria-label="排序列表"
        >
          <ArrowUpDown aria-hidden="true" size={16} />
        </button>
        <button
          aria-expanded={isListSaveViewOpen}
          aria-label="保存当前 List 视图"
          className={`slack-list-icon-button${isListSaveViewOpen ? ' active' : ''}`}
          onClick={onToggleListSaveView}
          title="保存当前视图"
          type="button"
        >
          <BookmarkPlus aria-hidden="true" size={16} />
        </button>
        {activeListFilterCount > 0 && (
          <span className="slack-list-filter-count" aria-live="polite">
            {activeListFilterCount} 个筛选
          </span>
        )}
        {activeListSortLabel && (
          <span className="slack-list-sort-summary" aria-live="polite">
            {activeListSortLabel}
          </span>
        )}
        {normalizedListSearchQuery && (
          <span className="slack-list-search-count" aria-live="polite">
            {visibleListRowCount} 项匹配
          </span>
        )}
      </div>

      {isListSaveViewOpen && (
        <form className="slack-list-save-view-panel" role="region" aria-label="保存 List 视图" onSubmit={onSaveListView}>
          <label>
            <span>视图名称</span>
            <input
              aria-label="视图名称"
              autoFocus
              onChange={(event) => onSavedViewTitleChange(event.target.value)}
              placeholder="例如：阻塞实验"
              type="text"
              value={listSavedViewTitle}
            />
          </label>
          <button className="primary-action compact" disabled={!listSavedViewTitle.trim()} type="submit">
            保存视图
          </button>
          <button className="ghost-action compact-action" onClick={onCancelSaveListView} type="button">
            取消
          </button>
        </form>
      )}

      {isListFilterOpen && (
        <div className="slack-list-filter-panel" role="region" aria-label="筛选列表">
          {filterableFields.length === 0 ? (
            <p>当前列表还没有可筛选的选择字段。</p>
          ) : (
            filterableFields.map((field) => (
              <label key={field.id}>
                <span>{field.label}</span>
                <select
                  aria-label={`${field.label}筛选`}
                  onChange={(event) => onSetFieldFilter(field.id, event.target.value)}
                  value={listFieldFilters[field.id] ?? ''}
                >
                  <option value="">全部</option>
                  {(field.options ?? []).map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            ))
          )}
          <button className="ghost-action compact-action" onClick={onClearFilters} type="button">
            清除筛选
          </button>
        </div>
      )}

      {isListSortOpen && (
        <div className="slack-list-sort-panel" role="region" aria-label="排序列表">
          <label>
            <span>排序字段</span>
            <select
              aria-label="排序字段"
              onChange={(event) => onChangeListSortField(event.target.value)}
              value={listSort?.fieldId ?? ''}
            >
              <option value="">选择字段</option>
              {sortableFields.map((field) => (
                <option key={field.id} value={field.id}>
                  {field.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>排序方向</span>
            <select
              aria-label="排序方向"
              disabled={!listSort}
              onChange={(event) => onChangeListSortDirection(event.target.value as ChannelListSortDirection)}
              value={listSort?.direction ?? 'asc'}
            >
              {channelListSortDirectionOptions.map((option) => (
                <option key={option.direction} value={option.direction}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button className="ghost-action compact-action" onClick={onClearSort} type="button">
            清除排序
          </button>
        </div>
      )}
    </>
  );
}
