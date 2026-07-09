import { describe, expect, it } from 'vitest';
import {
  formatChannelCanvasTableBody,
  formatLegacyChannelCanvasTableBodyWithMetadata,
  isChannelCanvasTableBlock,
  normalizeChannelCanvasTableRange,
  parseChannelCanvasTableBody,
  parseChannelCanvasTableMetadata,
  transposeChannelCanvasTableRows,
} from './channelCanvasTableModel';
import type { ChannelCanvasBlock } from '../domain/types';

describe('channel canvas table model', () => {
  it('parses markdown tables and normalizes rows with multiline cells', () => {
    expect(
      parseChannelCanvasTableBody('| 名称 | 说明 |\n| --- | --- |\n| 机会 | 第一行<br>第二行 |'),
    ).toEqual([
      ['名称', '说明'],
      ['机会', '第一行\n第二行'],
    ]);

    expect(parseChannelCanvasTableBody('')).toEqual([
      ['列 1', '列 2'],
      ['', ''],
    ]);
  });

  it('formats tables into clean markdown bodies without hiding style meta comments', () => {
    const body = formatChannelCanvasTableBody([
      ['名称', '说明'],
      ['A|B', '第一行\n第二行'],
    ]);

    expect(body).toBe('| 名称 | 说明 |\n| --- | --- |\n| A｜B | 第一行<br>第二行 |');
    expect(body).not.toContain('cognitive-os-table-meta');
  });

  it('serializes sanitized metadata into the legacy body comment only for migration fixtures', () => {
    const body = formatLegacyChannelCanvasTableBodyWithMetadata(
      [
        ['名称', '说明'],
        ['A|B', '第一行\n第二行'],
      ],
      {
        columnWidths: { 0: 220, 1: 0 },
        hasLeftHeaderColumn: true,
        highlightedCells: { '1:0': 'yellow', 'x:y': 'blue' },
        mergedCells: { '1:0': { columnSpan: 2, rowSpan: 1 }, '1:1': { columnSpan: 0, rowSpan: 1 } },
        rowHeights: { 1: 72 },
        tableWidth: 860,
        verticalAlign: 'middle',
      },
    );

    expect(body).toContain('| A｜B | 第一行<br>第二行 |');
    expect(parseChannelCanvasTableMetadata(body)).toEqual({
      columnWidths: { 0: 220 },
      hasLeftHeaderColumn: true,
      highlightedCells: { '1:0': 'yellow' },
      mergedCells: { '1:0': { columnSpan: 2, rowSpan: 1 } },
      rowHeights: { 1: 72 },
      tableWidth: 860,
      verticalAlign: 'middle',
    });
  });

  it('ignores invalid metadata and default top alignment', () => {
    expect(parseChannelCanvasTableMetadata('<!-- cognitive-os-table-meta:not-json -->')).toEqual({});
    expect(
      parseChannelCanvasTableMetadata(
        '<!-- cognitive-os-table-meta:{"tableWidth":"900","verticalAlign":"top","highlightedCells":{"0:0":"purple","bad":"red"}} -->',
      ),
    ).toEqual({
      highlightedCells: { '0:0': 'purple' },
      tableWidth: 900,
    });
  });

  it('normalizes ranges and transposes rows', () => {
    expect(
      normalizeChannelCanvasTableRange({
        end: { columnIndex: 1, rowIndex: 0 },
        start: { columnIndex: 3, rowIndex: 2 },
      }),
    ).toEqual({
      endColumnIndex: 3,
      endRowIndex: 2,
      startColumnIndex: 1,
      startRowIndex: 0,
    });

    expect(
      transposeChannelCanvasTableRows([
        ['A', 'B'],
        ['1', '2'],
      ]),
    ).toEqual([
      ['A', '1'],
      ['B', '2'],
    ]);
  });

  it('recognizes table blocks by the explicit note format instead of sniffing the body', () => {
    const block: ChannelCanvasBlock = {
      body: '| 名称 | 说明 |\n| --- | --- |',
      canvasId: 'canvas-1',
      channelId: 'channel-sales',
      createdAt: '2026-05-23T09:00:00.000Z',
      createdBy: 'member-sales-owner',
      id: 'block-table',
      kind: 'note',
      linkedIdeaIds: [],
      linkedSignalIds: [],
      noteFormat: 'table',
      order: 1,
      sourceRefs: [],
      title: '表格',
      updatedAt: '2026-05-23T09:00:00.000Z',
    };

    expect(isChannelCanvasTableBlock(block)).toBe(true);
    expect(isChannelCanvasTableBlock({ ...block, body: '普通文本' })).toBe(true);
    expect(isChannelCanvasTableBlock({ ...block, noteFormat: undefined })).toBe(false);
    expect(isChannelCanvasTableBlock({ ...block, noteFormat: 'rich_text' })).toBe(false);
    expect(isChannelCanvasTableBlock({ ...block, kind: 'image' })).toBe(false);
  });
});
