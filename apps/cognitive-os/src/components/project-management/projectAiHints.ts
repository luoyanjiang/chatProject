import { formatScore } from '../../domain/projectPriorityCommitteeScoreModel';
import {
  getStageAgentByTask,
  projectManagementAgentTaskLabel,
  resolveProjectStageAgent,
} from '../../domain/projectStageAgents';
import type { ProjectAiHintView } from './ProjectAiHintCell';

/**
 * 项目总览 · 有风险：项目被判为「有问题」（风险≥4 星 / 风险等级非 normal / 高资源压力，
 * 或队列已排跟进风险评审）时生成一条 AI 提示，归因到「跟进风险评审」环节主理（反方审查员）。
 * 有队列风险任务就用它的真实原因 / 放行前提，否则用可见的风险星级 + 资源压力兜底，均为确定性文本。
 */
export function buildOverviewRiskHint(input: {
  riskStars: number;
  riskLevel: string;
  resourcePressure: string;
  resourcePressureLabel: string;
  queueRiskReview?: { reason: string; confirmation: string };
}): ProjectAiHintView | undefined {
  const isAtRisk =
    input.riskStars >= 4 ||
    input.riskLevel !== 'normal' ||
    input.resourcePressure === 'high' ||
    Boolean(input.queueRiskReview);
  if (!isAtRisk) {
    return undefined;
  }
  const agent = getStageAgentByTask('tracking_risk_review');
  if (!agent) {
    return undefined;
  }
  const reason = input.queueRiskReview
    ? input.queueRiskReview.reason
    : `风险 ${input.riskStars} 星 · ${input.resourcePressureLabel}`;
  const confirmation = input.queueRiskReview
    ? input.queueRiskReview.confirmation
    : 'PMO 确认风险动作后再写入项目频道或外部系统。';
  return {
    roleId: agent.primary.id,
    scenarioKey: agent.assignment.scenarioKey,
    taskLabel: projectManagementAgentTaskLabel.tracking_risk_review,
    title: `${reason} · 🔒 ${confirmation}`,
  };
}

/**
 * 立项管理 · 缺材料：只有当立项项目还差证据（missingFields 非空）时才生成一条 AI 提示，
 * 归因到「BRD 评审」环节主理（项目转译员），说明还差哪些证据 + 🔒 人工放行前提。
 * 内容全部来自确定性判据（真实 missingFields），不新增 AI、不伪造建议。
 */
export function buildIntakeMaterialHint(item: { missingFields: string[] }): ProjectAiHintView | undefined {
  if (item.missingFields.length === 0) {
    return undefined;
  }
  const agent = getStageAgentByTask('brd_review');
  if (!agent) {
    return undefined;
  }
  return {
    roleId: agent.primary.id,
    scenarioKey: agent.assignment.scenarioKey,
    taskLabel: projectManagementAgentTaskLabel.brd_review,
    title: `还差 ${item.missingFields.length} 项证据：${item.missingFields.join('、')} · 🔒 Owner 或评委确认 BRD 可评审后才能进入立项池投票。`,
  };
}

/**
 * 优先级管理 · 分歧：只有 AI 建议分与委员会分有差异（difference > 0）时才生成一条 AI 提示，
 * 归因到「优先级参数建议」环节主理（项目转译员），展示两侧分数与差异 + 🔒 人工放行前提。
 * 分数直接取确定性模型 / 委员会读数，不新增 AI、不伪造建议。
 */
export function buildPriorityCalibrationHint(gap: {
  aiScore: number;
  committeeScore: number;
  difference: number;
}): ProjectAiHintView | undefined {
  if (gap.difference <= 0) {
    return undefined;
  }
  const agent = getStageAgentByTask('priority_parameter_suggestion');
  if (!agent) {
    return undefined;
  }
  // 与优先级表「校准」列同口径：先四舍五入两侧分数再求差，避免 769−754 显示成 15.1。
  const roundedDelta = Math.abs(Math.round(gap.committeeScore) - Math.round(gap.aiScore));
  return {
    roleId: agent.primary.id,
    scenarioKey: agent.assignment.scenarioKey,
    taskLabel: projectManagementAgentTaskLabel.priority_parameter_suggestion,
    title: `AI ${formatScore(gap.aiScore)} ↔ 委员会 ${formatScore(gap.committeeScore)}，差异 ${roundedDelta}，建议复核参数 · 🔒 委员会确认参数后才能发布最新项目优先级。`,
  };
}

/**
 * 执行监控 · 告警：只有当项目有实时告警（alerts 非空）时才冒一条 AI 提示，
 * 归因到执行监控环节主理（反方审查员），列出告警条数与内容 + 🔒 人工放行前提。
 * 告警文本直接来自确定性执行监控模型，不新增 AI、不伪造建议。
 */
export function buildMonitoringAlertHint(health: { alerts: string[] }): ProjectAiHintView | undefined {
  if (health.alerts.length === 0) {
    return undefined;
  }
  const agent = resolveProjectStageAgent('monitoring');
  if (!agent) {
    return undefined;
  }
  return {
    roleId: agent.primary.id,
    scenarioKey: agent.assignment.scenarioKey,
    taskLabel: '告警巡检',
    title: `${health.alerts.length} 项告警：${health.alerts.join(
      '、',
    )} · 🔒 PMO 确认告警处置后再写入项目频道或外部系统。`,
  };
}

/**
 * 复盘管理 · 缺效果证据：只有当项目上线效果证据不足（无效果读数 / 数据需补充 / 需要复盘讨论）时
 * 才冒一条 AI 提示，归因到复盘环节主理（复盘教练），提示先补齐效果读数 + 🔒 人工放行前提。
 * 判据与工作台既有 isEffectBlocked 口径一致，不新增 AI、不伪造建议。
 */
export function buildRetrospectiveEvidenceHint(item: {
  effectRecapSummary?: string;
  effectRecapConfirmation?: { statusLabel: string };
}): ProjectAiHintView | undefined {
  const isEffectBlocked =
    !item.effectRecapSummary ||
    item.effectRecapConfirmation?.statusLabel === '数据需补充' ||
    item.effectRecapConfirmation?.statusLabel === '需要复盘讨论';
  if (!isEffectBlocked) {
    return undefined;
  }
  const agent = resolveProjectStageAgent('learning');
  if (!agent) {
    return undefined;
  }
  return {
    roleId: agent.primary.id,
    scenarioKey: agent.assignment.scenarioKey,
    taskLabel: '待补效果证据',
    title: '上线效果证据不足，需先补齐效果读数再综合复盘 · 🔒 复盘人确认事实和经验边界后才能进入知识回流。',
  };
}
