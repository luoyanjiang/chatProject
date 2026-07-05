import type { ProjectPriorityItem, ProjectPriorityReview, ProjectPriorityScore } from './projectPriority';
import type { ChannelMessage } from './types';
import { formatCommitteeScore } from './projectPriorityCommitteeScoreModel';
import { reviewLabelByStatus, statusLabelByStatus } from './projectPriorityDisplayModel';
import { getLeadingPollOption } from './projectPriorityMessageModel';
import { resolveOverviewGrade } from './projectPriorityOverviewModel';
import type { ProjectTrackingItem, ProjectTrackingSyncDraft } from './projectPriorityTrackingModel';

export type ProjectPriorityPublishHistoryItem = {
  body: string;
  id: string;
  modelLabel: string;
  projectCount: number;
  sourceLabel: string;
};

export type ProjectPrioritySyncReceipt = {
  actionLabel: string;
  coordinationConfirmationLabel?: string;
  coordinationConfirmationVoteCount?: number;
  hasBroadcast: boolean;
  projectChannelId: string;
  projectTitle: string;
  statusLabel: string;
  tone: 'confirmed' | 'conflict' | 'coordination' | 'pending';
  voteCount: number;
};

export interface ProjectPriorityAnnouncementDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export const buildProjectPriorityAnnouncementDraft = (
  rankedEntries: Array<{
    item: ProjectPriorityItem;
    rank: number;
    review: ProjectPriorityReview;
    score: ProjectPriorityScore;
  }>,
  modelLabel: string,
): ProjectPriorityAnnouncementDraft => {
  const gradedEntries = rankedEntries.map((entry) => ({
    ...entry,
    grade: resolveOverviewGrade(entry.rank),
  }));
  const sGradeEntries = gradedEntries.filter((entry) => entry.grade === 'S');
  const readyEntries = gradedEntries.filter((entry) => entry.review.status === 'ready').slice(0, 5);
  const revisionEntries = gradedEntries.filter((entry) => entry.review.status !== 'ready').slice(0, 3);
  const formatEntryLine = (entry: (typeof gradedEntries)[number]) =>
    `#${entry.rank} ${entry.item.title} · ${entry.grade}级 · 委员会分 ${formatCommitteeScore(entry)} · ${statusLabelByStatus[entry.item.status]} · ${reviewLabelByStatus[entry.review.status]}`;

  return {
    body: [
      '项目优先级发布',
      '',
      `评估模型：${modelLabel}`,
      '',
      'S级项目',
      sGradeEntries.length > 0
        ? sGradeEntries.map(formatEntryLine).join('\n')
        : '本轮暂无 S级项目，委员会需继续校准参数和资源约束。',
      '',
      '本轮优先保障',
      readyEntries.map(formatEntryLine).join('\n'),
      '',
      '需要补充后再排序',
      revisionEntries.length > 0
        ? revisionEntries.map((entry) => `#${entry.rank} ${entry.item.title} · ${entry.review.nextAction}`).join('\n')
        : '暂无需要退回补充的项目。',
      '',
      '发布说明',
      '请各领域频道基于本次排序调整本周讨论、BRD 补充和资源承诺；项目执行细节仍回到各自项目频道或外部项目系统维护。',
    ].join('\n'),
    sourceLabel: `项目优先级排序 · ${modelLabel}`,
    sourceRefs: Array.from(
      new Set([
        'project-priority-ranking',
        `project-priority-model:${modelLabel}`,
        ...rankedEntries.flatMap((entry) => [
          `project:${entry.item.id}`,
          `project-priority-rank:${entry.rank}:${entry.item.id}`,
          ...entry.item.evidenceRefs,
        ]),
      ]),
    ),
  };
};

export const projectPrioritySyncPollTitle = '优先级同步确认';
export const projectPmoCoordinationSyncPollTitle = 'PMO 协调确认';
export const prioritySyncReceiptToneByLabel: Record<string, ProjectPrioritySyncReceipt['tone']> = {
  已确认资源: 'confirmed',
  资源有冲突: 'conflict',
  '需要 PMO 协调': 'coordination',
};
export const prioritySyncReceiptActionByLabel: Record<string, string> = {
  已确认资源: '无需 PMO 动作，继续按项目频道节奏推进。',
  资源有冲突: 'PMO 协调资源冲突，确认是否调整人力或里程碑。',
  '需要 PMO 协调': 'PMO 协调跨项目依赖、范围取舍或外部系统同步。',
};

export const getProjectPmoCoordinationConfirmationStatus = (
  message?: ChannelMessage,
): Pick<ProjectPrioritySyncReceipt, 'coordinationConfirmationLabel' | 'coordinationConfirmationVoteCount'> => {
  if (!message?.poll || message.poll.title !== projectPmoCoordinationSyncPollTitle) {
    return {};
  }

  const leadingOption = getLeadingPollOption(message);

  return {
    coordinationConfirmationLabel: leadingOption?.label ?? '待项目确认',
    coordinationConfirmationVoteCount: leadingOption?.voterIds.length ?? 0,
  };
};

export const getPrioritySyncReceiptStatus = (message?: ChannelMessage): Omit<ProjectPrioritySyncReceipt, 'projectChannelId' | 'projectTitle'> => {
  if (!message?.poll || message.poll.title !== projectPrioritySyncPollTitle) {
    return {
      actionLabel: '等待项目频道 Owner 回执。',
      hasBroadcast: Boolean(message),
      statusLabel: '待确认',
      tone: 'pending',
      voteCount: 0,
    };
  }

  const leadingOption = getLeadingPollOption(message);

  if (!leadingOption) {
    return {
      actionLabel: '等待项目频道 Owner 回执。',
      hasBroadcast: true,
      statusLabel: '待确认',
      tone: 'pending',
      voteCount: 0,
    };
  }

  return {
    actionLabel: prioritySyncReceiptActionByLabel[leadingOption.label] ?? 'PMO 查看项目频道确认后续动作。',
    hasBroadcast: true,
    statusLabel: leadingOption.label,
    tone: prioritySyncReceiptToneByLabel[leadingOption.label] ?? 'pending',
    voteCount: leadingOption.voterIds.length,
  };
};

export const buildProjectPrioritySyncReceipts = (
  trackingItems: ProjectTrackingItem[],
  allChannelMessages: ChannelMessage[],
): ProjectPrioritySyncReceipt[] =>
  trackingItems.map((item) => {
    const latestSyncMessage = allChannelMessages
      .filter(
        (message) =>
          message.channelId === item.channelId &&
          message.poll?.title === projectPrioritySyncPollTitle &&
          message.content.startsWith('项目优先级接收：'),
      )
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0];
    const latestPmoCoordinationMessage = allChannelMessages
      .filter(
        (message) =>
          message.channelId === item.channelId &&
          message.poll?.title === projectPmoCoordinationSyncPollTitle &&
          message.content.startsWith('PMO 协调同步：'),
      )
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0];
    const status = getPrioritySyncReceiptStatus(latestSyncMessage);
    const coordinationConfirmation = getProjectPmoCoordinationConfirmationStatus(latestPmoCoordinationMessage);

    return {
      ...status,
      ...coordinationConfirmation,
      projectChannelId: item.channelId,
      projectTitle: item.title,
    };
  });

export const buildProjectPrioritySyncCoordinationDraft = (
  receipt: ProjectPrioritySyncReceipt,
): ProjectTrackingSyncDraft => ({
  body: [
    `PMO 协调：${receipt.projectTitle}`,
    '',
    '项目优先级同步回执',
    `回执状态：${receipt.statusLabel}${receipt.voteCount > 0 ? `（${receipt.voteCount} 票）` : ''}`,
    `建议动作：${receipt.actionLabel}`,
    ...(receipt.coordinationConfirmationLabel
      ? [
          '',
          `PMO 协调确认：${receipt.coordinationConfirmationLabel}${
            receipt.coordinationConfirmationVoteCount ? `（${receipt.coordinationConfirmationVoteCount} 票）` : ''
          }`,
        ]
      : []),
    '',
    '协调事项',
    '- 确认本周资源承诺是否需要调整。',
    '- 判断里程碑、范围或人力是否需要重新取舍。',
    '- 将 PMO 结论同步回项目频道，并指定后续负责人。',
  ].join('\n'),
  sourceLabel: `优先级同步回执 · ${receipt.projectTitle}`,
  sourceRefs: [
    `project-priority-sync-receipt:${receipt.projectChannelId}`,
    `project-priority-broadcast:${receipt.projectChannelId}`,
    `channel:${receipt.projectChannelId}`,
  ],
});

export const buildProjectPriorityReceiptFollowUpDraft = (
  receipt: ProjectPrioritySyncReceipt,
): ProjectTrackingSyncDraft => ({
  body: [
    `项目优先级回执追问：${receipt.projectTitle}`,
    '',
    '当前状态',
    `回执状态：${receipt.statusLabel}${receipt.voteCount > 0 ? `（${receipt.voteCount} 票）` : ''}`,
    receipt.hasBroadcast ? '来源：项目频道已有同步投票。' : '来源：本轮发布后尚未收到项目频道回执。',
    '',
    '需要项目 Owner 确认',
    '1. 是否接受本轮项目优先级和资源承诺。',
    '2. 是否存在资源冲突、依赖阻塞或里程碑风险。',
    '3. 如需 PMO 协调，请在讨论区单选投票中选择对应选项并补充说明。',
    '',
    'PMO 建议',
    '若 1 个工作日内仍无回执，项目管理委员会应在周会中点名确认，避免已发布优先级无法落到项目频道。',
  ].join('\n'),
  sourceLabel: `优先级回执追问 · ${receipt.projectTitle}`,
  sourceRefs: [
    `project-priority-receipt-follow-up:${receipt.projectChannelId}`,
    `project-priority-broadcast:${receipt.projectChannelId}`,
    `channel:${receipt.projectChannelId}`,
  ],
});
