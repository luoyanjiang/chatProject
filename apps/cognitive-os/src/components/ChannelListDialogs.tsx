import { type FormEvent } from 'react';

import type { ChannelList, ChannelListItem } from '../domain/types';
import {
  channelListFieldTypeHasOptions,
  channelListFieldTypeOptions,
  getChannelListItemLabel,
  type ChannelListFieldType,
} from './channelListModel';

export function ChannelListDialogs({
  deleteColumnCandidate,
  deleteItemCandidate,
  editColumnCandidate,
  editColumnError,
  editColumnLabel,
  editColumnOptions,
  editColumnType,
  onCancelDeleteColumn,
  onCancelDeleteItem,
  onCancelEditColumn,
  onDeleteColumn,
  onDeleteItem,
  onEditColumnLabelChange,
  onEditColumnOptionsChange,
  onEditColumnTypeChange,
  onSaveEditedColumn,
}: {
  deleteColumnCandidate: ChannelList['fields'][number] | undefined;
  deleteItemCandidate: ChannelListItem | undefined;
  editColumnCandidate: ChannelList['fields'][number] | undefined;
  editColumnError: string | undefined;
  editColumnLabel: string;
  editColumnOptions: string;
  editColumnType: ChannelListFieldType;
  onCancelDeleteColumn: () => void;
  onCancelDeleteItem: () => void;
  onCancelEditColumn: () => void;
  onDeleteColumn: (fieldId: string) => void;
  onDeleteItem: (itemId: string) => void;
  onEditColumnLabelChange: (label: string) => void;
  onEditColumnOptionsChange: (options: string) => void;
  onEditColumnTypeChange: (type: ChannelListFieldType) => void;
  onSaveEditedColumn: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <>
      {editColumnCandidate && (
        <div className="slack-list-confirmation-layer">
          <form
            aria-label={`编辑列：${editColumnCandidate.label}`}
            aria-modal="true"
            className="slack-list-field-dialog"
            onSubmit={onSaveEditedColumn}
            role="dialog"
          >
            <h4>编辑列</h4>
            <label>
              <span>列名称</span>
              <input
                aria-label="列名称"
                autoFocus
                onChange={(event) => onEditColumnLabelChange(event.target.value)}
                value={editColumnLabel}
              />
            </label>
            <label>
              <span>列类型</span>
              <select
                aria-label="列类型"
                onChange={(event) => onEditColumnTypeChange(event.target.value as ChannelListFieldType)}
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
                  onChange={(event) => onEditColumnOptionsChange(event.target.value)}
                  rows={4}
                  value={editColumnOptions}
                />
              </label>
            )}
            {editColumnError && <p className="inline-error">{editColumnError}</p>}
            <div className="slack-list-confirmation-actions">
              <button className="ghost-action compact-action" onClick={onCancelEditColumn} type="button">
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
              <button className="ghost-action compact-action" onClick={onCancelDeleteColumn} type="button">
                取消
              </button>
              <button
                className="slack-list-danger-button"
                onClick={() => onDeleteColumn(deleteColumnCandidate.id)}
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
              <button className="ghost-action compact-action" onClick={onCancelDeleteItem} type="button">
                取消
              </button>
              <button
                className="slack-list-danger-button"
                onClick={() => onDeleteItem(deleteItemCandidate.id)}
                type="button"
              >
                确认删除
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
