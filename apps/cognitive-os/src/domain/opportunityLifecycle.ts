import type {
  ChannelDailyInsight,
  IdeaRecord,
  IdeaResearchDossier,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionSystemStatusRecord,
  ProductionWorkOrder,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ReviewKnowledgeIntakePackage,
  WorkOrderLearningEntry,
} from './types';

export type OpportunityLifecycleStepKey =
  | 'insight'
  | 'idea'
  | 'research'
  | 'package'
  | 'handoff'
  | 'production'
  | 'review'
  | 'knowledge';

export type OpportunityLifecycleStepStatus = 'completed' | 'current' | 'pending' | 'blocked';

export type OpportunityLifecycleActionKey =
  | 'open_insight'
  | 'assign_owner'
  | 'complete_research'
  | 'submit_project_package'
  | 'approve_project_package'
  | 'queue_handoff'
  | 'run_handoff'
  | 'retry_handoff'
  | 'open_pipeline'
  | 'approve_work_order'
  | 'start_work_order'
  | 'complete_work_order'
  | 'refresh_review'
  | 'sync_review_knowledge'
  | 'closed_loop';

export type OpportunityLifecycleTargetView =
  | 'channels'
  | 'ideas'
  | 'package'
  | 'pipeline'
  | 'workOrders'
  | 'review'
  | 'knowledge';

export interface OpportunityLifecycleStep {
  key: OpportunityLifecycleStepKey;
  label: string;
  description: string;
  status: OpportunityLifecycleStepStatus;
}

export interface OpportunityLifecycleNextAction {
  key: OpportunityLifecycleActionKey;
  label: string;
  targetView: OpportunityLifecycleTargetView;
  description: string;
}

export interface OpportunityLifecycleSpine {
  blockers: string[];
  completedCount: number;
  completionRatio: number;
  currentStep: OpportunityLifecycleStep;
  nextAction: OpportunityLifecycleNextAction;
  resolvedIdeaStatus: IdeaRecord['status'];
  steps: OpportunityLifecycleStep[];
}

export interface OpportunityLifecycleInput {
  connectorJob?: ProjectManagementConnectorJob;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  dailyInsight: ChannelDailyInsight;
  handoff: ProjectHandoffPayload;
  idea: IdeaRecord;
  learningEntries: WorkOrderLearningEntry[];
  postLaunchAnalysis: PostLaunchAnalysisModel;
  productionStatusRecord: ProductionSystemStatusRecord;
  projectPackage: ProjectInitiationPackage;
  researchDossier: IdeaResearchDossier;
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  reviewSession: PostLaunchReviewSession;
  workOrders: ProductionWorkOrder[];
}

const stepCopy: Record<OpportunityLifecycleStepKey, Pick<OpportunityLifecycleStep, 'description' | 'label'>> = {
  insight: {
    label: '每日洞察',
    description: '频道内外部信息被聚合成摘要、变化和候选 Idea。',
  },
  idea: {
    label: 'Idea 详情',
    description: 'Idea 有明确 Owner、讨论线程和证据上下文。',
  },
  research: {
    label: 'AI 调研',
    description: 'AI 完成可行性论证、研究问题和实验建议。',
  },
  package: {
    label: '立项包',
    description: '生成并审批问题、目标、指标、风险和知识引用。',
  },
  handoff: {
    label: '项目交接',
    description: '推送到 Plane、Jira、飞书等生产调度系统。',
  },
  production: {
    label: '生产执行',
    description: '工单被 AI 和人协作完成，并形成上线状态回写。',
  },
  review: {
    label: '复盘学习',
    description: '根据上线指标、SQL 和执行学习发起复盘。',
  },
  knowledge: {
    label: '知识回传',
    description: '复盘素材同步到知识库，形成业务和方法论沉淀。',
  },
};

const makeStep = (
  key: OpportunityLifecycleStepKey,
  status: OpportunityLifecycleStepStatus,
): OpportunityLifecycleStep => ({
  key,
  status,
  ...stepCopy[key],
});

const makeAction = (
  key: OpportunityLifecycleActionKey,
  label: string,
  targetView: OpportunityLifecycleTargetView,
  description: string,
): OpportunityLifecycleNextAction => ({
  description,
  key,
  label,
  targetView,
});

const isIdeaAccepted = (idea: IdeaRecord) => idea.status !== 'Raw Idea' && idea.status !== 'Rejected';

const isProductionComplete = (
  productionStatusRecord: ProductionSystemStatusRecord,
  workOrders: ProductionWorkOrder[],
) =>
  productionStatusRecord.status === 'measuring' ||
  productionStatusRecord.status === 'needs_review' ||
  (workOrders.length > 0 && workOrders.every((workOrder) => workOrder.status === 'completed'));

const isReviewKnowledgeSynced = (
  learningEntries: WorkOrderLearningEntry[],
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage,
) =>
  reviewKnowledgeIntakePackage.artifacts.length > 0 &&
  learningEntries.length > 0 &&
  learningEntries.every((entry) => entry.syncStatus === 'synced');

const resolveIdeaStatusFromLifecycle = ({
  handoffCompleted,
  idea,
  knowledgeCompleted,
  productionCompleted,
  projectPackage,
  researchCompleted,
}: {
  handoffCompleted: boolean;
  idea: IdeaRecord;
  knowledgeCompleted: boolean;
  productionCompleted: boolean;
  projectPackage: ProjectInitiationPackage;
  researchCompleted: boolean;
}): IdeaRecord['status'] => {
  if (knowledgeCompleted) {
    return 'Completed';
  }

  if (productionCompleted || handoffCompleted) {
    return 'In Production';
  }

  if (projectPackage.status === 'approved') {
    return 'Approved Project';
  }

  if (projectPackage.status === 'pending_approval') {
    return 'Project Draft Created';
  }

  if (researchCompleted) {
    return idea.status === 'Researching' ? 'Researched' : idea.status;
  }

  return idea.status;
};

export function buildOpportunityLifecycleSpine(input: OpportunityLifecycleInput): OpportunityLifecycleSpine {
  const insightCompleted = input.dailyInsight.internalSummary.length > 0 || input.dailyInsight.candidateIdeas.length > 0;
  const ownerAssigned = Boolean(input.idea.ownerName?.trim());
  const ideaCompleted = insightCompleted && ownerAssigned && isIdeaAccepted(input.idea);
  const researchCompleted = input.researchDossier.status === 'completed';
  const packageApproved = input.projectPackage.status === 'approved';
  const handoffCompleted = input.handoff.status === 'sent' || input.connectorReceipt?.status === 'accepted';
  const productionCompleted = isProductionComplete(input.productionStatusRecord, input.workOrders);
  const reviewCompleted = input.reviewSession.status === 'ready_for_knowledge_intake';
  const knowledgeCompleted = isReviewKnowledgeSynced(input.learningEntries, input.reviewKnowledgeIntakePackage);
  const handoffBlocked = input.handoff.status === 'blocked' || input.connectorJob?.status === 'failed';
  const resolvedIdeaStatus = resolveIdeaStatusFromLifecycle({
    handoffCompleted,
    idea: input.idea,
    knowledgeCompleted,
    productionCompleted,
    projectPackage: input.projectPackage,
    researchCompleted,
  });

  const steps: OpportunityLifecycleStep[] = [
    makeStep('insight', insightCompleted ? 'completed' : 'current'),
    makeStep('idea', ideaCompleted ? 'completed' : insightCompleted ? 'current' : 'pending'),
    makeStep('research', researchCompleted ? 'completed' : ideaCompleted ? 'current' : 'pending'),
    makeStep('package', packageApproved ? 'completed' : researchCompleted ? 'current' : 'pending'),
    makeStep('handoff', handoffCompleted ? 'completed' : packageApproved ? (handoffBlocked ? 'blocked' : 'current') : 'pending'),
    makeStep('production', productionCompleted ? 'completed' : handoffCompleted ? 'current' : 'pending'),
    makeStep('review', reviewCompleted ? 'completed' : productionCompleted ? 'current' : 'pending'),
    makeStep('knowledge', knowledgeCompleted ? 'completed' : reviewCompleted ? 'current' : 'pending'),
  ];
  const blockers = [
    !ownerAssigned ? 'Idea 还没有 Owner，无法稳定推进调研和立项。' : undefined,
    input.handoff.status === 'blocked' && input.handoff.blockedReason ? input.handoff.blockedReason : undefined,
    input.connectorJob?.status === 'failed' ? '项目系统作业失败，需重试或查看 dead-letter。' : undefined,
    reviewCompleted && !knowledgeCompleted ? '复盘知识素材尚未同步到知识库。' : undefined,
  ].filter((blocker): blocker is string => Boolean(blocker));
  const currentStep =
    steps.find((step) => step.status === 'current' || step.status === 'blocked') ?? steps[steps.length - 1];
  const nextReadyWorkOrder = input.workOrders.find((workOrder) => workOrder.status === 'ready');
  const nextRunningWorkOrder = input.workOrders.find((workOrder) => workOrder.status === 'running');
  const nextApprovalWorkOrder = input.workOrders.find((workOrder) => workOrder.status === 'awaiting_human');
  const nextAction =
    !insightCompleted
      ? makeAction('open_insight', '查看每日洞察', 'channels', '先确认频道摘要、外部信号和候选 Idea。')
      : !ownerAssigned
        ? makeAction('assign_owner', '指定 Owner', 'ideas', '让频道管理员成为当前 Idea 的负责人。')
        : !researchCompleted
          ? makeAction('complete_research', '确认调研论证', 'ideas', '确认 AI 可行性调研，并把结果带入立项包。')
          : input.projectPackage.status === 'draft'
            ? makeAction('submit_project_package', '提交立项审批', 'package', '把自动生成的立项包提交给审批链。')
            : input.projectPackage.status === 'pending_approval'
              ? makeAction('approve_project_package', '审批通过', 'package', '确认立项包，允许进入生产交接。')
              : !handoffCompleted && input.connectorJob?.status === 'failed'
                ? makeAction('retry_handoff', '重试项目系统作业', 'pipeline', '重新排队失败的 connector job。')
                : !handoffCompleted && input.connectorJob?.status === 'queued'
                  ? makeAction('run_handoff', '运行项目系统作业', 'pipeline', '将任务和文档推送到目标项目管理系统。')
                  : !handoffCompleted && input.handoff.status === 'ready' && !input.connectorJob
                    ? makeAction('queue_handoff', '加入项目系统队列', 'pipeline', '创建幂等 connector job，等待 worker 执行。')
                    : !handoffCompleted
                      ? makeAction('open_pipeline', '查看项目交接', 'pipeline', '检查交接阻塞原因和目标系统状态。')
                      : nextApprovalWorkOrder
                        ? makeAction('approve_work_order', '批准受控工单', 'workOrders', `批准 ${nextApprovalWorkOrder.title} 后才能执行。`)
                        : nextReadyWorkOrder
                          ? makeAction('start_work_order', '启动下一张工单', 'workOrders', `启动 ${nextReadyWorkOrder.title}。`)
                          : nextRunningWorkOrder
                            ? makeAction('complete_work_order', '完成运行中工单', 'workOrders', `验收 ${nextRunningWorkOrder.title} 的产物。`)
                            : !reviewCompleted
                              ? makeAction('refresh_review', '生成复盘分析', 'review', '根据上线指标和执行学习刷新复盘 bundle。')
                              : !knowledgeCompleted
                                ? makeAction('sync_review_knowledge', '同步复盘知识', 'knowledge', '把复盘素材推送给知识库。')
                                : makeAction('closed_loop', '闭环完成', 'review', '机会扫描、立项、生产和复盘已经形成闭环。');
  const completedCount = steps.filter((step) => step.status === 'completed').length;

  return {
    blockers,
    completedCount,
    completionRatio: completedCount / steps.length,
    currentStep,
    nextAction,
    resolvedIdeaStatus,
    steps,
  };
}
