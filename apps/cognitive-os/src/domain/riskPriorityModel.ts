import type { ActionItem, RiskLevel } from './types';

export const riskRank: Record<RiskLevel, number> = {
  L0: 0,
  L1: 1,
  L2: 2,
  L3: 3,
  L4: 4,
};

export const priorityRank: Record<ActionItem['priority'], number> = {
  P0: 0,
  P1: 1,
  P2: 2,
  P3: 3,
};
