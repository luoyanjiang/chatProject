import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import {
  Columns3,
  FileSpreadsheet,
  FolderInput,
  History,
  MoreVertical,
  PanelRightOpen,
  Plus,
  Search,
  Settings2,
  Share2,
  SlidersHorizontal,
  TableProperties,
  X,
} from 'lucide-react';
import type { ChannelList, ChannelListItem, ChannelListSavedView, ChannelWorkspace } from '../domain/types';
import { ChannelArtifactPermissionsPanel } from './ChannelArtifactPermissionsPanel';
import { ChannelListDirectory } from './ChannelListDirectory';
import { ChannelListDirectoryManagerDialog } from './ChannelListDirectoryManagerDialog';
import { ChannelListDialogs } from './ChannelListDialogs';
import { ChannelListHeaderToolbar } from './ChannelListHeaderToolbar';
import { ChannelListItemDetailPanel } from './ChannelListItemDetailPanel';
import { ChannelListTable } from './ChannelListTable';
import { ChannelListVersionHistoryDialog } from './ChannelListVersionHistoryDialog';
import { buildChannelArtifactPageUrl } from './channelArtifactPageModel';
import { downloadChannelListExport } from './channelListExportModel';
import {
  getChannelListDirectoryEntries,
  getChannelListDirectoryPath,
} from './channelListDirectoryModel';
import {
  getChannelListVersions,
  serializeChannelListVersionRef,
  type ChannelListVersionSnapshot,
} from './channelListVersionModel';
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

const createChannelListSavedViewId = (listId: string, savedViews: ChannelListSavedView[]) => {
  const baseId = `list-view-${listId}-${savedViews.length + 1}`;
  if (!savedViews.some((view) => view.id === baseId)) {
    return baseId;
  }

  let suffix = 2;
  while (savedViews.some((view) => view.id === `${baseId}-${suffix}`)) {
    suffix += 1;
  }

  return `${baseId}-${suffix}`;
};

const compactChannelListFieldFilters = (fieldFilters: Record<string, string>) =>
  Object.fromEntries(Object.entries(fieldFilters).filter(([, value]) => value.trim())) as Record<string, string>;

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
  onUpdateList: (listId: string, patch: Partial<Pick<ChannelList, 'activeViewId' | 'directoryPath' | 'fields' | 'permissions' | 'sourceRefs' | 'title' | 'updatedBy' | 'views'>>) => void;
  onUpdateItem: (itemId: string, patch: Partial<Pick<ChannelListItem, 'comments' | 'status' | 'title'>> & { fieldValues?: ChannelListItem['fieldValues'] }) => void;
}) {
  const workspaceMembers = useMemo(() => {
    const members = [...workspace.admins, ...workspace.participants, ...workspace.aiParticipants];
    return Array.from(new Map(members.map((member) => [member.id, member])).values());
  }, [workspace.admins, workspace.aiParticipants, workspace.participants]);
  const workspaceMemberNameById = useMemo(
    () => new Map(workspaceMembers.map((member) => [member.id, member.name])),
    [workspaceMembers],
  );
  const workspaceActorId = workspace.admins[0]?.id ?? workspace.participants[0]?.id ?? workspace.aiParticipants[0]?.id;
  const initialFocusedListId = focusItemId
    ? workspace.listItems.find((item) => item.id === focusItemId)?.listId
    : focusListId;
  const [activeListId, setActiveListId] = useState<string | null>(initialFocusedListId ?? workspace.lists[0]?.id ?? null);
  const [openListIds, setOpenListIds] = useState<string[]>(initialFocusedListId ? [initialFocusedListId] : workspace.lists[0] ? [workspace.lists[0].id] : []);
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
  const [listColumnReorderStatus, setListColumnReorderStatus] = useState('');
  const [isListViewMenuOpen, setIsListViewMenuOpen] = useState(false);
  const [listViewFilter, setListViewFilter] = useState<ChannelListViewFilter>('all');
  const [isListSearchOpen, setIsListSearchOpen] = useState(false);
  const [listSearchQuery, setListSearchQuery] = useState('');
  const [isListSaveViewOpen, setIsListSaveViewOpen] = useState(false);
  const [listSavedViewTitle, setListSavedViewTitle] = useState('');
  const [isListLibraryOpen, setIsListLibraryOpen] = useState(false);
  const [isListFilterOpen, setIsListFilterOpen] = useState(false);
  const [listFieldFilters, setListFieldFilters] = useState<Record<string, string>>({});
  const [isListSortOpen, setIsListSortOpen] = useState(false);
  const [listSort, setListSort] = useState<ChannelListSortState | undefined>();
  const [isListDirectoryOpen, setIsListDirectoryOpen] = useState(false);
  const [isListDirectoryManagerOpen, setIsListDirectoryManagerOpen] = useState(false);
  const [isListMoreOpen, setIsListMoreOpen] = useState(false);
  const [listSidePanelMode, setListSidePanelMode] = useState<ListSidePanelMode | null>(null);
  const [isListVersionHistoryOpen, setIsListVersionHistoryOpen] = useState(false);
  const [selectedListVersionId, setSelectedListVersionId] = useState<string | undefined>();
  const [selectedDetailItemId, setSelectedDetailItemId] = useState<string | undefined>();
  const [pendingFocusItemId, setPendingFocusItemId] = useState<string | undefined>();
  const pendingFocusInputRef = useRef<HTMLInputElement | null>(null);
  const lastFocusedItemIdRef = useRef<string | undefined>(undefined);
  const activeList = workspace.lists.find((list) => list.id === activeListId) ?? workspace.lists[0];
  const visibleOpenListIds = (() => {
    const validListIds = new Set(workspace.lists.map((list) => list.id));
    const filtered = openListIds.filter((listId) => validListIds.has(listId));
    if (activeList?.id && !filtered.includes(activeList.id)) {
      filtered.push(activeList.id);
    }
    return filtered.length > 0 ? filtered : (workspace.lists[0] ? [workspace.lists[0].id] : []);
  })();
  const itemsByListId = new Map<string, ChannelListItem[]>();
  for (const item of workspace.listItems) {
    const items = itemsByListId.get(item.listId) ?? [];
    items.push(item);
    itemsByListId.set(item.listId, items);
  }
  const listItemCountsById = new Map(Array.from(itemsByListId, ([listId, items]) => [listId, items.length]));
  const activeListItems = activeList ? [...(itemsByListId.get(activeList.id) ?? [])].sort((left, right) => left.order - right.order) : [];
  const selectedDetailItem = activeListItems.find((item) => item.id === selectedDetailItemId);
  const activeListRows = activeListItems.map((item) => ({
    item,
    list: activeList,
  }));
  const primaryField = activeList ? getChannelListPrimaryField(activeList) : undefined;
  const primaryFieldDisplayLabel = activeList?.sourceRefs.some((sourceRef) => sourceRef.startsWith('project-requirements:'))
    ? primaryField?.label
    : undefined;
  const editableFields = activeList ? activeList.fields.filter((field) => field.id !== primaryField?.id) : [];
  const filterableFields = editableFields.filter((field) => channelListFieldTypeHasOptions(field.type));
  const savedListViews = activeList?.views ?? [];
  const activeSavedListView = activeList?.activeViewId
    ? savedListViews.find((view) => view.id === activeList.activeViewId)
    : undefined;
  const effectiveListViewFilter = activeSavedListView?.filter ?? listViewFilter;
  const effectiveListFieldFilters = activeSavedListView?.fieldFilters ?? listFieldFilters;
  const activeListFilterCount = filterableFields.filter((field) => Boolean(effectiveListFieldFilters[field.id])).length;
  const activeListViewLabel =
    activeSavedListView?.title ??
    channelListViewOptions.find((option) => option.id === effectiveListViewFilter)?.label ??
    channelListViewOptions[0].label;
  const sortableFields = [
    { id: 'completion', label: '完成' },
    { id: 'name', label: primaryFieldDisplayLabel ?? '名称' },
    ...editableFields.map((field) => ({ id: field.id, label: field.label })),
    { id: 'dueDate', label: '截止日期' },
  ];
  const effectiveListSort = activeSavedListView?.sort ?? listSort;
  const activeListSortFieldLabel = sortableFields.find((field) => field.id === effectiveListSort?.fieldId)?.label;
  const activeListSortLabel =
    effectiveListSort && activeListSortFieldLabel
      ? `按${activeListSortFieldLabel}${effectiveListSort.direction === 'asc' ? '升序' : '降序'}`
      : undefined;
  const effectiveListSearchQuery = activeSavedListView?.searchQuery ?? listSearchQuery;
  const normalizedListSearchQuery = effectiveListSearchQuery.trim().toLowerCase();
  const filteredListRows = activeListRows.filter(({ item }) => {
    if (effectiveListViewFilter === 'done' && item.status !== 'done') {
      return false;
    }
    if (effectiveListViewFilter === 'open' && item.status === 'done') {
      return false;
    }

    const matchesFilters = filterableFields.every((field) => {
      const filterValue = effectiveListFieldFilters[field.id];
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
  const visibleListRows = effectiveListSort
    ? [...filteredListRows].sort((left, right) => {
        const compareResult = compareChannelListSortValues(
          getChannelListSortValue(left.item, effectiveListSort.fieldId),
          getChannelListSortValue(right.item, effectiveListSort.fieldId),
        );
        if (compareResult === 0) {
          return left.item.order - right.item.order;
        }

        return effectiveListSort.direction === 'asc' ? compareResult : -compareResult;
    })
    : filteredListRows;
  const tableColumnCount = editableFields.length + 3;
  const renderedTableColumnCount = tableColumnCount + 1;
  const activeListSourceCount = activeList?.sourceRefs.length ?? 0;
  const activeListTitle = activeList?.title.trim() || '未命名表格';
  const activeListVersions = activeList ? getChannelListVersions(activeList.sourceRefs) : [];
  const selectedListVersion =
    activeListVersions.find((version) => version.id === selectedListVersionId) ?? activeListVersions.at(-1);
  const activeListCreatorLabel = activeList
    ? workspaceMemberNameById.get(activeList.createdBy) ?? activeList.createdBy
    : '';
  const activeListLastEditorLabel = activeList
    ? workspaceMemberNameById.get(activeList.updatedBy ?? activeList.createdBy) ??
      activeList.updatedBy ??
      activeList.createdBy
    : '';
  const activeListUpdatedAtLabel = activeList?.updatedAt.slice(0, 10) ?? '';
  const activeListPathSegments = activeList ? [...getChannelListDirectoryPath(activeList), activeListTitle] : [];
  const listDirectoryEntries = useMemo(() => getChannelListDirectoryEntries(workspace.lists), [workspace.lists]);
  const isSlackListConfigOpen = listSidePanelMode === 'config';
  const isSlackListSidePanelOpen = listSidePanelMode !== null || Boolean(selectedDetailItem);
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
  const updateListWithActor = useCallback(
    (listId: string, patch: Partial<Pick<ChannelList, 'activeViewId' | 'directoryPath' | 'fields' | 'permissions' | 'sourceRefs' | 'title' | 'updatedBy' | 'views'>>) => {
      if (!workspaceActorId) {
        onUpdateList(listId, patch);
        return;
      }

      onUpdateList(listId, {
        ...patch,
        updatedBy: patch.updatedBy ?? workspaceActorId,
      });
    },
    [onUpdateList, workspaceActorId],
  );
  const clearActiveSavedListView = () => {
    if (!activeList?.activeViewId) {
      return;
    }

    updateListWithActor(activeList.id, { activeViewId: undefined });
  };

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

  useEffect(() => {
    if (!isListMoreOpen || typeof document === 'undefined') {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.slack-list-more-shell')) {
        return;
      }

      setIsListMoreOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isListMoreOpen]);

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

  const handleOpenItemDetail = (item: ChannelListItem) => {
    closeOpenListMenus();
    setIsColumnFormOpen(false);
    setDeleteColumnCandidate(undefined);
    setDeleteItemCandidate(undefined);
    setListSidePanelMode(null);
    setSelectedDetailItemId(item.id);
  };

  const handleAddItemComment = (itemId: string, text: string) => {
    const trimmedText = text.trim();
    const item = activeListItems.find((candidate) => candidate.id === itemId);
    if (!item || !trimmedText) {
      return false;
    }

    const authorLabel = workspaceActorId ? workspaceMemberNameById.get(workspaceActorId) ?? workspaceActorId : undefined;
    onUpdateItem(itemId, {
      comments: [
        ...(item.comments ?? []),
        {
          authorLabel,
          createdAt: new Date().toISOString(),
          id: `list-item-comment-${itemId}-${Date.now()}`,
          text: trimmedText,
        },
      ],
    });
    return true;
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
    setOpenListIds((current) => (current.includes(createdListId) ? current : [...current, createdListId]));
    setListSearchQuery('');
    setIsListSaveViewOpen(false);
    setListSavedViewTitle('');
    setListFieldFilters({});
    setListSort(undefined);
    setListViewFilter('all');
    setIsColumnFormOpen(false);
    setListSidePanelMode(null);
    setSelectedDetailItemId(undefined);
    closeOpenListMenus();
    resetEditColumnState();
  };
  const handleSelectList = (listId: string) => {
    setActiveListId(listId);
    setOpenListIds((current) => (current.includes(listId) ? current : [...current, listId]));
    setIsListLibraryOpen(false);
    setIsListMoreOpen(false);
    setActiveColumnMenuFieldId(null);
    setDeleteColumnCandidate(undefined);
    setActiveRowMenuItemId(null);
    setDeleteItemCandidate(undefined);
    resetEditColumnState();
    setIsColumnFormOpen(false);
    setColumnFormError(undefined);
    setListSearchQuery('');
    setIsListSaveViewOpen(false);
    setListSavedViewTitle('');
    setListFieldFilters({});
    setIsListFilterOpen(false);
    setListSort(undefined);
    setIsListSortOpen(false);
    setIsListViewMenuOpen(false);
    setListViewFilter('all');
    setListSidePanelMode(null);
    setSelectedDetailItemId(undefined);
  };
  const handleCloseList = (listId: string) => {
    setOpenListIds((current) => {
      if (current.length <= 1) {
        return current;
      }

      const nextOpenListIds = current.filter((id) => id !== listId);
      if (activeListId === listId) {
        setActiveListId(nextOpenListIds[nextOpenListIds.length - 1] ?? null);
      }
      return nextOpenListIds;
    });
  };
  const handleToggleListLibrary = () => {
    setIsListLibraryOpen((current) => !current);
  };
  const handleToggleListViewMenu = () => {
    closeOpenListMenus();
    setIsListMoreOpen(false);
    setIsListSaveViewOpen(false);
    setIsListViewMenuOpen((isOpen) => !isOpen);
  };
  const handleSelectListViewFilter = (filter: ChannelListViewFilter) => {
    clearActiveSavedListView();
    setListViewFilter(filter);
    setIsListViewMenuOpen(false);
  };
  const handleSelectSavedListView = (viewId: string) => {
    if (!activeList) {
      return;
    }
    const view = savedListViews.find((candidate) => candidate.id === viewId);
    if (!view) {
      return;
    }

    updateListWithActor(activeList.id, { activeViewId: viewId });
    setListViewFilter(view.filter);
    setListFieldFilters(view.fieldFilters ?? {});
    setListSearchQuery(view.searchQuery ?? '');
    setListSort(view.sort);
    setIsListSearchOpen(Boolean(view.searchQuery));
    setListSidePanelMode(null);
    setSelectedDetailItemId(undefined);
    setIsListViewMenuOpen(false);
    setIsListSaveViewOpen(false);
  };
  const handleToggleListSaveView = () => {
    closeOpenListMenus();
    setIsListMoreOpen(false);
    setIsListSaveViewOpen((isOpen) => !isOpen);
  };
  const handleCancelSaveListView = () => {
    setIsListSaveViewOpen(false);
    setListSavedViewTitle('');
  };
  const handleSaveCurrentListView = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeList) {
      return;
    }

    const title = listSavedViewTitle.trim();
    if (!title) {
      return;
    }

    const fieldFilters = compactChannelListFieldFilters(effectiveListFieldFilters);
    const searchQuery = effectiveListSearchQuery.trim();
    const nextView: ChannelListSavedView = {
      filter: effectiveListViewFilter,
      id: createChannelListSavedViewId(activeList.id, savedListViews),
      title,
      ...(Object.keys(fieldFilters).length > 0 ? { fieldFilters } : {}),
      ...(searchQuery ? { searchQuery } : {}),
      ...(effectiveListSort ? { sort: effectiveListSort } : {}),
    };

    updateListWithActor(activeList.id, {
      activeViewId: nextView.id,
      views: [...savedListViews, nextView],
    });
    setListViewFilter(nextView.filter);
    setListFieldFilters(nextView.fieldFilters ?? {});
    setListSearchQuery(nextView.searchQuery ?? '');
    setListSort(nextView.sort);
    setListSavedViewTitle('');
    setIsListSaveViewOpen(false);
    setListSidePanelMode(null);
  };
  const handleToggleListSearch = () => {
    closeOpenListMenus();
    setIsListMoreOpen(false);
    setIsListSaveViewOpen(false);
    setIsListSearchOpen((isOpen) => !isOpen);
  };
  const handleToggleListFilter = () => {
    closeOpenListMenus();
    setIsListMoreOpen(false);
    setIsListSaveViewOpen(false);
    setIsListFilterOpen((isOpen) => !isOpen);
  };
  const handleToggleListSort = () => {
    closeOpenListMenus();
    setIsListMoreOpen(false);
    setIsListSaveViewOpen(false);
    setIsListSortOpen((isOpen) => !isOpen);
  };
  const handleToggleSlackListConfig = () => {
    closeOpenListMenus();
    setIsColumnFormOpen(false);
    setIsListMoreOpen(false);
    setSelectedDetailItemId(undefined);
    setListSidePanelMode((current) => (current === 'config' ? null : 'config'));
  };
  const handleToggleSlackListSharing = () => {
    closeOpenListMenus();
    setIsColumnFormOpen(false);
    setIsListMoreOpen(false);
    setSelectedDetailItemId(undefined);
    setListSidePanelMode((current) => (current === 'sharing' ? null : 'sharing'));
  };
  const handleOpenListVersionHistory = () => {
    setSelectedListVersionId((current) => current ?? activeListVersions.at(-1)?.id);
    setIsListVersionHistoryOpen(true);
    setIsListMoreOpen(false);
  };
  const handleSaveCurrentListVersion = () => {
    if (!activeList) {
      return;
    }

    const version: ChannelListVersionSnapshot = {
      createdAt: new Date().toISOString(),
      fields: activeList.fields,
      id: `list-version-${activeList.id}-${Date.now()}`,
      label: `版本 ${activeListVersions.length + 1}`,
      rows: activeListItems.map((item) => ({
        fieldValues: item.fieldValues,
        order: item.order,
        status: item.status,
        title: item.title,
      })),
      title: activeList.title,
    };
    updateListWithActor(activeList.id, {
      sourceRefs: [...activeList.sourceRefs, serializeChannelListVersionRef(version)],
    });
    setSelectedListVersionId(version.id);
    setIsListVersionHistoryOpen(true);
    setIsListMoreOpen(false);
  };
  const handleRestoreListVersion = (version: ChannelListVersionSnapshot) => {
    if (!activeList) {
      return;
    }

    updateListWithActor(activeList.id, {
      fields: version.fields,
      title: version.title,
    });
    const existingItems = activeListItems.slice().sort((left, right) => left.order - right.order);
    version.rows.forEach((row, index) => {
      const existingItem = existingItems[index];
      if (!existingItem) {
        const createdItemId = onCreateItem(activeList.id);
        if (createdItemId) {
          onUpdateItem(createdItemId, {
            fieldValues: row.fieldValues,
            status: row.status,
            title: row.title,
          });
        }
        return;
      }

      onUpdateItem(existingItem.id, {
        fieldValues: row.fieldValues,
        status: row.status,
        title: row.title,
      });
    });
    existingItems.slice(version.rows.length).forEach((item) => onDeleteItem(item.id));
    setIsListVersionHistoryOpen(false);
  };
  const handleExportList = (format: 'xls' | 'xlsx') => {
    if (!activeList) {
      return;
    }
    downloadChannelListExport(activeList, workspace.listItems, format);
    setIsListMoreOpen(false);
  };
  const handleOpenSlackListSearch = () => {
    closeOpenListMenus();
    setIsListMoreOpen(false);
    setIsListSaveViewOpen(false);
    setIsListSearchOpen(true);
  };
  const handleRenameList = (listId: string, title: string) => {
    updateListWithActor(listId, { title });
  };
  const handleRenameDirectorySegment = (path: string[], title: string) => {
    const nextTitle = title.trim();
    if (!nextTitle) {
      return;
    }

    const prefix = path.join('/');
    for (const list of workspace.lists) {
      const currentPath = getChannelListDirectoryPath(list);
      if (currentPath.slice(0, path.length).join('/') !== prefix) {
        continue;
      }

      updateListWithActor(list.id, {
        directoryPath: [...path.slice(0, -1), nextTitle, ...currentPath.slice(path.length)],
      });
    }
  };
  const handleMoveListToDirectory = (directoryPath: string[]) => {
    if (!activeList) {
      return;
    }

    updateListWithActor(activeList.id, { directoryPath });
    setIsListDirectoryManagerOpen(false);
    setIsListDirectoryOpen(true);
  };
  const handleSetFieldFilter = (fieldId: string, value: string) => {
    clearActiveSavedListView();
    setListFieldFilters((current) => ({
      ...current,
      [fieldId]: value,
    }));
  };
  const handleSearchQueryChange = (query: string) => {
    clearActiveSavedListView();
    setListSearchQuery(query);
  };
  const handleClearSearch = () => {
    clearActiveSavedListView();
    setListSearchQuery('');
  };
  const handleClearFilters = () => {
    clearActiveSavedListView();
    setListFieldFilters({});
  };
  const handleClearSort = () => {
    clearActiveSavedListView();
    setListSort(undefined);
  };
  const handleChangeListSortField = (fieldId: string) => {
    clearActiveSavedListView();
    setListSort(fieldId ? { direction: effectiveListSort?.direction ?? 'asc', fieldId } : undefined);
  };
  const handleChangeListSortDirection = (direction: ChannelListSortDirection) => {
    if (!effectiveListSort) {
      return;
    }

    clearActiveSavedListView();
    setListSort({
      ...effectiveListSort,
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
    updateListWithActor(activeList.id, { fields: [...activeList.fields, field] });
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
    clearActiveSavedListView();
    setListSort({ direction, fieldId });
    setActiveColumnMenuFieldId(null);
    setIsListSortOpen(false);
  };

  const handleReorderColumn = (sourceFieldId: string, targetFieldId: string) => {
    if (!activeList || sourceFieldId === targetFieldId) {
      return;
    }

    const sourceIndex = activeList.fields.findIndex((field) => field.id === sourceFieldId);
    const targetIndex = activeList.fields.findIndex((field) => field.id === targetFieldId);

    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
      return;
    }

    const nextFields = [...activeList.fields];
    const [movedField] = nextFields.splice(sourceIndex, 1);
    nextFields.splice(targetIndex, 0, movedField);
    clearActiveSavedListView();
    updateListWithActor(activeList.id, { fields: nextFields });
    setActiveColumnMenuFieldId(null);
    const visibleFieldPosition =
      nextFields.filter((field) => field.id !== primaryField?.id).findIndex((field) => field.id === movedField.id) +
      1;
    setListColumnReorderStatus(`列顺序已更新：${movedField.label} 已移动到第 ${visibleFieldPosition} 个字段。`);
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

    updateListWithActor(activeList.id, { fields: activeList.fields.filter((field) => field.id !== fieldId) });
    setActiveColumnMenuFieldId(null);
    setDeleteColumnCandidate(undefined);
  };

  const handleDeleteItem = (itemId: string) => {
    onDeleteItem(itemId);
    setActiveRowMenuItemId(null);
    setDeleteItemCandidate(undefined);
    if (selectedDetailItemId === itemId) {
      setSelectedDetailItemId(undefined);
    }
  };

  const handleReorderOpenLists = (sourceListId: string, targetListId: string) => {
    if (sourceListId === targetListId) {
      return;
    }

    setOpenListIds((current) => {
      const validListIds = current.filter((listId) => workspace.lists.some((list) => list.id === listId));
      if (activeList?.id && !validListIds.includes(activeList.id)) {
        validListIds.push(activeList.id);
      }

      const sourceIndex = validListIds.indexOf(sourceListId);
      const targetIndex = validListIds.indexOf(targetListId);
      if (sourceIndex < 0 || targetIndex < 0) {
        return current;
      }

      const nextListIds = [...validListIds];
      const [movedListId] = nextListIds.splice(sourceIndex, 1);
      nextListIds.splice(targetIndex, 0, movedListId);
      return nextListIds;
    });
  };

  const handleOpenListInNewPage = (listId: string) => {
    if (typeof window === 'undefined') {
      return;
    }

    window.open(
      buildChannelArtifactPageUrl({
        artifactId: listId,
        channelId: workspace.channel.id,
        kind: 'list',
      }),
      '_blank',
      'noopener,noreferrer',
    );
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

    updateListWithActor(activeList.id, { fields: nextFields });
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
              <div className={`slack-list-workbench${isListDirectoryOpen ? '' : ' directory-collapsed'}`}>
                {isListDirectoryOpen ? (
                  <ChannelListDirectory
                    activeListId={activeList.id}
                    lists={workspace.lists}
                    onRenameDirectorySegment={handleRenameDirectorySegment}
                    onRenameList={handleRenameList}
                    onSelectList={handleSelectList}
                  />
                ) : null}
                <div className="slack-list-main-column">
                  <ChannelListHeaderToolbar
                    activeList={activeList}
                    activeListCreatorLabel={activeListCreatorLabel}
                    activeListFilterCount={activeListFilterCount}
                    activeListItemCount={activeListItems.length}
                    activeListLastEditorLabel={activeListLastEditorLabel}
                    activeListPathSegments={activeListPathSegments}
                    activeListSortLabel={activeListSortLabel}
                    activeListSourceCount={activeListSourceCount}
                    activeListTitle={activeListTitle}
                    activeListUpdatedAtLabel={activeListUpdatedAtLabel}
                    activeListViewLabel={activeListViewLabel}
                    availableLists={workspace.lists.filter((list) => !visibleOpenListIds.includes(list.id))}
                    filterableFields={filterableFields}
                    isListLibraryOpen={isListLibraryOpen}
                    isListFilterOpen={isListFilterOpen}
                    isListDirectoryOpen={isListDirectoryOpen}
                    isListSaveViewOpen={isListSaveViewOpen}
                    isListSearchOpen={isListSearchOpen}
                    isListSortOpen={isListSortOpen}
                    isListViewMenuOpen={isListViewMenuOpen}
                    listFieldFilters={effectiveListFieldFilters}
                    listItemCountsById={listItemCountsById}
                    listSavedViewTitle={listSavedViewTitle}
                    listSearchQuery={effectiveListSearchQuery}
                    listSort={effectiveListSort}
                    listViewFilter={effectiveListViewFilter}
                    openLists={visibleOpenListIds
                      .map((listId) => workspace.lists.find((list) => list.id === listId))
                      .filter((list): list is ChannelList => Boolean(list))}
                    normalizedListSearchQuery={normalizedListSearchQuery}
                    sortableFields={sortableFields}
                    visibleListRowCount={visibleListRows.length}
                    onCancelSaveListView={handleCancelSaveListView}
                    onChangeListSortDirection={handleChangeListSortDirection}
                    onChangeListSortField={handleChangeListSortField}
                    onClearFilters={handleClearFilters}
                    onClearSearch={handleClearSearch}
                    onClearSort={handleClearSort}
                    onCloseList={handleCloseList}
                    onCreateList={handleCreateList}
                    onOpenListInNewPage={handleOpenListInNewPage}
                    onOpenList={handleSelectList}
                    onReorderOpenLists={handleReorderOpenLists}
                    onSaveListView={handleSaveCurrentListView}
                    onSavedViewTitleChange={setListSavedViewTitle}
                    onSearchQueryChange={handleSearchQueryChange}
                    onSelectList={handleSelectList}
                    onSelectListViewFilter={handleSelectListViewFilter}
                    onSetFieldFilter={handleSetFieldFilter}
                    onToggleListLibrary={handleToggleListLibrary}
                    onToggleListFilter={handleToggleListFilter}
                    onToggleListDirectory={() => setIsListDirectoryOpen((current) => !current)}
                    onToggleListSaveView={handleToggleListSaveView}
                    onToggleListSearch={handleToggleListSearch}
                    onToggleListSort={handleToggleListSort}
                    onToggleListViewMenu={handleToggleListViewMenu}
                    onUpdateTitle={(title) => updateListWithActor(activeList.id, { title })}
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
                      <span className="slack-canvas-action-shell slack-list-more-shell">
                        <button
                          aria-expanded={isListMoreOpen}
                          aria-label="List 更多操作"
                          className={isListMoreOpen ? 'slack-list-icon-button active' : 'slack-list-icon-button'}
                          onClick={() => setIsListMoreOpen((current) => !current)}
                          type="button"
                        >
                          <MoreVertical size={15} aria-hidden="true" />
                        </button>
                        {isListMoreOpen ? (
                          <div className="slack-list-column-menu slack-canvas-document-menu" aria-label="List 更多操作菜单" role="menu">
                            <button onClick={() => handleExportList('xlsx')} role="menuitem" type="button">
                              <FileSpreadsheet size={14} aria-hidden="true" />
                              导出为 XLSX
                            </button>
                            <button onClick={() => handleExportList('xls')} role="menuitem" type="button">
                              <FileSpreadsheet size={14} aria-hidden="true" />
                              导出为 XLS
                            </button>
                            <span className="slack-canvas-document-menu-separator" aria-hidden="true" />
                            <button onClick={handleSaveCurrentListVersion} role="menuitem" type="button">
                              <History size={14} aria-hidden="true" />
                              保存当前版本
                            </button>
                            <button onClick={handleOpenListVersionHistory} role="menuitem" type="button">
                              <History size={14} aria-hidden="true" />
                              版本历史
                            </button>
                            <button onClick={handleToggleSlackListSharing} role="menuitem" type="button">
                              <Share2 size={14} aria-hidden="true" />
                              权限设置
                            </button>
                            <button
                              onClick={() => {
                                setIsListDirectoryManagerOpen(true);
                                setIsListMoreOpen(false);
                              }}
                              role="menuitem"
                              type="button"
                            >
                              <FolderInput size={14} aria-hidden="true" />
                              整理目录
                            </button>
                          </div>
                        ) : null}
                      </span>
                    </div>
                  </section>

                  {savedListViews.length > 0 ? (
                    <div className="slack-list-saved-view-tabs" role="tablist" aria-label="Saved List views">
                      {savedListViews.map((view) => (
                        <button
                          aria-selected={view.id === activeSavedListView?.id}
                          className={view.id === activeSavedListView?.id ? 'active' : undefined}
                          key={view.id}
                          onClick={() => handleSelectSavedListView(view.id)}
                          role="tab"
                          type="button"
                        >
                          {view.title}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <div
                    className={`slack-list-editing-area${isSlackListSidePanelOpen ? ' with-slack-config' : ''}`}
                    role="region"
                    aria-label="List 编辑区"
                  >
                    {listColumnReorderStatus ? (
                      <p className="slack-list-inline-status" role="status">
                        {listColumnReorderStatus}
                      </p>
                    ) : null}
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
                      primaryFieldLabel={primaryFieldDisplayLabel}
                      renderedTableColumnCount={renderedTableColumnCount}
                      targetFocusItemId={targetFocusItemId}
                      visibleListRows={visibleListRows}
                      onAddColumn={handleAddColumn}
                      onAddItem={handleAddItem}
                      onCancelColumnForm={handleCancelColumnForm}
                      onChangeNewColumnLabel={handleNewColumnLabelChange}
                      onChangeNewColumnType={setNewColumnType}
                      onNameInputKeyDown={handleNameInputKeyDown}
                      onOpenItemDetail={handleOpenItemDetail}
                      onOpenEditColumnDialog={openEditColumnDialog}
                      onRequestDeleteColumn={handleRequestDeleteColumn}
                      onRequestDeleteItem={handleRequestDeleteItem}
                      onReorderColumn={handleReorderColumn}
                      onSetColumnSort={handleSetColumnSort}
                      onTitleChange={handleTitleChange}
                      onToggleColumnForm={handleToggleColumnForm}
                      onToggleColumnMenu={handleToggleColumnMenu}
                      onToggleRowMenu={handleToggleRowMenu}
                      onUpdateItem={onUpdateItem}
                    />
                    {selectedDetailItem && activeList ? (
                      <ChannelListItemDetailPanel
                        item={selectedDetailItem}
                        list={activeList}
                        onAddComment={handleAddItemComment}
                        onClose={() => setSelectedDetailItemId(undefined)}
                        onTitleChange={handleTitleChange}
                        onUpdateItem={onUpdateItem}
                      />
                    ) : listSidePanelMode ? (
                      <aside
                        className="slack-list-config-panel floating"
                        aria-label={listSidePanelMode === 'config' ? 'Slack 式 List 配置' : 'Slack 式 List 共享'}
                      >
                        <div className="slack-floating-panel-header">
                          <div>
                            <span>List 辅助栏</span>
                            <strong>{listSidePanelMode === 'config' ? '字段与视图' : '权限'}</strong>
                          </div>
                          <button
                            aria-label="关闭 List 辅助栏"
                            className="icon-button"
                            onClick={() => setListSidePanelMode(null)}
                            type="button"
                          >
                            <X size={15} aria-hidden="true" />
                          </button>
                        </div>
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
                            权限
                          </button>
                        </div>
                        {listSidePanelMode === 'config' ? (
                          <>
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
                                <span>List 权限</span>
                                <strong>{activeListTitle}</strong>
                              </div>
                              <button aria-label="关闭 List 权限" onClick={() => setListSidePanelMode(null)} type="button">
                                <X size={15} aria-hidden="true" />
                              </button>
                            </div>
                            <ChannelArtifactPermissionsPanel
                              artifactTitle={activeListTitle}
                              channel={workspace.channel}
                              kind="list"
                              members={workspaceMembers}
                              onChangePermissions={(permissions) => updateListWithActor(activeList.id, { permissions })}
                              permissions={
                                activeList.permissions ?? {
                                  allowExport: true,
                                  editorMemberIds: [activeList.createdBy],
                                  viewerMemberIds: [],
                                  visibility: 'channel_members',
                                }
                              }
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
                </div>
              </div>
            </>
          )}
        </div>
      )}
      {isListVersionHistoryOpen && activeList ? (
        <ChannelListVersionHistoryDialog
          activeListTitle={activeListTitle}
          currentRowCount={activeListItems.length}
          selectedVersion={selectedListVersion}
          versions={activeListVersions}
          onClose={() => setIsListVersionHistoryOpen(false)}
          onRestoreVersion={handleRestoreListVersion}
          onSaveCurrentVersion={handleSaveCurrentListVersion}
          onSelectVersion={setSelectedListVersionId}
        />
      ) : null}
      {isListDirectoryManagerOpen && activeList ? (
        <ChannelListDirectoryManagerDialog
          activeListTitle={activeListTitle}
          currentPath={getChannelListDirectoryPath(activeList)}
          directoryEntries={listDirectoryEntries}
          onClose={() => setIsListDirectoryManagerOpen(false)}
          onMoveList={handleMoveListToDirectory}
        />
      ) : null}
    </section>
  );
}
