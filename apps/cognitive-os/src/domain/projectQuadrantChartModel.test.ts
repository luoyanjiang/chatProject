import { describe, expect, it } from 'vitest';
import { rankProjectPriorityItems, type ProjectPriorityItem } from './projectPriority';
import {
  buildProjectQuadrantChartModel,
  projectQuadrantHintByKey,
  projectQuadrantLabelByKey,
  toProjectQuadrantPercent,
} from './projectQuadrantChartModel';

const createRiceItem = (
  id: string,
  title: string,
  inputs: ProjectPriorityItem['inputs'],
  status: ProjectPriorityItem['status'] = 'draft',
): ProjectPriorityItem => ({
  assumptions: ['核心假设：目标用户会持续使用该能力'],
  channelId: `channel-${id}`,
  completionCriteria: '上线后 4 周内核心指标提升 10% 并通过验收',
  evidenceRefs: [`analytics:${id}`],
  expectedOutcome: '转化率提升 10%',
  goal: '90 天内把目标转化率从 8% 提升到 10%',
  id,
  implementationStrategy: '先灰度再全量，保留回滚开关',
  inputs,
  modelId: 'rice',
  owner: 'member-owner',
  problem: '现有流程转化损耗明显，缺少统一承接方案',
  status,
  targetUsers: '一线销售与运营',
  title,
});

const createQuadrantEntries = () =>
  rankProjectPriorityItems(
    [
      createRiceItem('project-do-now', '高价值低成本项目', { confidence: 1, effort: 1, impact: 3, reach: 1000 }),
      createRiceItem('project-schedule', '高价值高成本项目', { confidence: 1, effort: 10, impact: 3, reach: 1000 }),
      createRiceItem('project-quick-fill', '低价值低成本项目', { confidence: 1, effort: 1, impact: 1, reach: 100 }),
      createRiceItem('project-avoid', '低价值高成本项目', { confidence: 1, effort: 10, impact: 1, reach: 100 }),
    ],
    'rice',
  );

describe('project quadrant chart model', () => {
  it('converts committee-calibrated value and effort cost into plot coordinates', () => {
    const model = buildProjectQuadrantChartModel(createQuadrantEntries(), 'rice');
    const pointById = new Map(model.points.map((point) => [point.id, point]));
    const doNowPoint = pointById.get('project-do-now');
    const avoidPoint = pointById.get('project-avoid');

    expect(model.points).toHaveLength(4);
    expect(model.costDomainMax).toBe(10);
    expect(doNowPoint?.value).toBe(10);
    expect(doNowPoint?.cost).toBe(1);
    expect(doNowPoint?.xPercent).toBeCloseTo(toProjectQuadrantPercent(1 / 10), 5);
    expect(doNowPoint?.yPercent).toBeCloseTo(94, 5);
    expect(avoidPoint?.xPercent).toBeCloseTo(94, 5);
    expect(avoidPoint?.yPercent).toBeLessThan(50);
    expect(model.points.every((point) => point.xPercent >= 6 && point.xPercent <= 94)).toBe(true);
    expect(model.points.every((point) => point.yPercent >= 6 && point.yPercent <= 94)).toBe(true);
  });

  it('classifies points into the four labeled quadrants', () => {
    const model = buildProjectQuadrantChartModel(createQuadrantEntries(), 'rice');
    const quadrantById = new Map(model.points.map((point) => [point.id, point.quadrant]));

    expect(quadrantById.get('project-do-now')).toBe('do_now');
    expect(quadrantById.get('project-schedule')).toBe('schedule');
    expect(quadrantById.get('project-quick-fill')).toBe('quick_fill');
    expect(quadrantById.get('project-avoid')).toBe('avoid');
    expect(projectQuadrantLabelByKey.do_now).toBe('立即做');
    expect(projectQuadrantLabelByKey.schedule).toBe('排期做');
    expect(projectQuadrantLabelByKey.quick_fill).toBe('顺手做');
    expect(projectQuadrantLabelByKey.avoid).toBe('不做');
    expect(projectQuadrantHintByKey.do_now).toBe('高价值低成本');
    expect(projectQuadrantHintByKey.avoid).toBe('低价值高成本');
  });

  it('defaults thresholds to the scale midpoints and accepts overrides', () => {
    const defaultModel = buildProjectQuadrantChartModel(createQuadrantEntries(), 'rice');

    expect(defaultModel.thresholds.value).toBe(5);
    expect(defaultModel.thresholds.cost).toBe(5);
    expect(defaultModel.thresholds.valueYPercent).toBeCloseTo(50, 5);
    expect(defaultModel.thresholds.costXPercent).toBeCloseTo(50, 5);

    const overriddenModel = buildProjectQuadrantChartModel(createQuadrantEntries(), 'rice', {
      costThreshold: 8,
      valueThreshold: 2,
    });
    const quadrantById = new Map(overriddenModel.points.map((point) => [point.id, point.quadrant]));

    expect(overriddenModel.thresholds.cost).toBe(8);
    expect(overriddenModel.thresholds.value).toBe(2);
    expect(overriddenModel.thresholds.costXPercent).toBeCloseTo(toProjectQuadrantPercent(8 / 10), 5);
    expect(quadrantById.get('project-schedule')).toBe('schedule');
    expect(quadrantById.get('project-quick-fill')).toBe('quick_fill');
    expect(quadrantById.get('project-avoid')).toBe('avoid');
  });

  it('spotlights the S-grade project and anchors right-edge labels inward', () => {
    const model = buildProjectQuadrantChartModel(createQuadrantEntries(), 'rice');
    const pointById = new Map(model.points.map((point) => [point.id, point]));

    expect(pointById.get('project-do-now')?.isSpotlight).toBe(true);
    expect(pointById.get('project-schedule')?.isSpotlight).toBe(false);
    expect(pointById.get('project-avoid')?.labelAnchor).toBe('end');
    expect(pointById.get('project-do-now')?.labelAnchor).toBe('start');
  });

  it('builds hover details with value, cost and status labels', () => {
    const model = buildProjectQuadrantChartModel(createQuadrantEntries(), 'rice');
    const doNowPoint = model.points.find((point) => point.id === 'project-do-now');

    expect(doNowPoint?.statusLabel).toBe('草稿');
    expect(doNowPoint?.detail).toContain('高价值低成本项目');
    expect(doNowPoint?.detail).toContain('综合评估值 10/10');
    expect(doNowPoint?.detail).toContain('成本 1（Effort）');
    expect(doNowPoint?.detail).toContain('状态 草稿');
    expect(model.valueAxisLabel).toBe('综合评估值（0-10）');
    expect(model.costAxisLabel).toBe('成本（Effort）');
  });

  it('labels the cost axis with the channel model effort field', () => {
    const wsjfModel = buildProjectQuadrantChartModel([], 'wsjf');

    expect(wsjfModel.costAxisLabel).toBe('成本（Job size）');
    expect(wsjfModel.points).toEqual([]);
    expect(Number.isFinite(wsjfModel.thresholds.costXPercent)).toBe(true);
    expect(Number.isFinite(wsjfModel.thresholds.valueYPercent)).toBe(true);
  });
});
