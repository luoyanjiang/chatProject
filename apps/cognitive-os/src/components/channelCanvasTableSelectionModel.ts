import {
  normalizeChannelCanvasTableRange,
  type ChannelCanvasTableCellPosition,
  type ChannelCanvasTableSelectionRange,
} from './channelCanvasTableModel';

export type ChannelCanvasTableSelectionMode = 'cell' | 'column' | 'row' | 'table';

export function getNormalizedChannelCanvasTableSelectionRange({
  activeCell,
  selectionRange,
}: {
  activeCell?: ChannelCanvasTableCellPosition;
  selectionRange?: ChannelCanvasTableSelectionRange;
}) {
  if (!activeCell) {
    return undefined;
  }

  return normalizeChannelCanvasTableRange(selectionRange ?? { end: activeCell, start: activeCell });
}

export function getChannelCanvasTableSelectedRowIndexes({
  activeCell,
  selectionRange,
}: {
  activeCell?: ChannelCanvasTableCellPosition;
  selectionRange?: ChannelCanvasTableSelectionRange;
}) {
  const normalizedRange = getNormalizedChannelCanvasTableSelectionRange({ activeCell, selectionRange });
  if (!normalizedRange) {
    return [];
  }

  return Array.from(
    { length: normalizedRange.endRowIndex - normalizedRange.startRowIndex + 1 },
    (_, offset) => normalizedRange.startRowIndex + offset,
  );
}

export function getChannelCanvasTableSelectedColumnIndexes({
  activeCell,
  selectionRange,
}: {
  activeCell?: ChannelCanvasTableCellPosition;
  selectionRange?: ChannelCanvasTableSelectionRange;
}) {
  const normalizedRange = getNormalizedChannelCanvasTableSelectionRange({ activeCell, selectionRange });
  if (!normalizedRange) {
    return [];
  }

  return Array.from(
    { length: normalizedRange.endColumnIndex - normalizedRange.startColumnIndex + 1 },
    (_, offset) => normalizedRange.startColumnIndex + offset,
  );
}

export function isChannelCanvasTableCellInSelectedRange(
  cell: ChannelCanvasTableCellPosition,
  selectionRange?: ReturnType<typeof normalizeChannelCanvasTableRange>,
) {
  if (!selectionRange) {
    return false;
  }

  return (
    cell.rowIndex >= selectionRange.startRowIndex &&
    cell.rowIndex <= selectionRange.endRowIndex &&
    cell.columnIndex >= selectionRange.startColumnIndex &&
    cell.columnIndex <= selectionRange.endColumnIndex
  );
}

export function isChannelCanvasTableRowSelected({
  rowIndex,
  selectionRange,
  tableColumnCount,
}: {
  rowIndex: number;
  selectionRange?: ReturnType<typeof normalizeChannelCanvasTableRange>;
  tableColumnCount: number;
}) {
  return Boolean(
    selectionRange &&
      rowIndex >= selectionRange.startRowIndex &&
      rowIndex <= selectionRange.endRowIndex &&
      selectionRange.startColumnIndex === 0 &&
      selectionRange.endColumnIndex === tableColumnCount - 1,
  );
}

export function isChannelCanvasTableColumnSelected({
  columnIndex,
  selectionRange,
  tableRowCount,
}: {
  columnIndex: number;
  selectionRange?: ReturnType<typeof normalizeChannelCanvasTableRange>;
  tableRowCount: number;
}) {
  return Boolean(
    selectionRange &&
      columnIndex >= selectionRange.startColumnIndex &&
      columnIndex <= selectionRange.endColumnIndex &&
      selectionRange.startRowIndex === 0 &&
      selectionRange.endRowIndex === tableRowCount - 1,
  );
}

export function formatChannelCanvasTableSelectionSummary({
  activeCell,
  selectionMode,
  selectionRange,
}: {
  activeCell?: ChannelCanvasTableCellPosition;
  selectionMode: ChannelCanvasTableSelectionMode;
  selectionRange?: ReturnType<typeof normalizeChannelCanvasTableRange>;
}) {
  if (!selectionRange) {
    return activeCell ? `已选第 ${activeCell.rowIndex + 1} 行第 ${activeCell.columnIndex + 1} 列` : '未选择单元格';
  }

  const selectedRowCount = selectionRange.endRowIndex - selectionRange.startRowIndex + 1;
  const selectedColumnCount = selectionRange.endColumnIndex - selectionRange.startColumnIndex + 1;

  if (selectionMode === 'table') {
    return '已选整张表格';
  }

  if (selectionMode === 'row') {
    return `已选 ${selectedRowCount} 行`;
  }

  if (selectionMode === 'column') {
    return `已选 ${selectedColumnCount} 列`;
  }

  if (selectedRowCount === 1 && selectedColumnCount === 1) {
    return `已选第 ${selectionRange.startRowIndex + 1} 行第 ${selectionRange.startColumnIndex + 1} 列`;
  }

  return `已选 ${selectedRowCount} 行 x ${selectedColumnCount} 列`;
}
