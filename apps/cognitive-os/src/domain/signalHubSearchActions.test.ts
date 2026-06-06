import { describe, expect, it } from 'vitest';

import {
  buildChannelCanvasBlockFromSearchResult,
  buildChannelListItemFromSearchResult,
  buildOpportunityFromSearchResult,
} from './signalHubSearchActions';
import type { ChannelCanvas, ChannelCanvasBlock, ChannelList, ChannelListItem } from './types';
import type { SignalHubSearchRecord } from './signalHubSearch';

const now = '2026-06-06T08:00:00.000Z';

const actor = {
  id: 'member-sales-admin',
  name: '销售负责人',
};

const searchResult: SignalHubSearchRecord = {
  id: 'message-sales-1',
  channelId: 'channel-sales',
  channelName: 'B2C 业务',
  kind: 'message',
  score: 3,
  searchableText: 'champion 用户 价格',
  sourceRef: 'message:message-sales-1',
  summary: '最近三个中型客户不是卡在价格，而是 champion 无法把价值讲给预算委员会。',
  title: '最近三个中型客户不是卡在价格',
  updatedAt: '2026-06-05T09:00:00.000Z',
};

const canvas: ChannelCanvas = {
  id: 'canvas-sales-validation',
  channelId: 'channel-sales',
  createdAt: '2026-06-01T08:00:00.000Z',
  createdBy: actor.id,
  purpose: 'idea_validation',
  sourceRefs: ['channel:channel-sales'],
  status: 'active',
  title: 'Idea 验证文档',
  updatedAt: '2026-06-01T08:00:00.000Z',
};

const existingCanvasBlocks: ChannelCanvasBlock[] = [
  {
    id: 'canvas-block-existing',
    body: '已有内容',
    canvasId: canvas.id,
    channelId: canvas.channelId,
    createdAt: '2026-06-01T08:00:00.000Z',
    createdBy: actor.id,
    kind: 'note',
    linkedIdeaIds: [],
    linkedSignalIds: [],
    order: 2,
    sourceRefs: [],
    title: '已有块',
    updatedAt: '2026-06-01T08:00:00.000Z',
  },
];

const list: ChannelList = {
  id: 'list-sales-opportunity',
  channelId: 'channel-sales',
  createdAt: '2026-06-01T08:00:00.000Z',
  createdBy: actor.id,
  fields: [
    { id: 'name', label: '名称', required: true, type: 'text' },
    { id: 'owner', label: '负责人', type: 'user' },
    { id: 'status', label: '状态', options: ['planned', 'doing'], type: 'status' },
    { id: 'metric', label: '成功指标', type: 'text' },
  ],
  kind: 'custom',
  sourceRefs: ['channel:channel-sales'],
  status: 'active',
  title: '机会清单',
  updatedAt: '2026-06-01T08:00:00.000Z',
};

const existingListItems: ChannelListItem[] = [
  {
    id: 'list-item-existing',
    channelId: list.channelId,
    createdAt: '2026-06-01T08:00:00.000Z',
    createdBy: actor.id,
    fieldValues: {},
    linkedIdeaIds: [],
    linkedSignalIds: [],
    listId: list.id,
    order: 1,
    sourceRefs: [],
    status: 'open',
    title: '已有条目',
    updatedAt: '2026-06-01T08:00:00.000Z',
  },
];

describe('signal hub search result actions', () => {
  it('builds a document block from a search result with stable references and next order', () => {
    const block = buildChannelCanvasBlockFromSearchResult({
      actor,
      canvas,
      existingBlocks: existingCanvasBlocks,
      now,
      result: searchResult,
    });

    expect(block).toMatchObject({
      body: searchResult.summary,
      canvasId: canvas.id,
      channelId: canvas.channelId,
      createdAt: now,
      createdBy: actor.id,
      kind: 'note',
      order: 3,
      title: `搜索引用：${searchResult.title}`,
      updatedAt: now,
    });
    expect(block.id).toContain('canvas-block-canvas-sales-validation-search-');
    expect(block.sourceRefs).toEqual([
      'channel:channel-sales',
      searchResult.sourceRef,
      'search:result-action',
    ]);
  });

  it('builds a list item from a search result and fills common fields', () => {
    const item = buildChannelListItemFromSearchResult({
      actor,
      existingItems: existingListItems,
      list,
      now,
      result: searchResult,
    });

    expect(item).toMatchObject({
      channelId: list.channelId,
      createdAt: now,
      createdBy: actor.id,
      listId: list.id,
      order: 2,
      status: 'open',
      title: searchResult.title,
      updatedAt: now,
    });
    expect(item.fieldValues).toEqual({
      metric: searchResult.summary,
      name: searchResult.title,
      owner: actor.id,
      status: 'planned',
    });
    expect(item.sourceRefs).toEqual([
      'channel:channel-sales',
      `list:${list.id}`,
      searchResult.sourceRef,
      'search:result-action',
    ]);
  });

  it('builds an opportunity from a search result and skips duplicates by evidence reference', () => {
    const created = buildOpportunityFromSearchResult({
      channelId: 'channel-sales',
      existingOpportunities: [],
      now,
      result: searchResult,
    });

    expect(created.created).toBe(true);
    if (!created.created) {
      throw new Error('expected a new opportunity to be created');
    }

    const { opportunity } = created;

    expect(opportunity).toMatchObject({
      businessImpact: 60,
      channelIds: ['channel-sales'],
      createdAt: now,
      evidenceRefs: [searchResult.sourceRef],
      status: 'emerging',
      title: searchResult.title,
      updatedAt: now,
    });
    expect(opportunity.sourceRefs).toEqual([
      {
        id: searchResult.sourceRef,
        label: searchResult.title,
        occurredAt: searchResult.updatedAt,
        parentId: 'channel-sales',
        type: 'manual',
      },
    ]);

    const duplicate = buildOpportunityFromSearchResult({
      channelId: 'channel-sales',
      existingOpportunities: [opportunity],
      now,
      result: searchResult,
    });

    expect(duplicate).toEqual({
      created: false,
      existingOpportunity: opportunity,
    });
  });
});
