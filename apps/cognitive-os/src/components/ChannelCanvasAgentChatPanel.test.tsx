// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { ChannelCanvasAgentChatPanel, type ChannelCanvasAgentChatState } from './ChannelCanvasAgentChatPanel';

describe('ChannelCanvasAgentChatPanel', () => {
  it('renders generated document agent output through the reusable AgentOutputCard', async () => {
    const agentChat: ChannelCanvasAgentChatState = {
      latestOutput: {
        content: '已写入文档：从产品经理视角补齐预算委员会复述材料。',
        contextUsed: ['文档：Idea 验证文档', '上下文块 3 个', '补充用户、场景、成功指标和决策口径'],
        id: 'canvas-block-agent-output-1',
        sourceRefs: ['canvas:canvas-channel-sales-idea_validation', 'canvas-block:canvas-block-agent-output-1'],
        title: '产品经理 Agent 产出',
      },
      messages: [
        {
          id: 'agent-chat-user-1',
          role: 'user',
          speakerLabel: '你',
          text: '补充预算委员会复述材料',
        },
      ],
      participantMemberIds: [],
      participantRoleKeys: ['product_manager'],
      prompt: '',
      roleKey: 'product_manager',
      status: 'generated',
    };
    const onEvaluateAgentOutput = vi.fn();
    const onRecommendAgent = vi.fn();
    const onSuggestAgentImprovement = vi.fn();

    render(
      <ChannelCanvasAgentChatPanel
        agentChat={agentChat}
        agentLabel="产品经理 Agent"
        agentPrompt="请从产品经理视角补齐目标用户、关键场景、价值假设、成功指标和决策口径。"
        onChangePrompt={vi.fn()}
        onClose={vi.fn()}
        onEvaluateAgentOutput={onEvaluateAgentOutput}
        onGenerate={vi.fn()}
        onRecommendAgent={onRecommendAgent}
        onSuggestAgentImprovement={onSuggestAgentImprovement}
      />,
    );

    const outputCard = screen.getByRole('article', { name: 'Agent 输出：产品经理 Agent 产出' });
    expect(within(outputCard).getByText('产品经理 Agent')).toBeTruthy();
    expect(within(outputCard).getByText('已写入文档：从产品经理视角补齐预算委员会复述材料。')).toBeTruthy();
    await userEvent.click(within(outputCard).getByRole('button', { name: '查看 Agent 上下文与来源' }));
    expect(within(outputCard).getByText('文档：Idea 验证文档')).toBeTruthy();
    expect(within(outputCard).getByText('canvas-block:canvas-block-agent-output-1')).toBeTruthy();
    expect(within(outputCard).getByText('已人工确认')).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '评价：部分采纳' }));
    expect(onEvaluateAgentOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        adoptionStatus: 'partial',
        outputId: 'canvas-block-agent-output-1',
      }),
    );
    expect(within(outputCard).getByText('Agent 反馈已记录')).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '推荐此 Agent' }));
    expect(onRecommendAgent).toHaveBeenCalledWith('document-agent-product_manager');
    expect(within(outputCard).getByText('Agent 推荐已记录')).toBeTruthy();

    await userEvent.type(within(outputCard).getByRole('textbox', { name: '改进建议' }), '补充反证来源');
    await userEvent.click(within(outputCard).getByRole('button', { name: '提交改进建议' }));
    expect(onSuggestAgentImprovement).toHaveBeenCalledWith({
      outputId: 'canvas-block-agent-output-1',
      summary: '补充反证来源',
    });
    expect(within(outputCard).getByText('Agent 改进建议已记录')).toBeTruthy();
  });
});
