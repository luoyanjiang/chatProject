export type ProjectRetrospectiveLearningImpactProject = {
  evidenceRefs: string[];
  implementationStrategy?: string;
  nonGoals?: string;
  risks?: string[];
  scope?: string;
};

export type ProjectRetrospectiveLearningImpactItem = {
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
  project: ProjectRetrospectiveLearningImpactProject;
};

export type ProjectRetrospectiveLearningImpactGroup = {
  items: Array<{
    detail: string;
    label: string;
    value: string;
  }>;
  label: string;
  summary: string;
  tone: 'critical' | 'info' | 'success' | 'warning';
};

export const buildProjectRetrospectiveLearningImpactPacket = (
  item: ProjectRetrospectiveLearningImpactItem,
  recommendedEntryLabel: string,
): ProjectRetrospectiveLearningImpactGroup[] => {
  const hasEffectEvidence = Boolean(item.effectRecapSummary);
  const hasConfirmedEffect = item.effectRecapConfirmation?.statusLabel === '效果已确认';
  const hasKnowledgeProposal = Boolean(item.knowledgeProposalSummary);
  const hasKnowledgeConfirmation = item.knowledgeProposalConfirmation?.statusLabel === '确认可回流';
  const hasOntoCoreRequest = Boolean(item.ontocoreReturnRequestSummary);
  const hasOntoCoreConfirmation = item.ontocoreReturnConfirmation?.statusLabel === '确认准确';
  const hasLearningArchive = Boolean(item.learningArchiveSummary);
  const isArchived = item.learningArchiveConfirmation?.statusLabel === '已归档';
  const riskLessons = (item.project.risks ?? []).filter((risk) => risk.trim().length > 0);
  const evidenceCount = item.project.evidenceRefs.length + (hasEffectEvidence ? 1 : 0) + (hasKnowledgeProposal ? 1 : 0);
  const effectStatus = item.effectRecapConfirmation?.statusLabel ?? (hasEffectEvidence ? '待项目确认' : '待补效果');
  const evidenceStrength = evidenceCount >= 4 ? '强' : evidenceCount >= 2 ? '中' : '弱';
  const boundedScope = item.project.nonGoals || item.project.scope || '等待项目频道补充适用边界和不适用场景。';
  const failurePattern =
    riskLessons.length > 0 ? riskLessons.slice(0, 2).join('；') : '风险记录较少，需反方审查员确认是否存在遗漏风险。';
  const reusablePattern =
    item.project.implementationStrategy || item.project.scope || item.knowledgeProposalSummary || item.knowledgeProposal;
  const pmoAcceptance = isArchived
    ? '已验收归档'
    : hasEffectEvidence && (hasKnowledgeProposal || hasLearningArchive)
      ? '可验收'
      : '待材料';

  return [
    {
      items: [
        {
          detail: `验收时对齐 BRD 成功指标、上线效果口径和需求 List 完成明细。`,
          label: '指标口径',
          value: item.expectedMetric,
        },
        {
          detail: hasEffectEvidence ? item.currentProjection : '等待 Owner 补充上线效果、分析链接和样本口径。',
          label: '达成偏差',
          value: effectStatus,
        },
        {
          detail: item.hypothesisSummary,
          label: '假设结论',
          value: item.hypothesisSummary.includes('等待') ? '待补证' : '可复核',
        },
        {
          detail: `${evidenceCount} 条项目证据、效果回收或知识提案可用于验收。`,
          label: '证据强度',
          value: evidenceStrength,
        },
      ],
      label: '指标与假设',
      summary: '先确认复盘是不是建立在同一套指标和假设口径上。',
      tone: hasConfirmedEffect ? 'success' : hasEffectEvidence ? 'info' : 'warning',
    },
    {
      items: [
        {
          detail: reusablePattern,
          label: '可复用模式',
          value: hasKnowledgeProposal || hasLearningArchive ? '已提炼' : '待提炼',
        },
        {
          detail: failurePattern,
          label: '失败模式',
          value: riskLessons.length > 0 ? '已识别' : '待审查',
        },
        {
          detail: boundedScope,
          label: '适用边界',
          value: item.project.nonGoals ? '已定义' : '待确认',
        },
        {
          detail: '检查幸存者偏差、错误归因、样本不足和不可复用场景，再允许回流组织知识。',
          label: '反方审查',
          value:
            item.effectRecapConfirmation?.statusLabel === '需要复盘讨论' ||
            item.knowledgeProposalConfirmation?.statusLabel === '有异议'
              ? '需讨论'
              : '待抽检',
        },
      ],
      label: '经验与反例',
      summary: '把成功经验和反例同时收住，避免只沉淀漂亮结论。',
      tone: riskLessons.length > 0 && item.project.nonGoals ? 'success' : 'warning',
    },
    {
      items: [
        {
          detail: item.knowledgeProposalSummary ?? item.knowledgeProposal,
          label: '知识提案',
          value: hasKnowledgeProposal ? '已提交' : '待生成',
        },
        {
          detail: item.ontocoreReturnRequestSummary ?? '等待项目频道确认知识提案可回流后，再生成 OntoCore 回流请求。',
          label: 'OntoCore 状态',
          value: hasOntoCoreConfirmation ? '确认准确' : hasOntoCoreRequest ? '已请求' : '待请求',
        },
        {
          detail: item.learningArchiveSummary ?? '等待 OntoCore 回流确认后生成项目频道学习归档。',
          label: '学习归档',
          value: isArchived ? '已归档' : hasLearningArchive ? '待确认' : '待生成',
        },
        {
          detail: '回流后由 OntoCore 匹配相似项目、复用风险、指标口径和历史收益偏差。',
          label: '相似案例',
          value: hasOntoCoreConfirmation || isArchived ? '可匹配' : '待回流',
        },
      ],
      label: '知识回流',
      summary: '确认学习是否从项目频道走到 OntoCore 和后续项目上下文。',
      tone: isArchived ? 'success' : hasKnowledgeConfirmation || hasOntoCoreRequest ? 'info' : 'warning',
    },
    {
      items: [
        {
          detail: hasEffectEvidence
            ? '可从偏差、失败模式或复用模式生成下一轮信号候选。'
            : '效果证据不足，暂不生成反向 Signal。',
          label: '反向 Signal',
          value: hasEffectEvidence ? '可生成' : '待证据',
        },
        {
          detail: '根据复盘健康度、知识同步完成度、失败/复用模式调整机会证据强度和热度。',
          label: 'Opportunity 影响',
          value: hasKnowledgeProposal || hasLearningArchive ? '可更新' : '待经验',
        },
        {
          detail: '闭环完成后可将对应 Idea 标记为 Completed，并保留复盘来源。',
          label: 'Idea 状态',
          value: isArchived ? '可完成' : '进行中',
        },
        {
          detail: item.modelCalibration,
          label: '优先级模型',
          value: hasEffectEvidence ? '可校准' : '待效果',
        },
      ],
      label: '组织影响',
      summary: '把复盘结果转成下一轮信号、机会、Idea 和模型校准输入。',
      tone: hasEffectEvidence && (hasKnowledgeProposal || hasLearningArchive) ? 'success' : 'info',
    },
    {
      items: [
        {
          detail:
            item.learningArchiveConfirmation?.actionLabel ??
            item.knowledgeProposalConfirmation?.actionLabel ??
            item.effectRecapConfirmation?.actionLabel ??
            '等待项目 Owner 和成员在项目频道确认复盘事实。',
          label: 'Owner 确认',
          value:
            item.learningArchiveConfirmation?.statusLabel ??
            item.knowledgeProposalConfirmation?.statusLabel ??
            item.effectRecapConfirmation?.statusLabel ??
            '待确认',
        },
        {
          detail: pmoAcceptance === '可验收' ? 'PMO 可验收材料完整性并进入经验收集。' : 'PMO 暂缓验收，避免替项目频道补写事实。',
          label: 'PMO 验收',
          value: pmoAcceptance,
        },
        {
          detail:
            pmoAcceptance === '待材料'
              ? '回到项目频道补齐 Canvas 复盘文档、效果数据、分析链接或确认投票。'
              : '若后续出现异议，回项目频道补证并更新学习归档。',
          label: '补证路径',
          value: pmoAcceptance === '待材料' ? '回项目频道' : '按需补证',
        },
        {
          detail: '沿用复盘下一步卡片的推荐入口，避免在影响包里另起一套审批流。',
          label: '下一步入口',
          value: recommendedEntryLabel,
        },
      ],
      label: '治理动作',
      summary: '保留管理频道的验收、补证和回流职责边界。',
      tone: pmoAcceptance === '可验收' || pmoAcceptance === '已验收归档' ? 'success' : 'warning',
    },
  ];
};
