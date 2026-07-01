import { useRef, useState } from 'react';
import type { DragEvent, FormEvent, KeyboardEvent, MouseEvent, RefObject } from 'react';
import { ArrowUpDown, ChevronDown, Cog, MoreVertical, PanelRightOpen, Plus, X } from 'lucide-react';

import type { ChannelList, ChannelListItem } from '../domain/types';
import {
  channelListFieldTypeOptions,
  formatChannelListEditableValue,
  getChannelListFieldPlaceholder,
  getChannelListItemLabel,
  type ChannelListFieldType,
  type ChannelListSortDirection,
} from './channelListModel';

interface ChannelListTableRow {
  item: ChannelListItem;
  list: ChannelList;
}

export function ChannelListTable({
  activeColumnMenuFieldId,
  activeRowMenuItemId,
  columnFormError,
  editableFields,
  isColumnFormOpen,
  newColumnLabel,
  newColumnType,
  normalizedListSearchQuery,
  pendingFocusInputRef,
  primaryFieldLabel,
  renderedTableColumnCount,
  targetFocusItemId,
  visibleListRows,
  onAddColumn,
  onAddItem,
  onCancelColumnForm,
  onChangeNewColumnLabel,
  onChangeNewColumnType,
  onNameInputKeyDown,
  onOpenItemDetail,
  onOpenEditColumnDialog,
  onRequestDeleteColumn,
  onRequestDeleteItem,
  onReorderColumn,
  onSetColumnSort,
  onTitleChange,
  onToggleColumnForm,
  onToggleColumnMenu,
  onToggleRowMenu,
  onUpdateItem,
}: {
  activeColumnMenuFieldId: string | null;
  activeRowMenuItemId: string | null;
  columnFormError?: string;
  editableFields: ChannelList['fields'];
  isColumnFormOpen: boolean;
  newColumnLabel: string;
  newColumnType: ChannelListFieldType;
  normalizedListSearchQuery: string;
  pendingFocusInputRef: RefObject<HTMLInputElement | null>;
  primaryFieldLabel?: string;
  renderedTableColumnCount: number;
  targetFocusItemId?: string;
  visibleListRows: ChannelListTableRow[];
  onAddColumn: (event: FormEvent<HTMLFormElement>) => void;
  onAddItem: () => void;
  onCancelColumnForm: () => void;
  onChangeNewColumnLabel: (label: string) => void;
  onChangeNewColumnType: (type: ChannelListFieldType) => void;
  onNameInputKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  onOpenItemDetail: (item: ChannelListItem) => void;
  onOpenEditColumnDialog: (field: ChannelList['fields'][number]) => void;
  onRequestDeleteColumn: (field: ChannelList['fields'][number]) => void;
  onRequestDeleteItem: (item: ChannelListItem) => void;
  onReorderColumn: (sourceFieldId: string, targetFieldId: string) => void;
  onSetColumnSort: (fieldId: string, direction: ChannelListSortDirection) => void;
  onTitleChange: (item: ChannelListItem, value: string) => void;
  onToggleColumnForm: () => void;
  onToggleColumnMenu: (fieldId: string) => void;
  onToggleRowMenu: (item: ChannelListItem) => void;
  onUpdateItem: (
    itemId: string,
    patch: Partial<Pick<ChannelListItem, 'status' | 'title'>> & { fieldValues?: ChannelListItem['fieldValues'] },
  ) => void;
}) {
  const draggedColumnFieldIdRef = useRef<string | null>(null);
  const [draggedColumnFieldId, setDraggedColumnFieldId] = useState<string | null>(null);
  const [dragOverColumnFieldId, setDragOverColumnFieldId] = useState<string | null>(null);
  const clearColumnDragState = () => {
    draggedColumnFieldIdRef.current = null;
    setDraggedColumnFieldId(null);
    setDragOverColumnFieldId(null);
  };
  const handleColumnDragStart = (
    event: DragEvent<HTMLButtonElement | HTMLTableCellElement>,
    field: ChannelList['fields'][number],
  ) => {
    draggedColumnFieldIdRef.current = field.id;
    setDraggedColumnFieldId(field.id);
    setDragOverColumnFieldId(field.id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', field.id);
  };
  const handleColumnDragOver = (event: DragEvent<HTMLButtonElement | HTMLTableCellElement>, fieldId: string) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    setDragOverColumnFieldId(fieldId);
  };
  const handleColumnDrop = (event: DragEvent<HTMLButtonElement | HTMLTableCellElement>, targetFieldId: string) => {
    event.preventDefault();
    const sourceFieldId =
      draggedColumnFieldIdRef.current ?? draggedColumnFieldId ?? event.dataTransfer.getData('text/plain');

    if (sourceFieldId && sourceFieldId !== targetFieldId) {
      onReorderColumn(sourceFieldId, targetFieldId);
    }

    clearColumnDragState();
  };
  const handleColumnMouseDown = (
    event: MouseEvent<HTMLButtonElement | HTMLTableCellElement>,
    field: ChannelList['fields'][number],
  ) => {
    if (event.button !== 0) {
      return;
    }

    draggedColumnFieldIdRef.current = field.id;
    setDraggedColumnFieldId(field.id);
    setDragOverColumnFieldId(field.id);
  };
  const handleColumnMouseEnter = (fieldId: string) => {
    if (!draggedColumnFieldIdRef.current) {
      return;
    }

    setDragOverColumnFieldId(fieldId);
  };
  const handleColumnMouseUp = (targetFieldId: string) => {
    const sourceFieldId = draggedColumnFieldIdRef.current;

    if (sourceFieldId && sourceFieldId !== targetFieldId) {
      onReorderColumn(sourceFieldId, targetFieldId);
    }

    clearColumnDragState();
  };

  return (
    <div className="channel-list-table-layout">
      <div className="channel-list-table-wrap slack-list-grid-table">
        {isColumnFormOpen && (
          <form className="slack-list-column-form" onSubmit={onAddColumn}>
            <label>
              <span>列名称</span>
              <input
                aria-label="列名称"
                autoFocus
                onChange={(event) => onChangeNewColumnLabel(event.target.value)}
                placeholder="例如：预算状态"
                value={newColumnLabel}
              />
            </label>
            <label>
              <span>列类型</span>
              <select
                aria-label="列类型"
                onChange={(event) => onChangeNewColumnType(event.target.value as ChannelListFieldType)}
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
            <button className="ghost-action compact-action" onClick={onCancelColumnForm} type="button">
              取消
            </button>
            {columnFormError && <p className="inline-error">{columnFormError}</p>}
          </form>
        )}
        <table className="channel-list-table slack-list-table" aria-label="Lists 记录表">
          <thead>
            <tr>
              <th scope="col">完成</th>
              <th scope="col">{primaryFieldLabel ?? '名称'}</th>
              {editableFields.map((field) => {
                const columnHeaderClassName = [
                  'slack-list-column-draggable',
                  draggedColumnFieldId === field.id ? 'dragging' : '',
                  dragOverColumnFieldId === field.id && draggedColumnFieldId !== field.id ? 'drag-over' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <th
                    aria-label={field.label}
                    className={columnHeaderClassName}
                    data-field-id={field.id}
                    draggable
                    key={field.id}
                    onDragEnd={clearColumnDragState}
                    onDragLeave={() => setDragOverColumnFieldId((current) => (current === field.id ? null : current))}
                    onDragOver={(event) => handleColumnDragOver(event, field.id)}
                    onDragStart={(event) => handleColumnDragStart(event, field)}
                    onDrop={(event) => handleColumnDrop(event, field.id)}
                    onMouseDown={(event) => handleColumnMouseDown(event, field)}
                    onMouseEnter={() => handleColumnMouseEnter(field.id)}
                    onMouseUp={() => handleColumnMouseUp(field.id)}
                    scope="col"
                    title="拖拽调整列顺序"
                  >
                    <span className="slack-list-column-header">
                      <button
                        aria-expanded={activeColumnMenuFieldId === field.id}
                        aria-haspopup="menu"
                        className="slack-list-column-trigger"
                        data-field-id={field.id}
                        draggable
                        onClick={() => onToggleColumnMenu(field.id)}
                        onDragEnd={clearColumnDragState}
                        onDragLeave={() =>
                          setDragOverColumnFieldId((current) => (current === field.id ? null : current))
                        }
                        onDragOver={(event) => handleColumnDragOver(event, field.id)}
                        onDragStart={(event) => handleColumnDragStart(event, field)}
                        onDrop={(event) => handleColumnDrop(event, field.id)}
                        onMouseDown={(event) => handleColumnMouseDown(event, field)}
                        onMouseEnter={() => handleColumnMouseEnter(field.id)}
                        onMouseUp={() => handleColumnMouseUp(field.id)}
                        title="拖拽调整列顺序"
                        type="button"
                      >
                        <span>{field.label}</span>
                        <ChevronDown aria-hidden="true" size={12} />
                      </button>
                      {activeColumnMenuFieldId === field.id && (
                        <div className="slack-list-column-menu" role="menu" aria-label={`${field.label} 列设置`}>
                          <button
                            className="slack-list-column-menu-item"
                            onClick={() => onSetColumnSort(field.id, 'asc')}
                            role="menuitem"
                            type="button"
                          >
                            <ArrowUpDown aria-hidden="true" size={13} />
                            按此列升序
                          </button>
                          <button
                            className="slack-list-column-menu-item"
                            onClick={() => onSetColumnSort(field.id, 'desc')}
                            role="menuitem"
                            type="button"
                          >
                            <ArrowUpDown aria-hidden="true" size={13} />
                            按此列降序
                          </button>
                          <button
                            className="slack-list-column-menu-item"
                            onClick={() => onOpenEditColumnDialog(field)}
                            role="menuitem"
                            type="button"
                          >
                            <Cog aria-hidden="true" size={13} />
                            编辑列
                          </button>
                          <button
                            className="slack-list-column-menu-item danger"
                            onClick={() => onRequestDeleteColumn(field)}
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
                );
              })}
              <th className="slack-list-due-date-heading" scope="col">截止日期</th>
              <th className="slack-list-add-column-heading" scope="col">
                <button
                  aria-expanded={isColumnFormOpen}
                  className="slack-list-add-column-button"
                  onClick={onToggleColumnForm}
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
                      <div className="slack-list-name-control">
                        <button
                          aria-label={`打开项目详情：${itemLabel}`}
                          className="slack-list-item-detail-button"
                          onClick={() => onOpenItemDetail(item)}
                          title="打开项目详情"
                          type="button"
                        >
                          <PanelRightOpen aria-hidden="true" size={14} />
                        </button>
                        <input
                          aria-label={`编辑${primaryFieldLabel ?? '名称'}：${itemLabel}`}
                          className="slack-list-cell-input slack-list-name-input"
                          onKeyDown={onNameInputKeyDown}
                          onChange={(event) => onTitleChange(item, event.target.value)}
                          placeholder="无标题项目"
                          ref={item.id === targetFocusItemId ? pendingFocusInputRef : undefined}
                          value={item.title}
                        />
                      </div>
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
                          onClick={() => onToggleRowMenu(item)}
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
                              onClick={() => onRequestDeleteItem(item)}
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
                <button className="slack-list-add-row" onClick={onAddItem} type="button">
                  <Plus aria-hidden="true" size={15} />
                  添加项目
                </button>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
