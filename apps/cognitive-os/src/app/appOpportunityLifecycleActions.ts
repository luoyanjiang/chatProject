import type {
  OpportunityLifecycleSpine,
  OpportunityLifecycleTargetView,
} from '../domain/opportunityLifecycle';
import type {
  ChannelMember,
  ChannelSmartLinkKey,
  IdeaRecord,
  ProductionWorkOrder,
  ProductionWorkOrderTransition,
  WorkOrderLearningEntry,
} from '../domain/types';

interface CreateOpportunityLifecycleActionsOptions {
  activeIdeaOwnerCandidates: ChannelMember[];
  activeWorkflowIdea: IdeaRecord;
  handoffStatusKey: string;
  onApproveProject: () => void;
  onAssignIdeaOwner: (ownerMemberId: string) => void;
  onCompleteIdeaResearch: () => void;
  onLearningSync: (entryId: string) => void;
  onQueueConnectorJob: () => void;
  onRefreshPostLaunchReview: () => void;
  onRetryConnectorJob: (jobKey: string) => void;
  onRunConnectorJob: (jobKey: string) => void;
  onSubmitProject: () => void;
  onWorkOrderTransition: (
    workOrderId: string,
    transition: ProductionWorkOrderTransition,
    actor: string,
  ) => void;
  openWorkspaceView: (
    view: OpportunityLifecycleTargetView,
    options?: { preserveOrganizationScope?: boolean },
  ) => void;
  opportunityLifecycleSpine: OpportunityLifecycleSpine;
  productionWorkOrders: ProductionWorkOrder[];
  setActiveChannelSmartLink: (smartLink: ChannelSmartLinkKey) => void;
  workOrderLearningEntries: WorkOrderLearningEntry[];
}

export function createOpportunityLifecycleActions({
  activeIdeaOwnerCandidates,
  activeWorkflowIdea,
  handoffStatusKey,
  onApproveProject,
  onAssignIdeaOwner,
  onCompleteIdeaResearch,
  onLearningSync,
  onQueueConnectorJob,
  onRefreshPostLaunchReview,
  onRetryConnectorJob,
  onRunConnectorJob,
  onSubmitProject,
  onWorkOrderTransition,
  openWorkspaceView,
  opportunityLifecycleSpine,
  productionWorkOrders,
  setActiveChannelSmartLink,
  workOrderLearningEntries,
}: CreateOpportunityLifecycleActionsOptions) {
  const handleOpenOpportunityLifecycleView = (view: OpportunityLifecycleTargetView) => {
    openWorkspaceView(view, {
      preserveOrganizationScope: true,
    });
    if (view === 'channels') {
      setActiveChannelSmartLink('summary');
    }
  };

  const handleAdvanceOpportunityLifecycle = () => {
    const nextAction = opportunityLifecycleSpine.nextAction.key;

    if (nextAction === 'open_insight') {
      handleOpenOpportunityLifecycleView('channels');
      return;
    }

    if (nextAction === 'assign_owner') {
      const defaultOwnerMemberId =
        activeIdeaOwnerCandidates.find((candidate) => candidate.name === activeWorkflowIdea.ownerName)?.id ??
        activeIdeaOwnerCandidates[0]?.id;

      if (defaultOwnerMemberId) {
        onAssignIdeaOwner(defaultOwnerMemberId);
      }
      openWorkspaceView('ideas', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'complete_research') {
      onCompleteIdeaResearch();
      return;
    }

    if (nextAction === 'submit_project_package') {
      onSubmitProject();
      return;
    }

    if (nextAction === 'approve_project_package') {
      onApproveProject();
      return;
    }

    if (nextAction === 'queue_handoff') {
      onQueueConnectorJob();
      openWorkspaceView('pipeline', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'run_handoff') {
      onRunConnectorJob(handoffStatusKey);
      openWorkspaceView('pipeline', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'retry_handoff') {
      onRetryConnectorJob(handoffStatusKey);
      openWorkspaceView('pipeline', { preserveOrganizationScope: true });
      return;
    }

    const approvalWorkOrder = productionWorkOrders.find((workOrder) => workOrder.status === 'awaiting_human');
    const readyWorkOrder = productionWorkOrders.find((workOrder) => workOrder.status === 'ready');
    const runningWorkOrder = productionWorkOrders.find((workOrder) => workOrder.status === 'running');

    if (nextAction === 'approve_work_order' && approvalWorkOrder) {
      onWorkOrderTransition(approvalWorkOrder.id, 'approve', 'project-admin');
      openWorkspaceView('workOrders', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'start_work_order' && readyWorkOrder) {
      onWorkOrderTransition(readyWorkOrder.id, 'start', 'ai-worker');
      openWorkspaceView('workOrders', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'complete_work_order' && runningWorkOrder) {
      onWorkOrderTransition(runningWorkOrder.id, 'complete', 'ai-worker');
      openWorkspaceView('workOrders', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'refresh_review') {
      onRefreshPostLaunchReview();
      openWorkspaceView('review', { preserveOrganizationScope: true });
      return;
    }

    if (nextAction === 'sync_review_knowledge') {
      const readyEntry = workOrderLearningEntries.find((entry) => entry.syncStatus === 'ready_to_sync');
      if (readyEntry) {
        onLearningSync(readyEntry.id);
        return;
      }
      openWorkspaceView('knowledge', { preserveOrganizationScope: true });
      return;
    }

    handleOpenOpportunityLifecycleView(opportunityLifecycleSpine.nextAction.targetView);
  };

  return {
    handleAdvanceOpportunityLifecycle,
    handleOpenOpportunityLifecycleView,
  };
}
