import { describe, expect, it } from 'vitest';
import {
  createDemoProjectPriorityItems,
  deriveProjectPriorityMatrixPoints,
  rankProjectPriorityItems,
  reviewProjectPriorityItem,
  updateProjectPriorityItem,
  type ProjectPriorityItem,
} from './projectPriority';

describe('project priority model', () => {
  it('ranks demo projects by deterministic model score', () => {
    const rankedItems = rankProjectPriorityItems(createDemoProjectPriorityItems('channel-sales'));

    expect(rankedItems[0].item.title).toBe('Enterprise onboarding signal loop');
    expect(rankedItems[0].score.score).toBeGreaterThan(800);
    expect(rankedItems.map((entry) => entry.rank)).toEqual([1, 2, 3]);
  });

  it('recalculates rank when scoring inputs are edited', () => {
    const demoItems = createDemoProjectPriorityItems('channel-sales');
    const updatedItems = [
      updateProjectPriorityItem(demoItems[0], {
        inputs: { effort: 40 },
      }),
      demoItems[1],
    ];

    expect(rankProjectPriorityItems(updatedItems)[0].item.id).toBe('project-priority-partner-api');
  });

  it('flags weak charter content with local AI-style review findings', () => {
    const weakItem: ProjectPriorityItem = {
      ...createDemoProjectPriorityItems('channel-sales')[0],
      id: 'project-priority-weak',
      title: 'Weak draft',
      problem: '',
      goal: 'Improve onboarding',
      assumptions: [],
      implementationStrategy: 'Build it',
      completionCriteria: 'Done',
      evidenceRefs: [],
      inputs: {
        reach: 1200,
        impact: 3,
        confidence: 0.35,
        effort: 8,
      },
    };

    const review = reviewProjectPriorityItem(weakItem);

    expect(review.status).toBe('blocked');
    expect(review.findings.map((finding) => finding.field)).toEqual(
      expect.arrayContaining(['problem', 'assumptions', 'implementationStrategy', 'completionCriteria', 'evidenceRefs']),
    );
  });

  it('derives labeled matrix points for each project', () => {
    const points = deriveProjectPriorityMatrixPoints(createDemoProjectPriorityItems('channel-sales'));

    expect(points).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'project-priority-onboarding',
          label: 'Enterprise onboarding signal loop',
        }),
      ]),
    );
    expect(points.every((point) => point.xPercent >= 0 && point.xPercent <= 100)).toBe(true);
    expect(points.every((point) => point.yPercent >= 0 && point.yPercent <= 100)).toBe(true);
  });
});
