import type { ProjectTrackingItem } from './projectPriorityTrackingModel';

/**
 * 项目跟进「看板」与「时间线」两种视图的纯模型（#10 项目跟进重设计）。
 *
 * 背景：原跟进页只有列表/表格，看板与时间线不可用。这里把已在跟进的项目按「交付阶段」分列成看板，
 * 或按「下一检查点 / 完成度」排成时间线。全部为纯函数、可判定，UI 只负责渲染。
 *
 * 阶段判定复用既有确定性信号：风险星级（riskStars）、需求完成度（requirementProgress）、
 * 是否已回收效果（hasRecordedEffect，由上层传入，避免此处再解析占位文案）。
 */

export type ProjectTrackingStageKey = 'risk' | 'requirement' | 'launch' | 'review';

export interface ProjectTrackingBoardCard {
  item: ProjectTrackingItem;
  stage: ProjectTrackingStageKey;
  hasRecordedEffect: boolean;
}

export interface ProjectTrackingKanbanColumn {
  key: ProjectTrackingStageKey;
  label: string;
  hint: string;
  cards: ProjectTrackingBoardCard[];
}

export interface ProjectTrackingTimelineEntry {
  item: ProjectTrackingItem;
  stage: ProjectTrackingStageKey;
  /** 排序序位（0 起），供渲染泳道刻度。 */
  order: number;
}

const STAGE_META: Record<ProjectTrackingStageKey, { label: string; hint: string; sortWeight: number }> = {
  // sortWeight 越小越靠前（时间线：高风险最先处理，复盘准备最后）。
  risk: { label: '高风险', hint: '4 星及以上，优先协调范围、资源与里程碑。', sortWeight: 0 },
  requirement: { label: '需求推进', hint: '需求仍在交付，重点看完成度与逾期。', sortWeight: 1 },
  launch: { label: '上线观察', hint: '需求接近完成，进入上线与效果观察。', sortWeight: 2 },
  review: { label: '复盘准备', hint: '需求完成且效果已回收，可准备复盘。', sortWeight: 3 },
};

const STAGE_ORDER: ProjectTrackingStageKey[] = ['risk', 'requirement', 'launch', 'review'];

/** 用确定性信号把单个跟进项目归入交付阶段。 */
export const resolveProjectTrackingStage = (
  item: ProjectTrackingItem,
  hasRecordedEffect: boolean,
): ProjectTrackingStageKey => {
  if (item.riskStars >= 4) {
    return 'risk';
  }

  if (item.requirementProgress >= 80) {
    return hasRecordedEffect ? 'review' : 'launch';
  }

  return 'requirement';
};

const toBoardCard = (
  item: ProjectTrackingItem,
  hasRecordedEffect: (item: ProjectTrackingItem) => boolean,
): ProjectTrackingBoardCard => {
  const recorded = hasRecordedEffect(item);

  return { item, stage: resolveProjectTrackingStage(item, recorded), hasRecordedEffect: recorded };
};

/** 把跟进项目分列成看板（固定四列，空列也保留以稳定布局）。 */
export const buildProjectTrackingKanban = (
  items: ProjectTrackingItem[],
  hasRecordedEffect: (item: ProjectTrackingItem) => boolean,
): ProjectTrackingKanbanColumn[] => {
  const cards = items.map((item) => toBoardCard(item, hasRecordedEffect));

  return STAGE_ORDER.map((key) => ({
    key,
    label: STAGE_META[key].label,
    hint: STAGE_META[key].hint,
    cards: cards.filter((card) => card.stage === key),
  }));
};

/**
 * 把跟进项目排成时间线：先按阶段权重（高风险 → 复盘准备），同阶段内完成度低的排前（更需推进），
 * 再按标题稳定排序，保证可判定。
 */
export const buildProjectTrackingTimeline = (
  items: ProjectTrackingItem[],
  hasRecordedEffect: (item: ProjectTrackingItem) => boolean,
): ProjectTrackingTimelineEntry[] => {
  const cards = items.map((item) => toBoardCard(item, hasRecordedEffect));

  return cards
    .slice()
    .sort((left, right) => {
      const stageDelta = STAGE_META[left.stage].sortWeight - STAGE_META[right.stage].sortWeight;
      if (stageDelta !== 0) {
        return stageDelta;
      }

      const progressDelta = left.item.requirementProgress - right.item.requirementProgress;
      if (progressDelta !== 0) {
        return progressDelta;
      }

      return left.item.title.localeCompare(right.item.title, 'zh-CN');
    })
    .map((card, index) => ({ item: card.item, stage: card.stage, order: index }));
};

export const projectTrackingStageLabel = (key: ProjectTrackingStageKey) => STAGE_META[key].label;
