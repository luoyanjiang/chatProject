import {
  buildLearningLoopReview,
  buildPostLaunchAnalysisModel,
  buildPostLaunchReviewSession,
  buildProductionSystemStatusRecord,
  buildReviewKnowledgeIntakePackage,
} from '../domain/selectors';
import type { CognitiveOsBackendPostLaunchReviewBundle } from '../domain/backendApi';
import type {
  ProductionPipeline,
  ProductionWorkOrder,
  ProjectInitiationPackage,
  ProjectManagementConnectorReceipt,
  WorkOrderLearningEntry,
} from '../domain/types';

export function useAppPostLaunchReviewModel({
  backendPostLaunchReviewBundle,
  connectorReceipt,
  productionPipeline,
  productionWorkOrders,
  projectPackage,
  workOrderLearningEntries,
}: {
  backendPostLaunchReviewBundle?: CognitiveOsBackendPostLaunchReviewBundle;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  productionPipeline: ProductionPipeline;
  productionWorkOrders: ProductionWorkOrder[];
  projectPackage: ProjectInitiationPackage;
  workOrderLearningEntries: WorkOrderLearningEntry[];
}) {
  const productionStatusRecord = buildProductionSystemStatusRecord(
    projectPackage,
    productionPipeline,
    connectorReceipt,
    productionWorkOrders,
  );
  const postLaunchAnalysis = buildPostLaunchAnalysisModel(projectPackage, productionPipeline, productionStatusRecord);
  const learningLoopReview = buildLearningLoopReview(
    projectPackage,
    productionPipeline,
    workOrderLearningEntries,
    postLaunchAnalysis,
  );
  const postLaunchReviewSession = buildPostLaunchReviewSession(projectPackage, postLaunchAnalysis, learningLoopReview);
  const reviewKnowledgeIntakePackage = buildReviewKnowledgeIntakePackage(
    postLaunchReviewSession,
    postLaunchAnalysis,
    workOrderLearningEntries,
  );

  const effectivePostLaunchAnalysis = backendPostLaunchReviewBundle?.analysis ?? postLaunchAnalysis;
  const effectivePostLaunchReviewSession = backendPostLaunchReviewBundle?.reviewSession ?? postLaunchReviewSession;
  const effectiveReviewKnowledgeIntakePackage =
    backendPostLaunchReviewBundle?.knowledgeIntakePackage ?? reviewKnowledgeIntakePackage;
  const effectiveProductionStatusRecord = backendPostLaunchReviewBundle?.productionStatus ?? productionStatusRecord;
  const effectiveLearningLoopReview = backendPostLaunchReviewBundle
    ? buildLearningLoopReview(
        backendPostLaunchReviewBundle.projectPackage,
        backendPostLaunchReviewBundle.pipeline ?? productionPipeline,
        backendPostLaunchReviewBundle.learningEntries ?? workOrderLearningEntries,
        backendPostLaunchReviewBundle.analysis,
      )
    : learningLoopReview;

  return {
    effectiveLearningLoopReview,
    effectivePostLaunchAnalysis,
    effectivePostLaunchReviewSession,
    effectiveProductionStatusRecord,
    effectiveReviewKnowledgeIntakePackage,
    learningLoopReview,
    postLaunchAnalysis,
    postLaunchReviewSession,
    productionStatusRecord,
    reviewKnowledgeIntakePackage,
  };
}
