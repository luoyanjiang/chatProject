import type { CognitiveOsBackendWorkflowCommand } from '../domain/backendApi';
import {
  applyProjectManagementStatusCallback,
  type ProjectManagementStatusCallback,
} from '../domain/projectManagementStatusCallback';
import {
  applyProductionWorkOrderTransition,
  type WorkflowEffect,
} from '../domain/workflowCommands';
import type { WorkflowOutboxItem } from '../domain/workflowOutbox';
import type {
  AuditEvent,
  IdeaRecord,
  ProductionWorkOrder,
  ProductionWorkOrderTransition,
  ProjectHandoffPayload,
  ProjectHandoffStatus,
  ProjectInitiationPackage,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
  ProjectManagementTargetSystem,
} from '../domain/types';

type StateSetter<T> = (value: T | ((current: T) => T)) => void;

interface CreateProjectExecutionActionsOptions {
  activeWorkflowIdea: IdeaRecord;
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  applyWorkflowEffects: (effects: WorkflowEffect[]) => void;
  connectorJobs: Record<string, ProjectManagementConnectorJob>;
  connectorReceipt?: ProjectManagementConnectorReceipt;
  connectorRequest: ProjectManagementConnectorRequest;
  connectorRequests: Record<string, ProjectManagementConnectorRequest>;
  enqueueOutboxItems: (items: WorkflowOutboxItem[]) => void;
  handoffStatusKey: string;
  handoffStatuses: Record<string, ProjectHandoffStatus>;
  handoffTargetSystem: ProjectManagementTargetSystem;
  ideaRows: IdeaRecord[];
  productionWorkOrders: ProductionWorkOrder[];
  projectHandoff: ProjectHandoffPayload;
  projectPackage: ProjectInitiationPackage;
  runBackendWorkflowCommand: (command: CognitiveOsBackendWorkflowCommand) => boolean;
  setConnectorJobs: StateSetter<Record<string, ProjectManagementConnectorJob>>;
  setHandoffStatuses: StateSetter<Record<string, ProjectHandoffStatus>>;
  setIdeaRows: StateSetter<IdeaRecord[]>;
  setWorkOrderOverrides: StateSetter<Record<string, ProductionWorkOrder>>;
  workOrderOverrides: Record<string, ProductionWorkOrder>;
}

export function createProjectExecutionActions({
  activeWorkflowIdea,
  addAuditEvent,
  applyWorkflowEffects,
  connectorJobs,
  connectorReceipt,
  connectorRequest,
  connectorRequests,
  enqueueOutboxItems,
  handoffStatusKey,
  handoffStatuses,
  handoffTargetSystem,
  ideaRows,
  productionWorkOrders,
  projectHandoff,
  projectPackage,
  runBackendWorkflowCommand,
  setConnectorJobs,
  setHandoffStatuses,
  setIdeaRows,
  setWorkOrderOverrides,
  workOrderOverrides,
}: CreateProjectExecutionActionsOptions) {
  const handleWorkOrderTransition = (
    workOrderId: string,
    transition: ProductionWorkOrderTransition,
    actor: string,
  ) => {
    if (
      runBackendWorkflowCommand({
        type: 'work_order_transition',
        ideaId: activeWorkflowIdea.id,
        workOrderId,
        transition,
        actor,
      })
    ) {
      return;
    }

    const workOrder = productionWorkOrders.find((item) => item.id === workOrderId);
    if (!workOrder) {
      return;
    }

    const result = applyProductionWorkOrderTransition({
      actor,
      transition,
      workOrder,
      workOrderOverrides,
    });

    setWorkOrderOverrides(result.patch.workOrderOverrides);
    enqueueOutboxItems(result.outboxItems);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  const handleReceiveProjectManagementStatusCallback = () => {
    const now = new Date().toISOString();
    const compactNow = now.replace(/[^a-zA-Z0-9_-]/g, '-');
    const callback: ProjectManagementStatusCallback = {
      id: `pm-status-${projectPackage.packageId}-${handoffTargetSystem}-${compactNow}`,
      targetSystem: handoffTargetSystem,
      projectPackageId: projectPackage.packageId,
      externalProjectId: connectorReceipt?.externalProjectId ?? `${handoffTargetSystem}-${projectPackage.packageId}`,
      status: 'needs_review',
      summary: `${handoffTargetSystem} 项目已完成上线任务，等待复盘。`,
      occurredAt: now,
      externalItemStatuses: productionWorkOrders.map((workOrder) => ({
        externalKey: workOrder.taskId,
        externalId: connectorReceipt?.externalItemIds.find((item) => item.externalKey === workOrder.taskId)?.externalId,
        status: 'done',
      })),
      externalDocumentIds: projectHandoff.documents.map((document) => ({
        externalKey: document.externalKey,
        externalId:
          connectorReceipt?.externalDocumentIds.find((item) => item.externalKey === document.externalKey)?.externalId ??
          `${handoffTargetSystem}-${document.externalKey}`,
      })),
    };

    if (
      runBackendWorkflowCommand({
        type: 'project_management_status_callback',
        actor: 'project-management-webhook',
        callback,
      })
    ) {
      return;
    }

    const result = applyProjectManagementStatusCallback({
      actor: 'project-management-webhook',
      callback,
      connectorJobs,
      connectorRequests: {
        ...connectorRequests,
        [handoffStatusKey]: connectorRequest,
      },
      handoffStatuses,
      ideaRows,
      productionWorkOrders,
      projectPackage,
      workOrderOverrides,
    });

    setConnectorJobs(result.patch.connectorJobs);
    setHandoffStatuses(result.patch.handoffStatuses);
    setIdeaRows(result.patch.ideaRows);
    setWorkOrderOverrides(result.patch.workOrderOverrides);
    applyWorkflowEffects(result.effects);
    addAuditEvent(result.auditEvent);
  };

  return {
    handleReceiveProjectManagementStatusCallback,
    handleWorkOrderTransition,
  };
}
