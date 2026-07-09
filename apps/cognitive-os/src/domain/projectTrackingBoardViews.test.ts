import { describe, expect, it } from 'vitest';

import type { ProjectTrackingItem } from './projectPriorityTrackingModel';
import {
  buildProjectTrackingKanban,
  buildProjectTrackingTimeline,
  resolveProjectTrackingStage,
} from './projectTrackingBoardViews';

const trackingItem = (overrides: Partial<ProjectTrackingItem> = {}): ProjectTrackingItem =>
  ({
    brdCanvasTitle: 'BRD',
    executionSource: '内置 List',
    id: 'proj-1',
    title: '项目一',
    owner: '张三',
    channelId: 'channel-1',
    requirementListSummary: '',
    requirementDone: 5,
    requirementTotal: 10,
    requirementProgress: 50,
    overdueRequirementCount: 0,
    missingOwnerRequirementCount: 0,
    missingPrdLinkRequirementCount: 0,
    requirementGaps: [],
    requirementHealthSummary: '',
    workflowLabel: '',
    launchSummary: '',
    prdIssueSummary: '',
    communicationIssueSummary: '',
    riskStars: 2,
    riskSummary: '',
    effectSummary: '',
    effectLink: '',
    nextCheckpoint: '需求推进',
    ...overrides,
  }) as ProjectTrackingItem;

describe('resolveProjectTrackingStage', () => {
  it('routes 4-star+ risk to the risk stage regardless of progress', () => {
    expect(resolveProjectTrackingStage(trackingItem({ riskStars: 4, requirementProgress: 90 }), true)).toBe('risk');
  });

  it('routes near-done projects to launch until effect is recorded, then review', () => {
    expect(resolveProjectTrackingStage(trackingItem({ riskStars: 2, requirementProgress: 85 }), false)).toBe('launch');
    expect(resolveProjectTrackingStage(trackingItem({ riskStars: 2, requirementProgress: 85 }), true)).toBe('review');
  });

  it('keeps in-progress projects in the requirement stage', () => {
    expect(resolveProjectTrackingStage(trackingItem({ riskStars: 2, requirementProgress: 40 }), false)).toBe('requirement');
  });
});

describe('buildProjectTrackingKanban', () => {
  it('always returns the four stage columns in fixed order, filling each with matching cards', () => {
    const columns = buildProjectTrackingKanban(
      [
        trackingItem({ id: 'a', riskStars: 5, requirementProgress: 30 }),
        trackingItem({ id: 'b', riskStars: 2, requirementProgress: 40 }),
        trackingItem({ id: 'c', riskStars: 2, requirementProgress: 90 }),
      ],
      () => false,
    );

    expect(columns.map((column) => column.key)).toEqual(['risk', 'requirement', 'launch', 'review']);
    expect(columns[0].cards.map((card) => card.item.id)).toEqual(['a']);
    expect(columns[1].cards.map((card) => card.item.id)).toEqual(['b']);
    expect(columns[2].cards.map((card) => card.item.id)).toEqual(['c']);
    expect(columns[3].cards).toEqual([]);
  });

  it('moves a near-done project into review once effect is recorded', () => {
    const columns = buildProjectTrackingKanban(
      [trackingItem({ id: 'c', riskStars: 2, requirementProgress: 90 })],
      (item) => item.id === 'c',
    );

    expect(columns[2].cards).toEqual([]);
    expect(columns[3].cards.map((card) => card.item.id)).toEqual(['c']);
  });
});

describe('buildProjectTrackingTimeline', () => {
  it('orders by stage weight, then by ascending progress, then by title', () => {
    const timeline = buildProjectTrackingTimeline(
      [
        trackingItem({ id: 'review', title: 'Z', riskStars: 2, requirementProgress: 95 }),
        trackingItem({ id: 'risk', title: 'A', riskStars: 5, requirementProgress: 10 }),
        trackingItem({ id: 'req-low', title: 'B', riskStars: 2, requirementProgress: 20 }),
        trackingItem({ id: 'req-high', title: 'C', riskStars: 2, requirementProgress: 60 }),
      ],
      (item) => item.id === 'review',
    );

    expect(timeline.map((entry) => entry.item.id)).toEqual(['risk', 'req-low', 'req-high', 'review']);
    expect(timeline.map((entry) => entry.order)).toEqual([0, 1, 2, 3]);
  });
});
