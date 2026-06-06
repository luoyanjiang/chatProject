import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent,
} from 'react';
import { ChevronDown, Cog, Plus, X } from 'lucide-react';
import type { ChannelCanvasBlock, ChannelList, ChannelListItem } from '../domain/types';
import {
  getChannelCanvasListRefId,
  serializeChannelCanvasListRef,
} from './channelCanvasBlockModel';
import {
  channelListDefaultFieldOptions,
  channelListFieldTypeHasOptions,
  channelListFieldTypeOptions,
  createChannelListField,
  formatChannelListEditableValue,
  getChannelListFieldOptionsText,
  getChannelListFieldPlaceholder,
  getChannelListItemLabel,
  getChannelListPrimaryField,
  parseChannelListFieldOptions,
  type ChannelListFieldType,
} from './channelListModel';

export function ChannelCanvasListBlockEditor({
  block,
  listItems,
  lists,
  onCreateList,
  onCreateItem,
  onUpdateBlock,
  onUpdateList,
  onUpdateItem,
}: {
  block: ChannelCanvasBlock;
  listItems: ChannelListItem[];
  lists: ChannelList[];
  onCreateList: () => string | undefined;
  onCreateItem: (listId: string) => string | undefined;
  onUpdateBlock: (blockId: string, patch: Partial<Pick<ChannelCanvasBlock, 'body'>>) => void;
  onUpdateList: (listId: string, patch: Partial<Pick<ChannelList, 'fields' | 'title'>>) => void;
  onUpdateItem: (itemId: string, patch: Partial<Pick<ChannelListItem, 'status' | 'title'>> & { fieldValues?: ChannelListItem['fieldValues'] }) => void;
}) {
  const [isFieldFormOpen, setIsFieldFormOpen] = useState(false);
  const [activeFieldMenuId, setActiveFieldMenuId] = useState<string | null>(null);
  const [deleteFieldCandidate, setDeleteFieldCandidate] = useState<ChannelList['fields'][number] | undefined>();
  const [editFieldCandidate, setEditFieldCandidate] = useState<ChannelList['fields'][number] | undefined>();
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<ChannelListFieldType>('text');
  const [fieldFormError, setFieldFormError] = useState<string | undefined>();
  const [editFieldLabel, setEditFieldLabel] = useState('');
  const [editFieldType, setEditFieldType] = useState<ChannelListFieldType>('text');
  const [editFieldOptions, setEditFieldOptions] = useState('');
  const [editFieldError, setEditFieldError] = useState<string | undefined>();
  const [pendingTitleFocusListId, setPendingTitleFocusListId] = useState<string | undefined>();
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const activeLists = lists.filter((list) => list.status === 'active');
  const referencedListId = getChannelCanvasListRefId(block.body);
  const selectedList =
    lists.find((list) => list.id === referencedListId) ?? activeLists[0] ?? lists[0];
  const selectedListTitle = selectedList?.title.trim() || '未命名 List';
  const selectedListItems = selectedList
    ? listItems
        .filter((item) => item.listId === selectedList.id && item.status !== 'archived')
        .sort((left, right) => left.order - right.order || left.createdAt.localeCompare(right.createdAt))
    : [];
  const primaryField = selectedList ? getChannelListPrimaryField(selectedList) : undefined;
  const editableFields = selectedList ? selectedList.fields.filter((field) => field.id !== primaryField?.id) : [];
  const tableColumnCount = editableFields.length + 3;

  const closeFieldMenu = useCallback(() => {
    setActiveFieldMenuId(null);
  }, []);

  useEffect(() => {
    if (!activeFieldMenuId) {
      return;
    }

    const handleDocumentPointerDown = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) {
        return;
      }
      if (target.closest('.slack-canvas-list-embed-column-header, .slack-canvas-list-embed-column-menu')) {
        return;
      }

      closeFieldMenu();
    };

    document.addEventListener('pointerdown', handleDocumentPointerDown, true);

    return () => {
      document.removeEventListener('pointerdown', handleDocumentPointerDown, true);
    };
  }, [activeFieldMenuId, closeFieldMenu]);

  useEffect(() => {
    if (!selectedList || selectedList.id !== pendingTitleFocusListId || !titleInputRef.current) {
      return;
    }

    titleInputRef.current.focus();
    titleInputRef.current.select();
    setPendingTitleFocusListId(undefined);
  }, [pendingTitleFocusListId, selectedList]);

  const resetEditFieldState = () => {
    setEditFieldCandidate(undefined);
    setEditFieldLabel('');
    setEditFieldType('text');
    setEditFieldOptions('');
    setEditFieldError(undefined);
  };

  const openEditFieldDialog = (field: ChannelList['fields'][number]) => {
    setEditFieldCandidate(field);
    setEditFieldLabel(field.label);
    setEditFieldType(field.type);
    setEditFieldOptions(getChannelListFieldOptionsText(field));
    setEditFieldError(undefined);
    setDeleteFieldCandidate(undefined);
    setIsFieldFormOpen(false);
    setFieldFormError(undefined);
    closeFieldMenu();
  };

  const handleTitleChange = (item: ChannelListItem, value: string) => {
    onUpdateItem(item.id, {
      fieldValues: primaryField ? { [primaryField.id]: value } : undefined,
      title: value,
    });
  };

  const handleListTitleChange = (value: string) => {
    if (!selectedList) {
      return;
    }

    onUpdateList(selectedList.id, { title: value });
  };

  const handleAddItem = () => {
    if (selectedList) {
      closeFieldMenu();
      onCreateItem(selectedList.id);
    }
  };

  const handleCreateList = () => {
    closeFieldMenu();
    resetEditFieldState();
    setDeleteFieldCandidate(undefined);
    setFieldFormError(undefined);
    setIsFieldFormOpen(false);

    const listId = onCreateList();
    if (!listId) {
      return;
    }

    setPendingTitleFocusListId(listId);
    onUpdateBlock(block.id, { body: serializeChannelCanvasListRef(listId) });
  };

  const handleListEmbedPointerDown = (event: PointerEvent<HTMLElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    if (target.closest('.slack-canvas-list-embed-column-header, .slack-canvas-list-embed-column-menu')) {
      return;
    }

    closeFieldMenu();
  };

  const handleAddField = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedList) {
      return;
    }

    const label = newFieldLabel.trim();
    if (!label) {
      setFieldFormError('请输入列名称');
      return;
    }
    if (selectedList.fields.some((field) => field.label.trim().toLowerCase() === label.toLowerCase())) {
      setFieldFormError('列名称已存在');
      return;
    }

    const field = createChannelListField(label, newFieldType, selectedList.fields);
    onUpdateList(selectedList.id, { fields: [...selectedList.fields, field] });
    setNewFieldLabel('');
    setNewFieldType('text');
    setFieldFormError(undefined);
    setIsFieldFormOpen(false);
  };

  const handleEditFieldTypeChange = (type: ChannelListFieldType) => {
    setEditFieldType(type);
    setEditFieldError(undefined);

    if (channelListFieldTypeHasOptions(type) && !editFieldOptions.trim()) {
      setEditFieldOptions((channelListDefaultFieldOptions[type] ?? []).join('\n'));
    }
  };

  const handleSaveEditedField = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedList || !editFieldCandidate) {
      return;
    }

    const label = editFieldLabel.trim();
    if (!label) {
      setEditFieldError('请输入列名称');
      return;
    }
    if (
      selectedList.fields.some(
        (field) => field.id !== editFieldCandidate.id && field.label.trim().toLowerCase() === label.toLowerCase(),
      )
    ) {
      setEditFieldError('列名称已存在');
      return;
    }

    const options = channelListFieldTypeHasOptions(editFieldType)
      ? parseChannelListFieldOptions(editFieldOptions)
      : undefined;
    if (channelListFieldTypeHasOptions(editFieldType) && options?.length === 0) {
      setEditFieldError('请至少保留一个选项');
      return;
    }

    const nextFields = selectedList.fields.map((field) => {
      if (field.id !== editFieldCandidate.id) {
        return field;
      }

      const nextField: ChannelList['fields'][number] = {
        ...field,
        label,
        type: editFieldType,
      };
      if (options) {
        nextField.options = options;
      } else {
        delete nextField.options;
      }

      return nextField;
    });

    onUpdateList(selectedList.id, { fields: nextFields });
    resetEditFieldState();
  };

  const handleDeleteField = (fieldId: string) => {
    if (!selectedList || fieldId === primaryField?.id) {
      return;
    }

    onUpdateList(selectedList.id, { fields: selectedList.fields.filter((field) => field.id !== fieldId) });
    setDeleteFieldCandidate(undefined);
    closeFieldMenu();
  };

  if (lists.length === 0) {
    return (
      <section className="slack-canvas-list-embed empty" role="region" aria-label="文档 List：空">
        <p className="empty-note">当前频道还没有可插入的 List。</p>
        <button
          aria-label="新建 List：空"
          className="slack-canvas-list-embed-add-field"
          onClick={handleCreateList}
          type="button"
        >
          <Plus aria-hidden="true" size={14} />
          新建 List
        </button>
      </section>
    );
  }

  if (!selectedList) {
    return null;
  }

  return (
    <section
      className="slack-canvas-list-embed"
      role="region"
      aria-label={`文档 List：${selectedListTitle}`}
      onPointerDown={handleListEmbedPointerDown}
    >
      <div className="slack-canvas-list-embed-header">
        <div>
          <span>List</span>
          <input
            aria-label="文档 List 名称"
            className="slack-canvas-list-embed-title-input"
            onChange={(event) => handleListTitleChange(event.target.value)}
            placeholder="未命名表格"
            ref={titleInputRef}
            value={selectedList.title}
          />
          <small>{selectedListItems.length} 项</small>
        </div>
        <label>
          <span>选择文档 List</span>
          <select
            aria-label="选择文档 List"
            onChange={(event) => {
              resetEditFieldState();
              setDeleteFieldCandidate(undefined);
              closeFieldMenu();
              onUpdateBlock(block.id, { body: serializeChannelCanvasListRef(event.target.value) });
            }}
            value={selectedList.id}
          >
            {lists.map((list) => {
              const listTitle = list.title.trim() || '未命名 List';

              return (
                <option key={list.id} value={list.id}>
                  {listTitle}
                </option>
              );
            })}
          </select>
        </label>
        <button
          aria-label={`新建 List：${selectedListTitle}`}
          className="slack-canvas-list-embed-add-field"
          onClick={handleCreateList}
          type="button"
        >
          <Plus aria-hidden="true" size={14} />
          新建 List
        </button>
        <button
          aria-expanded={isFieldFormOpen}
          aria-label={`添加列：${selectedListTitle}`}
          className="slack-canvas-list-embed-add-field"
          onClick={() => {
            setFieldFormError(undefined);
            setDeleteFieldCandidate(undefined);
            resetEditFieldState();
            closeFieldMenu();
            setIsFieldFormOpen((isOpen) => !isOpen);
          }}
          type="button"
        >
          <Plus aria-hidden="true" size={14} />
          添加列
        </button>
      </div>
      {isFieldFormOpen ? (
        <form className="slack-canvas-list-embed-field-form" onSubmit={handleAddField}>
          <label>
            <span>列名称</span>
            <input
              aria-label="文档 List 列名称"
              autoFocus
              onChange={(event) => {
                setNewFieldLabel(event.target.value);
                setFieldFormError(undefined);
              }}
              placeholder="例如：预算状态"
              value={newFieldLabel}
            />
          </label>
          <label>
            <span>列类型</span>
            <select
              aria-label="文档 List 列类型"
              onChange={(event) => setNewFieldType(event.target.value as ChannelListFieldType)}
              value={newFieldType}
            >
              {channelListFieldTypeOptions.map((option) => (
                <option key={option.type} value={option.type}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button aria-label={`保存列：${selectedListTitle}`} className="primary-action compact" type="submit">
            保存列
          </button>
          <button
            className="ghost-action compact-action"
            onClick={() => {
              setIsFieldFormOpen(false);
              setNewFieldLabel('');
              setNewFieldType('text');
              setFieldFormError(undefined);
            }}
            type="button"
          >
            取消
          </button>
          {fieldFormError ? <p className="inline-error">{fieldFormError}</p> : null}
        </form>
      ) : null}
      <div className="slack-canvas-list-embed-table-wrap">
        <table className="slack-canvas-list-embed-table" aria-label={`文档 List 表：${selectedListTitle}`}>
          <thead>
            <tr>
              <th scope="col">完成</th>
              <th scope="col">{primaryField?.label ?? '名称'}</th>
              {editableFields.map((field) => (
                <th aria-label={field.label} key={field.id} scope="col">
                  <span className="slack-canvas-list-embed-column-header">
                    <button
                      aria-expanded={activeFieldMenuId === field.id}
                      aria-haspopup="menu"
                      aria-label={`列设置：${field.label}`}
                      className="slack-list-column-trigger slack-canvas-list-embed-column-trigger"
                      onClick={() => {
                        setIsFieldFormOpen(false);
                        setFieldFormError(undefined);
                        resetEditFieldState();
                        setDeleteFieldCandidate(undefined);
                        setActiveFieldMenuId((current) => (current === field.id ? null : field.id));
                      }}
                      type="button"
                    >
                      <span>{field.label}</span>
                      <ChevronDown aria-hidden="true" size={12} />
                    </button>
                    {activeFieldMenuId === field.id && (
                      <div
                        aria-label={`${field.label} 列设置`}
                        className="slack-list-column-menu slack-canvas-list-embed-column-menu"
                        role="menu"
                      >
                        <button
                          className="slack-list-column-menu-item"
                          onClick={() => openEditFieldDialog(field)}
                          role="menuitem"
                          type="button"
                        >
                          <Cog aria-hidden="true" size={13} />
                          编辑列
                        </button>
                        <button
                          className="slack-list-column-menu-item danger"
                          onClick={() => {
                            setDeleteFieldCandidate(field);
                            resetEditFieldState();
                            closeFieldMenu();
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
              <th scope="col">截止日期</th>
            </tr>
          </thead>
          <tbody>
            {selectedListItems.length === 0 ? (
              <tr>
                <td colSpan={tableColumnCount}>
                  <p className="empty-note">暂无项目。点击下方添加项目开始录入。</p>
                </td>
              </tr>
            ) : (
              selectedListItems.map((item) => {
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
                        className="slack-list-cell-input slack-list-name-input slack-canvas-list-embed-cell-input"
                        onChange={(event) => handleTitleChange(item, event.target.value)}
                        placeholder="无标题项目"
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
                              className="slack-list-cell-input slack-canvas-list-embed-cell-input"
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
                            className="slack-list-cell-input slack-canvas-list-embed-cell-input"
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
                    <td>
                      <input
                        aria-label={`编辑截止日期：${itemLabel}`}
                        className="slack-list-cell-input slack-canvas-list-embed-cell-input"
                        onChange={(event) => {
                          onUpdateItem(item.id, { fieldValues: { dueDate: event.target.value } });
                        }}
                        type="date"
                        value={formatChannelListEditableValue(item.fieldValues.dueDate)}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={tableColumnCount}>
                <button
                  aria-label={`添加项目：${selectedListTitle}`}
                  className="slack-list-add-row"
                  onClick={handleAddItem}
                  type="button"
                >
                  <Plus aria-hidden="true" size={15} />
                  添加项目
                </button>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      {editFieldCandidate ? (
        <div className="slack-list-confirmation-layer">
          <form
            aria-label={`编辑文档 List 列：${editFieldCandidate.label}`}
            aria-modal="true"
            className="slack-list-field-dialog"
            onSubmit={handleSaveEditedField}
            role="dialog"
          >
            <h4>编辑列</h4>
            <label>
              <span>列名称</span>
              <input
                aria-label="文档 List 编辑列名称"
                autoFocus
                onChange={(event) => {
                  setEditFieldLabel(event.target.value);
                  setEditFieldError(undefined);
                }}
                value={editFieldLabel}
              />
            </label>
            <label>
              <span>列类型</span>
              <select
                aria-label="文档 List 编辑列类型"
                onChange={(event) => handleEditFieldTypeChange(event.target.value as ChannelListFieldType)}
                value={editFieldType}
              >
                {channelListFieldTypeOptions.map((option) => (
                  <option key={option.type} value={option.type}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            {channelListFieldTypeHasOptions(editFieldType) && (
              <label className="slack-list-field-dialog-wide">
                <span>选项</span>
                <textarea
                  aria-label="文档 List 编辑列选项"
                  onChange={(event) => {
                    setEditFieldOptions(event.target.value);
                    setEditFieldError(undefined);
                  }}
                  rows={4}
                  value={editFieldOptions}
                />
              </label>
            )}
            {editFieldError ? <p className="inline-error">{editFieldError}</p> : null}
            <div className="slack-list-confirmation-actions">
              <button className="ghost-action compact-action" onClick={resetEditFieldState} type="button">
                取消
              </button>
              <button
                aria-label={`保存编辑列：${editFieldCandidate.label}`}
                className="primary-action compact"
                type="submit"
              >
                保存列
              </button>
            </div>
          </form>
        </div>
      ) : null}
      {deleteFieldCandidate ? (
        <div className="slack-list-confirmation-layer">
          <div
            aria-label={`删除文档 List 列：${deleteFieldCandidate.label}`}
            aria-modal="true"
            className="slack-list-confirmation-dialog"
            role="dialog"
          >
            <h4>删除“{deleteFieldCandidate.label}”列？</h4>
            <p>删除后，这一列会从当前文档 List 移除，并清理所有项目里的对应字段值。</p>
            <div className="slack-list-confirmation-actions">
              <button
                className="ghost-action compact-action"
                onClick={() => setDeleteFieldCandidate(undefined)}
                type="button"
              >
                取消
              </button>
              <button
                aria-label={`确认删除列：${deleteFieldCandidate.label}`}
                className="slack-list-danger-button"
                onClick={() => handleDeleteField(deleteFieldCandidate.id)}
                type="button"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

