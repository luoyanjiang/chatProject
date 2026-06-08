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
  PaintBucket,
  PanelLeft,
  PanelTop,
  Scissors,
  Table2,
  TableCellsMerge,
  TableCellsSplit,
  TableColumnsSplit,
  Trash2,
} from 'lucide-react';

import {
  ChannelCanvasTableScopedToolIcon,
  type ChannelCanvasTableToolbarAction,
} from './ChannelCanvasTableToolbar';
import type {
  ChannelCanvasTableClipboard,
  ChannelCanvasTableVerticalAlign,
} from './channelCanvasTableModel';

export function buildChannelCanvasTableToolbarActions({
  clipboardKind,
  hasLeftHeaderColumn,
  isFilterActive,
  verticalAlign,
  onCopyColumn,
  onCopyRow,
  onCopyTable,
  onCreateTrendChart,
  onCutColumn,
  onCutRow,
  onDeleteColumn,
  onDeleteRow,
  onDeleteTable,
  onInsertColumnLeft,
  onInsertColumnRight,
  onInsertRowAbove,
  onInsertRowBelow,
  onMergeCells,
  onPasteColumnRight,
  onPasteRowBelow,
  onSetCurrentRowAsHeader,
  onSetLeftHeaderColumn,
  onSetVerticalAlign,
  onSplitCell,
  onToggleColorPalette,
  onToggleFilter,
  onTransposeTable,
}: {
  clipboardKind?: ChannelCanvasTableClipboard['kind'];
  hasLeftHeaderColumn: boolean;
  isFilterActive: boolean;
  verticalAlign: ChannelCanvasTableVerticalAlign;
  onCopyColumn: () => void;
  onCopyRow: () => void;
  onCopyTable: () => void;
  onCreateTrendChart: () => void;
  onCutColumn: () => void;
  onCutRow: () => void;
  onDeleteColumn: () => void;
  onDeleteRow: () => void;
  onDeleteTable?: () => void;
  onInsertColumnLeft: () => void;
  onInsertColumnRight: () => void;
  onInsertRowAbove: () => void;
  onInsertRowBelow: () => void;
  onMergeCells: () => void;
  onPasteColumnRight: () => void;
  onPasteRowBelow: () => void;
  onSetCurrentRowAsHeader: () => void;
  onSetLeftHeaderColumn: () => void;
  onSetVerticalAlign: (align: ChannelCanvasTableVerticalAlign) => void;
  onSplitCell: () => void;
  onToggleColorPalette: () => void;
  onToggleFilter: () => void;
  onTransposeTable: () => void;
}): ChannelCanvasTableToolbarAction[] {
  return [
    {
      icon: <ArrowUpFromLine size={17} aria-hidden="true" />,
      label: '在当前行上方插入行',
      onClick: onInsertRowAbove,
    },
    {
      icon: <ArrowDownFromLine size={17} aria-hidden="true" />,
      label: '在当前行下方插入行',
      onClick: onInsertRowBelow,
    },
    {
      icon: <ChannelCanvasTableScopedToolIcon actionIcon={<Trash2 size={10} />} scope="row" />,
      label: '删除当前行',
      onClick: onDeleteRow,
      separatorAfter: true,
    },
    {
      icon: <ChannelCanvasTableScopedToolIcon actionIcon={<Scissors size={10} />} scope="row" />,
      label: '剪切当前行',
      onClick: onCutRow,
    },
    {
      icon: <ChannelCanvasTableScopedToolIcon actionIcon={<Copy size={10} />} scope="row" />,
      label: '复制当前行',
      onClick: onCopyRow,
    },
    {
      disabled: clipboardKind !== 'row',
      icon: <ChannelCanvasTableScopedToolIcon actionIcon={<Clipboard size={10} />} scope="row" />,
      label: '粘贴行到下方',
      onClick: onPasteRowBelow,
      separatorAfter: true,
    },
    {
      icon: <ChannelCanvasTableScopedToolIcon actionIcon={<Scissors size={10} />} scope="column" />,
      label: '剪切当前列',
      onClick: onCutColumn,
    },
    {
      icon: <ChannelCanvasTableScopedToolIcon actionIcon={<Copy size={10} />} scope="column" />,
      label: '复制当前列',
      onClick: onCopyColumn,
    },
    {
      disabled: clipboardKind !== 'column',
      icon: <ChannelCanvasTableScopedToolIcon actionIcon={<Clipboard size={10} />} scope="column" />,
      label: '粘贴列到右方',
      onClick: onPasteColumnRight,
      separatorAfter: true,
    },
    {
      icon: <TableColumnsSplit size={17} aria-hidden="true" />,
      label: '在当前列左侧插入列',
      onClick: onInsertColumnLeft,
    },
    {
      icon: <Columns3 size={17} aria-hidden="true" />,
      label: '在当前列右侧插入列',
      onClick: onInsertColumnRight,
    },
    {
      icon: <ChannelCanvasTableScopedToolIcon actionIcon={<Trash2 size={10} />} scope="column" />,
      label: '删除当前列',
      onClick: onDeleteColumn,
      separatorAfter: true,
    },
    {
      icon: <TableCellsMerge size={17} aria-hidden="true" />,
      label: '合并选中单元格',
      onClick: onMergeCells,
    },
    {
      icon: <TableCellsSplit size={17} aria-hidden="true" />,
      label: '分割当前单元格',
      onClick: onSplitCell,
      separatorAfter: true,
    },
    {
      active: verticalAlign === 'top',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyStart size={17} aria-hidden="true" />,
      label: '单元格内容靠上',
      onClick: () => onSetVerticalAlign('top'),
    },
    {
      active: verticalAlign === 'middle',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyCenter size={17} aria-hidden="true" />,
      label: '单元格内容垂直居中',
      onClick: () => onSetVerticalAlign('middle'),
    },
    {
      active: verticalAlign === 'bottom',
      alignAxis: 'vertical',
      icon: <AlignVerticalJustifyEnd size={17} aria-hidden="true" />,
      label: '单元格内容靠下',
      onClick: () => onSetVerticalAlign('bottom'),
      separatorAfter: true,
    },
    {
      icon: <PanelTop size={17} aria-hidden="true" />,
      label: '设置当前行为标题行',
      onClick: onSetCurrentRowAsHeader,
    },
    {
      active: hasLeftHeaderColumn,
      icon: <PanelLeft size={17} aria-hidden="true" />,
      label: '设置最左列为标题列',
      onClick: onSetLeftHeaderColumn,
      separatorAfter: true,
    },
    {
      active: isFilterActive,
      icon: <ListFilter size={17} aria-hidden="true" />,
      label: '筛选',
      onClick: onToggleFilter,
    },
    {
      icon: <ArrowUpDown size={17} aria-hidden="true" />,
      label: '转置表格',
      onClick: onTransposeTable,
    },
    {
      icon: <ChartNoAxesCombined size={17} aria-hidden="true" />,
      label: '根据选中序列创建趋势图',
      onClick: onCreateTrendChart,
      separatorAfter: true,
    },
    {
      icon: <Table2 size={17} aria-hidden="true" />,
      label: '复制表格',
      onClick: onCopyTable,
    },
    {
      icon: (
        <>
          <PaintBucket size={17} aria-hidden="true" />
          <ChevronDown className="slack-canvas-table-toolbar-chevron" size={11} aria-hidden="true" />
        </>
      ),
      label: '设置选中单元格底色',
      onClick: onToggleColorPalette,
    },
    {
      disabled: !onDeleteTable,
      icon: <Grid2x2X size={17} aria-hidden="true" />,
      label: '删除表格',
      onClick: onDeleteTable ?? (() => undefined),
    },
  ];
}
