// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { AgentRegistrationView } from '../domain/agentUsage';
import { AgentOutputCard, type AgentOutputCardActionSuggestion } from './AgentOutputCard';

const agent: AgentRegistrationView = {
  id: 'agent-market-analyst',
  capabilities: ['ROI 证据链分析', '反证缺口识别'],
  dataAccessLevel: 'read_permitted',
  description: '识别销售讨论中的市场机会和证据缺口。',
  maintainerId: 'team-signalhub',
  name: '市场分析 Agent',
  permissionScope: ['channel:channel-sales'],
  source: 'internal',
  status: 'active',
  supportedActions: ['create_list_item', 'write_document'],
  supportedContextTypes: ['channel_messages', 'agent_memory'],
  supportedOutputTypes: ['analysis', 'action_suggestion'],
  version: '2026.06.1',
};

const actionSuggestions: AgentOutputCardActionSuggestion[] = [
  {
    id: 'action-create-list-item',
    description: '把 ROI 材料缺口转成待办项，由销售负责人确认 owner。',
    label: '创建 List 项',
    riskLevel: 'L1',
    status: 'pending_confirmation',
  },
  {
    id: 'action-write-document',
    description: '把预算委员会可复述材料写入频道文档。',
    label: '写入文档',
    riskLevel: 'L2',
    status: 'pending_confirmation',
  },
];

describe('AgentOutputCard', () => {
  it('renders agent output context, sources, actions, evaluation controls, and explicit confirmation gates', async () => {
    const onConfirmAction = vi.fn();
    const onEvaluate = vi.fn();
    const onRecommend = vi.fn();
    const onSuggestImprovement = vi.fn();

    render(
      <AgentOutputCard
        actionSuggestions={actionSuggestions}
        agent={agent}
        confirmationState="pending_human_confirmation"
        contextUsed={['频道消息 3 条', '长期记忆 1 条', 'Skill: ROI 证据链分析']}
        output={{
          content: '预算审批阻塞更接近 ROI 证明不足，而不是价格异议。',
          id: 'agent-output-roi-gap',
          title: 'ROI 证明链路判断',
        }}
        sourceRefs={['channel:channel-sales', 'skill:roi-evidence', 'channel-message:message-sales-1']}
        onConfirmAction={onConfirmAction}
        onEvaluate={onEvaluate}
        onRecommend={onRecommend}
        onSuggestImprovement={onSuggestImprovement}
      />,
    );

    const card = screen.getByRole('article', { name: 'Agent 输出：ROI 证明链路判断' });

    expect(within(card).getByText('市场分析 Agent')).toBeTruthy();
    expect(within(card).getByText('ROI 证明链路判断')).toBeTruthy();
    expect(within(card).getByText('预算审批阻塞更接近 ROI 证明不足，而不是价格异议。')).toBeTruthy();
    await userEvent.click(within(card).getByRole('button', { name: '查看 Agent 上下文与来源' }));
    expect(within(card).getByText('频道消息 3 条')).toBeTruthy();
    expect(within(card).getByText('长期记忆 1 条')).toBeTruthy();
    expect(within(card).getByText('skill:roi-evidence')).toBeTruthy();
    expect(within(card).getByText('等待人工确认')).toBeTruthy();
    expect(within(card).getByRole('button', { name: '确认动作：创建 List 项' })).toBeTruthy();
    expect(within(card).getByRole('button', { name: '确认动作：写入文档' })).toBeTruthy();
    expect(onConfirmAction).not.toHaveBeenCalled();

    await userEvent.click(within(card).getByRole('button', { name: '确认动作：创建 List 项' }));
    expect(onConfirmAction).toHaveBeenCalledWith('action-create-list-item');

    await userEvent.click(within(card).getByRole('button', { name: '评价：采纳' }));
    expect(onEvaluate).toHaveBeenCalledWith({
      adoptionStatus: 'accepted',
      outputId: 'agent-output-roi-gap',
      scores: {
        accuracy: 5,
        actionability: 5,
        contextUsage: 5,
        overallSatisfaction: 5,
        relevance: 5,
      },
    });

    await userEvent.type(within(card).getByRole('textbox', { name: '改进建议' }), '请补充反证来源和预算委员会角色视角');
    await userEvent.click(within(card).getByRole('button', { name: '提交改进建议' }));
    expect(onSuggestImprovement).toHaveBeenCalledWith({
      outputId: 'agent-output-roi-gap',
      summary: '请补充反证来源和预算委员会角色视角',
    });

    await userEvent.click(within(card).getByRole('button', { name: '推荐此 Agent' }));
    expect(onRecommend).toHaveBeenCalledWith('agent-market-analyst');
  });
});
