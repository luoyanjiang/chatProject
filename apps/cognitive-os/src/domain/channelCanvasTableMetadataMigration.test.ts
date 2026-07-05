import { describe, expect, it } from 'vitest';
import type { ChannelCanvasBlock } from './types';
import { migrateChannelCanvasBlockTableMetadata } from './channelCanvasTableMetadataMigration';

const createTableBlock = (overrides: Partial<ChannelCanvasBlock> = {}): ChannelCanvasBlock => ({
  body: '| 列 1 | 列 2 |\n| --- | --- |\n|  |  |',
  canvasId: 'canvas-1',
  channelId: 'channel-sales',
  createdAt: '2026-07-05T09:00:00.000Z',
  createdBy: 'member-sales-owner',
  id: 'block-table',
  kind: 'note',
  linkedIdeaIds: [],
  linkedSignalIds: [],
  noteFormat: 'table',
  order: 1,
  sourceRefs: [],
  title: '表格',
  updatedAt: '2026-07-05T09:00:00.000Z',
  ...overrides,
});

describe('migrateChannelCanvasBlockTableMetadata', () => {
  it('extracts style meta from the legacy body comment into tableMetadata and strips the comment', () => {
    const block = createTableBlock({
      body: '| 名称 | 说明 |\n| --- | --- |\n| A | B |\n<!-- cognitive-os-table-meta:{"tableWidth":760,"hasLeftHeaderColumn":true,"highlightedCells":{"1:0":"yellow"}} -->',
    });

    const migrated = migrateChannelCanvasBlockTableMetadata(block);

    expect(migrated.body).toBe('| 名称 | 说明 |\n| --- | --- |\n| A | B |');
    expect(migrated.tableMetadata).toEqual({
      hasLeftHeaderColumn: true,
      highlightedCells: { '1:0': 'yellow' },
      tableWidth: 760,
    });
  });

  it('sanitizes malformed legacy metadata while migrating', () => {
    const block = createTableBlock({
      body: '| 名称 | 说明 |\n| --- | --- |\n<!-- cognitive-os-table-meta:{"tableWidth":"900","verticalAlign":"top","highlightedCells":{"0:0":"purple","bad":"red"}} -->',
    });

    const migrated = migrateChannelCanvasBlockTableMetadata(block);

    expect(migrated.body).toBe('| 名称 | 说明 |\n| --- | --- |');
    expect(migrated.tableMetadata).toEqual({
      highlightedCells: { '0:0': 'purple' },
      tableWidth: 900,
    });
  });

  it('strips an empty or invalid meta comment without stamping a tableMetadata field', () => {
    const block = createTableBlock({
      body: '| 名称 | 说明 |\n| --- | --- |\n<!-- cognitive-os-table-meta:not-json -->',
    });

    const migrated = migrateChannelCanvasBlockTableMetadata(block);

    expect(migrated.body).toBe('| 名称 | 说明 |\n| --- | --- |');
    expect(migrated.tableMetadata).toBeUndefined();
  });

  it('is idempotent: a table block without a legacy comment is returned as the same reference', () => {
    const block = createTableBlock();

    expect(migrateChannelCanvasBlockTableMetadata(block)).toBe(block);
  });

  it('is idempotent: an already migrated table block is returned as the same reference', () => {
    const block = createTableBlock({
      body: '| 名称 | 说明 |\n| --- | --- |',
      tableMetadata: { tableWidth: 760 },
    });

    expect(migrateChannelCanvasBlockTableMetadata(block)).toBe(block);
  });

  it('running the migration twice yields a stable result', () => {
    const block = createTableBlock({
      body: '| 名称 | 说明 |\n| --- | --- |\n<!-- cognitive-os-table-meta:{"tableWidth":760} -->',
    });

    const once = migrateChannelCanvasBlockTableMetadata(block);
    const twice = migrateChannelCanvasBlockTableMetadata(once);

    expect(twice).toBe(once);
    expect(once.tableMetadata).toEqual({ tableWidth: 760 });
  });

  it('does not touch non-table note blocks even if the body carries a meta comment', () => {
    const block = createTableBlock({
      noteFormat: 'rich_text',
      body: '<p>正文</p>\n<!-- cognitive-os-table-meta:{"tableWidth":760} -->',
    });

    expect(migrateChannelCanvasBlockTableMetadata(block)).toBe(block);
  });

  it('does not touch non-note blocks', () => {
    const block = createTableBlock({ kind: 'attachment', noteFormat: undefined });

    expect(migrateChannelCanvasBlockTableMetadata(block)).toBe(block);
  });
});
