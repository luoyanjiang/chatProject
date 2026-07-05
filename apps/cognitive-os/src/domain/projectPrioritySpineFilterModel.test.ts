import { describe, expect, it } from 'vitest';
import type { ProjectLifecycleStage } from './projectLifecycleEvents';
import {
  buildProjectLifecycleSpineFilterSummary,
  countProjectLifecycleSpineStageProjects,
  matchesProjectLifecycleSpineFilter,
  projectLifecycleSpineStages,
  resolveProjectLifecycleSpineNodeStates,
  toggleProjectLifecycleSpineFilter,
} from './projectPrioritySpineFilterModel';

const stageCounts: Record<ProjectLifecycleStage, number> = {
  approved: 0,
  archived: 0,
  draft: 0,
  prioritized: 3,
  rejected: 3,
  retrospective: 1,
  submitted: 0,
  tracking: 0,
  under_review: 0,
};

const emptyStageCounts: Record<ProjectLifecycleStage, number> = {
  approved: 0,
  archived: 0,
  draft: 0,
  prioritized: 0,
  rejected: 0,
  retrospective: 0,
  submitted: 0,
  tracking: 0,
  under_review: 0,
};

describe('projectPrioritySpineFilterModel', () => {
  it('exposes eight spine stages covering every lifecycle stage exactly once', () => {
    expect(projectLifecycleSpineStages.map((stage) => stage.key)).toEqual([
      'discussion_brd',
      'initiation_request',
      'review_vote',
      'initiation_approved',
      'priority_release',
      'tracking',
      'effect_recovery',
      'retrospective_archive',
    ]);
    expect(projectLifecycleSpineStages.map((stage) => stage.label)).toEqual([
      '讨论 · BRD',
      '申请立项',
      '评审 · 投票',
      '立项通过',
      '优先级发布',
      '跟进',
      '效果回收',
      '复盘',
    ]);

    const mappedLifecycleStages = projectLifecycleSpineStages.flatMap((stage) => stage.lifecycleStages);
    expect([...mappedLifecycleStages].sort()).toEqual(
      (
        [
          'approved',
          'archived',
          'draft',
          'prioritized',
          'rejected',
          'retrospective',
          'submitted',
          'tracking',
          'under_review',
        ] as ProjectLifecycleStage[]
      ).sort(),
    );
  });

  it('toggles the active spine filter on repeated clicks', () => {
    expect(toggleProjectLifecycleSpineFilter(undefined, 'priority_release')).toBe('priority_release');
    expect(toggleProjectLifecycleSpineFilter('priority_release', 'priority_release')).toBeUndefined();
    expect(toggleProjectLifecycleSpineFilter('priority_release', 'effect_recovery')).toBe('effect_recovery');
  });

  it('matches lifecycle stages against the active filter predicate', () => {
    expect(matchesProjectLifecycleSpineFilter(undefined, 'prioritized')).toBe(true);
    expect(matchesProjectLifecycleSpineFilter(undefined, undefined)).toBe(true);
    expect(matchesProjectLifecycleSpineFilter('priority_release', 'prioritized')).toBe(true);
    expect(matchesProjectLifecycleSpineFilter('priority_release', 'retrospective')).toBe(false);
    expect(matchesProjectLifecycleSpineFilter('priority_release', undefined)).toBe(false);
    expect(matchesProjectLifecycleSpineFilter('discussion_brd', 'draft')).toBe(true);
    expect(matchesProjectLifecycleSpineFilter('discussion_brd', 'rejected')).toBe(true);
  });

  it('counts projects per spine stage including grouped lifecycle stages', () => {
    expect(countProjectLifecycleSpineStageProjects('discussion_brd', stageCounts)).toBe(3);
    expect(countProjectLifecycleSpineStageProjects('priority_release', stageCounts)).toBe(3);
    expect(countProjectLifecycleSpineStageProjects('effect_recovery', stageCounts)).toBe(1);
    expect(countProjectLifecycleSpineStageProjects('initiation_request', stageCounts)).toBe(0);
  });

  it('derives done/now/todo node states from lifecycle projection stage counts', () => {
    expect(resolveProjectLifecycleSpineNodeStates(stageCounts)).toEqual({
      discussion_brd: 'now',
      effect_recovery: 'now',
      initiation_approved: 'done',
      initiation_request: 'done',
      priority_release: 'now',
      retrospective_archive: 'todo',
      review_vote: 'done',
      tracking: 'done',
    });
    expect(resolveProjectLifecycleSpineNodeStates(emptyStageCounts)).toEqual({
      discussion_brd: 'todo',
      effect_recovery: 'todo',
      initiation_approved: 'todo',
      initiation_request: 'todo',
      priority_release: 'todo',
      retrospective_archive: 'todo',
      review_vote: 'todo',
      tracking: 'todo',
    });
  });

  it('builds the filtering summary only when a spine filter is active', () => {
    expect(buildProjectLifecycleSpineFilterSummary(undefined, stageCounts)).toBeUndefined();
    expect(buildProjectLifecycleSpineFilterSummary('priority_release', stageCounts)).toBe(
      '过滤中：优先级发布 · 3 个项目',
    );
    expect(buildProjectLifecycleSpineFilterSummary('effect_recovery', stageCounts)).toBe('过滤中：效果回收 · 1 个项目');
  });
});
