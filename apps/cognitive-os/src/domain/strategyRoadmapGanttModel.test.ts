import { describe, expect, it } from 'vitest';
import { buildRoadmapGanttModel } from './strategyRoadmapGanttModel';
import { DEFAULT_ROADMAP_PERIODS } from './strategyRoadmapModel';
import type { RoadmapItem } from './types';

const makeItem = (overrides: Partial<RoadmapItem> & Pick<RoadmapItem, 'betId' | 'betTitle' | 'period'>): RoadmapItem => ({
  id: `roadmap-${overrides.betId}`,
  laneOrder: 0,
  dependencyBetIds: [],
  rationale: '',
  scheduleStatus: 'ok',
  isManuallyScheduled: false,
  ...overrides,
});

const ITEMS: RoadmapItem[] = [
  makeItem({ betId: 'roi', betTitle: '沉淀行业化 ROI 证明', period: '本季度', laneOrder: 0 }),
  makeItem({ betId: 'car', betTitle: '做强自营收车履约效率', period: '本季度', laneOrder: 1, dependencyBetIds: ['roi'] }),
  makeItem({ betId: 'store', betTitle: '提升门店销售转化', period: '下季度', laneOrder: 0, dependencyBetIds: ['roi'] }),
  makeItem({ betId: 'dcn', betTitle: '建立数据协同网络支撑复盘', period: '后续', laneOrder: 0, dependencyBetIds: ['roi'] }),
];

describe('roadmap gantt model', () => {
  it('lays bets out in a dependency-respecting staircase', () => {
    const { rows } = buildRoadmapGanttModel({ items: ITEMS, periods: DEFAULT_ROADMAP_PERIODS });

    expect(rows.map((row) => [row.id, row.startWeek, row.endWeek])).toEqual([
      ['roi', 0, 4],
      ['car', 4, 8],
      ['store', 8, 12],
      ['dcn', 12, 16],
    ]);
    // 每个依赖战役都不早于其地基结束。
    expect(rows[1].startWeek).toBeGreaterThanOrEqual(rows[0].endWeek);
  });

  it('tones base bets green and dependent bets by period, and carries dependsOn edges', () => {
    const { rows } = buildRoadmapGanttModel({ items: ITEMS, periods: DEFAULT_ROADMAP_PERIODS });

    expect(rows[0].tone).toBe('base'); // 无依赖 → 地基
    expect(rows[1].tone).toBe('q1'); // 本季度 + 有依赖
    expect(rows[2].tone).toBe('q2'); // 下季度
    expect(rows[3].tone).toBe('q3'); // 后续
    expect(rows[1].dependsOn).toEqual(['roi']);
    expect(rows[0].sublabel).toContain('地基级');
  });

  it('derives calendar weeks and month header from the quarter (2026 Q3 → 7月起, W27)', () => {
    const { baseWeekNumber, months, weekCount } = buildRoadmapGanttModel({
      items: ITEMS,
      periods: DEFAULT_ROADMAP_PERIODS,
      statementPeriod: '2026 Q3',
    });

    expect(baseWeekNumber).toBe(27);
    expect(weekCount).toBe(16);
    expect(months[0].label).toBe('7 月');
    expect(months.reduce((sum, month) => sum + month.span, 0)).toBe(weekCount);
  });

  it('places the today line inside the current quarter from nowIso', () => {
    const { todayWeek } = buildRoadmapGanttModel({
      items: ITEMS,
      periods: DEFAULT_ROADMAP_PERIODS,
      statementPeriod: '2026 Q3',
      nowIso: '2026-07-02T12:00:00.000Z',
    });

    expect(todayWeek).toBeGreaterThanOrEqual(0);
    expect(todayWeek).toBeLessThan(1);
  });

  it('marks dependency risk when a bet is scheduled before its dependency', () => {
    const risky = ITEMS.map((item) => (item.betId === 'car' ? { ...item, scheduleStatus: 'at_risk' as const } : item));
    const { rows } = buildRoadmapGanttModel({ items: risky, periods: DEFAULT_ROADMAP_PERIODS });

    expect(rows.find((row) => row.id === 'car')?.dependencyRisk).toBe(true);
    expect(rows.find((row) => row.id === 'store')?.dependencyRisk).toBe(false);
  });
});
