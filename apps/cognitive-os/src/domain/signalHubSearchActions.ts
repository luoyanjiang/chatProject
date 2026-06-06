import type { SignalHubSearchRecord } from './signalHubSearch';
import type {
  ChannelCanvas,
  ChannelCanvasBlock,
  ChannelList,
  ChannelListItem,
  Opportunity,
} from './types';

export interface SignalHubSearchActionActor {
  id: string;
  name: string;
}

export interface BuildSearchResultDocumentBlockInput {
  actor: SignalHubSearchActionActor;
  canvas: ChannelCanvas;
  existingBlocks: ChannelCanvasBlock[];
  now: string;
  result: SignalHubSearchRecord;
}

export interface BuildSearchResultListItemInput {
  actor: SignalHubSearchActionActor;
  existingItems: ChannelListItem[];
  list: ChannelList;
  now: string;
  result: SignalHubSearchRecord;
}

export interface BuildSearchResultOpportunityInput {
  channelId: string;
  existingOpportunities: Opportunity[];
  now: string;
  result: SignalHubSearchRecord;
}

export type BuildSearchResultOpportunityResult =
  | {
      created: true;
      opportunity: Opportunity;
    }
  | {
      created: false;
      existingOpportunity: Opportunity;
    };

const normalizeSearchActionIdPart = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '-');

const uniqueSourceRefs = (sourceRefs: string[]) => Array.from(new Set(sourceRefs));

const nextOrder = (orders: number[]) => Math.max(0, ...orders) + 1;

export function buildChannelCanvasBlockFromSearchResult({
  actor,
  canvas,
  existingBlocks,
  now,
  result,
}: BuildSearchResultDocumentBlockInput): ChannelCanvasBlock {
  return {
    id: `canvas-block-${canvas.id}-search-${normalizeSearchActionIdPart(now)}-${normalizeSearchActionIdPart(result.sourceRef)}`,
    body: result.summary,
    canvasId: canvas.id,
    channelId: canvas.channelId,
    createdAt: now,
    createdBy: actor.id,
    kind: result.kind === 'file' ? 'attachment' : 'note',
    linkedIdeaIds: [],
    linkedSignalIds: [],
    order: nextOrder(
      existingBlocks
        .filter((candidate) => candidate.canvasId === canvas.id)
        .map((candidate) => candidate.order),
    ),
    sourceRefs: uniqueSourceRefs([
      ...canvas.sourceRefs,
      `channel:${canvas.channelId}`,
      result.sourceRef,
      'search:result-action',
    ]),
    title: `搜索引用：${result.title}`,
    updatedAt: now,
  };
}

export function buildChannelListItemFromSearchResult({
  actor,
  existingItems,
  list,
  now,
  result,
}: BuildSearchResultListItemInput): ChannelListItem {
  const primaryField = list.fields.find((field) => field.required) ?? list.fields[0];
  const fieldValues = Object.fromEntries(
    list.fields.map((field) => {
      if (field.id === primaryField?.id) {
        return [field.id, result.title];
      }

      if (field.id === 'owner' || field.type === 'user') {
        return [field.id, actor.id];
      }

      if (field.type === 'status' || field.type === 'select') {
        return [field.id, field.options?.[0] ?? null];
      }

      if (field.id === 'metric') {
        return [field.id, result.summary];
      }

      return [field.id, null];
    }),
  ) as ChannelListItem['fieldValues'];

  return {
    id: `list-item-${list.id}-search-${normalizeSearchActionIdPart(result.sourceRef)}-${normalizeSearchActionIdPart(now)}`,
    channelId: list.channelId,
    createdAt: now,
    createdBy: actor.id,
    fieldValues,
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId: list.id,
    order: nextOrder(
      existingItems
        .filter((candidate) => candidate.listId === list.id)
        .map((candidate) => candidate.order),
    ),
    sourceRefs: uniqueSourceRefs([
      ...list.sourceRefs,
      `channel:${list.channelId}`,
      `list:${list.id}`,
      result.sourceRef,
      'search:result-action',
    ]),
    status: 'open',
    title: result.title,
    updatedAt: now,
  };
}

export function buildOpportunityFromSearchResult({
  channelId,
  existingOpportunities,
  now,
  result,
}: BuildSearchResultOpportunityInput): BuildSearchResultOpportunityResult {
  const existingOpportunity = existingOpportunities.find((opportunity) =>
    opportunity.evidenceRefs.includes(result.sourceRef),
  );

  if (existingOpportunity) {
    return {
      created: false,
      existingOpportunity,
    };
  }

  return {
    created: true,
    opportunity: {
      id: `opp-search-${normalizeSearchActionIdPart(result.sourceRef)}-${normalizeSearchActionIdPart(now)}`,
      businessImpact: 60,
      channelIds: [channelId],
      createdAt: now,
      evidenceRefs: [result.sourceRef],
      evidenceStrength: 0.48,
      heatScore: 58,
      hypothesisIds: [],
      knowledgeInteractionIds: [],
      knowledgeSupport: 0.35,
      ontologyRefs: [],
      relatedIdeaIds: [],
      riskLevel: 'L1',
      signalIds: [],
      sourceRefs: [
        {
          id: result.sourceRef,
          label: result.title,
          occurredAt: result.updatedAt ?? now,
          parentId: channelId,
          type: 'manual',
        },
      ],
      status: 'emerging',
      summary: `${result.summary}。该机会由 SignalHub 搜索结果转入，需要补充证据强度、目标用户、成功指标和决策路径。`,
      title: result.title,
      updatedAt: now,
    },
  };
}
