import { describe, expect, it } from 'vitest';

import {
  buildChannelHuddleNote,
  buildChannelListItemsFromHuddleNote,
  buildHuddleFollowUpDraftFromNote,
  buildOpportunitiesFromHuddleNote,
} from './channelHuddleNotes';
import type {
  ChannelList,
  ChannelListItem,
  ChannelMessage,
  Opportunity,
} from './types';

const now = '2026-06-06T09:10:00.000Z';
const actor = {
  id: 'member-sales-admin',
  name: '销售负责人',
};

const messages = [
  { id: 'message-1' },
  { id: 'message-2' },
  { id: 'message-3' },
  { id: 'message-4' },
] as ChannelMessage[];

const list: ChannelList = {
  id: 'list-sales-actions',
  channelId: 'channel-sales',
  createdAt: now,
  createdBy: actor.id,
  fields: [
    { id: 'name', label: '名称', required: true, type: 'text' },
    { id: 'owner', label: '负责人', type: 'user' },
    { id: 'status', label: '状态', options: ['planned', 'doing'], type: 'status' },
  ],
  kind: 'custom',
  sourceRefs: ['channel:channel-sales'],
  status: 'active',
  title: '行动项',
  updatedAt: now,
};

const existingItem: ChannelListItem = {
  id: 'list-item-existing',
  channelId: 'channel-sales',
  createdAt: now,
  createdBy: actor.id,
  fieldValues: {},
  linkedIdeaIds: [],
  linkedSignalIds: [],
  listId: list.id,
  order: 4,
  sourceRefs: [],
  status: 'open',
  title: '已有行动',
  updatedAt: now,
};

describe('channel huddle notes domain builders', () => {
  it('builds a ready huddle note with the latest message evidence refs', () => {
    const note = buildChannelHuddleNote({
      actor,
      channelId: 'channel-sales',
      messages,
      now,
      temporalIdPart: 'abc123',
    });

    expect(note).toMatchObject({
      agenda: ['明确 ROI 材料的目标听众和审批阻塞点。'],
      attendeeNames: [actor.name, '客户成功', '通用 AI'],
      channelId: 'channel-sales',
      createdAt: now,
      createdBy: actor.id,
      decisions: ['围绕预算委员会准备一页可转述 ROI 材料。'],
      actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      opportunityLeads: [],
      risks: ['预算委员会可能需要行业同类案例。'],
      sourceRefs: ['channel:channel-sales', 'message:message-2', 'message:message-3', 'message:message-4'],
      status: 'ready',
      summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
      title: '客户 ROI 对齐会',
      todos: ['补充 ROI 决策人反对证据'],
      updatedAt: now,
    });
    expect(note.id).toBe('huddle-note-channel-sales-2026-06-06T09-10-00-000Z-abc123');
  });

  it('builds list items from huddle action recommendations and skips previously generated items', () => {
    const note = buildChannelHuddleNote({
      actor,
      channelId: 'channel-sales',
      messages,
      now,
      temporalIdPart: 'abc123',
    });
    const items = buildChannelListItemsFromHuddleNote({
      actor,
      existingItems: [existingItem],
      list,
      note: {
        ...note,
        actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。', '已有行动'],
        todos: ['这条待办不应在已有行动建议时生成 List 项'],
      },
      now,
    });

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      channelId: 'channel-sales',
      createdAt: now,
      createdBy: actor.id,
      fieldValues: {
        name: '补充 ROI 决策人反对证据，并标注负责人和截止时间。',
        owner: actor.id,
        status: 'planned',
      },
      id: `list-item-${list.id}-${note.id}-1`,
      listId: list.id,
      order: 5,
      sourceRefs: ['channel:channel-sales', `list:${list.id}`, `huddle-note:${note.id}`],
      status: 'open',
      title: '补充 ROI 决策人反对证据，并标注负责人和截止时间。',
      updatedAt: now,
    });
    expect(items[1]?.order).toBe(6);

    const repeated = buildChannelListItemsFromHuddleNote({
      actor,
      existingItems: [existingItem, ...items],
      list,
      note,
      now,
    });

    expect(repeated).toEqual([]);
  });

  it('builds opportunity drafts from huddle leads and skips duplicate evidence', () => {
    const note = buildChannelHuddleNote({
      actor,
      channelId: 'channel-sales',
      messages,
      now,
      temporalIdPart: 'abc123',
    });
    const noteWithConfirmedLead = {
      ...note,
      opportunityLeads: ['预算委员会行业案例机会'],
    };
    const opportunities = buildOpportunitiesFromHuddleNote({
      existingOpportunities: [],
      note: noteWithConfirmedLead,
      now,
    });

    expect(opportunities).toHaveLength(1);
    expect(opportunities[0]).toMatchObject({
      businessImpact: 68,
      channelIds: ['channel-sales'],
      createdAt: now,
      evidenceRefs: [`huddle-note:${note.id}`],
      status: 'emerging',
      title: '预算委员会行业案例机会',
      updatedAt: now,
    });
    expect(opportunities[0]?.sourceRefs).toEqual([
      {
        id: note.id,
        label: note.title,
        occurredAt: note.createdAt,
        parentId: note.channelId,
        type: 'manual',
      },
    ]);

    const repeated = buildOpportunitiesFromHuddleNote({
      existingOpportunities: opportunities as Opportunity[],
      note: noteWithConfirmedLead,
      now,
    });

    expect(repeated).toEqual([]);
  });

  it('builds a compact follow-up draft from a huddle note without sending it', () => {
    const note = buildChannelHuddleNote({
      actor,
      channelId: 'channel-sales',
      messages,
      now,
      temporalIdPart: 'abc123',
    });
    const draft = buildHuddleFollowUpDraftFromNote(note);

    expect(draft).toEqual({
      body: [
        '本次 Huddle：AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
        '决策：围绕预算委员会准备一页可转述 ROI 材料。',
        '下一步：补充 ROI 决策人反对证据，并标注负责人和截止时间。',
        '来源：channel:channel-sales、message:message-2、message:message-3',
      ].join('\n'),
      sourceRefs: [
        `huddle-note:${note.id}`,
        'channel:channel-sales',
        'message:message-2',
        'message:message-3',
        'message:message-4',
      ],
      title: '跟进草稿：客户 ROI 对齐会',
    });
  });
});
