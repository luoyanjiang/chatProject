import {
  buildIdeaResearchDossier,
  buildProductionActivationPlan,
  buildProductionPipeline,
  buildProductionWorkOrders,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildWorkOrderLearningEntries,
  calculateReadinessScore,
  evaluateProjectQualityGate,
  resolveProjectKnowledgeConflictRefs,
  summarizeProductionWorkOrders,
  summarizeWorkOrderLearningEntries,
} from '../domain/selectors';
import type { CognitiveOsBackendPostLaunchReviewBundle } from '../domain/backendApi';
import type { AdminApprovalToken } from '../domain/identityAccess';
import type {
  CognitiveDiff,
  IdeaRecord,
  IdeaResearchDossier,
  KnowledgeCandidate,
  KnowledgeInteractionRecord,
  Opportunity,
  ProductionWorkOrder,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
  Signal,
  WorkOrderLearningEntry,
} from '../domain/types';

export function useAppProjectDeliveryBaseModel({
  activeWorkflowIdea,
  activeWorkflowOpportunity,
  activeWorkflowSignals,
  backendPostLaunchReviewBundles,
  cognitiveDiffRows,
  handoffStatuses,
  handoffTargetSystem,
  ideaResearchDossierStatuses,
  ideaRows,
  knowledgeCandidates,
  knowledgeInteractionRecords,
  learningEntryOverrides,
  learningLoopImpactMessages,
  opportunityRows,
  postLaunchReviewRefreshMessages,
  projectApprovalGrantMessages,
  projectApprovalGrants,
  projectStatuses,
  signalRows,
  workOrderOverrides,
  workOrderStatusFilter,
}: {
  activeWorkflowIdea: IdeaRecord;
  activeWorkflowOpportunity?: Opportunity;
  activeWorkflowSignals: Signal[];
  backendPostLaunchReviewBundles: Record<string, CognitiveOsBackendPostLaunchReviewBundle>;
  cognitiveDiffRows: CognitiveDiff[];
  handoffStatuses: Record<string, ProjectHandoffPayload['status']>;
  handoffTargetSystem: ProjectManagementTargetSystem;
  ideaResearchDossierStatuses: Record<string, IdeaResearchDossier['status']>;
  ideaRows: IdeaRecord[];
  knowledgeCandidates: KnowledgeCandidate[];
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  learningEntryOverrides: Record<string, WorkOrderLearningEntry>;
  learningLoopImpactMessages: Record<string, string>;
  opportunityRows: Opportunity[];
  postLaunchReviewRefreshMessages: Record<string, string>;
  projectApprovalGrantMessages: Record<string, string>;
  projectApprovalGrants: Record<string, AdminApprovalToken>;
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  signalRows: Signal[];
  workOrderOverrides: Record<string, ProductionWorkOrder>;
  workOrderStatusFilter: ProductionWorkOrder['status'] | 'all';
}) {
  const readiness = calculateReadinessScore(activeWorkflowIdea);
  const draftProjectPackage = buildProjectInitiationPackage(activeWorkflowIdea, {
    opportunity: activeWorkflowOpportunity,
    signals: activeWorkflowSignals,
  });
  const projectPackage: ProjectInitiationPackage = {
    ...draftProjectPackage,
    status: projectStatuses[activeWorkflowIdea.id] ?? draftProjectPackage.status,
  };
  const activeKnowledgeConflictRefs = resolveProjectKnowledgeConflictRefs({
    idea: activeWorkflowIdea,
    interactions: knowledgeInteractionRecords,
    opportunity: activeWorkflowOpportunity,
  });
  const qualityGate = evaluateProjectQualityGate(activeWorkflowIdea, {
    evidenceGraph: projectPackage.evidenceGraph,
    knowledgeConflictRefs: activeKnowledgeConflictRefs,
  });
  const generatedIdeaResearchDossier = buildIdeaResearchDossier(activeWorkflowIdea, cognitiveDiffRows, knowledgeCandidates);
  const ideaResearchDossier: IdeaResearchDossier = {
    ...generatedIdeaResearchDossier,
    status: ideaResearchDossierStatuses[generatedIdeaResearchDossier.id] ?? generatedIdeaResearchDossier.status,
  };
  const productionPipeline = buildProductionPipeline(projectPackage);
  const baseWorkOrders = buildProductionWorkOrders(productionPipeline);
  const productionWorkOrders = baseWorkOrders.map((workOrder) => workOrderOverrides[workOrder.id] ?? workOrder);
  const workspaceProductionWorkOrderMap = new Map<string, ProductionWorkOrder>(
    Object.values(workOrderOverrides).map((workOrder) => [workOrder.id, workOrder]),
  );

  for (const idea of ideaRows) {
    const ideaOpportunity = opportunityRows.find((opportunity) => opportunity.relatedIdeaIds.includes(idea.id));
    const ideaSignals = signalRows.filter((signal) => signal.relatedIdeaIds.includes(idea.id));
    const draftPackage = buildProjectInitiationPackage(idea, {
      opportunity: ideaOpportunity,
      signals: ideaSignals,
    });
    const workspacePackage: ProjectInitiationPackage = {
      ...draftPackage,
      status: projectStatuses[idea.id] ?? draftPackage.status,
    };
    const workspacePipeline = buildProductionPipeline(workspacePackage);

    for (const workOrder of buildProductionWorkOrders(workspacePipeline)) {
      workspaceProductionWorkOrderMap.set(workOrder.id, workOrderOverrides[workOrder.id] ?? workOrder);
    }
  }

  const workspaceProductionWorkOrders = [...workspaceProductionWorkOrderMap.values()];
  const baseLearningEntries = buildWorkOrderLearningEntries(productionWorkOrders);
  const workOrderLearningEntries = baseLearningEntries.map((entry) => learningEntryOverrides[entry.id] ?? entry);
  const workOrderLearningSummary = summarizeWorkOrderLearningEntries(workOrderLearningEntries);
  const workOrderSummary = summarizeProductionWorkOrders(productionWorkOrders);
  const visibleWorkOrders = productionWorkOrders.filter((workOrder) =>
    workOrderStatusFilter === 'all' ? true : workOrder.status === workOrderStatusFilter,
  );
  const generatedHandoffPayload = buildProjectHandoffPayload(projectPackage, productionPipeline);
  const handoffStatusKey = `${activeWorkflowIdea.id}:${handoffTargetSystem}`;
  const projectApprovalGrantKey = `${activeWorkflowIdea.id}:${handoffTargetSystem}`;
  const projectApprovalGrant = projectApprovalGrants[projectApprovalGrantKey];
  const projectApprovalGrantMessage = projectApprovalGrantMessages[projectApprovalGrantKey];
  const postLaunchReviewBundleKey = `${activeWorkflowIdea.id}:${handoffTargetSystem}`;
  const backendPostLaunchReviewBundle = backendPostLaunchReviewBundles[postLaunchReviewBundleKey];
  const postLaunchReviewRefreshMessage = postLaunchReviewRefreshMessages[postLaunchReviewBundleKey];
  const learningLoopImpactMessage = learningLoopImpactMessages[postLaunchReviewBundleKey];
  const projectHandoff: ProjectHandoffPayload = {
    ...generatedHandoffPayload,
    status: handoffStatuses[handoffStatusKey] ?? generatedHandoffPayload.status,
    blockedReason: handoffStatuses[handoffStatusKey] === 'sent' ? undefined : generatedHandoffPayload.blockedReason,
  };
  const productionActivationPlan = buildProductionActivationPlan(
    projectPackage,
    productionPipeline,
    productionWorkOrders,
    projectHandoff,
  );

  return {
    activeKnowledgeConflictRefs,
    backendPostLaunchReviewBundle,
    handoffStatusKey,
    ideaResearchDossier,
    learningLoopImpactMessage,
    postLaunchReviewBundleKey,
    postLaunchReviewRefreshMessage,
    productionActivationPlan,
    productionPipeline,
    productionWorkOrders,
    projectApprovalGrant,
    projectApprovalGrantKey,
    projectApprovalGrantMessage,
    projectHandoff,
    projectPackage,
    qualityGate,
    readiness,
    visibleWorkOrders,
    workOrderLearningEntries,
    workOrderLearningSummary,
    workOrderSummary,
    workspaceProductionWorkOrders,
  };
}
