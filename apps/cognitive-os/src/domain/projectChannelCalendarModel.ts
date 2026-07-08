import type { ChannelList, ChannelListItem } from './types';
import {
  getListFieldText,
  parseListDateValue,
  projectTrackingReferenceDateMs,
} from './projectPriorityTrackingModel';

/**
 * 项目频道「日历」tab 的数据模型。
 *
 * 口径：只读**本项目频道**里各活跃 List 的 item——
 *   - 已完成 item（status = done）落在其完成/截止日期，标记为 `done`；
 *   - 未完成 item 落在其计划截止日期，标记为 `due`。
 * 日期只认这些 item 已有的日期字段（完成日期 / 截止日期 / dueDate…），不伪造。
 * 没有日期字段的 item 不进日历。launch / review 预留给后续里程碑接入。
 */
export type ProjectCalendarItemKind = 'done' | 'due' | 'launch' | 'review';

export interface ProjectCalendarItem {
  id: string;
  title: string;
  key?: string;
  /** 该标记落在的日期，ISO `YYYY-MM-DD`。 */
  date: string;
  kind: ProjectCalendarItemKind;
}

export interface ProjectChannelCalendarMonth {
  /** 默认展示的年份，例如 2026。 */
  year: number;
  /** 默认展示的月份，0 基（0 = 一月）。 */
  month: number;
  /** 本项目全部带日期的 item（跨月），供组件在切月时筛选。 */
  items: ProjectCalendarItem[];
}

export interface ProjectCalendarCell {
  /** ISO `YYYY-MM-DD`。 */
  date: string;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  items: ProjectCalendarItem[];
}

const DAY_MS = 86_400_000;

const DUE_DATE_ALIASES = ['完成日期', '截止日期', 'dueDate', 'endDate', 'completionDate', 'targetDate'];
const TITLE_ALIASES = ['标题', 'title', '需求标题', 'name'];
const KEY_ALIASES = ['Key', 'key', '需求 Key', 'requirementKey'];

export const projectCalendarItemKindLabel: Record<ProjectCalendarItemKind, string> = {
  done: '完成',
  due: '截止',
  launch: '上线',
  review: '复盘',
};

const toIsoDate = (ms: number): string => {
  const date = new Date(ms);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

/** 收集本项目频道内所有活跃 List 里带日期的 item，映射成日历标记。 */
export function buildProjectChannelCalendarItems(
  channelId: string,
  lists: ChannelList[],
  listItems: ChannelListItem[],
): ProjectCalendarItem[] {
  const channelListIds = new Set(
    lists
      .filter((list) => list.channelId === channelId && list.status === 'active')
      .map((list) => list.id),
  );

  const items: ProjectCalendarItem[] = [];

  for (const item of listItems) {
    if (!channelListIds.has(item.listId) || item.status === 'archived') {
      continue;
    }

    const dueMs = parseListDateValue(getListFieldText(item, DUE_DATE_ALIASES));

    if (typeof dueMs !== 'number') {
      continue;
    }

    items.push({
      id: item.id,
      title: getListFieldText(item, TITLE_ALIASES) || item.title,
      key: getListFieldText(item, KEY_ALIASES) || undefined,
      date: toIsoDate(dueMs),
      kind: item.status === 'done' ? 'done' : 'due',
    });
  }

  items.sort(
    (left, right) =>
      left.date.localeCompare(right.date) ||
      (left.key ?? left.title).localeCompare(right.key ?? right.title, 'zh-Hans-CN'),
  );

  return items;
}

/** 默认展示 item 最多的那个月；无 item 时回退到参考日期所在月。 */
export function resolveDefaultCalendarMonth(
  items: ProjectCalendarItem[],
  fallbackMs: number = projectTrackingReferenceDateMs,
): { year: number; month: number } {
  if (items.length > 0) {
    const countByYearMonth = new Map<string, number>();

    for (const item of items) {
      const yearMonth = item.date.slice(0, 7);
      countByYearMonth.set(yearMonth, (countByYearMonth.get(yearMonth) ?? 0) + 1);
    }

    let bestYearMonth = items[0].date.slice(0, 7);
    let bestCount = -1;

    for (const [yearMonth, count] of countByYearMonth) {
      if (count > bestCount || (count === bestCount && yearMonth < bestYearMonth)) {
        bestCount = count;
        bestYearMonth = yearMonth;
      }
    }

    const [year, month] = bestYearMonth.split('-').map(Number);

    return { year, month: month - 1 };
  }

  const fallback = new Date(fallbackMs);

  return { year: fallback.getUTCFullYear(), month: fallback.getUTCMonth() };
}

export function buildProjectChannelCalendar(
  channelId: string,
  lists: ChannelList[],
  listItems: ChannelListItem[],
): ProjectChannelCalendarMonth {
  const items = buildProjectChannelCalendarItems(channelId, lists, listItems);
  const { year, month } = resolveDefaultCalendarMonth(items);

  return { year, month, items };
}

/** 构建某年某月的 6×7 月历格子（含跨月补格、今天标记、每格 item）。 */
export function buildCalendarMonthGrid(
  year: number,
  month: number,
  items: ProjectCalendarItem[],
  todayIso: string = toIsoDate(projectTrackingReferenceDateMs),
): ProjectCalendarCell[] {
  const itemsByDate = new Map<string, ProjectCalendarItem[]>();

  for (const item of items) {
    const bucket = itemsByDate.get(item.date);

    if (bucket) {
      bucket.push(item);
    } else {
      itemsByDate.set(item.date, [item]);
    }
  }

  const firstOfMonth = Date.UTC(year, month, 1);
  const leadingWeekday = new Date(firstOfMonth).getUTCDay();
  const gridStart = firstOfMonth - leadingWeekday * DAY_MS;

  const cells: ProjectCalendarCell[] = [];

  for (let offset = 0; offset < 42; offset += 1) {
    const ms = gridStart + offset * DAY_MS;
    const date = new Date(ms);
    const iso = toIsoDate(ms);

    cells.push({
      date: iso,
      day: date.getUTCDate(),
      inCurrentMonth: date.getUTCMonth() === month,
      isToday: iso === todayIso,
      items: itemsByDate.get(iso) ?? [],
    });
  }

  return cells;
}
