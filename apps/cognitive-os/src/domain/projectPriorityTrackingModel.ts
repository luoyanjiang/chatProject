import type { ProjectPriorityItem, ProjectPriorityReview, ProjectPriorityScore } from './projectPriority';
import {
  calculateRequirementCompletion,
  getProjectRequirementListSourceRef,
  type ProjectInitiationSnapshot,
} from './projectChannelGovernance';
import type { ChannelList, ChannelListItem, ChannelMessage } from './types';
import type {
  ProjectTrackingNextAction,
  ProjectTrackingReviewContext,
} from '../components/projectTrackingDeliveryExecutionPacketModel';
import { projectChannelIdByTitle } from './projectPriorityDisplayModel';
import {
  formatReviewVoteSummary,
  getInitiationSnapshotReviewStatus,
  initiationSnapshotReviewStatusLabel,
  projectInitiationDecisionConfirmationPollTitle,
  type ProjectInitiationReviewDiscussionSignal,
  type ProjectInitiationSnapshotReviewStatus,
} from './projectPriorityInitiationReviewModel';
import { getLeadingPollOption } from './projectPriorityMessageModel';

export type ProjectTrackingItem = {
  brdCanvasTitle: string;
  executionSource: '内置 List' | '外接 Jira';
  id: string;
  title: string;
  owner: string;
  channelId: string;
  requirementListSummary: string;
  requirementDone: number;
  requirementTotal: number;
  requirementProgress: number;
  overdueRequirementCount: number;
  missingOwnerRequirementCount: number;
  missingPrdLinkRequirementCount: number;
  requirementGaps: ProjectRequirementGap[];
  requirementHealthSummary: string;
  workflowLabel: string;
  launchSummary: string;
  prdIssueSummary: string;
  communicationIssueSummary: string;
  riskStars: number;
  riskSummary: string;
  effectSummary: string;
  effectLink: string;
  nextCheckpoint: string;
};

export type ProjectTrackingFollowUpAction = {
  draft: () => ProjectTrackingSyncDraft;
  item: ProjectTrackingItem;
  key: 'effect' | 'risk' | 'sync';
  label: string;
  summary: string;
  tone: 'critical' | 'info' | 'warning';
};

export type ProjectRequirementListProgress = {
  missingOwnerRequirementCount: number;
  missingPrdLinkRequirementCount: number;
  overdueRequirementCount: number;
  requirementGaps: ProjectRequirementGap[];
  requirementHealthSummary: string;
  requirementDone: number;
  requirementProgress: number;
  requirementTotal: number;
};

export type ProjectRequirementGap = {
  dueDateLabel: string;
  issues: string[];
  key: string;
  title: string;
};

export interface ProjectTrackingSyncDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export const projectTrackingReferenceDateMs = Date.parse('2026-07-01T00:00:00.000Z');

export const getListFieldText = (item: ChannelListItem, fieldAliases: string[]) => {
  for (const alias of fieldAliases) {
    const value = item.fieldValues[alias];

    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
      return String(value);
    }

    if (typeof value === 'boolean') {
      return String(value);
    }
  }

  return '';
};

export const parseListDateValue = (value: string) => {
  if (!value) {
    return undefined;
  }

  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) ? timestamp : undefined;
};

export const isOpenRequirementListItem = (item: ChannelListItem) => item.status !== 'done' && item.status !== 'archived';

export const hasMissingRequirementOwner = (item: ChannelListItem) =>
  [
    ['产品经理', '产品负责人', 'PM', 'productManager'],
    ['开发负责人', '研发负责人', 'Dev Owner', 'developmentOwner', 'developerOwner'],
    ['测试负责人', 'QA负责人', 'QA Owner', 'testOwner', 'qaOwner'],
  ].some((aliases) => !getListFieldText(item, aliases));

export const buildRequirementHealthSummary = (
  overdueRequirementCount: number,
  missingOwnerRequirementCount: number,
  missingPrdLinkRequirementCount: number,
) => {
  const issueParts = [
    overdueRequirementCount > 0 ? `逾期 ${overdueRequirementCount}` : undefined,
    missingOwnerRequirementCount > 0 ? `负责人缺失 ${missingOwnerRequirementCount}` : undefined,
    missingPrdLinkRequirementCount > 0 ? `PRD 缺失 ${missingPrdLinkRequirementCount}` : undefined,
  ].filter((part): part is string => Boolean(part));

  if (issueParts.length === 0) {
    return '需求 List 健康：未发现逾期、负责人或 PRD 链接缺口。';
  }

  return `需求 List 健康：${issueParts.join('、')}。`;
};

export const deriveRequirementListProgress = (
  projectChannelId: string,
  lists: ChannelList[],
  listItems: ChannelListItem[],
): ProjectRequirementListProgress | undefined => {
  const requirementSourceRef = getProjectRequirementListSourceRef(projectChannelId);
  const requirementList = lists.find(
    (list) =>
      list.channelId === projectChannelId &&
      list.status === 'active' &&
      list.sourceRefs.includes(requirementSourceRef),
  );

  if (!requirementList) {
    return undefined;
  }

  const requirementItems = listItems.filter((item) => item.listId === requirementList.id);
  const openRequirementItems = requirementItems.filter(isOpenRequirementListItem);
  const overdueRequirementItems = openRequirementItems.filter((item) => {
    const dueDate = parseListDateValue(
      getListFieldText(item, ['完成日期', '截止日期', 'dueDate', 'endDate', 'completionDate', 'targetDate']),
    );

    return typeof dueDate === 'number' && dueDate < projectTrackingReferenceDateMs;
  });
  const overdueRequirementCount = overdueRequirementItems.length;
  const missingOwnerRequirementCount = openRequirementItems.filter(hasMissingRequirementOwner).length;
  const missingPrdLinkRequirementCount = openRequirementItems.filter(
    (item) =>
      !getListFieldText(item, [
        '需求文档链接',
        'PRD链接',
        'PRD Link',
        'prdLink',
        'documentLink',
        'requirementDocumentLink',
      ]),
  ).length;
  const requirementGaps = openRequirementItems
    .map((item): ProjectRequirementGap | undefined => {
      const dueDateLabel = getListFieldText(item, [
        '完成日期',
        '截止日期',
        'dueDate',
        'endDate',
        'completionDate',
        'targetDate',
      ]);
      const dueDate = parseListDateValue(dueDateLabel);
      const issues = [
        typeof dueDate === 'number' && dueDate < projectTrackingReferenceDateMs ? '逾期' : undefined,
        hasMissingRequirementOwner(item) ? '负责人缺失' : undefined,
        !getListFieldText(item, [
          '需求文档链接',
          'PRD链接',
          'PRD Link',
          'prdLink',
          'documentLink',
          'requirementDocumentLink',
        ])
          ? 'PRD 缺失'
          : undefined,
      ].filter((issue): issue is string => Boolean(issue));

      if (issues.length === 0) {
        return undefined;
      }

      return {
        dueDateLabel: dueDateLabel || '未设置完成日期',
        issues,
        key: getListFieldText(item, ['Key', 'key', '需求 Key', 'requirementKey']) || item.id,
        title: getListFieldText(item, ['标题', 'title', '需求标题', 'name']) || item.title,
      };
    })
    .filter((gap): gap is ProjectRequirementGap => Boolean(gap));
  const completion = calculateRequirementCompletion(
    requirementItems.map((item) => ({
      key: String(item.fieldValues.key ?? item.id),
      status: item.status,
    })),
  );

  return {
    missingOwnerRequirementCount,
    missingPrdLinkRequirementCount,
    overdueRequirementCount,
    requirementGaps,
    requirementHealthSummary: buildRequirementHealthSummary(
      overdueRequirementCount,
      missingOwnerRequirementCount,
      missingPrdLinkRequirementCount,
    ),
    requirementDone: completion.completed,
    requirementProgress: completion.percent,
    requirementTotal: completion.total,
  };
};

export const deriveProjectTrackingMetrics = (
  item: ProjectPriorityItem,
  score: ProjectPriorityScore,
  review: ProjectPriorityReview,
  requirementListProgress?: ProjectRequirementListProgress,
): ProjectTrackingItem => {
  const fallbackRequirementTotal = item.projectTypes?.includes('基建') ? 8 : 10;
  const baseProgress = item.title.includes('DCN') ? 0.58 : item.title.includes('品类') ? 0.64 : 0.72;
  const fallbackRequirementDone = Math.min(
    fallbackRequirementTotal,
    Math.max(1, Math.round(fallbackRequirementTotal * baseProgress)),
  );
  const requirementDone = requirementListProgress?.requirementDone ?? fallbackRequirementDone;
  const requirementTotal = requirementListProgress?.requirementTotal ?? fallbackRequirementTotal;
  const requirementProgress =
    requirementListProgress?.requirementProgress ??
    Math.round((fallbackRequirementDone / fallbackRequirementTotal) * 100);
  const overdueRequirementCount = requirementListProgress?.overdueRequirementCount ?? 0;
  const missingOwnerRequirementCount = requirementListProgress?.missingOwnerRequirementCount ?? 0;
  const missingPrdLinkRequirementCount = requirementListProgress?.missingPrdLinkRequirementCount ?? 0;
  const requirementGaps = requirementListProgress?.requirementGaps ?? [];
  const requirementHealthSummary =
    requirementListProgress?.requirementHealthSummary ??
    buildRequirementHealthSummary(overdueRequirementCount, missingOwnerRequirementCount, missingPrdLinkRequirementCount);
  const hasRequirementHealthIssues =
    overdueRequirementCount > 0 || missingOwnerRequirementCount > 0 || missingPrdLinkRequirementCount > 0;
  const unresolvedIssueCount = Math.max(1, review.findings.length + (item.risks?.length ? 1 : 0));
  const executionSource = item.projectTypes?.includes('基建') || item.title.includes('DCN') ? '外接 Jira' : '内置 List';
  const riskStars = Math.min(
    5,
    Math.max(
      1,
      review.status === 'blocked'
        ? 5
        : review.status === 'needs_review'
          ? 4
          : score.effortAxis >= 5 || unresolvedIssueCount >= 3
            ? 4
            : unresolvedIssueCount >= 2
              ? 3
              : 2,
    ),
  );

  return {
    brdCanvasTitle: `${item.title} 业务需求文档`,
    executionSource,
    id: item.id,
    title: item.title,
    owner: item.owner,
    channelId: projectChannelIdByTitle[item.title] ?? item.channelId,
    requirementListSummary: `需求 List 字段：Key、标题、PRD 链接、负责人、状态。${requirementListProgress ? ` ${requirementHealthSummary}` : ''}`,
    requirementDone,
    requirementTotal,
    requirementProgress,
    overdueRequirementCount,
    missingOwnerRequirementCount,
    missingPrdLinkRequirementCount,
    requirementGaps,
    requirementHealthSummary,
    workflowLabel: executionSource === '外接 Jira' ? '租户统一工作流：Jira 项目交付' : '租户统一工作流：项目需求交付',
    launchSummary:
      requirementDone >= requirementTotal
        ? `${item.title} 已完成本期需求验收，进入上线效果观察。`
        : `${item.title} 已完成 ${requirementDone} 个需求交付或验收，剩余 ${requirementTotal - requirementDone} 个需求需要 Owner 在项目频道确认优先级。`,
    prdIssueSummary:
      hasRequirementHealthIssues
        ? requirementHealthSummary
        : review.findings.length > 0
        ? `PRD 仍需处理：${review.findings.slice(0, 2).map((finding) => finding.title).join('、')}。`
        : 'PRD 核心范围、完成标准和验收口径已可支持项目跟进。',
    communicationIssueSummary:
      item.evidenceRefs.length >= 2
        ? '项目频道已有讨论、文档和证据引用，需继续同步评审结论和上线变更。'
        : '沟通证据偏少，建议 Owner 补充项目频道讨论纪要和关键决策链接。',
    riskStars,
    riskSummary:
      item.risks && item.risks.length > 0
        ? item.risks.join('；')
        : riskStars >= 4
          ? 'AI 识别到交付不确定性，需要补齐风险说明。'
          : '当前风险可控，继续按里程碑观察。',
    effectSummary: `待项目 Owner 或成员补充上线效果。AI 将对比「${item.completionCriteria || item.goal}」与实际上线数据，生成扩量、修正或关闭建议。`,
    effectLink: `https://analytics.signalhub.local/projects/${encodeURIComponent(item.id)}`,
    nextCheckpoint: requirementProgress >= 80 ? '复盘准备' : requirementProgress >= 60 ? '上线观察' : '需求推进',
  };
};

export const findInitiationSnapshotForTrackingItem = (
  item: ProjectTrackingItem,
  snapshots: ProjectInitiationSnapshot[],
) =>
  snapshots.find(
    (snapshot) =>
      snapshot.projectTitle === item.title ||
      snapshot.projectChannelId === item.channelId ||
      snapshot.projectChannelId === projectChannelIdByTitle[item.title],
  );

export const getProjectInitiationDecisionConfirmationStatus = (
  item: ProjectTrackingItem,
  allChannelMessages: ChannelMessage[],
): Pick<ProjectTrackingReviewContext, 'decisionConfirmationLabel' | 'decisionConfirmationVoteCount'> => {
  const latestDecisionConfirmationMessage = allChannelMessages
    .filter(
      (message) =>
        message.channelId === item.channelId &&
        message.poll?.title === projectInitiationDecisionConfirmationPollTitle &&
        message.content.startsWith('立项评审结论同步：'),
    )
    .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))[0];

  if (!latestDecisionConfirmationMessage) {
    return {};
  }

  const leadingOption = getLeadingPollOption(latestDecisionConfirmationMessage);

  return {
    decisionConfirmationLabel: leadingOption?.label ?? '待项目确认',
    decisionConfirmationVoteCount: leadingOption?.voterIds.length ?? 0,
  };
};

export const buildProjectTrackingReviewContext = (
  item: ProjectTrackingItem,
  snapshots: ProjectInitiationSnapshot[],
  reviewStatusBySnapshotId: Record<string, ProjectInitiationSnapshotReviewStatus>,
  reviewSignalsBySnapshotId: Record<string, ProjectInitiationReviewDiscussionSignal>,
  allChannelMessages: ChannelMessage[],
): ProjectTrackingReviewContext | undefined => {
  const snapshot = findInitiationSnapshotForTrackingItem(item, snapshots);

  if (!snapshot) {
    return undefined;
  }

  const reviewStatus = getInitiationSnapshotReviewStatus(snapshot, reviewStatusBySnapshotId, reviewSignalsBySnapshotId);
  const brdLabel = `BRD：${snapshot.brdDocumentId} v${snapshot.brdVersion}`;
  const milestoneLabel =
    snapshot.milestones.length > 0
      ? `里程碑：${snapshot.milestones.slice(0, 2).join('、')}`
      : '里程碑：等待项目频道补齐';

  return {
    brdLabel,
    ...getProjectInitiationDecisionConfirmationStatus(item, allChannelMessages),
    decisionLabel: reviewStatus === 'approved' ? '委员会结论：通过' : `委员会结论：${initiationSnapshotReviewStatusLabel[reviewStatus]}`,
    milestoneLabel,
    voteSummary: formatReviewVoteSummary(reviewSignalsBySnapshotId[snapshot.id]),
  };
};

export const getAnalysisLinkLines = (effectLink: string) => {
  const normalizedEffectLink = effectLink.trim();

  return normalizedEffectLink ? [`分析链接：${normalizedEffectLink}`] : [];
};

export const buildProjectTrackingSyncDraft = (
  item: ProjectTrackingItem,
  effectSummary: string,
  effectLink: string,
  reviewContext?: ProjectTrackingReviewContext,
): ProjectTrackingSyncDraft => {
  const normalizedEffectLink = effectLink.trim();

  return {
    body: [
      `项目跟进同步：${item.title}`,
      '',
      '执行来源',
      `当前执行源：${item.executionSource}`,
      item.workflowLabel,
      item.requirementListSummary,
      `BRD Canvas：${item.brdCanvasTitle}`,
      '',
      '需求完成',
      `需求 ${item.requirementDone}/${item.requirementTotal}，完成度 ${item.requirementProgress}%。下一检查点：${item.nextCheckpoint}。`,
      '',
      '上线内容',
      item.launchSummary,
      '',
      'PRD / 沟通问题',
      item.prdIssueSummary,
      item.communicationIssueSummary,
      '',
      '风险评估',
      item.riskSummary,
      '',
      '效果回收',
      effectSummary,
      ...getAnalysisLinkLines(effectLink),
      '',
      '立项评审来源',
      reviewContext
        ? `${reviewContext.decisionLabel}；${reviewContext.voteSummary}；${reviewContext.milestoneLabel}`
        : '暂无已关联的立项评审线程，请 Owner 在项目频道补充评审来源。',
    ].join('\n'),
    sourceLabel: `项目跟进 · ${item.title}`,
    sourceRefs: Array.from(
      new Set(
        [
          `project-tracking:${item.id}`,
          `project:${item.id}`,
          `channel:${item.channelId}`,
          `execution:${item.executionSource}`,
          item.brdCanvasTitle,
          normalizedEffectLink,
          reviewContext?.brdLabel,
          reviewContext?.decisionLabel,
        ].filter((sourceRef): sourceRef is string => Boolean(sourceRef)),
      ),
    ),
  };
};

export const buildProjectTrackingRiskDiscussionDraft = (
  item: ProjectTrackingItem,
  reviewContext?: ProjectTrackingReviewContext,
  ownerRiskNote?: string,
): ProjectTrackingSyncDraft => ({
  body: [
    `项目风险处理：${item.title}`,
    '',
    '风险评估',
    item.riskSummary,
    `风险星级：${item.riskStars}/5。`,
    ...(ownerRiskNote?.trim()
      ? [
          '',
          'Owner 风险描述',
          ownerRiskNote.trim(),
        ]
      : []),
    '',
    'AI 建议',
    item.riskStars >= 4
      ? '建议 PMO 立即拉齐 Owner、资源负责人和依赖方，确认范围收缩、里程碑调整或资源补位。'
      : '建议项目 Owner 在项目频道补充风险事实、影响范围和下一次检查时间，PMO 观察即可。',
    '',
    '处理动作',
    `1. Owner 在项目频道更新风险说明和缓解动作。`,
    `2. 关联 ${item.brdCanvasTitle} 与需求 List，确认是否影响 ${item.workflowLabel.replace('租户统一工作流：', '')}。`,
    '3. 下次项目管理会复核风险星级和资源压力。',
    '',
    '立项评审来源',
    reviewContext
      ? `${reviewContext.decisionLabel}；${reviewContext.voteSummary}；${reviewContext.milestoneLabel}`
      : '暂无已关联的立项评审线程，请 Owner 在项目频道补充评审来源。',
  ].join('\n'),
  sourceLabel: `项目风险处理 · ${item.title}`,
  sourceRefs: Array.from(
    new Set(
      [
        `project-risk:${item.id}`,
        `project:${item.id}`,
        `channel:${item.channelId}`,
        `risk-stars:${item.riskStars}`,
        item.brdCanvasTitle,
        reviewContext?.decisionLabel,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef)),
    ),
  ),
});

export const buildProjectTrackingEffectRecapDraft = (
  item: ProjectTrackingItem,
  effectSummary: string,
  effectLink: string,
): ProjectTrackingSyncDraft => {
  const normalizedEffectLink = effectLink.trim();

  return {
    body: [
      `项目效果回收：${item.title}`,
      '',
      '效果内容',
      effectSummary,
      ...getAnalysisLinkLines(effectLink),
      '',
      '对比目标',
      item.launchSummary,
      '',
      '复盘建议',
      `AI 建议在复盘管理中对比「需求 ${item.requirementDone}/${item.requirementTotal}」和实际上线指标，判断是否扩量、修正或关闭项目。`,
      `若效果仍不稳定，先回到 ${item.brdCanvasTitle} 补充假设证据，再进入复盘会。`,
    ].join('\n'),
    sourceLabel: `项目效果回收 · ${item.title}`,
    sourceRefs: Array.from(
      new Set(
        [
          `project-effect:${item.id}`,
          `project:${item.id}`,
          `channel:${item.channelId}`,
          item.brdCanvasTitle,
          normalizedEffectLink,
        ].filter((sourceRef): sourceRef is string => Boolean(sourceRef)),
      ),
    ),
  };
};

export const getProjectTrackingNextAction = (
  item: ProjectTrackingItem,
  hasRecordedEffectSummary: boolean,
): ProjectTrackingNextAction => {
  if (item.riskStars >= 4) {
    return {
      key: 'risk',
      label: '生成风险处理讨论',
      summary: `${item.riskStars} 星风险，先把范围、资源和里程碑放回项目频道讨论。`,
    };
  }

  if (!hasRecordedEffectSummary) {
    return {
      key: 'effect',
      label: '生成效果回收同步',
      summary: '项目已进入上线观察，优先把 Owner 的效果内容和分析链接同步回项目频道。',
    };
  }

  return {
    key: 'sync',
    label: '生成跟进同步',
    summary: '需求、风险和效果已有基础信息，可生成一次面向项目频道的跟进同步。',
  };
};

export const isPlaceholderProjectEffectSummary = (summary: string) =>
  summary.trim().startsWith('待项目 Owner') || summary.trim().startsWith('待项目成员');

export const buildProjectTrackingCommandModel = (
  item: ProjectTrackingItem,
  effectSummary: string,
  effectLink: string,
  nextAction: ProjectTrackingNextAction,
  reviewContext?: ProjectTrackingReviewContext,
  savedRiskNote?: string,
) => {
  const remainingRequirementCount = Math.max(0, item.requirementTotal - item.requirementDone);
  const hasRecordedEffect = effectSummary.trim().length > 0 && !isPlaceholderProjectEffectSummary(effectSummary);
  const hasEffectLink = effectLink.trim().length > 0;
  const statusLabel =
    item.riskStars >= 4
      ? '需要 PMO 协调'
      : item.requirementProgress >= 80 && hasRecordedEffect
        ? '复盘准备'
        : item.nextCheckpoint;
  const statusDetail =
    item.riskStars >= 4
      ? '风险等级较高，优先协调范围、资源和里程碑。'
      : item.requirementProgress >= 80
        ? '需求接近完成，重点补齐效果证据并准备复盘。'
        : '需求仍在推进，PMO 重点观察完成度、风险和效果回收。';
  const ownerRiskNote = savedRiskNote?.trim() || '等待 Owner 补充风险描述或确认当前无新增风险。';

  return {
    actionRows: [
      {
        detail: nextAction.summary,
        label: '下一步动作',
        value: nextAction.label,
      },
      {
        detail: '生成项目频道同步，保留需求、风险、上线和效果证据。',
        label: '跟进同步',
        value: item.requirementProgress >= 80 || hasRecordedEffect ? '建议生成' : '按需生成',
      },
      {
        detail: item.riskStars >= 4 ? item.riskSummary : '风险低于 4 星时保持观察，必要时由 Owner 补充风险描述。',
        label: '风险处理讨论',
        value: item.riskStars >= 4 ? '优先' : '观察',
      },
      {
        detail: hasRecordedEffect ? effectSummary : '等待 Owner 填写效果内容并同步到项目频道。',
        label: '效果回收同步',
        value: hasRecordedEffect ? '可同步' : '待补充',
      },
      {
        detail: item.requirementProgress >= 80 ? '可准备复盘材料和上线效果验证。' : '继续完成剩余需求后再进入复盘准备。',
        label: '复盘准备',
        value: item.requirementProgress >= 80 ? '已接近' : '未到达',
      },
    ],
    gateRows: [
      {
        detail: `${item.requirementProgress}% 完成，需求 ${item.requirementDone}/${item.requirementTotal}。`,
        label: '需求门禁',
        value: item.requirementProgress >= 80 ? '接近完成' : '推进中',
      },
      {
        detail: `需求 ${item.requirementDone}/${item.requirementTotal}，剩余 ${remainingRequirementCount}。`,
        label: '需求完成',
        value: `${item.requirementDone}/${item.requirementTotal}`,
      },
      {
        detail: '按需求 List 状态实时计算。',
        label: '剩余需求',
        value: String(remainingRequirementCount),
      },
      {
        detail: item.overdueRequirementCount > 0 ? '存在逾期未完成需求。' : '未发现逾期未完成需求。',
        label: '逾期需求',
        value: String(item.overdueRequirementCount),
      },
      {
        detail: item.missingOwnerRequirementCount > 0 ? '存在未完成需求缺少负责人。' : '未完成需求已有负责人字段。',
        label: 'Owner 缺口',
        value: String(item.missingOwnerRequirementCount),
      },
      {
        detail: item.missingPrdLinkRequirementCount > 0 ? '存在未完成需求缺少 PRD 链接。' : '未完成需求已有 PRD 链接。',
        label: 'PRD 缺口',
        value: String(item.missingPrdLinkRequirementCount),
      },
      {
        detail: item.riskSummary,
        label: '风险门禁',
        value: item.riskStars >= 4 ? '需协调' : '可控',
      },
      {
        detail: '一星低风险，五星高风险。',
        label: '风险星级',
        value: `${item.riskStars}/5`,
      },
      {
        detail: ownerRiskNote,
        label: 'Owner 风险',
        value: savedRiskNote?.trim() ? '已补充' : '待补充',
      },
      {
        detail: item.communicationIssueSummary,
        label: '沟通问题',
        value: item.communicationIssueSummary.includes('偏少') ? '待补证' : '有上下文',
      },
      {
        detail: item.launchSummary,
        label: '上线门禁',
        value: item.requirementDone >= item.requirementTotal ? '已验收' : '交付中',
      },
      {
        detail: item.launchSummary,
        label: '上线内容',
        value: item.requirementDone >= item.requirementTotal ? '本期完成' : '阶段完成',
      },
      {
        detail: hasRecordedEffect ? effectSummary : '等待 Owner 或成员补充上线效果。',
        label: '效果回收',
        value: hasRecordedEffect ? '已填写' : '待填写',
      },
      {
        detail: hasEffectLink ? effectLink.trim() : '需要补充分析链接。',
        label: '分析链接',
        value: hasEffectLink ? '已配置' : '待补链接',
      },
    ],
    sourceRows: [
      {
        detail: `当前执行源：${item.executionSource}`,
        label: '执行真相',
        value: item.executionSource,
      },
      {
        detail: item.executionSource === '内置 List' ? item.requirementListSummary : item.workflowLabel,
        label: '内置 List',
        value: item.executionSource === '内置 List' ? '使用中' : '非当前源',
      },
      {
        detail: item.workflowLabel,
        label: '租户工作流',
        value: item.workflowLabel.replace(/^租户统一工作流：/, ''),
      },
      {
        detail: reviewContext?.voteSummary ?? '等待项目频道确认评审结论或资源承诺。',
        label: '立项结论',
        value: reviewContext?.decisionLabel ?? '待频道确认',
      },
    ],
    statusDetail,
    statusLabel,
  };
};
