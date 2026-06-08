import { type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

import { getChannelCanvasTableCellKey } from './channelCanvasTableModel';
import type {
  ChannelCanvasTableCellPosition,
  ChannelCanvasTableHighlightColor,
  ChannelCanvasTableMergedCell,
} from './channelCanvasTableModel';

export interface ChannelCanvasVisibleTableRowEntry {
  row: string[];
  rowIndex: number;
}

export function ChannelCanvasTableReadOnlyView({
  blockId,
  blockTitle,
  columnCount,
  getColumnWidth,
  getMergedCellForRender,
  getRowHeight,
  hasLeftHeaderColumn,
  highlightedCells,
  isCellCoveredByMerge,
  rows,
  variant,
}: {
  blockId: string;
  blockTitle: string;
  columnCount: number;
  getColumnWidth: (columnIndex: number) => number;
  getMergedCellForRender: (cell: ChannelCanvasTableCellPosition) => ChannelCanvasTableMergedCell | undefined;
  getRowHeight: (rowIndex: number) => number;
  hasLeftHeaderColumn: boolean;
  highlightedCells: Record<string, ChannelCanvasTableHighlightColor>;
  isCellCoveredByMerge: (cell: ChannelCanvasTableCellPosition) => boolean;
  rows: ChannelCanvasVisibleTableRowEntry[];
  variant: string;
}) {
  return (
    <table aria-label={`表格：${blockTitle}`} className={`slack-canvas-table-readonly ${variant}`}>
      <colgroup>
        {Array.from({ length: columnCount }, (_, columnIndex) => (
          <col
            data-table-column-index={columnIndex}
            key={`${blockId}-${variant}-table-column-width-${columnIndex}`}
            style={{ width: `${getColumnWidth(columnIndex)}px` }}
          />
        ))}
      </colgroup>
      <tbody>
        {rows.map(({ row, rowIndex }) => (
          <tr
            className={rowIndex === 0 ? 'header-row' : undefined}
            data-table-row-index={rowIndex}
            key={`${blockId}-${variant}-table-row-${rowIndex}`}
            style={{ height: `${getRowHeight(rowIndex)}px` }}
          >
            {Array.from({ length: columnCount }, (_, columnIndex) => {
              const cell = row[columnIndex] ?? '';
              const cellPosition = { columnIndex, rowIndex };
              if (isCellCoveredByMerge(cellPosition)) {
                return null;
              }
              const CellTag = rowIndex === 0 || (hasLeftHeaderColumn && columnIndex === 0) ? 'th' : 'td';
              const cellKey = getChannelCanvasTableCellKey(cellPosition);
              const mergedCell = getMergedCellForRender(cellPosition);
              const highlightColor = highlightedCells[cellKey];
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
                  key={`${blockId}-${variant}-table-cell-${rowIndex}-${columnIndex}`}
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
}

export function ChannelCanvasTableMaximizedDialog({
  blockId,
  blockTitle,
  columnCount,
  getColumnWidth,
  getMergedCellForRender,
  getRowHeight,
  hasLeftHeaderColumn,
  highlightedCells,
  isCellCoveredByMerge,
  isOpen,
  onClose,
  rows,
  tableWidth,
}: {
  blockId: string;
  blockTitle: string;
  columnCount: number;
  getColumnWidth: (columnIndex: number) => number;
  getMergedCellForRender: (cell: ChannelCanvasTableCellPosition) => ChannelCanvasTableMergedCell | undefined;
  getRowHeight: (rowIndex: number) => number;
  hasLeftHeaderColumn: boolean;
  highlightedCells: Record<string, ChannelCanvasTableHighlightColor>;
  isCellCoveredByMerge: (cell: ChannelCanvasTableCellPosition) => boolean;
  isOpen: boolean;
  onClose: () => void;
  rows: ChannelCanvasVisibleTableRowEntry[];
  tableWidth?: number;
}) {
  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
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
        <button aria-label={`退出表格最大化：${blockTitle}`} onClick={onClose} type="button">
          <X size={15} aria-hidden="true" />
        </button>
      </header>
      <div className="slack-canvas-table-maximized-viewport">
        <ChannelCanvasTableReadOnlyView
          blockId={blockId}
          blockTitle={blockTitle}
          columnCount={columnCount}
          getColumnWidth={getColumnWidth}
          getMergedCellForRender={getMergedCellForRender}
          getRowHeight={getRowHeight}
          hasLeftHeaderColumn={hasLeftHeaderColumn}
          highlightedCells={highlightedCells}
          isCellCoveredByMerge={isCellCoveredByMerge}
          rows={rows}
          variant="maximized"
        />
      </div>
    </div>,
    document.body,
  );
}
