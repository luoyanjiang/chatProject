import { describe, expect, it } from 'vitest';
import { buildStrategyBetRollup, summarizeStrategyBetRollup } from './strategyBetRollupModel';
import type { StrategyBet } from './types';

const makeBet = (overrides: Partial<StrategyBet> & Pick<StrategyBet, 'id' | 'title'>): StrategyBet => ({
  strategyId: 'strategy-2026-q3',
  objective: '打赢必赢战役',
  successMetrics: [],
  linkedOpportunityIds: [],
  linkedIdeaIds: [],
  alignmentScore: 50,
  status: 'proposed',
  ...overrides,
});

describe('strategy bet roll-up', () => {
  it('rolls each bet into an addressable item carrying alignment and coverage counts', () => {
    const items = buildStrategyBetRollup([
      makeBet({ id: 'bet-a', title: '增长战役', alignmentScore: 80, linkedOpportunityIds: ['o1', 'o2'], linkedIdeaIds: ['i1'] }),
    ]);

    expect(items[0]).toMatchObject({
      betId: 'bet-a',
      title: '增长战役',
      alignmentScore: 80,
      linkedOpportunityCount: 2,
      linkedIdeaCount: 1,
    });
  });

  it('grades health: strong (aligned + covered), weak (orphan), moderate (in between)', () => {
    const items = buildStrategyBetRollup([
      makeBet({ id: 'strong', title: 'S', alignmentScore: 75, linkedOpportunityIds: ['o1'] }),
      makeBet({ id: 'weak', title: 'W', alignmentScore: 90, linkedOpportunityIds: [], linkedIdeaIds: [] }),
      makeBet({ id: 'moderate-low-align', title: 'M1', alignmentScore: 40, linkedOpportunityIds: ['o2'] }),
      makeBet({ id: 'moderate-idea-only', title: 'M2', alignmentScore: 90, linkedOpportunityIds: [], linkedIdeaIds: ['i1'] }),
    ]);
    const byId = new Map(items.map((item) => [item.betId, item]));

    expect(byId.get('strong')?.health).toBe('strong');
    expect(byId.get('weak')?.health).toBe('weak'); // high alignment but no links at all
    expect(byId.get('moderate-low-align')?.health).toBe('moderate'); // covered but alignment < 60
    expect(byId.get('moderate-idea-only')?.health).toBe('moderate'); // only an idea, no opportunity
  });

  it('summarizes totals, strong/weak counts and total covered opportunities', () => {
    const items = buildStrategyBetRollup([
      makeBet({ id: 'a', title: 'A', alignmentScore: 70, linkedOpportunityIds: ['o1', 'o2'] }),
      makeBet({ id: 'b', title: 'B', alignmentScore: 65, linkedOpportunityIds: ['o3'] }),
      makeBet({ id: 'c', title: 'C', alignmentScore: 20, linkedOpportunityIds: [] }),
    ]);
    const summary = summarizeStrategyBetRollup(items);

    expect(summary.totalBets).toBe(3);
    expect(summary.strongBets).toBe(2);
    expect(summary.weakBets).toBe(1);
    expect(summary.totalLinkedOpportunities).toBe(3);
  });

  it('returns an empty roll-up for no bets', () => {
    expect(buildStrategyBetRollup([])).toEqual([]);
    expect(summarizeStrategyBetRollup([])).toEqual({
      totalBets: 0,
      strongBets: 0,
      weakBets: 0,
      totalLinkedOpportunities: 0,
    });
  });
});
