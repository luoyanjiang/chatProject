import { describe, expect, it } from 'vitest';

import type { ChannelList, ChannelListItem } from './types';
import {
  buildCalendarMonthGrid,
  buildProjectChannelCalendar,
  buildProjectChannelCalendarItems,
  resolveDefaultCalendarMonth,
} from './projectChannelCalendarModel';

const list = (id: string, channelId: string, status: 'active' | 'archived' = 'active'): ChannelList =>
  ({ id, channelId, status } as unknown as ChannelList);

const item = (
  overrides: {
    id: string;
    listId: string;
    status?: ChannelListItem['status'];
    fieldValues?: Record<string, string | number | boolean | null>;
    title?: string;
  },
): ChannelListItem =>
  ({
    id: overrides.id,
    listId: overrides.listId,
    status: overrides.status ?? 'open',
    fieldValues: overrides.fieldValues ?? {},
    title: overrides.title ?? overrides.id,
  } as unknown as ChannelListItem);

const lists = [list('list-req', 'channel-own', 'active'), list('list-archived', 'channel-own', 'archived'), list('list-other', 'channel-other', 'active')];

const listItems = [
  item({ id: 'i-done', listId: 'list-req', status: 'done', fieldValues: { completionDate: '2026-07-03', key: 'OWN-02', title: '履约二' } }),
  item({ id: 'i-due', listId: 'list-req', status: 'open', fieldValues: { completionDate: '2026-07-10', key: 'OWN-07' } }),
  item({ id: 'i-due2', listId: 'list-req', status: 'in_progress', fieldValues: { 截止日期: '2026-07-24', key: 'OWN-09' } }),
  item({ id: 'i-nodate', listId: 'list-req', status: 'open', fieldValues: { key: 'OWN-11' } }),
  item({ id: 'i-archived', listId: 'list-req', status: 'archived', fieldValues: { completionDate: '2026-07-15' } }),
  item({ id: 'i-archived-list', listId: 'list-archived', status: 'open', fieldValues: { completionDate: '2026-07-18' } }),
  item({ id: 'i-other', listId: 'list-other', status: 'open', fieldValues: { completionDate: '2026-07-20' } }),
];

describe('projectChannelCalendarModel', () => {
  it('只收本频道活跃 List 里带日期的 item，done→完成、未完成→截止，跳过无日期/归档/他频道', () => {
    const items = buildProjectChannelCalendarItems('channel-own', lists, listItems);

    expect(items.map((entry) => entry.id)).toEqual(['i-done', 'i-due', 'i-due2']);
    expect(items.find((entry) => entry.id === 'i-done')).toMatchObject({ kind: 'done', date: '2026-07-03', key: 'OWN-02' });
    expect(items.find((entry) => entry.id === 'i-due')).toMatchObject({ kind: 'due', date: '2026-07-10' });
    expect(items.find((entry) => entry.id === 'i-due2')).toMatchObject({ kind: 'due', date: '2026-07-24' });
  });

  it('默认展示 item 最多的月份；无 item 时回退到参考日期所在月（2026-07）', () => {
    expect(resolveDefaultCalendarMonth(buildProjectChannelCalendarItems('channel-own', lists, listItems))).toEqual({
      year: 2026,
      month: 6,
    });
    expect(resolveDefaultCalendarMonth([])).toEqual({ year: 2026, month: 6 });
  });

  it('buildProjectChannelCalendar 汇总默认月 + 全量 item', () => {
    const calendar = buildProjectChannelCalendar('channel-own', lists, listItems);

    expect(calendar).toMatchObject({ year: 2026, month: 6 });
    expect(calendar.items).toHaveLength(3);
  });

  it('月历格子为 6×7、首格是周日、当前月内标记今天、item 落在正确日期', () => {
    const items = buildProjectChannelCalendarItems('channel-own', lists, listItems);
    const grid = buildCalendarMonthGrid(2026, 6, items);

    expect(grid).toHaveLength(42);
    expect(new Date(grid[0].date).getUTCDay()).toBe(0);

    const july1 = grid.find((cell) => cell.date === '2026-07-01');
    expect(july1).toMatchObject({ inCurrentMonth: true, isToday: true });

    const july3 = grid.find((cell) => cell.date === '2026-07-03');
    expect(july3?.items.map((entry) => entry.key)).toEqual(['OWN-02']);

    const placedCount = grid.reduce((total, cell) => total + cell.items.length, 0);
    expect(placedCount).toBe(3);
  });
});
