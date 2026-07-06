import { describe, expect, it } from 'vitest';
import { deriveExecutionMonitor } from './executionMonitorModel';
import {
  DATA_ANALYSIS_RISK_INSIGHT_STARS,
  deriveDataAnalysis,
  summarizeDataAnalysis,
} from './dataAnalysisModel';
import type { ProjectTrackingItem } from './projectPriorityTrackingModel';

const NOW = '2026-07-06T00:00:00.000Z';

// 一个「健康」的跟进项基线：完成度达标、无逾期/缺口、风险低、效果仍是占位（未回收）。
const makeTrackingItem = (
  overrides: Partial<ProjectTrackingItem> & Pick<ProjectTrackingItem, 'id' | 'title'>,
): ProjectTrackingItem => ({
  brdCanvasTitle: '业务需求文档',
  executionSource: '内置 List',
  owner: '项目负责人',
  channelId: 'channel-project-demo',
  requirementListSummary: '需求 List 字段：Key、标题、PRD 链接、负责人、状态。',
  requirementDone: 8,
  requirementTotal: 10,
  requirementProgress: 80,
  overdueRequirementCount: 0,
  missingOwnerRequirementCount: 0,
  missingPrdLinkRequirementCount: 0,
  requirementGaps: [],
  requirementHealthSummary: '需求 List 健康：未发现逾期、负责人或 PRD 链接缺口。',
  workflowLabel: '租户统一工作流：项目需求交付',
  launchSummary: '已完成本期需求验收，进入上线效果观察。',
  prdIssueSummary: 'PRD 核心范围、完成标准和验收口径已可支持项目跟进。',
  communicationIssueSummary: '项目频道已有讨论、文档和证据引用。',
  riskStars: 2,
  riskSummary: '当前风险可控，继续按里程碑观察。',
  effectSummary: '待项目 Owner 补充上线效果。',
  effectLink: 'https://analytics.signalhub.local/projects/demo',
  nextCheckpoint: '上线观察',
  ...overrides,
});

// 便捷：先按 E1 折算健康度，再喂给数据分析模型，完全复现工作台的调用链（同源真实数据）。
const analyze = (trackingItems: ProjectTrackingItem[]) => {
  const executionHealth = deriveExecutionMonitor({ trackingItems, now: NOW });
  return {
    executionHealth,
    insights: deriveDataAnalysis({ executionHealth, trackingItems, now: NOW }),
  };
};

describe('data analysis model', () => {
  it('emits an effect insight only when a real (non-placeholder) effect summary is recorded', () => {
    const withEffect = analyze([
      makeTrackingItem({
        id: 'p',
        title: '效果项目',
        requirementProgress: 70,
        effectSummary: '上线首周转化率 +12%，客服工单下降 8%。',
      }),
    ]);
    const withoutEffect = analyze([makeTrackingItem({ id: 'p', title: '占位项目', requirementProgress: 70 })]);

    const effect = withEffect.insights.find((insight) => insight.category === 'effect');
    expect(effect).toBeDefined();
    // 归因把「完成 70%、领先目标 10pp」与效果文本拼在一起。
    expect(effect?.headline).toContain('70%');
    expect(effect?.headline).toContain('领先目标 10pp');
    expect(effect?.detail).toContain('上线首周转化率 +12%');

    // 占位效果（待项目 Owner…）不产出 effect 洞察。
    expect(withoutEffect.insights.some((insight) => insight.category === 'effect')).toBe(false);
  });

  it('emits a deviation insight from behind-target progress and alerts, scaling signalStrength with the gap', () => {
    const far = analyze([makeTrackingItem({ id: 'p1', title: '严重落后', requirementProgress: 40 })]);
    const near = analyze([makeTrackingItem({ id: 'p2', title: '轻微落后', requirementProgress: 55 })]);

    const farDeviation = far.insights.find((insight) => insight.category === 'deviation');
    const nearDeviation = near.insights.find((insight) => insight.category === 'deviation');

    expect(farDeviation).toBeDefined();
    expect(farDeviation?.headline).toContain('落后目标 20pp');
    // 落后越多，信号越强。
    expect(farDeviation!.signalStrength).toBeGreaterThan(nearDeviation!.signalStrength);
  });

  it('emits a deviation insight for an on-target project that still carries alerts', () => {
    // 完成度达标（80% ≥ 60%），但存在逾期告警 → 仍产出偏差信号（来源为告警而非落后）。
    const { insights } = analyze([
      makeTrackingItem({ id: 'p', title: '达标但逾期', requirementProgress: 80, overdueRequirementCount: 2 }),
    ]);
    const deviation = insights.find((insight) => insight.category === 'deviation');

    expect(deviation).toBeDefined();
    expect(deviation?.headline).toContain('已达目标');
    expect(deviation?.detail).toContain('逾期');
  });

  it('emits a risk insight only at or above the risk threshold, scaling with risk stars', () => {
    const high = analyze([makeTrackingItem({ id: 'p1', title: '高风险', requirementProgress: 90, riskStars: 5 })]);
    const mid = analyze([makeTrackingItem({ id: 'p2', title: '中风险', requirementProgress: 90, riskStars: 4 })]);
    const low = analyze([makeTrackingItem({ id: 'p3', title: '低风险', requirementProgress: 90, riskStars: 3 })]);

    const highRisk = high.insights.find((insight) => insight.category === 'risk');
    const midRisk = mid.insights.find((insight) => insight.category === 'risk');

    expect(highRisk).toBeDefined();
    expect(midRisk).toBeDefined();
    expect(highRisk?.headline).toContain('风险 5★');
    // 5★ 信号强于 4★。
    expect(highRisk!.signalStrength).toBeGreaterThan(midRisk!.signalStrength);
    // 低于阈值（3★）不单列风险洞察。
    expect(low.insights.some((insight) => insight.category === 'risk')).toBe(false);
    expect(DATA_ANALYSIS_RISK_INSIGHT_STARS).toBe(4);
  });

  it('always emits a portfolio-relative trend insight comparing progress to the portfolio average', () => {
    const { insights } = analyze([
      makeTrackingItem({ id: 'lead', title: '领先项目', requirementProgress: 80 }),
      makeTrackingItem({ id: 'lag', title: '落后项目', requirementProgress: 40 }),
    ]);

    // 组合均值 = round((80 + 40) / 2) = 60。
    const leadTrend = insights.find((insight) => insight.projectId === 'lead' && insight.category === 'trend');
    const lagTrend = insights.find((insight) => insight.projectId === 'lag' && insight.category === 'trend');

    expect(leadTrend?.headline).toContain('领先组合均值 20pp');
    expect(leadTrend?.detail).toContain('组合均值 60%');
    expect(lagTrend?.headline).toContain('落后组合均值 20pp');
    expect(leadTrend?.signalStrength).toBe(20);
  });

  it('yields fewer insights for an on-track, no-effect project than a troubled one', () => {
    const { insights } = analyze([
      makeTrackingItem({ id: 'healthy', title: '健康项目', requirementProgress: 80, riskStars: 2 }),
      makeTrackingItem({
        id: 'troubled',
        title: '问题项目',
        requirementProgress: 40,
        overdueRequirementCount: 2,
        riskStars: 5,
        effectSummary: '上线后指标未达预期，转化率仅 +2%。',
      }),
    ]);

    const healthyInsights = insights.filter((insight) => insight.projectId === 'healthy');
    const troubledInsights = insights.filter((insight) => insight.projectId === 'troubled');

    // 健康、无效果项目只产出 trend 一条。
    expect(healthyInsights.map((insight) => insight.category)).toEqual(['trend']);
    // 问题项目产出 effect + deviation + risk + trend 四条。
    expect(troubledInsights.map((insight) => insight.category)).toEqual(['effect', 'deviation', 'risk', 'trend']);
    expect(troubledInsights.length).toBeGreaterThan(healthyInsights.length);
  });

  it('produces stable ids and is fully deterministic across runs', () => {
    const items = [
      makeTrackingItem({ id: 'project-a', title: '项目 A', requirementProgress: 40, riskStars: 5 }),
      makeTrackingItem({ id: 'project-b', title: '项目 B', requirementProgress: 90, riskStars: 2 }),
    ];

    const executionHealth = deriveExecutionMonitor({ trackingItems: items, now: NOW });
    const first = deriveDataAnalysis({ executionHealth, trackingItems: items, now: NOW });
    const second = deriveDataAnalysis({ executionHealth, trackingItems: items, now: NOW });

    // 相同输入完全一致（幂等、可重放）。
    expect(first).toEqual(second);
    // 稳定 id：insight-<projectId>-<category>。
    expect(first.some((insight) => insight.id === 'insight-project-a-deviation')).toBe(true);
    expect(first.some((insight) => insight.id === 'insight-project-a-risk')).toBe(true);
    expect(first.some((insight) => insight.id === 'insight-project-b-trend')).toBe(true);
    // id 全部唯一。
    expect(new Set(first.map((insight) => insight.id)).size).toBe(first.length);
  });

  it('keeps every signalStrength within the 0-100 range', () => {
    const { insights } = analyze([
      makeTrackingItem({
        id: 'p',
        title: '极端项目',
        requirementProgress: 5,
        overdueRequirementCount: 5,
        missingOwnerRequirementCount: 3,
        missingPrdLinkRequirementCount: 3,
        riskStars: 5,
        effectSummary: '上线后指标全面回落。',
      }),
    ]);

    for (const insight of insights) {
      expect(insight.signalStrength).toBeGreaterThanOrEqual(0);
      expect(insight.signalStrength).toBeLessThanOrEqual(100);
    }
  });

  it('summarizes the portfolio: counts by category, average progress, top deviation and attention count', () => {
    const trackingItems = [
      makeTrackingItem({
        id: 'a',
        title: '项目 A',
        requirementProgress: 30,
        overdueRequirementCount: 2,
        riskStars: 5,
        effectSummary: '上线首周效果不及预期。',
      }),
      makeTrackingItem({ id: 'b', title: '项目 B', requirementProgress: 50, riskStars: 2 }),
      makeTrackingItem({ id: 'c', title: '项目 C', requirementProgress: 90, riskStars: 2 }),
    ];
    const executionHealth = deriveExecutionMonitor({ trackingItems, now: NOW });
    const insights = deriveDataAnalysis({ executionHealth, trackingItems, now: NOW });
    const summary = summarizeDataAnalysis(insights, executionHealth);

    expect(summary.projectCount).toBe(3);
    expect(summary.total).toBe(insights.length);
    // 组合均值 = round((30 + 50 + 90) / 3) = round(56.67) = 57。
    expect(summary.averageProgressPercent).toBe(57);
    // trend 每个项目一条 → 3 条。
    expect(summary.countByCategory.trend).toBe(3);
    // A、B 落后目标（<60） → 2 条偏差；A 是唯一 5★ → 1 条风险。
    expect(summary.countByCategory.deviation).toBe(2);
    expect(summary.countByCategory.risk).toBe(1);
    expect(summary.countByCategory.effect).toBe(1);
    // 需关注 = deviation + risk。
    expect(summary.attentionInsightCount).toBe(3);
    // 最强偏差来自落后最多的项目 A。
    expect(summary.topDeviation?.projectId).toBe('a');
  });

  it('returns an empty insight list and an all-zero summary for empty input', () => {
    const insights = deriveDataAnalysis({ executionHealth: [], trackingItems: [], now: NOW });
    expect(insights).toEqual([]);

    const summary = summarizeDataAnalysis([], []);
    expect(summary).toEqual({
      total: 0,
      projectCount: 0,
      countByCategory: { effect: 0, deviation: 0, risk: 0, trend: 0 },
      averageProgressPercent: 0,
      topDeviation: undefined,
      attentionInsightCount: 0,
    });
  });
});
