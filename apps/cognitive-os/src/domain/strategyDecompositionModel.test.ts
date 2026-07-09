import { describe, expect, it } from 'vitest';
import {
  createStrategyStatement,
  deriveStrategyBets,
  summarizeStrategyCoverage,
} from './strategyDecompositionModel';
import type { IdeaRecord, Opportunity, StrategyStatement } from './types';

const NOW = '2026-07-05T00:00:00.000Z';

const makeOpportunity = (overrides: Partial<Opportunity> & Pick<Opportunity, 'id' | 'title'>): Opportunity => ({
  summary: '',
  status: 'emerging',
  channelIds: ['channel-sales'],
  signalIds: [],
  sourceRefs: [],
  evidenceRefs: [],
  ontologyRefs: [],
  relatedIdeaIds: [],
  hypothesisIds: [],
  knowledgeInteractionIds: [],
  heatScore: 50,
  evidenceStrength: 0.5,
  knowledgeSupport: 0.5,
  businessImpact: 50,
  riskLevel: 'L1',
  createdAt: NOW,
  updatedAt: NOW,
  ...overrides,
});

const makeIdea = (overrides: Partial<IdeaRecord> & Pick<IdeaRecord, 'id' | 'title'>): IdeaRecord => ({
  status: 'Enriched Idea',
  summary: '',
  sourceChannelId: 'channel-sales',
  relatedTopicIds: [],
  evidence: [],
  assumptions: [],
  successMetrics: [],
  risks: [],
  knowledgeLinks: [],
  productType: '运营实验型',
  ...overrides,
});

const threeThemeStrategy: StrategyStatement = {
  id: 'strategy-2026-q3',
  period: '2026 Q3',
  statement: '做强自营收车履约效率，提升门店销售转化率，建立数据协同网络支撑复盘',
  createdAt: NOW,
};

// 三条战场各自命中一条强机会，另加一条无关的孤儿机会。
const richOpportunities: Opportunity[] = [
  makeOpportunity({
    id: 'opp-owned-car',
    title: '自营收车高价值车源履约机会',
    summary: '收车线索响应慢，需要按车源价值处理',
    businessImpact: 80,
    heatScore: 88,
  }),
  makeOpportunity({
    id: 'opp-store-sales',
    title: '门店销售转化提升机会',
    summary: '门店销售转化率低迷',
    businessImpact: 70,
    heatScore: 74,
  }),
  makeOpportunity({
    id: 'opp-data-network',
    title: '数据协同网络事件口径机会',
    summary: '复盘取数困难',
    businessImpact: 65,
    heatScore: 61,
  }),
  makeOpportunity({
    id: 'opp-orphan',
    title: '客服工单自动化机会',
    summary: '客服响应时长偏高',
    businessImpact: 45,
    heatScore: 40,
  }),
];

const richIdeas: IdeaRecord[] = [
  makeIdea({ id: 'idea-owned-car', title: '自营收车履约优先级清单', summary: '按车源价值排布收车线索' }),
  makeIdea({ id: 'idea-orphan', title: '客服机器人知识库', summary: '客服工单自动回复' }),
];

describe('strategy decomposition model', () => {
  it('creates a deterministic strategy statement id from the period', () => {
    const statement = createStrategyStatement({ period: '2026 Q3', statement: '提升 GMV', now: NOW });

    expect(statement).toEqual({
      id: 'strategy-2026-q3',
      period: '2026 Q3',
      statement: '提升 GMV',
      createdAt: NOW,
    });
    // 相同输入必须产生相同 id（幂等）。
    expect(createStrategyStatement({ period: '2026 Q3', statement: '别的战略', now: NOW }).id).toBe('strategy-2026-q3');
  });

  it('decomposes a multi-clause statement into one bet per focus clause (3–6 bound)', () => {
    const bets = deriveStrategyBets({ strategy: threeThemeStrategy, opportunities: richOpportunities, ideas: richIdeas, now: NOW });

    expect(bets.length).toBeGreaterThanOrEqual(3);
    expect(bets.length).toBeLessThanOrEqual(6);
    expect(bets).toHaveLength(3);
    expect(bets.map((bet) => bet.title)).toEqual([
      '做强自营收车履约效率',
      '提升门店销售转化率',
      '建立数据协同网络支撑复盘',
    ]);
    for (const bet of bets) {
      expect(bet.strategyId).toBe('strategy-2026-q3');
      expect(bet.status).toBe('proposed');
      expect(bet.objective).toContain('2026 Q3');
      expect(bet.successMetrics.length).toBeGreaterThan(0);
    }
  });

  it('caps the decomposition at six bets even when there are more clauses', () => {
    const strategy: StrategyStatement = {
      id: 'strategy-many',
      period: '2026 Q3',
      statement: '战役一提升增长，战役二做强履约，战役三优化体验，战役四建立基建，战役五沉淀数据，战役六扩张渠道，战役七控制风险',
      createdAt: NOW,
    };

    const bets = deriveStrategyBets({ strategy, opportunities: [], ideas: [], now: NOW });

    expect(bets).toHaveLength(6);
  });

  it('pads a single-clause statement up to the minimum of three bets via standard battle lenses', () => {
    const strategy = createStrategyStatement({ period: '2026 Q3', statement: '提升整体 GMV', now: NOW });

    const bets = deriveStrategyBets({ strategy, opportunities: [], ideas: [], now: NOW });

    expect(bets.length).toBeGreaterThanOrEqual(3);
    expect(bets.length).toBeLessThanOrEqual(6);
    // 第一支战役来自真实语句，其余为标准战场视角补齐。
    expect(bets[0].title).toContain('GMV');
    expect(new Set(bets.map((bet) => bet.id)).size).toBe(bets.length);
  });

  it('links each opportunity and idea to its most relevant bet and leaves unrelated ones orphaned', () => {
    const bets = deriveStrategyBets({ strategy: threeThemeStrategy, opportunities: richOpportunities, ideas: richIdeas, now: NOW });
    const [ownedCarBet, storeSalesBet, dataNetworkBet] = bets;

    expect(ownedCarBet.linkedOpportunityIds).toEqual(['opp-owned-car']);
    expect(storeSalesBet.linkedOpportunityIds).toEqual(['opp-store-sales']);
    expect(dataNetworkBet.linkedOpportunityIds).toEqual(['opp-data-network']);
    // 孤儿机会不应被任何战役认领。
    expect(bets.flatMap((bet) => bet.linkedOpportunityIds)).not.toContain('opp-orphan');

    expect(ownedCarBet.linkedIdeaIds).toEqual(['idea-owned-car']);
    expect(bets.flatMap((bet) => bet.linkedIdeaIds)).not.toContain('idea-orphan');
  });

  it('computes alignment as the share of strong opportunities a bet covers', () => {
    const strongOnlyForFirstBet: Opportunity[] = [
      makeOpportunity({ id: 'opp-strong', title: '自营收车履约强机会', summary: '收车履约效率', businessImpact: 90 }),
      makeOpportunity({ id: 'opp-weak', title: '门店销售转化弱机会', summary: '门店销售转化', businessImpact: 30 }),
    ];

    const bets = deriveStrategyBets({ strategy: threeThemeStrategy, opportunities: strongOnlyForFirstBet, ideas: [], now: NOW });
    const [ownedCarBet, storeSalesBet, dataNetworkBet] = bets;

    // 仅一条强机会（opp-strong），完全由第一支战役覆盖 → 100；其余为 0。
    expect(ownedCarBet.alignmentScore).toBe(100);
    expect(storeSalesBet.alignmentScore).toBe(0);
    expect(dataNetworkBet.alignmentScore).toBe(0);
    // 弱机会仍可被联动，但不计入 alignment 的强机会分母。
    expect(storeSalesBet.linkedOpportunityIds).toEqual(['opp-weak']);
  });

  it('summarizes top-down/bottom-up coverage as covered vs orphaned opportunities', () => {
    const bets = deriveStrategyBets({ strategy: threeThemeStrategy, opportunities: richOpportunities, ideas: richIdeas, now: NOW });
    const coverage = summarizeStrategyCoverage(bets, richOpportunities);

    expect(coverage.totalOpportunities).toBe(4);
    expect(coverage.coveredCount).toBe(3);
    expect(coverage.orphanCount).toBe(1);
    expect(coverage.coveredOpportunityIds).toEqual(
      expect.arrayContaining(['opp-owned-car', 'opp-store-sales', 'opp-data-network']),
    );
    expect(coverage.orphanOpportunityIds).toEqual(['opp-orphan']);
    expect(coverage.coverageRatio).toBeCloseTo(0.75);
  });

  it('derives stable ids and is fully deterministic across repeated runs', () => {
    const first = deriveStrategyBets({ strategy: threeThemeStrategy, opportunities: richOpportunities, ideas: richIdeas, now: NOW });
    const second = deriveStrategyBets({ strategy: threeThemeStrategy, opportunities: richOpportunities, ideas: richIdeas, now: NOW });

    expect(first.map((bet) => bet.id)).toEqual([
      'strategy-2026-q3-bet-1',
      'strategy-2026-q3-bet-2',
      'strategy-2026-q3-bet-3',
    ]);
    expect(first).toEqual(second);
  });

  it('returns no bets for an empty strategy and reports every opportunity as orphaned', () => {
    const emptyStrategy = createStrategyStatement({ period: '2026 Q3', statement: '   ', now: NOW });

    const bets = deriveStrategyBets({ strategy: emptyStrategy, opportunities: richOpportunities, ideas: richIdeas, now: NOW });
    expect(bets).toEqual([]);

    const coverage = summarizeStrategyCoverage(bets, richOpportunities);
    expect(coverage.coveredCount).toBe(0);
    expect(coverage.orphanCount).toBe(4);
    expect(coverage.coverageRatio).toBe(0);
  });
});
