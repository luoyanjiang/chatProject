/**
 * 甘特图数据契约（纯类型，无 JSX）——供 GanttChart 组件与各业务适配器（domain 层）共用，
 * 避免 domain 直接引用 .tsx 组件文件。
 */

export type GanttTone = string;

export interface GanttRow {
  id: string;
  label: string;
  sublabel?: string;
  /** 起始周索引（0 起，含）。 */
  startWeek: number;
  /** 结束周索引（不含），需 > startWeek。 */
  endWeek: number;
  tone: GanttTone;
  barLabel?: string;
  /** 前置依赖行 id 列表（依赖只指向更早的行）。用于画依赖连线。 */
  dependsOn?: string[];
  /** 依赖连线是否标红（排期风险：依赖了更晚的行）。 */
  dependencyRisk?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  selectAriaLabel?: string;
}

export interface GanttDependency {
  fromId: string;
  toId: string;
  tone?: 'default' | 'risk';
}

export interface GanttMonth {
  label: string;
  /** 该月覆盖的周数。 */
  span: number;
}

export interface GanttLegendEntry {
  label: string;
  tone?: GanttTone;
  kind?: 'bar' | 'dependency';
}

export interface GanttChartProps {
  rows: GanttRow[];
  weekCount: number;
  weekLabel?: (index: number) => string;
  months?: GanttMonth[];
  /** 今天所在的（可为小数）周位置，用于画今天线；越界或省略则不画。 */
  todayWeek?: number;
  toneColors: Record<GanttTone, string>;
  legend?: GanttLegendEntry[];
  ariaLabel?: string;
  gutterWidth?: number;
  rowHeight?: number;
  emptyHint?: string;
  /**
   * 每周最小像素宽。设定后时间轴按 max(minWeekPx, 视口可用宽/周数) 铺开：
   * 周数少 → 铺满视口（与视图同宽、不显短）；周数多 → 超出视口可左右滚动（无限拖拽）。
   * 缺省 0 = 旧行为（时间轴恒等于视口宽、不滚动）。
   */
  minWeekPx?: number;
  /** 设定后，首次布局把该周位置滚动到视口中央（如「今天」周）。 */
  centerOnWeek?: number;
}
