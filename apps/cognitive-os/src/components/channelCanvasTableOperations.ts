import {
  getChannelCanvasTableCellKey,
  type ChannelCanvasTableCellPosition,
  type ChannelCanvasTableHighlightColor,
  type ChannelCanvasTableMergedCell,
} from './channelCanvasTableModel';

type NormalizedTableRange = {
  endColumnIndex: number;
  endRowIndex: number;
  startColumnIndex: number;
  startRowIndex: number;
};

export const insertChannelCanvasTableRowAt = ({
  columnCount,
  rowIndex,
  rows,
}: {
  columnCount: number;
  rowIndex: number;
  rows: string[][];
}) => {
  const nextRows = rows.map((row) => [...row]);
  nextRows.splice(rowIndex, 0, Array.from({ length: columnCount }, () => ''));

  return nextRows;
};

export const deleteChannelCanvasTableRows = ({
  rowIndexes,
  rows,
}: {
  rowIndexes: number[];
  rows: string[][];
}) => {
  const deletedRowIndexes = new Set(rowIndexes);

  return rows.filter((_, rowIndex) => !deletedRowIndexes.has(rowIndex));
};

export const copyChannelCanvasTableRows = ({
  columnCount,
  rowIndexes,
  rows,
}: {
  columnCount: number;
  rowIndexes: number[];
  rows: string[][];
}) =>
  rowIndexes.map((rowIndex) =>
    Array.from({ length: columnCount }, (_, columnIndex) => rows[rowIndex]?.[columnIndex] ?? ''),
  );

export const pasteChannelCanvasTableRowsBelow = ({
  columnCount,
  insertAfterRowIndex,
  pastedRows,
  rows,
}: {
  columnCount: number;
  insertAfterRowIndex: number;
  pastedRows: string[][];
  rows: string[][];
}) => {
  const nextRows = rows.map((row) => [...row]);
  const nextRowIndex = insertAfterRowIndex + 1;
  const normalizedPastedRows = pastedRows.map((row) =>
    Array.from({ length: columnCount }, (_, columnIndex) => row[columnIndex] ?? ''),
  );
  nextRows.splice(nextRowIndex, 0, ...normalizedPastedRows);

  return nextRows;
};

export const insertChannelCanvasTableColumnAt = ({
  columnIndex,
  rows,
}: {
  columnIndex: number;
  rows: string[][];
}) =>
  rows.map((row) => {
    const nextRow = [...row];
    nextRow.splice(columnIndex, 0, '');
    return nextRow;
  });

export const deleteChannelCanvasTableColumns = ({
  columnIndexes,
  rows,
}: {
  columnIndexes: number[];
  rows: string[][];
}) => {
  const deletedColumnIndexes = new Set(columnIndexes);

  return rows.map((row) => row.filter((_, columnIndex) => !deletedColumnIndexes.has(columnIndex)));
};

export const copyChannelCanvasTableColumns = ({
  columnIndexes,
  rows,
}: {
  columnIndexes: number[];
  rows: string[][];
}) => columnIndexes.map((columnIndex) => rows.map((row) => row[columnIndex] ?? ''));

export const pasteChannelCanvasTableColumnsRight = ({
  columns,
  insertAfterColumnIndex,
  rows,
}: {
  columns: string[][];
  insertAfterColumnIndex: number;
  rows: string[][];
}) => {
  const nextColumnIndex = insertAfterColumnIndex + 1;

  return rows.map((row, rowIndex) => {
    const nextRow = [...row];
    columns.forEach((column, columnOffset) => {
      nextRow.splice(nextColumnIndex + columnOffset, 0, column[rowIndex] ?? '');
    });
    return nextRow;
  });
};

export const mergeChannelCanvasTableCells = ({
  range,
  rows,
}: {
  range: NormalizedTableRange;
  rows: string[][];
}) => {
  const rowSpan = range.endRowIndex - range.startRowIndex + 1;
  const columnSpan = range.endColumnIndex - range.startColumnIndex + 1;
  const nextRows = rows.map((row) => [...row]);
  const mergedValue = nextRows
    .slice(range.startRowIndex, range.endRowIndex + 1)
    .flatMap((row) => row.slice(range.startColumnIndex, range.endColumnIndex + 1))
    .map((cell) => cell.trim())
    .filter(Boolean)
    .join(' ');

  for (let rowIndex = range.startRowIndex; rowIndex <= range.endRowIndex; rowIndex += 1) {
    for (let columnIndex = range.startColumnIndex; columnIndex <= range.endColumnIndex; columnIndex += 1) {
      nextRows[rowIndex][columnIndex] =
        rowIndex === range.startRowIndex && columnIndex === range.startColumnIndex ? mergedValue : '';
    }
  }

  return {
    mergedCells: {
      [getChannelCanvasTableCellKey({
        columnIndex: range.startColumnIndex,
        rowIndex: range.startRowIndex,
      })]: {
        columnSpan,
        rowSpan,
      },
    },
    rows: nextRows,
  };
};

export const splitChannelCanvasTableCell = ({
  cell,
  mergedCells,
  rows,
}: {
  cell: ChannelCanvasTableCellPosition;
  mergedCells: Record<string, ChannelCanvasTableMergedCell>;
  rows: string[][];
}) => {
  const cellValue = rows[cell.rowIndex]?.[cell.columnIndex] ?? '';
  const parts = cellValue.split(/\s+/).filter(Boolean);
  const nextRows = rows.map((row) => [...row]);
  const nextMergedCells = { ...mergedCells };
  delete nextMergedCells[getChannelCanvasTableCellKey(cell)];

  if (parts.length <= 1) {
    nextRows.forEach((row) => row.splice(cell.columnIndex + 1, 0, ''));
  } else {
    while ((nextRows[cell.rowIndex]?.length ?? 0) < cell.columnIndex + parts.length) {
      nextRows.forEach((row) => row.push(''));
    }
    parts.forEach((part, partIndex) => {
      nextRows[cell.rowIndex][cell.columnIndex + partIndex] = part;
    });
  }

  return {
    mergedCells: nextMergedCells,
    rows: nextRows,
  };
};

export const moveChannelCanvasTableRowToHeader = ({
  rowIndex,
  rows,
}: {
  rowIndex: number;
  rows: string[][];
}) => {
  const nextRows = rows.map((row) => [...row]);
  const [headerRow] = nextRows.splice(rowIndex, 1);
  nextRows.unshift(headerRow);

  return nextRows;
};

export const getChannelCanvasTableTrendValues = ({
  range,
  rows,
}: {
  range: NormalizedTableRange;
  rows: string[][];
}) => {
  const values: number[] = [];
  for (let rowIndex = range.startRowIndex; rowIndex <= range.endRowIndex; rowIndex += 1) {
    for (let columnIndex = range.startColumnIndex; columnIndex <= range.endColumnIndex; columnIndex += 1) {
      const numericValue = Number.parseFloat(rows[rowIndex]?.[columnIndex] ?? '');
      if (Number.isFinite(numericValue)) {
        values.push(numericValue);
      }
    }
  }

  return values;
};

export const setChannelCanvasTableRangeHighlight = ({
  color,
  highlightedCells,
  range,
}: {
  color: ChannelCanvasTableHighlightColor;
  highlightedCells: Record<string, ChannelCanvasTableHighlightColor>;
  range: NormalizedTableRange;
}) => {
  const nextHighlightedCells = { ...highlightedCells };
  for (let rowIndex = range.startRowIndex; rowIndex <= range.endRowIndex; rowIndex += 1) {
    for (let columnIndex = range.startColumnIndex; columnIndex <= range.endColumnIndex; columnIndex += 1) {
      nextHighlightedCells[getChannelCanvasTableCellKey({ columnIndex, rowIndex })] = color;
    }
  }

  return nextHighlightedCells;
};

export const clearChannelCanvasTableRangeHighlight = ({
  highlightedCells,
  range,
}: {
  highlightedCells: Record<string, ChannelCanvasTableHighlightColor>;
  range: NormalizedTableRange;
}) => {
  const nextHighlightedCells = { ...highlightedCells };
  for (let rowIndex = range.startRowIndex; rowIndex <= range.endRowIndex; rowIndex += 1) {
    for (let columnIndex = range.startColumnIndex; columnIndex <= range.endColumnIndex; columnIndex += 1) {
      delete nextHighlightedCells[getChannelCanvasTableCellKey({ columnIndex, rowIndex })];
    }
  }

  return nextHighlightedCells;
};
