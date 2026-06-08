import { priorityRank, riskRank } from './riskPriorityModel';
import type { ActionItem, RiskLevel } from './types';

export function getActionItemsByRisk(actions: ActionItem[], minimumRiskLevel: RiskLevel) {
  return actions
    .filter((action) => riskRank[action.riskLevel] >= riskRank[minimumRiskLevel])
    .sort((left, right) => priorityRank[left.priority] - priorityRank[right.priority]);
}
