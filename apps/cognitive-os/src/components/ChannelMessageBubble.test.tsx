// @vitest-environment jsdom

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { ChannelMessage } from '../domain/types';
import { ChannelMessageBubble } from './ChannelMessageBubble';

describe('ChannelMessageBubble', () => {
  it('renders message polls as single-select options with accumulated counts', async () => {
    const message: ChannelMessage = {
      id: 'message-project-review',
      authorId: 'member-owner',
      authorKind: 'human',
      authorName: '项目 Owner',
      authorRole: '项目负责人',
      channelId: 'channel-project-management',
      content: '立项评审：自营收车',
      createdAt: '2026-06-24T09:00:00.000Z',
      kind: 'message',
      poll: {
        id: 'poll-project-review-owned-cars',
        options: [
          { id: 'poll-project-review-owned-cars-option-approve', label: '通过', voterIds: ['member-pmo'] },
          { id: 'poll-project-review-owned-cars-option-conditional', label: '有条件通过', voterIds: [] },
          { id: 'poll-project-review-owned-cars-option-revise', label: '退回修改', voterIds: [] },
          { id: 'poll-project-review-owned-cars-option-reject', label: '不通过', voterIds: [] },
        ],
        selectionMode: 'single',
        title: '立项评审投票',
      },
    };
    const onVotePoll = vi.fn();

    render(
      <ChannelMessageBubble
        currentActorId="member-tech-lead"
        message={message}
        onOpenSummary={vi.fn()}
        onVotePoll={onVotePoll}
      />,
    );

    const poll = screen.getByRole('radiogroup', { name: '立项评审投票' });
    expect(within(poll).getAllByText('1 票').length).toBeGreaterThanOrEqual(1);
    expect(within(poll).getByRole('radio', { name: '通过，1 票' })).toBeTruthy();
    expect(within(poll).getByRole('radio', { name: '退回修改，0 票' })).toBeTruthy();

    await userEvent.click(within(poll).getByRole('radio', { name: '退回修改，0 票' }));

    expect(onVotePoll).toHaveBeenCalledWith('poll-project-review-owned-cars-option-revise');
  });

  it('renders compact document block previews from resolved message links', async () => {
    const message: ChannelMessage = {
      id: 'message-document-block-link',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '请看这个文档块链接',
      createdAt: '2026-05-24T08:00:00.000Z',
      kind: 'message',
    };
    const preview = {
      blockExcerpt: '目标客户是否愿意参与访谈。',
      blockId: 'canvas-block-sales-1',
      blockTitle: '验证假设',
      canvasId: 'canvas-sales',
      canvasTitle: 'Idea 验证文档',
      channelId: 'channel-sales',
      channelName: '销售增长',
      hash: '#artifact=canvas&channelId=channel-sales&artifactId=canvas-sales&tab=canvas&blockId=canvas-block-sales-1',
      id: 'canvas-sales:canvas-block-sales-1',
    };
    const onOpenBlockLinkPreview = vi.fn();

    render(
      <ChannelMessageBubble
        blockLinkPreviews={[preview]}
        message={message}
        onOpenBlockLinkPreview={onOpenBlockLinkPreview}
        onOpenSummary={vi.fn()}
      />,
    );

    const previewList = screen.getByRole('list', { name: '消息中的文档块链接' });
    expect(within(previewList).getByText('验证假设')).toBeTruthy();
    expect(within(previewList).getByText('Idea 验证文档 · 销售增长')).toBeTruthy();
    expect(within(previewList).getByText('目标客户是否愿意参与访谈。')).toBeTruthy();

    await userEvent.click(within(previewList).getByRole('button', { name: '打开文档块：验证假设' }));
    expect(onOpenBlockLinkPreview).toHaveBeenCalledWith(preview);
  });

  it('shows toolbar tips and previews thread replies on hover', async () => {
    const message: ChannelMessage = {
      id: 'message-thread-root',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '最近三个中型客户不是卡在价格，而是 champion 无法把价值讲给预算委员会。',
      createdAt: '2026-05-24T08:00:00.000Z',
      kind: 'message',
    };
    const threadReply: ChannelMessage = {
      id: 'message-thread-reply-1',
      authorId: 'member-cs',
      authorKind: 'human',
      authorName: '客户成功',
      authorRole: '客户场景专家',
      channelId: 'channel-sales',
      content: '我补充一个客户现场例子，champion 需要能复述的短材料。',
      createdAt: '2026-05-24T08:12:00.000Z',
      kind: 'message',
      replyToAuthorName: message.authorName,
      replyToContentPreview: message.content,
      replyToMessageId: message.id,
    };

    render(
      <ChannelMessageBubble
        message={message}
        onCreateThread={vi.fn()}
        onOpenSummary={vi.fn()}
        onOpenThreadSummary={vi.fn()}
        onToggleLater={vi.fn()}
        onToggleReaction={vi.fn()}
        onToggleSaved={vi.fn()}
        threadPreviewReplies={[threadReply]}
        threadReplyCount={1}
      />,
    );

    const toolbar = screen.getByRole('toolbar', { name: `Slack 式消息工具：${message.content}` });
    const quickReactionButton = within(toolbar).getByRole('button', { name: '快速添加赞反应' });
    expect(quickReactionButton.getAttribute('data-tooltip')).toBe('添加赞');
    expect(quickReactionButton.getAttribute('title')).toBe('添加赞');

    const threadSummaryButton = screen.getByRole('button', { name: '查看 1 条线程回复' });
    await userEvent.hover(threadSummaryButton);

    const preview = screen.getByRole('note', { name: `线程回复预览：${message.content}` });
    expect(within(preview).getByText(threadReply.authorName)).toBeTruthy();
    expect(within(preview).getByText(threadReply.content)).toBeTruthy();

    await userEvent.unhover(threadSummaryButton);
    expect(screen.queryByRole('note', { name: `线程回复预览：${message.content}` })).toBeNull();
  });

  it('opens a compact Ask Agent dialog from the message toolbar', async () => {
    const message: ChannelMessage = {
      id: 'message-sales-1',
      authorId: 'member-sales-owner',
      authorKind: 'human',
      authorName: '销售负责人',
      authorRole: '频道创建者',
      channelId: 'channel-sales',
      content: '最近三个中型客户不是卡在价格，而是 champion 无法把价值讲给预算委员会。',
      createdAt: '2026-05-24T08:00:00.000Z',
      kind: 'message',
    };
    const onTriggerAgentHubMessageShortcut = vi.fn(async () => ({
      executionId: 'exec-agenthub-message-shortcut',
      receiptId: 'resource-batch-agenthub-message-shortcut',
      statusLabel: 'AgentHub 已接收',
    }));

    render(
      <ChannelMessageBubble
        message={message}
        onOpenSummary={vi.fn()}
        onTriggerAgentHubMessageShortcut={onTriggerAgentHubMessageShortcut}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Ask Agent 分析此消息' }));

    const dialog = await screen.findByRole('dialog', { name: 'Ask Agent' });
    await userEvent.clear(within(dialog).getByRole('textbox', { name: '补充指令' }));
    await userEvent.type(within(dialog).getByRole('textbox', { name: '补充指令' }), '请给出预算委员会证据补强建议。');
    await userEvent.click(within(dialog).getByRole('button', { name: '提交给 AgentHub' }));

    expect(onTriggerAgentHubMessageShortcut).toHaveBeenCalledWith('请给出预算委员会证据补强建议。');
    expect(await screen.findAllByText('AgentHub 已接收')).not.toHaveLength(0);
    expect(screen.getByText('exec-agenthub-message-shortcut')).toBeTruthy();
    expect(screen.getByText('resource-batch-agenthub-message-shortcut')).toBeTruthy();
  });

  it('renders a compact follow-up CTA on AgentHub reply cards', async () => {
    const message: ChannelMessage = {
      id: 'message-agenthub-reply',
      authorId: 'agenthub',
      authorKind: 'ai',
      authorName: 'AgentHub',
      authorRole: '外部 Agent',
      channelId: 'channel-sales',
      content: '预算委员会材料缺口主要是可复述 ROI 证据和反证处理。',
      createdAt: '2026-06-20T09:00:00.000Z',
      kind: 'ai_insight',
      replyToMessageId: 'message-sales-1',
      sourceRefs: ['agenthub:event:evt-agenthub-replied', 'agenthub:execution:exec-agenthub-reply'],
    };
    const onReply = vi.fn();

    render(
      <ChannelMessageBubble
        message={message}
        onOpenSummary={vi.fn()}
        onReply={onReply}
      />,
    );

    const article = screen.getByRole('article', {
      name: '频道消息：预算委员会材料缺口主要是可复述 ROI 证据和反证处理。',
    });
    const followUpButton = within(article).getByRole('button', { name: '追问 Agent' });
    expect(followUpButton.getAttribute('title')).toBe('在此 AgentHub 回复下追问');

    await userEvent.click(followUpButton);

    expect(onReply).toHaveBeenCalledTimes(1);
    expect(within(article).getByText('已打开追问输入')).toBeTruthy();
  });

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
    expect(within(outputCard).getByText('等待人工确认')).toBeTruthy();
    expect(onCreateCanvasBlock).not.toHaveBeenCalled();

    await userEvent.click(within(outputCard).getByRole('button', { name: '确认动作：写入文档' }));
    expect(onCreateCanvasBlock).toHaveBeenCalledTimes(1);

    await userEvent.click(within(outputCard).getByRole('button', { name: '查看详情' }));
    expect(within(outputCard).getByText('频道：channel-sales')).toBeTruthy();
    expect(within(outputCard).getByText('skill:roi-evidence')).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '评价与改进' }));
    await userEvent.click(within(outputCard).getByRole('button', { name: '评价：采纳' }));
    expect(onEvaluateAgentOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        adoptionStatus: 'accepted',
        outputId: 'message-ai-roi-gap',
      }),
    );
    expect(within(outputCard).getByText('Agent 反馈已记录')).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '推荐此 Agent' }));
    expect(onRecommendAgent).toHaveBeenCalledWith('channel-agent-ai-role-market-analyst');
    expect(within(outputCard).getByText('Agent 推荐已记录')).toBeTruthy();

    await userEvent.type(within(outputCard).getByRole('textbox', { name: '改进建议' }), '补充预算委员会反证来源');
    await userEvent.click(within(outputCard).getByRole('button', { name: '提交改进建议' }));
    expect(onSuggestAgentImprovement).toHaveBeenCalledWith({
      outputId: 'message-ai-roi-gap',
      summary: '补充预算委员会反证来源',
    });
    expect(within(outputCard).getByText('Agent 改进建议已记录')).toBeTruthy();
  });

  it('renders AgentHub reply actions inside the compact Agent output card', async () => {
    const message: ChannelMessage = {
      id: 'message-agenthub-replied',
      authorId: 'agenthub',
      authorKind: 'ai',
      authorName: 'AgentHub',
      authorRole: '外部 Agent',
      channelId: 'channel-sales',
      content: '预算委员会材料缺口主要是可复述 ROI 证据和反证处理。',
      createdAt: '2026-06-20T09:00:00.000Z',
      kind: 'ai_insight',
      sourceRefs: [
        'agenthub:event:evt-agenthub-replied',
        'agenthub:execution:exec-agenthub-reply',
        'channel-message:message-sales-1',
      ],
      workflowActions: [
        {
          description: '把 AgentHub 回复写入频道文档。',
          kind: 'workflow_action',
          label: '写入文档',
          value: 'signalhub:write_canvas_block',
          variant: 'secondary',
        },
      ],
    };
    const onCreateCanvasBlock = vi.fn();

    render(
      <ChannelMessageBubble
        message={message}
        onCreateCanvasBlock={onCreateCanvasBlock}
        onOpenSummary={vi.fn()}
      />,
    );

    const outputCard = screen.getByRole('article', { name: 'Agent 输出：AgentHub · message-agenthub-replied' });
    await userEvent.click(within(outputCard).getByRole('button', { name: '查看详情' }));

    expect(within(outputCard).getByRole('button', { name: '确认动作：写入文档' })).toBeTruthy();
    expect(within(outputCard).getByText('把 AgentHub 回复写入频道文档。')).toBeTruthy();
    expect(within(outputCard).getByText('channel-message:message-sales-1')).toBeTruthy();

    await userEvent.click(within(outputCard).getByRole('button', { name: '确认动作：写入文档' }));
    expect(onCreateCanvasBlock).toHaveBeenCalledTimes(1);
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

  it('submits AgentHub human-input decisions from a compact message dialog', async () => {
    const humanInputAction = {
      description: 'AgentHub 执行已暂停，需要确认是否继续。',
      kind: 'human_input' as const,
      label: '人工确认',
      statusLabel: '等待人工确认',
      value: 'exec-agenthub-789',
      variant: 'primary' as const,
    };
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
      workflowActions: [humanInputAction],
    };
    const onSubmitHumanInput = vi.fn(async () => ({
      receiptId: 'resource-batch-agenthub-hitl-exec-agenthub-789',
      statusLabel: '已提交批准',
    }));

    const { container } = render(
      <ChannelMessageBubble
        message={message}
        onOpenSummary={vi.fn()}
        onSubmitHumanInput={onSubmitHumanInput}
      />,
    );

    const messageArticle = within(container).getByRole('article', {
      name: '频道消息：AgentHub 执行已暂停，等待人工确认。',
    });

    await userEvent.click(within(messageArticle).getByRole('button', { name: '批准' }));

    const dialog = await screen.findByRole('dialog', { name: 'AgentHub 人工确认' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: '确认说明' }), '证据链已检查，可以继续。');
    await userEvent.click(within(dialog).getByRole('button', { name: '提交批准' }));

    expect(onSubmitHumanInput).toHaveBeenCalledWith(
      expect.objectContaining({
        action: humanInputAction,
        comment: '证据链已检查，可以继续。',
        decision: 'approve',
        executionId: 'exec-agenthub-789',
        message,
      }),
    );
    expect(await within(messageArticle).findByText('已提交批准')).toBeTruthy();
    expect(within(messageArticle).getByText('resource-batch-agenthub-hitl-exec-agenthub-789')).toBeTruthy();
  });
});
