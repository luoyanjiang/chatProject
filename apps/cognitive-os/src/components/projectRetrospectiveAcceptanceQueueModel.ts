import type { ProjectManagementScenarioKey } from '../domain/projectPriority';

export type ProjectRetrospectiveAcceptanceStatus = 'archived' | 'blocked' | 'ready' | 'watch';

export type ProjectRetrospectiveAcceptanceLaneKey =
  | 'archive_calibration'
  | 'delivery_risk'
  | 'document_evidence'
  | 'effect_hypothesis'
  | 'learning_return';

export type ProjectRetrospectiveAcceptanceQueueInput = {
  aiJudgement: string;
  channelId: string;
  currentProjection: string;
  effectRecapConfirmation?: {
    actionLabel: string;
    statusLabel: string;
    voteCount: number;
  };
  effectRecapSummary?: string;
  expectedMetric: string;
  hypothesisSummary: string;
  knowledgeProposal: string;
  knowledgeProposalConfirmation?: {
    actionLabel: string;
    statusLabel: string;
    voteCount: number;
  };
  knowledgeProposalSummary?: string;
  learningAction: string;
  learningArchiveConfirmation?: {
    actionLabel: string;
    statusLabel: string;
    voteCount: number;
  };
  learningArchiveSummary?: string;
  modelCalibration: string;
  ontocoreReturnConfirmation?: {
    actionLabel: string;
    statusLabel: string;
    voteCount: number;
  };
  ontocoreReturnRequestSummary?: string;
  owner: string;
  project: {
    evidenceRefs: string[];
    implementationStrategy?: string;
    nonGoals?: string;
    risks?: string[];
    scope?: string;
  };
  retrospectiveNoteSummary?: string;
  title: string;
};

export interface ProjectRetrospectiveAcceptanceQueueItem {
  detail: string;
  evidenceRefs: string[];
  id: string;
  label: string;
  laneKey: ProjectRetrospectiveAcceptanceLaneKey;
  nextAction: string;
  ownerRole: string;
  priority: number;
  projectChannelId: string;
  projectTitle: string;
  scenario: ProjectManagementScenarioKey;
  status: ProjectRetrospectiveAcceptanceStatus;
}

export interface ProjectRetrospectiveAcceptanceQueueLane {
  archivedCount: number;
  blockedCount: number;
  items: ProjectRetrospectiveAcceptanceQueueItem[];
  key: ProjectRetrospectiveAcceptanceLaneKey;
  label: string;
  readyCount: number;
  watchCount: number;
}

export interface ProjectRetrospectiveAcceptanceQueue {
  digest: {
    body: string;
    title: string;
  };
  focusQueue: ProjectRetrospectiveAcceptanceQueueItem[];
  generatedAt: string;
  generatedBy: string;
  items: ProjectRetrospectiveAcceptanceQueueItem[];
  lanes: ProjectRetrospectiveAcceptanceQueueLane[];
  recommendedEntryLabel: string;
  summary: {
    archivedItems: number;
    blockedItems: number;
    laneCount: number;
    readyItems: number;
    totalItems: number;
    watchItems: number;
  };
}

type ItemContext = {
  evidenceCount: number;
  hasConfirmedEffect: boolean;
  hasEffectEvidence: boolean;
  hasKnowledgeConfirmation: boolean;
  hasKnowledgeProposal: boolean;
  hasLearningArchive: boolean;
  hasOntoCoreConfirmation: boolean;
  hasOntoCoreRequest: boolean;
  hasRetrospectiveDocument: boolean;
  isArchived: boolean;
  riskCount: number;
};

type QueueTemplate = {
  detail: (item: ProjectRetrospectiveAcceptanceQueueInput, context: ItemContext) => string;
  evidenceRefs?: (item: ProjectRetrospectiveAcceptanceQueueInput) => string[];
  label: string;
  laneKey: ProjectRetrospectiveAcceptanceLaneKey;
  nextAction: (item: ProjectRetrospectiveAcceptanceQueueInput, context: ItemContext) => string;
  ownerRole: string;
  priority: number;
  status: (item: ProjectRetrospectiveAcceptanceQueueInput, context: ItemContext) => ProjectRetrospectiveAcceptanceStatus;
};

const laneLabels: Record<ProjectRetrospectiveAcceptanceLaneKey, string> = {
  archive_calibration: '归档与校准',
  delivery_risk: '交付与风险',
  document_evidence: '文档与证据',
  effect_hypothesis: '效果与假设',
  learning_return: '学习与回流',
};

const laneOrder: ProjectRetrospectiveAcceptanceLaneKey[] = [
  'document_evidence',
  'effect_hypothesis',
  'delivery_risk',
  'learning_return',
  'archive_calibration',
];

const statusWeight: Record<ProjectRetrospectiveAcceptanceStatus, number> = {
  blocked: 4,
  ready: 3,
  watch: 2,
  archived: 1,
};

const sanitizeEvidenceRefs = (evidenceRefs: string[]) =>
  Array.from(
    new Set(evidenceRefs.filter((evidenceRef) => !evidenceRef.startsWith('secret://') && !evidenceRef.startsWith('credential:'))),
  );

const statusWhenArchived = (
  context: ItemContext,
  fallback: ProjectRetrospectiveAcceptanceStatus,
): ProjectRetrospectiveAcceptanceStatus => (context.isArchived ? 'archived' : fallback);

const templates: QueueTemplate[] = [
  {
    detail: (item) => `对齐 BRD 成功指标：${item.expectedMetric}`,
    evidenceRefs: (item) => item.project.evidenceRefs,
    label: 'BRD 基线确认',
    laneKey: 'document_evidence',
    nextAction: () => '以项目频道 BRD Canvas 作为复盘基线，不在管理频道重写事实。',
    ownerRole: '项目 Owner',
    priority: 76,
    status: (_item, context) => statusWhenArchived(context, context.evidenceCount > 0 ? 'ready' : 'blocked'),
  },
  {
    detail: (item) => item.retrospectiveNoteSummary ?? '等待项目频道生成 Canvas 复盘文档。',
    label: '项目频道复盘文档',
    laneKey: 'document_evidence',
    nextAction: () => '由项目管理 Agent 在项目频道创建复盘文档初稿。',
    ownerRole: '项目管理 Agent',
    priority: 88,
    status: (_item, context) => statusWhenArchived(context, context.hasRetrospectiveDocument ? 'ready' : 'blocked'),
  },
  {
    detail: (item) => `当前 AI 判断：${item.aiJudgement}`,
    label: '评审结论引用',
    laneKey: 'document_evidence',
    nextAction: () => '抽查立项评审、优先级排序和交付决策是否有一致口径。',
    ownerRole: 'PMO',
    priority: 54,
    status: (_item, context) => statusWhenArchived(context, context.evidenceCount > 0 ? 'watch' : 'blocked'),
  },
  {
    detail: (item) => item.project.scope ?? item.project.nonGoals ?? '等待项目频道补充范围变化。',
    label: '范围变化记录',
    laneKey: 'document_evidence',
    nextAction: () => '确认复盘文档是否说明做了什么、不做什么和范围变化原因。',
    ownerRole: '产品负责人',
    priority: 58,
    status: (item, context) => statusWhenArchived(context, item.project.scope || item.project.nonGoals ? 'ready' : 'watch'),
  },
  {
    detail: (item) => item.effectRecapSummary ?? item.currentProjection,
    label: '效果证据确认',
    laneKey: 'effect_hypothesis',
    nextAction: () => '回项目频道补充上线效果、分析链接和样本口径。',
    ownerRole: '数据分析',
    priority: 100,
    status: (_item, context) =>
      statusWhenArchived(context, context.hasConfirmedEffect ? 'ready' : context.hasEffectEvidence ? 'watch' : 'blocked'),
  },
  {
    detail: (item) => `验收指标：${item.expectedMetric}`,
    label: '指标口径锁定',
    laneKey: 'effect_hypothesis',
    nextAction: () => '确认指标口径、样本周期、对照组和异常剔除规则。',
    ownerRole: '数据分析',
    priority: 92,
    status: (_item, context) => statusWhenArchived(context, context.hasEffectEvidence ? 'ready' : 'blocked'),
  },
  {
    detail: (item) => item.hypothesisSummary,
    label: '假设验证结论',
    laneKey: 'effect_hypothesis',
    nextAction: () => '要求 Owner 明确核心假设成立、不成立或需要继续观察。',
    ownerRole: '项目 Owner',
    priority: 90,
    status: (item, context) =>
      statusWhenArchived(context, item.hypothesisSummary.includes('等待') ? 'blocked' : context.hasEffectEvidence ? 'ready' : 'watch'),
  },
  {
    detail: (item) => item.currentProjection,
    label: '过程指标回收',
    laneKey: 'effect_hypothesis',
    nextAction: () => '先看过程指标是否解释了最终效果偏差。',
    ownerRole: '项目成员',
    priority: 50,
    status: (_item, context) => statusWhenArchived(context, context.hasEffectEvidence ? 'ready' : 'watch'),
  },
  {
    detail: () => '对齐需求 List 完成数、延期项和取消项。',
    label: '需求完成明细',
    laneKey: 'delivery_risk',
    nextAction: () => '从项目频道需求 List 汇总完成情况，不在复盘页手工重填。',
    ownerRole: '产品负责人',
    priority: 62,
    status: (_item, context) => statusWhenArchived(context, context.hasRetrospectiveDocument ? 'ready' : 'watch'),
  },
  {
    detail: () => '比较立项里程碑、上线时间和实际节奏。',
    label: '里程碑偏差',
    laneKey: 'delivery_risk',
    nextAction: () => '把偏差原因写回项目频道复盘文档的过程段落。',
    ownerRole: '项目 Owner',
    priority: 55,
    status: (_item, context) => statusWhenArchived(context, context.hasEffectEvidence ? 'ready' : 'watch'),
  },
  {
    detail: (item) => (item.project.risks?.length ? item.project.risks.slice(0, 2).join('；') : '风险记录较少。'),
    label: '风险处理复核',
    laneKey: 'delivery_risk',
    nextAction: () => '确认进度、资源、质量和外部依赖风险是否已形成经验。',
    ownerRole: 'PMO',
    priority: 74,
    status: (_item, context) => statusWhenArchived(context, context.riskCount > 0 ? 'ready' : 'watch'),
  },
  {
    detail: () => '检查资源冲突、Owner 响应和跨团队协作成本。',
    label: '资源协同复核',
    laneKey: 'delivery_risk',
    nextAction: () => '将资源协同问题交给项目管理频道做组织层协调。',
    ownerRole: 'PMO',
    priority: 52,
    status: (_item, context) => statusWhenArchived(context, context.hasRetrospectiveDocument ? 'ready' : 'watch'),
  },
  {
    detail: (item) => item.project.implementationStrategy ?? item.knowledgeProposal,
    label: '经验教训抽取',
    laneKey: 'learning_return',
    nextAction: () => '从策略选择、范围取舍和风险处理里抽取可复用经验。',
    ownerRole: '项目管理 Agent',
    priority: 72,
    status: (item, context) =>
      statusWhenArchived(context, item.project.implementationStrategy || context.riskCount > 0 ? 'ready' : 'watch'),
  },
  {
    detail: (item) => (item.project.risks?.length ? item.project.risks.slice(0, 2).join('；') : '等待反例和失败模式。'),
    label: '失败模式识别',
    laneKey: 'learning_return',
    nextAction: () => '同时沉淀反例，避免只保存成功叙事。',
    ownerRole: '反方审查员',
    priority: 70,
    status: (_item, context) => statusWhenArchived(context, context.riskCount > 0 ? 'ready' : 'watch'),
  },
  {
    detail: (item) => item.knowledgeProposalSummary ?? item.knowledgeProposal,
    label: '知识提案确认',
    laneKey: 'learning_return',
    nextAction: () => '先由项目频道确认经验边界，再进入知识回流。',
    ownerRole: '复盘人',
    priority: 84,
    status: (_item, context) => statusWhenArchived(context, context.hasKnowledgeProposal ? 'ready' : 'blocked'),
  },
  {
    detail: (item) => item.ontocoreReturnRequestSummary ?? '等待生成 OntoCore 学习回流请求。',
    label: 'OntoCore 回流请求',
    laneKey: 'learning_return',
    nextAction: () => '知识提案确认可回流后，再生成 OntoCore 请求。',
    ownerRole: 'PMO',
    priority: 80,
    status: (_item, context) => statusWhenArchived(context, context.hasOntoCoreRequest ? 'ready' : 'blocked'),
  },
  {
    detail: (item) => item.learningArchiveSummary ?? '等待学习归档。',
    label: '学习归档确认',
    laneKey: 'archive_calibration',
    nextAction: () => '确认复盘文档、知识提案、回流请求和经验边界已归档。',
    ownerRole: '复盘人',
    priority: 86,
    status: (_item, context) => statusWhenArchived(context, context.hasLearningArchive ? 'ready' : 'blocked'),
  },
  {
    detail: (item) => item.modelCalibration,
    label: '模型校准建议',
    laneKey: 'archive_calibration',
    nextAction: () => '把效果偏差和证据强度反馈到下一轮优先级模型。',
    ownerRole: 'PMO',
    priority: 66,
    status: (item, context) => statusWhenArchived(context, item.modelCalibration ? 'ready' : 'watch'),
  },
  {
    detail: () => '回流后匹配相似项目、风险和指标口径。',
    label: '相似案例入口',
    laneKey: 'archive_calibration',
    nextAction: () => '等待 OntoCore 确认后进入相似案例匹配。',
    ownerRole: 'OntoCore',
    priority: 46,
    status: (_item, context) => statusWhenArchived(context, context.hasOntoCoreConfirmation ? 'ready' : 'watch'),
  },
  {
    detail: (item) =>
      item.learningArchiveConfirmation?.actionLabel ??
      item.knowledgeProposalConfirmation?.actionLabel ??
      item.effectRecapConfirmation?.actionLabel ??
      '等待项目频道确认复盘事实。',
    label: 'Owner 确认票据',
    laneKey: 'archive_calibration',
    nextAction: () => '缺确认时回项目频道发起追问或投票，不在管理页代替确认。',
    ownerRole: '项目 Owner',
    priority: 82,
    status: (_item, context) =>
      statusWhenArchived(
        context,
        context.hasConfirmedEffect || context.hasKnowledgeConfirmation || context.hasOntoCoreConfirmation ? 'ready' : 'blocked',
      ),
  },
];

const buildContext = (item: ProjectRetrospectiveAcceptanceQueueInput): ItemContext => {
  const hasEffectEvidence = Boolean(item.effectRecapSummary);
  const hasConfirmedEffect = item.effectRecapConfirmation?.statusLabel === '效果已确认';
  const hasKnowledgeProposal = Boolean(item.knowledgeProposalSummary);
  const hasKnowledgeConfirmation = item.knowledgeProposalConfirmation?.statusLabel === '确认可回流';
  const hasLearningArchive = Boolean(item.learningArchiveSummary);
  const isArchived = item.learningArchiveConfirmation?.statusLabel === '已归档';
  const hasOntoCoreRequest = Boolean(item.ontocoreReturnRequestSummary);
  const hasOntoCoreConfirmation = item.ontocoreReturnConfirmation?.statusLabel === '确认准确';
  const hasRetrospectiveDocument = Boolean(item.retrospectiveNoteSummary || item.learningArchiveSummary);
  const riskCount = (item.project.risks ?? []).filter((risk) => risk.trim().length > 0).length;
  const evidenceCount =
    sanitizeEvidenceRefs(item.project.evidenceRefs).length +
    Number(hasEffectEvidence) +
    Number(hasKnowledgeProposal) +
    Number(hasOntoCoreRequest) +
    Number(hasLearningArchive);

  return {
    evidenceCount,
    hasConfirmedEffect,
    hasEffectEvidence,
    hasKnowledgeConfirmation,
    hasKnowledgeProposal,
    hasLearningArchive,
    hasOntoCoreConfirmation,
    hasOntoCoreRequest,
    hasRetrospectiveDocument,
    isArchived,
    riskCount,
  };
};

const buildDigest = ({
  archivedItems,
  blockedItems,
  readyItems,
}: {
  archivedItems: number;
  blockedItems: number;
  readyItems: number;
}) => ({
  body:
    archivedItems === templates.length
      ? `${archivedItems} 项已归档，仅保留低频抽检。`
      : blockedItems > 0
        ? `${blockedItems} 项待项目频道补证，${readyItems} 项可进入 PMO 验收。`
        : `${readyItems} 项可验收，按推荐入口推进知识回流和归档。`,
  title: '复盘验收调度摘要',
});

const sortItems = (items: ProjectRetrospectiveAcceptanceQueueItem[]) =>
  [...items].sort((left, right) => statusWeight[right.status] - statusWeight[left.status] || right.priority - left.priority);

export const buildProjectRetrospectiveAcceptanceQueue = ({
  generatedBy,
  item,
  now,
  recommendedEntryLabel,
}: {
  generatedBy: string;
  item: ProjectRetrospectiveAcceptanceQueueInput;
  now: string;
  recommendedEntryLabel: string;
}): ProjectRetrospectiveAcceptanceQueue => {
  const context = buildContext(item);
  const items = sortItems(
    templates.map((template, index) => {
      const status = template.status(item, context);

      return {
        detail: template.detail(item, context),
        evidenceRefs: sanitizeEvidenceRefs(template.evidenceRefs?.(item) ?? item.project.evidenceRefs),
        id: `project-retrospective-acceptance-${item.channelId}-${index + 1}`,
        label: template.label,
        laneKey: template.laneKey,
        nextAction: template.nextAction(item, context),
        ownerRole: template.ownerRole,
        priority: template.priority,
        projectChannelId: item.channelId,
        projectTitle: item.title,
        scenario: 'learning',
        status,
      };
    }),
  );
  const lanes = laneOrder.map((laneKey) => {
    const laneItems = items.filter((queueItem) => queueItem.laneKey === laneKey);

    return {
      archivedCount: laneItems.filter((queueItem) => queueItem.status === 'archived').length,
      blockedCount: laneItems.filter((queueItem) => queueItem.status === 'blocked').length,
      items: laneItems,
      key: laneKey,
      label: laneLabels[laneKey],
      readyCount: laneItems.filter((queueItem) => queueItem.status === 'ready').length,
      watchCount: laneItems.filter((queueItem) => queueItem.status === 'watch').length,
    };
  });
  const archivedItems = items.filter((queueItem) => queueItem.status === 'archived').length;
  const blockedItems = items.filter((queueItem) => queueItem.status === 'blocked').length;
  const readyItems = items.filter((queueItem) => queueItem.status === 'ready').length;
  const watchItems = items.filter((queueItem) => queueItem.status === 'watch').length;

  return {
    digest: buildDigest({
      archivedItems,
      blockedItems,
      readyItems,
    }),
    focusQueue: items.filter((queueItem) => queueItem.status === 'blocked').slice(0, 6),
    generatedAt: now,
    generatedBy,
    items,
    lanes,
    recommendedEntryLabel,
    summary: {
      archivedItems,
      blockedItems,
      laneCount: lanes.length,
      readyItems,
      totalItems: items.length,
      watchItems,
    },
  };
};
