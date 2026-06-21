import type {
  ChannelHuddleNote,
  ChannelList,
  ChannelListItem,
  ChannelMessage,
  Opportunity,
} from './types';

export interface ChannelHuddleActor {
  id: string;
  name: string;
}

export interface BuildChannelHuddleNoteInput {
  actor: ChannelHuddleActor;
  channelId: string;
  messages: ChannelMessage[];
  now: string;
  temporalIdPart: number | string;
}

export interface BuildChannelListItemsFromHuddleNoteInput {
  actor: ChannelHuddleActor;
  existingItems: ChannelListItem[];
  list: ChannelList;
  note: ChannelHuddleNote;
  now: string;
}

export interface BuildOpportunitiesFromHuddleNoteInput {
  existingOpportunities: Opportunity[];
  note: ChannelHuddleNote;
  now: string;
}

export interface HuddleFollowUpDraft {
  body: string;
  sourceRefs: string[];
  title: string;
}

const normalizeHuddleIdPart = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '-');

const nextOrder = (orders: number[], offset: number) => Math.max(0, ...orders) + offset;

export function buildChannelHuddleNote({
  actor,
  channelId,
  messages,
  now,
  temporalIdPart,
}: BuildChannelHuddleNoteInput): ChannelHuddleNote {
  return {
    id: `huddle-note-${channelId}-${normalizeHuddleIdPart(now)}-${temporalIdPart}`,
    agenda: ['明确 ROI 材料的目标听众和审批阻塞点。'],
    actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。'],
    attendeeNames: [actor.name, '客户成功', '通用 AI'],
    channelId,
    createdAt: now,
    createdBy: actor.id,
    decisions: ['围绕预算委员会准备一页可转述 ROI 材料。'],
    generatedListItemIds: [],
    generatedOpportunityIds: [],
    opportunityLeads: [],
    risks: ['预算委员会可能需要行业同类案例。'],
    sourceRefs: [
      `channel:${channelId}`,
      ...messages.slice(-3).map((message) => `message:${message.id}`),
    ],
    status: 'ready',
    summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
    title: '客户 ROI 对齐会',
    todos: ['补充 ROI 决策人反对证据'],
    updatedAt: now,
  };
}

export function buildChannelListItemsFromHuddleNote({
  actor,
  existingItems,
  list,
  note,
  now,
}: BuildChannelListItemsFromHuddleNoteInput): ChannelListItem[] {
  const huddleSourceRef = `huddle-note:${note.id}`;
  const existingOrders = existingItems
    .filter((candidate) => candidate.listId === list.id)
    .map((candidate) => candidate.order);
  const actionItems = note.actionRecommendations.length > 0 ? note.actionRecommendations : note.todos;

  return actionItems
    .filter(
      (actionItem) =>
        !existingItems.some(
          (item) => item.title === actionItem && item.sourceRefs.includes(huddleSourceRef),
        ),
    )
    .map((actionItem, index) => {
      const fieldValues = Object.fromEntries(
        list.fields.map((field) => {
          if (field.id === 'owner') {
            return [field.id, actor.id];
          }

          if (field.id === 'status') {
            return [field.id, field.options?.[0] ?? 'planned'];
          }

          return [field.id, field.required ? actionItem : null];
        }),
      ) as ChannelListItem['fieldValues'];

      return {
        id: `list-item-${list.id}-${note.id}-${index + 1}`,
        channelId: list.channelId,
        createdAt: now,
        createdBy: actor.id,
        fieldValues,
        linkedIdeaIds: [],
        linkedSignalIds: [],
        listId: list.id,
        order: nextOrder(existingOrders, index + 1),
        sourceRefs: [`channel:${list.channelId}`, `list:${list.id}`, huddleSourceRef],
        status: 'open',
        title: actionItem,
        updatedAt: now,
      };
    });
}

export function buildOpportunitiesFromHuddleNote({
  existingOpportunities,
  note,
  now,
}: BuildOpportunitiesFromHuddleNoteInput): Opportunity[] {
  const huddleSourceRef = `huddle-note:${note.id}`;

  return note.opportunityLeads
    .filter(
      (lead) =>
        !existingOpportunities.some(
          (opportunity) =>
            opportunity.title === lead && opportunity.evidenceRefs.includes(huddleSourceRef),
        ),
    )
    .map((lead, index) => ({
      id: `opp-${note.id}-${index + 1}`,
      businessImpact: 68,
      channelIds: [note.channelId],
      createdAt: now,
      evidenceRefs: [huddleSourceRef],
      evidenceStrength: 0.62,
      heatScore: 64,
      hypothesisIds: [],
      knowledgeInteractionIds: [],
      knowledgeSupport: 0.4,
      ontologyRefs: [],
      relatedIdeaIds: [],
      riskLevel: 'L1',
      signalIds: [],
      sourceRefs: [
        {
          id: note.id,
          label: note.title,
          occurredAt: note.createdAt,
          parentId: note.channelId,
          type: 'manual',
        },
      ],
      status: 'emerging',
      summary: `来自 Huddle 会议记录《${note.title}》的机会线索，需要补充客户样本、ROI 证据和可验证假设。`,
      title: lead,
      updatedAt: now,
    }));
}

export function buildHuddleFollowUpDraftFromNote(note: ChannelHuddleNote): HuddleFollowUpDraft {
  const nextStep = note.actionRecommendations[0] ?? note.todos[0];
  const sourcePreviewRefs = note.sourceRefs.slice(0, 3);
  const bodyLines = [
    `本次 Huddle：${note.summary}`,
    note.decisions[0] ? `决策：${note.decisions[0]}` : undefined,
    nextStep ? `下一步：${nextStep}` : undefined,
    sourcePreviewRefs.length > 0 ? `来源：${sourcePreviewRefs.join('、')}` : undefined,
  ].filter((line): line is string => Boolean(line));

  return {
    body: bodyLines.join('\n'),
    sourceRefs: Array.from(new Set([`huddle-note:${note.id}`, ...note.sourceRefs])),
    title: `跟进草稿：${note.title}`,
  };
}
