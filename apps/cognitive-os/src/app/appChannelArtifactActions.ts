import type { Dispatch, SetStateAction } from 'react';
import {
  type ChannelCanvasActionPacketDecisionPayload,
  type ChannelCanvasAgentDraftAppliedPayload,
  type ChannelCanvasBlockPatch,
  type ChannelCanvasExportedPayload,
  type ChannelCanvasPatch,
  type ChannelListCreateOptions,
  type ChannelListItemPatch,
  type ChannelListPatch,
} from '../components/ChannelWorkArtifacts';
import {
  channelCanvasDefaultBlockTitleByKind,
  createUiTemporalIdPart,
  formatChannelDocumentTitle,
} from '../components/channelWorkArtifactModel';
import type {
  BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import {
  isChannelCanvasFavoritedBy,
  toggleChannelCanvasFavorite,
} from '../domain/channelCanvasFavorites';
import {
  recordChannelCanvasRecentVisit,
} from '../domain/channelCanvasRecents';
import {
  applyChannelDefaultCanvasSelection,
  isChannelDefaultCanvas,
} from '../domain/channelDefaultCanvas';
import {
  createChannelCanvasFromTemplate,
  type ChannelCanvasTemplateId,
} from '../domain/channelCanvasTemplates';
import {
  buildChannelPinnedItem,
  upsertChannelPinnedItem,
} from '../domain/channelPins';
import {
  applyChannelListFieldChangeSet,
  copyChannelCanvas,
  createManualChannelCanvas,
  createManualChannelCanvasBlock,
  createManualChannelList,
  createManualChannelListItem,
  resolveChannelListFieldChangeSet,
} from '../domain/channelWorkArtifacts';
import type {
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  ChannelPinnedItem,
  ChannelWorkspace,
} from '../domain/types';
import type { ChannelWorkspaceTabKey } from '../domain/workspaceNavigation';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

interface CreateChannelArtifactActionsOptions {
  addAuditEvent?: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  channelActor?: ChannelMember;
  channelCanvasBlocks: ChannelCanvasBlock[];
  channelListItems: ChannelListItem[];
  channelLists: ChannelList[];
  channelPinnedItems: ChannelPinnedItem[];
  channelWorkspace: ChannelWorkspace;
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  selectedChannel: Channel;
  setActiveChannelTab: Dispatch<SetStateAction<ChannelWorkspaceTabKey>>;
  setChannelCanvasBlocks: Dispatch<SetStateAction<ChannelCanvasBlock[]>>;
  setChannelCanvases: Dispatch<SetStateAction<ChannelCanvas[]>>;
  setChannelListItems: Dispatch<SetStateAction<ChannelListItem[]>>;
  setChannelLists: Dispatch<SetStateAction<ChannelList[]>>;
  setChannelPinnedItems: Dispatch<SetStateAction<ChannelPinnedItem[]>>;
}

export function createChannelArtifactActions({
  addAuditEvent,
  channelActor,
  channelCanvasBlocks,
  channelListItems,
  channelLists,
  channelPinnedItems,
  channelWorkspace,
  persistBackendResourceMutation,
  selectedChannel,
  setActiveChannelTab,
  setChannelCanvasBlocks,
  setChannelCanvases,
  setChannelListItems,
  setChannelLists,
  setChannelPinnedItems,
}: CreateChannelArtifactActionsOptions) {
  const resolveHumanActor = () => channelActor ?? channelWorkspace.participants.find((member) => member.kind === 'human');

  const handleCreateChannelList = (options?: ChannelListCreateOptions) => {
    const actor = resolveHumanActor();
    if (!actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const list = createManualChannelList({
      actorId: actor.id,
      channelId: selectedChannel.id,
      now,
    });

    setChannelLists((current) => [...current, list]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelList>('channel_lists', list, list.id),
      {
        operation: 'channel_list.create',
        resourceId: list.id,
        resourceTable: 'channel_lists',
      },
    );
    if (!options?.preserveActiveTab) {
      setActiveChannelTab('lists');
    }

    return list.id;
  };

  const handleCreateChannelListItem = (listId: string, options?: { preserveActiveTab?: boolean }) => {
    const list = channelWorkspace.lists.find((candidate) => candidate.id === listId);
    const actor = resolveHumanActor();
    if (!list || !actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const item = createManualChannelListItem({
      actorId: actor.id,
      existingItems: channelListItems,
      list,
      now,
    });

    setChannelListItems((current) => [...current, item]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelListItem>('channel_list_items', item, item.id),
      {
        operation: 'channel_list_item.create',
        resourceId: item.id,
        resourceTable: 'channel_list_items',
      },
    );
    if (!options?.preserveActiveTab) {
      setActiveChannelTab('lists');
    }

    return item.id;
  };

  const handleUpdateChannelListItem = (itemId: string, patch: ChannelListItemPatch) => {
    const now = new Date().toISOString();
    const currentItem = channelListItems.find((item) => item.id === itemId);
    const persistedPatch: Partial<ChannelListItem> = {
      ...('comments' in patch ? { comments: patch.comments ?? [] } : {}),
      ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
      ...('status' in patch && patch.status ? { status: patch.status } : {}),
      ...('title' in patch ? { title: patch.title ?? '' } : {}),
      ...(patch.fieldValues ? { fieldValues: { ...(currentItem?.fieldValues ?? {}), ...patch.fieldValues } } : {}),
      updatedAt: now,
    };

    setChannelListItems((current) =>
      current.map((item) => {
        if (item.id !== itemId) {
          return item;
        }

        return {
          ...item,
          ...('comments' in patch ? { comments: patch.comments ?? [] } : {}),
          ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
          ...('status' in patch && patch.status ? { status: patch.status } : {}),
          ...('title' in patch ? { title: patch.title ?? '' } : {}),
          fieldValues: patch.fieldValues ? { ...item.fieldValues, ...patch.fieldValues } : item.fieldValues,
          updatedAt: now,
        };
      }),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelListItem>('channel_list_items', itemId, persistedPatch),
      {
        operation: 'channel_list_item.update',
        resourceId: itemId,
        resourceTable: 'channel_list_items',
      },
    );
  };

  const handleDeleteChannelListItem = (itemId: string) => {
    setChannelListItems((current) => current.filter((item) => item.id !== itemId));
    persistBackendResourceMutation(
      (api) => api.deleteResource<ChannelListItem>('channel_list_items', itemId),
      {
        operation: 'channel_list_item.delete',
        resourceId: itemId,
        resourceTable: 'channel_list_items',
      },
    );
  };

  const handleUpdateChannelList = (listId: string, patch: ChannelListPatch) => {
    const now = new Date().toISOString();
    const actor = resolveHumanActor();
    const currentList = channelLists.find((list) => list.id === listId);
    const nextFields = patch.fields ?? currentList?.fields ?? [];
    const persistedPatch: Partial<ChannelList> = {
      ...('activeViewId' in patch ? { activeViewId: patch.activeViewId } : {}),
      ...('directoryPath' in patch ? { directoryPath: patch.directoryPath ?? [] } : {}),
      fields: nextFields,
      ...('permissions' in patch ? { permissions: patch.permissions } : {}),
      ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
      ...('title' in patch ? { title: patch.title ?? '' } : {}),
      ...('views' in patch ? { views: patch.views ?? [] } : {}),
      updatedBy: patch.updatedBy ?? actor?.id ?? currentList?.updatedBy ?? currentList?.createdBy,
      updatedAt: now,
    };
    const fieldChangeSet = resolveChannelListFieldChangeSet({
      enabled: Boolean(patch.fields),
      nextFields,
      previousFields: currentList?.fields ?? [],
    });

    setChannelLists((current) =>
      current.map((list) => {
        if (list.id !== listId) {
          return list;
        }

        return {
          ...list,
          ...('activeViewId' in patch ? { activeViewId: patch.activeViewId } : {}),
          ...('directoryPath' in patch ? { directoryPath: patch.directoryPath ?? [] } : {}),
          fields: nextFields,
          ...('permissions' in patch ? { permissions: patch.permissions } : {}),
          ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
          ...('title' in patch ? { title: patch.title ?? '' } : {}),
          ...('views' in patch ? { views: patch.views ?? [] } : {}),
          updatedBy: patch.updatedBy ?? actor?.id ?? list.updatedBy ?? list.createdBy,
          updatedAt: now,
        };
      }),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelList>('channel_lists', listId, persistedPatch),
      {
        operation: 'channel_list.update',
        resourceId: listId,
        resourceTable: 'channel_lists',
      },
    );

    if (fieldChangeSet.addedFieldIds.length > 0 || fieldChangeSet.removedFieldIds.length > 0) {
      const affectedItems = applyChannelListFieldChangeSet({
        changeSet: fieldChangeSet,
        items: channelListItems,
        listId,
        now,
      });
      const affectedItemById = new Map(affectedItems.map((item) => [item.id, item]));
      setChannelListItems((current) => current.map((item) => affectedItemById.get(item.id) ?? item));
      for (const item of affectedItems) {
        persistBackendResourceMutation(
          (api) => api.patchResource<ChannelListItem>('channel_list_items', item.id, {
            fieldValues: item.fieldValues,
            updatedAt: item.updatedAt,
          }),
          {
            operation: 'channel_list_item.update_fields',
            resourceId: item.id,
            resourceTable: 'channel_list_items',
          },
        );
      }
    }
  };

  const handleCreateChannelCanvas = () => {
    const actor = resolveHumanActor();
    if (!actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const { canvas, firstBlock } = createManualChannelCanvas({
      actorId: actor.id,
      channelId: selectedChannel.id,
      now,
    });

    setChannelCanvases((current) => [...current, canvas]);
    setChannelCanvasBlocks((current) => [...current, firstBlock]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvas>('channel_canvases', canvas, canvas.id),
      {
        operation: 'channel_canvas.create',
        resourceId: canvas.id,
        resourceTable: 'channel_canvases',
      },
    );
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', firstBlock, firstBlock.id),
      {
        operation: 'channel_canvas_block.create',
        resourceId: firstBlock.id,
        resourceTable: 'channel_canvas_blocks',
      },
    );
    setActiveChannelTab('canvas');

    return canvas.id;
  };

  const handleCreateChannelCanvasFromTemplate = (templateId: ChannelCanvasTemplateId) => {
    const actor = resolveHumanActor();
    if (!actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const creation = createChannelCanvasFromTemplate({
      actorId: actor.id,
      channelId: selectedChannel.id,
      now,
      templateId,
    });
    if (!creation) {
      return undefined;
    }

    setChannelCanvases((current) => [...current, creation.canvas]);
    setChannelCanvasBlocks((current) => [...current, ...creation.blocks]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvas>('channel_canvases', creation.canvas, creation.canvas.id),
      {
        operation: 'channel_canvas.template_create',
        resourceId: creation.canvas.id,
        resourceTable: 'channel_canvases',
      },
    );
    for (const block of creation.blocks) {
      persistBackendResourceMutation(
        (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', block, block.id),
        {
          operation: 'channel_canvas_block.template_create',
          resourceId: block.id,
          resourceTable: 'channel_canvas_blocks',
        },
      );
    }
    setActiveChannelTab('canvas');

    return creation.canvas.id;
  };

  const handleCopyChannelCanvas = (canvasId: string) => {
    const sourceCanvas = channelWorkspace.canvases.find((candidate) => candidate.id === canvasId);
    const actor = resolveHumanActor();
    if (!sourceCanvas || !actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const { canvas: copiedCanvas, blocks: copiedBlocks } = copyChannelCanvas({
      actorId: actor.id,
      blocks: channelCanvasBlocks,
      channelId: selectedChannel.id,
      formatTitle: formatChannelDocumentTitle,
      now,
      sourceCanvas,
    });

    setChannelCanvases((current) => [...current, copiedCanvas]);
    setChannelCanvasBlocks((current) => [...current, ...copiedBlocks]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvas>('channel_canvases', copiedCanvas, copiedCanvas.id),
      {
        operation: 'channel_canvas.copy',
        resourceId: copiedCanvas.id,
        resourceTable: 'channel_canvases',
      },
    );
    for (const block of copiedBlocks) {
      persistBackendResourceMutation(
        (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', block, block.id),
        {
          operation: 'channel_canvas_block.copy',
          resourceId: block.id,
          resourceTable: 'channel_canvas_blocks',
        },
      );
    }
    setActiveChannelTab('canvas');

    return copiedCanvas.id;
  };

  const handleDeleteChannelCanvas = (canvasId: string) => {
    const deletedBlockIds = channelCanvasBlocks.filter((block) => block.canvasId === canvasId).map((block) => block.id);
    setChannelCanvases((current) => current.filter((canvas) => canvas.id !== canvasId));
    setChannelCanvasBlocks((current) => current.filter((block) => block.canvasId !== canvasId));
    for (const blockId of deletedBlockIds) {
      persistBackendResourceMutation(
        (api) => api.deleteResource<ChannelCanvasBlock>('channel_canvas_blocks', blockId),
        {
          operation: 'channel_canvas_block.delete',
          resourceId: blockId,
          resourceTable: 'channel_canvas_blocks',
        },
      );
    }
    persistBackendResourceMutation(
      (api) => api.deleteResource<ChannelCanvas>('channel_canvases', canvasId),
      {
        operation: 'channel_canvas.delete',
        resourceId: canvasId,
        resourceTable: 'channel_canvases',
      },
    );
  };

  const handleToggleChannelCanvasPin = (canvasId: string) => {
    const canvas = channelWorkspace.canvases.find((candidate) => candidate.id === canvasId);
    const actor = resolveHumanActor();
    if (!canvas || !actor) {
      return undefined;
    }

    const sourceRef = `canvas:${canvas.id}`;
    const existingPinnedItem = channelPinnedItems.find(
      (item) => item.channelId === canvas.channelId && item.sourceRef === sourceRef,
    );

    if (existingPinnedItem) {
      setChannelPinnedItems((current) => current.filter((item) => item.id !== existingPinnedItem.id));
      persistBackendResourceMutation(
        (api) => api.deleteResource<ChannelPinnedItem>('channel_pinned_items', existingPinnedItem.id),
        {
          operation: 'channel_canvas.unpin',
          resourceId: existingPinnedItem.id,
          resourceTable: 'channel_pinned_items',
        },
      );
      return 'unpinned';
    }

    const pinnedItem = buildChannelPinnedItem({
      channelId: canvas.channelId,
      kind: 'canvas',
      label: formatChannelDocumentTitle(canvas.title),
      pinnedAt: new Date().toISOString(),
      pinnedBy: actor.id,
      sourceRef,
    });

    setChannelPinnedItems((current) => upsertChannelPinnedItem(current, pinnedItem));
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelPinnedItem>('channel_pinned_items', pinnedItem, pinnedItem.id),
      {
        operation: 'channel_canvas.pin',
        resourceId: pinnedItem.id,
        resourceTable: 'channel_pinned_items',
      },
    );

    return 'pinned';
  };

  const handleToggleChannelCanvasDefault = (canvasId: string) => {
    const canvas = channelWorkspace.canvases.find((candidate) => candidate.id === canvasId);
    const actor = resolveHumanActor();
    if (!canvas || !actor) {
      return undefined;
    }

    const nextDefaultCanvasId = isChannelDefaultCanvas(canvas) ? undefined : canvas.id;
    const nextCanvases = applyChannelDefaultCanvasSelection({
      canvasId: nextDefaultCanvasId,
      canvases: channelWorkspace.canvases,
      channelId: canvas.channelId,
    });
    const previousCanvasById = new Map(channelWorkspace.canvases.map((candidate) => [candidate.id, candidate]));
    const now = new Date().toISOString();
    const changedCanvases = nextCanvases
      .filter((nextCanvas) => {
        const previousCanvas = previousCanvasById.get(nextCanvas.id);
        return previousCanvas && previousCanvas.sourceRefs.join('\n') !== nextCanvas.sourceRefs.join('\n');
      })
      .map((nextCanvas) => ({
        ...nextCanvas,
        updatedAt: now,
        updatedBy: actor.id,
      }));
    const changedCanvasById = new Map(changedCanvases.map((nextCanvas) => [nextCanvas.id, nextCanvas]));

    setChannelCanvases((current) => current.map((candidate) => changedCanvasById.get(candidate.id) ?? candidate));
    for (const changedCanvas of changedCanvases) {
      persistBackendResourceMutation(
        (api) => api.patchResource<ChannelCanvas>('channel_canvases', changedCanvas.id, {
          sourceRefs: changedCanvas.sourceRefs,
          updatedAt: changedCanvas.updatedAt,
          updatedBy: changedCanvas.updatedBy,
        }),
        {
          operation: 'channel_canvas.default_toggle',
          resourceId: changedCanvas.id,
          resourceTable: 'channel_canvases',
        },
      );
    }

    return nextDefaultCanvasId ? 'set' : 'unset';
  };

  const handleToggleChannelCanvasFavorite = (canvasId: string) => {
    const canvas = channelWorkspace.canvases.find((candidate) => candidate.id === canvasId);
    const actor = resolveHumanActor();
    if (!canvas || !actor) {
      return undefined;
    }

    const isFavorited = isChannelCanvasFavoritedBy(canvas, actor.id);
    const now = new Date().toISOString();
    const nextCanvas = {
      ...toggleChannelCanvasFavorite({
        actorId: actor.id,
        canvas,
      }),
      updatedAt: now,
      updatedBy: actor.id,
    };

    setChannelCanvases((current) => current.map((candidate) => (candidate.id === canvas.id ? nextCanvas : candidate)));
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvas>('channel_canvases', nextCanvas.id, {
        sourceRefs: nextCanvas.sourceRefs,
        updatedAt: nextCanvas.updatedAt,
        updatedBy: nextCanvas.updatedBy,
      }),
      {
        operation: 'channel_canvas.favorite_toggle',
        resourceId: nextCanvas.id,
        resourceTable: 'channel_canvases',
      },
    );

    return isFavorited ? 'removed' : 'added';
  };

  const handleRecordChannelCanvasRecent = (canvasId: string) => {
    const canvas = channelWorkspace.canvases.find((candidate) => candidate.id === canvasId);
    const actor = resolveHumanActor();
    if (!canvas || !actor) {
      return;
    }

    const visitedAtMs = Date.now();
    const nextCanvas = {
      ...recordChannelCanvasRecentVisit({
        actorId: actor.id,
        canvas,
        visitedAtMs,
      }),
      updatedAt: new Date(visitedAtMs).toISOString(),
      updatedBy: actor.id,
    };

    setChannelCanvases((current) => current.map((candidate) => (candidate.id === canvas.id ? nextCanvas : candidate)));
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvas>('channel_canvases', nextCanvas.id, {
        sourceRefs: nextCanvas.sourceRefs,
        updatedAt: nextCanvas.updatedAt,
        updatedBy: nextCanvas.updatedBy,
      }),
      {
        operation: 'channel_canvas.recent_visit',
        resourceId: nextCanvas.id,
        resourceTable: 'channel_canvases',
      },
    );
  };

  const handleCreateChannelCanvasBlock = (canvasId: string, kind: ChannelCanvasBlock['kind'] = 'note') => {
    const canvas = channelWorkspace.canvases.find((candidate) => candidate.id === canvasId);
    const actor = resolveHumanActor();
    if (!canvas || !actor) {
      return undefined;
    }

    const now = new Date().toISOString();
    const block = createManualChannelCanvasBlock({
      actorId: actor.id,
      canvas,
      existingBlocks: channelCanvasBlocks,
      kind,
      now,
      randomIdPart: Math.random().toString(36).slice(2, 8),
      temporalIdPart: createUiTemporalIdPart(),
      titleByKind: channelCanvasDefaultBlockTitleByKind,
    });

    setChannelCanvasBlocks((current) => [...current, block]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', block, block.id),
      {
        operation: 'channel_canvas_block.create',
        resourceId: block.id,
        resourceTable: 'channel_canvas_blocks',
      },
    );
    setActiveChannelTab('canvas');

    return block.id;
  };

  const handleUpdateChannelCanvas = (canvasId: string, patch: ChannelCanvasPatch) => {
    const now = new Date().toISOString();
    const actor = resolveHumanActor();
    const currentCanvas = channelWorkspace.canvases.find((canvas) => canvas.id === canvasId);
    const persistedPatch: Partial<ChannelCanvas> = {
      ...('comments' in patch ? { comments: patch.comments ?? [] } : {}),
      ...('directoryPath' in patch ? { directoryPath: patch.directoryPath ?? [] } : {}),
      ...('discussionMessages' in patch ? { discussionMessages: patch.discussionMessages ?? [] } : {}),
      ...('discussionParticipants' in patch ? { discussionParticipants: patch.discussionParticipants } : {}),
      ...('permissions' in patch ? { permissions: patch.permissions } : {}),
      ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
      ...('title' in patch ? { title: patch.title ?? '' } : {}),
      ...('versionSnapshots' in patch ? { versionSnapshots: patch.versionSnapshots ?? [] } : {}),
      updatedBy: patch.updatedBy ?? actor?.id ?? currentCanvas?.updatedBy ?? currentCanvas?.createdBy,
      updatedAt: now,
    };

    setChannelCanvases((current) =>
      current.map((canvas) => {
        if (canvas.id !== canvasId) {
          return canvas;
        }

        return {
          ...canvas,
          ...('comments' in patch ? { comments: patch.comments ?? [] } : {}),
          ...('directoryPath' in patch ? { directoryPath: patch.directoryPath ?? [] } : {}),
          ...('discussionMessages' in patch ? { discussionMessages: patch.discussionMessages ?? [] } : {}),
          ...('discussionParticipants' in patch ? { discussionParticipants: patch.discussionParticipants } : {}),
          ...('permissions' in patch ? { permissions: patch.permissions } : {}),
          ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
          ...('title' in patch ? { title: patch.title ?? '' } : {}),
          ...('versionSnapshots' in patch ? { versionSnapshots: patch.versionSnapshots ?? [] } : {}),
          updatedBy: patch.updatedBy ?? actor?.id ?? canvas.updatedBy ?? canvas.createdBy,
          updatedAt: now,
        };
      }),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvas>('channel_canvases', canvasId, persistedPatch),
      {
        operation: 'channel_canvas.update',
        resourceId: canvasId,
        resourceTable: 'channel_canvases',
      },
    );
  };

  const handleUpdateChannelCanvasBlock = (blockId: string, patch: ChannelCanvasBlockPatch) => {
    const now = new Date().toISOString();
    const persistedPatch: Partial<ChannelCanvasBlock> = {
      ...('body' in patch ? { body: patch.body ?? '' } : {}),
      ...('kind' in patch && patch.kind ? { kind: patch.kind } : {}),
      ...('linkedIdeaIds' in patch ? { linkedIdeaIds: patch.linkedIdeaIds ?? [] } : {}),
      ...('linkedSignalIds' in patch ? { linkedSignalIds: patch.linkedSignalIds ?? [] } : {}),
      ...('noteFormat' in patch ? { noteFormat: patch.noteFormat } : {}),
      ...('order' in patch && typeof patch.order === 'number' ? { order: patch.order } : {}),
      ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
      ...('tableMetadata' in patch ? { tableMetadata: patch.tableMetadata } : {}),
      ...('title' in patch ? { title: patch.title ?? '' } : {}),
      updatedAt: now,
    };

    setChannelCanvasBlocks((current) =>
      current.map((block) => {
        if (block.id !== blockId) {
          return block;
        }

        return {
          ...block,
          ...('body' in patch ? { body: patch.body ?? '' } : {}),
          ...('kind' in patch && patch.kind ? { kind: patch.kind } : {}),
          ...('linkedIdeaIds' in patch ? { linkedIdeaIds: patch.linkedIdeaIds ?? [] } : {}),
          ...('linkedSignalIds' in patch ? { linkedSignalIds: patch.linkedSignalIds ?? [] } : {}),
          ...('noteFormat' in patch ? { noteFormat: patch.noteFormat } : {}),
          ...('order' in patch && typeof patch.order === 'number' ? { order: patch.order } : {}),
          ...('sourceRefs' in patch ? { sourceRefs: patch.sourceRefs ?? [] } : {}),
          ...('tableMetadata' in patch ? { tableMetadata: patch.tableMetadata } : {}),
          ...('title' in patch ? { title: patch.title ?? '' } : {}),
          updatedAt: now,
        };
      }),
    );
    persistBackendResourceMutation(
      (api) => api.patchResource<ChannelCanvasBlock>('channel_canvas_blocks', blockId, persistedPatch),
      {
        operation: 'channel_canvas_block.update',
        resourceId: blockId,
        resourceTable: 'channel_canvas_blocks',
      },
    );
  };

  /**
   * AI 草案经人工确认写入文档块后的审计：预览态不落审计，
   * 只有确认「替换/插入下方」真正写入时才记录并双写 audit_events。
   */
  const handleRecordChannelCanvasAgentDraftApplied = (payload: ChannelCanvasAgentDraftAppliedPayload) => {
    const actor = resolveHumanActor();
    const actorLabel = actor?.name ?? actor?.id ?? 'SignalHub User';
    const canvas = channelWorkspace.canvases.find((candidate) => candidate.id === payload.canvasId);
    const now = new Date().toISOString();
    const modeLabel = payload.mode === 'replace' ? '替换原文' : '插入下方';
    const event: AuditEvent = {
      action: 'channel_canvas.agent_draft_applied',
      actor: actorLabel,
      createdAt: now,
      id: `audit-channel-canvas-agent-draft-${payload.blockId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      metadata: {
        agentLabel: payload.agentLabel,
        canvasId: payload.canvasId,
        channelId: selectedChannel.id,
        draftId: payload.draftId,
        mode: payload.mode,
        sourceRefs: payload.sourceRefs,
        summary: payload.summary,
      },
      summary: `${actorLabel} 确认 ${payload.agentLabel} 草案（${modeLabel}）写入文档：${formatChannelDocumentTitle(canvas?.title)}`,
      targetId: payload.blockId,
      targetType: 'ChannelCanvasBlock',
    };
    addAuditEvent?.(event, { openPanel: false });
    persistBackendResourceMutation(
      (api) => api.upsertResource<AuditEvent>('audit_events', event, event.id),
      {
        operation: 'channel_canvas.agent_draft_applied',
        resourceId: event.id,
        resourceTable: 'audit_events',
      },
    );
  };

  /**
   * 文档导出审计：每次导出（PDF/Word/Markdown/长图）都记录格式与文档信息，
   * 对齐 agent_draft_applied 的 addAuditEvent + audit_events 双写模式。
   */
  const handleRecordChannelCanvasExported = (payload: ChannelCanvasExportedPayload) => {
    const actor = resolveHumanActor();
    const actorLabel = actor?.name ?? actor?.id ?? 'SignalHub User';
    const now = new Date().toISOString();
    const formatLabelByFormat: Record<ChannelCanvasExportedPayload['format'], string> = {
      docx: 'Word',
      image: '长图',
      markdown: 'Markdown',
      pdf: 'PDF',
    };
    const event: AuditEvent = {
      action: 'channel_canvas.exported',
      actor: actorLabel,
      createdAt: now,
      id: `audit-channel-canvas-exported-${payload.canvasId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      metadata: {
        blockCount: payload.blockCount,
        canvasId: payload.canvasId,
        channelId: selectedChannel.id,
        format: payload.format,
      },
      summary: `${actorLabel} 导出文档（${formatLabelByFormat[payload.format]}）：${formatChannelDocumentTitle(payload.title)}`,
      targetId: payload.canvasId,
      targetType: 'ChannelCanvas',
    };
    addAuditEvent?.(event, { openPanel: false });
    persistBackendResourceMutation(
      (api) => api.upsertResource<AuditEvent>('audit_events', event, event.id),
      {
        operation: 'channel_canvas.exported',
        resourceId: event.id,
        resourceTable: 'audit_events',
      },
    );
  };

  /**
   * 行动包 HITL 决策审计：确认执行 / 拒绝都要记录（对齐 agent_draft_applied 的
   * addAuditEvent + audit_events 双写模式），回执 id 一并入档以便追溯执行产物。
   */
  const handleRecordChannelCanvasActionPacketDecision = (payload: ChannelCanvasActionPacketDecisionPayload) => {
    const actor = resolveHumanActor();
    const actorLabel = actor?.name ?? actor?.id ?? 'SignalHub User';
    const canvas = channelWorkspace.canvases.find((candidate) => candidate.id === payload.canvasId);
    const now = new Date().toISOString();
    const documentTitle = formatChannelDocumentTitle(canvas?.title);
    const isConfirmed = payload.decision === 'confirmed';
    const event: AuditEvent = {
      action: isConfirmed ? 'channel_canvas.action_packet_confirmed' : 'channel_canvas.action_packet_rejected',
      actor: actorLabel,
      createdAt: now,
      id: `audit-channel-canvas-action-packet-${payload.messageId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      metadata: {
        agentLabel: payload.agentLabel,
        canvasId: payload.canvasId,
        channelId: selectedChannel.id,
        executedActionKinds: payload.executedActionKinds,
        messageId: payload.messageId,
        packetStatus: payload.packetStatus,
        receipts: payload.receipts.map((receipt) => ({ actionId: receipt.actionId, receiptId: receipt.receiptId })),
      },
      summary: isConfirmed
        ? `${actorLabel} 确认执行 ${payload.agentLabel} 行动包（${payload.receipts.length} 项）：${documentTitle}`
        : `${actorLabel} 拒绝 ${payload.agentLabel} 行动包：${documentTitle}`,
      targetId: payload.messageId,
      targetType: 'ChannelCanvasDocumentDiscussionMessage',
    };
    addAuditEvent?.(event, { openPanel: false });
    persistBackendResourceMutation(
      (api) => api.upsertResource<AuditEvent>('audit_events', event, event.id),
      {
        operation: event.action,
        resourceId: event.id,
        resourceTable: 'audit_events',
      },
    );
  };

  const handleDeleteChannelCanvasBlock = (blockId: string) => {
    setChannelCanvasBlocks((current) => current.filter((block) => block.id !== blockId));
    persistBackendResourceMutation(
      (api) => api.deleteResource<ChannelCanvasBlock>('channel_canvas_blocks', blockId),
      {
        operation: 'channel_canvas_block.delete',
        resourceId: blockId,
        resourceTable: 'channel_canvas_blocks',
      },
    );
  };

  return {
    handleCopyChannelCanvas,
    handleCreateChannelCanvas,
    handleCreateChannelCanvasFromTemplate,
    handleCreateChannelCanvasBlock,
    handleCreateChannelList,
    handleCreateChannelListItem,
    handleDeleteChannelCanvas,
    handleDeleteChannelCanvasBlock,
    handleDeleteChannelListItem,
    handleRecordChannelCanvasActionPacketDecision,
    handleRecordChannelCanvasAgentDraftApplied,
    handleRecordChannelCanvasExported,
    handleRecordChannelCanvasRecent,
    handleToggleChannelCanvasDefault,
    handleToggleChannelCanvasFavorite,
    handleToggleChannelCanvasPin,
    handleUpdateChannelCanvas,
    handleUpdateChannelCanvasBlock,
    handleUpdateChannelList,
    handleUpdateChannelListItem,
  };
}
