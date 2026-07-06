import type {
  IterationProposal,
  IterationProposalKind,
  IterationSummary,
  ProjectDataInsight,
  ProjectExecutionHealth,
  ProjectExecutionHealthStatus,
} from './types';

// 迭代模型（纯函数、可判定，无 LLM 调用）：读取数据分析洞察（E2）与执行健康（E1），回答「下一步怎么调？」，
// 折算出「反哺飞轮更早阶段」的迭代提案，闭合飞轮：迭代 →（反哺战略 / 立项 / 项目跟进 / 复盘）→ 下一轮。
// 每条提案的 title / rationale / targetHint / priority 全部由来源洞察字段与健康严重度模板化派生，不编造结论。
// 风格对齐既有的可判定构建器（executionMonitorModel / dataAnalysisModel）。
//
// 映射规则（唯一、文档化，逐项目派生）：
// - deviation 偏差洞察 → adjust_bet（回到战略拆解重排该战役的计划 / 节奏）。
// - risk 风险洞察 或 blocked 受阻健康 → escalate_risk（回到项目跟进升级风险并推动应对）。
// - 强正向 effect 洞察（且项目 on_track，是干净的赢面）→ spawn_idea（复制打法 / 沉淀为新 Idea 反哺立项）。
// - trend 组合趋势洞察 且本项目无以上任何问题 → archive_learning（归档进复盘 / 知识，作为兜底）。
// 稳定 id：iteration-<projectId>-<kind>。priority = clamp(来源洞察 signalStrength + 健康严重度加成)。

export interface DeriveIterationProposalsInput {
  insights: ProjectDataInsight[];
  executionHealth: ProjectExecutionHealth[];
  now: string;
}

// 健康严重度加成：受阻最急、偏离次之、按节奏不加成。与升级/调整提案叠加，放大问题项目的优先级。
const HEALTH_SEVERITY_BONUS: Record<ProjectExecutionHealthStatus, number> = {
  blocked: 30,
  at_risk: 15,
  on_track: 0,
};

const clampPriority = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

export function deriveIterationProposals({
  insights,
  executionHealth,
  now,
}: DeriveIterationProposalsInput): IterationProposal[] {
  if (executionHealth.length === 0) {
    return [];
  }

  const asOf = now.slice(0, 10);
  const proposals: IterationProposal[] = [];

  // 保留输入（健康列表本身有序、源自跟进列表顺序）的顺序，保证可判定、可重放。
  for (const health of executionHealth) {
    const projectInsights = insights.filter((insight) => insight.projectId === health.projectId);
    const deviation = projectInsights.find((insight) => insight.category === 'deviation');
    const risk = projectInsights.find((insight) => insight.category === 'risk');
    const effect = projectInsights.find((insight) => insight.category === 'effect');
    const trend = projectInsights.find((insight) => insight.category === 'trend');
    const severityBonus = HEALTH_SEVERITY_BONUS[health.healthStatus];

    const emit = (kind: IterationProposalKind, sourceStrength: number, fields: Pick<IterationProposal, 'title' | 'rationale' | 'targetHint'>) => {
      proposals.push({
        id: `iteration-${health.projectId}-${kind}`,
        sourceProjectId: health.projectId,
        sourceTitle: health.title,
        kind,
        priority: clampPriority(sourceStrength + severityBonus),
        ...fields,
      });
    };

    let actionableEmitted = false;

    // deviation → adjust_bet：回到战略拆解重排战役计划 / 节奏。
    if (deviation) {
      emit('adjust_bet', deviation.signalStrength, {
        title: `调整战役计划：${health.title}`,
        rationale: `截至 ${asOf}，数据分析发现偏差信号「${deviation.headline}」。建议回到战略拆解，重排该战役的计划与优先级或重新排期。`,
        targetHint: '回到战略拆解调整战役',
      });
      actionableEmitted = true;
    }

    // risk 洞察 或 blocked 健康 → escalate_risk：回到项目跟进升级风险。
    if (risk || health.healthStatus === 'blocked') {
      emit('escalate_risk', risk?.signalStrength ?? 0, {
        title: `升级风险：${health.title}`,
        rationale: risk
          ? `截至 ${asOf}，风险信号「${risk.headline}」达到关注阈值，需要升级处理。建议回到项目跟进同步风险并推动应对。`
          : `截至 ${asOf}，执行已受阻（${health.progressVsTargetLabel}）。建议回到项目跟进同步阻塞并推动应对。`,
        targetHint: '回到项目跟进升级风险',
      });
      actionableEmitted = true;
    }

    // 强正向 effect（且 on_track，干净赢面）→ spawn_idea：复制打法 / 沉淀为新 Idea。
    if (effect && health.healthStatus === 'on_track') {
      emit('spawn_idea', effect.signalStrength, {
        title: `复制打法 / 立新 Idea：${health.title}`,
        rationale: `截至 ${asOf}，效果归因「${effect.headline}」显示打法奏效且执行按节奏。建议沉淀为新 Idea 或在其他项目复制这次赢面。`,
        targetHint: '反哺立项 / 新 Idea',
      });
      actionableEmitted = true;
    }

    // trend 且无以上任何问题 → archive_learning：归档进复盘 / 知识（兜底）。
    if (trend && !actionableEmitted) {
      emit('archive_learning', trend.signalStrength, {
        title: `归档复盘：${health.title}`,
        rationale: `截至 ${asOf}，组合趋势「${trend.headline}」平稳、无需纠偏。建议把这次经验归档进复盘 / 知识库，反哺下一轮。`,
        targetHint: '复盘归档',
      });
    }
  }

  return proposals;
}

export function summarizeIterations(proposals: IterationProposal[]): IterationSummary {
  const countByKind: Record<IterationProposalKind, number> = {
    adjust_bet: 0,
    spawn_idea: 0,
    escalate_risk: 0,
    archive_learning: 0,
  };

  for (const proposal of proposals) {
    countByKind[proposal.kind] += 1;
  }

  return {
    total: proposals.length,
    countByKind,
    // 可执行 = 调整战役 + 升级风险 + 复制打法（归档复盘是无问题的兜底，不计入可执行）。
    actionableCount: countByKind.adjust_bet + countByKind.escalate_risk + countByKind.spawn_idea,
  };
}
