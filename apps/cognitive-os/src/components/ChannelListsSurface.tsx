import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { ArrowUpDown, ChevronDown, Cog, MoreVertical, Plus, X } from 'lucide-react';
import type { ChannelList, ChannelListItem, ChannelWorkspace } from '../domain/types';
import { ChannelListDialogs } from './ChannelListDialogs';
import { ChannelListHeaderToolbar } from './ChannelListHeaderToolbar';
import {
  channelListDefaultFieldOptions,
  channelListFieldTypeHasOptions,
  channelListFieldTypeOptions,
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
  const listItemCountsById = new Map(Array.from(itemsByListId, ([listId, items]) => [listId, items.length]));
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
  const handleSelectList = (listId: string) => {
    setActiveListId(listId);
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
  };
  const handleToggleListViewMenu = () => {
    closeOpenListMenus();
    setIsListViewMenuOpen((isOpen) => !isOpen);
  };
  const handleSelectListViewFilter = (filter: ChannelListViewFilter) => {
    setListViewFilter(filter);
    setIsListViewMenuOpen(false);
  };
  const handleToggleListSearch = () => {
    closeOpenListMenus();
    setIsListSearchOpen((isOpen) => !isOpen);
  };
  const handleToggleListFilter = () => {
    closeOpenListMenus();
    setIsListFilterOpen((isOpen) => !isOpen);
  };
  const handleToggleListSort = () => {
    closeOpenListMenus();
    setIsListSortOpen((isOpen) => !isOpen);
  };
  const handleSetFieldFilter = (fieldId: string, value: string) => {
    setListFieldFilters((current) => ({
      ...current,
      [fieldId]: value,
    }));
  };
  const handleChangeListSortField = (fieldId: string) => {
    setListSort(fieldId ? { direction: listSort?.direction ?? 'asc', fieldId } : undefined);
  };
  const handleChangeListSortDirection = (direction: ChannelListSortDirection) => {
    if (!listSort) {
      return;
    }

    setListSort({
      ...listSort,
      direction,
    });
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
              <ChannelListHeaderToolbar
                activeList={activeList}
                activeListFilterCount={activeListFilterCount}
                activeListItemCount={activeListItems.length}
                activeListSortLabel={activeListSortLabel}
                activeListSourceCount={activeListSourceCount}
                activeListTitle={activeListTitle}
                activeListViewLabel={activeListViewLabel}
                filterableFields={filterableFields}
                isListFilterOpen={isListFilterOpen}
                isListSearchOpen={isListSearchOpen}
                isListSortOpen={isListSortOpen}
                isListViewMenuOpen={isListViewMenuOpen}
                listFieldFilters={listFieldFilters}
                listItemCountsById={listItemCountsById}
                listSearchQuery={listSearchQuery}
                listSort={listSort}
                listViewFilter={listViewFilter}
                lists={workspace.lists}
                normalizedListSearchQuery={normalizedListSearchQuery}
                sortableFields={sortableFields}
                visibleListRowCount={visibleListRows.length}
                onChangeListSortDirection={handleChangeListSortDirection}
                onChangeListSortField={handleChangeListSortField}
                onClearFilters={() => setListFieldFilters({})}
                onClearSearch={() => setListSearchQuery('')}
                onClearSort={() => setListSort(undefined)}
                onCreateList={handleCreateList}
                onSearchQueryChange={setListSearchQuery}
                onSelectList={handleSelectList}
                onSelectListViewFilter={handleSelectListViewFilter}
                onSetFieldFilter={handleSetFieldFilter}
                onToggleListFilter={handleToggleListFilter}
                onToggleListSearch={handleToggleListSearch}
                onToggleListSort={handleToggleListSort}
                onToggleListViewMenu={handleToggleListViewMenu}
                onUpdateTitle={(title) => onUpdateList(activeList.id, { title })}
              />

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
                <ChannelListDialogs
                  deleteColumnCandidate={deleteColumnCandidate}
                  deleteItemCandidate={deleteItemCandidate}
                  editColumnCandidate={editColumnCandidate}
                  editColumnError={editColumnError}
                  editColumnLabel={editColumnLabel}
                  editColumnOptions={editColumnOptions}
                  editColumnType={editColumnType}
                  onCancelDeleteColumn={() => setDeleteColumnCandidate(undefined)}
                  onCancelDeleteItem={() => setDeleteItemCandidate(undefined)}
                  onCancelEditColumn={resetEditColumnState}
                  onDeleteColumn={handleDeleteColumn}
                  onDeleteItem={handleDeleteItem}
                  onEditColumnLabelChange={(label) => {
                    setEditColumnLabel(label);
                    setEditColumnError(undefined);
                  }}
                  onEditColumnOptionsChange={(options) => {
                    setEditColumnOptions(options);
                    setEditColumnError(undefined);
                  }}
                  onEditColumnTypeChange={handleEditColumnTypeChange}
                  onSaveEditedColumn={handleSaveEditedColumn}
                />
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
