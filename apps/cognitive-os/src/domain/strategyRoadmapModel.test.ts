import { describe, expect, it } from 'vitest';
import { DEFAULT_ROADMAP_PERIODS, deriveRoadmap, summarizeRoadmap } from './strategyRoadmapModel';
import type { StrategyBet } from './types';

const NOW = '2026-07-05T00:00:00.000Z';

const makeBet = (overrides: Partial<StrategyBet> & Pick<StrategyBet, 'id' | 'title'>): StrategyBet => ({
  strategyId: 'strategy-2026-q3',
  objective: '打赢必赢战役',
  successMetrics: [],
  linkedOpportunityIds: [],
  linkedIdeaIds: [],
  alignmentScore: 50,
  status: 'proposed',
  ...overrides,
});

// 对齐分严格递减的 5 支战役 → 默认 3 个周期，每期规模 [2,2,1]（前载）。
const descendingBets: StrategyBet[] = [
  makeBet({ id: 'bet-a', title: '战役 A', alignmentScore: 90, linkedOpportunityIds: ['opp-1', 'opp-2'] }),
  makeBet({ id: 'bet-b', title: '战役 B', alignmentScore: 70, linkedOpportunityIds: ['opp-3'] }),
  makeBet({ id: 'bet-c', title: '战役 C', alignmentScore: 50, linkedOpportunityIds: ['opp-4'] }),
  makeBet({ id: 'bet-d', title: '战役 D', alignmentScore: 30, linkedOpportunityIds: [] }),
  makeBet({ id: 'bet-e', title: '战役 E', alignmentScore: 10, linkedOpportunityIds: [] }),
];

const periodIndexOf = (period: string): number => DEFAULT_ROADMAP_PERIODS.indexOf(period);

describe('strategy roadmap model', () => {
  it('sequences higher-alignment bets into earlier periods and lower ones into later periods', () => {
    const items = deriveRoadmap({ bets: descendingBets, now: NOW });

    // 每支战役都进入排期，顺序即「地基优先」（对齐分降序）。
    expect(items.map((item) => item.betId)).toEqual(['bet-a', 'bet-b', 'bet-c', 'bet-d', 'bet-e']);
    // 默认 3 期、5 支 → [本季度×2, 下季度×2, 后续×1]。
    expect(items.map((item) => item.period)).toEqual(['本季度', '本季度', '下季度', '下季度', '后续']);
    // 最高对齐分排入最早周期，最低排入最后周期。
    expect(items[0].period).toBe('本季度');
    expect(items[items.length - 1].period).toBe('后续');
    // 周期序号随对齐分下降单调不减。
    for (let index = 1; index < items.length; index += 1) {
      expect(periodIndexOf(items[index].period)).toBeGreaterThanOrEqual(periodIndexOf(items[index - 1].period));
    }
    // laneOrder 是同周期内从 0 起的次序。
    expect(items.filter((item) => item.period === '本季度').map((item) => item.laneOrder)).toEqual([0, 1]);
    expect(items.filter((item) => item.period === '下季度').map((item) => item.laneOrder)).toEqual([0, 1]);
    expect(items.filter((item) => item.period === '后续').map((item) => item.laneOrder)).toEqual([0]);
  });

  it('derives dependency edges to strictly-more-foundational bets and never schedules a dependent earlier than its dependency', () => {
    const items = deriveRoadmap({ bets: descendingBets, now: NOW });
    const byBetId = new Map(items.map((item) => [item.betId, item]));

    // 对齐分严格递减 → 每支战役依赖上一支更靠前（更高对齐分）的战役；最靠前的地基战役无依赖。
    expect(byBetId.get('bet-a')?.dependencyBetIds).toEqual([]);
    expect(byBetId.get('bet-b')?.dependencyBetIds).toEqual(['bet-a']);
    expect(byBetId.get('bet-c')?.dependencyBetIds).toEqual(['bet-b']);
    expect(byBetId.get('bet-d')?.dependencyBetIds).toEqual(['bet-c']);
    expect(byBetId.get('bet-e')?.dependencyBetIds).toEqual(['bet-d']);

    // 依赖必须指向更靠前（更小周期序号）的战役——被依赖者绝不晚于依赖者。
    for (const item of items) {
      for (const dependencyBetId of item.dependencyBetIds) {
        const dependency = byBetId.get(dependencyBetId);
        expect(dependency).toBeDefined();
        expect(periodIndexOf(dependency!.period)).toBeLessThanOrEqual(periodIndexOf(item.period));
      }
    }
  });

  it('treats status:committed as more foundational than an equal-alignment proposed bet', () => {
    const bets: StrategyBet[] = [
      makeBet({ id: 'bet-proposed', title: '候选战役', alignmentScore: 60, status: 'proposed' }),
      makeBet({ id: 'bet-committed', title: '必赢战役', alignmentScore: 60, status: 'committed' }),
    ];

    const items = deriveRoadmap({ bets, now: NOW });

    // 同对齐分下 committed 更靠前（地基），proposed 依赖它。
    expect(items.map((item) => item.betId)).toEqual(['bet-committed', 'bet-proposed']);
    const byBetId = new Map(items.map((item) => [item.betId, item]));
    expect(byBetId.get('bet-committed')?.dependencyBetIds).toEqual([]);
    expect(byBetId.get('bet-proposed')?.dependencyBetIds).toEqual(['bet-committed']);
  });

  it('leaves fully co-equal bets without a dependency so they can run in parallel', () => {
    const bets: StrategyBet[] = [
      makeBet({ id: 'bet-x', title: '战役 X', alignmentScore: 60, status: 'proposed', linkedOpportunityIds: [] }),
      makeBet({ id: 'bet-y', title: '战役 Y', alignmentScore: 60, status: 'proposed', linkedOpportunityIds: [] }),
    ];

    const items = deriveRoadmap({ bets, now: NOW });

    // 地基完全相等（仅 id 不同）→ 不构造任意依赖，二者可并行。
    for (const item of items) {
      expect(item.dependencyBetIds).toEqual([]);
    }
    // id 仅作稳定排序兜底，顺序确定。
    expect(items.map((item) => item.betId)).toEqual(['bet-x', 'bet-y']);
  });

  it('assigns stable ids of the form roadmap-<betId> and is fully deterministic across runs', () => {
    const first = deriveRoadmap({ bets: descendingBets, now: NOW });
    const second = deriveRoadmap({ bets: descendingBets, now: NOW });

    expect(first.map((item) => item.id)).toEqual([
      'roadmap-bet-a',
      'roadmap-bet-b',
      'roadmap-bet-c',
      'roadmap-bet-d',
      'roadmap-bet-e',
    ]);
    expect(new Set(first.map((item) => item.id)).size).toBe(first.length);
    expect(first).toEqual(second);
  });

  it('produces a templated rationale for every item from the inputs (no fabricated facts)', () => {
    const items = deriveRoadmap({ bets: descendingBets, now: NOW });

    for (const item of items) {
      expect(item.rationale.length).toBeGreaterThan(0);
      expect(item.rationale).toContain('排序依据');
      // rationale 引用真实对齐分。
      const bet = descendingBets.find((candidate) => candidate.id === item.betId);
      expect(item.rationale).toContain(String(bet?.alignmentScore));
    }
    // 有依赖的条目会点名被依赖的战役标题；地基条目说明可最先启动。
    const dependent = items.find((item) => item.betId === 'bet-b');
    expect(dependent?.rationale).toContain('战役 A');
    const foundational = items.find((item) => item.betId === 'bet-a');
    expect(foundational?.rationale).toContain('最先启动');
  });

  it('honors a custom bounded period list', () => {
    const items = deriveRoadmap({ bets: descendingBets, now: NOW, periods: ['Q3', 'Q4'] });

    // 5 支、2 期 → [3,2]。
    expect(items.map((item) => item.period)).toEqual(['Q3', 'Q3', 'Q3', 'Q4', 'Q4']);
  });

  it('summarizes per-period counts and the total dependency edge count as a sequencing health signal', () => {
    const items = deriveRoadmap({ bets: descendingBets, now: NOW });
    const summary = summarizeRoadmap(items);

    expect(summary.totalItems).toBe(5);
    // B/C/D/E 各 1 条依赖 = 4 条边。
    expect(summary.totalDependencyEdges).toBe(4);
    expect(summary.periods).toEqual([
      { period: '本季度', count: 2 },
      { period: '下季度', count: 2 },
      { period: '后续', count: 1 },
    ]);
  });

  it('returns no roadmap items for empty bets and reports every default period as empty', () => {
    const items = deriveRoadmap({ bets: [], now: NOW });
    expect(items).toEqual([]);

    const summary = summarizeRoadmap(items);
    expect(summary.totalItems).toBe(0);
    expect(summary.totalDependencyEdges).toBe(0);
    expect(summary.scheduleRiskCount).toBe(0);
    expect(summary.periods).toEqual([
      { period: '本季度', count: 0 },
      { period: '下季度', count: 0 },
      { period: '后续', count: 0 },
    ]);
  });
});

describe('② roadmap manual reschedule and dependency schedule health', () => {
  it('places every auto-scheduled bet on_track with zero schedule risk and no manual flags', () => {
    const items = deriveRoadmap({ bets: descendingBets, now: NOW });

    expect(items.every((item) => item.scheduleStatus === 'ok')).toBe(true);
    expect(items.every((item) => item.isManuallyScheduled === false)).toBe(true);
    expect(summarizeRoadmap(items).scheduleRiskCount).toBe(0);
  });

  it('reschedules a bet to the overridden period, flags it manual, and leaves others in place', () => {
    const items = deriveRoadmap({ bets: descendingBets, now: NOW, periodOverrides: { 'bet-e': '本季度' } });
    const byBetId = new Map(items.map((item) => [item.betId, item]));

    expect(byBetId.get('bet-e')?.period).toBe('本季度');
    expect(byBetId.get('bet-e')?.isManuallyScheduled).toBe(true);
    // 未改期的战役不动、不重排填补空位。
    expect(byBetId.get('bet-a')?.period).toBe('本季度');
    expect(byBetId.get('bet-a')?.isManuallyScheduled).toBe(false);
    expect(byBetId.get('bet-c')?.period).toBe('下季度');
  });

  it('flags a moved dependent at_risk when pulled earlier than its dependency', () => {
    // bet-e 依赖 bet-d（下季度）；把 bet-e 拉到本季度 → 自身早于依赖，排期顺序破坏。
    const items = deriveRoadmap({ bets: descendingBets, now: NOW, periodOverrides: { 'bet-e': '本季度' } });
    const byBetId = new Map(items.map((item) => [item.betId, item]));

    expect(byBetId.get('bet-e')?.scheduleStatus).toBe('at_risk');
    expect(summarizeRoadmap(items).scheduleRiskCount).toBeGreaterThanOrEqual(1);
  });

  it('propagates at_risk to a downstream bet when a foundation is dragged into a later period', () => {
    // 把地基战役 bet-b 拖到「后续」→ 依赖它的 bet-c（下季度）顺序被破坏、转红。
    const items = deriveRoadmap({ bets: descendingBets, now: NOW, periodOverrides: { 'bet-b': '后续' } });
    const byBetId = new Map(items.map((item) => [item.betId, item]));

    expect(byBetId.get('bet-b')?.period).toBe('后续');
    expect(byBetId.get('bet-c')?.scheduleStatus).toBe('at_risk');
    // bet-b 自身仍成立（其依赖 bet-a 更早），bet-d 与 bet-c 同期不破坏。
    expect(byBetId.get('bet-b')?.scheduleStatus).toBe('ok');
    expect(byBetId.get('bet-d')?.scheduleStatus).toBe('ok');
  });

  it('ignores an override pointing at a non-existent period and falls back to auto placement', () => {
    const items = deriveRoadmap({ bets: descendingBets, now: NOW, periodOverrides: { 'bet-a': '不存在的周期' } });
    const byBetId = new Map(items.map((item) => [item.betId, item]));

    expect(byBetId.get('bet-a')?.period).toBe('本季度');
    expect(byBetId.get('bet-a')?.isManuallyScheduled).toBe(false);
    expect(byBetId.get('bet-a')?.scheduleStatus).toBe('ok');
  });
});
