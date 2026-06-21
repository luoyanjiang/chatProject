// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ChannelHuddleNote } from '../domain/types';
import { SignalHubHuddleNotesView } from './SignalHubHuddleNotesView';

describe('SignalHubHuddleNotesView', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows huddle summaries and action recommendations without offering opportunity drafts when no lead is confirmed', () => {
    const note = {
      id: 'huddle-note-channel-sales-summary',
      actionRecommendations: ['把 ROI 反对意见整理成负责人明确的 follow-up。'],
      agenda: ['对齐 ROI 证明材料'],
      attendeeNames: ['销售负责人', '客户成功'],
      channelId: 'channel-sales',
      createdAt: '2026-05-25T16:00:00.000Z',
      createdBy: 'member-sales-owner',
      decisions: ['先补充预算委员会可复述材料。'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      opportunityLeads: [],
      risks: ['缺少行业同类案例。'],
      sourceRefs: ['channel:channel-sales'],
      status: 'ready',
      summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料缺口和预算审批阻塞点。',
      title: '客户 ROI 对齐会',
      todos: ['补充 ROI 决策人反对证据'],
      updatedAt: '2026-05-25T16:00:00.000Z',
    } as ChannelHuddleNote;

    render(
      <SignalHubHuddleNotesView
        activeListCount={1}
        notes={[note]}
        onCreateNote={vi.fn()}
        onGenerateListItems={vi.fn()}
        onGenerateOpportunityDraft={vi.fn()}
      />,
    );

    expect(screen.getByText(note.summary)).toBeTruthy();
    expect(screen.getByText(note.actionRecommendations[0])).toBeTruthy();
    expect(screen.getByRole('button', { name: '把行动建议生成 List 项' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '把待办生成 List 项' })).toBeNull();
    expect(screen.queryByText('确认生成机会草稿')).toBeNull();
  });

  it('keeps huddle note follow-up compact and unfolds source refs from a tab', async () => {
    const note = {
      id: 'huddle-note-channel-sales-source-trace',
      actionRecommendations: ['确认预算委员会的 ROI 反对意见 owner。'],
      agenda: ['沉淀客户会议结论'],
      attendeeNames: ['销售负责人', '客户成功'],
      channelId: 'channel-sales',
      createdAt: '2026-05-25T16:00:00.000Z',
      createdBy: 'member-sales-owner',
      decisions: ['先把预算委员会问题整理成一页决策材料。'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      opportunityLeads: ['行业案例扩展机会'],
      risks: ['缺少安全审查口径。'],
      sourceRefs: ['channel:channel-sales', 'message:message-1'],
      status: 'ready',
      summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料缺口和审批阻塞点。',
      title: '客户 ROI 对齐会',
      todos: ['补充安全审查口径'],
      updatedAt: '2026-05-25T16:00:00.000Z',
    } as ChannelHuddleNote;

    render(
      <SignalHubHuddleNotesView
        activeListCount={1}
        notes={[note]}
        onCreateNote={vi.fn()}
        onGenerateListItems={vi.fn()}
        onGenerateOpportunityDraft={vi.fn()}
      />,
    );

    const followUpTab = screen.getByRole('tab', { name: /跟进/ });
    expect(followUpTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('确认预算委员会的 ROI 反对意见 owner。')).toBeTruthy();
    expect(screen.queryByText('message:message-1')).toBeNull();

    await userEvent.click(screen.getByRole('tab', { name: /来源/ }));

    expect(screen.getByRole('tab', { name: /来源/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('message:message-1')).toBeTruthy();
  });

  it('generates a compact local follow-up draft preview from a huddle note', async () => {
    const note = {
      id: 'huddle-note-channel-sales-follow-up',
      actionRecommendations: ['确认预算委员会的 ROI 反对意见 owner。'],
      agenda: ['沉淀客户会议结论'],
      attendeeNames: ['销售负责人', '客户成功'],
      channelId: 'channel-sales',
      createdAt: '2026-05-25T16:00:00.000Z',
      createdBy: 'member-sales-owner',
      decisions: ['先把预算委员会问题整理成一页决策材料。'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      opportunityLeads: [],
      risks: ['缺少安全审查口径。'],
      sourceRefs: ['channel:channel-sales', 'message:message-1'],
      status: 'ready',
      summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料缺口和审批阻塞点。',
      title: '客户 ROI 对齐会',
      todos: ['补充安全审查口径'],
      updatedAt: '2026-05-25T16:00:00.000Z',
    } as ChannelHuddleNote;

    render(
      <SignalHubHuddleNotesView
        activeListCount={1}
        notes={[note]}
        onCreateNote={vi.fn()}
        onGenerateListItems={vi.fn()}
        onGenerateOpportunityDraft={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: '生成跟进草稿' }));

    expect(screen.getByText('跟进草稿')).toBeTruthy();
    expect(screen.getByText(/下一步：确认预算委员会的 ROI 反对意见 owner。/)).toBeTruthy();
    expect(screen.getByText('引用 3 个来源')).toBeTruthy();
  });
});
