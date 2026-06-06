import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { ArrowUpDown, ChevronDown, Cog, Gauge, MoreVertical, Plus, Search, X } from 'lucide-react';
import type { ChannelList, ChannelListItem, ChannelWorkspace } from '../domain/types';
import { Badge } from './commonUi';
import {
  channelListDefaultFieldOptions,
  channelListFieldTypeHasOptions,
  channelListFieldTypeOptions,
  channelListSortDirectionOptions,
  channelListViewOptions,
  compareChannelListSortValues,
  createChannelListField,
  formatChannelListEditableValue,
  getChannelListFieldOptionsText,
  getChannelListFieldPlaceholder,
  getChannelListItemLabel,
  getChannelListPrimaryField,
  getChannelListSortValue,
  parseChannelListFieldOptions,
  type ChannelListFieldType,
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

export function ChannelListsSurface({
  focusItemId,
  workspace,
  onCreateList,
  onCreateItem,
  onDeleteItem,
  onFocusItemSettled,
  onUpdateList,
  onUpdateItem,
}: {
  focusItemId?: string;
  workspace: ChannelWorkspace;
  onCreateList: () => string | undefined;
  onCreateItem: (listId: string) => string | undefined;
  onDeleteItem: (itemId: string) => void;
  onFocusItemSettled?: (itemId: string) => void;
  onUpdateList: (listId: string, patch: Partial<Pick<ChannelList, 'fields' | 'title'>>) => void;
  onUpdateItem: (itemId: string, patch: Partial<Pick<ChannelListItem, 'status' | 'title'>> & { fieldValues?: ChannelListItem['fieldValues'] }) => void;
}) {
  const initialFocusedListId = focusItemId
    ? workspace.listItems.find((item) => item.id === focusItemId)?.listId
    : undefined;
  const [activeListId, setActiveListId] = useState<string | null>(initialFocusedListId ?? workspace.lists[0]?.id ?? null);
  const [isColumnFormOpen, setIsColumnFormOpen] = useState(false);
  const [activeColumnMenuFieldId, setActiveColumnMenuFieldId] = useState<string | null>(null);
  const [deleteColumnCandidate, setDeleteColumnCandidate] = useState<ChannelList['fields'][number] | undefined>();
  const [editColumnCandidate, setEditColumnCandidate] = useState<ChannelList['fields'][number] | undefined>();
  const [activeRowMenuItemId, setActiveRowMenuItemId] = useState<string | null>(null);
  const [deleteItemCandidate, setDeleteItemCandidate] = useState<ChannelListItem | undefined>();
  const [editColumnLabel, setEditColumnLabel] = useState('');
  const [editColumnType, setEditColumnType] = useState<ChannelListFieldType>('text');
  const [editColumnOptions, setEditColumnOptions] = useState('');
  const [editColumnError, setEditColumnError] = useState<string | undefined>();
  const [newColumnLabel, setNewColumnLabel] = useState('');
  const [newColumnType, setNewColumnType] = useState<ChannelListFieldType>('text');
  const [columnFormError, setColumnFormError] = useState<string | undefined>();
  const [isListViewMenuOpen, setIsListViewMenuOpen] = useState(false);
  const [listViewFilter, setListViewFilter] = useState<ChannelListViewFilter>('all');
  const [isListSearchOpen, setIsListSearchOpen] = useState(false);
  const [listSearchQuery, setListSearchQuery] = useState('');
  const [isListFilterOpen, setIsListFilterOpen] = useState(false);
  const [listFieldFilters, setListFieldFilters] = useState<Record<string, string>>({});
  const [isListSortOpen, setIsListSortOpen] = useState(false);
  const [listSort, setListSort] = useState<ChannelListSortState | undefined>();
  const [pendingFocusItemId, setPendingFocusItemId] = useState<string | undefined>();
  const pendingFocusInputRef = useRef<HTMLInputElement | null>(null);
  const lastFocusedItemIdRef = useRef<string | undefined>(undefined);
  const activeList = workspace.lists.find((list) => list.id === activeListId) ?? workspace.lists[0];
  const itemsByListId = new Map<string, ChannelListItem[]>();
  for (const item of workspace.listItems) {
    const items = itemsByListId.get(item.listId) ?? [];
    items.push(item);
    itemsByListId.set(item.listId, items);
  }
  const activeListItems = activeList ? [...(itemsByListId.get(activeList.id) ?? [])].sort((left, right) => left.order - right.order) : [];
  const activeListRows = activeListItems.map((item) => ({
    item,
    list: activeList,
  }));
  const primaryField = activeList ? getChannelListPrimaryField(activeList) : undefined;
  const editableFields = activeList ? activeList.fields.filter((field) => field.id !== primaryField?.id) : [];
  const filterableFields = editableFields.filter((field) => channelListFieldTypeHasOptions(field.type));
  const activeListFilterCount = filterableFields.filter((field) => Boolean(listFieldFilters[field.id])).length;
  const activeListViewLabel =
    channelListViewOptions.find((option) => option.id === listViewFilter)?.label ?? channelListViewOptions[0].label;
  const sortableFields = [
    { id: 'completion', label: '完成' },
    { id: 'name', label: '名称' },
    ...editableFields.map((field) => ({ id: field.id, label: field.label })),
    { id: 'dueDate', label: '截止日期' },
  ];
  const activeListSortFieldLabel = sortableFields.find((field) => field.id === listSort?.fieldId)?.label;
  const activeListSortLabel =
    listSort && activeListSortFieldLabel
      ? `按${activeListSortFieldLabel}${listSort.direction === 'asc' ? '升序' : '降序'}`
      : undefined;
  const normalizedListSearchQuery = listSearchQuery.trim().toLowerCase();
  const filteredListRows = activeListRows.filter(({ item }) => {
    if (listViewFilter === 'done' && item.status !== 'done') {
      return false;
    }
    if (listViewFilter === 'open' && item.status === 'done') {
      return false;
    }

    const matchesFilters = filterableFields.every((field) => {
      const filterValue = listFieldFilters[field.id];
      if (!filterValue) {
        return true;
      }

      return formatChannelListEditableValue(item.fieldValues[field.id]) === filterValue;
    });
    if (!matchesFilters) {
      return false;
    }
    if (normalizedListSearchQuery) {
      const searchableText = [
        item.title,
        item.status,
        ...Object.values(item.fieldValues).map((value) => formatChannelListEditableValue(value)),
        ...item.sourceRefs,
        ...item.linkedIdeaIds,
        ...item.linkedSignalIds,
      ]
        .join(' ')
        .toLowerCase();

      return searchableText.includes(normalizedListSearchQuery);
    }

    return true;
  });
  const visibleListRows = listSort
    ? [...filteredListRows].sort((left, right) => {
        const compareResult = compareChannelListSortValues(
          getChannelListSortValue(left.item, listSort.fieldId),
          getChannelListSortValue(right.item, listSort.fieldId),
        );
        if (compareResult === 0) {
          return left.item.order - right.item.order;
        }

        return listSort.direction === 'asc' ? compareResult : -compareResult;
    })
    : filteredListRows;
  const tableColumnCount = editableFields.length + 3;
  const renderedTableColumnCount = tableColumnCount + 1;
  const activeListSourceCount = activeList?.sourceRefs.length ?? 0;
  const activeListTitle = activeList?.title.trim() || '未命名表格';
  const targetFocusItemId = pendingFocusItemId ?? focusItemId;
  const closeOpenListMenus = useCallback(() => {
    setActiveColumnMenuFieldId(null);
    setActiveRowMenuItemId(null);
  }, []);

  useEffect(() => {
    if (
      !targetFocusItemId ||
      !pendingFocusInputRef.current ||
      lastFocusedItemIdRef.current === targetFocusItemId
    ) {
      return;
    }

    pendingFocusInputRef.current.focus();
    pendingFocusInputRef.current.select();
    lastFocusedItemIdRef.current = targetFocusItemId;
    onFocusItemSettled?.(targetFocusItemId);
  }, [onFocusItemSettled, targetFocusItemId, visibleListRows.length]);

  useEffect(() => {
    if (!activeColumnMenuFieldId && !activeRowMenuItemId) {
      return;
    }

    const handleDocumentPointerDown = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      if (target.closest('.slack-list-column-header, .slack-list-column-menu, .slack-list-row-action')) {
        return;
      }

      closeOpenListMenus();
    };

    document.addEventListener('pointerdown', handleDocumentPointerDown, true);

    return () => {
      document.removeEventListener('pointerdown', handleDocumentPointerDown, true);
    };
  }, [activeColumnMenuFieldId, activeRowMenuItemId, closeOpenListMenus]);

  const resetEditColumnState = () => {
    setEditColumnCandidate(undefined);
    setEditColumnLabel('');
    setEditColumnType('text');
    setEditColumnOptions('');
    setEditColumnError(undefined);
  };

  const openEditColumnDialog = (field: ChannelList['fields'][number]) => {
    setEditColumnCandidate(field);
    setEditColumnLabel(field.label);
    setEditColumnType(field.type);
    setEditColumnOptions(getChannelListFieldOptionsText(field));
    setEditColumnError(undefined);
    setActiveColumnMenuFieldId(null);
    setActiveRowMenuItemId(null);
    setDeleteColumnCandidate(undefined);
    setDeleteItemCandidate(undefined);
    setIsColumnFormOpen(false);
  };

  const handleTitleChange = (item: ChannelListItem, value: string) => {
    onUpdateItem(item.id, {
      fieldValues: primaryField ? { [primaryField.id]: value } : undefined,
      title: value,
    });
  };

  const handleAddItem = () => {
    if (!activeList) {
      return;
    }

    setActiveRowMenuItemId(null);
    setDeleteItemCandidate(undefined);
    const createdItemId = onCreateItem(activeList.id);
    if (createdItemId) {
      setPendingFocusItemId(createdItemId);
    }
  };

  const handleListSurfacePointerDown = (event: PointerEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    if (target.closest('.slack-list-column-header, .slack-list-column-menu, .slack-list-row-action')) {
      return;
    }

    closeOpenListMenus();
  };

  const handleCreateList = () => {
    const createdListId = onCreateList();
    if (!createdListId) {
      return;
    }

    setActiveListId(createdListId);
    setListSearchQuery('');
    setListFieldFilters({});
    setListSort(undefined);
    setListViewFilter('all');
    setIsColumnFormOpen(false);
    closeOpenListMenus();
    resetEditColumnState();
  };

  const handleNameInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') {
      return;
    }

    event.preventDefault();
    handleAddItem();
  };

  const handleAddColumn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeList) {
      return;
    }

    const label = newColumnLabel.trim();
    if (!label) {
      setColumnFormError('请输入列名称');
      return;
    }
    if (activeList.fields.some((field) => field.label.trim().toLowerCase() === label.toLowerCase())) {
      setColumnFormError('列名称已存在');
      return;
    }

    const field = createChannelListField(label, newColumnType, activeList.fields);
    onUpdateList(activeList.id, { fields: [...activeList.fields, field] });
    setNewColumnLabel('');
    setNewColumnType('text');
    setColumnFormError(undefined);
    setIsColumnFormOpen(false);
  };

  const handleDeleteColumn = (fieldId: string) => {
    if (!activeList || fieldId === primaryField?.id) {
      return;
    }

    onUpdateList(activeList.id, { fields: activeList.fields.filter((field) => field.id !== fieldId) });
    setActiveColumnMenuFieldId(null);
    setDeleteColumnCandidate(undefined);
  };

  const handleDeleteItem = (itemId: string) => {
    onDeleteItem(itemId);
    setActiveRowMenuItemId(null);
    setDeleteItemCandidate(undefined);
  };

  const handleEditColumnTypeChange = (type: ChannelListFieldType) => {
    setEditColumnType(type);
    setEditColumnError(undefined);

    if (channelListFieldTypeHasOptions(type) && !editColumnOptions.trim()) {
      setEditColumnOptions((channelListDefaultFieldOptions[type] ?? []).join('\n'));
    }
  };

  const handleSaveEditedColumn = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeList || !editColumnCandidate) {
      return;
    }

    const label = editColumnLabel.trim();
    if (!label) {
      setEditColumnError('请输入列名称');
      return;
    }
    if (
      activeList.fields.some(
        (field) => field.id !== editColumnCandidate.id && field.label.trim().toLowerCase() === label.toLowerCase(),
      )
    ) {
      setEditColumnError('列名称已存在');
      return;
    }

    const options = channelListFieldTypeHasOptions(editColumnType)
      ? parseChannelListFieldOptions(editColumnOptions)
      : undefined;
    if (channelListFieldTypeHasOptions(editColumnType) && options?.length === 0) {
      setEditColumnError('请至少保留一个选项');
      return;
    }

    const nextFields = activeList.fields.map((field) => {
      if (field.id !== editColumnCandidate.id) {
        return field;
      }

      const nextField: ChannelList['fields'][number] = {
        ...field,
        label,
        type: editColumnType,
      };
      if (options) {
        nextField.options = options;
      } else {
        delete nextField.options;
      }

      return nextField;
    });

    onUpdateList(activeList.id, { fields: nextFields });
    resetEditColumnState();
  };

  return (
    <section className="channel-work-artifacts" aria-label="频道 Lists" onPointerDown={handleListSurfacePointerDown}>
      {workspace.lists.length === 0 ? (
        <div className="slack-list-empty-state">
          <p className="empty-note">当前频道还没有 List。</p>
          <button className="primary-action compact" onClick={handleCreateList} type="button">
            新建 List
            <Plus aria-hidden="true" size={15} />
          </button>
        </div>
      ) : (
        <div className="slack-list-page">
          {activeList && (
            <>
              <div className="slack-list-title-header">
                <div>
                  <span>{channelListKindLabel[activeList.kind]}</span>
                  <h3 aria-label={activeListTitle}>
                    <input
                      aria-label="List 名称"
                      className="slack-list-title-input"
                      onChange={(event) => onUpdateList(activeList.id, { title: event.target.value })}
                      value={activeList.title}
                    />
                  </h3>
                  <p>描述你的团队会如何使用这个列表</p>
                </div>
                <Badge tone="accent">
                  {activeListItems.length} 项 · {activeListSourceCount} 来源
                </Badge>
              </div>

              <div className="slack-list-tabs-row">
                <div className="slack-list-tabs" role="tablist" aria-label="频道工作表">
                  {workspace.lists.map((list) => {
                    const listTitle = list.title.trim() || '未命名表格';

                    return (
                      <button
                        aria-label={listTitle}
                        aria-selected={list.id === activeList.id}
                        className={list.id === activeList.id ? 'active' : undefined}
                        key={list.id}
                        onClick={() => {
                          setActiveListId(list.id);
                          setActiveColumnMenuFieldId(null);
                          setDeleteColumnCandidate(undefined);
                          setActiveRowMenuItemId(null);
                          setDeleteItemCandidate(undefined);
                          resetEditColumnState();
                          setIsColumnFormOpen(false);
                          setColumnFormError(undefined);
                          setListSearchQuery('');
                          setListFieldFilters({});
                          setIsListFilterOpen(false);
                          setListSort(undefined);
                          setIsListSortOpen(false);
                          setIsListViewMenuOpen(false);
                          setListViewFilter('all');
                        }}
                        role="tab"
                        type="button"
                      >
                        {listTitle}
                        <span>{itemsByListId.get(list.id)?.length ?? 0}</span>
                      </button>
                    );
                  })}
                </div>
                <button className="slack-list-create-button" onClick={handleCreateList} type="button">
                  <Plus aria-hidden="true" size={14} />
                  新建 List
                </button>
              </div>

              <div className="slack-list-toolbar" role="toolbar" aria-label="List 操作">
                <span className="slack-list-view-control">
                  <button
                    aria-expanded={isListViewMenuOpen}
                    aria-haspopup="menu"
                    className="slack-list-view-select"
                    onClick={() => {
                      closeOpenListMenus();
                      setIsListViewMenuOpen((isOpen) => !isOpen);
                    }}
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
                          onClick={() => {
                            setListViewFilter(option.id);
                            setIsListViewMenuOpen(false);
                          }}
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
                    onClick={() => {
                      closeOpenListMenus();
                      setIsListSearchOpen((isOpen) => !isOpen);
                    }}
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
                        onChange={(event) => setListSearchQuery(event.target.value)}
                        placeholder="搜索当前列表"
                        role="searchbox"
                        type="text"
                        value={listSearchQuery}
                      />
                      {listSearchQuery.trim() && (
                        <button
                          aria-label="清除搜索"
                          className="slack-list-search-clear"
                          onClick={() => setListSearchQuery('')}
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
                  onClick={() => {
                    closeOpenListMenus();
                    setIsListFilterOpen((isOpen) => !isOpen);
                  }}
                  type="button"
                  aria-label="筛选列表"
                >
                  <Gauge aria-hidden="true" size={16} />
                </button>
                <button
                  aria-expanded={isListSortOpen}
                  className={`slack-list-icon-button${listSort ? ' active' : ''}`}
                  onClick={() => {
                    closeOpenListMenus();
                    setIsListSortOpen((isOpen) => !isOpen);
                  }}
                  type="button"
                  aria-label="排序列表"
                >
                  <ArrowUpDown aria-hidden="true" size={16} />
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
                    {visibleListRows.length} 项匹配
                  </span>
                )}
              </div>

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
                          onChange={(event) =>
                            setListFieldFilters((current) => ({
                              ...current,
                              [field.id]: event.target.value,
                            }))
                          }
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
                  <button
                    className="ghost-action compact-action"
                    onClick={() => setListFieldFilters({})}
                    type="button"
                  >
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
                      onChange={(event) => {
                        const fieldId = event.target.value;
                        setListSort(fieldId ? { direction: listSort?.direction ?? 'asc', fieldId } : undefined);
                      }}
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
                      onChange={(event) => {
                        if (!listSort) {
                          return;
                        }

                        setListSort({
                          ...listSort,
                          direction: event.target.value as ChannelListSortDirection,
                        });
                      }}
                      value={listSort?.direction ?? 'asc'}
                    >
                      {channelListSortDirectionOptions.map((option) => (
                        <option key={option.direction} value={option.direction}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="ghost-action compact-action"
                    onClick={() => setListSort(undefined)}
                    type="button"
                  >
                    清除排序
                  </button>
                </div>
              )}

              <div className="slack-list-editing-area" role="region" aria-label="List 编辑区">
                <div className="channel-list-table-layout">
                  <div className="channel-list-table-wrap slack-list-grid-table">
                    {isColumnFormOpen && (
                      <form className="slack-list-column-form" onSubmit={handleAddColumn}>
                        <label>
                          <span>列名称</span>
                          <input
                            aria-label="列名称"
                            autoFocus
                            onChange={(event) => {
                              setNewColumnLabel(event.target.value);
                              setColumnFormError(undefined);
                            }}
                            placeholder="例如：预算状态"
                            value={newColumnLabel}
                          />
                        </label>
                        <label>
                          <span>列类型</span>
                          <select
                            aria-label="列类型"
                            onChange={(event) => setNewColumnType(event.target.value as ChannelListFieldType)}
                            value={newColumnType}
                          >
                            {channelListFieldTypeOptions.map((option) => (
                              <option key={option.type} value={option.type}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button className="primary-action compact" type="submit">
                          保存列
                        </button>
                        <button
                          className="ghost-action compact-action"
                          onClick={() => {
                            setIsColumnFormOpen(false);
                            setNewColumnLabel('');
                            setNewColumnType('text');
                            setColumnFormError(undefined);
                          }}
                          type="button"
                        >
                          取消
                        </button>
                        {columnFormError && <p className="inline-error">{columnFormError}</p>}
                      </form>
                    )}
                    <table className="channel-list-table slack-list-table" aria-label="Lists 记录表">
                      <thead>
                        <tr>
                          <th scope="col">完成</th>
                          <th scope="col">名称</th>
                          {editableFields.map((field) => (
                            <th aria-label={field.label} key={field.id} scope="col">
                              <span className="slack-list-column-header">
                                <button
                                  aria-expanded={activeColumnMenuFieldId === field.id}
                                  aria-haspopup="menu"
                                  className="slack-list-column-trigger"
                                  onClick={() => {
                                    setIsColumnFormOpen(false);
                                    resetEditColumnState();
                                    setActiveRowMenuItemId(null);
                                    setDeleteItemCandidate(undefined);
                                    setActiveColumnMenuFieldId((current) => (current === field.id ? null : field.id));
                                  }}
                                  type="button"
                                >
                                  <span>{field.label}</span>
                                  <ChevronDown aria-hidden="true" size={12} />
                                </button>
                                {activeColumnMenuFieldId === field.id && (
                                  <div className="slack-list-column-menu" role="menu" aria-label={`${field.label} 列设置`}>
                                    <button
                                      className="slack-list-column-menu-item"
                                      onClick={() => {
                                        setListSort({ direction: 'asc', fieldId: field.id });
                                        setActiveColumnMenuFieldId(null);
                                        setIsListSortOpen(false);
                                      }}
                                      role="menuitem"
                                      type="button"
                                    >
                                      <ArrowUpDown aria-hidden="true" size={13} />
                                      按此列升序
                                    </button>
                                    <button
                                      className="slack-list-column-menu-item"
                                      onClick={() => {
                                        setListSort({ direction: 'desc', fieldId: field.id });
                                        setActiveColumnMenuFieldId(null);
                                        setIsListSortOpen(false);
                                      }}
                                      role="menuitem"
                                      type="button"
                                    >
                                      <ArrowUpDown aria-hidden="true" size={13} />
                                      按此列降序
                                    </button>
                                    <button
                                      className="slack-list-column-menu-item"
                                      onClick={() => openEditColumnDialog(field)}
                                      role="menuitem"
                                      type="button"
                                    >
                                      <Cog aria-hidden="true" size={13} />
                                      编辑列
                                    </button>
                                    <button
                                      className="slack-list-column-menu-item danger"
                                      onClick={() => {
                                        setDeleteColumnCandidate(field);
                                        setActiveColumnMenuFieldId(null);
                                        resetEditColumnState();
                                      }}
                                      role="menuitem"
                                      type="button"
                                    >
                                      <X aria-hidden="true" size={13} />
                                      删除列
                                    </button>
                                  </div>
                                )}
                              </span>
                            </th>
                          ))}
                          <th className="slack-list-due-date-heading" scope="col">截止日期</th>
                          <th className="slack-list-add-column-heading" scope="col">
                            <button
                              aria-expanded={isColumnFormOpen}
                              className="slack-list-add-column-button"
                              onClick={() => {
                                setActiveColumnMenuFieldId(null);
                                setActiveRowMenuItemId(null);
                                setDeleteItemCandidate(undefined);
                                resetEditColumnState();
                                setColumnFormError(undefined);
                                setIsColumnFormOpen((isOpen) => !isOpen);
                              }}
                              type="button"
                            >
                              <Plus aria-hidden="true" size={15} />
                              添加列
                            </button>
                          </th>
                        </tr>
                      </thead>
                    <tbody>
                      {visibleListRows.length === 0 ? (
                        <tr>
                          <td colSpan={renderedTableColumnCount}>
                            <p className="empty-note">
                              {normalizedListSearchQuery ? '没有匹配的条目。' : '暂无条目。在下方点击添加项目，直接开始录入。'}
                            </p>
                          </td>
                        </tr>
                      ) : (
                        visibleListRows.map(({ item }) => {
                          const itemLabel = getChannelListItemLabel(item);

                          return (
                            <tr key={item.id}>
                              <td className="slack-list-check-cell">
                                <input
                                  aria-label={`完成：${itemLabel}`}
                                  checked={item.status === 'done'}
                                  onChange={(event) => {
                                    onUpdateItem(item.id, { status: event.target.checked ? 'done' : 'open' });
                                  }}
                                  type="checkbox"
                                />
                              </td>
                              <td className="slack-list-name-cell">
                                <input
                                  aria-label={`编辑名称：${itemLabel}`}
                                  className="slack-list-cell-input slack-list-name-input"
                                  onKeyDown={handleNameInputKeyDown}
                                  onChange={(event) => handleTitleChange(item, event.target.value)}
                                  placeholder="无标题项目"
                                  ref={item.id === targetFocusItemId ? pendingFocusInputRef : undefined}
                                  value={item.title}
                                />
                              </td>
                              {editableFields.map((field) => {
                                const value = formatChannelListEditableValue(item.fieldValues[field.id]);
                                if (field.type === 'select' || field.type === 'status') {
                                  return (
                                    <td key={field.id}>
                                      <select
                                        aria-label={`编辑${field.label}：${itemLabel}`}
                                        className="slack-list-cell-input"
                                        onChange={(event) => {
                                          onUpdateItem(item.id, { fieldValues: { [field.id]: event.target.value } });
                                        }}
                                        value={value}
                                      >
                                        <option value="">选择</option>
                                        {(field.options ?? []).map((option) => (
                                          <option key={option} value={option}>
                                            {option}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                  );
                                }

                                return (
                                  <td key={field.id}>
                                    <input
                                      aria-label={`编辑${field.label}：${itemLabel}`}
                                      className="slack-list-cell-input"
                                      onChange={(event) => {
                                        onUpdateItem(item.id, { fieldValues: { [field.id]: event.target.value } });
                                      }}
                                      placeholder={getChannelListFieldPlaceholder(field)}
                                      type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                                      value={value}
                                    />
                                  </td>
                                );
                              })}
                              <td className="slack-list-due-date-cell">
                                <input
                                  aria-label={`编辑截止日期：${itemLabel}`}
                                  className="slack-list-cell-input"
                                  onChange={(event) => {
                                    onUpdateItem(item.id, { fieldValues: { dueDate: event.target.value } });
                                  }}
                                  placeholder="添加日期"
                                  type="date"
                                  value={formatChannelListEditableValue(item.fieldValues.dueDate)}
                                />
                              </td>
                              <td className="slack-list-add-column-cell slack-list-row-action-cell">
                                <span className="slack-list-row-action">
                                  <button
                                    aria-expanded={activeRowMenuItemId === item.id}
                                    aria-haspopup="menu"
                                    aria-label={`更多操作：${itemLabel}`}
                                    className="slack-list-row-menu-button"
                                    onClick={() => {
                                      setActiveColumnMenuFieldId(null);
                                      setDeleteColumnCandidate(undefined);
                                      resetEditColumnState();
                                      setIsColumnFormOpen(false);
                                      setColumnFormError(undefined);
                                      setDeleteItemCandidate(undefined);
                                      setActiveRowMenuItemId((current) => (current === item.id ? null : item.id));
                                    }}
                                    type="button"
                                  >
                                    <MoreVertical aria-hidden="true" size={14} />
                                  </button>
                                  {activeRowMenuItemId === item.id && (
                                    <div
                                      aria-label={`${itemLabel} 行操作`}
                                      className="slack-list-column-menu slack-list-row-menu"
                                      role="menu"
                                    >
                                      <button
                                        className="slack-list-column-menu-item danger"
                                        onClick={() => {
                                          setDeleteItemCandidate(item);
                                          setActiveRowMenuItemId(null);
                                        }}
                                        role="menuitem"
                                        type="button"
                                      >
                                        <X aria-hidden="true" size={13} />
                                        删除项目
                                      </button>
                                    </div>
                                  )}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={renderedTableColumnCount}>
                          <button className="slack-list-add-row" onClick={handleAddItem} type="button">
                            <Plus aria-hidden="true" size={15} />
                            添加项目
                          </button>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
                {editColumnCandidate && (
                  <div className="slack-list-confirmation-layer">
                    <form
                      aria-label={`编辑列：${editColumnCandidate.label}`}
                      aria-modal="true"
                      className="slack-list-field-dialog"
                      onSubmit={handleSaveEditedColumn}
                      role="dialog"
                    >
                      <h4>编辑列</h4>
                      <label>
                        <span>列名称</span>
                        <input
                          aria-label="列名称"
                          autoFocus
                          onChange={(event) => {
                            setEditColumnLabel(event.target.value);
                            setEditColumnError(undefined);
                          }}
                          value={editColumnLabel}
                        />
                      </label>
                      <label>
                        <span>列类型</span>
                        <select
                          aria-label="列类型"
                          onChange={(event) => handleEditColumnTypeChange(event.target.value as ChannelListFieldType)}
                          value={editColumnType}
                        >
                          {channelListFieldTypeOptions.map((option) => (
                            <option key={option.type} value={option.type}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      {channelListFieldTypeHasOptions(editColumnType) && (
                        <label className="slack-list-field-dialog-wide">
                          <span>选项</span>
                          <textarea
                            aria-label="选项"
                            onChange={(event) => {
                              setEditColumnOptions(event.target.value);
                              setEditColumnError(undefined);
                            }}
                            rows={4}
                            value={editColumnOptions}
                          />
                        </label>
                      )}
                      {editColumnError && <p className="inline-error">{editColumnError}</p>}
                      <div className="slack-list-confirmation-actions">
                        <button className="ghost-action compact-action" onClick={resetEditColumnState} type="button">
                          取消
                        </button>
                        <button className="primary-action compact" type="submit">
                          保存列
                        </button>
                      </div>
                    </form>
                  </div>
                )}
                {deleteColumnCandidate && (
                  <div className="slack-list-confirmation-layer">
                    <div
                      aria-label={`确认删除列：${deleteColumnCandidate.label}`}
                      aria-modal="true"
                      className="slack-list-confirmation-dialog"
                      role="dialog"
                    >
                      <h4>删除“{deleteColumnCandidate.label}”列？</h4>
                      <p>删除后，这一列会从当前工作表移除，并清理所有条目里的对应字段值。</p>
                      <div className="slack-list-confirmation-actions">
                        <button
                          className="ghost-action compact-action"
                          onClick={() => setDeleteColumnCandidate(undefined)}
                          type="button"
                        >
                          取消
                        </button>
                        <button
                          className="slack-list-danger-button"
                          onClick={() => handleDeleteColumn(deleteColumnCandidate.id)}
                          type="button"
                        >
                          确认删除
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {deleteItemCandidate && (
                  <div className="slack-list-confirmation-layer">
                    <div
                      aria-label={`确认删除项目：${getChannelListItemLabel(deleteItemCandidate)}`}
                      aria-modal="true"
                      className="slack-list-confirmation-dialog"
                      role="dialog"
                    >
                      <h4>删除“{getChannelListItemLabel(deleteItemCandidate)}”项目？</h4>
                      <p>删除后，这条记录会从当前工作表移除。关联讨论和证据引用仍会保留在频道原始记录里。</p>
                      <div className="slack-list-confirmation-actions">
                        <button
                          className="ghost-action compact-action"
                          onClick={() => setDeleteItemCandidate(undefined)}
                          type="button"
                        >
                          取消
                        </button>
                        <button
                          className="slack-list-danger-button"
                          onClick={() => handleDeleteItem(deleteItemCandidate.id)}
                          type="button"
                        >
                          确认删除
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
