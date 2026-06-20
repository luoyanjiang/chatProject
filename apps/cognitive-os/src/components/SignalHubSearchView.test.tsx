// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { buildSignalHubSearchAnswer, type SignalHubSearchPermissionTrace, type SignalHubSearchRecord } from '../domain/signalHubSearch';
import type { SignalHubSearchSubscription } from '../domain/signalHubSearchSubscriptions';
import type { AuditEvent } from '../domain/types';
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
    expect(within(answer).queryByRole('region', { name: '回答来源覆盖' })).toBeNull();
    expect(within(answer).queryByRole('region', { name: '引用来源' })).toBeNull();

    await userEvent.click(within(answer).getByRole('button', { name: '查看回答 Trace' }));
    const searchDetails = screen.getByRole('complementary', { name: '搜索详情' });
    const coverage = within(searchDetails).getByRole('region', { name: '回答来源覆盖' });

    expect(within(coverage).getByText('来源覆盖')).toBeTruthy();
    expect(within(coverage).getByText('2')).toBeTruthy();
    expect(within(coverage).getByText('message 1')).toBeTruthy();
    expect(within(coverage).getByText('opportunity 1')).toBeTruthy();
    expect(within(coverage).getByText('B2B Sales')).toBeTruthy();

    const grounding = within(searchDetails).getByRole('region', { name: '回答可信度与权限边界' });
    expect(within(grounding).getByText('可信度')).toBeTruthy();
    expect(within(grounding).getByText('中')).toBeTruthy();
    expect(within(grounding).getByText('仅基于当前用户可见频道与工具记录生成，不引用不可见频道内容。')).toBeTruthy();
    expect(within(grounding).getByText('按搜索分数和更新时间选择前 5 条可见结果。')).toBeTruthy();

    const trace = within(searchDetails).getByRole('region', { name: '回答生成 Trace' });
    expect(within(trace).getByText('候选记录')).toBeTruthy();
    expect(within(trace).getByText('2')).toBeTruthy();
    expect(within(trace).getByText('已引用 2')).toBeTruthy();
    expect(within(trace).getByText('未引用 0')).toBeTruthy();

    await userEvent.click(within(answer).getByRole('button', { name: '查看引用来源' }));
    const citations = within(screen.getByRole('complementary', { name: '搜索详情' })).getByRole('region', {
      name: '引用来源',
    });
    const messageCitation = within(citations).getByRole('article', { name: '引用：message:message-sales-2' });
    expect(within(messageCitation).getByText('销售负责人 · ROI 证明不足')).toBeTruthy();
    expect(within(messageCitation).getByText('预算审批阻塞更接近 ROI 证明不足，需要补齐客户案例。')).toBeTruthy();
    expect(within(messageCitation).getByText('channel:channel-sales')).toBeTruthy();
    expect(within(messageCitation).getByText('标题匹配 ROI')).toBeTruthy();
    expect(within(messageCitation).getByText('排序分 7')).toBeTruthy();
  });

  it('surfaces permission-filtered answer candidates and emits an audit event draft', async () => {
    const index: SignalHubSearchRecord[] = [
      {
        channelId: 'channel-sales',
        channelName: 'B2B Sales',
        id: 'message-sales-renewal-risk',
        kind: 'message',
        score: 8,
        searchableText: 'renewal risk roi',
        sourceRef: 'message:message-sales-renewal-risk',
        sourceRefs: ['message:message-sales-renewal-risk', 'channel:channel-sales'],
        summary: 'renewal risk 需要销售团队准备 ROI 补充材料。',
        title: '销售负责人 · renewal risk',
        updatedAt: '2026-06-15T10:00:00.000Z',
      },
    ];
    const permissionTrace: SignalHubSearchPermissionTrace = {
      filteredCandidateCount: 1,
      filteredCandidates: [
        {
          channelId: 'channel-private-margin',
          channelName: '内部折扣底线',
          kind: 'message',
          requiredPermission: 'channel.read',
          requiredPermissionScope: ['channel:channel-private-margin'],
        },
      ],
      filteredPermissionScope: ['channel:channel-private-margin'],
      query: 'renewal risk',
      visibleCandidateCount: 1,
      visiblePermissionScope: ['channel:channel-sales'],
    };
    const auditEvents: AuditEvent[] = [];

    render(
      <SignalHubSearchView
        answerAuditActor="member-sales-owner"
        initialQuery="renewal risk"
        index={index}
        now="2026-06-15T10:30:00.000Z"
        permissionTraceForQuery={() => permissionTrace}
        onSearchAnswerAuditDraft={(event) => auditEvents.push(event)}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '生成带引用回答' }));

    const answer = screen.getByRole('region', { name: 'AI 带引用回答' });
    await userEvent.click(within(answer).getByRole('button', { name: '查看回答 Trace' }));
    const searchDetails = screen.getByRole('complementary', { name: '搜索详情' });
    const trace = within(searchDetails).getByRole('region', { name: '回答生成 Trace' });
    expect(within(trace).getByText('权限过滤 1')).toBeTruthy();
    expect(within(trace).getByText('内部折扣底线')).toBeTruthy();
    expect(within(trace).getByText('message')).toBeTruthy();
    expect(within(trace).getByText('channel.read')).toBeTruthy();
    expect(within(trace).getByText('channel:channel-private-margin')).toBeTruthy();

    await userEvent.click(within(answer).getByRole('button', { name: '查看权限过滤' }));
    const permissionTracePanel = within(screen.getByRole('complementary', { name: '搜索详情' })).getByRole('region', {
      name: '权限过滤 Trace',
    });
    expect(within(permissionTracePanel).getByText('可见候选 1')).toBeTruthy();
    expect(within(permissionTracePanel).getByText('隐藏候选 1')).toBeTruthy();
    expect(within(permissionTracePanel).getByText('可见范围 channel:channel-sales')).toBeTruthy();
    expect(within(permissionTracePanel).getByText('过滤范围 channel:channel-private-margin')).toBeTruthy();
    expect(within(permissionTracePanel).getByText('隐藏候选 message')).toBeTruthy();
    expect(within(permissionTracePanel).getByText('内部折扣底线')).toBeTruthy();
    expect(within(permissionTracePanel).getByText('需要 channel.read')).toBeTruthy();

    expect(auditEvents).toHaveLength(1);
    expect(auditEvents[0]).toMatchObject({
      action: 'search.answer_generated',
      actor: 'member-sales-owner',
      metadata: {
        filteredCandidateCount: 1,
        permissionTraceAvailable: true,
        query: 'renewal risk',
        selectedCitationCount: 1,
      },
      targetType: 'SignalHubSearchAnswer',
    });
  });

  it('renders search answer trust gaps in the trace disclosure', async () => {
    const index: SignalHubSearchRecord[] = Array.from({ length: 6 }, (_, index) => ({
      channelId: index === 0 ? undefined : 'channel-sales',
      channelName: index === 0 ? undefined : 'B2B Sales',
      id: `trust-result-${index + 1}`,
      kind: index % 2 === 0 ? 'message' : 'document',
      permissionScope: index === 0 ? undefined : ['channel:channel-sales'],
      searchableText: 'roi trust trace',
      sourceRef: `trust:${index + 1}`,
      sourceRefs: index === 0 ? undefined : [`trust:${index + 1}`, 'channel:channel-sales'],
      summary: `ROI trust candidate ${index + 1}`,
      title: `ROI trust source ${index + 1}`,
      updatedAt: `2026-06-15T10:0${index}:00.000Z`,
    }));

    render(
      <SignalHubSearchView
        initialQuery="ROI trust"
        index={index}
        onBuildSearchAnswer={({ query }) => ({
          answer: buildSignalHubSearchAnswer({
            query,
            results: index,
          }),
        })}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '生成带引用回答' }));
    const answer = screen.getByRole('region', { name: 'AI 带引用回答' });
    await userEvent.click(within(answer).getByRole('button', { name: '查看回答 Trace' }));

    const trace = within(screen.getByRole('complementary', { name: '搜索详情' })).getByRole('region', {
      name: '回答生成 Trace',
    });
    expect(within(trace).getByText('可见未引用 1')).toBeTruthy();
    expect(within(trace).getByText('权限范围 channel:channel-sales')).toBeTruthy();
    expect(within(trace).getByText('1 条引用缺少权限范围')).toBeTruthy();
    expect(within(trace).getByText('1 条引用缺少补充 sourceRefs')).toBeTruthy();
    expect(within(trace).getByText('1 条可见候选未进入前 5 引用')).toBeTruthy();
  });

  it('saves the current query as a search subscription and surfaces new result alerts', async () => {
    const index: SignalHubSearchRecord[] = [
      {
        channelId: 'channel-sales',
        channelName: 'B2B Sales',
        id: 'message-sales-2',
        kind: 'message',
        searchableText: 'roi 预算审批阻塞',
        sourceRef: 'message:message-sales-2',
        summary: '预算审批阻塞更接近 ROI 证明不足，需要补齐客户案例。',
        title: '销售负责人 · ROI 证明不足',
        updatedAt: '2026-06-15T10:00:00.000Z',
      },
      {
        channelId: 'channel-sales',
        channelName: 'B2B Sales',
        id: 'opp-budget-roi',
        kind: 'opportunity',
        searchableText: 'roi 预算委员会 机会',
        sourceRef: 'opportunity:opp-budget-roi',
        summary: '预算委员会需要 ROI 证明包，机会热度较高。',
        title: '预算委员会 ROI 证明包',
        updatedAt: '2026-06-15T10:01:00.000Z',
      },
    ];
    const initialSavedSearches: SignalHubSearchSubscription[] = [
      {
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'search-subscription-roi',
        lastSeenResultCount: 1,
        lastSeenSourceRefs: ['message:message-sales-2'],
        query: 'ROI',
        title: 'ROI 预算风险',
      },
    ];

    render(
      <SignalHubSearchView
        initialQuery="客户成功"
        initialSavedSearchSubscriptions={initialSavedSearches}
        index={index}
        now="2026-06-15T10:05:00.000Z"
      />,
    );

    const subscriptions = screen.getByRole('region', { name: '搜索订阅' });
    expect(within(subscriptions).getByText('ROI 预算风险')).toBeTruthy();
    expect(within(subscriptions).getByText('新增 1')).toBeTruthy();
    expect(within(subscriptions).getByText('opportunity:opp-budget-roi')).toBeTruthy();

    await userEvent.click(within(subscriptions).getByRole('button', { name: '标记 ROI 预算风险 新增结果已读' }));
    expect(within(subscriptions).getByText('已将 ROI 预算风险 的新增结果标记为已读')).toBeTruthy();
    expect(within(subscriptions).getByText('暂无新增')).toBeTruthy();
    expect(within(subscriptions).queryByText('新增 1')).toBeNull();

    await userEvent.clear(screen.getByRole('searchbox', { name: '全局搜索输入' }));
    await userEvent.type(screen.getByRole('searchbox', { name: '全局搜索输入' }), 'ROI');
    await userEvent.click(screen.getByRole('button', { name: '订阅当前搜索' }));

    const updatedSubscriptions = screen.getByRole('region', { name: '搜索订阅' });
    expect(within(updatedSubscriptions).getByText('已订阅 ROI')).toBeTruthy();
    expect(within(updatedSubscriptions).getAllByText('ROI')).toHaveLength(2);
  });

  it('pauses, resumes, and cancels saved search subscription alerts', async () => {
    const index: SignalHubSearchRecord[] = [
      {
        channelId: 'channel-sales',
        channelName: 'B2B Sales',
        id: 'message-sales-2',
        kind: 'message',
        searchableText: 'roi 预算审批阻塞',
        sourceRef: 'message:message-sales-2',
        summary: '预算审批阻塞更接近 ROI 证明不足，需要补齐客户案例。',
        title: '销售负责人 · ROI 证明不足',
        updatedAt: '2026-06-15T10:00:00.000Z',
      },
      {
        channelId: 'channel-sales',
        channelName: 'B2B Sales',
        id: 'opp-budget-roi',
        kind: 'opportunity',
        searchableText: 'roi 预算委员会 机会',
        sourceRef: 'opportunity:opp-budget-roi',
        summary: '预算委员会需要 ROI 证明包，机会热度较高。',
        title: '预算委员会 ROI 证明包',
        updatedAt: '2026-06-15T10:01:00.000Z',
      },
    ];
    const initialSavedSearches: SignalHubSearchSubscription[] = [
      {
        createdAt: '2026-06-15T09:00:00.000Z',
        id: 'search-subscription-roi',
        lastSeenResultCount: 1,
        lastSeenSourceRefs: ['message:message-sales-2'],
        query: 'ROI',
        title: 'ROI 预算风险',
      },
    ];

    render(
      <SignalHubSearchView
        initialSavedSearchSubscriptions={initialSavedSearches}
        index={index}
        now="2026-06-15T10:05:00.000Z"
      />,
    );

    const subscriptions = screen.getByRole('region', { name: '搜索订阅' });
    expect(within(subscriptions).getByText('新增 1')).toBeTruthy();

    await userEvent.click(within(subscriptions).getByRole('button', { name: '暂停 ROI 预算风险 搜索提醒' }));
    expect(within(subscriptions).getByText('已暂停 ROI 预算风险 的搜索提醒')).toBeTruthy();
    expect(within(subscriptions).getByText('提醒已暂停')).toBeTruthy();
    expect(within(subscriptions).queryByText('新增 1')).toBeNull();
    expect(within(subscriptions).queryByRole('button', { name: '标记 ROI 预算风险 新增结果已读' })).toBeNull();

    await userEvent.click(within(subscriptions).getByRole('button', { name: '恢复 ROI 预算风险 搜索提醒' }));
    expect(within(subscriptions).getByText('已恢复 ROI 预算风险 的搜索提醒')).toBeTruthy();
    expect(within(subscriptions).getByText('新增 1')).toBeTruthy();

    await userEvent.click(within(subscriptions).getByRole('button', { name: '取消 ROI 预算风险 搜索订阅' }));
    expect(within(subscriptions).getByText('已取消订阅 ROI 预算风险')).toBeTruthy();
    expect(within(subscriptions).queryByRole('button', { name: '取消 ROI 预算风险 搜索订阅' })).toBeNull();
  });
});
