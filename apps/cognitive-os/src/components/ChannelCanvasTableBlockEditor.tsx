import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  ArrowDownFromLine,
  ArrowUpDown,
  ArrowUpFromLine,
  ChartNoAxesCombined,
  ChevronDown,
  Clipboard,
  Columns3,
  Copy,
  Grid2x2X,
  ListFilter,
  Maximize2,
  PaintBucket,
  PanelLeft,
  PanelTop,
  Rows3,
  Search,
  Scissors,
  Table2,
  TableCellsMerge,
  TableCellsSplit,
  TableColumnsSplit,
  Trash2,
  X,
} from 'lucide-react';
import type { ChannelCanvasBlock } from '../domain/types';
import {
  channelCanvasTableHighlightColorOptions,
  defaultChannelCanvasTableColumnWidth,
  defaultChannelCanvasTableRowHeight,
  defaultChannelCanvasTableWidth,
  formatChannelCanvasTableBody,
  getChannelCanvasTableCellKey,
  minimumChannelCanvasTableColumnWidth,
  minimumChannelCanvasTableRowHeight,
  minimumChannelCanvasTableWidth,
  normalizeChannelCanvasTableMetadata,
  normalizeChannelCanvasTableRange,
  parseChannelCanvasTableBody,
  parseChannelCanvasTableMetadata,
  transposeChannelCanvasTableRows,
  type ChannelCanvasTableCellPosition,
  type ChannelCanvasTableClipboard,
  type ChannelCanvasTableHighlightColor,
  type ChannelCanvasTableMergedCell,
  type ChannelCanvasTableMetadata,
  type ChannelCanvasTableSelectionRange,
  type ChannelCanvasTableVerticalAlign,
} from './channelCanvasTableModel';

export function ChannelCanvasTableBlockEditor({
  block,
  blockTitle,
  onDeleteBlock,
  onSelect,
  onUpdateBlock,
}: {
  block: ChannelCanvasBlock;
  blockTitle: string;
  onDeleteBlock?: (blockId: string) => void;
  onSelect?: () => void;
  onUpdateBlock: (blockId: string, patch: Partial<Pick<ChannelCanvasBlock, 'body'>>) => void;
}) {
  const tableRows = parseChannelCanvasTableBody(block.body);
  const initialTableMetadata = parseChannelCanvasTableMetadata(block.body);
  const [activeTableCell, setActiveTableCell] = useState<ChannelCanvasTableCellPosition | undefined>();
  const [selectedTableRange, setSelectedTableRange] = useState<ChannelCanvasTableSelectionRange | undefined>();
  const [tableClipboard, setTableClipboard] = useState<ChannelCanvasTableClipboard | undefined>();
  const [tableClipboardStatus, setTableClipboardStatus] = useState('');
  const [tableFilterStatus, setTableFilterStatus] = useState('');
  const [verticalAlign, setVerticalAlign] = useState<ChannelCanvasTableVerticalAlign>(
    () => initialTableMetadata.verticalAlign ?? 'top',
  );
  const [hasLeftHeaderColumn, setHasLeftHeaderColumn] = useState(() => initialTableMetadata.hasLeftHeaderColumn ?? false);
  const [isFilterActive, setIsFilterActive] = useState(false);
  const [tableFilterQuery, setTableFilterQuery] = useState('');
  const [highlightedTableCells, setHighlightedTableCells] = useState<Record<string, ChannelCanvasTableHighlightColor>>(
    () => initialTableMetadata.highlightedCells ?? {},
  );
  const [mergedTableCells, setMergedTableCells] = useState<Record<string, ChannelCanvasTableMergedCell>>(
    () => initialTableMetadata.mergedCells ?? {},
  );
  const [tableColumnWidths, setTableColumnWidths] = useState<Record<number, number>>(
    () => initialTableMetadata.columnWidths ?? {},
  );
  const [tableRowHeights, setTableRowHeights] = useState<Record<number, number>>(
    () => initialTableMetadata.rowHeights ?? {},
  );
  const [tableWidth, setTableWidth] = useState<number | undefined>(() => initialTableMetadata.tableWidth);
  const [isColorPaletteOpen, setIsColorPaletteOpen] = useState(false);
  const [isTableMaximized, setIsTableMaximized] = useState(false);
  const [isSelectingTableRange, setIsSelectingTableRange] = useState(false);
  const [tableSelectionMode, setTableSelectionMode] = useState<'cell' | 'column' | 'row' | 'table'>('cell');
  const [tableSelectionAnchor, setTableSelectionAnchor] = useState<ChannelCanvasTableCellPosition | undefined>();
  const [pendingTableFocus, setPendingTableFocus] = useState<ChannelCanvasTableCellPosition | undefined>();
  const [trendChartValues, setTrendChartValues] = useState<number[] | undefined>();
  const tableEditorRef = useRef<HTMLDivElement | null>(null);
  const tableInputRefs = useRef<Array<Array<HTMLTextAreaElement | null>>>([]);
  const isSelectingTableRangeRef = useRef(false);
  const skipNextFocusSelectionRef = useRef(false);
  const tableSelectionAnchorRef = useRef<ChannelCanvasTableCellPosition | undefined>(undefined);
  const tableRangeSelectionCleanupRef = useRef<(() => void) | undefined>(undefined);
  const tableColumnCount = Math.max(2, tableRows[0]?.length ?? 2);

  const getTableColumnWidth = (columnIndex: number) =>
    tableColumnWidths[columnIndex] ?? defaultChannelCanvasTableColumnWidth;
  const getTableRowHeight = (rowIndex: number) => tableRowHeights[rowIndex] ?? defaultChannelCanvasTableRowHeight;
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
    setHasLeftHeaderColumn(nextMetadata.hasLeftHeaderColumn ?? false);
    setHighlightedTableCells(nextMetadata.highlightedCells ?? {});
    setMergedTableCells(nextMetadata.mergedCells ?? {});
    setTableColumnWidths(nextMetadata.columnWidths ?? {});
    setTableRowHeights(nextMetadata.rowHeights ?? {});
    setTableWidth(nextMetadata.tableWidth);
    setVerticalAlign(nextMetadata.verticalAlign ?? 'top');
    onUpdateBlock(block.id, { body: formatChannelCanvasTableBody(tableRows, nextMetadata) });
  };
  const resizeTableTextarea = (element: HTMLTextAreaElement | null) => {
    if (!element) {
      return;
    }

    element.style.height = 'auto';
    element.style.height = `${Math.max(defaultChannelCanvasTableRowHeight, element.scrollHeight)}px`;
  };

  useEffect(() => {
    if (!pendingTableFocus) {
      return;
    }

    const targetInput = tableInputRefs.current[pendingTableFocus.rowIndex]?.[pendingTableFocus.columnIndex];
    if (!targetInput) {
      return;
    }

    targetInput.focus();
    setPendingTableFocus(undefined);
  }, [pendingTableFocus, tableColumnCount, tableRows.length]);

  useEffect(() => {
    tableInputRefs.current.forEach((row) => {
      row.forEach((element) => resizeTableTextarea(element));
    });
  }, [tableRows, mergedTableCells]);

  useEffect(() => {
    if (!activeTableCell || typeof document === 'undefined') {
      return undefined;
    }

    const handlePointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && tableEditorRef.current?.contains(target)) {
        return;
      }

      setActiveTableCell(undefined);
      setSelectedTableRange(undefined);
      setTableSelectionMode('cell');
      setTableSelectionAnchor(undefined);
      tableSelectionAnchorRef.current = undefined;
      setIsColorPaletteOpen(false);
      isSelectingTableRangeRef.current = false;
      setIsSelectingTableRange(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [activeTableCell]);

  const updateTableCell = (rowIndex: number, columnIndex: number, value: string, element?: HTMLTextAreaElement) => {
    resizeTableTextarea(element ?? null);
    const nextRows = tableRows.map((row) => [...row]);
    nextRows[rowIndex][columnIndex] = value;
    onUpdateBlock(block.id, { body: formatChannelCanvasTableBody(nextRows, getPersistableTableMetadata()) });
  };
  const normalizeRowsForCommit = (rows: string[][]) => {
    const columnCount = Math.max(2, ...rows.map((row) => row.length));
    const normalizedRows = (rows.length > 0 ? rows : [Array.from({ length: columnCount }, () => '')]).map((row) =>
      Array.from({ length: columnCount }, (_, columnIndex) => row[columnIndex] ?? ''),
    );

    while (normalizedRows.length < 2) {
      normalizedRows.push(Array.from({ length: columnCount }, () => ''));
    }

    return normalizedRows;
  };
  const clampTableCell = (rows: string[][], cell: ChannelCanvasTableCellPosition): ChannelCanvasTableCellPosition => {
    const rowIndex = Math.max(0, Math.min(cell.rowIndex, rows.length - 1));
    const columnIndex = Math.max(0, Math.min(cell.columnIndex, (rows[rowIndex]?.length ?? 1) - 1));

    return { columnIndex, rowIndex };
  };
  const getAdjacentTableCell = (
    cell: ChannelCanvasTableCellPosition,
    direction: 'down' | 'left' | 'right' | 'up',
  ): ChannelCanvasTableCellPosition => {
    const nextCell = {
      columnIndex:
        direction === 'left' ? cell.columnIndex - 1 : direction === 'right' ? cell.columnIndex + 1 : cell.columnIndex,
      rowIndex: direction === 'up' ? cell.rowIndex - 1 : direction === 'down' ? cell.rowIndex + 1 : cell.rowIndex,
    };

    return clampTableCell(tableRows, nextCell);
  };
  const getTabTargetTableCell = (
    cell: ChannelCanvasTableCellPosition,
    reverse = false,
  ): ChannelCanvasTableCellPosition => {
    if (reverse) {
      if (cell.columnIndex > 0) {
        return { columnIndex: cell.columnIndex - 1, rowIndex: cell.rowIndex };
      }

      if (cell.rowIndex > 0) {
        return { columnIndex: tableColumnCount - 1, rowIndex: cell.rowIndex - 1 };
      }

      return cell;
    }

    if (cell.columnIndex < tableColumnCount - 1) {
      return { columnIndex: cell.columnIndex + 1, rowIndex: cell.rowIndex };
    }

    if (cell.rowIndex < tableRows.length - 1) {
      return { columnIndex: 0, rowIndex: cell.rowIndex + 1 };
    }

    return { columnIndex: 0, rowIndex: tableRows.length };
  };
  const focusTableCellInput = (cell: ChannelCanvasTableCellPosition) => {
    const targetInput = tableInputRefs.current[cell.rowIndex]?.[cell.columnIndex];
    if (targetInput) {
      targetInput.focus();
      return;
    }

    setPendingTableFocus(cell);
  };
  const selectTableRange = (
    start: ChannelCanvasTableCellPosition,
    end: ChannelCanvasTableCellPosition,
    activeCell = end,
    mode: 'cell' | 'column' | 'row' | 'table' = 'cell',
  ) => {
    setTableSelectionMode(mode);
    setTableSelectionAnchor(start);
    setActiveTableCell(activeCell);
    setSelectedTableRange({ end, start });
  };
  const selectTableCell = (
    cell: ChannelCanvasTableCellPosition,
    extendSelection = false,
    anchorOverride?: ChannelCanvasTableCellPosition,
  ) => {
    const selectionStart = extendSelection ? (anchorOverride ?? tableSelectionAnchor ?? activeTableCell ?? cell) : cell;
    if (!extendSelection) {
      setTableSelectionAnchor(cell);
    }
    setTableSelectionMode('cell');
    setActiveTableCell(cell);
    setSelectedTableRange({
      end: cell,
      start: selectionStart,
    });
  };
  const stopTableRangeSelection = () => {
    isSelectingTableRangeRef.current = false;
    setIsSelectingTableRange(false);
  };
  const clearTableRangeSelectionListeners = () => {
    tableRangeSelectionCleanupRef.current?.();
    tableRangeSelectionCleanupRef.current = undefined;
  };
  const getTableCellPositionFromElement = (element: Element | null): ChannelCanvasTableCellPosition | undefined => {
    const cellElement = element?.closest<HTMLElement>('[data-table-row-index][data-table-column-index]');
    if (!cellElement || !tableEditorRef.current?.contains(cellElement)) {
      return undefined;
    }

    const rowIndex = Number(cellElement.dataset.tableRowIndex);
    const columnIndex = Number(cellElement.dataset.tableColumnIndex);
    if (
      Number.isNaN(rowIndex) ||
      Number.isNaN(columnIndex) ||
      rowIndex < 0 ||
      rowIndex >= tableRows.length ||
      columnIndex < 0 ||
      columnIndex >= tableColumnCount
    ) {
      return undefined;
    }

    return { columnIndex, rowIndex };
  };
  const selectTableCellFromPoint = (clientX: number, clientY: number) => {
    const elementAtPoint = tableEditorRef.current?.ownerDocument.elementFromPoint?.(clientX, clientY);
    const cellPosition = getTableCellPositionFromElement(elementAtPoint ?? null);
    if (!cellPosition) {
      return;
    }

    selectTableCell(cellPosition, true, tableSelectionAnchorRef.current);
  };
  const startTableRangeSelection = (
    cellPosition: ChannelCanvasTableCellPosition,
    event: ReactMouseEvent<HTMLTextAreaElement> | PointerEvent<HTMLTextAreaElement>,
  ) => {
    event.stopPropagation();
    clearTableRangeSelectionListeners();
    onSelect?.();
    isSelectingTableRangeRef.current = true;
    setIsSelectingTableRange(true);
    skipNextFocusSelectionRef.current = event.shiftKey;
    const selectionAnchor = event.shiftKey ? (tableSelectionAnchor ?? activeTableCell ?? cellPosition) : cellPosition;
    tableSelectionAnchorRef.current = selectionAnchor;
    selectTableCell(cellPosition, event.shiftKey, selectionAnchor);

    const ownerDocument = event.currentTarget.ownerDocument;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      if (!isSelectingTableRangeRef.current) {
        return;
      }

      selectTableCellFromPoint(moveEvent.clientX, moveEvent.clientY);
    };
    const handleMouseMove = (moveEvent: globalThis.MouseEvent) => {
      if (!isSelectingTableRangeRef.current) {
        return;
      }

      selectTableCellFromPoint(moveEvent.clientX, moveEvent.clientY);
    };
    const handlePointerUp = (upEvent: globalThis.MouseEvent | globalThis.PointerEvent) => {
      selectTableCellFromPoint(upEvent.clientX, upEvent.clientY);
      stopTableRangeSelection();
      clearTableRangeSelectionListeners();
    };

    ownerDocument.addEventListener('pointermove', handlePointerMove);
    ownerDocument.addEventListener('mousemove', handleMouseMove);
    ownerDocument.addEventListener('pointerup', handlePointerUp, { once: true });
    ownerDocument.addEventListener('mouseup', handlePointerUp, { once: true });
    tableRangeSelectionCleanupRef.current = () => {
      ownerDocument.removeEventListener('pointermove', handlePointerMove);
      ownerDocument.removeEventListener('mousemove', handleMouseMove);
      ownerDocument.removeEventListener('pointerup', handlePointerUp);
      ownerDocument.removeEventListener('mouseup', handlePointerUp);
    };
  };
  const handleTableCellKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>,
    cellPosition: ChannelCanvasTableCellPosition,
  ) => {
    if (event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      const targetCell = getTabTargetTableCell(cellPosition, event.shiftKey);
      if (targetCell.rowIndex >= tableRows.length) {
        const nextRows = tableRows.map((row) => [...row]);
        nextRows.push(Array.from({ length: tableColumnCount }, () => ''));
        commitTableRows(nextRows, targetCell);
        return;
      }

      tableSelectionAnchorRef.current = targetCell;
      selectTableCell(targetCell);
      skipNextFocusSelectionRef.current = true;
      focusTableCellInput(targetCell);
      return;
    }

    const directionByKey: Record<string, 'down' | 'left' | 'right' | 'up' | undefined> = {
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      ArrowUp: 'up',
    };
    const direction = directionByKey[event.key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    const targetCell = getAdjacentTableCell(cellPosition, direction);
    if (targetCell.rowIndex === cellPosition.rowIndex && targetCell.columnIndex === cellPosition.columnIndex) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    skipNextFocusSelectionRef.current = true;
    if (event.shiftKey) {
      const selectionAnchor = tableSelectionAnchor ?? activeTableCell ?? cellPosition;
      tableSelectionAnchorRef.current = selectionAnchor;
      selectTableCell(targetCell, true, selectionAnchor);
    } else {
      tableSelectionAnchorRef.current = targetCell;
      selectTableCell(targetCell);
    }
    focusTableCellInput(targetCell);
  };
  useEffect(
    () => () => {
      clearTableRangeSelectionListeners();
    },
    [],
  );
  const selectTableRow = (rowIndex: number) => {
    selectTableRange(
      { columnIndex: 0, rowIndex },
      { columnIndex: tableColumnCount - 1, rowIndex },
      { columnIndex: 0, rowIndex },
      'row',
    );
  };
  const selectTableColumn = (columnIndex: number) => {
    selectTableRange(
      { columnIndex, rowIndex: 0 },
      { columnIndex, rowIndex: tableRows.length - 1 },
      { columnIndex, rowIndex: 0 },
      'column',
    );
  };
  const selectEntireTable = () => {
    selectTableRange(
      { columnIndex: 0, rowIndex: 0 },
      { columnIndex: tableColumnCount - 1, rowIndex: tableRows.length - 1 },
      { columnIndex: 0, rowIndex: 0 },
      'table',
    );
  };
  const commitTableRows = (
    rows: string[][],
    focusCell: ChannelCanvasTableCellPosition,
    metadataOverrides: Partial<ChannelCanvasTableMetadata> = { mergedCells: {} },
  ) => {
    const nextRows = normalizeRowsForCommit(rows);
    const nextFocus = clampTableCell(nextRows, focusCell);
    const nextMetadata = getPersistableTableMetadata(metadataOverrides);
    setHasLeftHeaderColumn(nextMetadata.hasLeftHeaderColumn ?? false);
    setHighlightedTableCells(nextMetadata.highlightedCells ?? {});
    setMergedTableCells(nextMetadata.mergedCells ?? {});
    setTableColumnWidths(nextMetadata.columnWidths ?? {});
    setTableRowHeights(nextMetadata.rowHeights ?? {});
    setVerticalAlign(nextMetadata.verticalAlign ?? 'top');
    setPendingTableFocus(nextFocus);
    selectTableCell(nextFocus);
    onUpdateBlock(block.id, { body: formatChannelCanvasTableBody(nextRows, nextMetadata) });
  };
  const getSelectedTableCell = () => activeTableCell;
  const getNormalizedSelectedRange = () => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return undefined;
    }

    return normalizeChannelCanvasTableRange(selectedTableRange ?? { end: selectedCell, start: selectedCell });
  };
  const getSelectedTableRowIndexes = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return [];
    }

    return Array.from(
      { length: normalizedRange.endRowIndex - normalizedRange.startRowIndex + 1 },
      (_, offset) => normalizedRange.startRowIndex + offset,
    );
  };
  const getSelectedTableColumnIndexes = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return [];
    }

    return Array.from(
      { length: normalizedRange.endColumnIndex - normalizedRange.startColumnIndex + 1 },
      (_, offset) => normalizedRange.startColumnIndex + offset,
    );
  };
  const getMergedCellForRender = (cell: ChannelCanvasTableCellPosition) =>
    mergedTableCells[getChannelCanvasTableCellKey(cell)];
  const isCellCoveredByMerge = (cell: ChannelCanvasTableCellPosition) =>
    Object.entries(mergedTableCells).some(([mergedCellKey, span]) => {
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
  const startTableColumnResize = (columnIndex: number, event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = getTableColumnWidth(columnIndex);
    let nextWidth = startWidth;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextWidth = Math.max(minimumChannelCanvasTableColumnWidth, startWidth + moveEvent.clientX - startX);
      setTableColumnWidths((current) => ({ ...current, [columnIndex]: nextWidth }));
    };
    const handlePointerUp = () => {
      document.removeEventListener('pointermove', handlePointerMove);
      const nextColumnWidths = { ...tableColumnWidths, [columnIndex]: nextWidth };
      setTableColumnWidths(nextColumnWidths);
      onUpdateBlock(block.id, {
        body: formatChannelCanvasTableBody(
          tableRows,
          getPersistableTableMetadata({ columnWidths: nextColumnWidths }),
        ),
      });
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  };
  const startTableRowResize = (rowIndex: number, event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const startY = event.clientY;
    const startHeight = getTableRowHeight(rowIndex);
    let nextHeight = startHeight;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextHeight = Math.max(minimumChannelCanvasTableRowHeight, startHeight + moveEvent.clientY - startY);
      setTableRowHeights((current) => ({ ...current, [rowIndex]: nextHeight }));
    };
    const handlePointerUp = () => {
      document.removeEventListener('pointermove', handlePointerMove);
      const nextRowHeights = { ...tableRowHeights, [rowIndex]: nextHeight };
      setTableRowHeights(nextRowHeights);
      onUpdateBlock(block.id, {
        body: formatChannelCanvasTableBody(tableRows, getPersistableTableMetadata({ rowHeights: nextRowHeights })),
      });
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  };
  const startTableWidthResize = (event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const startX = event.clientX;
    const startWidth = tableWidth ?? defaultChannelCanvasTableWidth;
    let nextWidth = startWidth;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextWidth = Math.max(minimumChannelCanvasTableWidth, startWidth + moveEvent.clientX - startX);
      setTableWidth(nextWidth);
    };
    const handlePointerUp = () => {
      document.removeEventListener('pointermove', handlePointerMove);
      const nextMetadata = getPersistableTableMetadata({ tableWidth: nextWidth });
      setTableWidth(nextMetadata.tableWidth);
      onUpdateBlock(block.id, { body: formatChannelCanvasTableBody(tableRows, nextMetadata) });
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp, { once: true });
  };
  const insertTableRowAt = (rowIndex: number, focusColumnIndex?: number) => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return;
    }

    const nextRows = tableRows.map((row) => [...row]);
    nextRows.splice(rowIndex, 0, Array.from({ length: tableColumnCount }, () => ''));
    commitTableRows(nextRows, { columnIndex: focusColumnIndex ?? selectedCell.columnIndex, rowIndex });
  };
  const insertTableRowAfter = (rowIndex: number, focusColumnIndex?: number) => {
    insertTableRowAt(rowIndex + 1, focusColumnIndex);
  };
  const deleteCurrentTableRow = () => {
    const selectedCell = getSelectedTableCell();
    const selectedRowIndexes = getSelectedTableRowIndexes();
    if (!selectedCell || selectedRowIndexes.length === 0) {
      return;
    }

    const deletedRowIndexes = new Set(selectedRowIndexes);
    const firstDeletedRowIndex = Math.min(...selectedRowIndexes);
    const nextRows = tableRows.filter((_, rowIndex) => !deletedRowIndexes.has(rowIndex));
    commitTableRows(nextRows, {
      columnIndex: selectedCell.columnIndex,
      rowIndex: Math.min(firstDeletedRowIndex, Math.max(nextRows.length - 1, 0)),
    });
  };
  const copyCurrentTableRow = () => {
    const selectedRowIndexes = getSelectedTableRowIndexes();
    if (selectedRowIndexes.length === 0) {
      return;
    }

    setTableClipboard({
      kind: 'row',
      rows: selectedRowIndexes.map((rowIndex) =>
        Array.from({ length: tableColumnCount }, (_, columnIndex) => tableRows[rowIndex]?.[columnIndex] ?? ''),
      ),
    });
    setTableClipboardStatus(selectedRowIndexes.length > 1 ? '已复制多行' : '已复制行');
  };
  const cutCurrentTableRow = () => {
    copyCurrentTableRow();
    deleteCurrentTableRow();
  };
  const pasteTableRowBelow = () => {
    const selectedCell = getSelectedTableCell();
    const clipboard = tableClipboard;
    if (!selectedCell || clipboard?.kind !== 'row') {
      return;
    }

    const nextRows = tableRows.map((row) => [...row]);
    const nextRowIndex = selectedCell.rowIndex + 1;
    const pastedRows = clipboard.rows.map((row) =>
      Array.from({ length: tableColumnCount }, (_, columnIndex) => row[columnIndex] ?? ''),
    );
    nextRows.splice(nextRowIndex, 0, ...pastedRows);
    commitTableRows(nextRows, { columnIndex: selectedCell.columnIndex, rowIndex: nextRowIndex });
  };
  const insertTableColumnAt = (columnIndex: number) => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return;
    }

    const nextRows = tableRows.map((row) => {
      const nextRow = [...row];
      nextRow.splice(columnIndex, 0, '');
      return nextRow;
    });
    commitTableRows(nextRows, { columnIndex, rowIndex: selectedCell.rowIndex });
  };
  const insertTableColumnAfter = () => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return;
    }

    insertTableColumnAt(selectedCell.columnIndex + 1);
  };
  const deleteCurrentTableColumn = () => {
    const selectedCell = getSelectedTableCell();
    const selectedColumnIndexes = getSelectedTableColumnIndexes();
    if (!selectedCell || selectedColumnIndexes.length === 0) {
      return;
    }

    const deletedColumnIndexes = new Set(selectedColumnIndexes);
    const firstDeletedColumnIndex = Math.min(...selectedColumnIndexes);
    const nextRows = tableRows.map((row) => row.filter((_, columnIndex) => !deletedColumnIndexes.has(columnIndex)));
    const nextColumnCount = Math.max(1, ...nextRows.map((row) => row.length));
    commitTableRows(nextRows, {
      columnIndex: Math.min(firstDeletedColumnIndex, Math.max(nextColumnCount - 1, 0)),
      rowIndex: selectedCell.rowIndex,
    });
  };
  const copyCurrentTableColumn = () => {
    const selectedColumnIndexes = getSelectedTableColumnIndexes();
    if (selectedColumnIndexes.length === 0) {
      return;
    }

    setTableClipboard({
      columns: selectedColumnIndexes.map((columnIndex) => tableRows.map((row) => row[columnIndex] ?? '')),
      kind: 'column',
    });
    setTableClipboardStatus(selectedColumnIndexes.length > 1 ? '已复制多列' : '已复制列');
  };
  const cutCurrentTableColumn = () => {
    copyCurrentTableColumn();
    deleteCurrentTableColumn();
  };
  const pasteTableColumnRight = () => {
    const selectedCell = getSelectedTableCell();
    const clipboard = tableClipboard;
    if (!selectedCell || clipboard?.kind !== 'column') {
      return;
    }

    const nextColumnIndex = selectedCell.columnIndex + 1;
    const nextRows = tableRows.map((row, rowIndex) => {
      const nextRow = [...row];
      clipboard.columns.forEach((column, columnOffset) => {
        nextRow.splice(nextColumnIndex + columnOffset, 0, column[rowIndex] ?? '');
      });
      return nextRow;
    });
    commitTableRows(nextRows, { columnIndex: nextColumnIndex, rowIndex: selectedCell.rowIndex });
  };
  const mergeSelectedTableCells = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return;
    }

    const rowSpan = normalizedRange.endRowIndex - normalizedRange.startRowIndex + 1;
    const columnSpan = normalizedRange.endColumnIndex - normalizedRange.startColumnIndex + 1;
    if (rowSpan <= 1 && columnSpan <= 1) {
      return;
    }

    const nextRows = tableRows.map((row) => [...row]);
    const mergedValue = nextRows
      .slice(normalizedRange.startRowIndex, normalizedRange.endRowIndex + 1)
      .flatMap((row) => row.slice(normalizedRange.startColumnIndex, normalizedRange.endColumnIndex + 1))
      .map((cell) => cell.trim())
      .filter(Boolean)
      .join(' ');

    for (let rowIndex = normalizedRange.startRowIndex; rowIndex <= normalizedRange.endRowIndex; rowIndex += 1) {
      for (let columnIndex = normalizedRange.startColumnIndex; columnIndex <= normalizedRange.endColumnIndex; columnIndex += 1) {
        nextRows[rowIndex][columnIndex] =
          rowIndex === normalizedRange.startRowIndex && columnIndex === normalizedRange.startColumnIndex ? mergedValue : '';
      }
    }
    const nextMergedCells = {
      [getChannelCanvasTableCellKey({
        columnIndex: normalizedRange.startColumnIndex,
        rowIndex: normalizedRange.startRowIndex,
      })]: {
        columnSpan,
        rowSpan,
      },
    };
    commitTableRows(
      nextRows,
      {
        columnIndex: normalizedRange.startColumnIndex,
        rowIndex: normalizedRange.startRowIndex,
      },
      { mergedCells: nextMergedCells },
    );
  };
  const splitCurrentTableCell = () => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell) {
      return;
    }

    const cellValue = tableRows[selectedCell.rowIndex]?.[selectedCell.columnIndex] ?? '';
    const parts = cellValue.split(/\s+/).filter(Boolean);
    const nextRows = tableRows.map((row) => [...row]);
    const nextMergedCells = { ...mergedTableCells };
    delete nextMergedCells[getChannelCanvasTableCellKey(selectedCell)];
    if (parts.length <= 1) {
      nextRows.forEach((row) => row.splice(selectedCell.columnIndex + 1, 0, ''));
    } else {
      while ((nextRows[selectedCell.rowIndex]?.length ?? 0) < selectedCell.columnIndex + parts.length) {
        nextRows.forEach((row) => row.push(''));
      }
      parts.forEach((part, partIndex) => {
        nextRows[selectedCell.rowIndex][selectedCell.columnIndex + partIndex] = part;
      });
    }
    commitTableRows(nextRows, selectedCell, { mergedCells: nextMergedCells });
  };
  const setCurrentRowAsHeader = () => {
    const selectedCell = getSelectedTableCell();
    if (!selectedCell || selectedCell.rowIndex === 0) {
      return;
    }

    const nextRows = tableRows.map((row) => [...row]);
    const [headerRow] = nextRows.splice(selectedCell.rowIndex, 1);
    nextRows.unshift(headerRow);
    commitTableRows(nextRows, { columnIndex: selectedCell.columnIndex, rowIndex: 0 });
  };
  const transposeTable = () => {
    const selectedCell = getSelectedTableCell();
    const nextRows = transposeChannelCanvasTableRows(tableRows);
    commitTableRows(nextRows, {
      columnIndex: selectedCell?.rowIndex ?? 0,
      rowIndex: selectedCell?.columnIndex ?? 0,
    });
  };
  const createTrendChartFromSelection = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return;
    }

    const values: number[] = [];
    for (let rowIndex = normalizedRange.startRowIndex; rowIndex <= normalizedRange.endRowIndex; rowIndex += 1) {
      for (let columnIndex = normalizedRange.startColumnIndex; columnIndex <= normalizedRange.endColumnIndex; columnIndex += 1) {
        const numericValue = Number.parseFloat(tableRows[rowIndex]?.[columnIndex] ?? '');
        if (Number.isFinite(numericValue)) {
          values.push(numericValue);
        }
      }
    }
    setTrendChartValues(values.length > 0 ? values : [0]);
  };
  const copyTable = () => {
    setTableClipboard({ kind: 'table', rows: tableRows.map((row) => [...row]) });
    setTableClipboardStatus('已复制表格');
  };
  const applySelectedCellColor = (color: ChannelCanvasTableHighlightColor) => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return;
    }

    const nextHighlightedCells = { ...highlightedTableCells };
    for (let rowIndex = normalizedRange.startRowIndex; rowIndex <= normalizedRange.endRowIndex; rowIndex += 1) {
      for (let columnIndex = normalizedRange.startColumnIndex; columnIndex <= normalizedRange.endColumnIndex; columnIndex += 1) {
        nextHighlightedCells[getChannelCanvasTableCellKey({ columnIndex, rowIndex })] = color;
      }
    }
    persistTableMetadata({ highlightedCells: nextHighlightedCells });
    setIsColorPaletteOpen(false);
  };
  const clearSelectedCellColor = () => {
    const normalizedRange = getNormalizedSelectedRange();
    if (!normalizedRange) {
      return;
    }

    const nextHighlightedCells = { ...highlightedTableCells };
    for (let rowIndex = normalizedRange.startRowIndex; rowIndex <= normalizedRange.endRowIndex; rowIndex += 1) {
      for (let columnIndex = normalizedRange.startColumnIndex; columnIndex <= normalizedRange.endColumnIndex; columnIndex += 1) {
        delete nextHighlightedCells[getChannelCanvasTableCellKey({ columnIndex, rowIndex })];
      }
    }
    persistTableMetadata({ highlightedCells: nextHighlightedCells });
    setIsColorPaletteOpen(false);
  };
  const toggleTableFilter = () => {
    setIsFilterActive((current) => {
      const next = !current;
      setTableFilterStatus(next ? '已开启筛选' : '已关闭筛选');
      if (!next) {
        setTableFilterQuery('');
      }
      return next;
    });
  };
  const normalizedTableFilterQuery = tableFilterQuery.trim().toLocaleLowerCase('zh-CN');
  const visibleTableRowEntries = tableRows
    .map((row, rowIndex) => ({ row, rowIndex }))
    .filter(({ row, rowIndex }) => {
      if (rowIndex === 0 || !isFilterActive || normalizedTableFilterQuery.length === 0) {
        return true;
      }

      return row.some((cell) => cell.toLocaleLowerCase('zh-CN').includes(normalizedTableFilterQuery));
    });
  const selectedRangeForRender = selectedTableRange ? normalizeChannelCanvasTableRange(selectedTableRange) : undefined;
  const filteredBodyRowCount = visibleTableRowEntries.filter(({ rowIndex }) => rowIndex > 0).length;
  const totalBodyRowCount = Math.max(0, tableRows.length - 1);
  const isTableEditing = Boolean(activeTableCell);
  const isCellInSelectedRange = (cell: ChannelCanvasTableCellPosition) => {
    if (!selectedRangeForRender) {
      return false;
    }

    return (
      cell.rowIndex >= selectedRangeForRender.startRowIndex &&
      cell.rowIndex <= selectedRangeForRender.endRowIndex &&
      cell.columnIndex >= selectedRangeForRender.startColumnIndex &&
      cell.columnIndex <= selectedRangeForRender.endColumnIndex
    );
  };
  const isTableRowSelected = (rowIndex: number) =>
    Boolean(
      selectedRangeForRender &&
        rowIndex >= selectedRangeForRender.startRowIndex &&
        rowIndex <= selectedRangeForRender.endRowIndex &&
        selectedRangeForRender.startColumnIndex === 0 &&
        selectedRangeForRender.endColumnIndex === tableColumnCount - 1,
    );
  const isTableColumnSelected = (columnIndex: number) =>
    Boolean(
      selectedRangeForRender &&
        columnIndex >= selectedRangeForRender.startColumnIndex &&
        columnIndex <= selectedRangeForRender.endColumnIndex &&
        selectedRangeForRender.startRowIndex === 0 &&
        selectedRangeForRender.endRowIndex === tableRows.length - 1,
    );
  const tableSelectionSummary = (() => {
    if (!selectedRangeForRender) {
      return activeTableCell
        ? `已选第 ${activeTableCell.rowIndex + 1} 行第 ${activeTableCell.columnIndex + 1} 列`
        : '未选择单元格';
    }

    const selectedRowCount = selectedRangeForRender.endRowIndex - selectedRangeForRender.startRowIndex + 1;
    const selectedColumnCount = selectedRangeForRender.endColumnIndex - selectedRangeForRender.startColumnIndex + 1;

    const isExplicitRowSelection = tableSelectionMode === 'row';
    const isExplicitColumnSelection = tableSelectionMode === 'column';

    if (tableSelectionMode === 'table') {
      return '已选整张表格';
    }

    if (isExplicitRowSelection) {
      return `已选 ${selectedRowCount} 行`;
    }

    if (isExplicitColumnSelection) {
      return `已选 ${selectedColumnCount} 列`;
    }

    if (selectedRowCount === 1 && selectedColumnCount === 1) {
      return `已选第 ${selectedRangeForRender.startRowIndex + 1} 行第 ${selectedRangeForRender.startColumnIndex + 1} 列`;
    }

    return `已选 ${selectedRowCount} 行 x ${selectedColumnCount} 列`;
  })();
  const maxTrendValue = Math.max(1, ...(trendChartValues ?? [1]));
  const tableEditorClassName = [
    'slack-canvas-table-editor',
    'responsive',
    isTableEditing ? 'editing' : 'viewing',
    `vertical-${verticalAlign}`,
    hasLeftHeaderColumn ? 'has-row-header' : '',
    isFilterActive ? 'filter-active' : '',
    isSelectingTableRange ? 'selecting-range' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const renderScopedTableToolIcon = (scope: 'column' | 'row', actionIcon: ReactNode) => (
    <span className={`slack-canvas-table-tool-glyph ${scope}`} aria-hidden="true">
      {scope === 'row' ? <Rows3 className="slack-canvas-table-tool-scope" size={18} /> : <Columns3 className="slack-canvas-table-tool-scope" size={18} />}
      <span className="slack-canvas-table-tool-badge">{actionIcon}</span>
    </span>
  );
  const tableToolbarActions: Array<{
    active?: boolean;
    alignAxis?: 'vertical';
    disabled?: boolean;
    icon: ReactNode;
    label: string;
    onClick: () => void;
    separatorAfter?: boolean;
  }> = [
    {
      icon: <ArrowUpFromLine size={17} aria-hidden="true" />,
      label: '在当前行上方插入行',
      onClick: () => {
        const selectedCell = getSelectedTableCell();
        if (selectedCell) {
          insertTableRowAt(selectedCell.rowIndex);
        }
      },
    },
    {
      icon: <ArrowDownFromLine size={17} aria-hidden="true" />,
      label: '在当前行下方插入行',
      onClick: () => {
        const selectedCell = getSelectedTableCell();
        if (selectedCell) {
          insertTableRowAfter(selectedCell.rowIndex);
        }
      },
    },
    {
      icon: renderScopedTableToolIcon('row', <Trash2 size={10} />),
      label: '删除当前行',
      onClick: deleteCurrentTableRow,
      separatorAfter: true,
    },
    { icon: renderScopedTableToolIcon('row', <Scissors size={10} />), label: '剪切当前行', onClick: cutCurrentTableRow },
    { icon: renderScopedTableToolIcon('row', <Copy size={10} />), label: '复制当前行', onClick: copyCurrentTableRow },
    {
      disabled: tableClipboard?.kind !== 'row',
      icon: renderScopedTableToolIcon('row', <Clipboard size={10} />),
      label: '粘贴行到下方',
      onClick: pasteTableRowBelow,
      separatorAfter: true,
    },
    { icon: renderScopedTableToolIcon('column', <Scissors size={10} />), label: '剪切当前列', onClick: cutCurrentTableColumn },
    { icon: renderScopedTableToolIcon('column', <Copy size={10} />), label: '复制当前列', onClick: copyCurrentTableColumn },
    {
      disabled: tableClipboard?.kind !== 'column',
      icon: renderScopedTableToolIcon('column', <Clipboard size={10} />),
      label: '粘贴列到右方',
      onClick: pasteTableColumnRight,
      separatorAfter: true,
    },
    {
      icon: <TableColumnsSplit size={17} aria-hidden="true" />,
      label: '在当前列左侧插入列',
      onClick: () => {
        const selectedCell = getSelectedTableCell();
        if (selectedCell) {
          insertTableColumnAt(selectedCell.columnIndex);
        }
      },
    },
    { icon: <Columns3 size={17} aria-hidden="true" />, label: '在当前列右侧插入列', onClick: insertTableColumnAfter },
    {
      icon: renderScopedTableToolIcon('column', <Trash2 size={10} />),
      label: '删除当前列',
      onClick: deleteCurrentTableColumn,
      separatorAfter: true,
    },
    { icon: <TableCellsMerge size={17} aria-hidden="true" />, label: '合并选中单元格', onClick: mergeSelectedTableCells },
    { icon: <TableCellsSplit size={17} aria-hidden="true" />, label: '分割当前单元格', onClick: splitCurrentTableCell, separatorAfter: true },
    {
      active: verticalAlign === 'top',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyStart size={17} aria-hidden="true" />,
      label: '单元格内容靠上',
      onClick: () => persistTableMetadata({ verticalAlign: 'top' }),
    },
    {
      active: verticalAlign === 'middle',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyCenter size={17} aria-hidden="true" />,
      label: '单元格内容垂直居中',
      onClick: () => persistTableMetadata({ verticalAlign: 'middle' }),
    },
    {
      active: verticalAlign === 'bottom',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyEnd size={17} aria-hidden="true" />,
      label: '单元格内容靠下',
      onClick: () => persistTableMetadata({ verticalAlign: 'bottom' }),
      separatorAfter: true,
    },
    { icon: <PanelTop size={17} aria-hidden="true" />, label: '设置当前行为标题行', onClick: setCurrentRowAsHeader },
    {
      active: hasLeftHeaderColumn,
      icon: <PanelLeft size={17} aria-hidden="true" />,
      label: '设置最左列为标题列',
      onClick: () => persistTableMetadata({ hasLeftHeaderColumn: !hasLeftHeaderColumn }),
      separatorAfter: true,
    },
    { active: isFilterActive, icon: <ListFilter size={17} aria-hidden="true" />, label: '筛选', onClick: toggleTableFilter },
    { icon: <ArrowUpDown size={17} aria-hidden="true" />, label: '转置表格', onClick: transposeTable },
    {
      icon: <ChartNoAxesCombined size={17} aria-hidden="true" />,
      label: '根据选中序列创建趋势图',
      onClick: createTrendChartFromSelection,
      separatorAfter: true,
    },
    { icon: <Table2 size={17} aria-hidden="true" />, label: '复制表格', onClick: copyTable },
    {
      icon: (
        <>
          <PaintBucket size={17} aria-hidden="true" />
          <ChevronDown className="slack-canvas-table-toolbar-chevron" size={11} aria-hidden="true" />
        </>
      ),
      label: '设置选中单元格底色',
      onClick: () => setIsColorPaletteOpen((current) => !current),
    },
    {
      disabled: !onDeleteBlock,
      icon: <Grid2x2X size={17} aria-hidden="true" />,
      label: '删除表格',
      onClick: () => onDeleteBlock?.(block.id),
    },
  ];
  const renderReadOnlyTable = (variant: string) => (
    <table aria-label={`表格：${blockTitle}`} className={`slack-canvas-table-readonly ${variant}`}>
      <colgroup>
        {Array.from({ length: tableColumnCount }, (_, columnIndex) => (
          <col
            data-table-column-index={columnIndex}
            key={`${block.id}-${variant}-table-column-width-${columnIndex}`}
            style={{ width: `${getTableColumnWidth(columnIndex)}px` }}
          />
        ))}
      </colgroup>
      <tbody>
        {visibleTableRowEntries.map(({ row, rowIndex }) => (
          <tr
            className={rowIndex === 0 ? 'header-row' : undefined}
            data-table-row-index={rowIndex}
            key={`${block.id}-${variant}-table-row-${rowIndex}`}
            style={{ height: `${getTableRowHeight(rowIndex)}px` }}
          >
            {Array.from({ length: tableColumnCount }, (_, columnIndex) => {
              const cell = row[columnIndex] ?? '';
              const cellPosition = { columnIndex, rowIndex };
              if (isCellCoveredByMerge(cellPosition)) {
                return null;
              }
              const CellTag = rowIndex === 0 || (hasLeftHeaderColumn && columnIndex === 0) ? 'th' : 'td';
              const cellKey = getChannelCanvasTableCellKey(cellPosition);
              const mergedCell = getMergedCellForRender(cellPosition);
              const highlightColor = highlightedTableCells[cellKey];
              const cellClassName = [
                'slack-canvas-table-data-cell',
                rowIndex === 0 ? 'column-header-cell' : '',
                hasLeftHeaderColumn && columnIndex === 0 ? 'row-header-cell' : '',
                highlightColor ? `highlight-${highlightColor}` : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <CellTag
                  className={cellClassName}
                  colSpan={mergedCell?.columnSpan}
                  key={`${block.id}-${variant}-table-cell-${rowIndex}-${columnIndex}`}
                  rowSpan={mergedCell?.rowSpan}
                >
                  <div className="slack-canvas-table-readonly-cell">{cell || '\u00a0'}</div>
                </CellTag>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div
      className={tableEditorClassName}
      onFocus={onSelect}
      onPointerDown={onSelect}
      ref={tableEditorRef}
      style={tableWidth ? ({ '--slack-canvas-table-width': `${tableWidth}px` } as CSSProperties) : undefined}
    >
      {isTableEditing ? (
        <div className="slack-canvas-table-toolbar responsive" role="toolbar" aria-label={`表格工具：${blockTitle}`}>
          {tableToolbarActions.map((action) => (
            <Fragment key={action.label}>
              <button
                aria-label={`${action.label}：${blockTitle}`}
                aria-pressed={action.active}
                data-align-axis={action.alignAxis}
                disabled={action.disabled}
                onClick={action.onClick}
                onMouseDown={(event) => event.preventDefault()}
                title={action.label}
                type="button"
              >
                {action.icon}
              </button>
              {action.separatorAfter ? <span className="slack-canvas-table-toolbar-separator" aria-hidden="true" /> : null}
            </Fragment>
          ))}
        </div>
      ) : null}
      {isColorPaletteOpen ? (
        <div className="slack-canvas-table-color-palette" role="menu" aria-label={`表格底色：${blockTitle}`}>
          <button
            aria-label={`清除底色：${blockTitle}`}
            className="slack-canvas-table-color-swatch clear"
            onClick={clearSelectedCellColor}
            onMouseDown={(event) => event.preventDefault()}
            title="清除底色"
            type="button"
          >
            <span>清除</span>
          </button>
          {channelCanvasTableHighlightColorOptions.map((option) => (
            <button
              aria-label={`设置底色为${option.label}：${blockTitle}`}
              className={`slack-canvas-table-color-swatch ${option.color}`}
              key={option.color}
              onClick={() => applySelectedCellColor(option.color)}
              onMouseDown={(event) => event.preventDefault()}
              title={option.label}
              type="button"
            >
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      ) : null}
      <span className="slack-canvas-table-status" role="status" aria-label="表格复制状态">
        {tableClipboardStatus}
      </span>
      <span className="slack-canvas-table-status" role="status" aria-label="表格筛选状态">
        {tableFilterStatus}
      </span>
      <span className="slack-canvas-table-status" role="status" aria-label="表格选区">
        {tableSelectionSummary}
      </span>
      {isFilterActive && isTableEditing ? (
        <div className="slack-canvas-table-filter-bar">
          <Search size={15} aria-hidden="true" />
          <input
            aria-label={`筛选表格：${blockTitle}`}
            className="slack-canvas-table-filter-input"
            onChange={(event) => setTableFilterQuery(event.target.value)}
            placeholder="输入关键词筛选行"
            type="text"
            value={tableFilterQuery}
          />
          <span className="slack-canvas-table-filter-count" role="status" aria-label="表格筛选结果">
            显示 {filteredBodyRowCount} / {totalBodyRowCount} 行
          </span>
          {tableFilterQuery ? (
            <button
              aria-label={`清空筛选：${blockTitle}`}
              className="slack-canvas-table-filter-clear"
              onClick={() => setTableFilterQuery('')}
              onMouseDown={(event) => event.preventDefault()}
              title="清空筛选"
              type="button"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}
      {!isTableEditing ? (
        <div className="slack-canvas-table-view-actions">
          <button
            aria-label={`最大化表格：${blockTitle}`}
            onClick={() => setIsTableMaximized(true)}
            onMouseDown={(event) => event.preventDefault()}
            title="最大化表格"
            type="button"
          >
            <Maximize2 size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}
      <div className="slack-canvas-table-viewport">
        <table aria-label={`表格：${blockTitle}`} onPointerLeave={stopTableRangeSelection} onPointerUp={stopTableRangeSelection}>
        <colgroup>
          {isTableEditing ? <col className="slack-canvas-table-row-number-col" /> : null}
          {Array.from({ length: tableColumnCount }, (_, columnIndex) => (
            <col
              data-table-column-index={columnIndex}
              key={`${block.id}-table-column-width-${columnIndex}`}
              style={{ width: `${getTableColumnWidth(columnIndex)}px` }}
            />
          ))}
        </colgroup>
        {isTableEditing ? (
          <thead>
            <tr className="slack-canvas-table-column-selector-row">
              <th className="slack-canvas-table-selector-cell slack-canvas-table-corner-selector" scope="col">
                <button
                  aria-label={`选择整张表格：${blockTitle}`}
                  onClick={selectEntireTable}
                  onMouseDown={(event) => event.preventDefault()}
                  title="选择整张表格"
                  type="button"
                >
                  <Table2 size={14} aria-hidden="true" />
                </button>
              </th>
              {Array.from({ length: tableColumnCount }, (_, columnIndex) => (
                <th
                  className={`slack-canvas-table-selector-cell${isTableColumnSelected(columnIndex) ? ' selected' : ''}`}
                  key={`${block.id}-table-column-selector-${columnIndex}`}
                  scope="col"
                >
                  <button
                    aria-label={`选择第 ${columnIndex + 1} 列：${blockTitle}`}
                    onClick={() => selectTableColumn(columnIndex)}
                    onMouseDown={(event) => event.preventDefault()}
                    title={`选择第 ${columnIndex + 1} 列`}
                    type="button"
                  >
                    <Columns3 size={12} aria-hidden="true" />
                    <span>{columnIndex + 1}</span>
                  </button>
                  <span
                    aria-label={`调整第 ${columnIndex + 1} 列宽度：${blockTitle}`}
                    className="slack-canvas-table-column-resize-handle"
                    onPointerDown={(event) => startTableColumnResize(columnIndex, event)}
                    role="separator"
                    tabIndex={0}
                  />
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {visibleTableRowEntries.map(({ row, rowIndex }) => (
            <tr
              className={rowIndex === 0 ? 'header-row' : undefined}
              data-table-row-index={rowIndex}
              key={`${block.id}-table-row-${rowIndex}`}
              style={{ height: `${getTableRowHeight(rowIndex)}px` }}
            >
              {isTableEditing ? (
                <th className={`slack-canvas-table-selector-cell${isTableRowSelected(rowIndex) ? ' selected' : ''}`} scope="row">
                  <button
                    aria-label={`选择第 ${rowIndex + 1} 行：${blockTitle}`}
                    onClick={() => selectTableRow(rowIndex)}
                    onMouseDown={(event) => event.preventDefault()}
                    title={`选择第 ${rowIndex + 1} 行`}
                    type="button"
                  >
                    <Rows3 size={12} aria-hidden="true" />
                    <span>{rowIndex + 1}</span>
                  </button>
                  <span
                    aria-label={`调整第 ${rowIndex + 1} 行高度：${blockTitle}`}
                    className="slack-canvas-table-row-resize-handle"
                    onPointerDown={(event) => startTableRowResize(rowIndex, event)}
                    role="separator"
                    tabIndex={0}
                  />
                </th>
              ) : null}
              {Array.from({ length: tableColumnCount }, (_, columnIndex) => {
                const cell = row[columnIndex] ?? '';
                const cellPosition = { columnIndex, rowIndex };
                if (isCellCoveredByMerge(cellPosition)) {
                  return null;
                }
                const CellTag = rowIndex === 0 || (hasLeftHeaderColumn && columnIndex === 0) ? 'th' : 'td';
                const cellKey = getChannelCanvasTableCellKey(cellPosition);
                const mergedCell = getMergedCellForRender(cellPosition);
                const highlightColor = highlightedTableCells[cellKey];
                const cellClassName = [
                  'slack-canvas-table-data-cell',
                  rowIndex === 0 ? 'column-header-cell' : '',
                  hasLeftHeaderColumn && columnIndex === 0 ? 'row-header-cell' : '',
                  isCellInSelectedRange(cellPosition) ? 'selected' : '',
                  highlightColor ? `highlight-${highlightColor}` : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <CellTag
                    className={cellClassName}
                    colSpan={mergedCell?.columnSpan}
                    data-table-column-index={columnIndex}
                    data-table-row-index={rowIndex}
                    key={`${block.id}-table-cell-${rowIndex}-${columnIndex}`}
                    rowSpan={mergedCell?.rowSpan}
                  >
                    <textarea
                      aria-label={`表格单元格：第 ${rowIndex + 1} 行第 ${columnIndex + 1} 列`}
                      onChange={(event) => updateTableCell(rowIndex, columnIndex, event.target.value, event.currentTarget)}
                      onInput={(event) => resizeTableTextarea(event.currentTarget)}
                      onKeyDown={(event) => handleTableCellKeyDown(event, cellPosition)}
                      onFocus={() => {
                        if (skipNextFocusSelectionRef.current) {
                          skipNextFocusSelectionRef.current = false;
                          return;
                        }

                        onSelect?.();
                        selectTableCell(cellPosition);
                      }}
                      onMouseDown={(event) => {
                        if (isSelectingTableRangeRef.current) {
                          return;
                        }

                        startTableRangeSelection(cellPosition, event);
                      }}
                      onPointerDown={(event) => startTableRangeSelection(cellPosition, event)}
                      onPointerEnter={() => {
                        if (!isSelectingTableRangeRef.current) {
                          return;
                        }

                        selectTableCell(cellPosition, true, tableSelectionAnchorRef.current);
                      }}
                      onPointerUp={stopTableRangeSelection}
                      ref={(element) => {
                        tableInputRefs.current[rowIndex] = tableInputRefs.current[rowIndex] ?? [];
                        tableInputRefs.current[rowIndex][columnIndex] = element;
                        resizeTableTextarea(element);
                      }}
                      rows={1}
                      value={cell}
                    />
                  </CellTag>
                );
              })}
            </tr>
          ))}
        </tbody>
        </table>
      </div>
      <span
        aria-label={`调整表格宽度：${blockTitle}`}
        className="slack-canvas-table-width-resize-handle"
        onPointerDown={startTableWidthResize}
        role="separator"
        tabIndex={0}
      />
      {trendChartValues ? (
        <svg
          aria-label={`表格趋势图：${blockTitle}`}
          className="slack-canvas-table-trend-chart"
          role="img"
          viewBox="0 0 180 56"
        >
          {trendChartValues.map((value, index) => {
            const barHeight = Math.max(4, (value / maxTrendValue) * 42);
            const x = 12 + index * 24;
            const y = 48 - barHeight;

            return <rect height={barHeight} key={`${value}-${index}`} rx="2" width="14" x={x} y={y} />;
          })}
        </svg>
      ) : null}
      {isTableMaximized && typeof document !== 'undefined'
        ? createPortal(
        <div
          aria-label={`表格最大化：${blockTitle}`}
          aria-modal="true"
          className="slack-canvas-table-maximized-layer"
          role="dialog"
          style={tableWidth ? ({ '--slack-canvas-table-width': `${tableWidth}px` } as CSSProperties) : undefined}
        >
          <header className="slack-canvas-table-maximized-header">
            <div>
              <span>表格预览</span>
              <strong>{blockTitle}</strong>
            </div>
            <button
              aria-label={`退出表格最大化：${blockTitle}`}
              onClick={() => setIsTableMaximized(false)}
              type="button"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </header>
          <div className="slack-canvas-table-maximized-viewport">{renderReadOnlyTable('maximized')}</div>
        </div>,
          document.body,
        )
        : null}
    </div>
  );
}
