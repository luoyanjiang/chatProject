import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  Columns3,
  PanelRightOpen,
  Plus,
  Search,
  Settings2,
  Share2,
  SlidersHorizontal,
  TableProperties,
  X,
} from 'lucide-react';
import type { ChannelList, ChannelListItem, ChannelWorkspace } from '../domain/types';
import { ChannelListDialogs } from './ChannelListDialogs';
import { ChannelListHeaderToolbar } from './ChannelListHeaderToolbar';
import { ChannelListTable } from './ChannelListTable';
import { ChannelSharingGovernancePanel } from './ChannelSharingGovernancePanel';
import {
  channelListDefaultFieldOptions,
  channelListFieldTypeHasOptions,
  channelListViewOptions,
  compareChannelListSortValues,
  createChannelListField,
  formatChannelListEditableValue,
  getChannelListFieldOptionsText,
  getChannelListPrimaryField,
  getChannelListSortValue,
  parseChannelListFieldOptions,
  type ChannelListFieldType,
  type ChannelListSortDirection,
  type ChannelListSortState,
  type ChannelListViewFilter,
} from './channelListModel';

type ListSidePanelMode = 'config' | 'sharing';

export function ChannelListsSurface({
  focusListId,
  focusItemId,
  workspace,
  onCreateList,
  onCreateItem,
  onDeleteItem,
  onFocusListSettled,
  onFocusItemSettled,
  onUpdateList,
  onUpdateItem,
}: {
  focusListId?: string;
  focusItemId?: string;
  workspace: ChannelWorkspace;
  onCreateList: () => string | undefined;
  onCreateItem: (listId: string) => string | undefined;
  onDeleteItem: (itemId: string) => void;
  onFocusListSettled?: (listId: string) => void;
  onFocusItemSettled?: (itemId: string) => void;
  onUpdateList: (listId: string, patch: Partial<Pick<ChannelList, 'fields' | 'title'>>) => void;
  onUpdateItem: (itemId: string, patch: Partial<Pick<ChannelListItem, 'status' | 'title'>> & { fieldValues?: ChannelListItem['fieldValues'] }) => void;
}) {
  const initialFocusedListId = focusItemId
    ? workspace.listItems.find((item) => item.id === focusItemId)?.listId
    : focusListId;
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
  const [listSidePanelMode, setListSidePanelMode] = useState<ListSidePanelMode | null>(null);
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
  const isSlackListConfigOpen = listSidePanelMode === 'config';
  const isSlackListSharingOpen = listSidePanelMode === 'sharing';
  const targetFocusItemId = focusItemId && focusItemId !== pendingFocusItemId
    ? focusItemId
    : (pendingFocusItemId ?? focusItemId);
  const targetFocusListId = focusItemId
    ? workspace.listItems.find((item) => item.id === focusItemId)?.listId
    : focusListId;
  const validTargetFocusListId =
    targetFocusListId && workspace.lists.some((list) => list.id === targetFocusListId)
      ? targetFocusListId
      : undefined;
  const [appliedFocusListId, setAppliedFocusListId] = useState<string | undefined>(validTargetFocusListId);
  if (
    validTargetFocusListId &&
    (appliedFocusListId !== validTargetFocusListId || activeListId !== validTargetFocusListId)
  ) {
    setAppliedFocusListId(validTargetFocusListId);
    if (activeListId !== validTargetFocusListId) {
      setActiveListId(validTargetFocusListId);
    }
  }
  const closeOpenListMenus = useCallback(() => {
    setActiveColumnMenuFieldId(null);
    setActiveRowMenuItemId(null);
  }, []);

  useEffect(() => {
    if (!validTargetFocusListId) {
      return;
    }

    onFocusListSettled?.(validTargetFocusListId);
  }, [onFocusListSettled, validTargetFocusListId]);

  useLayoutEffect(() => {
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
    if (pendingFocusItemId !== targetFocusItemId) {
      onFocusItemSettled?.(targetFocusItemId);
    }
  }, [onFocusItemSettled, pendingFocusItemId, targetFocusItemId, visibleListRows.length]);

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
    setListSidePanelMode(null);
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
    setListSidePanelMode(null);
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
  const handleToggleSlackListConfig = () => {
    closeOpenListMenus();
    setIsColumnFormOpen(false);
    setListSidePanelMode((current) => (current === 'config' ? null : 'config'));
  };
  const handleToggleSlackListSharing = () => {
    closeOpenListMenus();
    setIsColumnFormOpen(false);
    setListSidePanelMode((current) => (current === 'sharing' ? null : 'sharing'));
  };
  const handleOpenSlackListSearch = () => {
    closeOpenListMenus();
    setIsListSearchOpen(true);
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

  const handleCancelColumnForm = () => {
    setIsColumnFormOpen(false);
    setNewColumnLabel('');
    setNewColumnType('text');
    setColumnFormError(undefined);
  };

  const handleNewColumnLabelChange = (label: string) => {
    setNewColumnLabel(label);
    setColumnFormError(undefined);
  };

  const handleSetColumnSort = (fieldId: string, direction: ChannelListSortDirection) => {
    setListSort({ direction, fieldId });
    setActiveColumnMenuFieldId(null);
    setIsListSortOpen(false);
  };

  const handleRequestDeleteColumn = (field: ChannelList['fields'][number]) => {
    setDeleteColumnCandidate(field);
    setActiveColumnMenuFieldId(null);
    resetEditColumnState();
  };

  const handleToggleColumnForm = () => {
    setActiveColumnMenuFieldId(null);
    setActiveRowMenuItemId(null);
    setDeleteItemCandidate(undefined);
    resetEditColumnState();
    setColumnFormError(undefined);
    setIsColumnFormOpen((isOpen) => !isOpen);
  };

  const handleToggleColumnMenu = (fieldId: string) => {
    setIsColumnFormOpen(false);
    resetEditColumnState();
    setActiveRowMenuItemId(null);
    setDeleteItemCandidate(undefined);
    setActiveColumnMenuFieldId((current) => (current === fieldId ? null : fieldId));
  };

  const handleRequestDeleteItem = (item: ChannelListItem) => {
    setDeleteItemCandidate(item);
    setActiveRowMenuItemId(null);
  };

  const handleToggleRowMenu = (item: ChannelListItem) => {
    setActiveColumnMenuFieldId(null);
    setDeleteColumnCandidate(undefined);
    resetEditColumnState();
    setIsColumnFormOpen(false);
    setColumnFormError(undefined);
    setDeleteItemCandidate(undefined);
    setActiveRowMenuItemId((current) => (current === item.id ? null : item.id));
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
              <section className="slack-list-action-strip" aria-label="Slack 式 List 操作">
                <div className="slack-list-action-summary">
                  <TableProperties size={16} aria-hidden="true" />
                  <div>
                    <strong>{activeListTitle}</strong>
                    <span>
                      {visibleListRows.length} / {activeListItems.length} 行 · {editableFields.length} 个字段 · {activeListViewLabel}
                    </span>
                  </div>
                </div>
                <div className="slack-list-action-buttons">
                  <button
                    aria-expanded={isSlackListSharingOpen}
                    className={isSlackListSharingOpen ? 'active' : undefined}
                    onClick={handleToggleSlackListSharing}
                    type="button"
                  >
                    <Share2 size={15} aria-hidden="true" />
                    共享
                  </button>
                  <button
                    aria-expanded={isSlackListConfigOpen}
                    className={isSlackListConfigOpen ? 'active' : undefined}
                    onClick={handleToggleSlackListConfig}
                    type="button"
                  >
                    <PanelRightOpen size={15} aria-hidden="true" />
                    字段配置
                  </button>
                  <button onClick={handleOpenSlackListSearch} type="button">
                    <Search size={15} aria-hidden="true" />
                    搜索行
                  </button>
                  <button onClick={handleToggleColumnForm} type="button">
                    <Columns3 size={15} aria-hidden="true" />
                    添加字段
                  </button>
                  <button onClick={handleAddItem} type="button">
                    <Plus size={15} aria-hidden="true" />
                    新增行
                  </button>
                </div>
              </section>

              <div
                className={`slack-list-editing-area${listSidePanelMode ? ' with-slack-config' : ''}`}
                role="region"
                aria-label="List 编辑区"
              >
                <ChannelListTable
                  activeColumnMenuFieldId={activeColumnMenuFieldId}
                  activeRowMenuItemId={activeRowMenuItemId}
                  columnFormError={columnFormError}
                  editableFields={editableFields}
                  isColumnFormOpen={isColumnFormOpen}
                  newColumnLabel={newColumnLabel}
                  newColumnType={newColumnType}
                  normalizedListSearchQuery={normalizedListSearchQuery}
                  pendingFocusInputRef={pendingFocusInputRef}
                  renderedTableColumnCount={renderedTableColumnCount}
                  targetFocusItemId={targetFocusItemId}
                  visibleListRows={visibleListRows}
                  onAddColumn={handleAddColumn}
                  onAddItem={handleAddItem}
                  onCancelColumnForm={handleCancelColumnForm}
                  onChangeNewColumnLabel={handleNewColumnLabelChange}
                  onChangeNewColumnType={setNewColumnType}
                  onNameInputKeyDown={handleNameInputKeyDown}
                  onOpenEditColumnDialog={openEditColumnDialog}
                  onRequestDeleteColumn={handleRequestDeleteColumn}
                  onRequestDeleteItem={handleRequestDeleteItem}
                  onSetColumnSort={handleSetColumnSort}
                  onTitleChange={handleTitleChange}
                  onToggleColumnForm={handleToggleColumnForm}
                  onToggleColumnMenu={handleToggleColumnMenu}
                  onToggleRowMenu={handleToggleRowMenu}
                  onUpdateItem={onUpdateItem}
                />
                {listSidePanelMode ? (
                  <aside
                    className="slack-list-config-panel"
                    aria-label={listSidePanelMode === 'config' ? 'Slack 式 List 配置' : 'Slack 式 List 共享'}
                  >
                    <div className="slack-list-side-panel-tabs" role="tablist" aria-label="List 辅助栏模式">
                      <button
                        aria-selected={listSidePanelMode === 'config'}
                        className={listSidePanelMode === 'config' ? 'active' : undefined}
                        onClick={() => setListSidePanelMode('config')}
                        role="tab"
                        type="button"
                      >
                        配置
                      </button>
                      <button
                        aria-selected={listSidePanelMode === 'sharing'}
                        className={listSidePanelMode === 'sharing' ? 'active' : undefined}
                        onClick={() => setListSidePanelMode('sharing')}
                        role="tab"
                        type="button"
                      >
                        共享
                      </button>
                    </div>
                    {listSidePanelMode === 'config' ? (
                      <>
                        <div className="slack-list-config-header">
                          <div>
                            <span>List 设置</span>
                            <strong>{activeListTitle}</strong>
                          </div>
                          <button aria-label="关闭 List 配置" onClick={() => setListSidePanelMode(null)} type="button">
                            <X size={15} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="slack-list-config-stats" aria-label="List 当前状态">
                          <span>{visibleListRows.length} 可见行</span>
                          <span>{activeListFilterCount} 个筛选</span>
                          <span>{activeListSortLabel ?? '未排序'}</span>
                        </div>
                        <div className="slack-list-config-section">
                          <div className="slack-list-config-section-title">
                            <Settings2 size={14} aria-hidden="true" />
                            <span>字段</span>
                          </div>
                          <div className="slack-list-config-field-list">
                            {activeList.fields.map((field) => {
                              const isPrimaryField = field.id === primaryField?.id;
                              return (
                                <div className="slack-list-config-field" key={field.id}>
                                  <div>
                                    <strong>{field.label}</strong>
                                    <span>
                                      {field.type}
                                      {isPrimaryField ? ' · 主字段' : ''}
                                    </span>
                                  </div>
                                  <div>
                                    <button onClick={() => openEditColumnDialog(field)} type="button">
                                      编辑
                                    </button>
                                    <button
                                      disabled={isPrimaryField}
                                      onClick={() => handleRequestDeleteColumn(field)}
                                      type="button"
                                    >
                                      删除
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                        <div className="slack-list-config-section">
                          <div className="slack-list-config-section-title">
                            <SlidersHorizontal size={14} aria-hidden="true" />
                            <span>视图</span>
                          </div>
                          <div className="slack-list-config-actions">
                            <button onClick={handleOpenSlackListSearch} type="button">
                              打开搜索
                            </button>
                            <button onClick={handleToggleListFilter} type="button">
                              设置筛选
                            </button>
                            <button onClick={handleToggleListSort} type="button">
                              设置排序
                            </button>
                            <button onClick={handleAddItem} type="button">
                              添加项目
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="slack-list-config-header">
                          <div>
                            <span>List 共享</span>
                            <strong>{activeListTitle}</strong>
                          </div>
                          <button aria-label="关闭 List 共享" onClick={() => setListSidePanelMode(null)} type="button">
                            <X size={15} aria-hidden="true" />
                          </button>
                        </div>
                        <ChannelSharingGovernancePanel
                          artifactTitle={activeListTitle}
                          channel={workspace.channel}
                          kind="list"
                          sourceCount={activeListSourceCount}
                        />
                      </>
                    )}
                  </aside>
                ) : null}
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
