import { describe, expect, it } from 'vitest';
import { buildProjectManagementSavedViews } from './projectManagementSavedViews';

describe('projectManagementSavedViews', () => {
  it('returns PMO saved views with compact column presets', () => {
    const views = buildProjectManagementSavedViews({
      counts: {
        blocked: 2,
        myProjects: 3,
        pendingReview: 4,
        resourceConflicts: 1,
        total: 7,
      },
      role: 'pmo',
    });

    expect(views.map((view) => view.id)).toEqual([
      'pmo-all',
      'pmo-pending-review',
      'pmo-blocked',
      'pmo-resource-conflicts',
    ]);
    expect(views[0]).toMatchObject({
      columnPreset: ['project', 'stage', 'owner', 'risk', 'resource', 'nextAction'],
      count: 7,
      label: '全部项目',
    });
  });

  it('returns owner-specific views without committee-only columns', () => {
    const views = buildProjectManagementSavedViews({
      counts: {
        blocked: 2,
        myProjects: 3,
        pendingReview: 4,
        resourceConflicts: 1,
        total: 7,
      },
      role: 'owner',
    });

    expect(views.map((view) => view.id)).toEqual(['owner-mine', 'owner-blocked']);
    expect(views[0]).toMatchObject({
      columnPreset: ['project', 'stage', 'risk', 'nextAction'],
      count: 3,
      filterKey: 'mine',
    });
  });
});
