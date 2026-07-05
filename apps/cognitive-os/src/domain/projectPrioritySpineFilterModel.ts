import type { ProjectLifecycleStage } from './projectLifecycleEvents';

export type ProjectLifecycleSpineStageKey =
  | 'discussion_brd'
  | 'effect_recovery'
  | 'initiation_approved'
  | 'initiation_request'
  | 'priority_release'
  | 'retrospective_archive'
  | 'review_vote'
  | 'tracking';

export type ProjectLifecycleSpineNodeState = 'done' | 'now' | 'todo';

export interface ProjectLifecycleSpineStage {
  description: string;
  key: ProjectLifecycleSpineStageKey;
  label: string;
  lifecycleStages: ProjectLifecycleStage[];
}

/**
 * 设计定稿第 8 条的 8 阶段动线，按 `projectLifecycleEvents.ts` 的 ProjectLifecycleStage 实际阶段映射：
 * 领域没有独立的「讨论 / BRD」阶段（都在 draft），退回修订（rejected）语义上回到 BRD 补齐，一并归入首节点；
 * 领域在评审和优先级发布之间有 approved 驻留阶段，作为独立节点展示。
 */
export const projectLifecycleSpineStages: ProjectLifecycleSpineStage[] = [
  {
    description: '在项目频道讨论并完善 BRD',
    key: 'discussion_brd',
    label: '讨论 · BRD',
    lifecycleStages: ['draft', 'rejected'],
  },
  {
    description: '提交立项快照等待评审',
    key: 'initiation_request',
    label: '申请立项',
    lifecycleStages: ['submitted'],
  },
  {
    description: '评委评论并投票裁决',
    key: 'review_vote',
    label: '评审 · 投票',
    lifecycleStages: ['under_review'],
  },
  {
    description: '立项通过等待进入排序',
    key: 'initiation_approved',
    label: '立项通过',
    lifecycleStages: ['approved'],
  },
  {
    description: '委员会发布排序和资源取舍',
    key: 'priority_release',
    label: '优先级发布',
    lifecycleStages: ['prioritized'],
  },
  {
    description: '跟踪需求、风险和上线',
    key: 'tracking',
    label: '跟进',
    lifecycleStages: ['tracking'],
  },
  {
    description: '回收上线效果并复盘验收',
    key: 'effect_recovery',
    label: '效果回收',
    lifecycleStages: ['retrospective'],
  },
  {
    description: '经验归档并回流知识',
    key: 'retrospective_archive',
    label: '复盘',
    lifecycleStages: ['archived'],
  },
];

const spineStageByKey = new Map<ProjectLifecycleSpineStageKey, ProjectLifecycleSpineStage>(
  projectLifecycleSpineStages.map((stage) => [stage.key, stage]),
);

export const getProjectLifecycleSpineStage = (key: ProjectLifecycleSpineStageKey): ProjectLifecycleSpineStage => {
  const stage = spineStageByKey.get(key);

  if (!stage) {
    throw new Error(`Unknown project lifecycle spine stage: ${key}`);
  }

  return stage;
};

export const toggleProjectLifecycleSpineFilter = (
  current: ProjectLifecycleSpineStageKey | undefined,
  next: ProjectLifecycleSpineStageKey,
): ProjectLifecycleSpineStageKey | undefined => (current === next ? undefined : next);

export const matchesProjectLifecycleSpineFilter = (
  filter: ProjectLifecycleSpineStageKey | undefined,
  stage: ProjectLifecycleStage | undefined,
): boolean => {
  if (!filter) {
    return true;
  }

  if (!stage) {
    return false;
  }

  return getProjectLifecycleSpineStage(filter).lifecycleStages.includes(stage);
};

export const countProjectLifecycleSpineStageProjects = (
  key: ProjectLifecycleSpineStageKey,
  stageCounts: Record<ProjectLifecycleStage, number>,
): number =>
  getProjectLifecycleSpineStage(key).lifecycleStages.reduce((total, stage) => total + (stageCounts[stage] ?? 0), 0);

export const resolveProjectLifecycleSpineNodeStates = (
  stageCounts: Record<ProjectLifecycleStage, number>,
): Record<ProjectLifecycleSpineStageKey, ProjectLifecycleSpineNodeState> => {
  const countsInOrder = projectLifecycleSpineStages.map((stage) =>
    countProjectLifecycleSpineStageProjects(stage.key, stageCounts),
  );

  return projectLifecycleSpineStages.reduce(
    (states, stage, index) => {
      const hasProjectsAtStage = countsInOrder[index] > 0;
      const hasProjectsAfterStage = countsInOrder.slice(index + 1).some((count) => count > 0);

      states[stage.key] = hasProjectsAtStage ? 'now' : hasProjectsAfterStage ? 'done' : 'todo';
      return states;
    },
    {} as Record<ProjectLifecycleSpineStageKey, ProjectLifecycleSpineNodeState>,
  );
};

export const buildProjectLifecycleSpineFilterSummary = (
  filter: ProjectLifecycleSpineStageKey | undefined,
  stageCounts: Record<ProjectLifecycleStage, number>,
): string | undefined => {
  if (!filter) {
    return undefined;
  }

  const stage = getProjectLifecycleSpineStage(filter);

  return `过滤中：${stage.label} · ${countProjectLifecycleSpineStageProjects(filter, stageCounts)} 个项目`;
};
