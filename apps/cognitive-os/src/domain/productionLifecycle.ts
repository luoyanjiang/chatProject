import type {
  ActionItem,
  IdeaRecord,
  LearningLoopReview,
  Opportunity,
  PostLaunchAnalysisModel,
  ProductionActivationPlan,
  ProductionCapabilityNode,
  ProductionLaunchStepStatus,
  ProductionPipeline,
  ProductionWorkOrder,
  ProductionWorkOrderSummary,
  ProductionWorkOrderTransition,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  Signal,
  TransitionResult,
  WorkOrderLearningEntry,
  WorkOrderLearningSummary,
  WorkOrderLearningTargetZone,
  WorkOrderLearningType,
} from './types';

const makeProductionAuditEvent = (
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

export function buildProductionPipeline(projectPackage: ProjectInitiationPackage): ProductionPipeline {
  const lifecycleByStatus: Record<ProjectInitiationPackage['status'], ProductionPipeline['lifecycle']> = {
    draft: 'needs_project_approval',
    pending_approval: 'waiting_project_approval',
    approved: 'ready_for_production',
    rejected: 'blocked',
  };

  const approvalGateStatus: ProductionPipeline['stageGates'][number]['status'] =
    projectPackage.status === 'approved'
      ? 'passed'
      : projectPackage.status === 'pending_approval'
        ? 'pending_human'
        : 'blocked';

  const assumptionTasks = projectPackage.assumptions.map((assumption) => ({
    id: `${projectPackage.packageId}-task-assumption-${assumption.id}`,
    title: `验证假设：${assumption.statement}`,
    ownerRole: 'AI 研究员 + 业务负责人',
    objective: '把立项假设转成可观察证据，确认是否进入生产实施。',
    acceptanceCriteria: [
      '补齐支持或反驳该假设的内部与外部证据',
      '形成继续、调整或中止的判断记录',
      '将判断同步回业务领域知识库',
    ],
    linkedAssumptionIds: [assumption.id],
    linkedRiskIds: [],
    linkedKnowledgeIds: [],
  }));

  const knowledgeTasks = projectPackage.knowledgeLinks.map((knowledgeLink) => ({
    id: `${projectPackage.packageId}-task-knowledge-${knowledgeLink.id}`,
    title: `抽取知识引用：${knowledgeLink.id}`,
    ownerRole: '产品设计 AI + 领域专家',
    objective: '将知识库中的业务模式、本体关系和历史经验转成方案约束。',
    acceptanceCriteria: [
      '明确知识引用对问题定义、边界或方案的影响',
      '产出可复用的需求、服务或 Agent 能力清单',
    ],
    linkedAssumptionIds: [],
    linkedRiskIds: [],
    linkedKnowledgeIds: [knowledgeLink.id],
  }));

  const riskTasks = projectPackage.risks.map((risk) => ({
    id: `${projectPackage.packageId}-task-risk-${risk.id}`,
    title: `设计风险缓释：${risk.description}`,
    ownerRole: '项目负责人 + AI PM',
    objective: '把立项风险转成上线前必须处理的约束和预案。',
    acceptanceCriteria: ['定义风险触发条件', '给出缓释动作和负责人', '确认上线放行前的检查方式'],
    linkedAssumptionIds: [],
    linkedRiskIds: [risk.id],
    linkedKnowledgeIds: [],
  }));

  const metricTasks = projectPackage.successMetrics.map((metric, index) => ({
    id: `${projectPackage.packageId}-task-metric-${index + 1}`,
    title: `上线监测指标：${metric}`,
    ownerRole: '运营 AI + 数据负责人',
    objective: '把成功指标转成上线后的监测、复盘和知识沉淀机制。',
    acceptanceCriteria: ['定义采集口径和基线', '配置日常监测视图', '形成复盘结论并回写知识库'],
    linkedAssumptionIds: [],
    linkedRiskIds: [],
    linkedKnowledgeIds: [],
    successMetric: metric,
  }));

  return {
    id: `pipeline-${projectPackage.packageId}`,
    projectPackageId: projectPackage.packageId,
    projectTitle: projectPackage.summary.title,
    lifecycle: lifecycleByStatus[projectPackage.status],
    projectType: projectPackage.projectType,
    handoffTarget: 'project-management-system',
    workstreams: [
      {
        id: `${projectPackage.packageId}-ws-research`,
        name: '研究与定义',
        objective: '确认问题、假设、边界和决策依据。',
        tasks: assumptionTasks,
      },
      {
        id: `${projectPackage.packageId}-ws-production`,
        name: '方案与生产',
        objective: '把知识引用和风险约束转成产品、服务或 Agent 交付物。',
        tasks: [...knowledgeTasks, ...riskTasks],
      },
      {
        id: `${projectPackage.packageId}-ws-learning`,
        name: '上线与学习',
        objective: '完成上线监测、运营复盘和知识库回写。',
        tasks: metricTasks,
      },
    ],
    stageGates: [
      {
        id: `${projectPackage.packageId}-gate-approval`,
        name: '立项审批',
        status: approvalGateStatus,
        criteria: ['立项包通过质量门', '项目负责人确认进入生产 pipeline'],
      },
      {
        id: `${projectPackage.packageId}-gate-design`,
        name: '方案评审',
        status: projectPackage.status === 'approved' ? 'pending_human' : 'not_started',
        criteria: ['需求边界明确', '风险缓释方案可执行', '知识引用已转成方案约束'],
      },
      {
        id: `${projectPackage.packageId}-gate-launch`,
        name: '上线放行',
        status: 'not_started',
        criteria: ['测试通过', '监测指标已配置', '运营预案已确认'],
      },
      {
        id: `${projectPackage.packageId}-gate-review`,
        name: '复盘入库',
        status: 'not_started',
        criteria: ['复盘结论完成', '经验教训进入知识库', '后续动作进入行动队列'],
      },
    ],
  };
}

const aiAgentRoleFromOwner = (ownerRole: string) => {
  const roles = ownerRole.split('+').map((role) => role.trim());
  return roles.find((role) => role.includes('AI')) ?? roles[0] ?? ownerRole;
};

export function buildProductionWorkOrders(pipeline: ProductionPipeline): ProductionWorkOrder[] {
  const pipelineReady = pipeline.lifecycle === 'ready_for_production';

  return pipeline.workstreams.flatMap((workstream) =>
    workstream.tasks.map((task) => {
      const requiresHumanApproval = task.linkedRiskIds.length > 0;
      const status: ProductionWorkOrder['status'] = !pipelineReady
        ? 'blocked'
        : requiresHumanApproval
          ? 'awaiting_human'
          : 'ready';
      const autonomyLevel: ProductionWorkOrder['autonomyLevel'] = task.successMetric
        ? 'L3_autonomous'
        : requiresHumanApproval
          ? 'L1_assist'
          : 'L2_execute_with_review';

      return {
        id: `work-order-${task.id}`,
        pipelineId: pipeline.id,
        taskId: task.id,
        workstreamName: workstream.name,
        title: task.title,
        objective: task.objective,
        agentRole: aiAgentRoleFromOwner(task.ownerRole),
        ownerRole: task.ownerRole,
        status,
        autonomyLevel,
        requiresHumanApproval,
        expectedArtifacts: task.acceptanceCriteria.map((criterion, index) => ({
          id: `${task.id}-artifact-${index + 1}`,
          title: criterion,
          status: 'pending' as const,
        })),
        linkedAssumptionIds: task.linkedAssumptionIds,
        linkedRiskIds: task.linkedRiskIds,
        linkedKnowledgeIds: task.linkedKnowledgeIds,
        successMetric: task.successMetric,
        blockedReason: pipelineReady ? undefined : '项目交接尚未进入 ready_for_production',
      };
    }),
  );
}

export function summarizeProductionWorkOrders(workOrders: ProductionWorkOrder[]): ProductionWorkOrderSummary {
  return workOrders.reduce(
    (summary, workOrder) => ({
      ...summary,
      blocked: summary.blocked + (workOrder.status === 'blocked' ? 1 : 0),
      awaitingHuman: summary.awaitingHuman + (workOrder.status === 'awaiting_human' ? 1 : 0),
      ready: summary.ready + (workOrder.status === 'ready' ? 1 : 0),
      running: summary.running + (workOrder.status === 'running' ? 1 : 0),
      completed: summary.completed + (workOrder.status === 'completed' ? 1 : 0),
      approvalRequired: summary.approvalRequired + (workOrder.requiresHumanApproval ? 1 : 0),
    }),
    {
      total: workOrders.length,
      blocked: 0,
      awaitingHuman: 0,
      ready: 0,
      running: 0,
      completed: 0,
      approvalRequired: 0,
    },
  );
}

const launchStatusFromWorkOrder = (
  workOrder: ProductionWorkOrder,
  canLaunch: boolean,
): ProductionLaunchStepStatus => {
  if (!canLaunch || workOrder.status === 'blocked') {
    return 'blocked';
  }

  if (workOrder.status === 'awaiting_human') {
    return 'waiting_human';
  }

  if (workOrder.status === 'running') {
    return 'running';
  }

  if (workOrder.status === 'completed') {
    return 'completed';
  }

  return 'ready';
};

const unique = <T extends string>(values: T[]) => [...new Set(values)];

export function buildProductionActivationPlan(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
  workOrders: ProductionWorkOrder[],
  handoff: ProjectHandoffPayload,
): ProductionActivationPlan {
  const blockers = [
    ...(projectPackage.status === 'approved' ? [] : ['立项包尚未审批通过']),
    ...(handoff.status === 'ready' || handoff.status === 'sent' ? [] : ['项目系统交接包未就绪']),
  ];
  const canLaunch = blockers.length === 0 && pipeline.lifecycle === 'ready_for_production';
  const autonomySummary = workOrders.reduce(
    (summary, workOrder) => ({
      l1Assist: summary.l1Assist + (workOrder.autonomyLevel === 'L1_assist' ? 1 : 0),
      l2Review: summary.l2Review + (workOrder.autonomyLevel === 'L2_execute_with_review' ? 1 : 0),
      l3Autonomous: summary.l3Autonomous + (workOrder.autonomyLevel === 'L3_autonomous' ? 1 : 0),
      humanApprovalRequired: summary.humanApprovalRequired + (workOrder.requiresHumanApproval ? 1 : 0),
    }),
    { l1Assist: 0, l2Review: 0, l3Autonomous: 0, humanApprovalRequired: 0 },
  );
  const agentCapabilityWorkOrders = workOrders.filter(
    (workOrder) => workOrder.linkedAssumptionIds.length > 0 && workOrder.agentRole.includes('AI'),
  );
  const knowledgeRefs = unique(workOrders.flatMap((workOrder) => workOrder.linkedKnowledgeIds));
  const riskRefs = unique(workOrders.flatMap((workOrder) => workOrder.linkedRiskIds));
  const metricWorkOrders = workOrders.filter((workOrder) => workOrder.successMetric);
  const capabilityNodes: ProductionCapabilityNode[] = [
    {
      id: `${pipeline.id}-capability-agent`,
      type: 'agent_capability',
      label: `${projectPackage.summary.title} AI 执行能力`,
      sourceRefs: projectPackage.assumptions.map((assumption) => assumption.id),
      downstreamWorkOrderIds: agentCapabilityWorkOrders.map((workOrder) => workOrder.id),
    },
    ...knowledgeRefs.map((knowledgeId) => ({
      id: `${pipeline.id}-capability-knowledge-${knowledgeId}`,
      type: 'knowledge_constraint' as const,
      label: knowledgeId,
      sourceRefs: [knowledgeId],
      downstreamWorkOrderIds: workOrders
        .filter((workOrder) => workOrder.linkedKnowledgeIds.includes(knowledgeId))
        .map((workOrder) => workOrder.id),
    })),
    ...riskRefs.map((riskId) => ({
      id: `${pipeline.id}-capability-risk-${riskId}`,
      type: 'risk_control' as const,
      label: riskId,
      sourceRefs: [riskId],
      downstreamWorkOrderIds: workOrders
        .filter((workOrder) => workOrder.linkedRiskIds.includes(riskId))
        .map((workOrder) => workOrder.id),
    })),
    ...metricWorkOrders.map((workOrder) => ({
      id: `${pipeline.id}-capability-metric-${workOrder.taskId}`,
      type: 'data_metric' as const,
      label: workOrder.successMetric ?? workOrder.title,
      sourceRefs: workOrder.successMetric ? [workOrder.successMetric] : [],
      downstreamWorkOrderIds: [workOrder.id],
    })),
  ];
  const launchSequence = workOrders.map((workOrder) => ({
    id: `launch-${workOrder.id}`,
    title: workOrder.title,
    ownerRole: workOrder.ownerRole,
    status: launchStatusFromWorkOrder(workOrder, canLaunch),
    workOrderId: workOrder.id,
    autonomyLevel: workOrder.autonomyLevel,
  }));
  const inExecution = launchSequence.some((step) => step.status === 'running' || step.status === 'completed');

  return {
    id: `activation-${pipeline.id}`,
    pipelineId: pipeline.id,
    projectPackageId: projectPackage.packageId,
    status: canLaunch ? (inExecution ? 'in_execution' : 'ready_to_launch') : 'blocked',
    readiness: {
      canLaunch,
      blockers,
    },
    autonomySummary,
    capabilityNodes,
    launchSequence,
  };
}

export function transitionProductionWorkOrder(
  workOrder: ProductionWorkOrder,
  transition: ProductionWorkOrderTransition,
  actor: string,
): TransitionResult<ProductionWorkOrder> {
  const canApprove = transition === 'approve' && workOrder.status === 'awaiting_human';
  const canStart = transition === 'start' && workOrder.status === 'ready';
  const canComplete = transition === 'complete' && workOrder.status === 'running';
  const item: ProductionWorkOrder = {
    ...workOrder,
    status: canApprove ? 'ready' : canStart ? 'running' : canComplete ? 'completed' : workOrder.status,
    expectedArtifacts: canComplete
      ? workOrder.expectedArtifacts.map((artifact) => ({ ...artifact, status: 'accepted' }))
      : workOrder.expectedArtifacts,
  };
  const auditAction: Record<ProductionWorkOrderTransition, TransitionResult<ProductionWorkOrder>['auditEvent']['action']> = {
    approve: canApprove ? 'work_order.approved' : 'work_order.blocked',
    start: canStart ? 'work_order.started' : 'work_order.blocked',
    complete: canComplete ? 'work_order.completed' : 'work_order.blocked',
  };

  return {
    item,
    auditEvent: makeProductionAuditEvent(
      auditAction[transition],
      actor,
      workOrder.id,
      'ProductionWorkOrder',
      `${actor}处理生产工单：${workOrder.title}`,
    ),
  };
}

const workOrderLearningType = (workOrder: ProductionWorkOrder): WorkOrderLearningType => {
  if (workOrder.successMetric) {
    return 'metric_observation';
  }

  if (workOrder.linkedRiskIds.length > 0) {
    return 'risk_mitigation';
  }

  if (workOrder.linkedKnowledgeIds.length > 0) {
    return 'knowledge_application';
  }

  if (workOrder.linkedAssumptionIds.length > 0) {
    return 'assumption_validation';
  }

  return 'execution_pattern';
};

const learningZoneByType: Record<WorkOrderLearningType, WorkOrderLearningTargetZone> = {
  assumption_validation: '证据库',
  knowledge_application: '模式库',
  risk_mitigation: '风险库',
  metric_observation: '指标库',
  execution_pattern: '经验库',
};

const nextActionByLearningType: Record<WorkOrderLearningType, string> = {
  assumption_validation: '更新假设状态并追加到业务领域知识库',
  knowledge_application: '把知识引用转成可复用方案模式',
  risk_mitigation: '沉淀风险触发条件、缓释动作和放行检查',
  metric_observation: '把指标口径、基线和复盘结论写回指标知识',
  execution_pattern: '沉淀可复用执行步骤和协作经验',
};

export function buildWorkOrderLearningEntries(workOrders: ProductionWorkOrder[]): WorkOrderLearningEntry[] {
  return workOrders
    .filter((workOrder) => workOrder.status === 'completed')
    .map((workOrder) => {
      const type = workOrderLearningType(workOrder);
      const acceptedArtifacts = workOrder.expectedArtifacts.filter((artifact) => artifact.status === 'accepted');

      return {
        id: `learning-${workOrder.id}`,
        workOrderId: workOrder.id,
        pipelineId: workOrder.pipelineId,
        taskId: workOrder.taskId,
        type,
        title: `沉淀：${workOrder.title}`,
        summary: `将完成的生产工单「${workOrder.title}」沉淀为 ${learningZoneByType[type]} 条目，保留制品、来源追溯和复用建议。`,
        targetKnowledgeZone: learningZoneByType[type],
        syncStatus: 'ready_to_sync',
        sourceArtifactIds: acceptedArtifacts.map((artifact) => artifact.id),
        confidence: workOrder.expectedArtifacts.length === 0 ? 0.7 : acceptedArtifacts.length / workOrder.expectedArtifacts.length,
        recommendedNextAction: nextActionByLearningType[type],
        traceability: {
          assumptionIds: workOrder.linkedAssumptionIds,
          riskIds: workOrder.linkedRiskIds,
          knowledgeIds: workOrder.linkedKnowledgeIds,
          successMetric: workOrder.successMetric,
        },
      };
    });
}

export function summarizeWorkOrderLearningEntries(entries: WorkOrderLearningEntry[]): WorkOrderLearningSummary {
  const emptyZones: Record<WorkOrderLearningTargetZone, number> = {
    证据库: 0,
    模式库: 0,
    风险库: 0,
    指标库: 0,
    经验库: 0,
  };

  return entries.reduce(
    (summary, entry) => ({
      ...summary,
      readyToSync: summary.readyToSync + (entry.syncStatus === 'ready_to_sync' ? 1 : 0),
      synced: summary.synced + (entry.syncStatus === 'synced' ? 1 : 0),
      byTargetZone: {
        ...summary.byTargetZone,
        [entry.targetKnowledgeZone]: summary.byTargetZone[entry.targetKnowledgeZone] + 1,
      },
    }),
    {
      total: entries.length,
      readyToSync: 0,
      synced: 0,
      byTargetZone: emptyZones,
    },
  );
}

export function syncWorkOrderLearningEntry(
  entry: WorkOrderLearningEntry,
  actor: string,
): TransitionResult<WorkOrderLearningEntry> {
  const item: WorkOrderLearningEntry = {
    ...entry,
    syncStatus: 'synced',
    syncedAt: new Date(0).toISOString(),
  };

  return {
    item,
    auditEvent: makeProductionAuditEvent(
      'learning.synced',
      actor,
      entry.id,
      'WorkOrderLearningEntry',
      `${actor}同步执行学习到${entry.targetKnowledgeZone}：${entry.title}`,
    ),
  };
}

const reviewActionProfile: Record<WorkOrderLearningType, Pick<ActionItem, 'priority' | 'riskLevel'>> = {
  assumption_validation: { priority: 'P2', riskLevel: 'L1' },
  knowledge_application: { priority: 'P2', riskLevel: 'L0' },
  risk_mitigation: { priority: 'P1', riskLevel: 'L2' },
  metric_observation: { priority: 'P1', riskLevel: 'L1' },
  execution_pattern: { priority: 'P3', riskLevel: 'L0' },
};

const reusablePatternTitleByType: Record<WorkOrderLearningType, string> = {
  assumption_validation: '假设验证模式',
  knowledge_application: '知识应用模式',
  risk_mitigation: '风险缓释模式',
  metric_observation: '指标观测模式',
  execution_pattern: '执行协作模式',
};

const summarizeKnowledgeSync = (learningEntries: WorkOrderLearningEntry[]) => {
  const readyCount = learningEntries.filter((entry) => entry.syncStatus === 'ready_to_sync').length;
  const syncedCount = learningEntries.filter((entry) => entry.syncStatus === 'synced').length;
  const status: LearningLoopReview['knowledgeSync']['status'] =
    learningEntries.length === 0
      ? 'not_started'
      : syncedCount === learningEntries.length
        ? 'synced'
        : syncedCount > 0
          ? 'partially_synced'
          : readyCount > 0
            ? 'ready_to_sync'
            : 'not_started';

  return {
    status,
    readyCount,
    syncedCount,
    targetZones: unique(learningEntries.map((entry) => entry.targetKnowledgeZone)),
  };
};

const buildLearningFailurePatterns = (pipeline: ProductionPipeline, analysis?: PostLaunchAnalysisModel) =>
  analysis?.metricModels
    .filter((metric) => !metric.achieved)
    .map((metric) => ({
      id: `failure-${pipeline.id}-${metric.id}`,
      title: `指标未达成：${metric.metric}`,
      severity: 'L2' as const,
      sourceRefs: [metric.id],
      recommendedAction: `${metric.metric} 需要复盘偏差来源，并生成下一轮机会扫描信号。`,
    })) ?? [];

const buildLearningReusablePatterns = (syncedEntries: WorkOrderLearningEntry[]) =>
  syncedEntries.map((entry) => ({
    id: `pattern-${entry.id}`,
    title: `${reusablePatternTitleByType[entry.type]}：${entry.title}`,
    targetKnowledgeZone: entry.targetKnowledgeZone,
    confidence: entry.confidence,
    sourceRefs: [entry.id, ...entry.sourceArtifactIds],
    recommendedAction: entry.recommendedNextAction,
  }));

export function buildLearningLoopReview(
  projectPackage: ProjectInitiationPackage,
  pipeline: ProductionPipeline,
  learningEntries: WorkOrderLearningEntry[],
  analysis?: PostLaunchAnalysisModel,
): LearningLoopReview {
  const syncedEntries = learningEntries.filter((entry) => entry.syncStatus === 'synced');
  const metricEntries = syncedEntries.filter(
    (entry) => entry.type === 'metric_observation' && entry.traceability.successMetric,
  );
  const knowledgeSync = summarizeKnowledgeSync(learningEntries);
  const failurePatterns = buildLearningFailurePatterns(pipeline, analysis);
  const reusablePatterns = buildLearningReusablePatterns(syncedEntries);
  const metricSignals = projectPackage.successMetrics.map((metric, index) => {
    const sourceEntry = metricEntries.find((entry) => entry.traceability.successMetric === metric);

    return {
      id: `${pipeline.id}-metric-signal-${index + 1}`,
      label: metric,
      status: sourceEntry ? ('tracking' as const) : ('needs_data' as const),
      confidence: sourceEntry?.confidence ?? 0,
      sourceLearningEntryId: sourceEntry?.id,
    };
  });
  const hasTrackingMetric = metricSignals.some((signal) => signal.status === 'tracking');
  const status: LearningLoopReview['status'] =
    syncedEntries.length === 0
      ? 'collecting'
      : hasTrackingMetric && syncedEntries.length === learningEntries.length
        ? 'closed_loop'
        : 'ready_for_review';
  const healthScore =
    learningEntries.length === 0
      ? 0
      : Math.round((syncedEntries.length / learningEntries.length) * 70 + (hasTrackingMetric ? 30 : 0));

  return {
    id: `learning-loop-${pipeline.id}`,
    projectTitle: projectPackage.summary.title,
    status,
    healthScore,
    totalLearningEntries: learningEntries.length,
    syncedLearningEntries: syncedEntries.length,
    narrative:
      status === 'closed_loop'
        ? '执行学习、指标监测和后续行动建议已形成闭环。'
        : status === 'ready_for_review'
          ? '已有同步学习条目，等待补齐指标或人工复盘确认。'
          : '等待生产工单完成并同步到知识库后进入复盘。',
    metricSignals,
    signals: syncedEntries.map((entry) => ({
      id: `signal-${entry.id}`,
      title: entry.title,
      targetKnowledgeZone: entry.targetKnowledgeZone,
      confidence: entry.confidence,
      sourceLearningEntryId: entry.id,
      recommendedNextAction: entry.recommendedNextAction,
    })),
    suggestedActions: syncedEntries.map((entry) => {
      const profile = reviewActionProfile[entry.type];

      return {
        id: `${entry.id}-review-action`,
        title: `复盘动作：${entry.recommendedNextAction}`,
        priority: profile.priority,
        riskLevel: profile.riskLevel,
        sourceLearningEntryId: entry.id,
        rationale: `来自${entry.targetKnowledgeZone}的执行学习：${entry.title}`,
      };
    }),
    knowledgeSync,
    failurePatterns,
    reusablePatterns,
  };
}

export interface LearningLoopImpactResult {
  idea: IdeaRecord;
  opportunity?: Opportunity;
  signals: Signal[];
  confidenceDelta: number;
}

const clampRatio = (value: number) => Math.max(0, Math.min(1, Number(value.toFixed(2))));

export function buildLearningLoopImpact(
  review: LearningLoopReview,
  idea: IdeaRecord,
  opportunity?: Opportunity,
  now = new Date(0).toISOString(),
): LearningLoopImpactResult {
  const reviewClosed = review.status === 'closed_loop';
  const confidenceDelta = reviewClosed
    ? clampRatio(0.08 + Math.min(review.reusablePatterns.length * 0.01, 0.04) - review.failurePatterns.length * 0.03)
    : 0;
  const channelIds = opportunity?.channelIds.length ? opportunity.channelIds : [idea.sourceChannelId];
  const permission = {
    visibility: 'channel_members' as const,
    sourceChannelId: idea.sourceChannelId,
    requiresSourceChannelAdminConfirmation: true,
    requiresTargetChannelAdminConfirmation: false,
  };
  const reusableSignals: Signal[] = review.reusablePatterns.map((pattern, index) => ({
    id: `signal-${review.id}-reusable-${index + 1}`,
    title: pattern.title,
    summary: pattern.recommendedAction,
    signalType: 'reuse_pattern',
    sourceRef: {
      type: 'review',
      id: review.id,
      label: review.projectTitle,
      occurredAt: now,
    },
    channelIds,
    evidenceRefs: pattern.sourceRefs,
    ontologyRefs: opportunity?.ontologyRefs ?? [],
    confidence: pattern.confidence,
    heat: Math.round(pattern.confidence * 100),
    status: 'new',
    recommendedAction: 'promote_opportunity',
    sensitivity: 'internal',
    permission,
    tags: ['learning-loop', pattern.targetKnowledgeZone],
    relatedIdeaIds: [idea.id],
    createdAt: now,
    updatedAt: now,
  }));
  const failureSignals: Signal[] = review.failurePatterns.map((pattern, index) => ({
    id: `signal-${review.id}-failure-${index + 1}`,
    title: pattern.title,
    summary: pattern.recommendedAction,
    signalType: 'metric_shift',
    sourceRef: {
      type: 'review',
      id: review.id,
      label: review.projectTitle,
      occurredAt: now,
    },
    channelIds,
    evidenceRefs: pattern.sourceRefs,
    ontologyRefs: opportunity?.ontologyRefs ?? [],
    confidence: pattern.severity === 'L2' ? 0.72 : 0.6,
    heat: pattern.severity === 'L2' ? 72 : 60,
    status: 'new',
    recommendedAction: 'ask_ai_research',
    sensitivity: 'internal',
    permission,
    tags: ['learning-loop', 'failure-pattern'],
    relatedIdeaIds: [idea.id],
    createdAt: now,
    updatedAt: now,
  }));

  return {
    idea: reviewClosed ? { ...idea, status: 'Completed' } : idea,
    opportunity: opportunity
      ? {
          ...opportunity,
          status: reviewClosed ? 'reviewing' : opportunity.status,
          evidenceStrength: clampRatio(opportunity.evidenceStrength + confidenceDelta),
          knowledgeSupport: clampRatio(
            opportunity.knowledgeSupport +
              (review.knowledgeSync.status === 'synced'
                ? 0.1
                : review.knowledgeSync.status === 'partially_synced'
                  ? 0.05
                  : 0),
          ),
          heatScore: Math.min(100, Math.round(opportunity.heatScore + confidenceDelta * 100)),
          updatedAt: now,
        }
      : undefined,
    signals: [...reusableSignals, ...failureSignals],
    confidenceDelta,
  };
}
