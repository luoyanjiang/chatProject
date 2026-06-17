import { describe, expect, it } from 'vitest';
import {
  getChannelListVersions,
  parseChannelListVersionRef,
  serializeChannelListVersionRef,
  type ChannelListVersionSnapshot,
} from './channelListVersionModel';

const version: ChannelListVersionSnapshot = {
  createdAt: '2026-06-17T09:00:00.000Z',
  fields: [
    { id: 'name', label: '名称', type: 'text', required: true },
    { id: 'owner', label: '负责人', type: 'user' },
  ],
  id: 'list-version-1',
  label: '版本 1',
  rows: [
    {
      fieldValues: { owner: 'member-sales-owner' },
      order: 1,
      status: 'open',
      title: '补齐 ROI 论据',
    },
  ],
  title: '项目任务表',
};

describe('channel list version model', () => {
  it('serializes and parses list version refs', () => {
    const ref = serializeChannelListVersionRef(version);
    expect(parseChannelListVersionRef(ref)).toEqual(version);
  });

  it('extracts and sorts version refs', () => {
    const refs = [
      serializeChannelListVersionRef({
        ...version,
        createdAt: '2026-06-17T10:00:00.000Z',
        id: 'list-version-2',
        label: '版本 2',
      }),
      'message:message-sales-2',
      serializeChannelListVersionRef(version),
    ];

    expect(getChannelListVersions(refs).map((item) => item.id)).toEqual(['list-version-1', 'list-version-2']);
  });
});
