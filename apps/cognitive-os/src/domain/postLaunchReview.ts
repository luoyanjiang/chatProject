import type {
  ActionItem,
  LearningLoopReview,
  LearningReviewAction,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionPipeline,
  ProductionSystemStatusRecord,
  ProductionWorkOrder,
  ProjectInitiationPackage,
  ProjectManagementConnectorReceipt,
  ReviewKnowledgeIntakePackage,
  TransitionResult,
  WorkOrderLearningEntry,
} from './types';

const makePostLaunchAuditEvent = (
  action: TransitionResult<unknown>['auditEvent']['action'],
  actor: string,
  targetId: string,
  targetType: TransitionResult<unknown>['auditEvent']['targetType'],
  summary: string,
): TransitionResult<unknown>['auditEvent'] => ({
  id: `audit-${targetId}-${action}`,
  action,
  actor,
  targetId,
  targetType,
  summary,
  createdAt: new Date(0).toISOString(),
});

export function buildProductionSystemStatusRecord(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
  receipt: ProjectManagementConnectorReceipt | undefined,
  workOrders: ProductionWorkOrder[],
): ProductionSystemStatusRecord {
  const completedWorkOrders = workOrders.filter((workOrder) => workOrder.status === 'completed');
  const taskCompletionRate = workOrders.length === 0 ? 0 : Math.round((completedWorkOrders.length / workOrders.length) * 100);
  const externalDocumentIds = receipt?.externalDocumentIds ?? [];
  const documentCompletionRate = Math.round((externalDocumentIds.length / 3) * 100);
  const status: ProductionSystemStatusRecord['status'] =
    receipt?.status !== 'accepted'
      ? 'not_started'
      : taskCompletionRate < 100
        ? 'launched'
        : documentCompletionRate < 100
          ? 'needs_review'
          : 'measuring';

  return {
    id: `production-status-${pipeline.id}`,
    ideaId: projectPackage.ideaId,
    projectPackageId: projectPackage.packageId,
    pipelineId: pipeline.id,
    sourceSystem: receipt?.targetSystem ?? 'manual',
    status,
    externalProjectId: receipt?.externalProjectId,
    releasedAt: status === 'not_started' ? undefined : new Date(0).toISOString(),
    taskCompletionRate,
    documentCompletionRate,
    metricValues: projectPackage.successMetrics.map((metric, index) => {
      const baseline = 100 + index * 5;
      const target = 120 + index * 8;
      const current = taskCompletionRate === 100 ? target + (index === 0 ? 4 : -6) : baseline + 8;

      return {
        metric,
        baseline,
        current,
        target,
        unit: '%',
        trend: current > baseline ? ('up' as const) : current === baseline ? ('flat' as const) : ('down' as const),
        achieved: current >= target,
      };
    }),
  };
}

export function buildPostLaunchAnalysisModel(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
  statusRecord: ProductionSystemStatusRecord,
): PostLaunchAnalysisModel {
  const ontologyRefs = [
    `domain:${projectPackage.projectType}`,
    `pipeline:${pipeline.id}`,
    ...projectPackage.knowledgeLinks.map((link) => link.id),
  ];
  const metricModels = statusRecord.metricValues.map((metricValue, index) => {
    const metricId = `metric-${pipeline.id}-${index + 1}`;

    return {
      id: metricId,
      metric: metricValue.metric,
      ontologyRefs,
      eventName: `metric.${projectPackage.ideaId.replace(/-/g, '_')}.${index + 1}`,
      databaseTable: 'fact_project_metric_daily',
      databaseField: 'metric_value',
      sql: [
        'SELECT metric_date, metric_value',
        'FROM fact_project_metric_daily',
        `WHERE project_package_id = '${projectPackage.packageId}'`,
        `  AND metric_name = '${metricValue.metric}'`,
        'ORDER BY metric_date DESC',
        'LIMIT 30;',
      ].join('\n'),
      baseline: metricValue.baseline,
      current: metricValue.current,
      target: metricValue.target,
      achieved: metricValue.achieved,
      interpretation: metricValue.achieved
        ? `${metricValue.metric} 已达到目标，适合沉淀为可复用模式。`
        : `${metricValue.metric} 未达到目标，需要在复盘中解释偏差来源。`,
    };
  });
  const achievedCount = metricModels.filter((metric) => metric.achieved).length;
  const overallAchievementRate =
    metricModels.length === 0 ? 0 : Math.round((achievedCount / metricModels.length) * 100);
  const recommendedReviewFocus = metricModels
    .filter((metric) => !metric.achieved)
    .map((metric) => `${metric.metric} 偏差归因`);

  return {
    id: `analysis-${pipeline.id}`,
    sourceStatusRecordId: statusRecord.id,
    projectTitle: projectPackage.summary.title,
    status:
      statusRecord.status === 'not_started'
        ? 'waiting_for_launch'
        : statusRecord.status === 'measuring'
          ? 'ready_for_review'
          : 'collecting_data',
    overallAchievementRate,
    summary:
      overallAchievementRate === 100
        ? '所有成功指标均已达成，可进入复盘沉淀。'
        : `已有 ${achievedCount}/${metricModels.length} 个成功指标达成，复盘需关注未达成指标。`,
    recommendedReviewFocus,
    metricModels,
  };
}

export function buildPostLaunchReviewSession(
  projectPackage: ProjectInitiationPackage,
  analysis: PostLaunchAnalysisModel,
  learningLoop: LearningLoopReview,
): PostLaunchReviewSession {
  const readyForIntake = analysis.status === 'ready_for_review' && learningLoop.status !== 'collecting';

  return {
    id: `review-session-${projectPackage.packageId}`,
    title: `复盘：${projectPackage.summary.title}`,
    status: readyForIntake ? 'ready_for_knowledge_intake' : 'scheduled',
    analysisModelId: analysis.id,
    sourceLearningLoopId: learningLoop.id,
    participants: [
      { name: '项目 Owner', role: '业务 Owner', type: 'human' },
      { name: '交付负责人', role: '项目交付', type: 'human' },
      { name: 'AI 复盘主持', role: 'AI 复盘主持', type: 'ai' },
      { name: 'AI 指标分析员', role: 'AI 指标分析员', type: 'ai' },
    ],
    agenda: [
      '目标达成与指标偏差',
      '上线过程中的关键假设验证',
      '风险控制是否有效',
      '可沉淀到知识库的业务模式和方法论',
    ],
    decisions:
      analysis.recommendedReviewFocus.length > 0
        ? analysis.recommendedReviewFocus.map((focus) => `需要解释：${focus}`)
        : ['确认成功模式并进入知识沉淀'],
    knowledgeIntakePackageId: `knowledge-intake-${projectPackage.packageId}`,
  };
}

export function buildReviewKnowledgeIntakePackage(
  reviewSession: PostLaunchReviewSession,
  analysis: PostLaunchAnalysisModel,
  learningEntries: WorkOrderLearningEntry[],
): ReviewKnowledgeIntakePackage {
  const metricArtifacts = analysis.metricModels.map((metric) => ({
    id: `artifact-${metric.id}`,
    title: `指标复盘：${metric.metric}`,
    targetZone: '指标库' as const,
    summary: metric.interpretation,
    sourceRefs: [analysis.id, metric.id],
    confidence: metric.achieved ? 0.86 : 0.64,
  }));
  const learningArtifacts = learningEntries.map((entry) => ({
    id: `artifact-${entry.id}`,
    title: entry.title,
    targetZone: entry.targetKnowledgeZone,
    summary: entry.summary,
    sourceRefs: [reviewSession.id, entry.id, ...entry.sourceArtifactIds],
    confidence: entry.confidence,
  }));
  const methodologyArtifact = {
    id: `artifact-${reviewSession.id}-methodology`,
    title: `方法论复盘：${reviewSession.title}`,
    targetZone: '经验库' as const,
    summary: analysis.summary,
    sourceRefs: [reviewSession.id, analysis.id],
    confidence: 0.78,
  };
  const domainRef =
    analysis.metricModels[0]?.ontologyRefs.find((ref) => ref.startsWith('domain:'))?.replace('domain:', '') ??
    '业务领域';

  return {
    id: reviewSession.knowledgeIntakePackageId,
    sourceReviewSessionId: reviewSession.id,
    targetKnowledgeBase: 'Knowledge OS',
    status: 'ready_for_sync',
    artifacts: [...metricArtifacts, ...learningArtifacts, methodologyArtifact],
    ontologyUpdates: [`${domainRef} 的成功指标、风险控制和执行模式需要更新领域本体。`],
    methodologyUpdates: analysis.recommendedReviewFocus.length
      ? analysis.recommendedReviewFocus.map((focus) => `补充复盘方法：${focus}`)
      : ['沉淀可复用的机会评估和生产交接方法。'],
  };
}

export function promoteLearningReviewAction(
  action: LearningReviewAction,
  actor: string,
): TransitionResult<ActionItem> {
  const item: ActionItem = {
    id: `action-${action.id}`,
    title: action.title,
    riskLevel: action.riskLevel,
    priority: action.priority,
    status: 'Suggested',
  };

  return {
    item,
    auditEvent: makePostLaunchAuditEvent(
      'learning.action_promoted',
      actor,
      item.id,
      'ActionItem',
      `${actor}将复盘建议推进到行动队列：${action.title}`,
    ),
  };
}
