import type { Opportunity } from './types';

// 战略层数据选择器（纯函数、可判定，无 LLM 调用）：把 App 快照里的实时机会投影成战略拆解 /
// 可行性 / 路线图 领域模型可直接消费的形状，而无需改动这些领域模型本身。
//
// 为什么需要归一化 businessImpact：App 快照里由 promoteSignalsToOpportunity 生成的机会，其
// heatScore / evidenceStrength / businessImpact 走 opportunitySignals 的 clampScore（上限 1，0–1 归一化区间）；
// 而战略拆解 / 可行性模型按 0–100 解读 businessImpact（strategyDecompositionModel 的 STRONG_OPPORTUNITY_IMPACT
// = 60、feasibilityAssessmentModel 市场维度按 0–100 折算）。若把 0–1 的 businessImpact 原样喂进去，任何实时
// 机会都会被判成「≈0 业务影响」，战略对齐 / 市场维度恒低，可行性永不 go——即该功能对实时数据失效。
// 因此此选择器把落在 0–1 区间的 businessImpact 线性放大到 0–100；已是 0–100 的（如 demo 机会 55–82）原样透传。
// 其余字段（含 evidenceStrength 等本就按 0–1 解读的字段）保持不变。
//
// 判定阈值取 businessImpact ≤ 1：opportunitySignals 的 clampScore 使实时值恒落 [0,1]；而 0–100 语义下的
// businessImpact 若小于等于 1 等同「几乎无影响」的退化值，实践中不会出现，故用 ≤ 1 稳定区分两种量纲。
export function projectSnapshotOpportunitiesForStrategy(opportunities: Opportunity[]): Opportunity[] {
  return opportunities.map((opportunity) =>
    opportunity.businessImpact <= 1
      ? { ...opportunity, businessImpact: Math.round(opportunity.businessImpact * 100) }
      : opportunity,
  );
}
