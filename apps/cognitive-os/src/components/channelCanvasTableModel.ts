import type {
  ChannelCanvasBlock,
  ChannelCanvasTableHighlightColor,
  ChannelCanvasTableMergedCell,
  ChannelCanvasTableMetadata,
  ChannelCanvasTableVerticalAlign,
} from '../domain/types';

export type {
  ChannelCanvasTableHighlightColor,
  ChannelCanvasTableMergedCell,
  ChannelCanvasTableMetadata,
  ChannelCanvasTableVerticalAlign,
} from '../domain/types';

export const channelCanvasTableHighlightColors = [
  'blue',
  'gray',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
] as const satisfies readonly ChannelCanvasTableHighlightColor[];

const channelCanvasTableMetadataPattern = /<!--\s*cognitive-os-table-meta:(.*?)\s*-->/s;

/**
 * @deprecated 迁移专用：剥离 body 尾部的 `cognitive-os-table-meta` 注释。运行时样式读写走
 * 结构化 `block.tableMetadata` 字段，此函数只服务 v8→v9 迁移与旧 body 的兼容渲染回退。
 */
export const stripChannelCanvasTableMetadata = (body: string) =>
  body.replace(channelCanvasTableMetadataPattern, '').trimEnd();

const sanitizeChannelCanvasTableSizeRecord = (value: unknown) => {
  const sizeRecord: Record<number, number> = {};

  if (!value || typeof value !== 'object') {
    return sizeRecord;
  }

  Object.entries(value as Record<string, unknown>).forEach(([rawIndex, rawSize]) => {
    const index = Number(rawIndex);
    const size = typeof rawSize === 'number' ? rawSize : Number(rawSize);
    if (Number.isInteger(index) && index >= 0 && Number.isFinite(size) && size > 0) {
      sizeRecord[index] = size;
    }
  });

  return sizeRecord;
};

const sanitizeChannelCanvasTableMergedCells = (value: unknown) => {
  const mergedCells: Record<string, ChannelCanvasTableMergedCell> = {};

  if (!value || typeof value !== 'object') {
    return mergedCells;
  }

  Object.entries(value as Record<string, unknown>).forEach(([cellKey, rawSpan]) => {
    if (!/^\d+:\d+$/.test(cellKey) || !rawSpan || typeof rawSpan !== 'object') {
      return;
    }

    const span = rawSpan as Record<string, unknown>;
    const columnSpan = typeof span.columnSpan === 'number' ? span.columnSpan : Number(span.columnSpan);
    const rowSpan = typeof span.rowSpan === 'number' ? span.rowSpan : Number(span.rowSpan);
    if (Number.isInteger(columnSpan) && columnSpan >= 1 && Number.isInteger(rowSpan) && rowSpan >= 1) {
      mergedCells[cellKey] = { columnSpan, rowSpan };
    }
  });

  return mergedCells;
};

const sanitizeChannelCanvasTableHighlightedCells = (value: unknown) => {
  const highlightedCells: Record<string, ChannelCanvasTableHighlightColor> = {};

  if (!value || typeof value !== 'object') {
    return highlightedCells;
  }

  Object.entries(value as Record<string, unknown>).forEach(([cellKey, color]) => {
    if (/^\d+:\d+$/.test(cellKey) && channelCanvasTableHighlightColors.includes(color as ChannelCanvasTableHighlightColor)) {
      highlightedCells[cellKey] = color as ChannelCanvasTableHighlightColor;
    }
  });

  return highlightedCells;
};

const sanitizeChannelCanvasTableVerticalAlign = (value: unknown): ChannelCanvasTableVerticalAlign | undefined =>
  value === 'bottom' || value === 'middle' || value === 'top' ? value : undefined;

const sanitizeChannelCanvasTableWidth = (value: unknown) => {
  const width = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(width) && width > 0 ? width : undefined;
};

export const normalizeChannelCanvasTableMetadata = (
  metadata?: ChannelCanvasTableMetadata,
): ChannelCanvasTableMetadata => {
  const columnWidths = sanitizeChannelCanvasTableSizeRecord(metadata?.columnWidths);
  const highlightedCells = sanitizeChannelCanvasTableHighlightedCells(metadata?.highlightedCells);
  const mergedCells = sanitizeChannelCanvasTableMergedCells(metadata?.mergedCells);
  const rowHeights = sanitizeChannelCanvasTableSizeRecord(metadata?.rowHeights);
  const tableWidth = sanitizeChannelCanvasTableWidth(metadata?.tableWidth);
  const verticalAlign = sanitizeChannelCanvasTableVerticalAlign(metadata?.verticalAlign);

  return {
    ...(Object.keys(columnWidths).length > 0 ? { columnWidths } : {}),
    ...(metadata?.hasLeftHeaderColumn ? { hasLeftHeaderColumn: true } : {}),
    ...(Object.keys(highlightedCells).length > 0 ? { highlightedCells } : {}),
    ...(Object.keys(mergedCells).length > 0 ? { mergedCells } : {}),
    ...(Object.keys(rowHeights).length > 0 ? { rowHeights } : {}),
    ...(tableWidth ? { tableWidth } : {}),
    ...(verticalAlign && verticalAlign !== 'top' ? { verticalAlign } : {}),
  };
};

const hasChannelCanvasTableMetadata = (metadata: ChannelCanvasTableMetadata) =>
  Boolean(
    (metadata.columnWidths && Object.keys(metadata.columnWidths).length > 0) ||
      metadata.hasLeftHeaderColumn ||
      (metadata.highlightedCells && Object.keys(metadata.highlightedCells).length > 0) ||
      (metadata.mergedCells && Object.keys(metadata.mergedCells).length > 0) ||
      (metadata.rowHeights && Object.keys(metadata.rowHeights).length > 0) ||
      metadata.tableWidth ||
      (metadata.verticalAlign && metadata.verticalAlign !== 'top'),
  );

/**
 * @deprecated 迁移专用：从 body 尾注释抠出并 sanitize 表格样式 meta。运行时读路径改用
 * 结构化 `block.tableMetadata` 字段，此函数只服务 v8→v9 迁移与旧 body 的兼容渲染回退。
 */
export const parseChannelCanvasTableMetadata = (body: string): ChannelCanvasTableMetadata => {
  const metadataMatch = body.match(channelCanvasTableMetadataPattern);
  if (!metadataMatch) {
    return {};
  }

  try {
    return normalizeChannelCanvasTableMetadata(JSON.parse(metadataMatch[1]) as ChannelCanvasTableMetadata);
  } catch {
    return {};
  }
};

export const parseChannelCanvasTableBody = (body: string) => {
  const rows = stripChannelCanvasTableMetadata(body)
    .split('\n')
    .map((line) => {
      const trimmedLine = line.trim();
      if (!trimmedLine.includes('|')) {
        return [];
      }

      const trimmedCells = trimmedLine.replace(/^\|/, '').replace(/\|$/, '');
      return trimmedCells.split('|').map((cell) => cell.trim().replace(/<br\s*\/?>/gi, '\n'));
    })
    .filter((cells) => cells.length > 0)
    .filter((cells) => !cells.every((cell) => /^:?-{3,}:?$/.test(cell)));

  const columnCount = Math.max(2, ...rows.map((row) => row.length));
  const normalizedRows = (rows.length > 0 ? rows : [['列 1', '列 2'], ['', '']]).map((row) =>
    Array.from({ length: columnCount }, (_, index) => row[index] ?? ''),
  );

  return normalizedRows.length > 1 ? normalizedRows : [...normalizedRows, Array.from({ length: columnCount }, () => '')];
};

/**
 * 把二维表格数据格式化为纯 GFM markdown 正文（不含任何样式注释）。
 * 样式元数据走结构化 `block.tableMetadata` 字段，不再拼进 body。
 */
export const formatChannelCanvasTableBody = (rows: string[][]) => {
  const columnCount = Math.max(2, ...rows.map((row) => row.length));
  const normalizedRows = (rows.length > 0 ? rows : [['列 1', '列 2'], ['', '']]).map((row) =>
    Array.from({ length: columnCount }, (_, index) =>
      (row[index] ?? '').replaceAll('|', '｜').replace(/\r?\n/g, '<br>'),
    ),
  );
  const [headerRow, ...bodyRows] = normalizedRows.length > 1 ? normalizedRows : [normalizedRows[0], []];
  const tableRows = [
    `| ${headerRow.join(' | ')} |`,
    `| ${headerRow.map(() => '---').join(' | ')} |`,
    ...bodyRows.map((row) => `| ${row.join(' | ')} |`),
  ];

  return tableRows.join('\n');
};

/**
 * @deprecated 迁移专用：把样式 meta 拼进 body 尾注释，仅用于构造 v8 及更早的旧快照 / 迁移测试夹具。
 * 运行时写路径改用结构化 `block.tableMetadata` 字段，禁止再往 body 藏样式注释。
 */
export const formatLegacyChannelCanvasTableBodyWithMetadata = (
  rows: string[][],
  metadata?: ChannelCanvasTableMetadata,
) => {
  const tableBody = formatChannelCanvasTableBody(rows);
  const normalizedMetadata = normalizeChannelCanvasTableMetadata(metadata);
  if (!hasChannelCanvasTableMetadata(normalizedMetadata)) {
    return tableBody;
  }

  return `${tableBody}\n<!-- cognitive-os-table-meta:${JSON.stringify(normalizedMetadata)} -->`;
};

export const isChannelCanvasTableBlock = (block: ChannelCanvasBlock) =>
  block.kind === 'note' && block.noteFormat === 'table';

export type ChannelCanvasTableCellPosition = {
  columnIndex: number;
  rowIndex: number;
};

export type ChannelCanvasTableSelectionRange = {
  end: ChannelCanvasTableCellPosition;
  start: ChannelCanvasTableCellPosition;
};

export const normalizeChannelCanvasTableRowsForCommit = (rows: string[][]) => {
  const columnCount = Math.max(2, ...rows.map((row) => row.length));
  const normalizedRows = (rows.length > 0 ? rows : [Array.from({ length: columnCount }, () => '')]).map((row) =>
    Array.from({ length: columnCount }, (_, columnIndex) => row[columnIndex] ?? ''),
  );

  while (normalizedRows.length < 2) {
    normalizedRows.push(Array.from({ length: columnCount }, () => ''));
  }

  return normalizedRows;
};

export const clampChannelCanvasTableCell = (
  rows: string[][],
  cell: ChannelCanvasTableCellPosition,
): ChannelCanvasTableCellPosition => {
  const rowIndex = Math.max(0, Math.min(cell.rowIndex, Math.max(rows.length - 1, 0)));
  const columnIndex = Math.max(0, Math.min(cell.columnIndex, Math.max((rows[rowIndex]?.length ?? 1) - 1, 0)));

  return { columnIndex, rowIndex };
};

export const getAdjacentChannelCanvasTableCell = (
  rows: string[][],
  cell: ChannelCanvasTableCellPosition,
  direction: 'down' | 'left' | 'right' | 'up',
) =>
  clampChannelCanvasTableCell(rows, {
    columnIndex:
      direction === 'left' ? cell.columnIndex - 1 : direction === 'right' ? cell.columnIndex + 1 : cell.columnIndex,
    rowIndex: direction === 'up' ? cell.rowIndex - 1 : direction === 'down' ? cell.rowIndex + 1 : cell.rowIndex,
  });

export const getChannelCanvasTableTabTargetCell = ({
  cell,
  columnCount,
  reverse = false,
  rowCount,
}: {
  cell: ChannelCanvasTableCellPosition;
  columnCount: number;
  reverse?: boolean;
  rowCount: number;
}): ChannelCanvasTableCellPosition => {
  if (reverse) {
    if (cell.columnIndex > 0) {
      return { columnIndex: cell.columnIndex - 1, rowIndex: cell.rowIndex };
    }

    if (cell.rowIndex > 0) {
      return { columnIndex: columnCount - 1, rowIndex: cell.rowIndex - 1 };
    }

    return cell;
  }

  if (cell.columnIndex < columnCount - 1) {
    return { columnIndex: cell.columnIndex + 1, rowIndex: cell.rowIndex };
  }

  if (cell.rowIndex < rowCount - 1) {
    return { columnIndex: 0, rowIndex: cell.rowIndex + 1 };
  }

  return { columnIndex: 0, rowIndex: rowCount };
};

export const isChannelCanvasTableCellCoveredByMerge = (
  mergedCells: Record<string, ChannelCanvasTableMergedCell>,
  cell: ChannelCanvasTableCellPosition,
) =>
  Object.entries(mergedCells).some(([mergedCellKey, span]) => {
    const [rowIndex, columnIndex] = mergedCellKey.split(':').map(Number);
    const isRootCell = rowIndex === cell.rowIndex && columnIndex === cell.columnIndex;

    return (
      !isRootCell &&
      cell.rowIndex >= rowIndex &&
      cell.rowIndex < rowIndex + span.rowSpan &&
      cell.columnIndex >= columnIndex &&
      cell.columnIndex < columnIndex + span.columnSpan
    );
  });

export type ChannelCanvasTableClipboard =
  | { columns: string[][]; kind: 'column' }
  | { kind: 'row'; rows: string[][] }
  | { kind: 'table'; rows: string[][] };

export const defaultChannelCanvasTableColumnWidth = 150;
export const defaultChannelCanvasTableRowHeight = 32;
export const defaultChannelCanvasTableWidth = 640;
export const minimumChannelCanvasTableColumnWidth = 72;
export const minimumChannelCanvasTableRowHeight = 28;
export const minimumChannelCanvasTableWidth = 320;

export const channelCanvasTableHighlightColorOptions: Array<{
  color: ChannelCanvasTableHighlightColor;
  label: string;
}> = [
  { color: 'gray', label: '灰色' },
  { color: 'red', label: '红色' },
  { color: 'orange', label: '橙色' },
  { color: 'yellow', label: '黄色' },
  { color: 'green', label: '绿色' },
  { color: 'teal', label: '青色' },
  { color: 'blue', label: '蓝色' },
  { color: 'purple', label: '紫色' },
  { color: 'pink', label: '粉色' },
];

export const getChannelCanvasTableCellKey = (cell: ChannelCanvasTableCellPosition) =>
  `${cell.rowIndex}:${cell.columnIndex}`;

export const normalizeChannelCanvasTableRange = (
  range: ChannelCanvasTableSelectionRange,
): {
  endColumnIndex: number;
  endRowIndex: number;
  startColumnIndex: number;
  startRowIndex: number;
} => ({
  endColumnIndex: Math.max(range.start.columnIndex, range.end.columnIndex),
  endRowIndex: Math.max(range.start.rowIndex, range.end.rowIndex),
  startColumnIndex: Math.min(range.start.columnIndex, range.end.columnIndex),
  startRowIndex: Math.min(range.start.rowIndex, range.end.rowIndex),
});

export const transposeChannelCanvasTableRows = (rows: string[][]) => {
  const columnCount = Math.max(2, ...rows.map((row) => row.length));

  return Array.from({ length: columnCount }, (_, columnIndex) => rows.map((row) => row[columnIndex] ?? ''));
};
