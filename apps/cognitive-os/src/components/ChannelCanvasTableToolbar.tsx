import { Fragment, type ReactNode } from 'react';
import { Columns3, Rows3 } from 'lucide-react';

import {
  channelCanvasTableHighlightColorOptions,
  type ChannelCanvasTableHighlightColor,
} from './channelCanvasTableModel';

export interface ChannelCanvasTableToolbarAction {
  active?: boolean;
  alignAxis?: 'vertical';
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
  separatorAfter?: boolean;
}

export function ChannelCanvasTableScopedToolIcon({
  actionIcon,
  scope,
}: {
  actionIcon: ReactNode;
  scope: 'column' | 'row';
}) {
  return (
    <span className={`slack-canvas-table-tool-glyph ${scope}`} aria-hidden="true">
      {scope === 'row' ? (
        <Rows3 className="slack-canvas-table-tool-scope" size={18} />
      ) : (
        <Columns3 className="slack-canvas-table-tool-scope" size={18} />
      )}
      <span className="slack-canvas-table-tool-badge">{actionIcon}</span>
    </span>
  );
}

export function ChannelCanvasTableToolbar({
  actions,
  blockTitle,
  isColorPaletteOpen,
  onApplySelectedCellColor,
  onClearSelectedCellColor,
}: {
  actions: ChannelCanvasTableToolbarAction[];
  blockTitle: string;
  isColorPaletteOpen: boolean;
  onApplySelectedCellColor: (color: ChannelCanvasTableHighlightColor) => void;
  onClearSelectedCellColor: () => void;
}) {
  return (
    <>
      <div className="slack-canvas-table-toolbar responsive" role="toolbar" aria-label={`表格工具：${blockTitle}`}>
        {actions.map((action) => (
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
      {isColorPaletteOpen ? (
        <div className="slack-canvas-table-color-palette" role="menu" aria-label={`表格底色：${blockTitle}`}>
          <button
            aria-label={`清除底色：${blockTitle}`}
            className="slack-canvas-table-color-swatch clear"
            onClick={onClearSelectedCellColor}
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
              onClick={() => onApplySelectedCellColor(option.color)}
              onMouseDown={(event) => event.preventDefault()}
              title={option.label}
              type="button"
            >
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}
