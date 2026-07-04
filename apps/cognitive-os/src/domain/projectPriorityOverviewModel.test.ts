import { describe, expect, it } from 'vitest';
import type { ProjectOverviewInput } from './projectChannelGovernance';
import { createDemoProjectPriorityItems } from './projectPriority';
import {
  buildOverviewRiskDetails,
  resolveOverviewGrade,
  resolveOverviewProgress,
  resolveOverviewResourcePressure,
  resolveOverviewRiskLevel,
  resolveOverviewRiskStars,
  resolveOverviewStage,
  resolveOverviewStageFromInitiationStatus,
} from './projectPriorityOverviewModel';

const createOverviewInput = (overrides: Partial<ProjectOverviewInput> = {}): ProjectOverviewInput =>
  ({
    channelId: 'channel-project-owned-cars',
    grade: 'A',
    id: 'project-priority-owned-cars',
    owner: 'member-owner',
    progressPercent: 40,
    resourcePressure: 'medium',
    riskLevel: 'normal',
    stage: 'executing',
    title: '自营收车',
    ...overrides,
  }) as ProjectOverviewInput;

describe('projectPriorityOverviewModel', () => {
  it('resolves overview stage from item status and review status', () => {
    const item = createDemoProjectPriorityItems('channel-project-management')[0];

    expect(resolveOverviewStage({ ...item, status: 'approved' }, 'ready')).toBe('executing');
    expect(resolveOverviewStage({ ...item, status: 'submitted' }, 'ready')).toBe('priority_review');
    expect(resolveOverviewStage({ ...item, status: 'submitted' }, 'blocked')).toBe('under_committee_review');
    expect(resolveOverviewStage({ ...item, status: 'draft' }, 'needs_review')).toBe('revision_requested');
  });

  it('resolves risk level, resource pressure, grade and progress', () => {
    const item = createDemoProjectPriorityItems('channel-project-management')[0];

    expect(resolveOverviewRiskLevel({ ...item, risks: [] }, 'blocked')).toBe('critical');
    expect(resolveOverviewRiskLevel({ ...item, risks: ['依赖风险'] }, 'ready')).toBe('warning');
    expect(resolveOverviewResourcePressure(5)).toBe('high');
    expect(resolveOverviewResourcePressure(3)).toBe('medium');
    expect(resolveOverviewResourcePressure(1)).toBe('low');
    expect([1, 3, 5, 6].map(resolveOverviewGrade)).toEqual(['S', 'A', 'B', 'C']);
    expect(resolveOverviewProgress({ ...item, status: 'approved' }, 'ready')).toBe(72);
  });

  it('resolves stage from initiation review status', () => {
    expect(resolveOverviewStageFromInitiationStatus('approved')).toBe('initiation_approved');
    expect(resolveOverviewStageFromInitiationStatus('revision_requested')).toBe('revision_requested');
    expect(resolveOverviewStageFromInitiationStatus('under_review')).toBe('under_committee_review');
    expect(resolveOverviewStageFromInitiationStatus('submitted')).toBe('submitted_for_initiation');
  });

  it('rates risk stars and produces owner readable risk details', () => {
    expect(resolveOverviewRiskStars(createOverviewInput({ riskLevel: 'critical' }))).toBe(5);
    expect(
      resolveOverviewRiskStars(createOverviewInput({ progressPercent: 18, resourcePressure: 'high' })),
    ).toBe(5);
    expect(resolveOverviewRiskStars(createOverviewInput({ riskLevel: 'warning' }))).toBe(3);
    expect(resolveOverviewRiskStars(createOverviewInput({ resourcePressure: 'low' }))).toBe(1);

    const details = buildOverviewRiskDetails(createOverviewInput({ progressPercent: 20, resourcePressure: 'high' }));
    expect(details).toHaveLength(3);
    expect(details[0]).toContain('进度落后');
    expect(details[2]).toContain('资源压力：高压力');
  });
});
