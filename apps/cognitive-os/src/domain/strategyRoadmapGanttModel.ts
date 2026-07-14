import type { GanttLegendEntry, GanttMonth, GanttRow } from '../components/gantt/GanttChart.types';
import { ROADMAP_STAGING_PERIOD } from './strategyRoadmapModel';
import type { RoadmapItem, RoadmapPeriod } from './types';

/**
 * 把路线图战役（当年四季度 + 依赖）折算成可复用甘特图的输入（周区间 + 依赖）。
 *
 * UI-1：甘特轴跨「当年整年」（W1–W52，1–12 月），每支战役落在其所属季度的周段内，
 * 「待排列」暂存桶中的战役不落时间轴（无排期）。整年跨度让「今天」能居中、并留出左右可拖拽空间。
 * 周区间在各季度内按泳道序阶梯派生（起始不早于依赖结束）——一条确定性排期估算（非已承诺日期）。
 */

const WITHIN_QUARTER_STAGGER = 2;
const DURATION_WEEKS = 4;
const WEEKS_PER_MONTH = 4.345;
const WEEKS_PER_QUARTER = 13;
const WEEKS_PER_YEAR = 52;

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
  { label: '一季度', tone: 'q1' },
  { label: '二季度', tone: 'q2' },
  { label: '三季度', tone: 'q3' },
  { label: '四季度', tone: 'q4' },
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
  /** @deprecated UI-1 后甘特恒跨当年整年，不再依据战略语句季度折算周号（保留以兼容旧调用点，忽略）。 */
  statementPeriod?: string;
  /** 确定性「今天」ISO，用于今天线（按年内月/日折算周序）；缺省则不画。 */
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

export function buildRoadmapGanttModel({
  items,
  periods,
  alignmentByBetId = {},
  linkedOpportunityCountByBetId = {},
  nowIso,
  onSelectBet,
  selectedBetId,
}: BuildRoadmapGanttInput): RoadmapGanttModel {
  // 季度序号（0..3）；「待排列」暂存桶与任何非季度周期都不落时间轴。
  const quarterIndexOf = (period: RoadmapPeriod): number => periods.indexOf(period);

  // 只把落入季度的战役排上时间轴；暂存桶（待排列）无排期、不入甘特。
  const scheduledItems = items.filter(
    (item) => item.period !== ROADMAP_STAGING_PERIOD && quarterIndexOf(item.period) >= 0,
  );
  const titleByBetId = new Map(scheduledItems.map((item) => [item.betId, item.betTitle]));

  // 排序：先按季度，再按泳道序（laneOrder），保证依赖战役排在依赖它的战役之前。
  const ordered = scheduledItems.slice().sort((left, right) => {
    const periodDelta = quarterIndexOf(left.period) - quarterIndexOf(right.period);
    if (periodDelta !== 0) {
      return periodDelta;
    }
    return left.laneOrder - right.laneOrder;
  });

  const endByBetId = new Map<string, number>();
  const rows: GanttRow[] = [];

  for (const item of ordered) {
    const quarterIndex = quarterIndexOf(item.period);
    // 季度锚点周 + 季度内泳道阶梯；起始不早于依赖结束，也不越过整年边界。
    const quarterAnchor = quarterIndex * WEEKS_PER_QUARTER;
    const dependencyEnd = item.dependencyBetIds.reduce(
      (max, betId) => Math.max(max, endByBetId.get(betId) ?? 0),
      0,
    );
    const desiredStart = quarterAnchor + item.laneOrder * WITHIN_QUARTER_STAGGER;
    const startWeek = Math.min(
      Math.max(desiredStart, dependencyEnd, quarterAnchor),
      WEEKS_PER_YEAR - DURATION_WEEKS,
    );
    const endWeek = startWeek + DURATION_WEEKS;
    endByBetId.set(item.betId, endWeek);

    const hasDependency = item.dependencyBetIds.length > 0;
    const tone = hasDependency ? PERIOD_TONE[quarterIndex] ?? 'q4' : 'base';
    const alignment = alignmentByBetId[item.betId];
    const opportunityCount = linkedOpportunityCountByBetId[item.betId] ?? 0;
    // 副标题保持精简（依赖关系由连线呈现，不再堆叠冗长的依赖标题）。
    const sublabelParts: string[] = [item.period];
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

  // 甘特轴恒跨当年整年：W1–W52、1–12 月表头，无论战役集中在哪个季度。
  const weekCount = WEEKS_PER_YEAR;
  const baseWeekNumber = 1;

  const months: GanttMonth[] = [];
  for (let week = 0; week < weekCount; week += 1) {
    const monthNumber = (Math.floor(week / WEEKS_PER_MONTH) % 12) + 1;
    const label = `${monthNumber} 月`;
    const last = months[months.length - 1];
    if (last && last.label === label) {
      last.span += 1;
    } else {
      months.push({ label, span: 1 });
    }
  }

  // 今天线 = 当年年内周序（按月/日折算）。缺 nowIso 则不画。
  let todayWeek: number | undefined;
  if (nowIso) {
    const nowMatch = nowIso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (nowMatch) {
      const nowMonth = Number.parseInt(nowMatch[2], 10);
      const nowDay = Number.parseInt(nowMatch[3], 10);
      const weeks = (dayOfYear(nowMonth, nowDay) - 1) / 7;
      if (weeks >= 0 && weeks <= weekCount) {
        todayWeek = weeks;
      }
    }
  }

  return { rows, weekCount, months, baseWeekNumber, todayWeek };
}
