import type {
  RoadmapItem,
  RoadmapPeriod,
  RoadmapScheduleStatus,
  RoadmapSummary,
  StrategyBet,
  StrategyBetStatus,
} from './types';

// 战略路线图模型（纯函数、可判定，无 LLM 调用）：把 S1 的 deriveStrategyBets 派生出的必赢战役
// 排进有序的季度/周期泳道，并按一条清晰、可判定的规则推导依赖边，回答「这些战役怎么排期、依赖是什么？」。
// 文案（rationale）全部由输入（对齐分 / 覆盖机会数 / 状态 / 依赖战役标题）模板化派生，不编造任何事实。
// 风格对齐既有的可判定构建器（strategyDecompositionModel / feasibilityAssessmentModel）。
//
// 排序地基（foundational order）：对齐分越高越靠前；同分时 committed（必赢）> proposed（候选）> parked（暂缓）；
// 再同则覆盖机会越多越靠前；最后用 betId 稳定兜底（仅用于排序，不作为「更地基」的判据）。
//
// 依赖规则（唯一、文档化）：一支战役依赖「在它之前、且严格更地基」的最近一支战役——即向前扫描到的第一支
// 「对齐分更高，或对齐分相等但状态更靠前，或对齐分+状态相等但覆盖机会更多」的战役（低覆盖战役依赖更靠前的
// 高覆盖地基战役）。完全等地基的战役（仅 betId 不同）不构造任意依赖，可并行推进。由于依赖始终指向排序序号
// 更小的战役，而周期序号随排序序号单调不减，被依赖战役的周期序号必然 ≤ 依赖战役——依赖者绝不排在被依赖者之前。

// 默认有界周期泳道（小而有界）：本季度 → 下季度 → 后续。
export const DEFAULT_ROADMAP_PERIODS: readonly RoadmapPeriod[] = ['本季度', '下季度', '后续'];

export interface DeriveRoadmapInput {
  bets: StrategyBet[];
  now: string;
  periods?: readonly RoadmapPeriod[];
  /**
   * ②：人工改期覆盖（betId → 目标周期）。有覆盖的战役直接落到目标周期；未覆盖的战役保持自动前载排布
   * （不重排以填补空位——「拖走一张卡，其它卡不动」）。指向非法周期串的覆盖一律忽略、回退自动。
   */
  periodOverrides?: Record<string, RoadmapPeriod>;
}

const statusWeight: Record<StrategyBetStatus, number> = {
  committed: 2,
  proposed: 1,
  parked: 0,
};

const statusLabel: Record<StrategyBetStatus, string> = {
  committed: '必赢',
  proposed: '候选',
  parked: '暂缓',
};

// 严格「更地基」比较：负数表示 a 比 b 更地基。只看对齐分/状态/覆盖三项真实信号，不含 betId 兜底，
// 因此完全等地基的两支战役返回 0（不构造任意依赖）。
const compareFoundational = (a: StrategyBet, b: StrategyBet): number => {
  if (b.alignmentScore !== a.alignmentScore) {
    return b.alignmentScore - a.alignmentScore;
  }

  const statusDelta = statusWeight[b.status] - statusWeight[a.status];
  if (statusDelta !== 0) {
    return statusDelta;
  }

  return b.linkedOpportunityIds.length - a.linkedOpportunityIds.length;
};

// 总排序：先按地基比较，再用 betId 稳定兜底，保证可判定、可重放。
const compareOrder = (a: StrategyBet, b: StrategyBet): number => {
  const foundationalDelta = compareFoundational(a, b);
  if (foundationalDelta !== 0) {
    return foundationalDelta;
  }

  return a.id.localeCompare(b.id);
};

// 把 total 支战役均衡分入 periodCount 个周期，前面的周期最多多 1 支（前载：地基优先靠前）。
const buildPeriodSizes = (total: number, periodCount: number): number[] => {
  const base = Math.floor(total / periodCount);
  const remainder = total % periodCount;

  return Array.from({ length: periodCount }, (_, index) => base + (index < remainder ? 1 : 0));
};

const buildRationale = (
  bet: StrategyBet,
  period: RoadmapPeriod,
  dependency: StrategyBet | undefined,
): string => {
  const basis = `排序依据：战略对齐 ${bet.alignmentScore}、覆盖机会 ${bet.linkedOpportunityIds.length} 条、状态${statusLabel[bet.status]}`;

  if (dependency) {
    return `${basis}；依赖更靠前的「${dependency.title}」（对齐 ${dependency.alignmentScore}），需先落地其地基能力，故排入${period}且不早于它。`;
  }

  return `${basis}；属地基级战役，排入${period}可最先启动。`;
};

export function deriveRoadmap({
  bets,
  periods = DEFAULT_ROADMAP_PERIODS,
  periodOverrides,
}: DeriveRoadmapInput): RoadmapItem[] {
  if (bets.length === 0) {
    return [];
  }

  const periodCount = Math.max(periods.length, 1);
  const ordered = [...bets].sort(compareOrder);
  const sizes = buildPeriodSizes(ordered.length, periodCount);

  // 自动前载分块：排序序号 → 周期序号（战役数少于周期数时跳过容量为 0 的尾部空泳道）。
  const autoPeriodIndexByOrder: number[] = [];
  let currentPeriodIndex = 0;
  let remainingInPeriod = sizes[0] ?? 0;

  for (let order = 0; order < ordered.length; order += 1) {
    while (remainingInPeriod <= 0 && currentPeriodIndex < periodCount - 1) {
      currentPeriodIndex += 1;
      remainingInPeriod = sizes[currentPeriodIndex] ?? 0;
    }

    autoPeriodIndexByOrder[order] = currentPeriodIndex;
    remainingInPeriod -= 1;
  }

  // 人工改期覆盖 → 合法周期序号；非法周期串忽略，回退自动排布。
  const resolveOverrideIndex = (betId: string): number | undefined => {
    const overridePeriod = periodOverrides?.[betId];
    if (overridePeriod === undefined) {
      return undefined;
    }
    const index = periods.indexOf(overridePeriod);
    return index >= 0 ? index : undefined;
  };

  const finalPeriodIndexByBetId = new Map<string, number>();
  const isManualByBetId = new Map<string, boolean>();
  ordered.forEach((bet, order) => {
    const overrideIndex = resolveOverrideIndex(bet.id);
    finalPeriodIndexByBetId.set(bet.id, overrideIndex ?? autoPeriodIndexByOrder[order]);
    isManualByBetId.set(bet.id, overrideIndex !== undefined);
  });

  // 周期内 laneOrder：按 ordered（地基）顺序在每个最终周期内递增，保证可判定。
  const laneCursorByPeriodIndex = new Map<number, number>();
  const laneOrderByBetId = new Map<string, number>();
  for (const bet of ordered) {
    const finalIndex = finalPeriodIndexByBetId.get(bet.id) ?? 0;
    const cursor = laneCursorByPeriodIndex.get(finalIndex) ?? 0;
    laneOrderByBetId.set(bet.id, cursor);
    laneCursorByPeriodIndex.set(finalIndex, cursor + 1);
  }

  return ordered.map((bet, order) => {
    // 依赖 = 向前扫描到的第一支「严格更地基」的战役（低覆盖依赖更靠前的高覆盖地基战役）。
    let dependency: StrategyBet | undefined;
    for (let previous = order - 1; previous >= 0; previous -= 1) {
      if (compareFoundational(ordered[previous], bet) < 0) {
        dependency = ordered[previous];
        break;
      }
    }

    const finalIndex = finalPeriodIndexByBetId.get(bet.id) ?? 0;
    const period = periods[finalIndex] ?? periods[periodCount - 1];
    const dependencyBetIds = dependency ? [dependency.id] : [];
    // 依赖顺序健康：任一被依赖（更地基）战役被排到更晚周期 → 排期顺序破坏（红）。
    const scheduleStatus: RoadmapScheduleStatus = dependencyBetIds.some(
      (dependencyBetId) => (finalPeriodIndexByBetId.get(dependencyBetId) ?? 0) > finalIndex,
    )
      ? 'at_risk'
      : 'ok';

    return {
      id: `roadmap-${bet.id}`,
      betId: bet.id,
      betTitle: bet.title,
      period,
      laneOrder: laneOrderByBetId.get(bet.id) ?? 0,
      dependencyBetIds,
      rationale: buildRationale(bet, period, dependency),
      scheduleStatus,
      isManuallyScheduled: isManualByBetId.get(bet.id) ?? false,
    };
  });
}

export function summarizeRoadmap(
  items: RoadmapItem[],
  periods: readonly RoadmapPeriod[] = DEFAULT_ROADMAP_PERIODS,
): RoadmapSummary {
  const countByPeriod = new Map<RoadmapPeriod, number>(periods.map((period) => [period, 0]));

  for (const item of items) {
    countByPeriod.set(item.period, (countByPeriod.get(item.period) ?? 0) + 1);
  }

  return {
    periods: periods.map((period) => ({ period, count: countByPeriod.get(period) ?? 0 })),
    totalItems: items.length,
    totalDependencyEdges: items.reduce((total, item) => total + item.dependencyBetIds.length, 0),
    scheduleRiskCount: items.filter((item) => item.scheduleStatus === 'at_risk').length,
  };
}
