import { EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT } from './executionMonitorModel';
import { isPlaceholderProjectEffectSummary, type ProjectTrackingItem } from './projectPriorityTrackingModel';
import type {
  DataAnalysisSummary,
  ProjectDataInsight,
  ProjectDataInsightCategory,
  ProjectExecutionHealth,
} from './types';

// 数据分析模型（纯函数、可判定，无 LLM 调用）：读取执行监控折算出的健康度（E1）、项目跟进的效果与进度偏差，
// 回答「数据说明了什么？」——把 ProjectExecutionHealth（进度 / 告警 / 风险）与 ProjectTrackingItem（效果）
// 折算成一层「效果归因 / 偏差趋势 / 风险 / 组合趋势」洞察，作为迭代（E3）与复盘将要处理的原料。
// 所有 headline / detail / signalStrength 都由输入字段模板化派生，不编造任何事实或结论。风格对齐既有的
// 可判定构建器（executionMonitorModel / strategyRoadmapModel / feasibilityAssessmentModel）。
//
// 产出规则（唯一、文档化）：以「目标进度 60%」（复用 E1 的扁平阈值）与「组合平均进度」为基准，逐项目产出：
// - effect（效果归因）：仅当项目跟进已回收「真实效果」（非占位摘要）时产出——把完成度对比目标的偏差与效果文本拼在一起。
// - deviation（偏差）：当项目落后目标或存在告警时产出，signalStrength 随落后幅度与告警数放大。
// - risk（风险）：风险星级达到关注阈值（≥ 4★）时单列，signalStrength 随星级放大。
// - trend（组合趋势）：每个项目都产出——本项目进度相对组合平均进度的领先 / 落后。
// on-track、无效果、低风险的项目因不满足前三类的条件，天然只得到一条 trend 洞察（洞察更少）。

export interface DeriveDataAnalysisInput {
  executionHealth: ProjectExecutionHealth[];
  trackingItems: ProjectTrackingItem[];
  now: string;
}

// 风险洞察阈值：风险星级 ≥ 4★（与执行监控 HIGH_RISK_STARS 对齐）才单列为风险信号。
export const DATA_ANALYSIS_RISK_INSIGHT_STARS = 4;

const clampSignalStrength = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

// 完成度对比扁平目标（60%）的偏差标签（以百分点 pp 表述），供 effect 归因复用。
const buildGapLabel = (progressPercent: number): string => {
  const gap = progressPercent - EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT;

  if (gap > 0) {
    return `领先目标 ${gap}pp`;
  }

  if (gap < 0) {
    return `落后目标 ${-gap}pp`;
  }

  return '刚好达标';
};

const averageProgress = (executionHealth: ProjectExecutionHealth[]): number =>
  executionHealth.length === 0
    ? 0
    : Math.round(
        executionHealth.reduce((total, health) => total + health.progressPercent, 0) / executionHealth.length,
      );

export function deriveDataAnalysis({
  executionHealth,
  trackingItems,
  now,
}: DeriveDataAnalysisInput): ProjectDataInsight[] {
  if (executionHealth.length === 0) {
    return [];
  }

  const asOf = now.slice(0, 10);
  const trackingById = new Map(trackingItems.map((item) => [item.id, item]));
  const portfolioAverage = averageProgress(executionHealth);

  const insights: ProjectDataInsight[] = [];

  // 保留输入（健康列表本身有序、源自跟进列表顺序）的顺序，保证可判定、可重放。
  for (const health of executionHealth) {
    const tracking = trackingById.get(health.projectId);
    const gap = health.progressPercent - EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT;
    const gapLabel = buildGapLabel(health.progressPercent);
    const behindGap = Math.max(0, EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT - health.progressPercent);
    const alertCount = health.alerts.length;

    // effect：仅当项目跟进已回收「真实效果」（非占位）时产出效果归因。
    if (tracking && !isPlaceholderProjectEffectSummary(tracking.effectSummary)) {
      insights.push({
        id: `insight-${health.projectId}-effect`,
        projectId: health.projectId,
        title: `${health.title} · 效果归因`,
        category: 'effect',
        headline: `完成 ${health.progressPercent}%，${gapLabel}；效果已回收`,
        detail: `截至 ${asOf}，对照 ${EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT}% 目标（${gapLabel}）。效果：${tracking.effectSummary}`,
        // 效果存在给基础 50，再叠加完成度对目标的偏差幅度。
        signalStrength: clampSignalStrength(50 + Math.abs(gap)),
      });
    }

    // deviation：落后目标或存在告警时产出，signalStrength 随落后幅度（×2）与告警数（×10）放大。
    if (behindGap > 0 || alertCount > 0) {
      insights.push({
        id: `insight-${health.projectId}-deviation`,
        projectId: health.projectId,
        title: `${health.title} · 偏差信号`,
        category: 'deviation',
        headline:
          behindGap > 0 ? `落后目标 ${behindGap}pp，${alertCount} 项告警` : `已达目标但存在 ${alertCount} 项告警`,
        detail: `截至 ${asOf}，偏差来源：${alertCount > 0 ? health.alerts.join('、') : '进度落后目标'}。需在迭代中优先纠偏。`,
        signalStrength: clampSignalStrength(behindGap * 2 + alertCount * 10),
      });
    }

    // risk：风险星级达到关注阈值时单列，signalStrength 随星级放大（每星 20）。
    if (health.riskLevel >= DATA_ANALYSIS_RISK_INSIGHT_STARS) {
      insights.push({
        id: `insight-${health.projectId}-risk`,
        projectId: health.projectId,
        title: `${health.title} · 风险信号`,
        category: 'risk',
        headline: `风险 ${health.riskLevel}★，高于关注阈值 ${DATA_ANALYSIS_RISK_INSIGHT_STARS}★`,
        detail: `风险星级 ${health.riskLevel}/5。${tracking?.riskSummary ?? '需在迭代与复盘中评估范围、资源与依赖。'}`,
        signalStrength: clampSignalStrength(health.riskLevel * 20),
      });
    }

    // trend：组合相对信号——本项目进度对比组合平均进度的领先 / 落后（每项目一条）。
    const trendDiff = health.progressPercent - portfolioAverage;
    insights.push({
      id: `insight-${health.projectId}-trend`,
      projectId: health.projectId,
      title: `${health.title} · 组合趋势`,
      category: 'trend',
      headline:
        trendDiff > 0
          ? `进度领先组合均值 ${trendDiff}pp`
          : trendDiff < 0
            ? `进度落后组合均值 ${-trendDiff}pp`
            : '进度与组合均值持平',
      detail: `组合均值 ${portfolioAverage}%，本项目 ${health.progressPercent}%，用于判断是否为组合内的领先/落后项。`,
      signalStrength: clampSignalStrength(Math.abs(trendDiff)),
    });
  }

  return insights;
}

export function summarizeDataAnalysis(
  insights: ProjectDataInsight[],
  executionHealth: ProjectExecutionHealth[],
): DataAnalysisSummary {
  const countByCategory: Record<ProjectDataInsightCategory, number> = {
    effect: 0,
    deviation: 0,
    risk: 0,
    trend: 0,
  };

  for (const insight of insights) {
    countByCategory[insight.category] += 1;
  }

  // 最强偏差：signalStrength 最高的偏差洞察（并列时保留先出现者，保证可判定）。
  const topDeviation = insights
    .filter((insight) => insight.category === 'deviation')
    .reduce<ProjectDataInsight | undefined>(
      (top, insight) => (top === undefined || insight.signalStrength > top.signalStrength ? insight : top),
      undefined,
    );

  return {
    total: insights.length,
    projectCount: executionHealth.length,
    countByCategory,
    averageProgressPercent: averageProgress(executionHealth),
    topDeviation,
    // 「需要关注」= 偏差 + 风险洞察数（组合级「数据说明了什么」的关注信号）。
    attentionInsightCount: countByCategory.deviation + countByCategory.risk,
  };
}
