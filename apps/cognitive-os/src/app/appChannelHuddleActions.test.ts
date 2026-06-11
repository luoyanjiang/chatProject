import { describe, expect, it, vi } from 'vitest';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import { createInitialCognitiveOsSnapshot } from '../domain/mockApi';
import { buildChannelWorkspace } from '../domain/selectors';
import type { AuditEvent, ChannelHuddleNote, ChannelListItem, Opportunity } from '../domain/types';
import { createChannelHuddleActions } from './appChannelHuddleActions';

describe('app channel huddle actions', () => {
  it('optimistically creates huddle notes and persists them through the backend in backend mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T16:00:00.000Z');
    const selectedChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales')!;
    const channelActor = snapshot.channelMembers.find(
      (member) => member.id === 'member-sales-owner' && member.channelId === selectedChannel.id,
    )!;
    const channelWorkspace = buildChannelWorkspace(
      selectedChannel,
      snapshot.channelMembers,
      snapshot.channelMessages,
      snapshot.topics,
      snapshot.cognitiveDiffs,
      snapshot.actions,
      snapshot.channelThreads,
      snapshot.channelDiscussions,
      snapshot.channelPinnedItems,
      snapshot.channelCanvases,
      snapshot.channelCanvasBlocks,
      snapshot.channelLists,
      snapshot.channelListItems,
      snapshot.channelHuddleNotes,
    );
    const backendNote: ChannelHuddleNote = {
      id: 'huddle-note-channel-sales-backend',
      actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。'],
      agenda: ['明确 ROI 材料的目标听众和审批阻塞点。'],
      attendeeNames: [channelActor.name, '客户成功', '通用 AI'],
      channelId: selectedChannel.id,
      createdAt: '2026-05-25T16:00:00.000Z',
      createdBy: channelActor.id,
      decisions: ['围绕预算委员会准备一页可转述 ROI 材料。'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      opportunityLeads: [],
      risks: ['预算委员会可能需要行业同类案例。'],
      sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
      status: 'ready',
      summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
      title: '客户 ROI 对齐会',
      todos: ['补充 ROI 决策人反对证据'],
      updatedAt: '2026-05-25T16:00:00.000Z',
    };
    const backendSnapshot = {
      ...snapshot,
      channelHuddleNotes: [backendNote],
    };
    let channelHuddleNotes = snapshot.channelHuddleNotes;
    const addAuditEvent = vi.fn();
    const applySnapshotToState = vi.fn();
    const createChannelHuddleNote = vi.fn(async () => ({
      auditEvent: {
        action: 'huddle.notes_created',
        actor: channelActor.name,
        createdAt: backendNote.createdAt,
        id: 'audit-huddle-note-created',
        metadata: {
          sourceRefs: backendNote.sourceRefs,
        },
        summary: '生成 Huddle 会议记录',
        targetId: backendNote.id,
        targetType: 'ChannelHuddleNote',
      } as AuditEvent,
      note: backendNote,
      snapshot: backendSnapshot,
    }));

    const actions = createChannelHuddleActions({
      addAuditEvent,
      applySnapshotToState,
      channelActor,
      channelHuddleNotes,
      channelListItems: snapshot.channelListItems,
      channelWorkspace,
      commandApi: { createChannelHuddleNote } as unknown as CognitiveOsBackendCommandApi,
      isBackendMode: true,
      opportunityRows: snapshot.opportunities,
      selectedChannel,
      setChannelHuddleNotes: (
        value: ChannelHuddleNote[] | ((current: ChannelHuddleNote[]) => ChannelHuddleNote[]),
      ) => {
        channelHuddleNotes = typeof value === 'function' ? value(channelHuddleNotes) : value;
      },
      setChannelListItems: vi.fn<(value: ChannelListItem[] | ((current: ChannelListItem[]) => ChannelListItem[])) => void>(),
      setOpportunityRows: vi.fn<(value: Opportunity[] | ((current: Opportunity[]) => Opportunity[])) => void>(),
    });

    const localNoteId = actions.handleCreateHuddleNote();

    expect(localNoteId).toMatch(/^huddle-note-channel-sales-/);
    expect(channelHuddleNotes[0]).toMatchObject({
      channelId: selectedChannel.id,
      createdBy: channelActor.id,
      status: 'ready',
    });
    expect(addAuditEvent).not.toHaveBeenCalled();
    expect(createChannelHuddleNote).toHaveBeenCalledWith(selectedChannel.id, {
      actorId: channelActor.id,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(applySnapshotToState).toHaveBeenCalledWith(backendSnapshot);
  });

  it('optimistically creates list items from huddle notes and persists them through the backend in backend mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T16:10:00.000Z');
    const selectedChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales')!;
    const channelActor = snapshot.channelMembers.find(
      (member) => member.id === 'member-sales-owner' && member.channelId === selectedChannel.id,
    )!;
    const note: ChannelHuddleNote = {
      id: 'huddle-note-channel-sales-backend',
      actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。'],
      agenda: ['明确 ROI 材料的目标听众和审批阻塞点。'],
      attendeeNames: [channelActor.name, '客户成功', '通用 AI'],
      channelId: selectedChannel.id,
      createdAt: '2026-05-25T16:00:00.000Z',
      createdBy: channelActor.id,
      decisions: ['围绕预算委员会准备一页可转述 ROI 材料。'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      opportunityLeads: [],
      risks: ['预算委员会可能需要行业同类案例。'],
      sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
      status: 'ready',
      summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
      title: '客户 ROI 对齐会',
      todos: ['补充 ROI 决策人反对证据'],
      updatedAt: '2026-05-25T16:00:00.000Z',
    };
    const channelWorkspace = buildChannelWorkspace(
      selectedChannel,
      snapshot.channelMembers,
      snapshot.channelMessages,
      snapshot.topics,
      snapshot.cognitiveDiffs,
      snapshot.actions,
      snapshot.channelThreads,
      snapshot.channelDiscussions,
      snapshot.channelPinnedItems,
      snapshot.channelCanvases,
      snapshot.channelCanvasBlocks,
      snapshot.channelLists,
      snapshot.channelListItems,
      [note],
    );
    const list = channelWorkspace.lists.find((candidate) => candidate.status === 'active')!;
    const backendItem: ChannelListItem = {
      id: 'list-item-from-huddle-note',
      channelId: selectedChannel.id,
      createdAt: '2026-05-25T16:10:00.000Z',
      createdBy: channelActor.id,
      fieldValues: {
        owner: channelActor.id,
        status: 'planned',
      },
      linkedIdeaIds: [],
      linkedSignalIds: [],
      listId: list.id,
      order: snapshot.channelListItems.length + 1,
      sourceRefs: [`channel:${selectedChannel.id}`, `list:${list.id}`, `huddle-note:${note.id}`],
      status: 'open',
      title: '补充 ROI 决策人反对证据，并标注负责人和截止时间。',
      updatedAt: '2026-05-25T16:10:00.000Z',
    };
    const backendNote = {
      ...note,
      generatedListItemIds: [backendItem.id],
      updatedAt: backendItem.updatedAt,
    };
    const backendSnapshot = {
      ...snapshot,
      channelHuddleNotes: [backendNote],
      channelListItems: [...snapshot.channelListItems, backendItem],
    };
    let channelHuddleNotes = [note];
    let channelListItems = snapshot.channelListItems;
    const addAuditEvent = vi.fn();
    const applySnapshotToState = vi.fn();
    const createChannelListItemsFromHuddleNote = vi.fn(async () => ({
      auditEvent: {
        action: 'huddle.list_item_generated',
        actor: channelActor.name,
        createdAt: backendItem.createdAt,
        id: 'audit-huddle-list-items',
        metadata: {
          generatedListItemIds: [backendItem.id],
        },
        summary: 'Huddle 会议记录已生成 1 个 List 项',
        targetId: note.id,
        targetType: 'ChannelHuddleNote',
      } as AuditEvent,
      items: [backendItem],
      note: backendNote,
      snapshot: backendSnapshot,
    }));

    const actions = createChannelHuddleActions({
      addAuditEvent,
      applySnapshotToState,
      channelActor,
      channelHuddleNotes,
      channelListItems,
      channelWorkspace,
      commandApi: { createChannelListItemsFromHuddleNote } as unknown as CognitiveOsBackendCommandApi,
      isBackendMode: true,
      opportunityRows: snapshot.opportunities,
      selectedChannel,
      setChannelHuddleNotes: (
        value: ChannelHuddleNote[] | ((current: ChannelHuddleNote[]) => ChannelHuddleNote[]),
      ) => {
        channelHuddleNotes = typeof value === 'function' ? value(channelHuddleNotes) : value;
      },
      setChannelListItems: (value: ChannelListItem[] | ((current: ChannelListItem[]) => ChannelListItem[])) => {
        channelListItems = typeof value === 'function' ? value(channelListItems) : value;
      },
      setOpportunityRows: vi.fn<(value: Opportunity[] | ((current: Opportunity[]) => Opportunity[])) => void>(),
    });

    actions.handleGenerateHuddleListItems(note.id);

    const optimisticItem = channelListItems.find((item) => item.sourceRefs.includes(`huddle-note:${note.id}`));
    expect(optimisticItem).toMatchObject({
      channelId: selectedChannel.id,
      listId: list.id,
      title: '补充 ROI 决策人反对证据，并标注负责人和截止时间。',
    });
    expect(channelHuddleNotes[0].generatedListItemIds).toContain(optimisticItem?.id);
    expect(addAuditEvent).not.toHaveBeenCalled();
    expect(createChannelListItemsFromHuddleNote).toHaveBeenCalledWith(selectedChannel.id, note.id, {
      actorId: channelActor.id,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(applySnapshotToState).toHaveBeenCalledWith(backendSnapshot);
  });

  it('optimistically creates opportunity drafts from huddle notes and persists them through the backend in backend mode', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T16:20:00.000Z');
    const selectedChannel = snapshot.channels.find((channel) => channel.id === 'channel-sales')!;
    const channelActor = snapshot.channelMembers.find(
      (member) => member.id === 'member-sales-owner' && member.channelId === selectedChannel.id,
    )!;
    const note: ChannelHuddleNote = {
      id: 'huddle-note-channel-sales-backend',
      actionRecommendations: ['补充 ROI 决策人反对证据，并标注负责人和截止时间。'],
      agenda: ['明确 ROI 材料的目标听众和审批阻塞点。'],
      attendeeNames: [channelActor.name, '客户成功', '通用 AI'],
      channelId: selectedChannel.id,
      createdAt: '2026-05-25T16:00:00.000Z',
      createdBy: channelActor.id,
      decisions: ['围绕预算委员会准备一页可转述 ROI 材料。'],
      generatedListItemIds: [],
      generatedOpportunityIds: [],
      opportunityLeads: ['预算委员会行业案例机会'],
      risks: ['预算委员会可能需要行业同类案例。'],
      sourceRefs: ['channel:channel-sales', 'message:message-sales-1'],
      status: 'ready',
      summary: 'AI 总结：本次 Huddle 聚焦 ROI 材料口径、预算委员会审批阻塞点和后续证据补齐。',
      title: '客户 ROI 对齐会',
      todos: ['补充 ROI 决策人反对证据'],
      updatedAt: '2026-05-25T16:00:00.000Z',
    };
    const channelWorkspace = buildChannelWorkspace(
      selectedChannel,
      snapshot.channelMembers,
      snapshot.channelMessages,
      snapshot.topics,
      snapshot.cognitiveDiffs,
      snapshot.actions,
      snapshot.channelThreads,
      snapshot.channelDiscussions,
      snapshot.channelPinnedItems,
      snapshot.channelCanvases,
      snapshot.channelCanvasBlocks,
      snapshot.channelLists,
      snapshot.channelListItems,
      [note],
    );
    const backendOpportunity: Opportunity = {
      id: 'opp-from-huddle-note',
      businessImpact: 68,
      channelIds: [selectedChannel.id],
      createdAt: '2026-05-25T16:20:00.000Z',
      evidenceRefs: [`huddle-note:${note.id}`],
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
          parentId: selectedChannel.id,
          type: 'manual',
        },
      ],
      status: 'emerging',
      summary: `来自 Huddle 会议记录《${note.title}》的机会线索，需要补充客户样本、ROI 证据和可验证假设。`,
      title: '预算委员会行业案例机会',
      updatedAt: '2026-05-25T16:20:00.000Z',
    };
    const backendNote = {
      ...note,
      generatedOpportunityIds: [backendOpportunity.id],
      updatedAt: backendOpportunity.updatedAt,
    };
    const backendSnapshot = {
      ...snapshot,
      channelHuddleNotes: [backendNote],
      opportunities: [backendOpportunity, ...snapshot.opportunities],
    };
    let channelHuddleNotes = [note];
    let opportunityRows = snapshot.opportunities;
    const addAuditEvent = vi.fn();
    const applySnapshotToState = vi.fn();
    const createChannelOpportunityDraftsFromHuddleNote = vi.fn(async () => ({
      auditEvent: {
        action: 'huddle.opportunity_draft_created',
        actor: channelActor.name,
        createdAt: backendOpportunity.createdAt,
        id: 'audit-huddle-opportunities',
        metadata: {
          generatedOpportunityIds: [backendOpportunity.id],
        },
        summary: 'Huddle 会议记录已生成 1 个机会草稿',
        targetId: note.id,
        targetType: 'ChannelHuddleNote',
      } as AuditEvent,
      note: backendNote,
      opportunities: [backendOpportunity],
      snapshot: backendSnapshot,
    }));

    const actions = createChannelHuddleActions({
      addAuditEvent,
      applySnapshotToState,
      channelActor,
      channelHuddleNotes,
      channelListItems: snapshot.channelListItems,
      channelWorkspace,
      commandApi: { createChannelOpportunityDraftsFromHuddleNote } as unknown as CognitiveOsBackendCommandApi,
      isBackendMode: true,
      opportunityRows,
      selectedChannel,
      setChannelHuddleNotes: (
        value: ChannelHuddleNote[] | ((current: ChannelHuddleNote[]) => ChannelHuddleNote[]),
      ) => {
        channelHuddleNotes = typeof value === 'function' ? value(channelHuddleNotes) : value;
      },
      setChannelListItems: vi.fn<(value: ChannelListItem[] | ((current: ChannelListItem[]) => ChannelListItem[])) => void>(),
      setOpportunityRows: (value: Opportunity[] | ((current: Opportunity[]) => Opportunity[])) => {
        opportunityRows = typeof value === 'function' ? value(opportunityRows) : value;
      },
    });

    actions.handleGenerateHuddleOpportunityDraft(note.id);

    const optimisticOpportunity = opportunityRows.find((opportunity) =>
      opportunity.evidenceRefs.includes(`huddle-note:${note.id}`),
    );
    expect(optimisticOpportunity).toMatchObject({
      channelIds: [selectedChannel.id],
      status: 'emerging',
      title: '预算委员会行业案例机会',
    });
    expect(channelHuddleNotes[0].generatedOpportunityIds).toContain(optimisticOpportunity?.id);
    expect(addAuditEvent).not.toHaveBeenCalled();
    expect(createChannelOpportunityDraftsFromHuddleNote).toHaveBeenCalledWith(selectedChannel.id, note.id, {
      actorId: channelActor.id,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(applySnapshotToState).toHaveBeenCalledWith(backendSnapshot);
  });
});
