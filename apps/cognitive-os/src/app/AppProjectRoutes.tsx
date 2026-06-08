import { ProjectWorkflowViews } from '../components/ProjectWorkflowViews';
import { cognitiveOsApiMode } from './appRuntime';
import type { useAppNavigationRuntimeActions } from './useAppNavigationRuntimeActions';
import type { useAppProjectDeliveryActions } from './useAppProjectDeliveryActions';
import type { useAppSnapshotState } from './useAppSnapshotState';
import type { useAppWorkspaceModels } from './useAppWorkspaceModels';

interface AppProjectRoutesProps {
  models: ReturnType<typeof useAppWorkspaceModels>;
  projectDeliveryActions: ReturnType<typeof useAppProjectDeliveryActions>;
  runtimeActions: ReturnType<typeof useAppNavigationRuntimeActions>;
  snapshotState: ReturnType<typeof useAppSnapshotState>;
}

export function AppProjectRoutes({
  models,
  projectDeliveryActions,
  runtimeActions,
  snapshotState,
}: AppProjectRoutesProps) {
  const {
    activeView,
    handoffTargetSystem,
    promotedReviewActionIds,
    setHandoffTargetSystem,
    setSelectedIdeaId,
    setWorkOrderStatusFilter,
    workOrderStatusFilter,
  } = snapshotState;
  const {
    activeWorkflowIdea,
    adapterPayload,
    backendPostLaunchReviewBundle,
    channelScopedIdeas,
    connectorJob,
    connectorReadiness,
    connectorReceipt,
    connectorRequest,
    effectiveLearningLoopReview,
    effectivePostLaunchAnalysis,
    effectivePostLaunchReviewSession,
    effectiveProductionStatusRecord,
    effectiveReviewKnowledgeIntakePackage,
    handoffOperationTimeline,
    handoffStatusKey,
    learningLoopImpactMessage,
    productionActivationPlan,
    productionPipeline,
    projectApprovalGrant,
    projectApprovalGrantMessage,
    projectHandoff,
    projectPackage,
    qualityGate,
    postLaunchReviewRefreshMessage,
    selectedChannel,
    visibleWorkOrders,
    workOrderSummary,
  } = models;
  const { openWorkspaceView } = runtimeActions;
  const {
    handleApplyLearningLoopImpact,
    handleApproveProject,
    handleFailConnectorJob,
    handleMintProjectApprovalToken,
    handlePromoteReviewAction,
    handleQueueConnectorJob,
    handleReceiveProjectManagementStatusCallback,
    handleRefreshPostLaunchReview,
    handleReviewKnowledgeIntakeSync,
    handleRetryConnectorJob,
    handleRunConnectorJob,
    handleSubmitProject,
    handleWorkOrderTransition,
  } = projectDeliveryActions;

  return (
    <ProjectWorkflowViews
      activeIdea={activeWorkflowIdea}
      activeView={activeView}
      adapterPayload={adapterPayload}
      approvalGrant={projectApprovalGrant}
      approvalGrantStatus={projectApprovalGrantMessage}
      channelScopedIdeas={channelScopedIdeas}
      connectorJob={connectorJob}
      connectorReadiness={connectorReadiness}
      connectorReceipt={connectorReceipt}
      connectorRequest={connectorRequest}
      handoffOperationTimeline={handoffOperationTimeline}
      handoffPayload={projectHandoff}
      handoffStatusKey={handoffStatusKey}
      handoffTargetSystem={handoffTargetSystem}
      learningLoopImpactMessage={learningLoopImpactMessage}
      onApplyLearningLoopImpact={handleApplyLearningLoopImpact}
      onApproveProject={handleApproveProject}
      onFailConnectorJob={handleFailConnectorJob}
      onMintApprovalToken={handleMintProjectApprovalToken}
      onOpenKnowledge={() => openWorkspaceView('knowledge', { preserveOrganizationScope: true })}
      onOpenWorkOrders={() => openWorkspaceView('workOrders', { preserveOrganizationScope: true })}
      onPromoteReviewAction={handlePromoteReviewAction}
      onQueueConnectorJob={handleQueueConnectorJob}
      onReceiveProjectStatusCallback={handleReceiveProjectManagementStatusCallback}
      onRefreshPostLaunchReview={handleRefreshPostLaunchReview}
      onRetryConnectorJob={handleRetryConnectorJob}
      onRunConnectorJob={handleRunConnectorJob}
      onSelectIdea={setSelectedIdeaId}
      onSubmitProject={handleSubmitProject}
      onSyncKnowledgeIntake={handleReviewKnowledgeIntakeSync}
      onTargetSystemChange={setHandoffTargetSystem}
      onWorkOrderStatusFilterChange={setWorkOrderStatusFilter}
      onWorkOrderTransition={handleWorkOrderTransition}
      pipeline={productionPipeline}
      postLaunchAnalysis={effectivePostLaunchAnalysis}
      postLaunchReviewBundleSource={backendPostLaunchReviewBundle ? 'backend' : 'local'}
      postLaunchReviewRefreshMessage={postLaunchReviewRefreshMessage}
      productionActivationPlan={productionActivationPlan}
      productionStatusRecord={effectiveProductionStatusRecord}
      projectPackage={projectPackage}
      promotedReviewActionIds={promotedReviewActionIds}
      qualityGate={qualityGate}
      requiresApprovalGrant={cognitiveOsApiMode.mode === 'backend'}
      review={effectiveLearningLoopReview}
      reviewKnowledgeIntakePackage={effectiveReviewKnowledgeIntakePackage}
      reviewSession={effectivePostLaunchReviewSession}
      selectedChannel={selectedChannel}
      visibleWorkOrders={visibleWorkOrders}
      workOrderStatusFilter={workOrderStatusFilter}
      workOrderSummary={workOrderSummary}
    />
  );
}
