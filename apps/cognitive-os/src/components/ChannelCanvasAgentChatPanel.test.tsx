// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ChannelCanvasAgentChatPanel,
  type ChannelCanvasAgentChatState,
  type ChannelCanvasAgentLatestOutput,
} from './ChannelCanvasAgentChatPanel';

const createAgentChat = (
  latestOutputPatch: Partial<ChannelCanvasAgentLatestOutput> = {},
): ChannelCanvasAgentChatState => ({
  latestOutput: {
    confirmationState: 'confirmed',
    content: '已写入文档：从产品经理视角补齐预算委员会复述材料。',
    contextUsed: ['文档：Idea 验证文档', '上下文块 3 个', '补充用户、场景、成功指标和决策口径'],
    id: 'canvas-block-agent-output-1',
    sourceRefs: ['canvas:canvas-channel-sales-idea_validation', 'canvas-block:canvas-block-agent-output-1'],
    title: '产品经理 Agent 产出',
    ...latestOutputPatch,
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
});

const renderPanel = (
  agentChat: ChannelCanvasAgentChatState,
  handlers: Partial<{
    onConfirmAgentOutput: () => void;
    onEvaluateAgentOutput: () => void;
    onRecommendAgent: () => void;
    onSuggestAgentImprovement: () => void;
  }> = {},
) =>
  render(
    <ChannelCanvasAgentChatPanel
      agentChat={agentChat}
      agentLabel="产品经理 Agent"
      agentPrompt="请从产品经理视角补齐目标用户、关键场景、价值假设、成功指标和决策口径。"
      onChangePrompt={vi.fn()}
      onClose={vi.fn()}
      onConfirmAgentOutput={handlers.onConfirmAgentOutput ?? vi.fn()}
      onEvaluateAgentOutput={handlers.onEvaluateAgentOutput}
      onGenerate={vi.fn()}
      onRecommendAgent={handlers.onRecommendAgent}
      onSuggestAgentImprovement={handlers.onSuggestAgentImprovement}
    />,
  );

describe('ChannelCanvasAgentChatPanel', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders generated document agent output through the reusable AgentOutputCard', async () => {
    const onEvaluateAgentOutput = vi.fn();
    const onRecommendAgent = vi.fn();
    const onSuggestAgentImprovement = vi.fn();

    renderPanel(createAgentChat(), { onEvaluateAgentOutput, onRecommendAgent, onSuggestAgentImprovement });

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

  it('shows a pending draft as awaiting human confirmation and confirms through the real handler', async () => {
    const onConfirmAgentOutput = vi.fn();

    renderPanel(
      createAgentChat({
        confirmationState: 'pending_human_confirmation',
        content: '草案待确认：从产品经理视角补齐预算委员会复述材料。',
        sourceRefs: ['agent:document-agent-product_manager', 'agent-draft:agent-draft-1'],
      }),
      { onConfirmAgentOutput },
    );

    const outputCard = screen.getByRole('article', { name: 'Agent 输出：产品经理 Agent 产出' });
    expect(within(outputCard).getByText('等待人工确认')).toBeTruthy();
    expect(within(outputCard).queryByText('已人工确认')).toBeNull();
    expect(within(outputCard).getByText('草案已生成但尚未写入文档；确认后才会写入块并记录来源与审计。')).toBeTruthy();

    const confirmButton = within(outputCard).getByRole('button', { name: '确认动作：写入文档' });
    expect(confirmButton.hasAttribute('disabled')).toBe(false);
    await userEvent.click(confirmButton);
    expect(onConfirmAgentOutput).toHaveBeenCalledTimes(1);
  });

  it('shows a discarded draft as rejected and blocks further confirmation', async () => {
    const onConfirmAgentOutput = vi.fn();

    renderPanel(
      createAgentChat({
        confirmationState: 'rejected',
        content: '草案待确认：从产品经理视角补齐预算委员会复述材料。',
      }),
      { onConfirmAgentOutput },
    );

    const outputCard = screen.getByRole('article', { name: 'Agent 输出：产品经理 Agent 产出' });
    expect(within(outputCard).getAllByText('已退回').length).toBeGreaterThan(0);
    expect(within(outputCard).getByText('草案已被丢弃，未写入文档。')).toBeTruthy();
    const confirmButton = within(outputCard).getByRole('button', { name: '确认动作：写入文档' });
    expect(confirmButton.hasAttribute('disabled')).toBe(true);
    expect(onConfirmAgentOutput).not.toHaveBeenCalled();
  });
});
