// 战役达成成效模型（纯函数、可判定，无 LLM 调用）：把「项目跟进」的效果回收、交付进度与项目自带的
// 业务目标 / 核心假设，按项目承接的「必赢战役」归组，回答「站在战略 / 战役达成的角度，每个项目的
// 数据效果、业务目标达成进展、假设验证 / 证伪了多少」。
//
// 真实来源：战役关联（linkedBetId → StrategyBet）、数据效果（ProjectTrackingItem.effectSummary）、
// 业务目标与核心假设文本（ProjectPriorityItem.goal / assumptions）。
// 演示补充：业务目标的「目标值 / 实测值」数值达成、以及每条假设的「验证 / 证伪 / 待验证」状态——工作台
// 项目模型上没有这两类字段，由 winBattleDemoFixture 提供并统一标注 isDemo，绝不冒充真实结论。
//
// 本模块只做「分组 + 汇总」：逐项目成效由调用方（组件）从真实数据 + 演示夹具装配好后传入，模型据此
// 按战役归组、向上汇总达成与假设验证计数。风格对齐 executionMonitorModel / feasibilityAssessmentModel 等既有可判定构建器。

export type WinBattleAssumptionOutcome = 'validated' | 'invalidated' | 'pending';

export interface WinBattleAssumptionResult {
  statement: string;
  outcome: WinBattleAssumptionOutcome;
  note: string;
}

export type WinBattleGoalStatus = 'achieved' | 'progress' | 'behind' | 'pending';

export interface WinBattleGoalAchievement {
  goalLabel: string;
  targetLabel: string;
  actualLabel: string;
  // 业务目标数值达成度（实测 / 目标）0–100；效果未回收（仅有交付进度）时为 null。
  achievedPercent: number | null;
  deliveryPercent: number;
  status: WinBattleGoalStatus;
  statusLabel: string;
}

export interface WinBattleProjectAchievement {
  projectId: string;
  betId: string;
  title: string;
  owner: string;
  isDemo: boolean;
  requirementDone: number;
  requirementTotal: number;
  riskStars: number;
  effectRecovered: boolean;
  effectSummary: string;
  evidenceRefs: string[];
  goal: WinBattleGoalAchievement;
  assumptions: WinBattleAssumptionResult[];
}

export interface WinBattleAssumptionCounts {
  validated: number;
  invalidated: number;
  pending: number;
}

export interface WinBattleAchievement {
  betId: string;
  betTitle: string;
  objective: string;
  strategyLabel: string;
  alignmentScore: number;
  projects: WinBattleProjectAchievement[];
  projectCount: number;
  effectRecoveredCount: number;
  assumptionCounts: WinBattleAssumptionCounts;
  goalStatusLabel: string;
}

export interface WinBattleAchievementSummary {
  betCount: number;
  projectCount: number;
  effectRecoveredCount: number;
  assumptionCounts: WinBattleAssumptionCounts;
  demoProjectCount: number;
}

export interface WinBattleBetDescriptor {
  id: string;
  title: string;
  objective: string;
  strategyLabel: string;
  alignmentScore: number;
}

export function summarizeAssumptionOutcomes(
  assumptions: WinBattleAssumptionResult[],
): WinBattleAssumptionCounts {
  return assumptions.reduce<WinBattleAssumptionCounts>(
    (counts, assumption) => {
      counts[assumption.outcome] += 1;
      return counts;
    },
    { validated: 0, invalidated: 0, pending: 0 },
  );
}

// 战役达成 roll-up 的目标态标签（唯一、文档化）：
// - 有 ≥1 个项目已回收效果且全部达成 → 「达成」；
// - 已回收但存在未达标，或回收与未回收并存 → 「混合」；
// - 全部尚未回收效果 → 「进行中」。
const deriveGoalStatusLabel = (projects: WinBattleProjectAchievement[]): string => {
  if (projects.length === 0) {
    return '暂无项目';
  }

  const recovered = projects.filter((project) => project.effectRecovered);

  if (recovered.length === 0) {
    return '进行中';
  }

  const allAchieved = recovered.every((project) => project.goal.status === 'achieved');

  if (recovered.length === projects.length && allAchieved) {
    return '达成';
  }

  return '混合';
};

export function deriveWinBattleAchievements(
  projects: WinBattleProjectAchievement[],
  bets: WinBattleBetDescriptor[],
): WinBattleAchievement[] {
  // 只呈现「正在被项目承接」的战役，保留 bets 入参顺序，保证可判定、可重放。
  return bets
    .map((bet) => {
      const betProjects = projects.filter((project) => project.betId === bet.id);
      const assumptionCounts = betProjects.reduce<WinBattleAssumptionCounts>(
        (counts, project) => {
          const projectCounts = summarizeAssumptionOutcomes(project.assumptions);
          counts.validated += projectCounts.validated;
          counts.invalidated += projectCounts.invalidated;
          counts.pending += projectCounts.pending;
          return counts;
        },
        { validated: 0, invalidated: 0, pending: 0 },
      );

      return {
        betId: bet.id,
        betTitle: bet.title,
        objective: bet.objective,
        strategyLabel: bet.strategyLabel,
        alignmentScore: bet.alignmentScore,
        projects: betProjects,
        projectCount: betProjects.length,
        effectRecoveredCount: betProjects.filter((project) => project.effectRecovered).length,
        assumptionCounts,
        goalStatusLabel: deriveGoalStatusLabel(betProjects),
      };
    })
    .filter((achievement) => achievement.projectCount > 0);
}

export function summarizeWinBattleAchievements(
  achievements: WinBattleAchievement[],
): WinBattleAchievementSummary {
  const assumptionCounts: WinBattleAssumptionCounts = { validated: 0, invalidated: 0, pending: 0 };
  let projectCount = 0;
  let effectRecoveredCount = 0;
  let demoProjectCount = 0;

  for (const achievement of achievements) {
    projectCount += achievement.projectCount;
    effectRecoveredCount += achievement.effectRecoveredCount;
    assumptionCounts.validated += achievement.assumptionCounts.validated;
    assumptionCounts.invalidated += achievement.assumptionCounts.invalidated;
    assumptionCounts.pending += achievement.assumptionCounts.pending;
    demoProjectCount += achievement.projects.filter((project) => project.isDemo).length;
  }

  return {
    betCount: achievements.length,
    projectCount,
    effectRecoveredCount,
    assumptionCounts,
    demoProjectCount,
  };
}
