import { ChannelIdeaPicker, EmptyChannelIdeaState } from './ChannelInsightPanels';
import { LearningLoopView } from './KnowledgeLearningViews';
import { PackageView } from './PackageView';
import { PipelineView, ProductionWorkOrdersView } from './ProjectExecutionViews';
import type { ProjectHandoffOperationTimeline } from '../domain/handoffOperations';
import type { AdminApprovalToken } from '../domain/identityAccess';
import type {
  Channel,
  IdeaRecord,
  LearningLoopReview,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProductionActivationPlan,
  ProductionPipeline,
  ProductionSystemStatusRecord,
  ProductionWorkOrder,
  ProductionWorkOrderStatus,
  ProductionWorkOrderSummary,
  ProjectHandoffPayload,
  ProjectInitiationPackage,
  ProjectManagementAdapterPayload,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReadiness,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
  ProjectQualityGate,
  ReviewKnowledgeIntakePackage,
} from '../domain/types';
import type { WorkspaceViewKey } from '../domain/workspaceNavigation';

export function ProjectWorkflowViews({
  activeIdea,
  activeView,
  adapterPayload,
  approvalGrant,
  approvalGrantStatus,
  channelScopedIdeas,
  connectorJob,
  connectorReadiness,
  connectorReceipt,
  connectorRequest,
  handoffOperationTimeline,
  handoffPayload,
  handoffStatusKey,
  handoffTargetSystem,
  learningLoopImpactMessage,
  onApplyLearningLoopImpact,
  onApproveProject,
  onFailConnectorJob,
  onMintApprovalToken,
  onOpenKnowledge,
  onOpenWorkOrders,
  onPromoteReviewAction,
  onQueueConnectorJob,
  onReceiveProjectStatusCallback,
  onRefreshPostLaunchReview,
  onRetryConnectorJob,
  onRunConnectorJob,
  onSelectIdea,
  onSubmitProject,
  onSyncKnowledgeIntake,
  onTargetSystemChange,
  onWorkOrderStatusFilterChange,
  onWorkOrderTransition,
  pipeline,
  postLaunchAnalysis,
  postLaunchReviewBundleSource,
  postLaunchReviewRefreshMessage,
  productionActivationPlan,
  productionStatusRecord,
  projectPackage,
  promotedReviewActionIds,
  qualityGate,
  requiresApprovalGrant,
  review,
  reviewKnowledgeIntakePackage,
  reviewSession,
  selectedChannel,
  visibleWorkOrders,
  workOrderStatusFilter,
  workOrderSummary,
}: {
  activeIdea: IdeaRecord;
  activeView: WorkspaceViewKey;
  adapterPayload: ProjectManagementAdapterPayload;
  approvalGrant?: AdminApprovalToken;
  approvalGrantStatus?: string;
  channelScopedIdeas: IdeaRecord[];
  connectorJob?: ProjectManagementConnectorJob;
  connectorReadiness: ProjectManagementConnectorReadiness;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  connectorRequest: ProjectManagementConnectorRequest;
  handoffOperationTimeline: ProjectHandoffOperationTimeline;
  handoffPayload: ProjectHandoffPayload;
  handoffStatusKey: string;
  handoffTargetSystem: ProjectManagementTargetSystem;
  learningLoopImpactMessage?: string;
  onApplyLearningLoopImpact: () => void;
  onApproveProject: () => void;
  onFailConnectorJob: (jobKey: string) => void;
  onMintApprovalToken: () => void;
  onOpenKnowledge: () => void;
  onOpenWorkOrders: () => void;
  onPromoteReviewAction: (actionId: string) => void;
  onQueueConnectorJob: () => void;
  onReceiveProjectStatusCallback: () => void;
  onRefreshPostLaunchReview: () => void;
  onRetryConnectorJob: (jobKey: string) => void;
  onRunConnectorJob: (jobKey: string) => void;
  onSelectIdea: (ideaId: string) => void;
  onSubmitProject: () => void;
  onSyncKnowledgeIntake: () => void;
  onTargetSystemChange: (targetSystem: ProjectManagementTargetSystem) => void;
  onWorkOrderStatusFilterChange: (status: ProductionWorkOrderStatus | 'all') => void;
  onWorkOrderTransition: (workOrderId: string, transition: 'approve' | 'start' | 'complete', actor: string) => void;
  pipeline: ProductionPipeline;
  postLaunchAnalysis: PostLaunchAnalysisModel;
  postLaunchReviewBundleSource: 'backend' | 'local';
  postLaunchReviewRefreshMessage?: string;
  productionActivationPlan: ProductionActivationPlan;
  productionStatusRecord: ProductionSystemStatusRecord;
  projectPackage: ProjectInitiationPackage;
  promotedReviewActionIds: Record<string, boolean>;
  qualityGate: ProjectQualityGate;
  requiresApprovalGrant: boolean;
  review: LearningLoopReview;
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  reviewSession: PostLaunchReviewSession;
  selectedChannel: Channel;
  visibleWorkOrders: ProductionWorkOrder[];
  workOrderStatusFilter: ProductionWorkOrderStatus | 'all';
  workOrderSummary: ProductionWorkOrderSummary;
}) {
  if (activeView === 'review' && channelScopedIdeas.length === 0) {
    return <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="复盘学习" />;
  }

  if (activeView === 'review' && channelScopedIdeas.length > 0) {
    return (
      <>
        <ChannelIdeaPicker
          ideas={channelScopedIdeas}
          moduleLabel="复盘学习"
          selectedIdeaId={activeIdea.id}
          onSelectIdea={onSelectIdea}
        />
        <LearningLoopView
          analysisModel={postLaunchAnalysis}
          knowledgeIntakePackage={reviewKnowledgeIntakePackage}
          promotedActionIds={promotedReviewActionIds}
          productionStatusRecord={productionStatusRecord}
          review={review}
          reviewBundleSource={postLaunchReviewBundleSource}
          reviewBundleStatus={postLaunchReviewRefreshMessage}
          reviewImpactStatus={learningLoopImpactMessage}
          reviewSession={reviewSession}
          onApplyLearningLoopImpact={onApplyLearningLoopImpact}
          onOpenKnowledge={onOpenKnowledge}
          onOpenWorkOrders={onOpenWorkOrders}
          onPromoteAction={onPromoteReviewAction}
          onRefreshPostLaunchReview={onRefreshPostLaunchReview}
          onSyncKnowledgeIntake={onSyncKnowledgeIntake}
        />
      </>
    );
  }

  if (activeView === 'package' && channelScopedIdeas.length === 0) {
    return <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="立项包" />;
  }

  if (activeView === 'package' && channelScopedIdeas.length > 0) {
    return (
      <>
        <ChannelIdeaPicker
          ideas={channelScopedIdeas}
          moduleLabel="立项包"
          selectedIdeaId={activeIdea.id}
          onSelectIdea={onSelectIdea}
        />
        <PackageView
          approvalGrant={approvalGrant}
          approvalGrantStatus={approvalGrantStatus}
          projectPackage={projectPackage}
          qualityGate={qualityGate}
          requiresApprovalGrant={requiresApprovalGrant}
          onApprove={onApproveProject}
          onMintApprovalToken={onMintApprovalToken}
          onSubmit={onSubmitProject}
        />
      </>
    );
  }

  if (activeView === 'pipeline' && channelScopedIdeas.length === 0) {
    return <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="项目交接" />;
  }

  if (activeView === 'pipeline' && channelScopedIdeas.length > 0) {
    return (
      <>
        <ChannelIdeaPicker
          ideas={channelScopedIdeas}
          moduleLabel="项目交接"
          selectedIdeaId={activeIdea.id}
          onSelectIdea={onSelectIdea}
        />
        <PipelineView
          adapterPayload={adapterPayload}
          activationPlan={productionActivationPlan}
          connectorJob={connectorJob}
          connectorReceipt={connectorReceipt}
          connectorRequest={connectorRequest}
          connectorReadiness={connectorReadiness}
          handoffOperationTimeline={handoffOperationTimeline}
          handoffPayload={handoffPayload}
          handoffTargetSystem={handoffTargetSystem}
          onFailConnectorJob={() => onFailConnectorJob(handoffStatusKey)}
          onQueueConnectorJob={onQueueConnectorJob}
          onReceiveProjectStatusCallback={onReceiveProjectStatusCallback}
          onRetryConnectorJob={() => onRetryConnectorJob(handoffStatusKey)}
          onRunConnectorJob={() => onRunConnectorJob(handoffStatusKey)}
          onTargetSystemChange={onTargetSystemChange}
          pipeline={pipeline}
          projectPackage={projectPackage}
        />
      </>
    );
  }

  if (activeView === 'workOrders' && channelScopedIdeas.length === 0) {
    return <EmptyChannelIdeaState channel={selectedChannel} moduleLabel="生产工单" />;
  }

  if (activeView === 'workOrders' && channelScopedIdeas.length > 0) {
    return (
      <>
        <ChannelIdeaPicker
          ideas={channelScopedIdeas}
          moduleLabel="生产工单"
          selectedIdeaId={activeIdea.id}
          onSelectIdea={onSelectIdea}
        />
        <ProductionWorkOrdersView
          pipeline={pipeline}
          statusFilter={workOrderStatusFilter}
          summary={workOrderSummary}
          workOrders={visibleWorkOrders}
          onStatusFilterChange={onWorkOrderStatusFilterChange}
          onTransition={onWorkOrderTransition}
        />
      </>
    );
  }

  return null;
}
