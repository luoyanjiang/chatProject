// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { ChannelMessage } from '../domain/types';
import { ChannelMessageBubble } from './ChannelMessageBubble';

describe('ChannelMessageBubble', () => {
  it('renders AI insight messages as AgentOutputCard with explicit evaluation and action callbacks', async () => {
    const message: ChannelMessage = {
      id: 'message-ai-roi-gap',
      authorId: 'ai-role-market-analyst',
      authorKind: 'ai',
      authorName: 'AI 专家同事',
      authorRole: '专家同事',
      channelId: 'channel-sales',
      content: '预算审批阻塞更接近 ROI 证明不足，而不是价格异议。',
      createdAt: '2026-05-24T08:00:00.000Z',
      kind: 'ai_insight',
      sourceRefs: ['channel:channel-sales', 'skill:roi-evidence', 'channel-message:message-sales-1'],
    };
    const onCreateCanvasBlock = vi.fn();
    const onEvaluateAgentOutput = vi.fn();
    const onRecommendAgent = vi.fn();
    const onSuggestAgentImprovement = vi.fn();

    render(
      <ChannelMessageBubble
        message={message}
        onCreateCanvasBlock={onCreateCanvasBlock}
        onEvaluateAgentOutput={onEvaluateAgentOutput}
        onOpenSummary={vi.fn()}
        onRecommendAgent={onRecommendAgent}
        onSuggestAgentImprovement={onSuggestAgentImprovement}
      />,
    );

    const outputCard = screen.getByRole('article', { name: 'Agent 输出：AI 专家同事 · message-ai-roi-gap' });
    expect(within(outputCard).getByText('AI 专家同事')).toBeTruthy();
    expect(within(outputCard).getByText('预算审批阻塞更接近 ROI 证明不足，而不是价格异议。')).toBeTruthy();
    expect(within(outputCard).getByText('频道：channel-sales')).toBeTruthy();
    expect(within(outputCard).getByText('skill:roi-evidence')).toBeTruthy();
    expect(within(outputCard).getByText('等待人工确认')).toBeTruthy();
    expect(onCreateCanvasBlock).not.toHaveBeenCalled();

    await userEvent.click(within(outputCard).getByRole('button', { name: '确认动作：写入文档' }));
    expect(onCreateCanvasBlock).toHaveBeenCalledTimes(1);

    await userEvent.click(within(outputCard).getByRole('button', { name: '评价：采纳' }));
    expect(onEvaluateAgentOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        adoptionStatus: 'accepted',
        outputId: 'message-ai-roi-gap',
      }),
    );

    await userEvent.click(within(outputCard).getByRole('button', { name: '推荐此 Agent' }));
    expect(onRecommendAgent).toHaveBeenCalledWith('channel-agent-ai-role-market-analyst');

    await userEvent.type(within(outputCard).getByRole('textbox', { name: '改进建议' }), '补充预算委员会反证来源');
    await userEvent.click(within(outputCard).getByRole('button', { name: '提交改进建议' }));
    expect(onSuggestAgentImprovement).toHaveBeenCalledWith({
      outputId: 'message-ai-roi-gap',
      summary: '补充预算委员会反证来源',
    });
  });

  it('renders semantic workflow actions as compact human-in-the-loop and external review CTAs', async () => {
    const message: ChannelMessage = {
      id: 'message-agenthub-paused',
      authorId: 'agenthub',
      authorKind: 'ai',
      authorName: 'AgentHub',
      authorRole: '外部 Agent',
      channelId: 'channel-sales',
      content: 'AgentHub 执行已暂停，等待人工确认。',
      createdAt: '2026-06-18T09:45:00.000Z',
      kind: 'message',
      workflowActions: [
        {
          description: 'AgentHub 执行已暂停，需要在 AgentHub 或对应治理流中完成人工确认。',
          kind: 'human_input',
          label: '人工确认',
          statusLabel: '等待人工确认',
          value: 'exec-agenthub-789',
          variant: 'primary',
        },
        {
          description: '打开 OntoCore 审阅本体变更任务。',
          href: 'https://ontocore.example.com/tasks/ontology-task-pr-123',
          kind: 'external_link',
          label: 'Review in OntoCore',
          value: 'ontology-task-pr-123',
          variant: 'primary',
        },
      ],
    };

    render(<ChannelMessageBubble message={message} onOpenSummary={vi.fn()} />);
    const messageArticle = screen.getByRole('article', {
      name: '频道消息：AgentHub 执行已暂停，等待人工确认。',
    });

    expect(within(messageArticle).getByText('等待人工确认')).toBeTruthy();
    expect(within(messageArticle).getByText('AgentHub 执行已暂停，需要在 AgentHub 或对应治理流中完成人工确认。')).toBeTruthy();

    const reviewLink = within(messageArticle).getByRole('link', { name: '打开Review in OntoCore' }) as HTMLAnchorElement;
    expect(reviewLink.getAttribute('href')).toBe('https://ontocore.example.com/tasks/ontology-task-pr-123');
    expect(reviewLink.getAttribute('target')).toBe('_blank');
    expect(reviewLink.getAttribute('title')).toBe('打开 OntoCore 审阅本体变更任务。');

    await userEvent.click(within(messageArticle).getByRole('button', { name: '人工确认' }));
    expect(within(messageArticle).getByText('此动作需要在 AgentHub 或对应治理流中确认')).toBeTruthy();
  });
});
