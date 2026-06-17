import type { ChannelList, ChannelListItem } from '../domain/types';

export type ChannelListVersionRowSnapshot = Pick<ChannelListItem, 'fieldValues' | 'order' | 'status' | 'title'>;

export type ChannelListVersionSnapshot = {
  createdAt: string;
  fields: ChannelList['fields'];
  id: string;
  label: string;
  rows: ChannelListVersionRowSnapshot[];
  title: string;
};

export const channelListVersionRefPrefix = 'list-version:';

export const serializeChannelListVersionRef = (version: ChannelListVersionSnapshot) =>
  `${channelListVersionRefPrefix}${encodeURIComponent(JSON.stringify(version))}`;

export const parseChannelListVersionRef = (ref: string): ChannelListVersionSnapshot | undefined => {
  if (!ref.startsWith(channelListVersionRefPrefix)) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(decodeURIComponent(ref.slice(channelListVersionRefPrefix.length))) as Partial<ChannelListVersionSnapshot>;
    if (!parsed.id || !parsed.label || !parsed.createdAt || !Array.isArray(parsed.fields) || !Array.isArray(parsed.rows)) {
      return undefined;
    }

    return {
      createdAt: parsed.createdAt,
      fields: parsed.fields,
      id: parsed.id,
      label: parsed.label,
      rows: parsed.rows.flatMap((row, index) => {
        if (typeof row !== 'object' || row === null) {
          return [];
        }

        return [
          {
            fieldValues:
              typeof row.fieldValues === 'object' && row.fieldValues
                ? (row.fieldValues as ChannelListVersionRowSnapshot['fieldValues'])
                : {},
            order: typeof row.order === 'number' ? row.order : index + 1,
            status:
              row.status === 'archived' || row.status === 'done' || row.status === 'in_progress'
                ? row.status
                : 'open',
            title: typeof row.title === 'string' ? row.title : '无标题项目',
          },
        ];
      }),
      title: typeof parsed.title === 'string' ? parsed.title : '未命名表格',
    };
  } catch {
    return undefined;
  }
};

export const getChannelListVersions = (sourceRefs: string[]) =>
  sourceRefs
    .map(parseChannelListVersionRef)
    .filter((version): version is ChannelListVersionSnapshot => Boolean(version))
    .sort((first, second) => first.createdAt.localeCompare(second.createdAt));

export const formatChannelListVersionTime = (createdAt: string) => {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) {
    return createdAt;
  }

  return `${date.toLocaleDateString('zh-CN')} ${date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};
