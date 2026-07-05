import type { KeyboardEvent } from 'react';
import {
  projectQuadrantHintByKey,
  projectQuadrantLabelByKey,
  projectQuadrantValueMax,
  toProjectQuadrantPercent,
  type ProjectQuadrantChartModel,
} from '../../domain/projectQuadrantChartModel';
import { formatEvaluationValue } from '../../domain/projectPriorityCommitteeScoreModel';

const VIEW_WIDTH = 760;
const VIEW_HEIGHT = 400;
const PLOT_LEFT = 52;
const PLOT_TOP = 18;
const PLOT_RIGHT = VIEW_WIDTH - 16;
const PLOT_BOTTOM = VIEW_HEIGHT - 36;
const PLOT_WIDTH = PLOT_RIGHT - PLOT_LEFT;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

const plotX = (xPercent: number) => PLOT_LEFT + (xPercent / 100) * PLOT_WIDTH;
const plotY = (yPercent: number) => PLOT_TOP + ((100 - yPercent) / 100) * PLOT_HEIGHT;

const valueTicks = [0, projectQuadrantValueMax / 2, projectQuadrantValueMax];

/**
 * 4.4 四象限判断图（价值 x 成本散点，SVG）：象限着色为语义提示而非数据系列，
 * 项目落点单系列点色（--quadrant-dot，light #0B5CAD / dark #4C8FD2）+ 项目名直接标注
 * （S 级加粗加大），阈值虚线横竖各一条（值来自 model，标注可调），落点悬停 title 显示
 * 评估值/成本/状态明细，点击/回车选择项目由上层接线（评审抽屉或详情）。
 */
export function ProjectQuadrantChart({
  model,
  onSelectProject,
  selectedProjectId,
}: {
  model: ProjectQuadrantChartModel;
  onSelectProject?: (projectId: string) => void;
  selectedProjectId?: string;
}) {
  const thresholdX = plotX(model.thresholds.costXPercent);
  const thresholdY = plotY(model.thresholds.valueYPercent);
  const handlePointKeyDown = (projectId: string) => (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') {
      return;
    }

    event.preventDefault();
    onSelectProject?.(projectId);
  };

  return (
    <svg
      aria-label={`四象限判断图：价值 x 成本散点，共 ${model.points.length} 个项目`}
      className="project-quadrant-chart"
      role="img"
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
    >
      {/* 象限着色：语义底色（立即做/排期做/顺手做/不做），非数据系列。 */}
      <rect
        className="quadrant-fill do-now"
        height={thresholdY - PLOT_TOP}
        width={thresholdX - PLOT_LEFT}
        x={PLOT_LEFT}
        y={PLOT_TOP}
      />
      <rect
        className="quadrant-fill schedule"
        height={thresholdY - PLOT_TOP}
        width={PLOT_RIGHT - thresholdX}
        x={thresholdX}
        y={PLOT_TOP}
      />
      <rect
        className="quadrant-fill quick-fill"
        height={PLOT_BOTTOM - thresholdY}
        width={thresholdX - PLOT_LEFT}
        x={PLOT_LEFT}
        y={thresholdY}
      />
      <rect
        className="quadrant-fill avoid"
        height={PLOT_BOTTOM - thresholdY}
        width={PLOT_RIGHT - thresholdX}
        x={thresholdX}
        y={thresholdY}
      />

      {/* 象限角标签：文字用文本色，不用系列色。 */}
      <text className="quadrant-corner-label" x={PLOT_LEFT + 10} y={PLOT_TOP + 18}>
        {`${projectQuadrantLabelByKey.do_now} · ${projectQuadrantHintByKey.do_now}`}
      </text>
      <text className="quadrant-corner-label" textAnchor="end" x={PLOT_RIGHT - 10} y={PLOT_TOP + 18}>
        {`${projectQuadrantLabelByKey.schedule} · ${projectQuadrantHintByKey.schedule}`}
      </text>
      <text className="quadrant-corner-label" x={PLOT_LEFT + 10} y={PLOT_BOTTOM - 10}>
        {`${projectQuadrantLabelByKey.quick_fill} · ${projectQuadrantHintByKey.quick_fill}`}
      </text>
      <text className="quadrant-corner-label" textAnchor="end" x={PLOT_RIGHT - 10} y={PLOT_BOTTOM - 10}>
        {`${projectQuadrantLabelByKey.avoid} · ${projectQuadrantHintByKey.avoid}`}
      </text>

      {/* 坐标轴 + 纵轴刻度。 */}
      <line className="quadrant-axis" x1={PLOT_LEFT} x2={PLOT_LEFT} y1={PLOT_TOP} y2={PLOT_BOTTOM} />
      <line className="quadrant-axis" x1={PLOT_LEFT} x2={PLOT_RIGHT} y1={PLOT_BOTTOM} y2={PLOT_BOTTOM} />
      {valueTicks.map((tick) => (
        <text
          className="quadrant-tick-label"
          key={tick}
          textAnchor="end"
          x={PLOT_LEFT - 8}
          y={plotY(toProjectQuadrantPercent(tick / projectQuadrantValueMax)) + 3.5}
        >
          {tick}
        </text>
      ))}
      <text className="quadrant-axis-label" transform={`rotate(-90 14 ${PLOT_TOP + 4})`} x={14} y={PLOT_TOP + 4}>
        {model.valueAxisLabel}
      </text>
      <text className="quadrant-axis-label" textAnchor="end" x={PLOT_RIGHT} y={VIEW_HEIGHT - 8}>
        {model.costAxisLabel}
      </text>

      {/* 阈值虚线：横（价值）竖（成本）各一条，值可按委员会约定调整。 */}
      <line className="quadrant-threshold" x1={PLOT_LEFT} x2={PLOT_RIGHT} y1={thresholdY} y2={thresholdY} />
      <line className="quadrant-threshold" x1={thresholdX} x2={thresholdX} y1={PLOT_TOP} y2={PLOT_BOTTOM} />
      <text className="quadrant-threshold-label" textAnchor="end" x={PLOT_RIGHT - 8} y={thresholdY - 6}>
        {`价值阈值 ${formatEvaluationValue(model.thresholds.value)}（可调）`}
      </text>
      <text className="quadrant-threshold-label" x={thresholdX + 8} y={PLOT_BOTTOM - 28}>
        {`成本阈值 ${formatEvaluationValue(model.thresholds.cost)}（可调）`}
      </text>

      {/* 项目落点：单系列点色 + 项目名直接标注，悬停 title 明细。 */}
      {model.points.map((point) => {
        const pointX = plotX(point.xPercent);
        const pointY = plotY(point.yPercent);
        const classNames = [
          'project-quadrant-point',
          point.isSpotlight ? 'spotlight' : '',
          point.id === selectedProjectId ? 'selected' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <g
            aria-label={`矩阵选择项目：${point.label}`}
            className={classNames}
            key={point.id}
            onClick={() => onSelectProject?.(point.id)}
            onKeyDown={handlePointKeyDown(point.id)}
            role="button"
            tabIndex={0}
          >
            <title>{point.detail}</title>
            <circle className="project-quadrant-dot" cx={pointX} cy={pointY} r={point.isSpotlight ? 7 : 5.5} />
            <text
              className="project-quadrant-point-label"
              textAnchor={point.labelAnchor}
              x={point.labelAnchor === 'end' ? pointX - 12 : pointX + 12}
              y={pointY + 4}
            >
              {point.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
