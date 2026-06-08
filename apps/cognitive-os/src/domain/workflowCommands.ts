import {
  approveProjectPackage,
  buildLearningLoopImpact,
  submitProjectPackageForApproval,
  syncWorkOrderLearningEntry,
  transitionProductionWorkOrder,
} from './selectors';
import {
  compactAuditIdPart,
  uniqueStrings,
  upsertById,
  upsertManyById,
  type WorkflowCommandResult,
} from './workflowCommandTypes';
export {
  workflowTemplateRegistry,
  type WorkflowCommandResult,
  type WorkflowEffect,
  type WorkflowOpenView,
  type WorkflowTemplateDefinition,
  type WorkflowTemplateId,
} from './workflowCommandTypes';
export {
  applyActionDecision,
  applyApprovedActionIdeaPromotion,
  applyCognitiveDiffActionPromotion,
  applyResearchPlaybookTaskActionQueue,
  applyValidationExperimentActionQueue,
  applyWorkflowTemplateIntentQueue,
} from './workflowActionCommands';
export {
  applyChannelIdeaCandidateReview,
  applyChannelKnowledgePacketReview,
} from './workflowChannelReviewCommands';
export {
  applyAgentResearchArtifactAcceptance,
  applyAgentResearchArtifactRemediationActionQueue,
  applyIdeaOwnerAssignment,
  applyIdeaResearchCompletion,
} from './workflowIdeaResearchCommands';
import { updateIdeaStatus } from './workflowIdeaCommandHelpers';
import {
  createAgentRunOutboxItem,
  createKnowledgeCallbackReviewOutboxItem,
  createLearningSyncOutboxItem,
  createProjectHandoffOutboxItem,
  createReviewKnowledgeIntakeSyncOutboxItem,
} from './workflowOutbox';
import type { CognitiveOsSnapshot } from './mockApi';
import {
  handleKnowledgePlatformCallback,
  toKnowledgeCallbackInteractionId,
  type KnowledgePlatformCallback,
} from './knowledgePlatformContract';
import type {
  IdeaRecord,
  KnowledgeInteractionRecord,
  LearningLoopReview,
  Opportunity,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
  ProjectQualityGate,
  ProductionWorkOrder,
  ProductionWorkOrderTransition,
  ReviewKnowledgeIntakePackage,
  Signal,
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

const buildReviewKnowledgeIntakeInteractionId = (intakePackageId: string) =>
  `knowledge-interaction-review-intake-${compactAuditIdPart(intakePackageId)}`;

const buildReviewKnowledgeIntakeSourceRefs = (intakePackage: ReviewKnowledgeIntakePackage) =>
  uniqueStrings([
    `review-knowledge-intake:${intakePackage.id}`,
    `review-session:${intakePackage.sourceReviewSessionId}`,
    ...intakePackage.artifacts.map((artifact) => `review-artifact:${artifact.id}`),
    ...intakePackage.artifacts.flatMap((artifact) => artifact.sourceRefs),
  ]);

export function applyReviewKnowledgeIntakeSync({
  actor,
  channelId,
  knowledgeIntakePackage,
  knowledgeInteractionRecords,
  now = new Date(0).toISOString(),
  opportunityId,
}: {
  actor: string;
  channelId?: string;
  knowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  now?: string;
  opportunityId?: string;
}): WorkflowCommandResult<{
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
}> {
  const interactionId = buildReviewKnowledgeIntakeInteractionId(knowledgeIntakePackage.id);
  const existingInteraction = knowledgeInteractionRecords.find((record) => record.id === interactionId);

  if (existingInteraction) {
    return {
      patch: {
        knowledgeInteractionRecords,
      },
      auditEvent: {
        id: `audit-review-knowledge-intake-sync-replay-${compactAuditIdPart(knowledgeIntakePackage.id)}`,
        action: 'review_knowledge_intake.sync_requested',
        actor,
        targetId: existingInteraction.id,
        targetType: 'KnowledgeInteractionRecord',
        summary: `${actor}重复提交复盘知识包同步请求，已按幂等规则复用既有记录：${knowledgeIntakePackage.id}`,
        createdAt: now,
      },
      effects: [{ type: 'open_view', view: 'knowledge' }],
      idempotentReplay: true,
      outboxItems: [],
    };
  }

  const interactionRecord: KnowledgeInteractionRecord = {
    id: interactionId,
    direction: 'cognitive_os_to_knowledge',
    status: 'proposed',
    summary: `复盘知识包 ${knowledgeIntakePackage.id} 待同步到 ${knowledgeIntakePackage.targetKnowledgeBase}：${knowledgeIntakePackage.artifacts.length} 条素材，${knowledgeIntakePackage.ontologyUpdates.length} 条本体更新。`,
    channelId,
    opportunityId,
    knowledgeBaseRef: knowledgeIntakePackage.targetKnowledgeBase,
    ontologyRefs: knowledgeIntakePackage.ontologyUpdates,
    sourceRefs: buildReviewKnowledgeIntakeSourceRefs(knowledgeIntakePackage),
    createdAt: now,
    updatedAt: now,
  };

  return {
    patch: {
      knowledgeInteractionRecords: upsertById(knowledgeInteractionRecords, interactionRecord),
    },
    auditEvent: {
      id: `audit-review-knowledge-intake-sync-${compactAuditIdPart(knowledgeIntakePackage.id)}`,
      action: 'review_knowledge_intake.sync_requested',
      actor,
      targetId: interactionRecord.id,
      targetType: 'KnowledgeInteractionRecord',
      summary: `${actor}提交复盘知识包到知识平台：${knowledgeIntakePackage.id}`,
      createdAt: now,
    },
    effects: [{ type: 'open_view', view: 'knowledge' }],
    outboxItems: [createReviewKnowledgeIntakeSyncOutboxItem(interactionRecord, knowledgeIntakePackage, now)],
  };
}

export function applyKnowledgePlatformCallback({
  actor,
  callback,
  knowledgeInteractionRecords,
  opportunityRows,
  signalRows,
  snapshot,
}: {
  actor: string;
  callback: KnowledgePlatformCallback;
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  opportunityRows: Opportunity[];
  signalRows: Signal[];
  snapshot: CognitiveOsSnapshot;
}): WorkflowCommandResult<{
  knowledgeInteractionRecords: KnowledgeInteractionRecord[];
  opportunityRows: Opportunity[];
  signalRows: Signal[];
}> {
  const interactionId = toKnowledgeCallbackInteractionId(callback.id);
  const existingInteraction = knowledgeInteractionRecords.find((record) => record.id === interactionId);

  if (existingInteraction) {
    return {
      patch: {
        knowledgeInteractionRecords,
        opportunityRows,
        signalRows,
      },
      auditEvent: {
        id: `audit-knowledge-callback-replay-${callback.id}`,
        action: 'knowledge.callback_received',
        actor,
        targetId: existingInteraction.id,
        targetType: 'KnowledgeInteractionRecord',
        summary: `${actor}重复接收知识平台回调：${callback.kind}，已按幂等规则复用既有记录`,
        createdAt: callback.occurredAt,
      },
      effects: [{ type: 'open_view', view: existingInteraction.status === 'received' ? 'actions' : 'knowledge' }],
      idempotentReplay: true,
      outboxItems: [],
    };
  }

  const result = handleKnowledgePlatformCallback(callback, snapshot);
  const signalIds = result.signals.map((signal) => signal.id);
  const opportunityRowsWithInteraction = result.interactionRecord.opportunityId
    ? opportunityRows.map((opportunity) =>
        opportunity.id === result.interactionRecord.opportunityId
          ? {
              ...opportunity,
              evidenceRefs: uniqueStrings([...opportunity.evidenceRefs, ...result.interactionRecord.sourceRefs]),
              knowledgeInteractionIds: uniqueStrings([
                ...opportunity.knowledgeInteractionIds,
                result.interactionRecord.id,
              ]),
              ontologyRefs: uniqueStrings([...opportunity.ontologyRefs, ...result.interactionRecord.ontologyRefs]),
              signalIds: uniqueStrings([...opportunity.signalIds, ...signalIds]),
              updatedAt: result.interactionRecord.updatedAt,
            }
          : opportunity,
      )
    : opportunityRows;

  return {
    patch: {
      knowledgeInteractionRecords: upsertById(knowledgeInteractionRecords, result.interactionRecord),
      opportunityRows: opportunityRowsWithInteraction,
      signalRows: upsertManyById(signalRows, result.signals),
    },
    auditEvent: {
      id: `audit-knowledge-callback-${callback.id}`,
      action: 'knowledge.callback_received',
      actor,
      targetId: result.interactionRecord.id,
      targetType: 'KnowledgeInteractionRecord',
      summary: `${actor}接收知识平台回调：${callback.kind}，生成 ${result.signals.length} 条信号`,
      createdAt: callback.occurredAt,
    },
    effects: [{ type: 'open_view', view: result.blockers.length > 0 ? 'actions' : 'knowledge' }],
    outboxItems:
      result.blockers.length > 0
        ? result.signals.map((signal) =>
            createKnowledgeCallbackReviewOutboxItem(result.interactionRecord, signal, callback.occurredAt),
          )
        : [],
  };
}

export function applyLearningLoopImpact({
  actor,
  idea,
  ideaRows,
  opportunity,
  opportunityRows,
  review,
  signalRows,
}: {
  actor: string;
  idea: IdeaRecord;
  ideaRows: IdeaRecord[];
  opportunity?: Opportunity;
  opportunityRows: Opportunity[];
  review: LearningLoopReview;
  signalRows: Signal[];
}): WorkflowCommandResult<{
  ideaRows: IdeaRecord[];
  opportunityRows: Opportunity[];
  signalRows: Signal[];
}> {
  const impact = buildLearningLoopImpact(review, idea, opportunity);

  return {
    patch: {
      ideaRows: upsertById(ideaRows, impact.idea),
      opportunityRows: impact.opportunity ? upsertById(opportunityRows, impact.opportunity) : opportunityRows,
      signalRows: upsertManyById(signalRows, impact.signals),
    },
    auditEvent: {
      id: `audit-learning-impact-${review.id}`,
      action: 'learning.impact_applied',
      actor,
      targetId: review.id,
      targetType: 'LearningLoopReview',
      summary: `${actor}应用复盘影响：生成 ${impact.signals.length} 条复盘信号，更新${
        impact.opportunity ? '关联 Opportunity' : 'Idea 状态'
      }`,
      createdAt: new Date(0).toISOString(),
    },
    effects: [{ type: 'open_view', view: 'review' }],
    outboxItems: [],
  };
}
