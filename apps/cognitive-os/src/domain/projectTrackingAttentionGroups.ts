import type { ProjectTrackingItem } from './projectPriorityTrackingModel';

/**
 * 项目跟进「概览密表」的纯分组模型（列表页重设计：A 分组 + B 密表行）。
 *
 * 背景：原跟进列表把所有项目平铺成一张表，看不出「哪些需要跟进 / 哪些需要关注」。
 * 这里按「需处理度」把在跟进的项目动态归为三组——需关注 / 跟进中 / 可收尾——
 * 并为每行折算出确定性的「待办」「效果」信号与语气（tone），UI 只负责渲染。
 *
 * 全部复用既有确定性字段（逾期/负责人缺失/PRD 缺失计数、风险星级、需求完成度），
 * 不解析占位文案、不伪造信号。是否已回收效果由上层传入（与看板/时间线模型一致）。
 */

export type ProjectTrackingAttentionGroupKey = 'attention' | 'active' | 'finishing';

export type ProjectTrackingSignalTone = 'critical' | 'warning' | 'ok' | 'muted';

export interface ProjectTrackingAttentionRow {
  item: ProjectTrackingItem;
  group: ProjectTrackingAttentionGroupKey;
  /** 行左侧强调色：红=有硬阻塞/高风险，琥珀=待补录类，中性=健康。 */
  rowTone: 'critical' | 'warning' | 'neutral';
  stageLabel: string;
  todoLabel: string;
  todoTone: ProjectTrackingSignalTone;
  effectLabel: string;
  effectTone: ProjectTrackingSignalTone;
}

export interface ProjectTrackingAttentionGroup {
  key: ProjectTrackingAttentionGroupKey;
  label: string;
  hint: string;
  rows: ProjectTrackingAttentionRow[];
}

const GROUP_META: Record<ProjectTrackingAttentionGroupKey, { label: string; hint: string }> = {
  attention: { label: '需关注', hint: '高风险 / 逾期 / 待补录' },
  active: { label: '跟进中', hint: '健康推进，无需动作' },
  finishing: { label: '可收尾', hint: '需求完成、效果已回收，待复盘' },
};

const GROUP_ORDER: ProjectTrackingAttentionGroupKey[] = ['attention', 'active', 'finishing'];

/** 需求接近完成（进入上线观察窗口）。 */
const isLaunchObserving = (item: ProjectTrackingItem) => item.requirementProgress >= 80;

/** 用确定性信号把单个跟进项目折算成一行密表信号。 */
export const resolveProjectTrackingAttentionRow = (
  item: ProjectTrackingItem,
  hasRecordedEffect: boolean,
): ProjectTrackingAttentionRow => {
  const overdue = item.overdueRequirementCount;
  const missingOwner = item.missingOwnerRequirementCount;
  const missingPrd = item.missingPrdLinkRequirementCount;
  const highRisk = item.riskStars >= 3;
  const needsEffect = isLaunchObserving(item) && !hasRecordedEffect;
  const delivered = item.requirementTotal > 0 && item.requirementDone >= item.requirementTotal;

  // 待办（按硬阻塞 → 待补录 → 无 优先级折算）。
  const criticalParts: string[] = [];
  if (overdue > 0) {
    criticalParts.push(`逾期${overdue}`);
  }
  if (missingOwner > 0) {
    criticalParts.push(`缺责${missingOwner}`);
  }
  const warningParts: string[] = [];
  if (missingPrd > 0) {
    warningParts.push('PRD 缺口');
  }
  if (needsEffect) {
    warningParts.push('待补录');
  }

  const group: ProjectTrackingAttentionGroupKey =
    delivered && hasRecordedEffect
      ? 'finishing'
      : highRisk || criticalParts.length > 0 || warningParts.length > 0
        ? 'attention'
        : 'active';

  let todoLabel: string;
  let todoTone: ProjectTrackingSignalTone;
  if (criticalParts.length > 0) {
    todoLabel = criticalParts.join('·');
    todoTone = 'critical';
  } else if (warningParts.length > 0) {
    todoLabel = warningParts.join('·');
    todoTone = 'warning';
  } else if (group === 'finishing') {
    todoLabel = '待复盘';
    todoTone = 'muted';
  } else {
    todoLabel = '无';
    todoTone = 'ok';
  }

  let effectLabel: string;
  let effectTone: ProjectTrackingSignalTone;
  if (hasRecordedEffect) {
    effectLabel = '已回收';
    effectTone = 'ok';
  } else if (isLaunchObserving(item)) {
    effectLabel = '待填写';
    effectTone = 'warning';
  } else {
    effectLabel = '—';
    effectTone = 'muted';
  }

  const rowTone: ProjectTrackingAttentionRow['rowTone'] =
    group !== 'attention' ? 'neutral' : criticalParts.length > 0 || item.riskStars >= 4 ? 'critical' : 'warning';

  return { item, group, rowTone, stageLabel: item.nextCheckpoint, todoLabel, todoTone, effectLabel, effectTone };
};

/**
 * 把在跟进的项目分成三组（需关注 → 跟进中 → 可收尾），空组不返回。
 * 组内排序：风险高的、完成度低的更靠前（更需推进），再按标题稳定排序。
 */
export const buildProjectTrackingAttentionGroups = (
  items: ProjectTrackingItem[],
  hasRecordedEffect: (item: ProjectTrackingItem) => boolean,
): ProjectTrackingAttentionGroup[] => {
  const rows = items.map((item) => resolveProjectTrackingAttentionRow(item, hasRecordedEffect(item)));

  return GROUP_ORDER.map((key) => ({
    key,
    label: GROUP_META[key].label,
    hint: GROUP_META[key].hint,
    rows: rows
      .filter((row) => row.group === key)
      .sort((left, right) => {
        const riskDelta = right.item.riskStars - left.item.riskStars;
        if (riskDelta !== 0) {
          return riskDelta;
        }

        const progressDelta = left.item.requirementProgress - right.item.requirementProgress;
        if (progressDelta !== 0) {
          return progressDelta;
        }

        return left.item.title.localeCompare(right.item.title, 'zh-CN');
      }),
  })).filter((group) => group.rows.length > 0);
};

export const projectTrackingAttentionGroupLabel = (key: ProjectTrackingAttentionGroupKey) => GROUP_META[key].label;
