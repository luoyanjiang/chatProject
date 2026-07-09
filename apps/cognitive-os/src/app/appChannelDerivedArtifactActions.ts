import type {
  CognitiveOsBackendCommandApi,
} from '../domain/backendApi';
import type {
  BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import {
  buildBrdSectionBlockFromSource,
  createChannelCanvasBlockFromDiscussion,
  createChannelCanvasBlockFromMessage,
  createChannelCanvasBlockFromThread,
  createChannelListItemFromMessage,
  createChannelListItemFromThread,
} from '../domain/channelWorkArtifacts';
import type { ProjectBrdSectionKey } from '../domain/projectChannelGovernance';
import type {
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelDiscussion,
  ChannelListItem,
  ChannelMember,
  ChannelMessage,
  ChannelThread,
  ChannelWorkspace,
  Signal,
} from '../domain/types';
import type { ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateChannelDerivedArtifactActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applySnapshotToState: (snapshot: CognitiveOsSnapshot) => void;
  channelActor?: ChannelMember;
  channelCanvasBlocks: ChannelCanvasBlock[];
  channelListItems: ChannelListItem[];
  channelWorkspace: ChannelWorkspace;
  commandApi?: CognitiveOsBackendCommandApi;
  isBackendMode: boolean;
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  selectedChannel: Channel;
  setActiveChannelTab: StateSetter<ChannelWorkspaceTabKey>;
  setChannelCanvasBlocks: StateSetter<ChannelCanvasBlock[]>;
  setChannelCanvases: StateSetter<ChannelCanvas[]>;
  setChannelListItems: StateSetter<ChannelListItem[]>;
  setPendingChannelCanvasFocusCanvasId: (canvasId: string) => void;
  setPendingChannelListFocusItemId: (itemId: string) => void;
  signalRows: Signal[];
}

export function createChannelDerivedArtifactActions({
  addAuditEvent,
  applySnapshotToState,
  channelActor,
  channelCanvasBlocks,
  channelListItems,
  channelWorkspace,
  commandApi,
  isBackendMode,
  persistBackendResourceMutation,
  selectedChannel,
  setActiveChannelTab,
  setChannelCanvasBlocks,
  setChannelCanvases,
  setChannelListItems,
  setPendingChannelCanvasFocusCanvasId,
  setPendingChannelListFocusItemId,
  signalRows,
}: CreateChannelDerivedArtifactActionsOptions) {
  const resolveLinkedSignalIds = (messageId: string) =>
    signalRows
      .filter((signal) => signal.sourceRef.type === 'channel_message' && signal.sourceRef.id === messageId)
      .map((signal) => signal.id);

  const resolveLinkedSignalIdsFromThread = (threadId: string) =>
    signalRows
      .filter((signal) => signal.sourceRef.type === 'channel_thread' && signal.sourceRef.id === threadId)
      .map((signal) => signal.id);

  const resolveValidationCanvas = () =>
    channelWorkspace.canvases.find((candidate) => candidate.purpose === 'idea_validation' && candidate.status === 'active') ??
    channelWorkspace.canvases.find((candidate) => candidate.status === 'active') ??
    channelWorkspace.canvases[0];

  const handleCreateExperimentListItemFromMessage = (message: ChannelMessage, listId?: string) => {
    if (!channelActor) {
      return;
    }

    const targetList =
      channelWorkspace.lists.find((list) => list.id === listId && list.status === 'active') ??
      channelWorkspace.lists.find((list) => list.kind === 'experiment_tracker' && list.status === 'active') ??
      channelWorkspace.lists.find((list) => list.status === 'active');
    if (!targetList) {
      setActiveChannelTab('lists');
      return;
    }

    if (commandApi && isBackendMode) {
      setActiveChannelTab('lists');
      void commandApi
        .createChannelListItemFromMessage(selectedChannel.id, targetList.id, {
          actorId: channelActor.id,
          messageId: message.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setActiveChannelTab('lists');
          setPendingChannelListFocusItemId(response.item.id);
        })
        .catch(() => undefined);
      return;
    }

    const linkedSignalIds = resolveLinkedSignalIds(message.id);
    const linkedIdeaIds = Array.from(
      new Set(targetList.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
    );
    const result = createChannelListItemFromMessage({
      actorId: channelActor.id,
      actorName: channelActor.name,
      existingItems: channelListItems,
      linkedIdeaIds,
      linkedSignalIds,
      list: targetList,
      message,
      now: new Date().toISOString(),
    });

    if (result.created) {
      setChannelListItems((current) =>
        current.some((item) => item.id === result.item.id) ? current : [...current, result.item],
      );
      if (result.auditEvent) {
        addAuditEvent(result.auditEvent, { openPanel: false });
      }
    }

    setPendingChannelListFocusItemId(result.item.id);
    setActiveChannelTab('lists');
  };

  const handleCreateExperimentListItemFromThread = (
    thread: ChannelThread,
    rootMessage: ChannelMessage,
    replies: ChannelMessage[],
    listId?: string,
  ) => {
    if (!channelActor) {
      return;
    }

    const targetList =
      channelWorkspace.lists.find((list) => list.id === listId && list.status === 'active') ??
      channelWorkspace.lists.find((list) => list.kind === 'experiment_tracker' && list.status === 'active') ??
      channelWorkspace.lists.find((list) => list.status === 'active');
    if (!targetList) {
      return;
    }

    const linkedSignalIds = resolveLinkedSignalIdsFromThread(thread.id);
    const linkedIdeaIds = Array.from(
      new Set(targetList.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
    );
    const result = createChannelListItemFromThread({
      actorId: channelActor.id,
      actorName: channelActor.name,
      existingItems: channelListItems,
      linkedIdeaIds,
      linkedSignalIds,
      list: targetList,
      replies,
      rootMessage,
      thread,
      now: new Date().toISOString(),
    });

    if (result.created) {
      setChannelListItems((current) =>
        current.some((item) => item.id === result.item.id) ? current : [...current, result.item],
      );
      persistBackendResourceMutation(
        (api) => api.upsertResource<ChannelListItem>('channel_list_items', result.item, result.item.id),
        {
          operation: 'channel_list_item.create_from_thread',
          resourceId: result.item.id,
          resourceTable: 'channel_list_items',
        },
      );
      if (result.auditEvent) {
        addAuditEvent(result.auditEvent, { openPanel: false });
      }
    }

    setPendingChannelListFocusItemId(result.item.id);
  };

  const handleCreateCanvasBlockFromDiscussion = (discussion: ChannelDiscussion) => {
    if (!channelActor) {
      return;
    }

    const canvas = resolveValidationCanvas();
    if (!canvas) {
      setActiveChannelTab('canvas');
      return;
    }

    if (commandApi && isBackendMode) {
      setActiveChannelTab('canvas');
      void commandApi
        .createChannelCanvasBlockFromDiscussion(selectedChannel.id, canvas.id, {
          actorId: channelActor.id,
          discussionId: discussion.id,
        })
        .then((response) => {
          applySnapshotToState(response.snapshot);
          setActiveChannelTab('canvas');
        })
        .catch(() => undefined);
      return;
    }

    const result = createChannelCanvasBlockFromDiscussion({
      actorId: channelActor.id,
      actorName: channelActor.name,
      canvas,
      discussion,
      existingBlocks: channelCanvasBlocks,
      now: new Date().toISOString(),
    });

    if (result.created) {
      setChannelCanvasBlocks((current) =>
        current.some((block) => block.id === result.block.id) ? current : [...current, result.block],
      );
      if (result.auditEvent) {
        addAuditEvent(result.auditEvent, { openPanel: false });
      }
    }

    setActiveChannelTab('canvas');
  };

  const handleCreateCanvasBlockFromMessage = (message: ChannelMessage, canvasId?: string) => {
    if (!channelActor) {
      return;
    }

    const canvas =
      channelWorkspace.canvases.find((candidate) => candidate.id === canvasId && candidate.status === 'active') ??
      resolveValidationCanvas();
    if (!canvas) {
      setActiveChannelTab('canvas');
      return;
    }

    const linkedSignalIds = resolveLinkedSignalIds(message.id);
    const linkedIdeaIds = Array.from(
      new Set(canvas.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
    );
    const now = new Date().toISOString();
    const result = createChannelCanvasBlockFromMessage({
      actorId: channelActor.id,
      actorName: channelActor.name,
      canvas,
      existingBlocks: channelCanvasBlocks,
      linkedIdeaIds,
      linkedSignalIds,
      message,
      now,
    });
    const nextCanvasSourceRefs = Array.from(new Set([...canvas.sourceRefs, `message:${message.id}`]));

    if (result.created) {
      setChannelCanvasBlocks((current) =>
        current.some((block) => block.id === result.block.id) ? current : [...current, result.block],
      );
      persistBackendResourceMutation(
        (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', result.block, result.block.id),
        {
          operation: 'channel_canvas_block.create_from_message',
          resourceId: result.block.id,
          resourceTable: 'channel_canvas_blocks',
        },
      );
      if (result.auditEvent) {
        addAuditEvent(result.auditEvent, { openPanel: false });
      }
    }

    setChannelCanvases((current) =>
      current.map((item) =>
        item.id === canvas.id
          ? {
              ...item,
              sourceRefs: nextCanvasSourceRefs,
              updatedAt: now,
            }
          : item,
      ),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvas>('channel_canvases', canvas.id, {
        sourceRefs: nextCanvasSourceRefs,
        updatedAt: now,
      }),
      {
        operation: 'channel_canvas.source_refs.add_message',
        resourceId: canvas.id,
        resourceTable: 'channel_canvases',
      },
    );

    setPendingChannelCanvasFocusCanvasId(canvas.id);
    setActiveChannelTab('canvas');
  };

  const handleCreateBrdSectionBlockFromMessage = (
    message: ChannelMessage,
    canvasId: string,
    sectionKey: ProjectBrdSectionKey,
  ) => {
    if (!channelActor) {
      return;
    }

    const canvas = channelWorkspace.canvases.find(
      (candidate) => candidate.id === canvasId && candidate.status === 'active',
    );
    if (!canvas) {
      setActiveChannelTab('canvas');
      return;
    }

    const messageRef = `message:${message.id}`;
    const linkedSignalIds = resolveLinkedSignalIds(message.id);
    const linkedIdeaIds = Array.from(
      new Set(canvas.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
    );
    const now = new Date().toISOString();
    const block = buildBrdSectionBlockFromSource({
      actorId: channelActor.id,
      body: message.content,
      canvas,
      existingBlocks: channelCanvasBlocks,
      linkedIdeaIds,
      linkedSignalIds,
      now,
      sectionKey,
      sourceRef: messageRef,
    });
    const alreadyExists = channelCanvasBlocks.some((candidate) => candidate.id === block.id);
    const nextCanvasSourceRefs = Array.from(new Set([...canvas.sourceRefs, messageRef]));

    if (!alreadyExists) {
      setChannelCanvasBlocks((current) =>
        current.some((candidate) => candidate.id === block.id) ? current : [...current, block],
      );
      persistBackendResourceMutation(
        (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', block, block.id),
        {
          operation: 'channel_canvas_block.create_from_brd_source',
          resourceId: block.id,
          resourceTable: 'channel_canvas_blocks',
        },
      );
      addAuditEvent(
        {
          id: `audit-channel-canvas-block-brd-created-${block.id}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
          action: 'channel_canvas.block_created',
          actor: channelActor.name,
          createdAt: now,
          metadata: {
            canvasId: canvas.id,
            channelId: canvas.channelId,
            messageId: message.id,
            sectionKey,
            sourceRefs: block.sourceRefs,
          },
          summary: `${channelActor.name} 将频道消息写入 BRD「${block.title}」：${canvas.title}`,
          targetId: block.id,
          targetType: 'ChannelCanvasBlock',
        },
        { openPanel: false },
      );
    }

    setChannelCanvases((current) =>
      current.map((item) =>
        item.id === canvas.id
          ? {
              ...item,
              sourceRefs: nextCanvasSourceRefs,
              updatedAt: now,
            }
          : item,
      ),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvas>('channel_canvases', canvas.id, {
        sourceRefs: nextCanvasSourceRefs,
        updatedAt: now,
      }),
      {
        operation: 'channel_canvas.source_refs.add_brd_message',
        resourceId: canvas.id,
        resourceTable: 'channel_canvases',
      },
    );

    setPendingChannelCanvasFocusCanvasId(canvas.id);
    setActiveChannelTab('canvas');
  };

  const handleCreateCanvasBlockFromThread = (
    thread: ChannelThread,
    rootMessage: ChannelMessage,
    replies: ChannelMessage[],
    canvasId?: string,
  ) => {
    if (!channelActor) {
      return;
    }

    const canvas =
      channelWorkspace.canvases.find((candidate) => candidate.id === canvasId && candidate.status === 'active') ??
      resolveValidationCanvas();
    if (!canvas) {
      return;
    }

    const linkedSignalIds = resolveLinkedSignalIdsFromThread(thread.id);
    const linkedIdeaIds = Array.from(
      new Set(canvas.sourceRefs.filter((ref) => ref.startsWith('idea:')).map((ref) => ref.slice('idea:'.length))),
    );
    const now = new Date().toISOString();
    const result = createChannelCanvasBlockFromThread({
      actorId: channelActor.id,
      actorName: channelActor.name,
      canvas,
      existingBlocks: channelCanvasBlocks,
      linkedIdeaIds,
      linkedSignalIds,
      replies,
      rootMessage,
      thread,
      now,
    });
    const nextCanvasSourceRefs = Array.from(
      new Set([
        ...canvas.sourceRefs,
        ...result.block.sourceRefs.filter((ref) => ref.startsWith('thread:') || ref.startsWith('message:')),
      ]),
    );

    if (result.created) {
      setChannelCanvasBlocks((current) =>
        current.some((block) => block.id === result.block.id) ? current : [...current, result.block],
      );
      persistBackendResourceMutation(
        (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', result.block, result.block.id),
        {
          operation: 'channel_canvas_block.create_from_thread',
          resourceId: result.block.id,
          resourceTable: 'channel_canvas_blocks',
        },
      );
      if (result.auditEvent) {
        addAuditEvent(result.auditEvent, { openPanel: false });
      }
    }

    setChannelCanvases((current) =>
      current.map((item) =>
        item.id === canvas.id
          ? {
              ...item,
              sourceRefs: nextCanvasSourceRefs,
              updatedAt: now,
            }
          : item,
      ),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvas>('channel_canvases', canvas.id, {
        sourceRefs: nextCanvasSourceRefs,
        updatedAt: now,
      }),
      {
        operation: 'channel_canvas.source_refs.add_thread',
        resourceId: canvas.id,
        resourceTable: 'channel_canvases',
      },
    );

    setPendingChannelCanvasFocusCanvasId(canvas.id);
  };

  return {
    handleCreateBrdSectionBlockFromMessage,
    handleCreateCanvasBlockFromDiscussion,
    handleCreateCanvasBlockFromMessage,
    handleCreateCanvasBlockFromThread,
    handleCreateExperimentListItemFromMessage,
    handleCreateExperimentListItemFromThread,
  };
}
