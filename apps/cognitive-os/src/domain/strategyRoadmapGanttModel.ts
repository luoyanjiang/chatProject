import type { GanttLegendEntry, GanttMonth, GanttRow } from '../components/gantt/GanttChart.types';
import type { RoadmapItem, RoadmapPeriod } from './types';

/**
 * 把路线图战役（季度 + 依赖）折算成可复用甘特图的输入（周区间 + 依赖）。
 *
 * 数据现实（诚实记录）：路线图模型只有季度桶（本季度/下季度/后续）与依赖边，没有真实日历日期。
 * 这里按「排序序号阶梯 + 起始不早于依赖结束」派生周区间——一条确定性的排期估算（非已承诺日期），
 * 与战略拆解页展示的同一批战役一致。周轴按季度起始月折算为日历周号。
 */

const STAGGER_WEEKS = 4;
const DURATION_WEEKS = 4;
const WEEKS_PER_MONTH = 4.345;

const PERIOD_TONE = ['q1', 'q2', 'q3', 'q4'];

export const ROADMAP_GANTT_TONE_COLORS: Record<string, string> = {
  base: '#2f9e44',
  q1: '#5e6ad2',
  q2: '#7c86e0',
  q3: '#a6adea',
  q4: '#c4c9f0',
};

export const ROADMAP_GANTT_LEGEND: GanttLegendEntry[] = [
  { label: '地基（无依赖）', tone: 'base' },
  { label: '本季度', tone: 'q1' },
  { label: '下季度', tone: 'q2' },
  { label: '后续', tone: 'q3' },
  { label: '依赖连线', kind: 'dependency' },
];

export interface RoadmapGanttModel {
  rows: GanttRow[];
  weekCount: number;
  months: GanttMonth[];
  baseWeekNumber: number;
  todayWeek?: number;
}

export interface BuildRoadmapGanttInput {
  items: RoadmapItem[];
  periods: readonly RoadmapPeriod[];
  alignmentByBetId?: Record<string, number>;
  linkedOpportunityCountByBetId?: Record<string, number>;
  /** 战略语句周期，如 "2026 Q3"，用于折算日历周号与月份表头。 */
  statementPeriod?: string;
  /** 确定性「今天」ISO，用于今天线；缺省则不画。 */
  nowIso?: string;
  onSelectBet?: (betId: string) => void;
  selectedBetId?: string;
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const dayOfYear = (month1: number, day: number): number => {
  let total = day;
  for (let m = 0; m < month1 - 1; m += 1) {
    total += MONTH_DAYS[m] ?? 30;
  }
  return total;
};

const parseQuarterStart = (statementPeriod?: string): { year: number; startMonth: number } | undefined => {
  if (!statementPeriod) {
    return undefined;
  }
  const match = statementPeriod.match(/(\d{4}).*?Q([1-4])/);
  if (!match) {
    return undefined;
  }
  const year = Number.parseInt(match[1], 10);
  const quarter = Number.parseInt(match[2], 10);
  return { year, startMonth: (quarter - 1) * 3 + 1 };
};

export function buildRoadmapGanttModel({
  items,
  periods,
  alignmentByBetId = {},
  linkedOpportunityCountByBetId = {},
  statementPeriod,
  nowIso,
  onSelectBet,
  selectedBetId,
}: BuildRoadmapGanttInput): RoadmapGanttModel {
  const periodIndexOf = (period: RoadmapPeriod) => {
    const index = periods.indexOf(period);
    return index < 0 ? periods.length : index;
  };

  const titleByBetId = new Map(items.map((item) => [item.betId, item.betTitle]));

  // 排序：先按季度，再按泳道序（laneOrder），保证依赖战役排在依赖它的战役之前。
  const ordered = items
    .slice()
    .sort((left, right) => {
      const periodDelta = periodIndexOf(left.period) - periodIndexOf(right.period);
      if (periodDelta !== 0) {
        return periodDelta;
      }
      return left.laneOrder - right.laneOrder;
    });

  const endByBetId = new Map<string, number>();
  const rows: GanttRow[] = [];
  let previousStart = -STAGGER_WEEKS;

  for (const item of ordered) {
    const dependencyEnd = item.dependencyBetIds.reduce(
      (max, betId) => Math.max(max, endByBetId.get(betId) ?? 0),
      0,
    );
    const startWeek = Math.max(previousStart + STAGGER_WEEKS, dependencyEnd, 0);
    const endWeek = startWeek + DURATION_WEEKS;
    previousStart = startWeek;
    endByBetId.set(item.betId, endWeek);

    const hasDependency = item.dependencyBetIds.length > 0;
    const tone = hasDependency ? PERIOD_TONE[periodIndexOf(item.period)] ?? 'q4' : 'base';
    const alignment = alignmentByBetId[item.betId];
    const opportunityCount = linkedOpportunityCountByBetId[item.betId] ?? 0;
    // 副标题保持精简（依赖关系由连线呈现，不再堆叠冗长的依赖标题）。
    const sublabelParts: string[] = [];
    if (!hasDependency) {
      sublabelParts.push('地基级');
    }
    if (typeof alignment === 'number') {
      sublabelParts.push(`对齐 ${alignment}`);
    }
    if (opportunityCount > 0) {
      sublabelParts.push(`关联机会 ${opportunityCount}`);
    }

    rows.push({
      id: item.betId,
      label: item.betTitle,
      sublabel: sublabelParts.join(' · '),
      startWeek,
      endWeek,
      tone,
      dependsOn: item.dependencyBetIds.filter((betId) => titleByBetId.has(betId)),
      dependencyRisk: item.scheduleStatus === 'at_risk',
      selected: selectedBetId === item.betId,
      ...(onSelectBet ? { onSelect: () => onSelectBet(item.betId) } : {}),
      selectAriaLabel: `查看路线图战役：${item.betTitle}`,
    });
  }

  const weekCount = Math.max(1, ...rows.map((row) => row.endWeek));

  const quarter = parseQuarterStart(statementPeriod);
  const baseWeekNumber = quarter ? Math.round((quarter.startMonth - 1) * WEEKS_PER_MONTH) + 1 : 1;

  const months: GanttMonth[] = [];
  if (quarter) {
    for (let week = 0; week < weekCount; week += 1) {
      const monthNumber = ((quarter.startMonth - 1 + Math.floor(week / WEEKS_PER_MONTH)) % 12) + 1;
      const label = `${monthNumber} 月`;
      const last = months[months.length - 1];
      if (last && last.label === label) {
        last.span += 1;
      } else {
        months.push({ label, span: 1 });
      }
    }
  }

  let todayWeek: number | undefined;
  if (quarter && nowIso) {
    const nowMatch = nowIso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (nowMatch) {
      const nowMonth = Number.parseInt(nowMatch[2], 10);
      const nowDay = Number.parseInt(nowMatch[3], 10);
      const weeks = (dayOfYear(nowMonth, nowDay) - dayOfYear(quarter.startMonth, 1)) / 7;
      if (weeks >= 0 && weeks <= weekCount) {
        todayWeek = weeks;
      }
    }
  }

  return { rows, weekCount, months, baseWeekNumber, todayWeek };
}
