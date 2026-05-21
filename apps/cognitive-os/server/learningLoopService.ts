import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  buildLearningLoopReview,
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionPipeline,
  buildProductionSystemStatusRecord,
  buildProductionWorkOrders,
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildReviewKnowledgeIntakePackage,
  buildWorkOrderLearningEntries,
} from '../src/domain/selectors';
import type {
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionPipeline,
  ProductionSystemStatusRecord,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
  ReviewKnowledgeIntakePackage,
  WorkOrderLearningEntry,
} from '../src/domain/types';

export interface PostLaunchReviewBundle {
  projectPackage: ProjectInitiationPackage;
  pipeline: ProductionPipeline;
  handoff: ProjectHandoffPayload;
  productionStatus: ProductionSystemStatusRecord;
  analysis: PostLaunchAnalysisModel;
  reviewSession: PostLaunchReviewSession;
  knowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  learningEntries: WorkOrderLearningEntry[];
}

export function buildPostLaunchReviewBundle({
  ideaId,
  snapshot,
  targetSystem,
}: {
  ideaId: string;
  snapshot: CognitiveOsSnapshot;
  targetSystem: ProjectManagementTargetSystem;
}): PostLaunchReviewBundle {
  const idea = snapshot.ideas.find((item) => item.id === ideaId);

  if (!idea) {
    throw new Error(`Idea ${ideaId} was not found.`);
  }

  const draftProjectPackage = buildProjectInitiationPackage(idea);
  const projectPackage = {
    ...draftProjectPackage,
    status: snapshot.projectStatuses[idea.id] ?? draftProjectPackage.status,
  };
  const pipeline = buildProductionPipeline(projectPackage);
  const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
  const jobKey = `${idea.id}:${targetSystem}`;
  const connectorReceipt = snapshot.connectorJobs[jobKey]?.receipt;
  const productionWorkOrders = buildProductionWorkOrders(pipeline).map(
    (workOrder) => snapshot.workOrderOverrides[workOrder.id] ?? workOrder,
  );
  const learningEntries = buildWorkOrderLearningEntries(productionWorkOrders).map(
    (entry) => snapshot.learningEntryOverrides[entry.id] ?? entry,
  );
  const learningLoop = buildLearningLoopReview(projectPackage, pipeline, learningEntries);
  const productionStatus = buildProductionSystemStatusRecord(
    projectPackage,
    pipeline,
    connectorReceipt,
    productionWorkOrders,
  );
  const analysis = buildPostLaunchAnalysisModel(projectPackage, pipeline, productionStatus);
  const reviewSession = buildPostLaunchReviewSession(projectPackage, analysis, learningLoop);
  const knowledgeIntakePackage = buildReviewKnowledgeIntakePackage(reviewSession, analysis, learningEntries);

  return {
    projectPackage,
    pipeline,
    handoff,
    productionStatus,
    analysis,
    reviewSession,
    knowledgeIntakePackage,
    learningEntries,
  };
}
