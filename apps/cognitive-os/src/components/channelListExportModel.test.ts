import { describe, expect, it } from 'vitest';
import type { ChannelList, ChannelListItem } from '../domain/types';
import {
  createChannelListExportBlob,
  sanitizeChannelListExportFileName,
} from './channelListExportModel';

const list: ChannelList = {
  channelId: 'channel-sales',
  createdAt: '2026-06-17T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  directoryPath: ['频道清单', '实验跟踪'],
  fields: [
    { id: 'name', label: '名称', type: 'text', required: true },
    { id: 'owner', label: '负责人', type: 'user' },
    { id: 'status', label: '状态', type: 'status', options: ['todo', 'doing', 'done'] },
  ],
  id: 'list-1',
  kind: 'experiment_tracker',
  permissions: {
    allowExport: true,
    editorMemberIds: ['member-sales-owner'],
    viewerMemberIds: [],
    visibility: 'channel_members',
  },
  sourceRefs: [],
  status: 'active',
  title: '项目任务表',
  updatedAt: '2026-06-17T09:00:00.000Z',
  updatedBy: 'member-sales-owner',
};

const items: ChannelListItem[] = [
  {
    channelId: 'channel-sales',
    createdAt: '2026-06-17T09:00:00.000Z',
    createdBy: 'member-sales-owner',
    fieldValues: {
      owner: 'member-sales-owner',
      status: 'doing',
    },
    id: 'item-1',
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId: 'list-1',
    order: 1,
    sourceRefs: ['message:message-sales-2', 'channel:channel-sales'],
    status: 'in_progress',
    title: '补齐 ROI 论据',
    updatedAt: '2026-06-17T09:00:00.000Z',
  },
];

describe('channel list export model', () => {
  it('sanitizes list export file names', () => {
    expect(sanitizeChannelListExportFileName('  A/B: C*D  ')).toBe('A-B--C-D');
    expect(sanitizeChannelListExportFileName('   ')).toBe('未命名表格');
  });

  it('creates xls and xlsx blobs', async () => {
    const xlsBlob = createChannelListExportBlob(list, items, 'xls');
    const xlsxBlob = createChannelListExportBlob(list, items, 'xlsx');
    const xlsText = await xlsBlob.text();

    expect(xlsBlob.type).toBe('application/vnd.ms-excel');
    expect(xlsText).toContain('项目任务表');
    expect(xlsText).toContain('补齐 ROI 论据');
    expect(xlsText).not.toContain('message:message-sales-2');
    expect(xlsText).not.toContain('channel:channel-sales');

    expect(xlsxBlob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const xlsxHeader = new Uint8Array(await xlsxBlob.arrayBuffer()).slice(0, 4);
    expect(Array.from(xlsxHeader)).toEqual([0x50, 0x4b, 0x03, 0x04]);
  });
});
