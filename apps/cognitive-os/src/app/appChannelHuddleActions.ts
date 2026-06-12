import { createUiTemporalIdPart } from '../components/channelWorkArtifactModel';
import {
  buildChannelHuddleNote,
  buildChannelListItemsFromHuddleNote,
  buildOpportunitiesFromHuddleNote,
} from '../domain/channelHuddleNotes';
import type { CognitiveOsBackendCommandApi } from '../domain/backendApi';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type {
  AuditEvent,
  Channel,
  ChannelHuddleNote,
  ChannelListItem,
  ChannelMember,
  ChannelWorkspace,
  Opportunity,
} from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateChannelHuddleActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState?: (snapshot: CognitiveOsSnapshot) => void;
  channelActor?: ChannelMember;
  channelHuddleNotes: ChannelHuddleNote[];
  channelListItems: ChannelListItem[];
  channelWorkspace: ChannelWorkspace;
  commandApi?: CognitiveOsBackendCommandApi;
  isBackendMode?: boolean;
  opportunityRows: Opportunity[];
  selectedChannel: Channel;
  setChannelHuddleNotes: StateSetter<ChannelHuddleNote[]>;
  setChannelListItems: StateSetter<ChannelListItem[]>;
  setOpportunityRows: StateSetter<Opportunity[]>;
}

export function createChannelHuddleActions({
  addAuditEvent,
  applySnapshotToState,
  channelActor,
  channelHuddleNotes,
  channelListItems,
  channelWorkspace,
  commandApi,
  isBackendMode = false,
  opportunityRows,
  selectedChannel,
  setChannelHuddleNotes,
  setChannelListItems,
  setOpportunityRows,
}: CreateChannelHuddleActionsOptions) {
  const resolveHuddleActor = () => channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');

  const handleCreateHuddleNote = () => {
    const actor = resolveHuddleActor();

    if (!actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const note = buildChannelHuddleNote({
      actor,
      channelId: selectedChannel.id,
      messages: channelWorkspace.messages,
      now,
      temporalIdPart: createUiTemporalIdPart(),
    });

    setChannelHuddleNotes((current) => [note, ...current]);

    if (commandApi && isBackendMode) {
      void commandApi
        .createChannelHuddleNote(selectedChannel.id, {
          actorId: actor.id,
        })
        .then((response) => {
          applySnapshotToState?.(response.snapshot);
        })
        .catch(() => undefined);

      return note.id;
    }

    addAuditEvent(
      {
        id: `audit-huddle-notes-created-${note.id}`,
        action: 'huddle.notes_created',
        actor: actor.name,
        createdAt: now,
        metadata: {
          sourceRefs: note.sourceRefs,
        },
        summary: `${actor.name}生成 Huddle 会议记录：${note.title}`,
        targetId: note.id,
        targetType: 'ChannelHuddleNote',
      },
      { openPanel: false },
    );

    return note.id;
  };

  const handleGenerateHuddleListItems = (noteId: string) => {
    const note = channelHuddleNotes.find((item) => item.id === noteId);
    const list = channelWorkspace.lists.find((candidate) => candidate.status === 'active');
    const actor = resolveHuddleActor();

    if (!note || !list || !actor) {
      return;
    }

    const now = new Date().toISOString();
    const nextItems = buildChannelListItemsFromHuddleNote({
      actor,
      existingItems: channelListItems,
      list,
      note,
      now,
    });

    if (nextItems.length === 0) {
      return;
    }

    setChannelListItems((current) => [...current, ...nextItems]);
    setChannelHuddleNotes((current) =>
      current.map((item) =>
        item.id === note.id
          ? {
              ...item,
              generatedListItemIds: Array.from(new Set([...item.generatedListItemIds, ...nextItems.map((next) => next.id)])),
              updatedAt: now,
            }
          : item,
      ),
    );

    if (commandApi && isBackendMode) {
      void commandApi
        .createChannelListItemsFromHuddleNote(selectedChannel.id, note.id, {
          actorId: actor.id,
        })
        .then((response) => {
          applySnapshotToState?.(response.snapshot);
        })
        .catch(() => undefined);

      return;
    }

    addAuditEvent(
      {
        id: `audit-huddle-list-items-generated-${note.id}`,
        action: 'huddle.list_item_generated',
        actor: actor.name,
        createdAt: now,
        metadata: {
          generatedListItemIds: nextItems.map((item) => item.id),
        },
        summary: `Huddle 会议记录已生成 ${nextItems.length} 个 List 项：${note.title}`,
        targetId: note.id,
        targetType: 'ChannelHuddleNote',
      },
      { openPanel: false },
    );
  };

  const handleGenerateHuddleOpportunityDraft = (noteId: string) => {
    const note = channelHuddleNotes.find((item) => item.id === noteId);
    const actor = resolveHuddleActor();

    if (!note || !actor) {
      return;
    }

    const now = new Date().toISOString();
    const nextOpportunities = buildOpportunitiesFromHuddleNote({
      existingOpportunities: opportunityRows,
      note,
      now,
    });

    if (nextOpportunities.length === 0) {
      return;
    }

    setOpportunityRows((current) => [...nextOpportunities, ...current]);
    setChannelHuddleNotes((current) =>
      current.map((item) =>
        item.id === note.id
          ? {
              ...item,
              generatedOpportunityIds: Array.from(
                new Set([...item.generatedOpportunityIds, ...nextOpportunities.map((opportunity) => opportunity.id)]),
              ),
              updatedAt: now,
            }
          : item,
      ),
    );

    if (commandApi && isBackendMode) {
      void commandApi
        .createChannelOpportunityDraftsFromHuddleNote(selectedChannel.id, note.id, {
          actorId: actor.id,
        })
        .then((response) => {
          applySnapshotToState?.(response.snapshot);
        })
        .catch(() => undefined);

      return;
    }

    addAuditEvent(
      {
        id: `audit-huddle-opportunity-drafts-generated-${note.id}`,
        action: 'huddle.opportunity_draft_created',
        actor: actor.name,
        createdAt: now,
        metadata: {
          generatedOpportunityIds: nextOpportunities.map((opportunity) => opportunity.id),
        },
        summary: `Huddle 会议记录已生成 ${nextOpportunities.length} 个机会草稿：${note.title}`,
        targetId: note.id,
        targetType: 'ChannelHuddleNote',
      },
      { openPanel: false },
    );
  };

  return {
    handleCreateHuddleNote,
    handleGenerateHuddleListItems,
    handleGenerateHuddleOpportunityDraft,
  };
}
