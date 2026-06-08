import type { Dispatch, PointerEvent, SetStateAction } from 'react';

import {
  defaultChannelCanvasTableColumnWidth,
  defaultChannelCanvasTableRowHeight,
  defaultChannelCanvasTableWidth,
  minimumChannelCanvasTableColumnWidth,
  minimumChannelCanvasTableRowHeight,
  minimumChannelCanvasTableWidth,
} from './channelCanvasTableModel';

type TableIndexedSizes = Record<number, number>;

export function useChannelCanvasTableResize({
  columnWidths,
  rowHeights,
  tableWidth,
  setColumnWidths,
  setRowHeights,
  setTableWidth,
  onCommitColumnWidths,
  onCommitRowHeights,
  onCommitTableWidth,
}: {
  columnWidths: TableIndexedSizes;
  rowHeights: TableIndexedSizes;
  tableWidth?: number;
  setColumnWidths: Dispatch<SetStateAction<TableIndexedSizes>>;
  setRowHeights: Dispatch<SetStateAction<TableIndexedSizes>>;
  setTableWidth: Dispatch<SetStateAction<number | undefined>>;
  onCommitColumnWidths: (columnWidths: TableIndexedSizes) => void;
  onCommitRowHeights: (rowHeights: TableIndexedSizes) => void;
  onCommitTableWidth: (tableWidth: number) => void;
}) {
  const getTableColumnWidth = (columnIndex: number) =>
    columnWidths[columnIndex] ?? defaultChannelCanvasTableColumnWidth;
  const getTableRowHeight = (rowIndex: number) => rowHeights[rowIndex] ?? defaultChannelCanvasTableRowHeight;

  const startTableColumnResize = (columnIndex: number, event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const ownerDocument = event.currentTarget.ownerDocument;
    const startX = event.clientX;
    const startWidth = getTableColumnWidth(columnIndex);
    let nextWidth = startWidth;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextWidth = Math.max(minimumChannelCanvasTableColumnWidth, startWidth + moveEvent.clientX - startX);
      setColumnWidths((current) => ({ ...current, [columnIndex]: nextWidth }));
    };
    const handlePointerUp = () => {
      ownerDocument.removeEventListener('pointermove', handlePointerMove);
      const nextColumnWidths = { ...columnWidths, [columnIndex]: nextWidth };
      setColumnWidths(nextColumnWidths);
      onCommitColumnWidths(nextColumnWidths);
    };

    ownerDocument.addEventListener('pointermove', handlePointerMove);
    ownerDocument.addEventListener('pointerup', handlePointerUp, { once: true });
  };

  const startTableRowResize = (rowIndex: number, event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const ownerDocument = event.currentTarget.ownerDocument;
    const startY = event.clientY;
    const startHeight = getTableRowHeight(rowIndex);
    let nextHeight = startHeight;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextHeight = Math.max(minimumChannelCanvasTableRowHeight, startHeight + moveEvent.clientY - startY);
      setRowHeights((current) => ({ ...current, [rowIndex]: nextHeight }));
    };
    const handlePointerUp = () => {
      ownerDocument.removeEventListener('pointermove', handlePointerMove);
      const nextRowHeights = { ...rowHeights, [rowIndex]: nextHeight };
      setRowHeights(nextRowHeights);
      onCommitRowHeights(nextRowHeights);
    };

    ownerDocument.addEventListener('pointermove', handlePointerMove);
    ownerDocument.addEventListener('pointerup', handlePointerUp, { once: true });
  };

  const startTableWidthResize = (event: PointerEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const ownerDocument = event.currentTarget.ownerDocument;
    const startX = event.clientX;
    const startWidth = tableWidth ?? defaultChannelCanvasTableWidth;
    let nextWidth = startWidth;
    const handlePointerMove = (moveEvent: globalThis.PointerEvent) => {
      nextWidth = Math.max(minimumChannelCanvasTableWidth, startWidth + moveEvent.clientX - startX);
      setTableWidth(nextWidth);
    };
    const handlePointerUp = () => {
      ownerDocument.removeEventListener('pointermove', handlePointerMove);
      setTableWidth(nextWidth);
      onCommitTableWidth(nextWidth);
    };

    ownerDocument.addEventListener('pointermove', handlePointerMove);
    ownerDocument.addEventListener('pointerup', handlePointerUp, { once: true });
  };

  return {
    getTableColumnWidth,
    getTableRowHeight,
    startTableColumnResize,
    startTableRowResize,
    startTableWidthResize,
  };
}
