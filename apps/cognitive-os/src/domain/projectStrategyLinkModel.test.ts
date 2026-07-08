import { describe, expect, it } from 'vitest';

import type { ProjectPriorityItem } from './projectPriority';
import {
  countProjectsLinkedToBet,
  linkProjectToBet,
  linkProjectToStrategy,
  resolveProjectStrategyLinkLabel,
  selectProjectsLinkedToBet,
  unlinkProjectStrategy,
} from './projectStrategyLinkModel';
import type { StrategyBet } from './types';

const bet = (overrides: Partial<StrategyBet> = {}): StrategyBet => ({
  id: 'strategy-2026-bet-1',
  strategyId: 'strategy-2026',
  title: '做强自营收车履约效率',
  objective: '把履约效率打成本季度必赢战役',
  successMetrics: [],
  linkedOpportunityIds: [],
  linkedIdeaIds: [],
  alignmentScore: 72,
  status: 'committed',
  ...overrides,
});

const item = (overrides: Partial<ProjectPriorityItem> = {}): ProjectPriorityItem =>
  ({
    id: 'project-1',
    channelId: 'channel-project-management',
    title: '自营收车',
    owner: '交付负责人',
    status: 'approved',
    modelId: 'rice',
    problem: '',
    goal: '',
    targetUsers: '',
    expectedOutcome: '',
    assumptions: [],
    implementationStrategy: '',
    completionCriteria: '',
    evidenceRefs: [],
    inputs: {},
    ...overrides,
  }) as ProjectPriorityItem;

describe('linkProjectToBet', () => {
  it('writes the bet id and back-fills the strategy id (top-down link)', () => {
    const linked = linkProjectToBet(item(), bet());

    expect(linked.linkedBetId).toBe('strategy-2026-bet-1');
    expect(linked.linkedStrategyId).toBe('strategy-2026');
    // 无战略目标文案时用战役标题回填。
    expect(linked.strategicTarget).toBe('做强自营收车履约效率');
  });

  it('keeps an existing strategicTarget instead of overwriting it', () => {
    const linked = linkProjectToBet(item({ strategicTarget: '既有战略目标' }), bet());
    expect(linked.strategicTarget).toBe('既有战略目标');
  });

  it('is immutable', () => {
    const original = item();
    linkProjectToBet(original, bet());
    expect(original.linkedBetId).toBeUndefined();
  });
});

describe('linkProjectToStrategy / unlinkProjectStrategy', () => {
  it('links to a strategy without a bet, then clears both', () => {
    const linkedToStrategy = linkProjectToStrategy(item({ linkedBetId: 'old-bet' }), 'strategy-2026');
    expect(linkedToStrategy.linkedBetId).toBeUndefined();
    expect(linkedToStrategy.linkedStrategyId).toBe('strategy-2026');

    const cleared = unlinkProjectStrategy(linkedToStrategy);
    expect(cleared.linkedBetId).toBeUndefined();
    expect(cleared.linkedStrategyId).toBeUndefined();
  });
});

describe('selectProjectsLinkedToBet / countProjectsLinkedToBet', () => {
  it('selects and counts only the projects linked to a bet', () => {
    const items = [
      item({ id: 'a', linkedBetId: 'strategy-2026-bet-1' }),
      item({ id: 'b', linkedBetId: 'strategy-2026-bet-2' }),
      item({ id: 'c', linkedBetId: 'strategy-2026-bet-1' }),
      item({ id: 'd' }),
    ];

    expect(selectProjectsLinkedToBet(items, 'strategy-2026-bet-1').map((entry) => entry.id)).toEqual(['a', 'c']);
    expect(countProjectsLinkedToBet(items, 'strategy-2026-bet-1')).toBe(2);
    expect(countProjectsLinkedToBet(items, 'strategy-2026-bet-9')).toBe(0);
  });
});

describe('resolveProjectStrategyLinkLabel', () => {
  it('labels bet, strategy-only, stale, and unlinked states', () => {
    const bets = [bet()];
    expect(resolveProjectStrategyLinkLabel(item({ linkedBetId: 'strategy-2026-bet-1' }), bets)).toBe(
      '必赢战役：做强自营收车履约效率',
    );
    expect(resolveProjectStrategyLinkLabel(item({ linkedBetId: 'missing' }), bets)).toBe('必赢战役（已失效）');
    expect(resolveProjectStrategyLinkLabel(item({ linkedStrategyId: 'strategy-2026' }), bets)).toBe('战略（暂无战役）');
    expect(resolveProjectStrategyLinkLabel(item(), bets)).toBe('未关联战略');
  });
});
