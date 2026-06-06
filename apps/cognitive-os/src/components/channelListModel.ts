import type { ChannelList, ChannelListItem } from '../domain/types';

export type ChannelListFieldType = ChannelList['fields'][number]['type'];
export type ChannelListViewFilter = 'all' | 'done' | 'open';
export type ChannelListSortDirection = 'asc' | 'desc';
export type ChannelListSortState = {
  direction: ChannelListSortDirection;
  fieldId: string;
};

const channelListPrimaryFieldIdByKind: Record<ChannelList['kind'], string> = {
  custom: 'name',
  decision_tracker: 'decision',
  experiment_tracker: 'hypothesis',
  risk_tracker: 'risk',
  signal_tracker: 'source',
};

export const channelListFieldTypeOptions: Array<{ label: string; type: ChannelListFieldType }> = [
  { label: '文本', type: 'text' },
  { label: '状态', type: 'status' },
  { label: '选择', type: 'select' },
  { label: '人员', type: 'user' },
  { label: '日期', type: 'date' },
  { label: '数字', type: 'number' },
  { label: '链接', type: 'url' },
];

export const channelListDefaultFieldOptions: Partial<Record<ChannelListFieldType, string[]>> = {
  select: ['选项 1', '选项 2'],
  status: ['planned', 'running', 'done', 'blocked'],
};

export const channelListViewOptions: Array<{ id: ChannelListViewFilter; label: string }> = [
  { id: 'all', label: '所有项目' },
  { id: 'open', label: '未完成项目' },
  { id: 'done', label: '已完成项目' },
];

export const channelListSortDirectionOptions: Array<{ direction: ChannelListSortDirection; label: string }> = [
  { direction: 'asc', label: '升序' },
  { direction: 'desc', label: '降序' },
];

export function channelListFieldTypeHasOptions(type: ChannelListFieldType) {
  return type === 'select' || type === 'status';
}

export function getChannelListFieldOptionsText(field: ChannelList['fields'][number]) {
  const options = field.options && field.options.length > 0 ? field.options : channelListDefaultFieldOptions[field.type] ?? [];

  return options.join('\n');
}

export function parseChannelListFieldOptions(value: string) {
  const seenOptions = new Set<string>();

  return value
    .split(/[\n,，]/)
    .map((option) => option.trim())
    .filter((option) => {
      if (!option) {
        return false;
      }

      const optionKey = option.toLowerCase();
      if (seenOptions.has(optionKey)) {
        return false;
      }

      seenOptions.add(optionKey);
      return true;
    });
}

export function formatChannelListEditableValue(value: ChannelListItem['fieldValues'][string] | undefined) {
  if (value === undefined || value === null) {
    return '';
  }

  return String(value);
}

export function getChannelListSortValue(item: ChannelListItem, fieldId: string) {
  if (fieldId === 'name') {
    return item.title;
  }
  if (fieldId === 'completion') {
    return item.status;
  }

  return item.fieldValues[fieldId];
}

export function compareChannelListSortValues(
  left: ChannelListItem['fieldValues'][string] | string | undefined,
  right: ChannelListItem['fieldValues'][string] | string | undefined,
) {
  const leftValue = left ?? '';
  const rightValue = right ?? '';
  const leftNumber = typeof leftValue === 'number' ? leftValue : Number.NaN;
  const rightNumber = typeof rightValue === 'number' ? rightValue : Number.NaN;

  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
    return leftNumber - rightNumber;
  }

  return String(leftValue).localeCompare(String(rightValue), 'zh-Hans-CN', {
    numeric: true,
    sensitivity: 'base',
  });
}

export function getChannelListItemLabel(item: ChannelListItem) {
  return item.title.trim() || '无标题项目';
}

export function getChannelListPrimaryField(list: ChannelList) {
  return (
    list.fields.find((field) => field.id === channelListPrimaryFieldIdByKind[list.kind]) ??
    list.fields.find((field) => field.required) ??
    list.fields[0]
  );
}

function createChannelListFieldId(label: string, fields: ChannelList['fields']) {
  const normalized = label
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const baseId = normalized || `field_${fields.length + 1}`;
  const existingIds = new Set(fields.map((field) => field.id));
  let id = baseId;
  let suffix = 2;

  while (existingIds.has(id)) {
    id = `${baseId}_${suffix}`;
    suffix += 1;
  }

  return id;
}

export function createChannelListField(label: string, type: ChannelListFieldType, fields: ChannelList['fields']) {
  const options = channelListDefaultFieldOptions[type];

  return {
    id: createChannelListFieldId(label, fields),
    label,
    type,
    ...(options ? { options } : {}),
  } satisfies ChannelList['fields'][number];
}

export function getChannelListFieldPlaceholder(field: ChannelList['fields'][number]) {
  if (field.type === 'user') {
    return '添加负责人';
  }
  if (field.type === 'date') {
    return '添加日期';
  }
  if (field.type === 'number') {
    return '0';
  }

  return `添加${field.label}`;
}
