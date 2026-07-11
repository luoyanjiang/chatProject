import { buildAgentRoleTemplates } from './agentRoleSelectors';
import type { ProjectManagementAgentTask } from './projectManagementAgent';
import type { ProjectManagementScenarioKey } from './projectPriority';
import type { AgentRoleParticipationMode, AgentRoleTemplate } from './types';

export type AgentRoleTemplateId = AgentRoleTemplate['id'];

/** AgentHub 角色的单字标识（观/研/反/本/主/译/盘）——供各版 Agent UI（主理条 / 内联召唤 / 编排台）复用。 */
export const stageAgentMonogram: Record<AgentRoleTemplateId, string> = {
  'agent-role-opportunity-observer': '观',
  'agent-role-researcher': '研',
  'agent-role-devils-advocate': '反',
  'agent-role-ontology-liaison': '本',
  'agent-role-facilitator': '主',
  'agent-role-project-translator': '译',
  'agent-role-review-coach': '盘',
};

/** 角色识别色的 CSS class（配合 App.css 的 --psab-role token）。 */
export function stageAgentRoleClass(roleId: string): string {
  return `psab-role-${roleId.replace('agent-role-', '')}`;
}

/**
 * 「角色 → 环节」映射底座：把 AgentHub 的角色模板（agentRoleSelectors.ts 的 7 个 persona）
 * 指派到项目管理的各个环节（projectPriority.ts 的场景），并落到已存在的真实动作 / PM Agent 队列任务。
 *
 * 这是三版 Agent 交互（常驻主理 / 内联召唤 / 编排台）共用的唯一数据源——纯映射，不含展示口径。
 * 设计原则与代码现状一致：战略层三页尚无具体项目对象，主理偏「观察 / 收敛」、不接生命周期队列任务。
 */
export interface ProjectStageAgentAssignment {
  scenarioKey: ProjectManagementScenarioKey;
  /** 本环节主理角色（AgentHub 7 个角色之一）。 */
  primaryRoleId: AgentRoleTemplateId;
  /** 本环节主理角色的参与模式（观察 / 响应 / 协作 / 主持）。 */
  participationMode: AgentRoleParticipationMode;
  /** 可选支援角色。 */
  supportRoleId?: AgentRoleTemplateId;
  /** 本环节 Agent 做的事的人类可读描述。 */
  linkedActionLabel: string;
  /** 若该环节对应一条 PM Agent 队列任务，关联其任务类型（编排台/队列复用）。 */
  linkedAgentTask?: ProjectManagementAgentTask;
}

const ASSIGNMENTS: ProjectStageAgentAssignment[] = [
  {
    scenarioKey: 'strategy',
    primaryRoleId: 'agent-role-opportunity-observer',
    participationMode: '观察',
    linkedActionLabel: '关联信号 / 机会，拆成必赢战役',
  },
  {
    scenarioKey: 'roadmap',
    primaryRoleId: 'agent-role-facilitator',
    participationMode: '协作',
    linkedActionLabel: '收敛战役排期与依赖，给排序建议',
  },
  {
    scenarioKey: 'feasibility',
    primaryRoleId: 'agent-role-researcher',
    participationMode: '响应',
    supportRoleId: 'agent-role-devils-advocate',
    linkedActionLabel: '补四维证据论证，反方补反证与风险',
  },
  {
    scenarioKey: 'overview',
    primaryRoleId: 'agent-role-facilitator',
    participationMode: '协作',
    linkedActionLabel: '收敛组合健康与「现在该关注谁」',
  },
  {
    scenarioKey: 'priority',
    primaryRoleId: 'agent-role-project-translator',
    participationMode: '响应',
    linkedActionLabel: '给优先级参数建议',
    linkedAgentTask: 'priority_parameter_suggestion',
  },
  {
    scenarioKey: 'intake',
    primaryRoleId: 'agent-role-project-translator',
    participationMode: '响应',
    supportRoleId: 'agent-role-ontology-liaison',
    linkedActionLabel: '审 BRD 材料入池，联络员映射复用知识',
    linkedAgentTask: 'brd_review',
  },
  {
    scenarioKey: 'handoff',
    primaryRoleId: 'agent-role-devils-advocate',
    participationMode: '协作',
    supportRoleId: 'agent-role-project-translator',
    linkedActionLabel: '审进展与风险，转译员补交接包',
    linkedAgentTask: 'tracking_risk_review',
  },
  {
    scenarioKey: 'monitoring',
    primaryRoleId: 'agent-role-devils-advocate',
    participationMode: '观察',
    linkedActionLabel: '巡检在执行项目的健康、偏差与告警',
  },
  {
    // analysis / iteration 没有独立 tab，但类型与 AI 洞察路由仍保留（并入项目跟进）。
    scenarioKey: 'analysis',
    primaryRoleId: 'agent-role-devils-advocate',
    participationMode: '协作',
    linkedActionLabel: '按战役归因效果，挑偏差与假设漏洞',
    linkedAgentTask: 'tracking_risk_review',
  },
  {
    scenarioKey: 'iteration',
    primaryRoleId: 'agent-role-review-coach',
    participationMode: '协作',
    linkedActionLabel: '从分析提炼迭代动作，反哺闭环',
  },
  {
    scenarioKey: 'learning',
    primaryRoleId: 'agent-role-review-coach',
    participationMode: '主持',
    supportRoleId: 'agent-role-ontology-liaison',
    linkedActionLabel: '组织复盘，联络员做知识回流',
    linkedAgentTask: 'retrospective_synthesis',
  },
];

const assignmentByScenario = new Map<ProjectManagementScenarioKey, ProjectStageAgentAssignment>(
  ASSIGNMENTS.map((assignment) => [assignment.scenarioKey, assignment]),
);

const templateById = new Map<AgentRoleTemplateId, AgentRoleTemplate>(
  buildAgentRoleTemplates().map((template) => [template.id, template]),
);

/** 所有「角色 → 环节」指派（只读快照）。 */
export const projectStageAgentAssignments: readonly ProjectStageAgentAssignment[] = ASSIGNMENTS;

export function getProjectStageAgentAssignment(
  scenarioKey: ProjectManagementScenarioKey,
): ProjectStageAgentAssignment | undefined {
  return assignmentByScenario.get(scenarioKey);
}

export function getAgentRoleTemplateById(id: AgentRoleTemplateId): AgentRoleTemplate | undefined {
  return templateById.get(id);
}

export interface ResolvedProjectStageAgent {
  assignment: ProjectStageAgentAssignment;
  primary: AgentRoleTemplate;
  support?: AgentRoleTemplate;
}

/** 解析某环节的主理 + 支援角色模板（供 UI 直接渲染）。角色 id 无法解析时返回 undefined。 */
export function resolveProjectStageAgent(
  scenarioKey: ProjectManagementScenarioKey,
): ResolvedProjectStageAgent | undefined {
  const assignment = assignmentByScenario.get(scenarioKey);
  if (!assignment) {
    return undefined;
  }

  const primary = templateById.get(assignment.primaryRoleId);
  if (!primary) {
    return undefined;
  }

  const support = assignment.supportRoleId ? templateById.get(assignment.supportRoleId) : undefined;
  return { assignment, primary, support };
}

/** PM Agent 队列任务的中文短标签（编排台展示用）。 */
export const projectManagementAgentTaskLabel: Record<ProjectManagementAgentTask, string> = {
  brd_review: 'BRD 评审',
  priority_parameter_suggestion: '优先级参数建议',
  tracking_risk_review: '跟进风险评审',
  retrospective_synthesis: '复盘综合回流',
};

/**
 * 编排台：把一条 PM Agent 队列任务反查到负责它的环节主理 Agent。
 * 一个任务可能对应多个环节（如 tracking_risk_review 同时在跟进 / 数据分析），取首个（主环节）。
 */
export function getStageAgentByTask(task: ProjectManagementAgentTask): ResolvedProjectStageAgent | undefined {
  const assignment = ASSIGNMENTS.find((item) => item.linkedAgentTask === task);
  return assignment ? resolveProjectStageAgent(assignment.scenarioKey) : undefined;
}
