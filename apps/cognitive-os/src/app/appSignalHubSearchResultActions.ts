import type {
  BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import type { SignalHubSearchRecord } from '../domain/signalHubSearch';
import {
  buildChannelCanvasBlockFromSearchResult,
  buildChannelListItemFromSearchResult,
  buildOpportunityFromSearchResult,
} from '../domain/signalHubSearchActions';
import type {
  AuditEvent,
  Channel,
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelList,
  ChannelListItem,
  ChannelMember,
  Opportunity,
} from '../domain/types';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateSignalHubSearchResultActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  channelActor?: ChannelMember;
  channelCanvasBlocks: ChannelCanvasBlock[];
  channelCanvases: ChannelCanvas[];
  channelListItems: ChannelListItem[];
  channelLists: ChannelList[];
  channelMemberRows: ChannelMember[];
  channelRows: Channel[];
  opportunityRows: Opportunity[];
  persistBackendResourceMutation: (
    mutation: (api: BackendResourceMutationApi) => Promise<unknown>,
    options: BackendResourceMutationRunOptions,
  ) => void;
  selectedChannel: Channel;
  setChannelCanvasBlocks: StateSetter<ChannelCanvasBlock[]>;
  setChannelListItems: StateSetter<ChannelListItem[]>;
  setOpportunityRows: StateSetter<Opportunity[]>;
}

export function createSignalHubSearchResultActions({
  addAuditEvent,
  channelActor,
  channelCanvasBlocks,
  channelCanvases,
  channelListItems,
  channelLists,
  channelMemberRows,
  channelRows,
  opportunityRows,
  persistBackendResourceMutation,
  selectedChannel,
  setChannelCanvasBlocks,
  setChannelListItems,
  setOpportunityRows,
}: CreateSignalHubSearchResultActionsOptions) {
  const resolveSearchResultTargetChannelId = (result: SignalHubSearchRecord) =>
    result.channelId && channelRows.some((channel) => channel.id === result.channelId)
      ? result.channelId
      : selectedChannel.id;

  const resolveSearchResultActor = (channelId: string) =>
    channelMemberRows.find((member) => member.channelId === channelId && member.isAdmin) ??
    channelMemberRows.find((member) => member.channelId === channelId && member.kind === 'human') ??
    channelActor;

  const handleInsertSearchResultToDocument = (result: SignalHubSearchRecord) => {
    const targetChannelId = resolveSearchResultTargetChannelId(result);
    const canvas =
      channelCanvases.find((candidate) => candidate.channelId === targetChannelId && candidate.status === 'active') ??
      channelCanvases.find((candidate) => candidate.channelId === selectedChannel.id && candidate.status === 'active');
    const actor = resolveSearchResultActor(targetChannelId);

    if (!canvas || !actor || !targetChannelId) {
      return false;
    }

    const now = new Date().toISOString();
    const block = buildChannelCanvasBlockFromSearchResult({
      actor,
      canvas,
      existingBlocks: channelCanvasBlocks,
      now,
      result,
    });

    setChannelCanvasBlocks((current) => [...current, block]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelCanvasBlock>('channel_canvas_blocks', block, block.id),
      {
        operation: 'channel_canvas_block.create_from_search_result',
        resourceId: block.id,
        resourceTable: 'channel_canvas_blocks',
      },
    );
    addAuditEvent(
      {
        id: `audit-search-document-insert-${block.id}`,
        action: 'search.result_inserted_to_document',
        actor: actor.name,
        createdAt: now,
        metadata: {
          sourceRef: result.sourceRef,
        },
        summary: `${actor.name}将搜索结果插入文档：${result.title}`,
        targetId: block.id,
        targetType: 'ChannelCanvasBlock',
      },
      { openPanel: false },
    );

    return true;
  };

  const handleCreateListItemFromSearchResult = (result: SignalHubSearchRecord) => {
    const targetChannelId = resolveSearchResultTargetChannelId(result);
    const list =
      channelLists.find((candidate) => candidate.channelId === targetChannelId && candidate.status === 'active') ??
      channelLists.find((candidate) => candidate.channelId === selectedChannel.id && candidate.status === 'active');
    const actor = resolveSearchResultActor(targetChannelId);

    if (!list || !actor || !targetChannelId) {
      return false;
    }

    const now = new Date().toISOString();
    const item = buildChannelListItemFromSearchResult({
      actor,
      existingItems: channelListItems,
      list,
      now,
      result,
    });

    setChannelListItems((current) => [...current, item]);
    persistBackendResourceMutation(
      (api) => api.upsertResource<ChannelListItem>('channel_list_items', item, item.id),
      {
        operation: 'channel_list_item.create_from_search_result',
        resourceId: item.id,
        resourceTable: 'channel_list_items',
      },
    );
    addAuditEvent(
      {
        id: `audit-search-list-item-created-${item.id}`,
        action: 'search.result_list_item_created',
        actor: actor.name,
        createdAt: now,
        metadata: {
          sourceRef: result.sourceRef,
        },
        summary: `${actor.name}将搜索结果创建为 List item：${result.title}`,
        targetId: item.id,
        targetType: 'ChannelListItem',
      },
      { openPanel: false },
    );

    return true;
  };

  const handleCreateOpportunityFromSearchResult = (result: SignalHubSearchRecord) => {
    const targetChannelId = resolveSearchResultTargetChannelId(result);
    const actor = resolveSearchResultActor(targetChannelId);

    if (!targetChannelId || !actor) {
      return false;
    }

    const now = new Date().toISOString();
    const opportunityBuild = buildOpportunityFromSearchResult({
      channelId: targetChannelId,
      existingOpportunities: opportunityRows,
      now,
      result,
    });

    if (!opportunityBuild.created) {
      return true;
    }

    const { opportunity } = opportunityBuild;

    setOpportunityRows((current) => [opportunity, ...current]);
    addAuditEvent(
      {
        id: `audit-search-opportunity-created-${opportunity.id}`,
        action: 'search.result_opportunity_created',
        actor: actor.name,
        createdAt: now,
        metadata: {
          sourceRef: result.sourceRef,
        },
        summary: `${actor.name}将搜索结果创建为机会：${result.title}`,
        targetId: opportunity.id,
        targetType: 'Opportunity',
      },
      { openPanel: false },
    );

    return true;
  };

  return {
    handleCreateListItemFromSearchResult,
    handleCreateOpportunityFromSearchResult,
    handleInsertSearchResultToDocument,
  };
}
