import type {
  KeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent,
} from 'react';
import {
  Columns3,
  Rows3,
  Table2,
} from 'lucide-react';
import {
  getChannelCanvasTableCellKey,
  type ChannelCanvasTableCellPosition,
  type ChannelCanvasTableHighlightColor,
  type ChannelCanvasTableMergedCell,
} from './channelCanvasTableModel';

type VisibleTableRow = {
  row: string[];
  rowIndex: number;
};

export function ChannelCanvasTableGrid({
  blockId,
  blockTitle,
  columnCount,
  getColumnWidth,
  getMergedCellForRender,
  getRowHeight,
  hasLeftHeaderColumn,
  highlightedCells,
  isCellCoveredByMerge,
  isCellInSelectedRange,
  isColumnSelected,
  isEditing,
  isRangeSelecting,
  isRowSelected,
  onCellChange,
  onCellFocus,
  onCellInput,
  onCellKeyDown,
  onCellPointerEnter,
  onRegisterCellInput,
  onSelectColumn,
  onSelectEntireTable,
  onSelectRow,
  onStartCellRangeSelection,
  onStartColumnResize,
  onStartRowResize,
  onStopRangeSelection,
  rows,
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
  isCellInSelectedRange: (cell: ChannelCanvasTableCellPosition) => boolean;
  isColumnSelected: (columnIndex: number) => boolean;
  isEditing: boolean;
  isRangeSelecting: () => boolean;
  isRowSelected: (rowIndex: number) => boolean;
  onCellChange: (rowIndex: number, columnIndex: number, value: string, element: HTMLTextAreaElement) => void;
  onCellFocus: (cell: ChannelCanvasTableCellPosition) => void;
  onCellInput: (element: HTMLTextAreaElement) => void;
  onCellKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>, cell: ChannelCanvasTableCellPosition) => void;
  onCellPointerEnter: (cell: ChannelCanvasTableCellPosition) => void;
  onRegisterCellInput: (rowIndex: number, columnIndex: number, element: HTMLTextAreaElement | null) => void;
  onSelectColumn: (columnIndex: number) => void;
  onSelectEntireTable: () => void;
  onSelectRow: (rowIndex: number) => void;
  onStartCellRangeSelection: (
    cell: ChannelCanvasTableCellPosition,
    event: ReactMouseEvent<HTMLTextAreaElement> | PointerEvent<HTMLTextAreaElement>,
  ) => void;
  onStartColumnResize: (columnIndex: number, event: PointerEvent<HTMLElement>) => void;
  onStartRowResize: (rowIndex: number, event: PointerEvent<HTMLElement>) => void;
  onStopRangeSelection: () => void;
  rows: VisibleTableRow[];
}) {
  return (
    <div className="slack-canvas-table-viewport">
      <table aria-label={`表格：${blockTitle}`} onPointerLeave={onStopRangeSelection} onPointerUp={onStopRangeSelection}>
        <colgroup>
          {isEditing ? <col className="slack-canvas-table-row-number-col" /> : null}
          {Array.from({ length: columnCount }, (_, columnIndex) => (
            <col
              data-table-column-index={columnIndex}
              key={`${blockId}-table-column-width-${columnIndex}`}
              style={{ width: `${getColumnWidth(columnIndex)}px` }}
            />
          ))}
        </colgroup>
        {isEditing ? (
          <thead>
            <tr className="slack-canvas-table-column-selector-row">
              <th className="slack-canvas-table-selector-cell slack-canvas-table-corner-selector" scope="col">
                <button
                  aria-label={`选择整张表格：${blockTitle}`}
                  onClick={onSelectEntireTable}
                  onMouseDown={(event) => event.preventDefault()}
                  title="选择整张表格"
                  type="button"
                >
                  <Table2 size={14} aria-hidden="true" />
                </button>
              </th>
              {Array.from({ length: columnCount }, (_, columnIndex) => (
                <th
                  className={`slack-canvas-table-selector-cell${isColumnSelected(columnIndex) ? ' selected' : ''}`}
                  key={`${blockId}-table-column-selector-${columnIndex}`}
                  scope="col"
                >
                  <button
                    aria-label={`选择第 ${columnIndex + 1} 列：${blockTitle}`}
                    onClick={() => onSelectColumn(columnIndex)}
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
                    onPointerDown={(event) => onStartColumnResize(columnIndex, event)}
                    role="separator"
                    tabIndex={0}
                  />
                </th>
              ))}
            </tr>
          </thead>
        ) : null}
        <tbody>
          {rows.map(({ row, rowIndex }) => (
            <tr
              className={rowIndex === 0 ? 'header-row' : undefined}
              data-table-row-index={rowIndex}
              key={`${blockId}-table-row-${rowIndex}`}
              style={{ height: `${getRowHeight(rowIndex)}px` }}
            >
              {isEditing ? (
                <th className={`slack-canvas-table-selector-cell${isRowSelected(rowIndex) ? ' selected' : ''}`} scope="row">
                  <button
                    aria-label={`选择第 ${rowIndex + 1} 行：${blockTitle}`}
                    onClick={() => onSelectRow(rowIndex)}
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
                    onPointerDown={(event) => onStartRowResize(rowIndex, event)}
                    role="separator"
                    tabIndex={0}
                  />
                </th>
              ) : null}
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
                    key={`${blockId}-table-cell-${rowIndex}-${columnIndex}`}
                    rowSpan={mergedCell?.rowSpan}
                  >
                    <textarea
                      aria-label={`表格单元格：第 ${rowIndex + 1} 行第 ${columnIndex + 1} 列`}
                      onChange={(event) => onCellChange(rowIndex, columnIndex, event.target.value, event.currentTarget)}
                      onFocus={() => onCellFocus(cellPosition)}
                      onInput={(event) => onCellInput(event.currentTarget)}
                      onKeyDown={(event) => onCellKeyDown(event, cellPosition)}
                      onMouseDown={(event) => {
                        if (isRangeSelecting()) {
                          return;
                        }

                        onStartCellRangeSelection(cellPosition, event);
                      }}
                      onPointerDown={(event) => onStartCellRangeSelection(cellPosition, event)}
                      onPointerEnter={() => onCellPointerEnter(cellPosition)}
                      onPointerUp={onStopRangeSelection}
                      ref={(element) => onRegisterCellInput(rowIndex, columnIndex, element)}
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
  );
}
