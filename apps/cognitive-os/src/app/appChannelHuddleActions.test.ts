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
});
