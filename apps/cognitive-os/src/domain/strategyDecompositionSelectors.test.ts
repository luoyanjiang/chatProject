import { describe, expect, it } from 'vitest';
import { projectSnapshotOpportunitiesForStrategy } from './strategyDecompositionSelectors';
import type { Opportunity } from './types';

const makeOpportunity = (overrides: Partial<Opportunity> & Pick<Opportunity, 'id' | 'businessImpact'>): Opportunity => ({
  title: '机会',
  summary: '摘要',
  status: 'triaged',
  channelIds: [],
  signalIds: [],
  sourceRefs: [],
  evidenceRefs: [],
  ontologyRefs: [],
  relatedIdeaIds: [],
  hypothesisIds: [],
  knowledgeInteractionIds: [],
  heatScore: 0.6,
  evidenceStrength: 0.6,
  knowledgeSupport: 0.6,
  riskLevel: 'L1',
  createdAt: '2026-07-05T00:00:00.000Z',
  updatedAt: '2026-07-05T00:00:00.000Z',
  ...overrides,
});

describe('projectSnapshotOpportunitiesForStrategy', () => {
  it('scales 0–1 businessImpact (from promoteSignalsToOpportunity) up to the 0–100 domain scale', () => {
    const [result] = projectSnapshotOpportunitiesForStrategy([makeOpportunity({ id: 'opp-live', businessImpact: 0.92 })]);
    expect(result.businessImpact).toBe(92);
  });

  it('leaves already-0–100 businessImpact untouched (demo opportunities pass through unchanged)', () => {
    const demo = makeOpportunity({ id: 'opp-demo', businessImpact: 82 });
    const [result] = projectSnapshotOpportunitiesForStrategy([demo]);
    expect(result.businessImpact).toBe(82);
    expect(result).toEqual(demo);
  });

  it('treats businessImpact of exactly 1 as the fractional-scale maximum (→ 100)', () => {
    const [result] = projectSnapshotOpportunitiesForStrategy([makeOpportunity({ id: 'opp-max', businessImpact: 1 })]);
    expect(result.businessImpact).toBe(100);
  });

  it('preserves every other field and does not mutate the input', () => {
    const input = makeOpportunity({ id: 'opp-live', businessImpact: 0.5, evidenceStrength: 0.77, title: '实时机会' });
    const [result] = projectSnapshotOpportunitiesForStrategy([input]);
    expect(result.businessImpact).toBe(50);
    expect(result.evidenceStrength).toBe(0.77);
    expect(result.title).toBe('实时机会');
    // 入参不被就地修改（纯函数）。
    expect(input.businessImpact).toBe(0.5);
  });

  it('returns an empty array for empty input', () => {
    expect(projectSnapshotOpportunitiesForStrategy([])).toEqual([]);
  });
});
