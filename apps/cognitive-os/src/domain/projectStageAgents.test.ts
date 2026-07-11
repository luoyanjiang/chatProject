import { describe, expect, it } from 'vitest';
import { buildAgentRoleTemplates } from './agentRoleSelectors';
import { projectManagementScenarioTabs } from './projectPriority';
import {
  getProjectStageAgentAssignment,
  getStageAgentByTask,
  projectManagementAgentTaskLabel,
  projectStageAgentAssignments,
  resolveProjectStageAgent,
} from './projectStageAgents';

const VALID_AGENT_TASKS = new Set([
  'brd_review',
  'priority_parameter_suggestion',
  'tracking_risk_review',
  'retrospective_synthesis',
]);
const VALID_MODES = new Set(['观察', '响应', '协作', '主持']);

describe('projectStageAgents（角色 → 环节映射底座）', () => {
  it('每条指派的主理 / 支援角色都能解析到真实的 AgentHub 角色模板', () => {
    const knownIds = new Set(buildAgentRoleTemplates().map((template) => template.id));
    for (const assignment of projectStageAgentAssignments) {
      expect(knownIds.has(assignment.primaryRoleId)).toBe(true);
      if (assignment.supportRoleId) {
        expect(knownIds.has(assignment.supportRoleId)).toBe(true);
      }
      expect(VALID_MODES.has(assignment.participationMode)).toBe(true);
      if (assignment.linkedAgentTask) {
        expect(VALID_AGENT_TASKS.has(assignment.linkedAgentTask)).toBe(true);
      }
    }
  });

  it('9 个可见场景 tab 都有对应的主理 Agent', () => {
    for (const tab of projectManagementScenarioTabs) {
      const assignment = getProjectStageAgentAssignment(tab.key);
      expect(assignment, `场景 ${tab.key} 缺少 Agent 指派`).toBeTruthy();
    }
  });

  it('resolveProjectStageAgent 返回主理模板，并在有支援时返回支援模板', () => {
    const feasibility = resolveProjectStageAgent('feasibility');
    expect(feasibility?.primary.name).toBe('研究员');
    expect(feasibility?.support?.name).toBe('反方审查员');

    const monitoring = resolveProjectStageAgent('monitoring');
    expect(monitoring?.primary.name).toBe('反方审查员');
    expect(monitoring?.support).toBeUndefined();
  });

  it('把 PM Agent 队列任务落到正确的环节', () => {
    expect(getProjectStageAgentAssignment('priority')?.linkedAgentTask).toBe('priority_parameter_suggestion');
    expect(getProjectStageAgentAssignment('intake')?.linkedAgentTask).toBe('brd_review');
    expect(getProjectStageAgentAssignment('handoff')?.linkedAgentTask).toBe('tracking_risk_review');
    expect(getProjectStageAgentAssignment('learning')?.linkedAgentTask).toBe('retrospective_synthesis');
    // 战略层环节不接生命周期队列任务（与 spine 在战略层被 gate 掉一致）。
    expect(getProjectStageAgentAssignment('strategy')?.linkedAgentTask).toBeUndefined();
    expect(getProjectStageAgentAssignment('roadmap')?.linkedAgentTask).toBeUndefined();
  });

  it('复盘由复盘教练主持、本体联络员支援知识回流', () => {
    const learning = resolveProjectStageAgent('learning');
    expect(learning?.primary.name).toBe('复盘教练');
    expect(learning?.assignment.participationMode).toBe('主持');
    expect(learning?.support?.name).toBe('本体联络员');
  });

  it('未知场景返回 undefined，不抛错', () => {
    // @ts-expect-error 故意传入非法 key 验证兜底
    expect(resolveProjectStageAgent('not-a-scenario')).toBeUndefined();
  });

  it('getStageAgentByTask 把 PM Agent 队列任务反查到负责角色（编排台）', () => {
    expect(getStageAgentByTask('tracking_risk_review')?.primary.name).toBe('反方审查员');
    expect(getStageAgentByTask('brd_review')?.primary.name).toBe('项目转译员');
    expect(getStageAgentByTask('priority_parameter_suggestion')?.primary.name).toBe('项目转译员');
    expect(getStageAgentByTask('retrospective_synthesis')?.primary.name).toBe('复盘教练');
  });

  it('每个 PM Agent 任务都有中文标签', () => {
    for (const task of [
      'brd_review',
      'priority_parameter_suggestion',
      'tracking_risk_review',
      'retrospective_synthesis',
    ] as const) {
      expect(projectManagementAgentTaskLabel[task]).toBeTruthy();
    }
  });
});
