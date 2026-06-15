// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { SignalHubSearchRecord } from '../domain/signalHubSearch';
import { SignalHubSearchView } from './SignalHubSearchView';

describe('SignalHubSearchView', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders source coverage and evidence summaries for generated answers', async () => {
    const index: SignalHubSearchRecord[] = [
      {
        channelId: 'channel-sales',
        channelName: 'B2B Sales',
        id: 'message-sales-2',
        kind: 'message',
        score: 8,
        searchableText: 'roi 预算审批阻塞',
        sourceRef: 'message:message-sales-2',
        sourceRefs: ['message:message-sales-2', 'channel:channel-sales'],
        summary: '预算审批阻塞更接近 ROI 证明不足，需要补齐客户案例。',
        title: '销售负责人 · ROI 证明不足',
        updatedAt: '2026-06-15T10:00:00.000Z',
      },
      {
        channelId: 'channel-sales',
        channelName: 'B2B Sales',
        id: 'opp-budget-roi',
        kind: 'opportunity',
        score: 6,
        searchableText: 'roi 预算委员会 机会',
        sourceRef: 'opportunity:opp-budget-roi',
        sourceRefs: ['opportunity:opp-budget-roi', 'channel:channel-sales'],
        summary: '预算委员会需要 ROI 证明包，机会热度较高。',
        title: '预算委员会 ROI 证明包',
        updatedAt: '2026-06-15T10:01:00.000Z',
      },
    ];

    render(<SignalHubSearchView initialQuery="ROI" index={index} />);

    await userEvent.click(screen.getByRole('button', { name: '生成带引用回答' }));

    const answer = screen.getByRole('region', { name: 'AI 带引用回答' });
    const coverage = within(answer).getByRole('region', { name: '回答来源覆盖' });
    const citations = within(answer).getByRole('region', { name: '引用来源' });

    expect(within(coverage).getByText('来源覆盖')).toBeTruthy();
    expect(within(coverage).getByText('2')).toBeTruthy();
    expect(within(coverage).getByText('message 1')).toBeTruthy();
    expect(within(coverage).getByText('opportunity 1')).toBeTruthy();
    expect(within(coverage).getByText('B2B Sales')).toBeTruthy();

    const grounding = within(answer).getByRole('region', { name: '回答可信度与权限边界' });
    expect(within(grounding).getByText('可信度')).toBeTruthy();
    expect(within(grounding).getByText('中')).toBeTruthy();
    expect(within(grounding).getByText('仅基于当前用户可见频道与工具记录生成，不引用不可见频道内容。')).toBeTruthy();
    expect(within(grounding).getByText('按搜索分数和更新时间选择前 5 条可见结果。')).toBeTruthy();

    const messageCitation = within(citations).getByRole('article', { name: '引用：message:message-sales-2' });
    expect(within(messageCitation).getByText('销售负责人 · ROI 证明不足')).toBeTruthy();
    expect(within(messageCitation).getByText('预算审批阻塞更接近 ROI 证明不足，需要补齐客户案例。')).toBeTruthy();
    expect(within(messageCitation).getByText('channel:channel-sales')).toBeTruthy();
    expect(within(messageCitation).getByText('标题匹配 ROI')).toBeTruthy();
    expect(within(messageCitation).getByText('排序分 7')).toBeTruthy();
  });
});
