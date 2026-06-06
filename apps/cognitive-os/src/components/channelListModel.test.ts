import { describe, expect, it } from 'vitest';
import {
  channelListFieldTypeHasOptions,
  compareChannelListSortValues,
  createChannelListField,
  formatChannelListEditableValue,
  getChannelListFieldOptionsText,
  getChannelListFieldPlaceholder,
  getChannelListItemLabel,
  getChannelListPrimaryField,
  getChannelListSortValue,
  parseChannelListFieldOptions,
} from './channelListModel';
import type { ChannelList, ChannelListItem } from '../domain/types';

describe('channel list model', () => {
  it('handles field option defaults and option parsing', () => {
    expect(channelListFieldTypeHasOptions('select')).toBe(true);
    expect(channelListFieldTypeHasOptions('date')).toBe(false);
    expect(parseChannelListFieldOptions('planned, running\nplanned，done')).toEqual(['planned', 'running', 'done']);
    expect(
      getChannelListFieldOptionsText({
        id: 'status',
        label: '状态',
        type: 'status',
      }),
    ).toBe('planned\nrunning\ndone\nblocked');
  });

  it('creates fields with stable ids and default options', () => {
    const fields: ChannelList['fields'] = [{ id: 'status', label: '状态', type: 'status' }];

    expect(createChannelListField('状态', 'status', fields)).toMatchObject({
      id: 'field_2',
      options: ['planned', 'running', 'done', 'blocked'],
      type: 'status',
    });
    expect(createChannelListField('Owner Name', 'user', fields)).toMatchObject({
      id: 'owner_name',
      label: 'Owner Name',
      type: 'user',
    });
  });

  it('formats and sorts list item values', () => {
    const item: ChannelListItem = {
      channelId: 'channel-sales',
      createdAt: '2026-05-23T09:00:00.000Z',
      createdBy: 'member-sales-owner',
      fieldValues: {
        score: 10,
      },
      id: 'list-item-1',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      listId: 'list-1',
      order: 1,
      sourceRefs: [],
      status: 'open',
      title: '',
      updatedAt: '2026-05-23T09:00:00.000Z',
    };

    expect(formatChannelListEditableValue(null)).toBe('');
    expect(formatChannelListEditableValue(10)).toBe('10');
    expect(getChannelListItemLabel(item)).toBe('无标题项目');
    expect(getChannelListSortValue(item, 'name')).toBe('');
    expect(getChannelListSortValue(item, 'completion')).toBe('open');
    expect(getChannelListSortValue(item, 'score')).toBe(10);
    expect(compareChannelListSortValues(2, 10)).toBeLessThan(0);
    expect(compareChannelListSortValues('项目2', '项目10')).toBeLessThan(0);
  });

  it('resolves primary fields and placeholders', () => {
    const list: ChannelList = {
      channelId: 'channel-sales',
      createdAt: '2026-05-23T09:00:00.000Z',
      createdBy: 'member-sales-owner',
      fields: [
        { id: 'owner', label: '负责人', type: 'user' },
        { id: 'hypothesis', label: '假设', type: 'text' },
        { id: 'dueDate', label: '截止日期', type: 'date' },
      ],
      id: 'list-1',
      kind: 'experiment_tracker',
      sourceRefs: [],
      status: 'active',
      title: '验证任务',
      updatedAt: '2026-05-23T09:00:00.000Z',
    };

    expect(getChannelListPrimaryField(list)?.id).toBe('hypothesis');
    expect(getChannelListFieldPlaceholder(list.fields[0])).toBe('添加负责人');
    expect(getChannelListFieldPlaceholder(list.fields[2])).toBe('添加日期');
  });
});
