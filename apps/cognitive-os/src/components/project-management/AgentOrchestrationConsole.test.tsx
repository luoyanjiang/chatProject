/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { ProjectManagementAgentQueue } from '../../domain/projectManagementAgentQueue';
import { AgentOrchestrationConsole } from './AgentOrchestrationConsole';

afterEach(cleanup);

const makeQueue = (): ProjectManagementAgentQueue => ({
  items: [
    {
      id: 't1',
      projectId: 'p1',
      projectTitle: '自营收车',
      task: 'tracking_risk_review',
      priority: 'P0',
      reason: '风险 ★★★★',
      expectedHumanConfirmation: 'PMO 确认风险动作后再写入项目频道或外部系统。',
      agentInput: { task: 'tracking_risk_review', projectId: 'p1', projectTitle: '自营收车', sourceRefs: [], context: {} },
    },
    {
      id: 't2',
      projectId: 'p2',
      projectTitle: '加盟商专项',
      task: 'brd_review',
      priority: 'P1',
      reason: 'BRD 待评审',
      expectedHumanConfirmation: 'Owner 或评委确认 BRD 可评审后进入立项池。',
      agentInput: { task: 'brd_review', projectId: 'p2', projectTitle: '加盟商专项', sourceRefs: [], context: {} },
    },
  ],
  summary: { blocked: 0, ready: 2, total: 2 },
});

describe('AgentOrchestrationConsole（V3 编排台）', () => {
  it('把队列任务按角色指派渲染，含优先级、任务标签与放行前提', () => {
    render(<AgentOrchestrationConsole queue={makeQueue()} />);
    const table = screen.getByRole('table', { name: 'Agent 任务队列' });
    // tracking_risk_review → 反方审查员；brd_review → 项目转译员
    expect(within(table).getByText('反方审查员')).toBeTruthy();
    expect(within(table).getByText('项目转译员')).toBeTruthy();
    expect(within(table).getByText('跟进风险评审')).toBeTruthy();
    expect(within(table).getByText('BRD 评审')).toBeTruthy();
    expect(within(table).getByText('P0')).toBeTruthy();
    expect(within(table).getByText(/PMO 确认风险动作/)).toBeTruthy();
  });

  it('空队列显示空态', () => {
    render(<AgentOrchestrationConsole queue={{ items: [], summary: { blocked: 0, ready: 0, total: 0 } }} />);
    expect(screen.getByText('当前没有待运行的项目管理 Agent 任务。')).toBeTruthy();
  });
});
