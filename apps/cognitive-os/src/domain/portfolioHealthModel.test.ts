import { describe, expect, it } from 'vitest';
import {
  buildPortfolioHealthDimensions,
  summarizePortfolioHealth,
  type PortfolioHealthInput,
} from './portfolioHealthModel';

const healthyInput: PortfolioHealthInput = {
  averageRequirementProgress: 72,
  highRiskProjects: 0,
  resourceHighPressure: 0,
  resourceConflicts: 0,
  brdGapCount: 0,
  intakeEvidenceGaps: 0,
  pendingReviews: 0,
  votingPending: 0,
};

describe('portfolio health named dimensions', () => {
  it('exposes the five named dimensions in a stable order, each with a drill target', () => {
    const dimensions = buildPortfolioHealthDimensions(healthyInput);

    expect(dimensions.map((dimension) => dimension.key)).toEqual([
      'schedule',
      'risk',
      'resource',
      'readiness',
      'review',
    ]);
    expect(dimensions.map((dimension) => dimension.label)).toEqual(['进度', '风险', '资源', '材料', '评审']);
    expect(dimensions.map((dimension) => dimension.drillScenario)).toEqual([
      'monitoring',
      'monitoring',
      'priority',
      'intake',
      'intake',
    ]);
  });

  it('reports every dimension good and zero attention when the portfolio is healthy', () => {
    const dimensions = buildPortfolioHealthDimensions(healthyInput);

    expect(dimensions.every((dimension) => dimension.status === 'good')).toBe(true);
    expect(summarizePortfolioHealth(dimensions).status).toBe('good');
    expect(summarizePortfolioHealth(dimensions).attentionCount).toBe(0);
  });

  it('grades schedule good/warn/critical against the 60/40 thresholds', () => {
    const schedule = (progress: number) =>
      buildPortfolioHealthDimensions({ ...healthyInput, averageRequirementProgress: progress }).find(
        (dimension) => dimension.key === 'schedule',
      );

    expect(schedule(72)?.status).toBe('good');
    expect(schedule(60)?.status).toBe('good');
    expect(schedule(55)?.status).toBe('warn');
    expect(schedule(40)?.status).toBe('warn');
    expect(schedule(30)?.status).toBe('critical');
    expect(schedule(30)?.count).toBe(30);
  });

  it('escalates risk to critical at three or more high-risk projects', () => {
    const risk = (count: number) =>
      buildPortfolioHealthDimensions({ ...healthyInput, highRiskProjects: count }).find(
        (dimension) => dimension.key === 'risk',
      );

    expect(risk(0)?.status).toBe('good');
    expect(risk(2)?.status).toBe('warn');
    expect(risk(3)?.status).toBe('critical');
    expect(risk(2)?.reason).toContain('2 个项目风险星级');
  });

  it('treats any resource conflict as critical even with low pressure', () => {
    const dimensions = buildPortfolioHealthDimensions({ ...healthyInput, resourceHighPressure: 1, resourceConflicts: 1 });
    const resource = dimensions.find((dimension) => dimension.key === 'resource');

    expect(resource?.status).toBe('critical');
    expect(resource?.reason).toContain('同期冲突');
  });

  it('sums BRD and evidence gaps for readiness and flags critical at four', () => {
    const readiness = (brd: number, evidence: number) =>
      buildPortfolioHealthDimensions({ ...healthyInput, brdGapCount: brd, intakeEvidenceGaps: evidence }).find(
        (dimension) => dimension.key === 'readiness',
      );

    expect(readiness(0, 0)?.status).toBe('good');
    expect(readiness(1, 2)?.status).toBe('warn');
    expect(readiness(2, 2)?.status).toBe('critical');
    expect(readiness(2, 2)?.count).toBe(4);
  });

  it('summarizes the worst status and counts only non-good dimensions as attention', () => {
    const dimensions = buildPortfolioHealthDimensions({
      ...healthyInput,
      averageRequirementProgress: 30, // critical
      pendingReviews: 1, // warn
    });
    const summary = summarizePortfolioHealth(dimensions);

    expect(summary.status).toBe('critical');
    expect(summary.attentionCount).toBe(2);
  });
});
