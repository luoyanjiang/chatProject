import { describe, expect, it } from 'vitest';
import { calculateProjectPriorityScore, createDemoProjectPriorityItems } from './projectPriority';
import {
  formatCommitteeScore,
  formatScore,
  getCommitteeCalibrationValue,
  getCommitteeScore,
  getDefaultInputsForModel,
  getMatrixPointEdgeClass,
} from './projectPriorityCommitteeScoreModel';

describe('projectPriorityCommitteeScoreModel', () => {
  it('formats scores with one decimal below 100 and none above', () => {
    expect(formatScore(42.375)).toBe('42.4');
    expect(formatScore(123.6)).toBe('124');
  });

  it('adjusts the committee score by review status multiplier', () => {
    const item = createDemoProjectPriorityItems('channel-project-management')[0];
    const score = calculateProjectPriorityScore(item, item.modelId);
    const readyEntry = { review: { status: 'ready' } as never, score };
    const blockedEntry = { review: { status: 'blocked' } as never, score };

    expect(getCommitteeScore(readyEntry)).toBeCloseTo(score.score * 1.02);
    expect(getCommitteeScore(blockedEntry)).toBeCloseTo(score.score * 0.92);
    expect(formatCommitteeScore(readyEntry)).toBe(formatScore(score.score * 1.02));
  });

  it('calibrates field values with a fixed delta clamped to field bounds', () => {
    expect(
      getCommitteeCalibrationValue({ key: 'confidence', label: '信心', max: 1, min: 0 } as never, 0.98),
    ).toBe(1);
    expect(
      getCommitteeCalibrationValue({ key: 'effort', label: '投入', max: 10, min: 0.5 } as never, 0.6),
    ).toBe(0.5);
  });

  it('returns model specific default inputs', () => {
    expect(getDefaultInputsForModel('wsjf')).toEqual({
      businessValue: 40,
      jobSize: 5,
      riskReduction: 20,
      timeCriticality: 20,
    });
    expect(getDefaultInputsForModel('rice')).toMatchObject({ confidence: 0.7, reach: 100 });
  });

  it('classifies matrix point horizontal edges', () => {
    expect(getMatrixPointEdgeClass(80)).toBe('edge-right');
    expect(getMatrixPointEdgeClass(20)).toBe('edge-left');
    expect(getMatrixPointEdgeClass(50)).toBe('');
  });
});
