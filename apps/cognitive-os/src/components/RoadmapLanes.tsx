import { type DragEvent, useLayoutEffect, useRef, useState } from 'react';

/**
 * 路线图「季度泳道」视图（可编辑）：紧凑战役卡分列到季度泳道，
 * 并用测量式 SVG 覆盖层在卡片间画依赖连线（跨列或同列）。排期风险连线标红。
 *
 * 依赖连线走向：依赖战役在更早的列 → 从其右缘连到本卡左缘（肘形）；
 * 若同列（依赖在上方）→ 从其下缘连到本卡上缘。
 */

export interface RoadmapLaneCard {
  betId: string;
  title: string;
  laneOrder: number;
  period: string;
  alignment: number;
  opportunityCount: number;
  statusKey: string;
  statusLabel: string;
  dependencyTitles: string[];
  dependencyBetIds: string[];
  isAtRisk: boolean;
  isManuallyScheduled: boolean;
}

export interface RoadmapLane {
  period: string;
  count: number;
  cards: RoadmapLaneCard[];
}

export interface RoadmapLanesProps {
  lanes: RoadmapLane[];
  periods: string[];
  selectedBetId?: string;
  onSelect: (betId: string) => void;
  onReschedule: (betId: string, period: string) => void;
}

const DEP_COLOR = '#c99a3a';
const DEP_RISK_COLOR = '#c9382e';

interface ConnectorPath {
  key: string;
  d: string;
  risk: boolean;
}

export function RoadmapLanes({ lanes, periods, selectedBetId, onSelect, onReschedule }: RoadmapLanesProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef(new Map<string, HTMLElement>());
  const [connectors, setConnectors] = useState<ConnectorPath[]>([]);
  // 原生 HTML5 拖拽：把战役卡拖到任一泳道（含「待排列」）改期。dragOverPeriod 高亮落点列。
  const [dragOverPeriod, setDragOverPeriod] = useState<string | null>(null);

  const handleLaneDrop = (period: string) => (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setDragOverPeriod(null);
    const betId = event.dataTransfer.getData('text/plain');
    if (betId) {
      onReschedule(betId, period);
    }
  };

  const cards = lanes.flatMap((lane) => lane.cards);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const compute = () => {
      const base = container.getBoundingClientRect();
      const paths: ConnectorPath[] = [];
      for (const card of cards) {
        const toEl = cardRefs.current.get(card.betId);
        if (!toEl) {
          continue;
        }
        for (const fromId of card.dependencyBetIds) {
          const fromEl = cardRefs.current.get(fromId);
          if (!fromEl) {
            continue;
          }
          const from = fromEl.getBoundingClientRect();
          const to = toEl.getBoundingClientRect();
          const sameColumn = Math.abs(from.left - to.left) < 8;
          let d: string;
          if (sameColumn) {
            const sx = from.left + from.width / 2 - base.left;
            const sy = from.bottom - base.top;
            const tx = to.left + to.width / 2 - base.left;
            const ty = to.top - base.top;
            const midY = (sy + ty) / 2;
            d = `M ${sx} ${sy} L ${sx} ${midY} L ${tx} ${midY} L ${tx} ${ty - 2}`;
          } else {
            const sx = from.right - base.left;
            const sy = from.top + from.height / 2 - base.top;
            const tx = to.left - base.left;
            const ty = to.top + to.height / 2 - base.top;
            const midX = Math.max(sx + 12, tx - 12);
            d = `M ${sx} ${sy} L ${midX} ${sy} L ${midX} ${ty} L ${tx - 2} ${ty}`;
          }
          paths.push({ key: `${fromId}->${card.betId}`, d, risk: card.isAtRisk });
        }
      }
      setConnectors(paths);
    };

    compute();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(compute);
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lanes, selectedBetId]);

  const registerCard = (betId: string) => (element: HTMLElement | null) => {
    if (element) {
      cardRefs.current.set(betId, element);
    } else {
      cardRefs.current.delete(betId);
    }
  };

  return (
    <section aria-label="季度泳道" className="project-roadmap-lanes-wrap" ref={containerRef}>
      <div className="project-roadmap-lanes-grid">
        {lanes.map((lane) => (
          <section
            aria-label={`${lane.period}泳道`}
            className={`project-roadmap-lane${dragOverPeriod === lane.period ? ' drag-over' : ''}`}
            key={lane.period}
            onDragLeave={(event) => {
              // 只有真正离开泳道（而非进入子元素）时才取消高亮。
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                setDragOverPeriod((current) => (current === lane.period ? null : current));
              }
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
              if (dragOverPeriod !== lane.period) {
                setDragOverPeriod(lane.period);
              }
            }}
            onDrop={handleLaneDrop(lane.period)}
          >
            <header className="project-roadmap-lane-heading">
              <strong>{lane.period}</strong>
              <span>{lane.count} 支战役</span>
            </header>
            {lane.cards.length === 0 ? (
              <p className="project-roadmap-lane-empty">本周期暂无战役</p>
            ) : (
              <div className="project-roadmap-lane-cards">
                {lane.cards.map((card) => (
                  <article
                    className={[
                      'project-roadmap-card',
                      card.betId === selectedBetId ? 'selected' : '',
                      card.isAtRisk ? 'schedule-at-risk' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    draggable
                    key={card.betId}
                    onDragEnd={() => setDragOverPeriod(null)}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', card.betId);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    ref={registerCard(card.betId)}
                  >
                    <button
                      aria-label={`选择路线图战役：${card.title}`}
                      className="project-roadmap-card-main"
                      onClick={() => onSelect(card.betId)}
                      type="button"
                    >
                      <span className="project-roadmap-card-pos">
                        泳道位 {card.laneOrder + 1}
                        {card.dependencyBetIds.length === 0 ? ' · 地基' : ''}
                      </span>
                      <strong>{card.title}</strong>
                      <span className="project-roadmap-card-meta">
                        <span>对齐 {card.alignment}</span>
                        <span>关联机会 {card.opportunityCount}</span>
                        <span className={`project-strategy-status ${card.statusKey}`}>{card.statusLabel}</span>
                      </span>
                      {card.dependencyTitles.length > 0 ? (
                        <span className={`project-roadmap-card-dep${card.isAtRisk ? ' at-risk' : ''}`}>
                          依赖：{card.dependencyTitles.join('、')}
                          {card.isAtRisk ? ' · 顺序被破坏' : ''}
                        </span>
                      ) : (
                        <span className="project-roadmap-card-dep muted">地基级 · 可最先启动</span>
                      )}
                    </button>
                    <div className="project-roadmap-card-foot">
                      {card.isAtRisk ? <span className="project-roadmap-risk-badge">排期风险</span> : null}
                      {card.isManuallyScheduled ? <span className="project-roadmap-manual-badge">已改期</span> : null}
                      <label className="project-roadmap-reschedule">
                        <span>改期</span>
                        <select
                          aria-label={`改期：${card.title}`}
                          onChange={(event) => onReschedule(card.betId, event.currentTarget.value)}
                          value={card.period}
                        >
                          {periods.map((period) => (
                            <option key={period} value={period}>
                              {period}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
      {connectors.length > 0 ? (
        <svg aria-hidden="true" className="project-roadmap-connectors">
          <defs>
            <marker id="roadmap-arrow" markerHeight="7" markerWidth="7" orient="auto" refX="5" refY="3">
              <path d="M0,0 L6,3 L0,6 Z" fill={DEP_COLOR} />
            </marker>
            <marker id="roadmap-arrow-risk" markerHeight="7" markerWidth="7" orient="auto" refX="5" refY="3">
              <path d="M0,0 L6,3 L0,6 Z" fill={DEP_RISK_COLOR} />
            </marker>
          </defs>
          {connectors.map((path) => (
            <path
              d={path.d}
              fill="none"
              key={path.key}
              markerEnd={`url(#${path.risk ? 'roadmap-arrow-risk' : 'roadmap-arrow'})`}
              opacity="0.85"
              stroke={path.risk ? DEP_RISK_COLOR : DEP_COLOR}
              strokeWidth="1.5"
            />
          ))}
        </svg>
      ) : null}
    </section>
  );
}
