import { useState } from 'react';
import {
  formatChannelCanvasTableBody,
  normalizeChannelCanvasTableMetadata,
  type ChannelCanvasTableHighlightColor,
  type ChannelCanvasTableMergedCell,
  type ChannelCanvasTableMetadata,
  type ChannelCanvasTableVerticalAlign,
} from './channelCanvasTableModel';

export function useChannelCanvasTableMetadata({
  initialMetadata,
  onCommit,
  tableRows,
}: {
  initialMetadata: ChannelCanvasTableMetadata;
  onCommit: (body: string, tableMetadata: ChannelCanvasTableMetadata) => void;
  tableRows: string[][];
}) {
  const [verticalAlign, setVerticalAlign] = useState<ChannelCanvasTableVerticalAlign>(
    () => initialMetadata.verticalAlign ?? 'top',
  );
  const [hasLeftHeaderColumn, setHasLeftHeaderColumn] = useState(() => initialMetadata.hasLeftHeaderColumn ?? false);
  const [highlightedTableCells, setHighlightedTableCells] = useState<Record<string, ChannelCanvasTableHighlightColor>>(
    () => initialMetadata.highlightedCells ?? {},
  );
  const [mergedTableCells, setMergedTableCells] = useState<Record<string, ChannelCanvasTableMergedCell>>(
    () => initialMetadata.mergedCells ?? {},
  );
  const [tableColumnWidths, setTableColumnWidths] = useState<Record<number, number>>(
    () => initialMetadata.columnWidths ?? {},
  );
  const [tableRowHeights, setTableRowHeights] = useState<Record<number, number>>(
    () => initialMetadata.rowHeights ?? {},
  );
  const [tableWidth, setTableWidth] = useState<number | undefined>(() => initialMetadata.tableWidth);

  const applyTableMetadataState = (metadata: ChannelCanvasTableMetadata) => {
    setHasLeftHeaderColumn(metadata.hasLeftHeaderColumn ?? false);
    setHighlightedTableCells(metadata.highlightedCells ?? {});
    setMergedTableCells(metadata.mergedCells ?? {});
    setTableColumnWidths(metadata.columnWidths ?? {});
    setTableRowHeights(metadata.rowHeights ?? {});
    setTableWidth(metadata.tableWidth);
    setVerticalAlign(metadata.verticalAlign ?? 'top');
  };

  const getPersistableTableMetadata = (overrides: Partial<ChannelCanvasTableMetadata> = {}) =>
    normalizeChannelCanvasTableMetadata({
      columnWidths: overrides.columnWidths ?? tableColumnWidths,
      hasLeftHeaderColumn: overrides.hasLeftHeaderColumn ?? hasLeftHeaderColumn,
      highlightedCells: overrides.highlightedCells ?? highlightedTableCells,
      mergedCells: overrides.mergedCells ?? mergedTableCells,
      rowHeights: overrides.rowHeights ?? tableRowHeights,
      tableWidth: overrides.tableWidth ?? tableWidth,
      verticalAlign: overrides.verticalAlign ?? verticalAlign,
    });

  const persistTableMetadata = (overrides: Partial<ChannelCanvasTableMetadata>) => {
    const nextMetadata = getPersistableTableMetadata(overrides);
    applyTableMetadataState(nextMetadata);
    onCommit(formatChannelCanvasTableBody(tableRows), nextMetadata);
  };

  return {
    applyTableMetadataState,
    getPersistableTableMetadata,
    hasLeftHeaderColumn,
    highlightedTableCells,
    mergedTableCells,
    persistTableMetadata,
    setTableColumnWidths,
    setTableRowHeights,
    setTableWidth,
    tableColumnWidths,
    tableRowHeights,
    tableWidth,
    verticalAlign,
  };
}
