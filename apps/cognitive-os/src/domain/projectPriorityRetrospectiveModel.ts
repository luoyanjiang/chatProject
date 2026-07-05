import {
  calculateProjectPriorityScore,
  getProjectPriorityModel,
  reviewProjectInitiationBrief,
  type ProjectPriorityItem,
} from './projectPriority';
import { projectChannelIdByTitle } from './projectPriorityDisplayModel';
import { isPlaceholderProjectEffectSummary } from './projectPriorityTrackingModel';
import type { ProjectKnowledgeReturnPayload } from './projectKnowledgeReturn';
import type {
  ProjectEffectRecap,
  ProjectEffectRecapConfirmation,
  ProjectKnowledgeProposalConfirmation,
  ProjectKnowledgeProposalRecap,
  ProjectKnowledgeReturnConfirmation,
  ProjectLearningArchiveConfirmation,
  ProjectLearningArchiveRecap,
  ProjectOntoCoreReturnRequestRecap,
  ProjectRetrospectiveNoteRecap,
} from './projectPriorityMessageModel';

export type ProjectRetrospectiveViewItem = {
  aiJudgement: string;
  effectRecapConfirmation?: ProjectEffectRecapConfirmation;
  currentProjection: string;
  effectRecapLink?: string;
  effectRecapMessageId?: string;
  effectRecapSummary?: string;
  expectedMetric: string;
  hypothesisSummary: string;
  id: string;
  knowledgeProposal: string;
  knowledgeProposalConfirmation?: ProjectKnowledgeProposalConfirmation;
  knowledgeProposalMessageId?: string;
  knowledgeProposalSummary?: string;
  learningArchiveConfirmation?: ProjectLearningArchiveConfirmation;
  learningArchiveMessageId?: string;
  learningArchiveSummary?: string;
  learningAction: string;
  modelCalibration: string;
  ontocoreReturnConfirmation?: ProjectKnowledgeReturnConfirmation;
  ontocoreReturnRequestMessageId?: string;
  ontocoreReturnRequestSummary?: string;
  project: ProjectPriorityItem;
  retrospectiveNoteMessageId?: string;
  retrospectiveNoteSummary?: string;
  retrospectiveDraft: string;
  title: string;
};

export interface ProjectOntoCoreReturnRequestDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
  /** 复盘知识回流的耐久载荷：除 draft 预填外，还落库到 knowledge_candidates（HOP5）。 */
  knowledgeReturn?: ProjectKnowledgeReturnPayload;
}

export interface ProjectKnowledgeProposalDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
  knowledgeReturn?: ProjectKnowledgeReturnPayload;
}

export interface ProjectKnowledgeProposalFollowUpDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectEffectRecapFollowUpDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectKnowledgeReturnFollowUpDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectLearningArchiveDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
  knowledgeReturn?: ProjectKnowledgeReturnPayload;
}

export interface ProjectLearningArchiveFollowUpDraft {
  body: string;
  sourceLabel: string;
  sourceRefs: string[];
}

export interface ProjectRetrospectiveNoteDraft {
  body: string;
  documentPlacement?: {
    channelId: string;
    documentTitle: string;
    locationLabel: string;
  };
  sourceLabel: string;
  sourceRefs: string[];
}

// HOP4b robustness: the retrospective channel messages that feed the effect / knowledge / learning
// recaps carry no stable project id — the extractors parse only the message title line, so the recap
// objects are keyed purely by `projectTitle`. A verbatim `map.get(project.title)` therefore breaks
// silently on a rename or a decorated/whitespace-variant title. We keep the exact lookup first (so
// current fixtures are unchanged) and only then fall back to a normalized-title match and finally a
// project-channel-id match, mirroring the decoration-stripping approach in
// `resolveBrdSectionKeyForBlockTitle` (projectChannelGovernance.ts).
const projectCorrelationLeadingDecorationPattern = /^[\s【[（(「『《：:·|\-—~〜"'“”‘’`]+/;
const projectCorrelationTrailingDecorationPattern = /[\s】\]）)」』》：:·|\-—~〜。.、,，;；!！?？"'“”‘’`]+$/;

const normalizeProjectCorrelationKey = (value: string): string => {
  if (!value) {
    return '';
  }

  return value
    .trim()
    .replace(projectCorrelationLeadingDecorationPattern, '')
    .replace(projectCorrelationTrailingDecorationPattern, '')
    .replace(/\s+/g, '')
    .trim();
};

const resolveProjectChannelIdForCorrelationKey = (key: string): string | undefined =>
  projectChannelIdByTitle[key] ?? projectChannelIdByTitle[normalizeProjectCorrelationKey(key)];

const resolveRecapByProject = <T>(map: Map<string, T>, project: ProjectPriorityItem): T | undefined => {
  const directMatch = map.get(project.title);
  if (directMatch !== undefined) {
    return directMatch;
  }

  if (map.size === 0) {
    return undefined;
  }

  const normalizedTitle = normalizeProjectCorrelationKey(project.title);
  if (normalizedTitle) {
    for (const [key, value] of map) {
      if (normalizeProjectCorrelationKey(key) === normalizedTitle) {
        return value;
      }
    }
  }

  const projectChannelId = projectChannelIdByTitle[project.title] ?? project.channelId;
  if (projectChannelId) {
    for (const [key, value] of map) {
      if (resolveProjectChannelIdForCorrelationKey(key) === projectChannelId) {
        return value;
      }
    }
  }

  return undefined;
};

export const buildProjectRetrospectiveViewItems = (
  items: ProjectPriorityItem[],
  outcomeLearning: Array<{
    id: string;
    title: string;
    expectedMetric: string;
    currentProjection: string;
    aiRetrospectiveDraft: string;
  }>,
  modelLabel: string,
  effectRecapByTitle: Map<string, ProjectEffectRecap>,
  effectRecapConfirmationByTitle: Map<string, ProjectEffectRecapConfirmation>,
  retrospectiveNoteByTitle: Map<string, ProjectRetrospectiveNoteRecap>,
  knowledgeProposalByTitle: Map<string, ProjectKnowledgeProposalRecap>,
  knowledgeProposalConfirmationByTitle: Map<string, ProjectKnowledgeProposalConfirmation>,
  ontocoreReturnRequestByTitle: Map<string, ProjectOntoCoreReturnRequestRecap>,
  ontocoreReturnConfirmationByTitle: Map<string, ProjectKnowledgeReturnConfirmation>,
  learningArchiveByTitle: Map<string, ProjectLearningArchiveRecap>,
  learningArchiveConfirmationByTitle: Map<string, ProjectLearningArchiveConfirmation>,
  trackingEffectSummaryByProjectId: Record<string, string> = {},
): ProjectRetrospectiveViewItem[] =>
  outcomeLearning
    .map((learningItem): ProjectRetrospectiveViewItem | undefined => {
      const project = items.find((item) => item.id === learningItem.id);

      if (!project) {
        return undefined;
      }

      const firstAssumption = project.assumptions.find((assumption) => assumption.trim().length > 0);
      const hypothesisSummary = firstAssumption
        ? `核心假设：${firstAssumption}`
        : `核心假设：等待 ${project.owner} 在项目频道补充。`;
      const hasEvidence = project.evidenceRefs.length > 0;
      const riskSummary =
        project.risks && project.risks.length > 0
          ? `需复核风险：${project.risks.slice(0, 2).join('、')}`
          : '风险记录较少，复盘时重点确认是否遗漏交付约束。';
      const messageEffectRecap = resolveRecapByProject(effectRecapByTitle, project);
      // HOP4b: an effect summary the Owner recorded in 跟进 (keyed by the stable project id) fills the
      // 复盘 effect recap when the project channel has not posted an effect recap message. The
      // message-based recap always wins; the tracking summary is a pure fallback and never overrides it.
      const trackingEffectSummary = trackingEffectSummaryByProjectId[project.id]?.trim();
      const hasTrackingEffectSummary = Boolean(
        trackingEffectSummary && !isPlaceholderProjectEffectSummary(trackingEffectSummary),
      );
      const effectRecapSummary =
        messageEffectRecap?.summary ?? (hasTrackingEffectSummary ? trackingEffectSummary : undefined);
      const effectRecapLink = messageEffectRecap?.link;
      const effectRecapMessageId = messageEffectRecap?.messageId;
      const effectRecapConfirmation = resolveRecapByProject(effectRecapConfirmationByTitle, project);
      const hasEffectRecap = Boolean(effectRecapSummary);
      const retrospectiveNote = resolveRecapByProject(retrospectiveNoteByTitle, project);
      const hasRetrospectiveNote = Boolean(retrospectiveNote?.summary);
      const knowledgeProposal = resolveRecapByProject(knowledgeProposalByTitle, project);
      const hasKnowledgeProposal = Boolean(knowledgeProposal?.summary);
      const knowledgeProposalConfirmation = resolveRecapByProject(knowledgeProposalConfirmationByTitle, project);
      const ontocoreReturnRequest = resolveRecapByProject(ontocoreReturnRequestByTitle, project);
      const hasOntoCoreReturnRequest = Boolean(ontocoreReturnRequest?.summary);
      const ontocoreReturnConfirmation = resolveRecapByProject(ontocoreReturnConfirmationByTitle, project);
      const learningArchive = resolveRecapByProject(learningArchiveByTitle, project);
      const hasLearningArchive = Boolean(learningArchive?.summary);
      const learningArchiveConfirmation = resolveRecapByProject(learningArchiveConfirmationByTitle, project);
      let aiJudgement = hasLearningArchive
        ? '学习已归档'
        : hasOntoCoreReturnRequest
        ? '已请求 OntoCore 回流'
        : hasKnowledgeProposal
          ? '已提交知识提案'
          : hasRetrospectiveNote
            ? '已沉淀复盘'
            : hasEffectRecap
              ? '已回收效果'
              : hasEvidence
                ? '可生成学习提案'
                : '需补效果证据';
      let learningAction = hasLearningArchive
        ? '完成学习回流'
        : hasOntoCoreReturnRequest
        ? getProjectKnowledgeReturnLearningAction(ontocoreReturnConfirmation)
        : hasKnowledgeProposal
          ? '等待项目频道确认'
          : hasRetrospectiveNote
            ? '已沉淀纪要'
            : hasEffectRecap || hasEvidence
              ? '生成知识提案'
              : '补齐效果证据';

      if (!hasLearningArchive) {
        if (effectRecapConfirmation?.statusLabel === '数据需补充') {
          aiJudgement = '效果待补证';
          learningAction = '回项目频道补证';
        } else if (effectRecapConfirmation?.statusLabel === '需要复盘讨论') {
          aiJudgement = '需复盘讨论';
          learningAction = '组织复盘讨论';
        }

        if (knowledgeProposalConfirmation?.statusLabel === '补充证据') {
          aiJudgement = '知识待补证';
          learningAction = '知识提案待补证';
        } else if (knowledgeProposalConfirmation?.statusLabel === '有异议') {
          aiJudgement = '知识有异议';
          learningAction = '收敛知识口径';
        } else if (
          knowledgeProposalConfirmation?.statusLabel === '确认可回流' &&
          hasKnowledgeProposal &&
          !hasOntoCoreReturnRequest
        ) {
          aiJudgement = '项目确认可回流';
          learningAction = '生成 OntoCore 请求';
        }
      }

      if (learningArchiveConfirmation?.statusLabel === '已归档') {
        aiJudgement = '学习已确认';
        learningAction = '项目频道已归档';
      } else if (learningArchiveConfirmation?.statusLabel === '需要补充') {
        aiJudgement = '归档待补充';
        learningAction = '补齐归档材料';
      } else if (learningArchiveConfirmation?.statusLabel === '不适用') {
        aiJudgement = '归档不适用';
        learningAction = '说明适用边界';
      }

      return {
        aiJudgement,
        currentProjection: effectRecapSummary ?? learningItem.currentProjection,
        effectRecapConfirmation,
        effectRecapLink,
        effectRecapMessageId,
        effectRecapSummary,
        expectedMetric: learningItem.expectedMetric,
        hypothesisSummary,
        id: learningItem.id,
        knowledgeProposal: `将「${project.title}」的目标、证据、实际结果和风险处理沉淀为知识提案，回流到项目频道与 OntoCore 候选知识。`,
        knowledgeProposalConfirmation,
        knowledgeProposalMessageId: knowledgeProposal?.messageId,
        knowledgeProposalSummary: knowledgeProposal?.summary,
        learningArchiveConfirmation,
        learningArchiveMessageId: learningArchive?.messageId,
        learningArchiveSummary: learningArchive?.summary,
        learningAction,
        modelCalibration: `根据实际收益、投入偏差和证据强度，建议校准下一轮 ${modelLabel} 的信心与投入参数。`,
        ontocoreReturnConfirmation,
        ontocoreReturnRequestMessageId: ontocoreReturnRequest?.messageId,
        ontocoreReturnRequestSummary: ontocoreReturnRequest?.summary,
        project,
        retrospectiveNoteMessageId: retrospectiveNote?.messageId,
        retrospectiveNoteSummary: retrospectiveNote?.summary,
        retrospectiveDraft: `${learningItem.aiRetrospectiveDraft} ${
          hasEffectRecap ? '已收到最近效果回收，优先结合下方实证更新假设判断。' : riskSummary
        }`,
        title: learningItem.title,
      };
    })
    .filter((item): item is ProjectRetrospectiveViewItem => Boolean(item));

export const getProjectKnowledgeReturnLearningAction = (confirmation?: ProjectKnowledgeReturnConfirmation) => {
  if (!confirmation || confirmation.statusLabel === '待项目确认') {
    return '等待项目频道确认';
  }

  if (confirmation.statusLabel === '确认准确') {
    return '项目频道已确认';
  }

  return `项目频道${confirmation.statusLabel}`;
};

export const getProjectRetrospectiveRecommendedEntryLabel = (item: ProjectRetrospectiveViewItem) => {
  if (item.learningArchiveConfirmation?.statusLabel === '已归档') {
    return '查看学习归档';
  }

  if (item.effectRecapConfirmation && item.effectRecapConfirmation.statusLabel !== '效果已确认') {
    return '生成效果回收追问';
  }

  if (item.knowledgeProposalConfirmation && item.knowledgeProposalConfirmation.statusLabel !== '确认可回流') {
    return '生成知识提案追问';
  }

  if (item.ontocoreReturnConfirmation && item.ontocoreReturnConfirmation.statusLabel !== '确认准确') {
    return '生成回流追问';
  }

  if (item.ontocoreReturnConfirmation?.statusLabel === '确认准确' && !item.learningArchiveSummary) {
    return '生成学习归档';
  }

  if (item.knowledgeProposalSummary && item.knowledgeProposalConfirmation?.statusLabel === '确认可回流') {
    return '生成 OntoCore 回流请求';
  }

  if (item.learningAction === '生成知识提案') {
    return '生成知识提案';
  }

  return '生成项目频道复盘文档';
};

export const buildProjectRetrospectiveAcceptanceQueueInput = (item: ProjectRetrospectiveViewItem) => ({
  aiJudgement: item.aiJudgement,
  channelId: getProjectRetrospectiveChannelId(item),
  currentProjection: item.currentProjection,
  effectRecapConfirmation: item.effectRecapConfirmation,
  effectRecapSummary: item.effectRecapSummary,
  expectedMetric: item.expectedMetric,
  hypothesisSummary: item.hypothesisSummary,
  knowledgeProposal: item.knowledgeProposal,
  knowledgeProposalConfirmation: item.knowledgeProposalConfirmation,
  knowledgeProposalSummary: item.knowledgeProposalSummary,
  learningAction: item.learningAction,
  learningArchiveConfirmation: item.learningArchiveConfirmation,
  learningArchiveSummary: item.learningArchiveSummary,
  modelCalibration: item.modelCalibration,
  ontocoreReturnConfirmation: item.ontocoreReturnConfirmation,
  ontocoreReturnRequestSummary: item.ontocoreReturnRequestSummary,
  owner: item.project.owner,
  project: {
    evidenceRefs: item.project.evidenceRefs,
    implementationStrategy: item.project.implementationStrategy,
    nonGoals: item.project.nonGoals,
    risks: item.project.risks,
    scope: item.project.scope,
  },
  retrospectiveNoteSummary: item.retrospectiveNoteSummary,
  title: item.title,
});

export const buildProjectRetrospectiveAcceptanceModel = (item: ProjectRetrospectiveViewItem) => {
  const hasRetrospectiveDocument = Boolean(item.retrospectiveNoteSummary || item.learningArchiveSummary);
  const hasEffectEvidence = Boolean(item.effectRecapSummary);
  const isEffectBlocked =
    item.effectRecapConfirmation?.statusLabel === '数据需补充' ||
    item.effectRecapConfirmation?.statusLabel === '需要复盘讨论';
  const isEffectConfirmed = item.effectRecapConfirmation?.statusLabel === '效果已确认';
  const hasProjectConfirmation = Boolean(
    isEffectConfirmed ||
      item.knowledgeProposalConfirmation?.statusLabel === '确认可回流' ||
      item.ontocoreReturnConfirmation?.statusLabel === '确认准确' ||
      item.learningArchiveConfirmation?.statusLabel === '已归档',
  );
  const projectRiskLessons = (item.project.risks ?? []).filter((risk) => risk.trim().length > 0);
  const hasRiskLesson = projectRiskLessons.length > 0;
  const isArchived = item.learningArchiveConfirmation?.statusLabel === '已归档';
  const statusLabel = isArchived
    ? '已验收归档'
    : isEffectBlocked
      ? '暂缓验收'
      : !hasRetrospectiveDocument
        ? '待项目频道复盘文档'
        : !hasEffectEvidence
          ? '待上线效果数据'
          : '可进入验收';
  const statusDetail = isArchived
    ? '项目频道已确认学习归档，管理频道只保留经验收集与模型校准线索。'
    : isEffectBlocked
      ? item.effectRecapConfirmation?.actionLabel ?? '项目频道需要补齐效果证据或组织复盘讨论。'
      : !hasRetrospectiveDocument
        ? '先由项目管理 Agent 把 BRD、讨论、需求和策略整理成项目频道 Canvas 复盘文档。'
        : !hasEffectEvidence
          ? '等待 Owner 补充上线效果数据、分析链接和样本口径。'
          : '复盘材料、效果证据和学习回流线索已具备，可以进入 PMO 验收。';

  return {
    dataNeeds: [
      {
        detail: item.effectRecapLink ? `已关联分析链接：${item.effectRecapLink}` : '需要 Owner 补充指标口径、样本范围和分析链接。',
        label: '上线效果数据',
      },
      {
        detail: `${item.currentProjection}；验收时对齐需求 List 完成明细和上线范围。`,
        label: '需求 List 完成明细',
      },
      {
        detail: `复核 ${getProjectRetrospectiveChannelId(item)} 中的关键讨论、评审追问、风险描述和决策记录。`,
        label: '关键讨论与决策',
      },
    ],
    gates: [
      {
        detail: hasRetrospectiveDocument
          ? '已发现项目频道复盘材料，可作为验收入口。'
          : '等待项目频道 Canvas 复盘文档生成或更新。',
        label: '复盘文档',
        statusLabel: hasRetrospectiveDocument ? '已满足' : '待补齐',
      },
      {
        detail: hasEffectEvidence ? item.currentProjection : '需要补齐上线效果、分析链接和口径说明。',
        label: '效果证据',
        statusLabel: hasEffectEvidence ? '已满足' : '待补齐',
      },
      {
        detail: item.hypothesisSummary,
        label: '假设验证',
        statusLabel: item.hypothesisSummary.includes('等待') ? '待补齐' : '已满足',
      },
      {
        detail: `对照 ${item.expectedMetric}`,
        label: '需求完成',
        statusLabel: item.currentProjection.includes('等待') ? '待补齐' : '已满足',
      },
      {
        detail: hasRiskLesson ? projectRiskLessons.slice(0, 2).join('；') : '风险记录较少，复盘验收时确认是否遗漏风险。',
        label: '风险处理',
        statusLabel: hasRiskLesson ? '已满足' : '待复核',
      },
      {
        detail: hasProjectConfirmation ? '项目频道已有确认或归档投票，可进入管理侧验收。' : '等待项目频道确认效果、知识或学习归档。',
        label: '项目频道确认',
        statusLabel: hasProjectConfirmation ? '已满足' : '待确认',
      },
    ],
    governanceActions: [
      {
        detail: hasRetrospectiveDocument && hasEffectEvidence ? 'PMO 可验收复盘文档和证据完整性。' : '等待文档和效果证据补齐后再验收。',
        label: '验收复盘',
      },
      {
        detail: isEffectBlocked ? statusDetail : '如证据不足，退回项目频道补证，不在管理频道重写复盘正文。',
        label: '退回补证',
      },
      {
        detail: item.knowledgeProposalSummary ? '已形成知识提案，等待确认回流。' : '从复盘文档中抽取可复用经验、反例和适用边界。',
        label: '收集经验',
      },
      {
        detail: item.modelCalibration,
        label: '纳入模型校准',
      },
    ],
    lessons: [
      {
        detail:
          item.project.implementationStrategy ||
          item.project.scope ||
          '等待项目频道复盘文档补齐实际策略、范围取舍和关键路径。',
        label: '可复用策略',
      },
      {
        detail: hasRiskLesson ? projectRiskLessons.slice(0, 2).join('；') : '风险记录较少，需要在验收时确认是否有被低估的依赖。',
        label: '风险教训',
      },
      {
        detail: `${item.currentProjection}；同步检查 PRD 变更、需求拆解和沟通成本。`,
        label: '需求/PRD 教训',
      },
      {
        detail: item.modelCalibration,
        label: '模型校准建议',
      },
    ],
    returnTargets: [
      {
        detail: item.knowledgeProposalSummary ?? item.knowledgeProposal,
        label: 'OntoCore 候选知识',
      },
      {
        detail: '进入同类项目的 BRD 模板提示、风险提醒和优先级模型校准上下文。',
        label: '后续项目上下文',
      },
    ],
    statusDetail,
    statusLabel,
  };
};

export const getProjectRetrospectiveResearchSummary = (project: ProjectPriorityItem) =>
  [
    project.marketOpportunity,
    project.marketResearch,
    project.userResearch,
    project.userInterviewSummary,
    project.currentDataAnalysis,
    project.competitorResearch,
  ]
    .filter((value): value is string => Boolean(value?.trim()))
    .slice(0, 3)
    .join('\n') || '待从项目频道讨论、调研文档、数据分析和竞对调研中补齐证据。';

export const getProjectRetrospectiveChannelId = (item: ProjectRetrospectiveViewItem) =>
  projectChannelIdByTitle[item.title] ?? item.project.channelId;

export const buildProjectRetrospectiveDocumentSources = (item: ProjectRetrospectiveViewItem) => [
  {
    label: 'BRD 目标',
    value: item.project.goal || item.project.expectedOutcome,
  },
  {
    label: '调研证据',
    value: getProjectRetrospectiveResearchSummary(item.project),
  },
  {
    label: '核心假设',
    value: item.project.assumptions.length > 0 ? item.project.assumptions.join('；') : item.hypothesisSummary,
  },
  {
    label: '过程讨论',
    value: `结合 ${getProjectRetrospectiveChannelId(item)} 中的项目讨论、评审追问、风险描述和效果回收确认。`,
  },
  {
    label: '已实现需求',
    value: `${item.currentProjection}；对照预期指标：${item.expectedMetric}`,
  },
  {
    label: '采取策略',
    value: item.project.implementationStrategy || item.project.scope || '待项目 Owner 补充实际执行策略和范围取舍。',
  },
];

export const buildProjectRetrospectiveFrameworkSuggestions = (item: ProjectRetrospectiveViewItem) => [
  {
    label: '复盘人',
    value: `${item.project.owner}、产品负责人、研发负责人、数据分析、PMO、项目管理 Agent`,
  },
  {
    label: '重点复盘内容',
    value: '目标达成、假设成立度、需求完成质量、策略取舍、风险处理、上线效果和可复用经验。',
  },
  {
    label: '要准备的数据',
    value: 'BRD、项目频道讨论、需求 List 完成明细、上线效果指标、分析链接、风险和决策记录。',
  },
];

export type ProjectRetrospectiveMaterialPacketGroup = {
  label: string;
  summary: string;
  items: Array<{
    label: string;
    value: string;
  }>;
};

export const buildProjectRetrospectiveMaterialPacket = (
  item: ProjectRetrospectiveViewItem,
): ProjectRetrospectiveMaterialPacketGroup[] => {
  const project = item.project;
  const review = reviewProjectInitiationBrief(project);
  const model = getProjectPriorityModel(project.modelId);
  const score = calculateProjectPriorityScore(project, project.modelId);
  const researchSummary = getProjectRetrospectiveResearchSummary(project);
  const riskSummary =
    project.risks && project.risks.length > 0
      ? project.risks.slice(0, 2).join('；')
      : '风险记录较少，复盘时需要确认是否遗漏进度、资源或外部依赖。';
  const milestoneSummary =
    project.milestones && project.milestones.length > 0
      ? project.milestones
          .slice(0, 2)
          .map((milestone) => `${milestone.timeframe} ${milestone.title}`)
          .join('；')
      : '等待 Owner 补充里程碑承诺和验收窗口。';
  const confirmationSummary =
    item.effectRecapConfirmation?.statusLabel ??
    item.knowledgeProposalConfirmation?.statusLabel ??
    item.ontocoreReturnConfirmation?.statusLabel ??
    '等待项目频道确认效果、知识或学习归档。';
  const pendingQuestions = [
    !item.effectRecapSummary ? '上线效果样本、分析链接和指标口径' : undefined,
    item.hypothesisSummary.includes('等待') ? '核心假设证据' : undefined,
    project.risks && project.risks.length > 0 ? undefined : '风险是否被低估',
  ].filter((question): question is string => Boolean(question));

  return [
    {
      items: [
        { label: 'BRD 目标', value: project.goal || project.expectedOutcome },
        { label: '战略支撑', value: project.strategicTarget || project.expectedOutcome },
        { label: '调研证据', value: researchSummary },
        {
          label: '核心假设',
          value: project.assumptions.length > 0 ? project.assumptions.join('；') : item.hypothesisSummary,
        },
      ],
      label: '立项与证据',
      summary: '从项目 BRD 和频道证据抽取复盘基线。',
    },
    {
      items: [
        { label: '评审追问', value: review.nextAction },
        {
          label: '优先级模型',
          value: `${model.shortLabel} · AI 建议分 ${Math.round(score.score)}，用于对比委员会当时的资源取舍。`,
        },
        { label: '资源承诺', value: milestoneSummary },
        { label: '决策结论', value: `${confirmationSummary}；复盘时只验收结论和证据，不重写项目事实。` },
      ],
      label: '评审与优先级',
      summary: '保留当时为什么立项、为什么排这个优先级。',
    },
    {
      items: [
        { label: '已实现需求', value: `${item.currentProjection}；对照 ${item.expectedMetric}` },
        { label: '范围变化', value: project.scope || project.nonGoals || '等待项目频道复盘文档补齐范围变化。' },
        {
          label: '采取策略',
          value: project.implementationStrategy || '等待项目 Owner 补充实际策略、取舍和关键路径。',
        },
        { label: '上线内容', value: item.effectRecapSummary || item.currentProjection },
      ],
      label: '执行与范围',
      summary: '把需求完成、实际策略和上线内容放在同一判断口径里。',
    },
    {
      items: [
        { label: '效果指标', value: `${item.expectedMetric}；当前结果：${item.currentProjection}` },
        { label: '分析链接', value: item.effectRecapLink || '等待 Owner 补充分析链接或效果看板。' },
        { label: '风险处理', value: riskSummary },
        {
          label: '沟通问题',
          value: `复核 ${getProjectRetrospectiveChannelId(item)} 的关键讨论、评审追问、风险描述和决策记录。`,
        },
      ],
      label: '效果与风险',
      summary: '复盘重点放在事实证据、风险处理和沟通成本。',
    },
    {
      items: [
        { label: '复盘人', value: `${project.owner}、产品负责人、研发负责人、数据分析、PMO、项目管理 Agent` },
        {
          label: '重点复盘内容',
          value: '目标达成、假设成立度、需求完成质量、策略取舍、风险处理、上线效果和可复用经验。',
        },
        {
          label: '准备数据',
          value: 'BRD、项目频道讨论、需求 List 完成明细、上线效果指标、分析链接、风险和决策记录。',
        },
        {
          label: '待确认问题',
          value:
            pendingQuestions.length > 0
              ? pendingQuestions.join('；')
              : '确认学习归档范围、适用边界和下一轮优先级模型校准口径。',
        },
      ],
      label: '复盘会议准备',
      summary: '让复盘会议聚焦少量待确认问题，而不是重新阅读全部材料。',
    },
  ];
};

export const buildProjectRetrospectiveNoteDraft = (item: ProjectRetrospectiveViewItem): ProjectRetrospectiveNoteDraft => ({
  body: [
    `项目复盘文档：${item.title}`,
    '',
    '文档位置',
    '项目频道文档',
    '',
    '项目管理 Agent 初步复盘材料',
    item.retrospectiveDraft,
    '',
    '复盘材料包',
    ...buildProjectRetrospectiveMaterialPacket(item).flatMap((group) => [
      group.label,
      group.summary,
      ...group.items.flatMap((packetItem) => [packetItem.label, packetItem.value]),
      '',
    ]),
    '材料来源',
    ...buildProjectRetrospectiveDocumentSources(item).flatMap((source) => [source.label, source.value, '']),
    '复盘框架建议',
    ...buildProjectRetrospectiveFrameworkSuggestions(item).flatMap((suggestion) => [
      suggestion.label,
      suggestion.value,
      '',
    ]),
    ...(item.effectRecapSummary
      ? ['最近效果回收', item.effectRecapSummary, ...(item.effectRecapLink ? [`分析链接：${item.effectRecapLink}`] : []), '']
      : []),
    ...(item.effectRecapConfirmation
      ? [
          '项目频道效果回收确认',
          `${item.effectRecapConfirmation.statusLabel} · ${item.effectRecapConfirmation.voteCount} 票`,
          item.effectRecapConfirmation.actionLabel,
          '',
        ]
      : []),
    '假设验证',
    item.hypothesisSummary,
    `预期指标：${item.expectedMetric}`,
    `当前结果：${item.currentProjection}`,
    '',
    '知识回流建议',
    item.knowledgeProposal,
    '',
    '下一轮模型校准',
    item.modelCalibration,
  ].join('\n'),
  documentPlacement: {
    channelId: getProjectRetrospectiveChannelId(item),
    documentTitle: `${item.title} 复盘文档`,
    locationLabel: '项目频道文档',
  },
  sourceLabel: `项目频道复盘文档 · ${item.title}`,
  sourceRefs: Array.from(
    new Set([
      `project-retrospective:${item.id}`,
      `project-retrospective-document:${getProjectRetrospectiveChannelId(item)}`,
      `project:${item.id}`,
      `channel:${getProjectRetrospectiveChannelId(item)}`,
      item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
      item.effectRecapConfirmation ? `message:${item.effectRecapConfirmation.messageId}` : undefined,
      item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
      item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
      item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
      item.effectRecapLink,
      ...item.project.evidenceRefs,
    ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
  ),
});

export const buildProjectKnowledgeProposalDraft = (item: ProjectRetrospectiveViewItem): ProjectKnowledgeProposalDraft => ({
  body: [
    `项目知识提案：${item.title}`,
    '',
    '知识回流建议',
    item.knowledgeProposal,
    '',
    '复盘依据',
    item.retrospectiveNoteSummary ?? item.retrospectiveDraft,
    '',
    ...(item.effectRecapSummary ? ['效果证据', item.effectRecapSummary, ''] : []),
    '假设验证',
    item.hypothesisSummary,
    `预期指标：${item.expectedMetric}`,
    `当前结果：${item.currentProjection}`,
    '',
    '模型校准建议',
    item.modelCalibration,
    '',
    '下一步',
    '提交 OntoCore 候选知识，并同步项目频道 Owner 确认是否纳入后续策略和优先级模型校准。',
  ].join('\n'),
  knowledgeReturn: {
    kind: 'knowledge_proposal',
    projectId: item.id,
    sourceChannelId: item.project.channelId,
    title: `${item.title} · 知识提案`,
    summary: item.knowledgeProposalSummary ?? item.knowledgeProposal,
    evidenceRefs: item.project.evidenceRefs,
  },
  sourceLabel: `项目知识提案 · ${item.title}`,
  sourceRefs: Array.from(
    new Set([
      `project-knowledge-proposal:${item.id}`,
      `project:${item.id}`,
      `channel:${item.project.channelId}`,
      item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
      item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
      item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
      item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
      item.effectRecapLink,
      ...item.project.evidenceRefs,
    ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
  ),
});

export const buildProjectEffectRecapFollowUpDraft = (
  item: ProjectRetrospectiveViewItem,
): ProjectEffectRecapFollowUpDraft => {
  const confirmation = item.effectRecapConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';
  const actionLine = confirmation?.actionLabel ?? '等待项目 Owner 确认效果口径和证据是否充分。';

  return {
    body: [
      `项目效果回收追问：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      actionLine,
      '',
      '需要补充',
      confirmation?.statusLabel === '需要复盘讨论'
        ? '请项目 Owner 召集项目成员补充争议口径、用户反馈、上线范围变化和需要 PMO 参与判断的问题。'
        : '请项目 Owner 补充数据证据、分析链接、样本口径和上线范围说明，避免复盘结论基于不完整数据定稿。',
      '',
      '效果证据',
      item.effectRecapSummary ?? item.currentProjection,
      ...(item.effectRecapLink ? [`分析链接：${item.effectRecapLink}`] : []),
      '',
      'PMO 下一步',
      '项目频道补齐证据并重新确认后，PMO 再生成项目频道复盘文档、知识提案和模型校准建议。',
    ].join('\n'),
    sourceLabel: `效果回收追问 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-effect-recap-follow-up:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
        item.effectRecapLink,
        ...item.project.evidenceRefs,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

export const buildOntoCoreReturnRequestDraft = (item: ProjectRetrospectiveViewItem): ProjectOntoCoreReturnRequestDraft => ({
  body: [
    `OntoCore 知识回流请求：${item.title}`,
    '',
    '候选知识',
    item.knowledgeProposalSummary ?? item.knowledgeProposal,
    '',
    '来源知识提案',
    item.knowledgeProposalSummary ?? '等待项目管理委员会补齐知识提案摘要。',
    '',
    ...(item.knowledgeProposalConfirmation
      ? [
          '项目频道知识提案确认',
          `${item.knowledgeProposalConfirmation.statusLabel} · ${item.knowledgeProposalConfirmation.voteCount} 票`,
          item.knowledgeProposalConfirmation.actionLabel,
          '',
        ]
      : []),
    '复盘依据',
    item.retrospectiveNoteSummary ?? item.retrospectiveDraft,
    '',
    ...(item.effectRecapSummary ? ['效果证据', item.effectRecapSummary, ''] : []),
    '模型校准建议',
    item.modelCalibration,
    '',
    '治理说明',
    'SignalHub 仅提交候选知识、证据引用和模型校准建议；正式入库、本体归属、权限和长期记忆由 OntoCore 审核确认。',
  ].join('\n'),
  knowledgeReturn: {
    kind: 'ontocore_return',
    projectId: item.id,
    sourceChannelId: item.project.channelId,
    title: `${item.title} · OntoCore 回流`,
    summary: item.ontocoreReturnRequestSummary ?? item.knowledgeProposalSummary ?? item.knowledgeProposal,
    evidenceRefs: item.project.evidenceRefs,
  },
  sourceLabel: `OntoCore 知识回流 · ${item.title}`,
  sourceRefs: Array.from(
    new Set([
      `ontocore-return-request:${item.id}`,
      `project:${item.id}`,
      `channel:${item.project.channelId}`,
      item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
      item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
      item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
      item.knowledgeProposalConfirmation ? `message:${item.knowledgeProposalConfirmation.messageId}` : undefined,
      item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
      item.effectRecapLink,
      ...item.project.evidenceRefs,
    ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
  ),
});

export const buildProjectKnowledgeProposalFollowUpDraft = (
  item: ProjectRetrospectiveViewItem,
): ProjectKnowledgeProposalFollowUpDraft => {
  const confirmation = item.knowledgeProposalConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';
  const actionLine = confirmation?.actionLabel ?? '等待项目 Owner 确认知识提案是否可回流。';

  return {
    body: [
      `知识提案追问：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      actionLine,
      '',
      '需要补充',
      confirmation?.statusLabel === '有异议'
        ? '请项目 Owner 和成员说明哪些经验、证据或模型校准建议不准确，并给出可替换表述。'
        : '请项目 Owner 补充上线效果、数据分析或用户反馈，说明该经验是否可被项目管理委员会提交 OntoCore。',
      '',
      '知识提案',
      item.knowledgeProposalSummary ?? item.knowledgeProposal,
      '',
      'PMO 下一步',
      '补齐后由项目管理频道更新知识提案，并同步项目频道重新确认。',
    ].join('\n'),
    sourceLabel: `知识提案追问 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-knowledge-proposal-follow-up:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
        item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
        item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
        item.effectRecapLink,
        ...item.project.evidenceRefs,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

export const buildProjectKnowledgeReturnFollowUpDraft = (
  item: ProjectRetrospectiveViewItem,
): ProjectKnowledgeReturnFollowUpDraft => {
  const confirmation = item.ontocoreReturnConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';
  const actionLine = confirmation?.actionLabel ?? '等待项目 Owner 确认候选知识是否准确。';

  return {
    body: [
      `知识回流追问：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      actionLine,
      '',
      '需要补充',
      confirmation?.statusLabel === '有异议'
        ? '请项目 Owner 和项目成员说明哪些候选知识、证据或模型校准建议不准确，并给出可替换表述。'
        : '请项目 Owner 补充可被 OntoCore 审核的证据链接、上线效果、用户反馈或数据分析结论。',
      '',
      '候选知识',
      item.ontocoreReturnRequestSummary ?? item.knowledgeProposalSummary ?? item.knowledgeProposal,
      '',
      'PMO 下一步',
      '补齐后由项目管理频道更新 OntoCore 回流请求，并同步项目频道重新确认。',
    ].join('\n'),
    sourceLabel: `知识回流追问 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-knowledge-return-follow-up:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
        item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

export const buildProjectLearningArchiveDraft = (item: ProjectRetrospectiveViewItem): ProjectLearningArchiveDraft => {
  const confirmation = item.ontocoreReturnConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';

  return {
    body: [
      `项目学习归档：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      confirmation?.actionLabel ?? '等待项目 Owner 确认候选知识是否准确。',
      '',
      '知识回流结论',
      '候选知识已由项目频道确认准确，可作为 OntoCore 候选知识、项目复盘资产和下一轮优先级模型校准依据。',
      '',
      '候选知识',
      item.ontocoreReturnRequestSummary ?? item.knowledgeProposalSummary ?? item.knowledgeProposal,
      '',
      '后续模型校准',
      item.modelCalibration,
      '',
      '项目频道同步',
      '同步给项目频道，Owner 和成员可在后续项目立项、需求拆解和复盘时引用这次学习结果。',
    ].join('\n'),
    knowledgeReturn: {
      kind: 'learning_archive',
      projectId: item.id,
      sourceChannelId: item.project.channelId,
      title: `${item.title} · 学习归档`,
      summary:
        item.learningArchiveSummary ??
        item.ontocoreReturnRequestSummary ??
        item.knowledgeProposalSummary ??
        item.knowledgeProposal,
      evidenceRefs: item.project.evidenceRefs,
    },
    sourceLabel: `学习归档 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-learning-archive:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
        item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
        item.retrospectiveNoteMessageId ? `message:${item.retrospectiveNoteMessageId}` : undefined,
        item.effectRecapMessageId ? `message:${item.effectRecapMessageId}` : undefined,
        item.effectRecapLink,
        ...item.project.evidenceRefs,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};

export const buildProjectLearningArchiveFollowUpDraft = (
  item: ProjectRetrospectiveViewItem,
): ProjectLearningArchiveFollowUpDraft => {
  const confirmation = item.learningArchiveConfirmation;
  const statusLine = confirmation
    ? `${confirmation.statusLabel} · ${confirmation.voteCount} 票`
    : '待项目确认 · 0 票';
  const actionLine = confirmation?.actionLabel ?? '等待项目频道确认学习归档是否进入后续项目上下文。';

  return {
    body: [
      `学习归档追问：${item.title}`,
      '',
      '项目频道确认状态',
      statusLine,
      actionLine,
      '',
      '需要补充',
      confirmation?.statusLabel === '不适用'
        ? '请项目 Owner 说明这份学习归档不适用于哪些后续场景，并给出可保留、需删除或需改写的边界。'
        : '请项目 Owner 补充归档材料、效果链接、适用范围和可引用限制，帮助 PMO 判断是否可进入后续项目上下文。',
      '',
      '学习归档',
      item.learningArchiveSummary ?? item.ontocoreReturnRequestSummary ?? item.knowledgeProposalSummary ?? item.knowledgeProposal,
      '',
      'PMO 下一步',
      '补齐后由项目管理频道更新学习归档，并同步项目频道重新确认。',
    ].join('\n'),
    sourceLabel: `学习归档追问 · ${item.title}`,
    sourceRefs: Array.from(
      new Set([
        `project-learning-archive-follow-up:${item.id}`,
        `project:${item.id}`,
        `channel:${item.project.channelId}`,
        confirmation?.messageId ? `message:${confirmation.messageId}` : undefined,
        item.learningArchiveMessageId ? `message:${item.learningArchiveMessageId}` : undefined,
        item.ontocoreReturnRequestMessageId ? `message:${item.ontocoreReturnRequestMessageId}` : undefined,
        item.knowledgeProposalMessageId ? `message:${item.knowledgeProposalMessageId}` : undefined,
        item.effectRecapLink,
        ...item.project.evidenceRefs,
      ].filter((sourceRef): sourceRef is string => Boolean(sourceRef))),
    ),
  };
};
