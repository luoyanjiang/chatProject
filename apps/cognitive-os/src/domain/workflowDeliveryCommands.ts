import {
  approveProjectPackage,
  submitProjectPackageForApproval,
  syncWorkOrderLearningEntry,
  transitionProductionWorkOrder,
} from './selectors';
import { upsertById, type WorkflowCommandResult } from './workflowCommandTypes';
import { updateIdeaStatus } from './workflowIdeaCommandHelpers';
import {
  createAgentRunOutboxItem,
  createLearningSyncOutboxItem,
  createProjectHandoffOutboxItem,
} from './workflowOutbox';
import type {
  IdeaRecord,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
  ProjectQualityGate,
  ProductionWorkOrder,
  ProductionWorkOrderTransition,
  WorkOrderLearningEntry,
} from './types';

export function applyProjectPackageSubmission({
  actor,
  idea,
  ideaRows,
  projectPackage,
  projectStatuses,
  qualityGate,
}: {
  actor: string;
  idea: IdeaRecord;
  ideaRows: IdeaRecord[];
  projectPackage: ProjectInitiationPackage;
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  qualityGate: ProjectQualityGate;
}): WorkflowCommandResult<{
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  ideaRows: IdeaRecord[];
}> {
  const result = submitProjectPackageForApproval(projectPackage, qualityGate, actor);
  const submitted = result.item.status === 'pending_approval';

  return {
    patch: {
      projectStatuses: {
        ...projectStatuses,
        [projectPackage.ideaId]: result.item.status,
      },
      ideaRows: submitted ? updateIdeaStatus(ideaRows, idea, 'Project Draft Created') : upsertById(ideaRows, idea),
    },
    auditEvent: result.auditEvent,
    effects: [{ type: 'open_view', view: 'package' }],
    outboxItems: [],
  };
}

export function applyProjectPackageApproval({
  actor,
  idea,
  ideaRows,
  projectPackage,
  projectStatuses,
  targetSystem,
}: {
  actor: string;
  idea: IdeaRecord;
  ideaRows: IdeaRecord[];
  projectPackage: ProjectInitiationPackage;
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  targetSystem: ProjectManagementTargetSystem;
}): WorkflowCommandResult<{
  projectStatuses: Record<string, ProjectInitiationPackage['status']>;
  ideaRows: IdeaRecord[];
}> {
  const result = approveProjectPackage(projectPackage, actor);
  const approved = result.item.status === 'approved';

  return {
    patch: {
      projectStatuses: {
        ...projectStatuses,
        [projectPackage.ideaId]: result.item.status,
      },
      ideaRows: approved ? updateIdeaStatus(ideaRows, idea, 'Approved Project') : upsertById(ideaRows, idea),
    },
    auditEvent: result.auditEvent,
    effects: approved ? [{ type: 'open_view', view: 'pipeline' }] : [],
    outboxItems: approved ? [createProjectHandoffOutboxItem(result.item, targetSystem)] : [],
  };
}

export function applyProductionWorkOrderTransition({
  actor,
  transition,
  workOrder,
  workOrderOverrides,
}: {
  actor: string;
  transition: ProductionWorkOrderTransition;
  workOrder: ProductionWorkOrder;
  workOrderOverrides: Record<string, ProductionWorkOrder>;
}): WorkflowCommandResult<{
  workOrderOverrides: Record<string, ProductionWorkOrder>;
}> {
  const result = transitionProductionWorkOrder(workOrder, transition, actor);
  const started = workOrder.status === 'ready' && result.item.status === 'running';

  return {
    patch: {
      workOrderOverrides: {
        ...workOrderOverrides,
        [workOrder.id]: result.item,
      },
    },
    auditEvent: result.auditEvent,
    effects: [],
    outboxItems: started ? [createAgentRunOutboxItem(result.item)] : [],
  };
}

export function applyWorkOrderLearningSync({
  actor,
  learningEntry,
  learningEntryOverrides,
}: {
  actor: string;
  learningEntry: WorkOrderLearningEntry;
  learningEntryOverrides: Record<string, WorkOrderLearningEntry>;
}): WorkflowCommandResult<{
  learningEntryOverrides: Record<string, WorkOrderLearningEntry>;
}> {
  const result = syncWorkOrderLearningEntry(learningEntry, actor);

  return {
    patch: {
      learningEntryOverrides: {
        ...learningEntryOverrides,
        [learningEntry.id]: result.item,
      },
    },
    auditEvent: result.auditEvent,
    effects: [{ type: 'open_view', view: 'knowledge' }],
    outboxItems: [createLearningSyncOutboxItem(result.item)],
  };
}
