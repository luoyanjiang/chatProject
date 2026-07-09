import {
  getProjectPriorityModel,
  type ProjectManagementDecisionQueueItem,
  type ProjectPriorityModelId,
  type RankedProjectPriorityItem,
} from './projectPriority';
import { findProjectInitiationReviewMessage, type ProjectInitiationSnapshot } from './projectChannelGovernance';
import type { ChannelMessage } from './types';
import { formatEvaluationBreakdown, formatScore, getCommitteeScore } from './projectPriorityCommitteeScoreModel';
import {
  getReviewVoteDecision,
  type ProjectInitiationReviewDiscussionSignal,
} from './projectPriorityInitiationReviewModel';
import { stripProjectMessageMarkupToText } from './projectPriorityMessageModel';

/** 评审投票抽屉状态：排序表内至多打开一行的评审抽屉，切换行=切换内容。 */
export interface ProjectPriorityReviewDrawerState {
  openProjectId: string | null;
}

export const initialProjectPriorityReviewDrawerState: ProjectPriorityReviewDrawerState = {
  openProjectId: null,
};

export type ProjectPriorityReviewDrawerAction = { type: 'close' } | { projectId: string; type: 'open' };

/** open 幂等打开/切行；close 收起抽屉，重复 close 保持引用不变。 */
export function reduceProjectPriorityReviewDrawer(
  state: ProjectPriorityReviewDrawerState,
  action: ProjectPriorityReviewDrawerAction,
): ProjectPriorityReviewDrawerState {
  switch (action.type) {
    case 'close':
      return state.openProjectId === null ? state : { openProjectId: null };
    case 'open':
      return state.openProjectId === action.projectId ? state : { openProjectId: action.projectId };
  }
}

/** 讨论区立项评审单选投票的四个选项（与 intake 场景评审线程工作卡一致）。 */
export const projectPriorityReviewDrawerVoteOptionLabels = ['通过', '有条件通过', '退回修改', '不通过'] as const;

/** Esc 关闭抽屉守卫（对齐 3.3 协作栏 shouldClose 模式）：焦点在输入控件/contentEditable 内不关闭。 */
export function shouldCloseProjectPriorityReviewDrawerOnEscape(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
    return true;
  }
  if (
    target.isContentEditable ||
    target.closest('[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]')
  ) {
    return false;
  }

  return !['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName);
}

export interface ProjectPriorityReviewDrawerScoreDetail {
  aiExplanation: string;
  aiScoreLabel: string;
  committeeScoreLabel: string;
  differenceLabel: string;
  evaluationBreakdown: string;
}

/**
 * 模型得分明细：综合评估值 / AI 建议分 / 委员会分 / 分差全部复用 committeeScoreModel 的口径；
 * AI 解释用既有摘要能力组装（模型公式 + 评估值拆解 + AI 评审下一步），不新造 AI 调用；
 * 若该项目在决策包队列（decisionQueue）中，追加决策包既有的评审人问题。
 */
export function buildProjectPriorityReviewDrawerScoreDetail(
  entry: RankedProjectPriorityItem,
  modelId: ProjectPriorityModelId,
  decisionQueueItem?: ProjectManagementDecisionQueueItem,
): ProjectPriorityReviewDrawerScoreDetail {
  const committeeScore = getCommitteeScore(entry);
  const aiScoreLabel = formatScore(entry.score.score);
  const evaluationBreakdown = formatEvaluationBreakdown(entry.item, modelId);
  const model = getProjectPriorityModel(modelId);
  const explanationParts = [
    `AI 建议分 ${aiScoreLabel} 来自 ${model.formulaLabel}：${evaluationBreakdown}。`,
    entry.review.nextAction,
    decisionQueueItem?.reviewerQuestion,
  ].filter((part): part is string => Boolean(part));

  return {
    aiExplanation: explanationParts.join(' '),
    aiScoreLabel,
    committeeScoreLabel: formatScore(committeeScore),
    differenceLabel: formatScore(Math.abs(committeeScore - entry.score.score)),
    evaluationBreakdown,
  };
}

export interface ProjectPriorityReviewDrawerVoteSummary {
  progressLabel: string;
  verdictPreviewLabel: string;
}

/** 投票摘要：N/M 票（M=快照评委数）+ 裁决预览（复用 initiationReviewModel 投票裁决函数）。 */
export function buildProjectPriorityReviewDrawerVoteSummary(
  snapshot: ProjectInitiationSnapshot,
  reviewSignal?: ProjectInitiationReviewDiscussionSignal,
): ProjectPriorityReviewDrawerVoteSummary {
  const voteDecision = getReviewVoteDecision(reviewSignal);

  return {
    progressLabel: `${reviewSignal?.totalVotes ?? 0}/${snapshot.committeeReviewerIds.length} 票`,
    verdictPreviewLabel: `裁决预览：${voteDecision.summary ? voteDecision.summary.replace(/^投票：/, '') : '暂无投票'}`,
  };
}

export interface ProjectPriorityReviewDrawerComment {
  authorName: string;
  content: string;
  id: string;
  timestampLabel: string;
}

/**
 * 评审评论（只读）：以既有评审线程根消息（findProjectInitiationReviewMessage）+ 其讨论区回复
 * 按时间排列；没有评审线程时返回空（抽屉提示先进入完整评审讨论）。
 */
export function buildProjectPriorityReviewDrawerComments(
  snapshot: ProjectInitiationSnapshot,
  messages: ChannelMessage[],
): ProjectPriorityReviewDrawerComment[] {
  const rootMessage = findProjectInitiationReviewMessage(messages, snapshot);

  if (!rootMessage) {
    return [];
  }

  const replies = messages
    .filter((message) => message.replyToMessageId === rootMessage.id)
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));

  return [rootMessage, ...replies].map((message) => ({
    authorName: message.authorName,
    content: stripProjectMessageMarkupToText(message.content)
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .join('\n'),
    id: message.id,
    timestampLabel: message.createdAt.slice(0, 16).replace('T', ' '),
  }));
}
