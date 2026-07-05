import {
  calculateProjectPriorityScore,
  type ProjectPriorityFieldDefinition,
  type ProjectPriorityFieldKey,
  type ProjectPriorityItem,
  type ProjectPriorityModelId,
  type ProjectPriorityReview,
  type ProjectPriorityReviewStatus,
  type ProjectPriorityScore,
} from './projectPriority';

export const formatScore = (score: number) =>
  new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: score >= 100 ? 0 : 1,
  }).format(score);

export const formatInputValue = (value: number | undefined) => (typeof value === 'number' && Number.isFinite(value) ? value : '');

export const formatEvaluationValue = (value: number) =>
  new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: value > 0 && value < 1 ? 2 : 1,
  }).format(value);

export const formatEvaluationBreakdown = (item: ProjectPriorityItem, modelId: ProjectPriorityModelId) =>
  calculateProjectPriorityScore(item, modelId)
    .breakdown.map((part) => `${part.label} ${formatEvaluationValue(part.value)}`)
    .join(' · ');

/** 委员会校准乘数：按 AI 评审状态放大/压缩 AI 建议分，四象限图的综合评估值共用同一口径。 */
export const committeeScoreMultiplierByReviewStatus: Record<ProjectPriorityReviewStatus, number> = {
  blocked: 0.92,
  needs_review: 0.96,
  ready: 1.02,
};

export const getCommitteeScore = (entry: { review: ProjectPriorityReview; score: ProjectPriorityScore }) =>
  entry.score.score * committeeScoreMultiplierByReviewStatus[entry.review.status];

export const formatCommitteeScore = (entry: { review: ProjectPriorityReview; score: ProjectPriorityScore }) =>
  formatScore(getCommitteeScore(entry));

export const clampNumericFieldValue = (value: number, field: ProjectPriorityFieldDefinition) => {
  const minValue = typeof field.min === 'number' ? field.min : Number.NEGATIVE_INFINITY;
  const maxValue = typeof field.max === 'number' ? field.max : Number.POSITIVE_INFINITY;

  return Math.min(maxValue, Math.max(minValue, value));
};

export const roundCommitteeValue = (value: number) => Math.round(value * 100) / 100;

export const getCommitteeCalibrationValue = (field: ProjectPriorityFieldDefinition, currentValue: number | undefined) => {
  const safeCurrentValue = typeof currentValue === 'number' && Number.isFinite(currentValue) ? currentValue : field.min ?? 0;
  const deltaByField: Partial<Record<ProjectPriorityFieldKey, number>> = {
    businessValue: 8,
    confidence: 0.08,
    effort: -0.4,
    expectedBenefit: 8,
    impact: 0.7,
    implementationCost: -3,
    jobSize: -0.5,
    reach: 120,
    riskReduction: 5,
    strategicAlignment: 0.6,
    timeCriticality: 5,
  };

  return roundCommitteeValue(clampNumericFieldValue(safeCurrentValue + (deltaByField[field.key] ?? 0), field));
};

export const getMatrixPointEdgeClass = (xPercent: number) => {
  if (xPercent >= 78) {
    return 'edge-right';
  }

  if (xPercent <= 22) {
    return 'edge-left';
  }

  return '';
};

export const getDefaultInputsForModel = (modelId: ProjectPriorityModelId): ProjectPriorityItem['inputs'] => {
  if (modelId === 'wsjf') {
    return {
      businessValue: 40,
      jobSize: 5,
      riskReduction: 20,
      timeCriticality: 20,
    };
  }

  if (modelId === 'cost_benefit') {
    return {
      confidence: 0.7,
      expectedBenefit: 50,
      implementationCost: 30,
      strategicAlignment: 30,
    };
  }

  return {
    confidence: 0.7,
    effort: 3,
    impact: 1,
    reach: 100,
  };
};
