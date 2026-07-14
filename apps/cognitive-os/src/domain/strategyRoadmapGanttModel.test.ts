import { describe, expect, it } from 'vitest';
import { buildRoadmapGanttModel } from './strategyRoadmapGanttModel';
import { DEFAULT_ROADMAP_PERIODS, ROADMAP_STAGING_PERIOD } from './strategyRoadmapModel';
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

// UI-1：战役落在其所属季度的周段（一季度=W0、二季度=W13、三季度=W26、四季度=W39）。
const ITEMS: RoadmapItem[] = [
  makeItem({ betId: 'roi', betTitle: '沉淀行业化 ROI 证明', period: '一季度', laneOrder: 0 }),
  makeItem({ betId: 'car', betTitle: '做强自营收车履约效率', period: '一季度', laneOrder: 1, dependencyBetIds: ['roi'] }),
  makeItem({ betId: 'store', betTitle: '提升门店销售转化', period: '二季度', laneOrder: 0, dependencyBetIds: ['roi'] }),
  makeItem({ betId: 'dcn', betTitle: '建立数据协同网络支撑复盘', period: '三季度', laneOrder: 0, dependencyBetIds: ['roi'] }),
];

describe('roadmap gantt model', () => {
  it('anchors each bet into its quarter week band, respecting dependency ends', () => {
    const { rows } = buildRoadmapGanttModel({ items: ITEMS, periods: DEFAULT_ROADMAP_PERIODS });

    expect(rows.map((row) => [row.id, row.startWeek, row.endWeek])).toEqual([
      ['roi', 0, 4], // 一季度锚点 W0
      ['car', 4, 8], // 一季度、依赖 roi（不早于 roi 结束 W4）
      ['store', 13, 17], // 二季度锚点 W13
      ['dcn', 26, 30], // 三季度锚点 W26
    ]);
    // 每个依赖战役都不早于其地基结束。
    expect(rows[1].startWeek).toBeGreaterThanOrEqual(rows[0].endWeek);
  });

  it('tones base bets green and dependent bets by quarter, and carries dependsOn edges', () => {
    const { rows } = buildRoadmapGanttModel({ items: ITEMS, periods: DEFAULT_ROADMAP_PERIODS });

    expect(rows[0].tone).toBe('base'); // 无依赖 → 地基
    expect(rows[1].tone).toBe('q1'); // 一季度 + 有依赖
    expect(rows[2].tone).toBe('q2'); // 二季度
    expect(rows[3].tone).toBe('q3'); // 三季度
    expect(rows[1].dependsOn).toEqual(['roi']);
    expect(rows[0].sublabel).toContain('地基级');
  });

  it('spans the full calendar year (W1–W52, 1–12 月) regardless of which quarters hold bets', () => {
    const { baseWeekNumber, months, weekCount } = buildRoadmapGanttModel({
      items: ITEMS,
      periods: DEFAULT_ROADMAP_PERIODS,
    });

    expect(baseWeekNumber).toBe(1);
    expect(weekCount).toBe(52);
    expect(months[0].label).toBe('1 月');
    expect(months[months.length - 1].label).toBe('12 月');
    expect(months.reduce((sum, month) => sum + month.span, 0)).toBe(weekCount);
  });

  it('places the today line at the year-week position from nowIso (mid-July ≈ W26)', () => {
    const { todayWeek } = buildRoadmapGanttModel({
      items: ITEMS,
      periods: DEFAULT_ROADMAP_PERIODS,
      nowIso: '2026-07-02T12:00:00.000Z',
    });

    // 7/2 是年内第 183 天 → (183-1)/7 = 26 周。
    expect(todayWeek).toBeCloseTo(26, 1);
  });

  it('excludes 待排列 staging bets from the timeline entirely', () => {
    const withStaging = [
      ...ITEMS,
      makeItem({ betId: 'parked', betTitle: '暂缓战役', period: ROADMAP_STAGING_PERIOD, laneOrder: 0 }),
    ];
    const { rows } = buildRoadmapGanttModel({ items: withStaging, periods: DEFAULT_ROADMAP_PERIODS });

    expect(rows.map((row) => row.id)).not.toContain('parked');
    expect(rows).toHaveLength(ITEMS.length);
  });

  it('marks dependency risk when a bet is scheduled before its dependency', () => {
    const risky = ITEMS.map((item) => (item.betId === 'car' ? { ...item, scheduleStatus: 'at_risk' as const } : item));
    const { rows } = buildRoadmapGanttModel({ items: risky, periods: DEFAULT_ROADMAP_PERIODS });

    expect(rows.find((row) => row.id === 'car')?.dependencyRisk).toBe(true);
    expect(rows.find((row) => row.id === 'store')?.dependencyRisk).toBe(false);
  });
});
