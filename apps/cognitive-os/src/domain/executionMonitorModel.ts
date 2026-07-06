import type { ProjectTrackingItem } from './projectPriorityTrackingModel';
import type {
  ExecutionMonitorSummary,
  ProjectExecutionHealth,
  ProjectExecutionHealthStatus,
} from './types';

// 执行监控模型（纯函数、可判定，无 LLM 调用）：把「项目跟进」已派生的 ProjectTrackingItem 列表
// 再折算成一层「健康度 / 偏差 / 告警」视角，回答「在执行的项目健康吗、偏没偏离目标？」。
// 这是叠在项目跟进（交付/需求跟踪）之上的监控层，不重复它——只用它的既有字段做健康判定。
// 所有健康度、告警、信号都由输入字段模板化派生，不编造任何事实。风格对齐 strategyRoadmapModel /
// feasibilityAssessmentModel 等既有可判定构建器。

export interface DeriveExecutionMonitorInput {
  trackingItems: ProjectTrackingItem[];
  now: string;
}

// 进度-偏差规则（唯一、文档化）：采用一条「扁平期望阈值」——在执行的项目其需求完成度应至少达到
// EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT（60%）才算「跟上节奏」。progressVsTarget 即以该目标为基准，
// 以 now 的日期作为快照「截至」时点，比较真实完成度与目标的偏差（领先 / 持平 / 落后多少个百分点）。
export const EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT = 60;

// 阻塞阈值：逾期需求 ≥ 3，或缺 Owner 需求 ≥ 2，或（完成度极低 < 30% 且风险 ≥ 4★）→ 执行已严重受阻。
const BLOCKED_OVERDUE_THRESHOLD = 3;
const BLOCKED_MISSING_OWNER_THRESHOLD = 2;
const BLOCKED_LOW_PROGRESS_PERCENT = 30;
// 风险星级达到该值即视为「偏高」，单独触发 at_risk（与逾期/缺口/落后目标同为预警信号）。
const HIGH_RISK_STARS = 4;

const isBlocked = (item: ProjectTrackingItem): boolean =>
  item.overdueRequirementCount >= BLOCKED_OVERDUE_THRESHOLD ||
  item.missingOwnerRequirementCount >= BLOCKED_MISSING_OWNER_THRESHOLD ||
  (item.requirementProgress < BLOCKED_LOW_PROGRESS_PERCENT && item.riskStars >= HIGH_RISK_STARS);

const isAtRisk = (item: ProjectTrackingItem): boolean =>
  item.overdueRequirementCount > 0 ||
  item.missingPrdLinkRequirementCount > 0 ||
  item.missingOwnerRequirementCount > 0 ||
  item.riskStars >= HIGH_RISK_STARS ||
  item.requirementProgress < EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT;

const deriveHealthStatus = (item: ProjectTrackingItem): ProjectExecutionHealthStatus => {
  if (isBlocked(item)) {
    return 'blocked';
  }

  if (isAtRisk(item)) {
    return 'at_risk';
  }

  return 'on_track';
};

const buildProgressVsTargetLabel = (progressPercent: number, now: string): string => {
  const asOf = now.slice(0, 10);
  const gap = progressPercent - EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT;
  const deviation =
    gap > 0 ? `领先目标 ${gap} 个百分点` : gap < 0 ? `落后目标 ${-gap} 个百分点` : '刚好达标';

  return `截至 ${asOf}：完成 ${progressPercent}%，${deviation}（目标 ${EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT}%）`;
};

// 告警：仅收需要关注的问题（逾期 / 缺 Owner / 缺 PRD / 高风险 / 落后目标），全部由字段派生。
// on_track 项目因不满足任何条件，天然得到空告警列表。
const buildAlerts = (item: ProjectTrackingItem): string[] => {
  const alerts: string[] = [];

  if (item.overdueRequirementCount > 0) {
    alerts.push(`${item.overdueRequirementCount} 项需求逾期`);
  }

  if (item.missingOwnerRequirementCount > 0) {
    alerts.push(`${item.missingOwnerRequirementCount} 项缺 Owner`);
  }

  if (item.missingPrdLinkRequirementCount > 0) {
    alerts.push(`${item.missingPrdLinkRequirementCount} 项缺 PRD 链接`);
  }

  if (item.riskStars >= HIGH_RISK_STARS) {
    alerts.push(`风险 ${item.riskStars}★`);
  }

  if (item.requirementProgress < EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT) {
    alerts.push(`进度落后目标（${item.requirementProgress}% < ${EXECUTION_MONITOR_TARGET_PROGRESS_PERCENT}%）`);
  }

  return alerts;
};

// 信号：中性的执行事实（完成度、风险星级、下一检查点、执行源），供详情栏呈现上下文。
const buildSignals = (item: ProjectTrackingItem): string[] => [
  `需求完成 ${item.requirementDone}/${item.requirementTotal}（${item.requirementProgress}%）`,
  `风险 ${item.riskStars}★`,
  `下一检查点：${item.nextCheckpoint}`,
  `执行源：${item.executionSource}`,
];

export function deriveExecutionMonitor({
  trackingItems,
  now,
}: DeriveExecutionMonitorInput): ProjectExecutionHealth[] {
  // 纯映射，保留输入（跟进列表本身有序）的顺序，保证可判定、可重放。
  return trackingItems.map((item) => ({
    projectId: item.id,
    title: item.title,
    owner: item.owner,
    healthStatus: deriveHealthStatus(item),
    progressPercent: item.requirementProgress,
    progressVsTargetLabel: buildProgressVsTargetLabel(item.requirementProgress, now),
    riskLevel: item.riskStars,
    alerts: buildAlerts(item),
    signals: buildSignals(item),
    nextCheckpoint: item.nextCheckpoint,
  }));
}

export function summarizeExecutionMonitor(healthList: ProjectExecutionHealth[]): ExecutionMonitorSummary {
  const onTrack = healthList.filter((health) => health.healthStatus === 'on_track').length;
  const atRisk = healthList.filter((health) => health.healthStatus === 'at_risk').length;
  const blocked = healthList.filter((health) => health.healthStatus === 'blocked').length;

  return {
    total: healthList.length,
    onTrack,
    atRisk,
    blocked,
    atRiskOrBlockedCount: atRisk + blocked,
  };
}
