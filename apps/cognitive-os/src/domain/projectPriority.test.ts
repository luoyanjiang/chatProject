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

    expect(rankedItems.map((entry) => entry.item.title)).toEqual(
      expect.arrayContaining(['自营收车', '品类动效', 'DCN', '门店销售', '加盟商专项', '经销模式专项', 'C2C专项']),
    );
    expect(rankedItems).toHaveLength(7);
    expect(rankedItems.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('recalculates rank with the channel-selected priority model', () => {
    const demoItems = createDemoProjectPriorityItems('channel-sales');
    const updatedItems = [
      updateProjectPriorityItem(demoItems[0], {
        inputs: { effort: 40 },
      }),
      ...demoItems.slice(1),
    ];

    expect(rankProjectPriorityItems(updatedItems, 'rice')[0].item.id).not.toBe(demoItems[0].id);
    expect(rankProjectPriorityItems(demoItems, 'wsjf')[0].score.breakdown.map((part) => part.label)).toEqual([
      'Business value',
      'Time criticality',
      'Risk reduction',
      'Job size',
    ]);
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
    const points = deriveProjectPriorityMatrixPoints(createDemoProjectPriorityItems('channel-sales'), 'wsjf');

    expect(points).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'project-priority-owned-car-purchase',
          label: '自营收车',
          modelId: 'wsjf',
        }),
      ]),
    );
    expect(points.every((point) => point.xPercent >= 0 && point.xPercent <= 100)).toBe(true);
    expect(points.every((point) => point.yPercent >= 0 && point.yPercent <= 100)).toBe(true);
  });
});
