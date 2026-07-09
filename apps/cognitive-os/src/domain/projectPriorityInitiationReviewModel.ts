import {
  calculateProjectPriorityScore,
  type ProjectInitiationBriefSectionKey,
  type ProjectPriorityItem,
  type ProjectPriorityModelId,
  type ProjectPriorityProjectTypeLabel,
} from './projectPriority';
import { getProjectInitiationReviewSourceRefs, type ProjectInitiationSnapshot } from './projectChannelGovernance';
import type { AuditEvent, ChannelMessage } from './types';
import { getDefaultInputsForModel } from './projectPriorityCommitteeScoreModel';
import { projectChannelIdByTitle } from './projectPriorityDisplayModel';
import { getLeadingPollOption } from './projectPriorityMessageModel';

export interface ProjectInitiationReviewDiscussionSignal {
  leadingVoteOptionLabel?: string;
  messageId: string;
  /** 当前用户在持久 poll 里已投的选项标签（用于「我的投票」展示，从 poll.voterIds 派生）。 */
  myVoteOptionLabel?: string;
  totalVotes: number;
  voteOptions?: Array<{
    label: string;
    votes: number;
  }>;
}

export type ProjectInitiationReviewVoteDecision = 'approval' | 'revision' | 'tie' | 'unknown';

export type ProjectInitiationSnapshotReviewStatus =
  | 'approved'
  | 'revision_requested'
  | 'submitted'
  | 'under_review'
  | 'waiting_votes';

export const initiationSnapshotReviewStatusLabel: Record<ProjectInitiationSnapshotReviewStatus, string> = {
  approved: '已进入优先级排序池',
  revision_requested: '已驳回修改',
  submitted: '已提交立项申请',
  under_review: '讨论区评审中',
  waiting_votes: '等待评委投票',
};

export const approvalVoteOptionLabels = new Set(['通过', '有条件通过']);
export const revisionVoteOptionLabels = new Set(['退回修改', '不通过']);

export const statusByInitiationSnapshotStatus: Record<ProjectInitiationSnapshot['status'], ProjectInitiationSnapshotReviewStatus> = {
  approved_for_priority: 'approved',
  rejected: 'revision_requested',
  revision_requested: 'revision_requested',
  submitted: 'submitted',
  under_review: 'under_review',
};
export const projectInitiationDecisionConfirmationPollTitle = '立项结论确认';

export const getInitiationSnapshotReviewStatus = (
  snapshot: ProjectInitiationSnapshot,
  reviewStatusBySnapshotId: Record<string, ProjectInitiationSnapshotReviewStatus>,
  reviewSignalsBySnapshotId: Record<string, ProjectInitiationReviewDiscussionSignal>,
) => {
  const statusFromSnapshot = statusByInitiationSnapshotStatus[snapshot.status];

  if (statusFromSnapshot === 'approved') {
    return statusFromSnapshot;
  }

  const localStatus = reviewStatusBySnapshotId[snapshot.id] ?? statusFromSnapshot;

  if (localStatus === 'approved' || localStatus === 'revision_requested') {
    return localStatus;
  }

  const reviewSignal = reviewSignalsBySnapshotId[snapshot.id];

  if (!reviewSignal) {
    return 'submitted';
  }

  return reviewSignal.totalVotes > 0 ? 'under_review' : 'waiting_votes';
};

export const getSnapshotStatusFromReviewStatus = (
  reviewStatus: ProjectInitiationSnapshotReviewStatus,
): ProjectInitiationSnapshot['status'] => {
  if (reviewStatus === 'approved') {
    return 'approved_for_priority';
  }

  if (reviewStatus === 'revision_requested') {
    return 'revision_requested';
  }

  if (reviewStatus === 'under_review') {
    return 'under_review';
  }

  return 'submitted';
};

export const getReviewVoteDecision = (
  reviewSignal?: ProjectInitiationReviewDiscussionSignal,
): {
  kind: ProjectInitiationReviewVoteDecision;
  summary?: string;
} => {
  if (!reviewSignal || reviewSignal.totalVotes === 0) {
    return { kind: 'unknown' };
  }

  const votedOptions = (reviewSignal.voteOptions ?? []).filter((option) => option.votes > 0);

  if (votedOptions.length === 0) {
    return { kind: 'unknown' };
  }

  const sortedOptions = [...votedOptions].sort((left, right) => right.votes - left.votes);
  const leadingOption = sortedOptions.find((option) => option.label === reviewSignal.leadingVoteOptionLabel) ?? sortedOptions[0];
  const nextOption = sortedOptions.find((option) => option.label !== leadingOption.label);

  if (nextOption && nextOption.votes === leadingOption.votes) {
    return {
      kind: 'tie',
      summary: `投票：${leadingOption.votes} 票并列，需继续讨论`,
    };
  }

  const summary = `投票：${leadingOption.label} ${leadingOption.votes} 票领先`;

  if (approvalVoteOptionLabels.has(leadingOption.label)) {
    return { kind: 'approval', summary };
  }

  if (revisionVoteOptionLabels.has(leadingOption.label)) {
    return { kind: 'revision', summary };
  }

  return { kind: 'unknown', summary };
};

export const formatReviewVoteSummary = (reviewSignal?: ProjectInitiationReviewDiscussionSignal) => {
  const voteDecision = getReviewVoteDecision(reviewSignal);

  if (!voteDecision.summary) {
    return '投票摘要：暂无投票';
  }

  return voteDecision.summary.replace(/^投票：/, '投票摘要：');
};

export const buildReviewDiscussionFollowUp = (reviewSignal?: ProjectInitiationReviewDiscussionSignal) => {
  const voteDecision = getReviewVoteDecision(reviewSignal);

  if (voteDecision.kind === 'tie') {
    return '待追问：投票分歧仍未收敛，请评委在讨论区说明通过条件、资源边界和退回问题。';
  }

  if (voteDecision.kind === 'revision') {
    return '待追问：把退回原因转成项目频道可执行的补证据、改目标和调里程碑任务。';
  }

  if (voteDecision.kind === 'approval') {
    return '待追问：确认有条件通过项、资源承诺、里程碑风险和项目频道回写责任人。';
  }

  return '待追问：请评委先在讨论区完成单选投票，并补充关键意见。';
};

export const buildReviewDiscussionMissingReviewerLabel = (
  snapshot: ProjectInitiationSnapshot,
  reviewSignal?: ProjectInitiationReviewDiscussionSignal,
) => {
  const missingReviewerCount = Math.max(0, snapshot.committeeReviewerIds.length - (reviewSignal?.totalVotes ?? 0));

  return `未投票 ${missingReviewerCount}`;
};

export const getInitiationSnapshotSortValue = (snapshot: ProjectInitiationSnapshot) => {
  const submittedAtValue = Date.parse(snapshot.submittedAt);

  return Number.isFinite(submittedAtValue) ? submittedAtValue : 0;
};

export const getInitiationVersionChainStatusLabel = (
  status: ProjectInitiationSnapshotReviewStatus,
  entryIndex: number,
) => {
  if (status === 'revision_requested') {
    return '退回';
  }

  if (status === 'approved') {
    return '通过';
  }

  if (entryIndex > 0 && (status === 'submitted' || status === 'under_review' || status === 'waiting_votes')) {
    return '再审';
  }

  if (status === 'under_review' || status === 'waiting_votes') {
    return '评审中';
  }

  return '提交';
};

export const buildInitiationVersionChain = (
  snapshot: ProjectInitiationSnapshot,
  snapshots: ProjectInitiationSnapshot[],
  reviewStatusBySnapshotId: Record<string, ProjectInitiationSnapshotReviewStatus>,
  reviewSignalsBySnapshotId: Record<string, ProjectInitiationReviewDiscussionSignal>,
) => {
  const chain = snapshots
    .filter(
      (candidate) =>
        candidate.projectChannelId === snapshot.projectChannelId || candidate.projectTitle === snapshot.projectTitle,
    )
    .sort((left, right) => left.brdVersion - right.brdVersion || getInitiationSnapshotSortValue(left) - getInitiationSnapshotSortValue(right))
    .map((entry, index) => ({
      auditId: entry.auditId,
      id: entry.id,
      label: `v${entry.brdVersion} ${getInitiationVersionChainStatusLabel(
        getInitiationSnapshotReviewStatus(entry, reviewStatusBySnapshotId, reviewSignalsBySnapshotId),
        index,
      )}`,
      submittedAt: entry.submittedAt.slice(0, 10),
      version: entry.brdVersion,
    }));

  if (chain.length <= 1) {
    return undefined;
  }

  const returnedEntry = chain.find((entry) => entry.label.includes('退回')) ?? chain[0];
  const latestEntry = chain[chain.length - 1];
  const summary = latestEntry.label.includes('再审')
    ? `BRD v${returnedEntry.version} 退回后，v${latestEntry.version} 已重新进入评审线程。`
    : `BRD v${returnedEntry.version} 退回后，最新版本为 v${latestEntry.version}。`;

  return {
    entries: chain,
    summary,
  };
};

export const priorityProjectTypeByInitiationType: Record<ProjectInitiationSnapshot['projectType'], ProjectPriorityProjectTypeLabel> = {
  ai_automation: 'AI自动化',
  compliance: '合规',
  data: '基建',
  infrastructure: '基建',
  operations: '规模',
  partner_customer: '规模',
  scale_growth: '规模',
  user_experience: 'UE',
};

export const initiationProjectTypeByPriorityLabel: Record<
  ProjectPriorityProjectTypeLabel,
  ProjectInitiationSnapshot['projectType']
> = {
  AI自动化: 'ai_automation',
  UE: 'user_experience',
  合规: 'compliance',
  基建: 'infrastructure',
  规模: 'scale_growth',
};

export const createPriorityItemFromInitiationSnapshot = (
  snapshot: ProjectInitiationSnapshot,
  modelId: ProjectPriorityModelId,
): ProjectPriorityItem => ({
  assumptions: ['项目管理委员会已通过立项评审，等待统一优先级定级。'],
  channelId: snapshot.projectChannelId,
  completionCriteria: '根据 BRD 快照、里程碑和委员会评审意见确认完成标准。',
  currentDataAnalysis: '来自项目频道 BRD 快照，待在优先级评审中校准数据基线。',
  // ⑥：无损晋升——保留原立项快照的所有证据引用，并追加一条显式反向链接，使转化可溯源。
  evidenceRefs: Array.from(new Set([...snapshot.evidenceRefs, `initiation:${snapshot.id}`])),
  expectedOutcome: '进入项目优先级排序池，等待资源和 S/A/B/C 分级决策。',
  goal: '完成项目价值评估、资源取舍和优先级排序。',
  id: `project-priority-${snapshot.projectChannelId}`,
  implementationStrategy: '由项目频道继续完善 BRD，项目管理委员会负责价值判断和优先级决策。',
  inputs: getDefaultInputsForModel(modelId),
  marketOpportunity: '项目频道已提交立项申请，市场机会和业务证据以 BRD 快照为准。',
  modelId,
  owner: snapshot.ownerId,
  problem: '已通过立项评审，需要进入统一项目优先级模型比较。',
  projectTypes: [priorityProjectTypeByInitiationType[snapshot.projectType]],
  risks: ['优先级模型参数仍需委员会校准。', '资源估算需要与执行团队复核。'],
  scope: '以项目频道 BRD 快照和提交元数据为范围边界。',
  sourceInitiationId: snapshot.id,
  status: 'approved',
  strategicTarget: '项目管理委员会已批准进入优先级排序池。',
  targetUsers: snapshot.involvedDomainIds.join('、') || '相关业务领域',
  title: snapshot.projectTitle,
  userResearch: '来自项目频道讨论、BRD 和证据引用，后续继续补充用户访谈材料。',
});

export const createInitiationSnapshotFromPriorityItem = (
  item: ProjectPriorityItem,
  milestones: string[] = [],
): ProjectInitiationSnapshot => {
  const submittedAt = new Date().toISOString();
  const compactSubmittedAt = submittedAt.replace(/[^a-zA-Z0-9_-]/g, '-');
  const projectChannelId = projectChannelIdByTitle[item.title] ?? item.channelId;
  const projectTypeLabel = item.projectTypes?.[0] ?? '规模';
  const evidenceRefs = Array.from(
    new Set([`channel:${projectChannelId}`, `project-priority:${item.id}`, ...item.evidenceRefs]),
  );

  return {
    auditId: `audit-initiation-${projectChannelId}-${compactSubmittedAt}`,
    brdDocumentId: `brd-${projectChannelId}`,
    brdVersion: 1,
    committeeReviewerIds: ['member-project-management-admin', 'member-pmo', 'member-tech-lead'],
    evidenceRefs,
    id: `initiation-${projectChannelId}-${compactSubmittedAt}`,
    involvedDomainIds: [item.channelId],
    milestones: milestones.length > 0 ? milestones : ['M1 方案评审', 'M2 灰度上线', 'M3 效果复盘'],
    ownerId: item.owner,
    partnerIds: ['member-product', 'member-tech-lead'],
    projectChannelId,
    projectTitle: item.title,
    projectType: initiationProjectTypeByPriorityLabel[projectTypeLabel],
    resourceEstimate: item.inputs.effort
      ? `预计 ${item.inputs.effort} person-month`
      : item.inputs.jobSize
        ? `Job size ${item.inputs.jobSize}`
        : '待委员会评审确认',
    status: 'submitted',
    submittedAt,
    submittedBy: item.owner,
  };
};

export type ProjectInitiationTask = {
  key: ProjectInitiationBriefSectionKey;
  title: string;
  question: string;
  recommendation: string;
  proposedValue: string;
};

export const hasBriefText = (value: string | undefined, minLength = 30) => (value ?? '').trim().length >= minLength;

export const buildProjectInitiationTask = (item: ProjectPriorityItem): ProjectInitiationTask => {
  if (!hasBriefText(item.marketOpportunity, 30)) {
    return {
      key: 'marketOpportunity',
      title: '补齐市场机会证据',
      question: '这个项目为什么现在值得立项？需要把市场窗口、业务机会和不做的代价说清楚。',
      recommendation: 'AI 建议先从频道讨论、渠道变化和客户体验缺口中提炼一个可评审的机会判断。',
      proposedValue: `${item.title} 的市场机会来自当前业务窗口、渠道效率和客户体验共同变化：如果继续依赖人工判断，机会会被低价值事项稀释；若在本季度立项，可优先捕捉高价值需求并降低协同成本。`,
    };
  }

  if (!hasBriefText(item.userResearch, 30)) {
    return {
      key: 'userResearch',
      title: '补齐用户调研证据',
      question: '谁被这个问题影响？他们的真实痛点来自访谈、反馈还是一线观察？',
      recommendation: 'AI 建议把目标用户、访谈结论和一线反馈压缩成一段可追溯的需求证据。',
      proposedValue: `AI 汇总频道讨论、运营反馈和一线访谈后认为，${item.targetUsers || '目标用户'} 的核心诉求是更快识别高价值对象、减少重复沟通，并在评审前获得清晰的取舍依据。`,
    };
  }

  if (!hasBriefText(item.currentDataAnalysis, 30)) {
    return {
      key: 'currentDataAnalysis',
      title: '补齐当前数据基线',
      question: '当前规模、转化、效率或风险基线是什么？没有数字就不能进入优先级评审。',
      recommendation: 'AI 建议提取影响规模、当前问题强度和后续追踪指标，先形成最小可评审基线。',
      proposedValue: `当前基线显示该项目预计覆盖 ${Math.round(calculateProjectPriorityScore(item).valueAxis || 100)} 个影响单位，完成标准为「${item.completionCriteria || item.goal}」。AI 建议在评审池持续追踪覆盖量、转化率、处理时长和异常率。`,
    };
  }

  if (!hasBriefText(item.scope, 24)) {
    return {
      key: 'scope',
      title: '补齐范围边界',
      question: '这次到底做什么、不做什么、依赖谁？先把边界收住，避免评审时范围漂移。',
      recommendation: 'AI 建议把立项范围限制在证据聚合、优先级判断和最小验证闭环，执行排期交给 DeliveryHub。',
      proposedValue: `本次范围聚焦 ${item.targetUsers || '目标用户'} 的关键流程、证据聚合、优先级排序和最小可验证闭环；暂不扩展到完整执行排期、绩效结算或跨系统最终权限变更。`,
    };
  }

  return {
    key: 'acceptance',
    title: '立项材料可进入评审池',
    question: '市场机会、用户证据、数据基线和范围边界已经补齐，可以提交到评审池。',
    recommendation: 'AI 建议进入评审池，由管理者基于统一优先级模型判断排序和资源取舍。',
    proposedValue: '',
  };
};

export interface CastProjectInitiationReviewVoteInput {
  message: ChannelMessage;
  optionLabel: string;
  voterId: string;
}

export interface CastProjectInitiationReviewVoteResult {
  isCancelled: boolean;
  message: ChannelMessage;
  optionId: string;
  optionLabel: string;
}

/**
 * 立项评审投票落评审消息 poll（真值就是消息 poll 的 voterIds）。
 * 一人一票：投新选项时把该 voterId 从其他选项移除、加到目标选项；
 * 再次点自己已投的同一选项＝取消投票（把该 voterId 从目标选项移除）。
 * 定位不到 poll / 目标选项 / voterId 为空时返回 undefined（调用方不落库）。
 */
export const castProjectInitiationReviewVote = ({
  message,
  optionLabel,
  voterId,
}: CastProjectInitiationReviewVoteInput): CastProjectInitiationReviewVoteResult | undefined => {
  const normalizedVoterId = voterId.trim();

  if (!normalizedVoterId || !message.poll) {
    return undefined;
  }

  const targetOption = message.poll.options.find((option) => option.label === optionLabel);

  if (!targetOption) {
    return undefined;
  }

  const isCancelled = targetOption.voterIds.includes(normalizedVoterId);

  return {
    isCancelled,
    message: {
      ...message,
      poll: {
        ...message.poll,
        options: message.poll.options.map((option) => ({
          ...option,
          voterIds:
            option.id === targetOption.id && !isCancelled
              ? Array.from(
                  new Set([...option.voterIds.filter((candidate) => candidate !== normalizedVoterId), normalizedVoterId]),
                )
              : option.voterIds.filter((candidate) => candidate !== normalizedVoterId),
        })),
      },
    },
    optionId: targetOption.id,
    optionLabel: targetOption.label,
  };
};

export const buildProjectInitiationReviewVoteAuditEvent = ({
  actorName,
  isCancelled,
  now,
  optionLabel,
  reviewMessageId,
  snapshot,
  voterId,
}: {
  actorName: string;
  isCancelled: boolean;
  now: string;
  optionLabel: string;
  reviewMessageId: string;
  snapshot: ProjectInitiationSnapshot;
  voterId: string;
}): AuditEvent => ({
  id: `audit-initiation-review-vote-${reviewMessageId}-${voterId}-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
  action: 'initiation_review.vote_cast',
  actor: actorName,
  targetId: reviewMessageId,
  targetType: 'ChannelMessage',
  summary: isCancelled
    ? `${actorName} 取消了「${snapshot.projectTitle}」立项评审投票（${optionLabel}）`
    : `${actorName} 在「${snapshot.projectTitle}」立项评审投票：${optionLabel}`,
  createdAt: now,
  channelId: snapshot.projectChannelId,
  sourceRefs: getProjectInitiationReviewSourceRefs(snapshot),
  metadata: {
    isCancelled,
    optionLabel,
    snapshotId: snapshot.id,
    voterId,
  },
});

export const getProjectInitiationRevisionConfirmationLabel = (
  snapshot: ProjectInitiationSnapshot,
  allChannelMessages: ChannelMessage[],
) => {
  const latestDecisionConfirmationMessage = allChannelMessages
    .filter(
      (message) =>
        message.channelId === snapshot.projectChannelId &&
        message.poll?.title === projectInitiationDecisionConfirmationPollTitle &&
        message.content.startsWith('立项评审结论同步：'),
    )
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0];
  const leadingOption = getLeadingPollOption(latestDecisionConfirmationMessage);

  if (!leadingOption) {
    return '项目频道回写：待项目 Owner 确认';
  }

  return `项目频道回写：${leadingOption.label} · ${leadingOption.voterIds.length} 票`;
};
