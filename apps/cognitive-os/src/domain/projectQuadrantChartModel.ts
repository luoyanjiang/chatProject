import {
  getProjectPriorityModel,
  type ProjectPriorityModelId,
  type RankedProjectPriorityItem,
} from './projectPriority';
import { committeeScoreMultiplierByReviewStatus, formatEvaluationValue } from './projectPriorityCommitteeScoreModel';
import { statusLabelByStatus } from './projectPriorityDisplayModel';
import { resolveOverviewGrade } from './projectPriorityOverviewModel';

/**
 * 4.4 四象限判断图纯 model：落点坐标换算、象限归类和阈值。
 *
 * 数据映射（以现状字段为准）：
 * - 纵轴「综合评估值（0-10）」= 模型价值轴（score.valueAxis，如 Reach x Impact x Confidence）
 *   x 委员会校准乘数（committeeScoreMultiplierByReviewStatus，与委员会分同一口径），再按当前
 *   项目集合的最大值归一化到 0-10；
 * - 横轴「成本」= 模型工作量估算字段（score.effortAxis：Effort / Job size / Implementation cost）。
 */
export type ProjectQuadrantKey = 'avoid' | 'do_now' | 'quick_fill' | 'schedule';

export const projectQuadrantLabelByKey: Record<ProjectQuadrantKey, string> = {
  avoid: '不做',
  do_now: '立即做',
  quick_fill: '顺手做',
  schedule: '排期做',
};

export const projectQuadrantHintByKey: Record<ProjectQuadrantKey, string> = {
  avoid: '低价值高成本',
  do_now: '高价值低成本',
  quick_fill: '低价值低成本',
  schedule: '高价值高成本',
};

/** 纵轴固定量程：综合评估值换算到 0-10。 */
export const projectQuadrantValueMax = 10;

/** 与旧矩阵一致的绘图内边距换算：比例 0-1 映射为 6%-94%，落点不贴边。 */
export const toProjectQuadrantPercent = (ratio: number) => {
  const safeRatio = Number.isFinite(ratio) ? ratio : 0;

  return Math.min(Math.max(6 + safeRatio * 88, 6), 94);
};

export interface ProjectQuadrantChartPoint {
  cost: number;
  detail: string;
  id: string;
  isSpotlight: boolean;
  label: string;
  labelAnchor: 'end' | 'start';
  quadrant: ProjectQuadrantKey;
  statusLabel: string;
  value: number;
  xPercent: number;
  yPercent: number;
}

export interface ProjectQuadrantChartThresholds {
  cost: number;
  costXPercent: number;
  value: number;
  valueYPercent: number;
}

export interface ProjectQuadrantChartModel {
  costAxisLabel: string;
  costDomainMax: number;
  points: ProjectQuadrantChartPoint[];
  thresholds: ProjectQuadrantChartThresholds;
  valueAxisLabel: string;
}

export interface ProjectQuadrantThresholdOverrides {
  costThreshold?: number;
  valueThreshold?: number;
}

const roundToOneDecimal = (value: number) => Math.round(value * 10) / 10;

const resolveQuadrant = (
  value: number,
  cost: number,
  thresholds: Pick<ProjectQuadrantChartThresholds, 'cost' | 'value'>,
): ProjectQuadrantKey => {
  const isHighValue = value >= thresholds.value;
  const isHighCost = cost >= thresholds.cost;

  if (isHighValue) {
    return isHighCost ? 'schedule' : 'do_now';
  }

  return isHighCost ? 'avoid' : 'quick_fill';
};

/**
 * 阈值：横竖各一条虚线。默认取量程中点（价值 5/10、成本为最大成本的一半，
 * 与旧矩阵「超过一半即高投入」的口径一致），可通过 overrides 按委员会约定调整。
 */
export function buildProjectQuadrantChartModel(
  entries: RankedProjectPriorityItem[],
  modelId: ProjectPriorityModelId,
  overrides?: ProjectQuadrantThresholdOverrides,
): ProjectQuadrantChartModel {
  const model = getProjectPriorityModel(modelId);
  const calibratedValues = entries.map(
    (entry) => entry.score.valueAxis * committeeScoreMultiplierByReviewStatus[entry.review.status],
  );
  const maxCalibratedValue = Math.max(...calibratedValues, 0) || 1;
  const costDomainMax = Math.max(...entries.map((entry) => entry.score.effortAxis), 0) || 1;
  const thresholds: ProjectQuadrantChartThresholds = {
    cost: overrides?.costThreshold ?? roundToOneDecimal(costDomainMax / 2),
    costXPercent: 0,
    value: overrides?.valueThreshold ?? projectQuadrantValueMax / 2,
    valueYPercent: 0,
  };

  thresholds.costXPercent = toProjectQuadrantPercent(thresholds.cost / costDomainMax);
  thresholds.valueYPercent = toProjectQuadrantPercent(thresholds.value / projectQuadrantValueMax);

  const points = entries.map((entry, index) => {
    const rawValue = (calibratedValues[index] / maxCalibratedValue) * projectQuadrantValueMax;
    const value = roundToOneDecimal(rawValue);
    const cost = entry.score.effortAxis;
    const statusLabel = statusLabelByStatus[entry.item.status];
    const xPercent = toProjectQuadrantPercent(cost / costDomainMax);

    return {
      cost,
      detail: `${entry.item.title} · 综合评估值 ${formatEvaluationValue(value)}/${projectQuadrantValueMax} · 成本 ${formatEvaluationValue(cost)}（${model.effortAxisLabel}） · 状态 ${statusLabel}`,
      id: entry.item.id,
      isSpotlight: resolveOverviewGrade(entry.rank) === 'S',
      label: entry.item.title,
      labelAnchor: xPercent >= 78 ? ('end' as const) : ('start' as const),
      quadrant: resolveQuadrant(value, cost, thresholds),
      statusLabel,
      value,
      xPercent,
      yPercent: toProjectQuadrantPercent(rawValue / projectQuadrantValueMax),
    };
  });

  return {
    costAxisLabel: `成本（${model.effortAxisLabel}）`,
    costDomainMax,
    points,
    thresholds,
    valueAxisLabel: `综合评估值（0-${projectQuadrantValueMax}）`,
  };
}
