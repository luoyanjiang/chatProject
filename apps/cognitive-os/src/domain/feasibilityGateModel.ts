// 可行性 stage-gate（纯函数、可判定，无 LLM 调用）：在四维评估的 AI 建议（go/hold/no_go）之上，叠一层
// 显式的「人工闸门决策」——评审人明确记录 通过门 / 暂缓 / 否决，这是自动评分之外的人类检查点。
// 对标 Aha! 的 stage-gate：门是显式的人为决策，不是分数本身。本模型只做计数与状态解析，不编造事实。

export type FeasibilityGateDecision = 'approved' | 'held' | 'rejected';

// 有效门状态：人工决策优先；未决则回落到 'pending'（等待人工在门上拍板）。
export type FeasibilityGateStatus = FeasibilityGateDecision | 'pending';

export interface FeasibilityGateEntry {
  candidateId: string;
  decision?: FeasibilityGateDecision;
}

export interface FeasibilityGateSummary {
  total: number;
  approved: number;
  held: number;
  rejected: number;
  pending: number;
}

export function resolveFeasibilityGateStatus(decision: FeasibilityGateDecision | undefined): FeasibilityGateStatus {
  return decision ?? 'pending';
}

export function summarizeFeasibilityGate(entries: FeasibilityGateEntry[]): FeasibilityGateSummary {
  return entries.reduce<FeasibilityGateSummary>(
    (summary, entry) => {
      summary.total += 1;
      const status = resolveFeasibilityGateStatus(entry.decision);
      summary[status] += 1;
      return summary;
    },
    { total: 0, approved: 0, held: 0, rejected: 0, pending: 0 },
  );
}

export const feasibilityGateStatusLabel: Record<FeasibilityGateStatus, string> = {
  approved: '已通过门',
  held: '暂缓',
  rejected: '已否决',
  pending: '待过门',
};
