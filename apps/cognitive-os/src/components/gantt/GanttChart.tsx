import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { GanttChartProps, GanttDependency, GanttRow } from './GanttChart.types';

/**
 * 可复用甘特图（纯展示组件，domain 无关）。
 *
 * 输入：按周区间排布的行（每行一条时间条）+ 依赖边。渲染月/周日历表头、细时间条、
 * SVG 依赖连线（肘形箭头）、今天线与图例。调用方负责把业务数据折算成 GanttRow
 * （周索引 + 色调），本组件只管画。后续路线图 / 执行监控 / 里程碑等场景可共用。
 */

export type {
  GanttChartProps,
  GanttDependency,
  GanttLegendEntry,
  GanttMonth,
  GanttRow,
  GanttTone,
} from './GanttChart.types';

const DEP_COLOR = '#c99a3a';
const DEP_RISK_COLOR = '#c9382e';

export function GanttChart({
  rows,
  weekCount,
  weekLabel = (index) => `W${index + 1}`,
  months,
  todayWeek,
  toneColors,
  legend,
  ariaLabel = '甘特图',
  gutterWidth = 210,
  rowHeight = 38,
  emptyHint = '暂无可排期的条目。',
  minWeekPx = 0,
  centerOnWeek,
}: GanttChartProps) {
  const laneRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [laneWidth, setLaneWidth] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);

  useLayoutEffect(() => {
    const node = laneRef.current;
    if (!node) {
      return;
    }

    const measure = () => setLaneWidth(node.clientWidth);
    measure();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [weekCount, rows.length]);

  // 视口宽度（滚动容器 clientWidth）——用于把周轴按 minWeekPx 铺开成可滚动的整宽时间轴。
  useLayoutEffect(() => {
    const node = scrollRef.current;
    if (!node) {
      return;
    }
    const measure = () => setViewportWidth(node.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const safeWeekCount = Math.max(weekCount, 1);
  // 时间轴总宽：minWeekPx 生效时按 max(minWeekPx, 视口可用宽/周数) 铺开——周数少铺满视口、周数多可滚动。
  const availableTrackWidth = Math.max(viewportWidth - gutterWidth, 0);
  const effectiveWeekPx =
    minWeekPx > 0 && availableTrackWidth > 0
      ? Math.max(minWeekPx, availableTrackWidth / safeWeekCount)
      : 0;
  const trackWidth = effectiveWeekPx > 0 ? effectiveWeekPx * safeWeekCount : 0;
  const trackColumn = trackWidth > 0 ? `${trackWidth}px` : '1fr';
  const gridTemplate = `${gutterWidth}px ${trackColumn}`;
  const weekPx = laneWidth / safeWeekCount;
  const rowIndexById = new Map(rows.map((row, index) => [row.id, index]));

  // 首次布局把 centerOnWeek（如「今天」周）滚动到视口中央；仅在轴宽/居中周变化时重置一次，
  // 之后不与用户手动滚动争抢。
  const centeredRef = useRef<string>('');
  useEffect(() => {
    const node = scrollRef.current;
    if (!node || trackWidth <= 0 || typeof centerOnWeek !== 'number' || viewportWidth <= 0) {
      return;
    }
    const key = `${trackWidth.toFixed(1)}:${centerOnWeek}`;
    if (centeredRef.current === key) {
      return;
    }
    centeredRef.current = key;
    const target = gutterWidth + centerOnWeek * effectiveWeekPx - viewportWidth / 2;
    node.scrollLeft = Math.max(0, target);
  }, [trackWidth, centerOnWeek, viewportWidth, gutterWidth, effectiveWeekPx]);

  const connectorPaths =
    laneWidth > 0
      ? (dependenciesFromRows(rows)
          .map((dependency) => {
            const fromIndex = rowIndexById.get(dependency.fromId);
            const toIndex = rowIndexById.get(dependency.toId);
            if (fromIndex === undefined || toIndex === undefined) {
              return null;
            }

            const fromRow = rows[fromIndex];
            const toRow = rows[toIndex];
            const fromX = Math.max(0, fromRow.endWeek) * weekPx - 3;
            const fromY = fromIndex * rowHeight + rowHeight / 2;
            const toX = Math.max(0, toRow.startWeek) * weekPx;
            const toY = toIndex * rowHeight + rowHeight / 2;
            const elbowX = Math.max(fromX + 12, toX - 12);
            const color = dependency.tone === 'risk' ? DEP_RISK_COLOR : DEP_COLOR;

            return {
              key: `${dependency.fromId}->${dependency.toId}`,
              d: `M ${fromX} ${fromY} L ${elbowX} ${fromY} L ${elbowX} ${toY} L ${toX - 2} ${toY}`,
              color,
            };
          })
          .filter((path): path is { key: string; d: string; color: string } => path !== null))
      : [];

  const showToday = typeof todayWeek === 'number' && todayWeek >= 0 && todayWeek <= safeWeekCount;

  return (
    <div aria-label={ariaLabel} className="gantt-chart" role="group">
      <div className="gantt-chart-scroll" ref={scrollRef}>
        <div className="gantt-chart-header" style={{ gridTemplateColumns: gridTemplate }}>
          <div className="gantt-chart-corner">战役</div>
          <div className="gantt-chart-header-track">
            {months && months.length > 0 ? (
              <div
                className="gantt-chart-months"
                style={{ gridTemplateColumns: months.map((month) => `${month.span}fr`).join(' ') }}
              >
                {months.map((month, index) => (
                  <span className="gantt-chart-month" key={`${month.label}-${index}`}>
                    {month.label}
                  </span>
                ))}
              </div>
            ) : null}
            <div
              className="gantt-chart-weeks"
              style={{ gridTemplateColumns: `repeat(${safeWeekCount}, 1fr)` }}
            >
              {Array.from({ length: safeWeekCount }).map((_, index) => (
                <span className="gantt-chart-week" key={index}>
                  {weekLabel(index)}
                </span>
              ))}
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="gantt-chart-empty">{emptyHint}</p>
        ) : (
          <div className="gantt-chart-body" style={{ gridTemplateColumns: gridTemplate }}>
            <div className="gantt-chart-names">
              {rows.map((row) => (
                <div className="gantt-chart-name" key={row.id} style={{ height: rowHeight }}>
                  <strong>{row.label}</strong>
                  {row.sublabel ? <small>{row.sublabel}</small> : null}
                </div>
              ))}
            </div>
            <div className="gantt-chart-lane" ref={laneRef}>
              {rows.map((row) => {
                const clampedStart = Math.max(0, Math.min(row.startWeek, safeWeekCount));
                const clampedEnd = Math.max(clampedStart + 0.5, Math.min(row.endWeek, safeWeekCount));
                const left = (clampedStart / safeWeekCount) * 100;
                const width = ((clampedEnd - clampedStart) / safeWeekCount) * 100;
                const barStyle = {
                  left: `${left}%`,
                  width: `calc(${width}% - 6px)`,
                  background: toneColors[row.tone] ?? 'var(--pmw-accent)',
                };
                const barContent = row.barLabel ?? '';

                return (
                  <div className="gantt-chart-row" key={row.id} style={{ height: rowHeight }}>
                    {row.onSelect ? (
                      <button
                        aria-label={row.selectAriaLabel ?? row.label}
                        aria-pressed={row.selected ? true : undefined}
                        className={`gantt-chart-bar${row.selected ? ' selected' : ''}`}
                        onClick={row.onSelect}
                        style={barStyle}
                        type="button"
                      >
                        {barContent}
                      </button>
                    ) : (
                      <div className={`gantt-chart-bar${row.selected ? ' selected' : ''}`} style={barStyle}>
                        {barContent}
                      </div>
                    )}
                  </div>
                );
              })}
              {showToday ? (
                <div
                  aria-hidden="true"
                  className="gantt-chart-today"
                  style={{ left: `${((todayWeek as number) / safeWeekCount) * 100}%` }}
                >
                  <b>今天</b>
                </div>
              ) : null}
              {connectorPaths.length > 0 ? (
                <svg aria-hidden="true" className="gantt-chart-connectors">
                  <defs>
                    <marker id="gantt-arrow" markerHeight="7" markerWidth="7" orient="auto" refX="5" refY="3">
                      <path d="M0,0 L6,3 L0,6 Z" fill={DEP_COLOR} />
                    </marker>
                    <marker id="gantt-arrow-risk" markerHeight="7" markerWidth="7" orient="auto" refX="5" refY="3">
                      <path d="M0,0 L6,3 L0,6 Z" fill={DEP_RISK_COLOR} />
                    </marker>
                  </defs>
                  {connectorPaths.map((path) => (
                    <path
                      d={path.d}
                      fill="none"
                      key={path.key}
                      markerEnd={`url(#${path.color === DEP_RISK_COLOR ? 'gantt-arrow-risk' : 'gantt-arrow'})`}
                      opacity="0.85"
                      stroke={path.color}
                      strokeWidth="1.5"
                    />
                  ))}
                </svg>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {legend && legend.length > 0 ? (
        <div className="gantt-chart-legend">
          {legend.map((entry, index) => (
            <span className="gantt-chart-legend-item" key={`${entry.label}-${index}`}>
              {entry.kind === 'dependency' ? (
                <i className="gantt-chart-legend-dep" />
              ) : (
                <i
                  className="gantt-chart-legend-bar"
                  style={{ background: entry.tone ? toneColors[entry.tone] ?? 'var(--pmw-accent)' : 'var(--pmw-accent)' }}
                />
              )}
              {entry.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** 从行内声明的前置依赖（dependsOn）折算出依赖边。 */
function dependenciesFromRows(rows: GanttRow[]): GanttDependency[] {
  const edges: GanttDependency[] = [];
  const known = new Set(rows.map((row) => row.id));
  for (const row of rows) {
    if (!row.dependsOn) {
      continue;
    }
    for (const fromId of row.dependsOn) {
      if (known.has(fromId)) {
        edges.push({ fromId, toId: row.id, tone: row.dependencyRisk ? 'risk' : 'default' });
      }
    }
  }
  return edges;
}
