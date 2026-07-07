import type { ProjectManagementScenarioKey } from './projectPriority';

// 组合健康命名维度（纯函数、可判定，无 LLM 调用）：把项目总览已算好的一批计数，折算成一组「命名健康维度」
// ——进度 / 风险 / 资源 / 材料 / 评审，每个维度给 good/warn/critical 颜色码 + 一句原因 + 头条计数 + 下钻目标场景。
// 对标 Jira Align：组合健康不是一个综合分，而是若干命名维度各自 roll-up、各自可下钻。阈值唯一、文档化。

export type PortfolioHealthStatus = 'good' | 'warn' | 'critical';

export type PortfolioHealthDimensionKey = 'schedule' | 'risk' | 'resource' | 'readiness' | 'review';

export interface PortfolioHealthDimension {
  key: PortfolioHealthDimensionKey;
  label: string;
  status: PortfolioHealthStatus;
  reason: string;
  /** 供 chip 展示的头条数字（进度是百分比，其余是计数）。 */
  count: number;
  /** 点该维度（warn/critical 时）下钻到的场景。 */
  drillScenario: ProjectManagementScenarioKey;
}

export interface PortfolioHealthInput {
  /** 进度：在管项目平均需求完成度（0–100）。 */
  averageRequirementProgress: number;
  /** 风险：风险星级 ≥ 4 的项目数。 */
  highRiskProjects: number;
  /** 资源：高资源压力项目数。 */
  resourceHighPressure: number;
  /** 资源：资源冲突数（同期抢占）。 */
  resourceConflicts: number;
  /** 材料：BRD 字段缺口数。 */
  brdGapCount: number;
  /** 材料：立项证据缺口数。 */
  intakeEvidenceGaps: number;
  /** 评审：待评审立项数。 */
  pendingReviews: number;
  /** 评审：投票待收敛数。 */
  votingPending: number;
}

// 进度阈值：≥60% 达标（good），40–59% 需关注（warn），<40% 严重落后（critical）。
const SCHEDULE_GOOD_PERCENT = 60;
const SCHEDULE_WARN_PERCENT = 40;
// 风险：≥3 个高风险项目 critical，1–2 个 warn，0 个 good。
const RISK_CRITICAL_COUNT = 3;
// 材料缺口：合计 ≥4 critical，1–3 warn，0 good。
const READINESS_CRITICAL_COUNT = 4;

const worst = (...statuses: PortfolioHealthStatus[]): PortfolioHealthStatus =>
  statuses.includes('critical') ? 'critical' : statuses.includes('warn') ? 'warn' : 'good';

const countStatus = (count: number, criticalAt: number): PortfolioHealthStatus =>
  count >= criticalAt ? 'critical' : count > 0 ? 'warn' : 'good';

export function buildPortfolioHealthDimensions(input: PortfolioHealthInput): PortfolioHealthDimension[] {
  const scheduleStatus: PortfolioHealthStatus =
    input.averageRequirementProgress >= SCHEDULE_GOOD_PERCENT
      ? 'good'
      : input.averageRequirementProgress >= SCHEDULE_WARN_PERCENT
        ? 'warn'
        : 'critical';

  const resourceStatus = worst(
    countStatus(input.resourceConflicts, 1),
    countStatus(input.resourceHighPressure, RISK_CRITICAL_COUNT),
  );

  const readinessCount = input.brdGapCount + input.intakeEvidenceGaps;
  const reviewCount = input.pendingReviews + input.votingPending;

  return [
    {
      key: 'schedule',
      label: '进度',
      status: scheduleStatus,
      count: input.averageRequirementProgress,
      reason:
        scheduleStatus === 'good'
          ? `在管项目平均完成 ${input.averageRequirementProgress}%，跟上节奏。`
          : `在管项目平均完成 ${input.averageRequirementProgress}%，低于 ${SCHEDULE_GOOD_PERCENT}% 目标。`,
      drillScenario: 'monitoring',
    },
    {
      key: 'risk',
      label: '风险',
      status: countStatus(input.highRiskProjects, RISK_CRITICAL_COUNT),
      count: input.highRiskProjects,
      reason:
        input.highRiskProjects > 0
          ? `${input.highRiskProjects} 个项目风险星级 ≥ 4，需要委员会或 Owner 处理。`
          : '无高风险项目。',
      drillScenario: 'monitoring',
    },
    {
      key: 'resource',
      label: '资源',
      status: resourceStatus,
      count: input.resourceHighPressure,
      reason:
        resourceStatus === 'good'
          ? '资源压力可控，无冲突。'
          : `${input.resourceHighPressure} 个高资源压力项目${input.resourceConflicts > 0 ? `，${input.resourceConflicts} 处同期冲突` : ''}。`,
      drillScenario: 'priority',
    },
    {
      key: 'readiness',
      label: '材料',
      status: countStatus(readinessCount, READINESS_CRITICAL_COUNT),
      count: readinessCount,
      reason:
        readinessCount > 0
          ? `${input.brdGapCount} 处 BRD 缺口、${input.intakeEvidenceGaps} 处证据缺口待补。`
          : '立项材料齐备。',
      drillScenario: 'intake',
    },
    {
      key: 'review',
      label: '评审',
      status: reviewCount > 0 ? 'warn' : 'good',
      count: reviewCount,
      reason:
        reviewCount > 0
          ? `${input.pendingReviews} 个待评审、${input.votingPending} 个投票待收敛。`
          : '无待评审立项。',
      drillScenario: 'intake',
    },
  ];
}

export function summarizePortfolioHealth(dimensions: PortfolioHealthDimension[]): {
  status: PortfolioHealthStatus;
  attentionCount: number;
} {
  return {
    status: worst(...dimensions.map((dimension) => dimension.status)),
    attentionCount: dimensions.filter((dimension) => dimension.status !== 'good').length,
  };
}
