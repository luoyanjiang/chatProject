import { describe, expect, it } from 'vitest';
import {
  resolveFeasibilityGateStatus,
  summarizeFeasibilityGate,
} from './feasibilityGateModel';

describe('feasibility stage-gate', () => {
  it('resolves an undecided candidate to pending and a decided one to its decision', () => {
    expect(resolveFeasibilityGateStatus(undefined)).toBe('pending');
    expect(resolveFeasibilityGateStatus('approved')).toBe('approved');
    expect(resolveFeasibilityGateStatus('held')).toBe('held');
    expect(resolveFeasibilityGateStatus('rejected')).toBe('rejected');
  });

  it('summarizes gate decisions with undecided candidates counted as pending', () => {
    const summary = summarizeFeasibilityGate([
      { candidateId: 'a', decision: 'approved' },
      { candidateId: 'b', decision: 'approved' },
      { candidateId: 'c', decision: 'held' },
      { candidateId: 'd', decision: 'rejected' },
      { candidateId: 'e' },
      { candidateId: 'f' },
    ]);

    expect(summary).toEqual({ total: 6, approved: 2, held: 1, rejected: 1, pending: 2 });
  });

  it('reports an all-pending summary for an untouched gate', () => {
    const summary = summarizeFeasibilityGate([{ candidateId: 'a' }, { candidateId: 'b' }]);

    expect(summary).toEqual({ total: 2, approved: 0, held: 0, rejected: 0, pending: 2 });
  });

  it('returns a zeroed summary for no candidates', () => {
    expect(summarizeFeasibilityGate([])).toEqual({ total: 0, approved: 0, held: 0, rejected: 0, pending: 0 });
  });
});
