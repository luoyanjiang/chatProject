import { describe, expect, it } from 'vitest';
import {
  activeLifecycleLabelByScenario,
  projectChannelIdByTitle,
  projectInspectorSections,
  projectLifecycleSteps,
  projectResourcePressureLabelByLevel,
  projectStageLabelByStage,
  reviewLabelByStatus,
  statusLabelByStatus,
} from './projectPriorityDisplayModel';

describe('projectPriorityDisplayModel', () => {
  it('maps priority status and review status to chinese labels', () => {
    expect(statusLabelByStatus.approved).toBe('已批准');
    expect(statusLabelByStatus.submitted).toBe('已提交');
    expect(reviewLabelByStatus.ready).toBe('就绪');
    expect(reviewLabelByStatus.needs_review).toBe('需修订');
  });

  it('maps project channel stages and resource pressure to labels', () => {
    expect(projectStageLabelByStage.priority_review).toBe('优先级评审');
    expect(projectStageLabelByStage.under_committee_review).toBe('委员会评审');
    expect(projectResourcePressureLabelByLevel.high).toBe('高压力');
  });

  it('keeps lifecycle steps in overview → learning scenario order', () => {
    expect(projectLifecycleSteps.map((step) => step.scenario)).toEqual([
      'overview',
      'overview',
      'intake',
      'intake',
      'priority',
      'handoff',
      'learning',
    ]);
    expect(activeLifecycleLabelByScenario.priority).toBe('优先级排序');
  });

  it('exposes inspector sections and demo project channel routing map', () => {
    expect(projectInspectorSections.map((section) => section.key)).toEqual([
      'overview',
      'score',
      'charter',
      'ai',
      'decision',
      'handoff',
    ]);
    expect(projectChannelIdByTitle['自营收车']).toBe('channel-project-owned-cars');
    expect(projectChannelIdByTitle['DCN']).toBe('channel-project-dcn');
  });
});
