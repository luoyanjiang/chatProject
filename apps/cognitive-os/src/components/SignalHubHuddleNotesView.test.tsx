// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { ChannelHuddleNote } from '../domain/types';
import { SignalHubHuddleNotesView } from './SignalHubHuddleNotesView';

describe('SignalHubHuddleNotesView', () => {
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
});
