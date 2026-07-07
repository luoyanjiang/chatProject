import type { StrategyBet } from './types';

// 必赢战役 roll-up（纯函数、可判定，无 LLM 调用）：把 ① 战略拆解产出的必赢战役卷成一层「战略 → 组合」
// 概览，回答「每支必赢战役覆盖了多少机会/想法、健康吗」，让战役成为贯穿 ①→②→④ 的一根可寻址 spine。
// 对标 Jira Align Objectives Tree：每个节点是一张卡，内联呈现对齐分 + 已对齐子项数 + 健康色。
// 健康只由战役自身字段（对齐分、关联机会/想法数）派生，不编造事实。

export type StrategyBetRollupHealth = 'strong' | 'moderate' | 'weak';

export interface StrategyBetRollupItem {
  betId: string;
  title: string;
  alignmentScore: number;
  linkedOpportunityCount: number;
  linkedIdeaCount: number;
  health: StrategyBetRollupHealth;
}

export interface StrategyBetRollupSummary {
  totalBets: number;
  strongBets: number;
  weakBets: number;
  totalLinkedOpportunities: number;
}

// 健康规则（唯一、文档化）：无任何关联机会/想法 → weak（孤儿战役，战略没接住自底向上信号）；
// 对齐分 ≥ 60 且至少关联一条机会 → strong；其余 → moderate。
const STRONG_ALIGNMENT = 60;

const resolveHealth = (bet: StrategyBet): StrategyBetRollupHealth => {
  const totalLinks = bet.linkedOpportunityIds.length + bet.linkedIdeaIds.length;

  if (totalLinks === 0) {
    return 'weak';
  }

  if (bet.alignmentScore >= STRONG_ALIGNMENT && bet.linkedOpportunityIds.length > 0) {
    return 'strong';
  }

  return 'moderate';
};

export function buildStrategyBetRollup(bets: StrategyBet[]): StrategyBetRollupItem[] {
  return bets.map((bet) => ({
    betId: bet.id,
    title: bet.title,
    alignmentScore: bet.alignmentScore,
    linkedOpportunityCount: bet.linkedOpportunityIds.length,
    linkedIdeaCount: bet.linkedIdeaIds.length,
    health: resolveHealth(bet),
  }));
}

export function summarizeStrategyBetRollup(items: StrategyBetRollupItem[]): StrategyBetRollupSummary {
  return {
    totalBets: items.length,
    strongBets: items.filter((item) => item.health === 'strong').length,
    weakBets: items.filter((item) => item.health === 'weak').length,
    totalLinkedOpportunities: items.reduce((total, item) => total + item.linkedOpportunityCount, 0),
  };
}
