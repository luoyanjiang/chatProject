import type { IdeaStatus } from './types';

export type IdeaWorkspaceTabKey =
  | 'overview'
  | 'discussion'
  | 'evidence'
  | 'research'
  | 'package'
  | 'handoff'
  | 'analysis'
  | 'review';

export interface IdeaWorkspaceTab {
  key: IdeaWorkspaceTabKey;
  label: string;
  description: string;
}

export type IdeaLifecycleStage = '候选' | '已确认' | '调研中' | '可立项' | '已立项' | '已上线' | '复盘完成';

export const ideaLifecycleStages: IdeaLifecycleStage[] = [
  '候选',
  '已确认',
  '调研中',
  '可立项',
  '已立项',
  '已上线',
  '复盘完成',
];

export const ideaWorkspaceTabs: IdeaWorkspaceTab[] = [
  {
    key: 'overview',
    label: '概览',
    description: '查看 Owner、来源频道、生命周期阶段、准备度和下一步。',
  },
  {
    key: 'discussion',
    label: '讨论',
    description: '围绕该 Idea 的独立 IM 讨论线程。',
  },
  {
    key: 'evidence',
    label: '证据',
    description: '内部讨论、外部信号、知识引用和反证。',
  },
  {
    key: 'research',
    label: 'AI 调研',
    description: 'AI 辅助可行性调研、研究问题和实验建议。',
  },
  {
    key: 'package',
    label: '立项包',
    description: '问题定义、范围、成功指标、风险和质量门。',
  },
  {
    key: 'handoff',
    label: '项目交接',
    description: '推送到 Plane、Jira、飞书等生产调度系统的交接状态。',
  },
  {
    key: 'analysis',
    label: '效果评估',
    description: '上线后的指标口径、字段、SQL 和达成情况。',
  },
  {
    key: 'review',
    label: '复盘',
    description: '项目成员和 AI 共同复盘并形成知识素材。',
  },
];

export function resolveIdeaLifecycleStage(status: IdeaStatus): IdeaLifecycleStage {
  if (status === 'Raw Idea') return '候选';
  if (status === 'Enriched Idea') return '已确认';
  if (status === 'Researching') return '调研中';
  if (status === 'Researched' || status === 'Needs Experiment' || status === 'Validated' || status === 'Project Candidate') {
    return '可立项';
  }
  if (status === 'Project Draft Created' || status === 'Approved Project') return '已立项';
  if (status === 'In Production') return '已上线';
  if (status === 'Completed' || status === 'Archived') return '复盘完成';
  return '候选';
}
