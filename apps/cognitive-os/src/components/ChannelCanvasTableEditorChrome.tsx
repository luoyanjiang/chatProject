import { Maximize2, Search, X } from 'lucide-react';

export function ChannelCanvasTableStatusBar({
  clipboardStatus,
  filterStatus,
  selectionSummary,
}: {
  clipboardStatus: string;
  filterStatus: string;
  selectionSummary: string;
}) {
  return (
    <>
      <span className="slack-canvas-table-status" role="status" aria-label="表格复制状态">
        {clipboardStatus}
      </span>
      <span className="slack-canvas-table-status" role="status" aria-label="表格筛选状态">
        {filterStatus}
      </span>
      <span className="slack-canvas-table-status" role="status" aria-label="表格选区">
        {selectionSummary}
      </span>
    </>
  );
}

export function ChannelCanvasTableFilterBar({
  blockTitle,
  filteredBodyRowCount,
  query,
  totalBodyRowCount,
  onClear,
  onQueryChange,
}: {
  blockTitle: string;
  filteredBodyRowCount: number;
  query: string;
  totalBodyRowCount: number;
  onClear: () => void;
  onQueryChange: (query: string) => void;
}) {
  return (
    <div className="slack-canvas-table-filter-bar">
      <Search size={15} aria-hidden="true" />
      <input
        aria-label={`筛选表格：${blockTitle}`}
        className="slack-canvas-table-filter-input"
        onChange={(event) => onQueryChange(event.target.value)}
        placeholder="输入关键词筛选行"
        type="text"
        value={query}
      />
      <span className="slack-canvas-table-filter-count" role="status" aria-label="表格筛选结果">
        显示 {filteredBodyRowCount} / {totalBodyRowCount} 行
      </span>
      {query ? (
        <button
          aria-label={`清空筛选：${blockTitle}`}
          className="slack-canvas-table-filter-clear"
          onClick={onClear}
          onMouseDown={(event) => event.preventDefault()}
          title="清空筛选"
          type="button"
        >
          <X size={14} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function ChannelCanvasTableViewActions({
  blockTitle,
  onMaximize,
}: {
  blockTitle: string;
  onMaximize: () => void;
}) {
  return (
    <div className="slack-canvas-table-view-actions">
      <button
        aria-label={`最大化表格：${blockTitle}`}
        onClick={onMaximize}
        onMouseDown={(event) => event.preventDefault()}
        title="最大化表格"
        type="button"
      >
        <Maximize2 size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export function ChannelCanvasTableTrendChart({
  blockTitle,
  values,
}: {
  blockTitle: string;
  values: number[] | undefined;
}) {
  if (!values) {
    return null;
  }

  const maxTrendValue = Math.max(1, ...values);

  return (
    <svg
      aria-label={`表格趋势图：${blockTitle}`}
      className="slack-canvas-table-trend-chart"
      role="img"
      viewBox="0 0 180 56"
    >
      {values.map((value, index) => {
        const barHeight = Math.max(4, (value / maxTrendValue) * 42);
        const x = 12 + index * 24;
        const y = 48 - barHeight;

        return <rect height={barHeight} key={`${value}-${index}`} rx="2" width="14" x={x} y={y} />;
      })}
    </svg>
  );
}
