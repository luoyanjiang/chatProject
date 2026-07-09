import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

import type { ChannelList, ChannelListItem } from '../domain/types';
import {
  buildCalendarMonthGrid,
  buildProjectChannelCalendar,
  projectCalendarItemKindLabel,
  type ProjectCalendarItemKind,
} from '../domain/projectChannelCalendarModel';

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

// 图例固定展示的两类（核心口径）；launch / review 仅在本项目存在时补充。
const BASE_LEGEND_KINDS: ProjectCalendarItemKind[] = ['done', 'due'];
const OPTIONAL_LEGEND_KINDS: ProjectCalendarItemKind[] = ['launch', 'review'];

export function ProjectChannelCalendar({
  channelId,
  channelName,
  lists,
  listItems,
}: {
  channelId: string;
  channelName: string;
  lists: ChannelList[];
  listItems: ChannelListItem[];
}) {
  const calendar = useMemo(
    () => buildProjectChannelCalendar(channelId, lists, listItems),
    [channelId, lists, listItems],
  );

  const defaultCursor = calendar.year * 12 + calendar.month;
  const [cursor, setCursor] = useState(defaultCursor);

  // 切换到另一个项目频道时，把视图重置到该项目的默认月份。
  const lastChannelId = useRef(channelId);
  useEffect(() => {
    if (lastChannelId.current !== channelId) {
      lastChannelId.current = channelId;
      setCursor(defaultCursor);
    }
  }, [channelId, defaultCursor]);

  const viewYear = Math.floor(cursor / 12);
  const viewMonth = cursor % 12;

  const grid = useMemo(
    () => buildCalendarMonthGrid(viewYear, viewMonth, calendar.items),
    [viewYear, viewMonth, calendar.items],
  );

  const legendKinds = useMemo(() => {
    const present = new Set(calendar.items.map((item) => item.kind));

    return [...BASE_LEGEND_KINDS, ...OPTIONAL_LEGEND_KINDS.filter((kind) => present.has(kind))];
  }, [calendar.items]);

  const hasItems = calendar.items.length > 0;

  return (
    <section className="project-channel-calendar" aria-label={`${channelName} 项目日历`}>
      <header className="project-channel-calendar-header">
        <div className="project-channel-calendar-title">
          <CalendarDays size={16} aria-hidden="true" />
          <strong>项目日历</strong>
          <span className="project-channel-calendar-period">{`${viewYear} 年 ${viewMonth + 1} 月`}</span>
        </div>
        <div className="project-channel-calendar-header-right">
          <ul className="project-channel-calendar-legend">
            {legendKinds.map((kind) => (
              <li key={kind} className={`project-channel-calendar-legend-item kind-${kind}`}>
                <span className="project-channel-calendar-dot" aria-hidden="true" />
                {projectCalendarItemKindLabel[kind]}
              </li>
            ))}
          </ul>
          <div className="project-channel-calendar-nav">
            <button
              aria-label="上个月"
              onClick={() => setCursor((value) => value - 1)}
              title="上个月"
              type="button"
            >
              <ChevronLeft size={15} aria-hidden="true" />
            </button>
            <button
              aria-label="下个月"
              onClick={() => setCursor((value) => value + 1)}
              title="下个月"
              type="button"
            >
              <ChevronRight size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div className="project-channel-calendar-weekdays" aria-hidden="true">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>

      <div className="project-channel-calendar-grid" role="grid">
        {grid.map((cell) => (
          <div
            key={cell.date}
            className={[
              'project-channel-calendar-cell',
              cell.inCurrentMonth ? undefined : 'is-outside',
              cell.isToday ? 'is-today' : undefined,
            ]
              .filter(Boolean)
              .join(' ')}
            role="gridcell"
          >
            <span className="project-channel-calendar-day">{cell.day}</span>
            <ul className="project-channel-calendar-cell-items">
              {cell.items.map((item) => (
                <li
                  key={item.id}
                  className={`project-channel-calendar-item kind-${item.kind}`}
                  title={`${item.key ? `${item.key} · ` : ''}${item.title} · ${projectCalendarItemKindLabel[item.kind]}`}
                >
                  <span className="project-channel-calendar-dot" aria-hidden="true" />
                  <span className="project-channel-calendar-item-label">
                    {item.key ?? item.title} {projectCalendarItemKindLabel[item.kind]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {!hasItems ? (
        <p className="project-channel-calendar-empty">
          本项目频道的 List item 还没有设置完成 / 截止日期，设置后会自动出现在这里。
        </p>
      ) : null}
    </section>
  );
}
