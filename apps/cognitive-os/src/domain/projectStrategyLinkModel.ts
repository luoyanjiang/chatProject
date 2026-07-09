import type { ProjectPriorityItem } from './projectPriority';
import type { StrategyBet } from './types';

/**
 * 项目 ↔ 战略/必赢战役 关联的纯领域构造器（战略 → 组合的自上而下链接）。
 *
 * 一个项目可以：
 * - 关联到某个必赢战役（linkedBetId，同时回填其战略 linkedStrategyId 以便回溯战略）；
 * - 当战略下暂无战役时，只关联到战略本身（linkedStrategyId，linkedBetId 留空）；
 * - 不关联任何战略对象。
 *
 * 设计原则：纯函数、不可变、可判定，与其它 project* 领域模型同风格。
 */

/** 关联标签用于 UI 展示项目当前挂在哪个战略对象下。 */
export function resolveProjectStrategyLinkLabel(item: ProjectPriorityItem, bets: StrategyBet[]): string {
  if (item.linkedBetId) {
    const bet = bets.find((candidate) => candidate.id === item.linkedBetId);
    return bet ? `必赢战役：${bet.title}` : '必赢战役（已失效）';
  }

  if (item.linkedStrategyId) {
    return '战略（暂无战役）';
  }

  return '未关联战略';
}

/** 选出关联到指定战役的项目（保持入参顺序，不可变）。 */
export function selectProjectsLinkedToBet(
  items: ProjectPriorityItem[],
  betId: string,
): ProjectPriorityItem[] {
  return items.filter((item) => item.linkedBetId === betId);
}

/** 统计关联到指定战役的项目数（战役覆盖 roll-up 用）。 */
export function countProjectsLinkedToBet(items: ProjectPriorityItem[], betId: string): number {
  return selectProjectsLinkedToBet(items, betId).length;
}

/**
 * 把项目关联到某个必赢战役：写入 linkedBetId + 回填 linkedStrategyId；
 * 若项目此前没有战略目标文案，用战役标题回填 strategicTarget（不覆盖既有文案）。纯函数、返回新对象。
 */
export function linkProjectToBet(item: ProjectPriorityItem, bet: StrategyBet): ProjectPriorityItem {
  return {
    ...item,
    linkedBetId: bet.id,
    linkedStrategyId: bet.strategyId,
    strategicTarget: item.strategicTarget && item.strategicTarget.trim().length > 0 ? item.strategicTarget : bet.title,
  };
}

/** 把项目只关联到战略（无战役时的兜底）：清空 linkedBetId、写入 linkedStrategyId。 */
export function linkProjectToStrategy(item: ProjectPriorityItem, strategyId: string): ProjectPriorityItem {
  return {
    ...item,
    linkedBetId: undefined,
    linkedStrategyId: strategyId,
  };
}

/** 解除项目的战略/战役关联。 */
export function unlinkProjectStrategy(item: ProjectPriorityItem): ProjectPriorityItem {
  return {
    ...item,
    linkedBetId: undefined,
    linkedStrategyId: undefined,
  };
}
