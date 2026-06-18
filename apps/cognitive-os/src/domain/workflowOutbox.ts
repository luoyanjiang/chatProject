import type {
  ActionItem,
  ChannelWorkflowDraft,
  ChannelKnowledgePacket,
  KnowledgeInteractionRecord,
  ProjectInitiationPackage,
  ProjectManagementTargetSystem,
  ProductionWorkOrder,
  ReviewKnowledgeIntakePackage,
  Signal,
  WorkOrderLearningEntry,
} from './types';
import type { ResearchPlaybookTask } from './researchPlaybooks';
import type { GovernanceEnforcementDecision } from './governanceEnforcement';

export type WorkflowOutboxKind =
  | 'knowledge_sync'
  | 'project_handoff'
  | 'agent_run'
  | 'human_approval'
  | 'external_action';
export type WorkflowOutboxStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'blocked' | 'dead_letter';
export type WorkflowOutboxTargetSystem =
  | 'agent-management'
  | 'agenthub'
  | 'connector'
  | 'deliveryhub'
  | 'external-knowledge-base'
  | 'external-action'
  | 'ontocore'
  | 'project-management-system'
  | 'agent-runtime'
  | 'human-approval';
export type WorkflowOutboxTransition = 'start' | 'succeed' | 'fail' | 'block' | 'retry';
export type WorkflowOutboxBlockedReasonCode =
  | 'manual_block'
  | 'policy_block'
  | 'duplicate_idempotency_key'
  | 'external_dependency'
  | 'max_attempts_exceeded';

export interface WorkflowOutboxBlockedReason {
  code: WorkflowOutboxBlockedReasonCode;
  message: string;
  operatorAction?: string;
  policyRef?: string;
}

export interface WorkflowOutboxItem {
  id: string;
  kind: WorkflowOutboxKind;
  sourceId: string;
  sourceType:
    | 'ChannelKnowledgePacket'
    | 'ProjectInitiationPackage'
    | 'ProductionWorkOrder'
    | 'WorkOrderLearningEntry'
    | 'ActionItem'
    | 'ChannelWorkflowDraft'
    | 'ChannelWorkflowRun'
    | 'GovernanceDecision'
    | 'KnowledgeInteractionRecord'
    | 'AgentRuntimeRun';
  targetSystem: WorkflowOutboxTargetSystem;
  status: WorkflowOutboxStatus;
  summary: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  attempts: number;
  maxAttempts: number;
  createdAt: string;
  updatedAt: string;
  claimedAt?: string;
  claimedBy?: string;
  leaseExpiresAt?: string;
  nextAttemptAt?: string;
  completedAt?: string;
  deadLetteredAt?: string;
  lastErrorMessage?: string;
  blockedReason?: WorkflowOutboxBlockedReason;
  previousStatus?: WorkflowOutboxStatus;
  replayCount?: number;
  replayedAt?: string;
  replayedBy?: string;
  replayReason?: string;
}

export interface WorkflowOutboxSummary {
  total: number;
  queued: number;
  running: number;
  succeeded: number;
  failed: number;
  blocked: number;
  deadLetter: number;
  retryable: number;
}

export type WorkflowOutboxWorkerOutcome = 'success' | 'fail' | 'block';
export type WorkflowOutboxWorkerRunStatus = 'completed' | 'completed_with_errors' | 'blocked' | 'idle';
export type WorkflowOutboxWorkerItemStatus = 'succeeded' | 'failed' | 'blocked';
export type WorkflowOutboxWorkerAuditEventType =
  | 'batch_started'
  | 'item_succeeded'
  | 'item_failed'
  | 'item_blocked'
  | 'batch_completed';

export interface WorkflowOutboxWorkerItemResult {
  outboxItemId: string;
  idempotencyKey: string;
  kind: WorkflowOutboxKind;
  sourceType: WorkflowOutboxItem['sourceType'];
  status: WorkflowOutboxWorkerItemStatus;
  errorMessage?: string;
  reasonCode?: WorkflowOutboxBlockedReasonCode;
}

export interface WorkflowOutboxWorkerAuditEntry {
  id: string;
  runId: string;
  eventType: WorkflowOutboxWorkerAuditEventType;
  actor: string;
  createdAt: string;
  outboxItemId?: string;
  idempotencyKey?: string;
  message: string;
}

export interface WorkflowOutboxWorkerRun {
  id: string;
  status: WorkflowOutboxWorkerRunStatus;
  triggeredBy: string;
  workerId?: string;
  startedAt: string;
  heartbeatAt?: string;
  leaseExpiresAt?: string;
  completedAt: string;
  queueDepthAtStart?: number;
  queueDepthAtEnd?: number;
  claimedCount?: number;
  processedCount: number;
  succeededCount: number;
  failedCount: number;
  blockedCount: number;
  deadLetterCount?: number;
  retryScheduledCount?: number;
  itemResults: WorkflowOutboxWorkerItemResult[];
  auditTrail: WorkflowOutboxWorkerAuditEntry[];
}

export interface WorkflowOutboxWorkerBatchResult {
  items: WorkflowOutboxItem[];
  processedCount: number;
  summary: WorkflowOutboxSummary;
  run: WorkflowOutboxWorkerRun;
}

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const runIdFromTimestamp = (value: string) => `worker-run-${compactId(value)}`;
const retryDelaySeconds = 300;

const addSeconds = (isoString: string, seconds: number) => new Date(Date.parse(isoString) + seconds * 1000).toISOString();

const buildBlockedReason = (
  message = 'worker blocked by policy',
  code: WorkflowOutboxBlockedReasonCode = 'manual_block',
): WorkflowOutboxBlockedReason => ({
  code,
  message,
});

const createOutboxItem = ({
  idSuffix,
  kind,
  sourceId,
  sourceType,
  targetSystem,
  summary,
  payload,
  idempotencyKey,
  now,
}: {
  idSuffix: string;
  kind: WorkflowOutboxKind;
  sourceId: string;
  sourceType: WorkflowOutboxItem['sourceType'];
  targetSystem: WorkflowOutboxTargetSystem;
  summary: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  now: string;
}): WorkflowOutboxItem => ({
  id: `outbox-${kind}-${compactId(idSuffix)}`,
  kind,
  sourceId,
  sourceType,
  targetSystem,
  status: 'queued',
  summary,
  payload,
  idempotencyKey,
  attempts: 0,
  maxAttempts: 3,
  createdAt: now,
  updatedAt: now,
});

export function createKnowledgeSyncOutboxItem(
  packet: ChannelKnowledgePacket,
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  return createOutboxItem({
    idSuffix: packet.id,
    kind: 'knowledge_sync',
    sourceId: packet.id,
    sourceType: 'ChannelKnowledgePacket',
    targetSystem: 'external-knowledge-base',
    summary: `同步频道知识包到知识库：${packet.sourceChannelName}`,
    idempotencyKey: `knowledge_sync:${packet.id}`,
    now,
    payload: {
      packetId: packet.id,
      sourceChannelId: packet.sourceChannelId,
      blockCount: packet.blocks.length,
      vectorTopicCount: packet.vectorHints.topics.length,
      traceability: packet.traceability,
    },
  });
}

export function createLearningSyncOutboxItem(
  entry: WorkOrderLearningEntry,
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  return createOutboxItem({
    idSuffix: entry.id,
    kind: 'knowledge_sync',
    sourceId: entry.id,
    sourceType: 'WorkOrderLearningEntry',
    targetSystem: 'external-knowledge-base',
    summary: `同步执行学习到知识库：${entry.title}`,
    idempotencyKey: `learning_sync:${entry.id}`,
    now,
    payload: {
      learningEntryId: entry.id,
      workOrderId: entry.workOrderId,
      pipelineId: entry.pipelineId,
      taskId: entry.taskId,
      learningType: entry.type,
      targetKnowledgeZone: entry.targetKnowledgeZone,
      sourceArtifactIds: entry.sourceArtifactIds,
      confidence: entry.confidence,
      traceability: entry.traceability,
    },
  });
}

export function createReviewKnowledgeIntakeSyncOutboxItem(
  interactionRecord: KnowledgeInteractionRecord,
  intakePackage: ReviewKnowledgeIntakePackage,
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  return createOutboxItem({
    idSuffix: interactionRecord.id,
    kind: 'knowledge_sync',
    sourceId: interactionRecord.id,
    sourceType: 'KnowledgeInteractionRecord',
    targetSystem: 'external-knowledge-base',
    summary: `同步复盘知识包到知识库：${intakePackage.id}`,
    idempotencyKey: `review_knowledge_intake_sync:${intakePackage.id}`,
    now,
    payload: {
      artifactCount: intakePackage.artifacts.length,
      interactionRecordId: interactionRecord.id,
      knowledgeIntakePackageId: intakePackage.id,
      methodologyUpdates: intakePackage.methodologyUpdates,
      ontologyUpdates: intakePackage.ontologyUpdates,
      sourceRefs: interactionRecord.sourceRefs,
      targetKnowledgeBase: intakePackage.targetKnowledgeBase,
    },
  });
}

export function createActionApprovalOutboxItem(
  action: ActionItem,
  approver: string,
  decision: 'approve' | 'reject',
  now = new Date(0).toISOString(),
  options: { channelId?: string } = {},
): WorkflowOutboxItem {
  return createOutboxItem({
    idSuffix: action.id,
    kind: 'human_approval',
    sourceId: action.id,
    sourceType: 'ActionItem',
    targetSystem: 'human-approval',
    summary: `${decision === 'approve' ? '批准' : '驳回'}高风险行动：${action.title}`,
    idempotencyKey: `human_approval:${action.id}:${decision}`,
    now,
    payload: {
      actionId: action.id,
      actionTitle: action.title,
      approver,
      ...(options.channelId ? { channelId: options.channelId } : {}),
      decision,
      riskLevel: action.riskLevel,
      priority: action.priority,
      targetId: action.id,
      targetType: 'ActionItem',
    },
  });
}

export function createGovernanceApprovalOutboxItem(
  decision: GovernanceEnforcementDecision,
  input: {
    channelId?: string;
    requestPayload?: Record<string, unknown>;
    requestedActionLabel: string;
    targetId: string;
    targetType: string;
  },
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  const sourceId = `${decision.operation}:${input.channelId ?? 'workspace'}:${input.targetId}`;

  return createOutboxItem({
    idSuffix: `governance-${sourceId}`,
    kind: 'human_approval',
    sourceId,
    sourceType: 'GovernanceDecision',
    targetSystem: 'human-approval',
    summary: `审批频道治理动作：${input.requestedActionLabel}`,
    idempotencyKey: `governance_approval:${decision.operation}:${input.channelId ?? 'workspace'}:${input.targetId}`,
    now,
    payload: {
      actor: decision.actor,
      actorRole: decision.actorRole,
      channelId: input.channelId,
      operation: decision.operation,
      reason: decision.reason,
      requiredRole: decision.requiredRole,
      requiredApproval: decision.requiredApproval,
      requestedActionLabel: input.requestedActionLabel,
      requestPayload: input.requestPayload ?? {},
      targetId: input.targetId,
      targetType: input.targetType,
    },
  });
}

export function createChannelWorkflowPublishApprovalOutboxItem(
  draft: ChannelWorkflowDraft,
  input: {
    actorName: string;
    channelName: string;
  },
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  const requiredRole = draft.approval?.requiredApproverRole ?? draft.scope?.requiredApproverRole ?? 'channel_admin';
  const scopeKind = draft.scope?.kind ?? 'channel';
  const scopeLabel = draft.scope?.label ?? `${input.channelName} 频道内工作流`;

  return createOutboxItem({
    idSuffix: `channel-workflow-publish-${draft.id}`,
    kind: 'human_approval',
    sourceId: draft.id,
    sourceType: 'ChannelWorkflowDraft',
    targetSystem: 'human-approval',
    summary:
      requiredRole === 'super_admin'
        ? `超级管理员审批公开工作流：${draft.title}`
        : `频道管理员审批工作流：${draft.title}`,
    idempotencyKey: `channel_workflow_publish_approval:${draft.id}`,
    now,
    payload: {
      actor: input.actorName,
      channelId: draft.channelId,
      channelIds: draft.scope?.channelIds ?? [draft.channelId],
      channelName: input.channelName,
      operation: 'channel_workflow_publish',
      readChannelIds: draft.scope?.readChannelIds ?? [],
      reason: `${scopeLabel} 发布前需要${requiredRole === 'super_admin' ? '超级管理员' : '频道管理员'}确认。`,
      requestedActionLabel: `发布工作流：${draft.title}`,
      requiredRole,
      sourceRefs: draft.sourceRefs,
      targetId: draft.id,
      targetType: 'ChannelWorkflowDraft',
      workflowScopeKind: scopeKind,
      workflowScopeVisibility: draft.scope?.visibility ?? 'channel',
    },
  });
}

export function createKnowledgeCallbackReviewOutboxItem(
  interactionRecord: KnowledgeInteractionRecord,
  signal: Signal,
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  return createOutboxItem({
    idSuffix: interactionRecord.id,
    kind: 'human_approval',
    sourceId: interactionRecord.id,
    sourceType: 'KnowledgeInteractionRecord',
    targetSystem: 'human-approval',
    summary: `确认知识平台回调：${interactionRecord.summary}`,
    idempotencyKey: `knowledge_callback_review:${interactionRecord.id}`,
    now,
    payload: {
      actor: 'Knowledge OS',
      interactionRecordId: interactionRecord.id,
      operation: 'knowledge_callback_review',
      signalId: signal.id,
      channelId: interactionRecord.channelId,
      opportunityId: interactionRecord.opportunityId,
      knowledgeBaseRef: interactionRecord.knowledgeBaseRef,
      ontologyRefs: interactionRecord.ontologyRefs,
      reason: signal.recommendedAction === 'request_human_review' ? interactionRecord.summary : undefined,
      requestedActionLabel: '确认知识平台回调',
      requiredRole: 'channel_admin',
      sourceRefs: interactionRecord.sourceRefs,
      targetId: interactionRecord.id,
      targetType: 'KnowledgeInteractionRecord',
      recommendedAction: signal.recommendedAction,
      signalType: signal.signalType,
    },
  });
}

export function createProjectHandoffOutboxItem(
  projectPackage: ProjectInitiationPackage,
  targetSystem: ProjectManagementTargetSystem,
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  return createOutboxItem({
    idSuffix: `${projectPackage.packageId}-${targetSystem}`,
    kind: 'project_handoff',
    sourceId: projectPackage.packageId,
    sourceType: 'ProjectInitiationPackage',
    targetSystem: 'project-management-system',
    summary: `交接立项包到项目管理系统：${projectPackage.summary.title}`,
    idempotencyKey: `project_handoff:${projectPackage.packageId}:${targetSystem}`,
    now,
    payload: {
      packageId: projectPackage.packageId,
      ideaId: projectPackage.ideaId,
      targetSystem,
      projectType: projectPackage.projectType,
      readinessScore: projectPackage.summary.readinessScore,
      successMetrics: projectPackage.successMetrics,
    },
  });
}

export function createAgentRunOutboxItem(
  workOrder: ProductionWorkOrder,
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  return createOutboxItem({
    idSuffix: workOrder.id,
    kind: 'agent_run',
    sourceId: workOrder.id,
    sourceType: 'ProductionWorkOrder',
    targetSystem: 'agent-runtime',
    summary: `排队执行生产工单：${workOrder.title}`,
    idempotencyKey: `agent_run:${workOrder.id}`,
    now,
    payload: {
      workOrderId: workOrder.id,
      taskId: workOrder.taskId,
      workstreamName: workOrder.workstreamName,
      agentRole: workOrder.agentRole,
      autonomyLevel: workOrder.autonomyLevel,
      requiresHumanApproval: workOrder.requiresHumanApproval,
      expectedArtifactIds: workOrder.expectedArtifacts.map((artifact) => artifact.id),
    },
  });
}

export function createResearchPlaybookTaskAgentRunOutboxItem(
  action: ActionItem,
  task: ResearchPlaybookTask,
  now = new Date(0).toISOString(),
): WorkflowOutboxItem {
  return createOutboxItem({
    idSuffix: `${action.id}-${task.id}`,
    kind: 'agent_run',
    sourceId: action.id,
    sourceType: 'ActionItem',
    targetSystem: 'agent-runtime',
    summary: `排队执行 Playbook 调研任务：${task.title}`,
    idempotencyKey: `agent_run:research_playbook_task:${action.id}:${task.id}`,
    now,
    payload: {
      actionId: action.id,
      actionTitle: action.title,
      agentRole: task.ownerRole,
      acceptanceCriteria: task.acceptanceCriteria,
      channelId: action.origin?.channelId,
      dossierId: action.origin?.dossierId,
      ideaId: action.origin?.ideaId,
      outputRefs: task.outputRefs,
      playbookId: task.playbookId,
      priority: task.priority,
      requiresHumanApproval: task.requiresHumanApproval,
      researchTaskId: task.id,
      riskLevel: task.riskLevel,
      skillId: task.skillId,
      skillName: task.skillName,
      sourceRefs: action.origin?.sourceRefs ?? task.inputRefs,
      sourceRoutes: task.sourceRoutes,
    },
  });
}

export function enqueueWorkflowOutboxItems(
  currentItems: WorkflowOutboxItem[],
  newItems: WorkflowOutboxItem[],
): WorkflowOutboxItem[] {
  return newItems.reduce((items, item) => {
    const idempotency = checkWorkflowOutboxIdempotency(items, item);

    if (idempotency.canEnqueue) {
      return [item, ...items];
    }

    return items.map((currentItem) =>
      currentItem.idempotencyKey === item.idempotencyKey
        ? {
            ...item,
            id: currentItem.id,
            status: currentItem.status,
            attempts: currentItem.attempts,
            createdAt: currentItem.createdAt,
            updatedAt: item.updatedAt,
            nextAttemptAt: currentItem.nextAttemptAt,
            completedAt: currentItem.completedAt,
            deadLetteredAt: currentItem.deadLetteredAt,
            lastErrorMessage: currentItem.lastErrorMessage,
            blockedReason: currentItem.blockedReason,
          }
        : currentItem,
    );
  }, currentItems);
}

export interface WorkflowOutboxIdempotencyCheck {
  canEnqueue: boolean;
  reason:
    | 'new_intent'
    | 'duplicate_in_queue'
    | 'already_running'
    | 'already_succeeded'
    | 'already_failed'
    | 'already_blocked'
    | 'already_dead_letter';
  existingItemId?: string;
  existingStatus?: WorkflowOutboxStatus;
}

export function checkWorkflowOutboxIdempotency(
  currentItems: WorkflowOutboxItem[],
  item: Pick<WorkflowOutboxItem, 'idempotencyKey'>,
): WorkflowOutboxIdempotencyCheck {
  const existing = currentItems.find((currentItem) => currentItem.idempotencyKey === item.idempotencyKey);

  if (!existing) {
    return { canEnqueue: true, reason: 'new_intent' };
  }

  const reasonByStatus: Record<WorkflowOutboxStatus, WorkflowOutboxIdempotencyCheck['reason']> = {
    queued: 'duplicate_in_queue',
    running: 'already_running',
    succeeded: 'already_succeeded',
    failed: 'already_failed',
    blocked: 'already_blocked',
    dead_letter: 'already_dead_letter',
  };

  return {
    canEnqueue: false,
    reason: reasonByStatus[existing.status],
    existingItemId: existing.id,
    existingStatus: existing.status,
  };
}

export function isWorkflowOutboxItemRetryable(item: WorkflowOutboxItem): boolean {
  return (item.status === 'failed' || item.status === 'blocked') && item.attempts < item.maxAttempts;
}

export function transitionWorkflowOutboxItem(
  item: WorkflowOutboxItem,
  transition: WorkflowOutboxTransition,
  now = new Date(0).toISOString(),
  errorMessage?: string,
  reasonCode?: WorkflowOutboxBlockedReasonCode,
): WorkflowOutboxItem {
  if (transition === 'start' && item.status === 'queued') {
    return { ...item, status: 'running', updatedAt: now, nextAttemptAt: undefined };
  }

  if (transition === 'succeed' && (item.status === 'running' || item.status === 'queued')) {
    return {
      ...item,
      status: 'succeeded',
      updatedAt: now,
      nextAttemptAt: undefined,
      completedAt: now,
      deadLetteredAt: undefined,
      lastErrorMessage: undefined,
      blockedReason: undefined,
    };
  }

  if (transition === 'fail' && (item.status === 'running' || item.status === 'queued')) {
    const attempts = item.attempts + 1;
    const exhausted = attempts >= item.maxAttempts;

    return {
      ...item,
      status: exhausted ? 'dead_letter' : 'failed',
      attempts,
      updatedAt: now,
      nextAttemptAt: exhausted ? undefined : addSeconds(now, retryDelaySeconds),
      completedAt: exhausted ? now : undefined,
      deadLetteredAt: exhausted ? now : undefined,
      lastErrorMessage: errorMessage,
      blockedReason: exhausted
        ? buildBlockedReason(errorMessage ?? 'max attempts exceeded', 'max_attempts_exceeded')
        : undefined,
    };
  }

  if (transition === 'block') {
    return {
      ...item,
      status: 'blocked',
      updatedAt: now,
      nextAttemptAt: undefined,
      lastErrorMessage: errorMessage,
      blockedReason: buildBlockedReason(errorMessage, reasonCode),
    };
  }

  if (transition === 'retry' && item.status === 'dead_letter') {
    return {
      ...item,
      status: 'queued',
      attempts: 0,
      updatedAt: now,
      nextAttemptAt: now,
      completedAt: undefined,
      deadLetteredAt: undefined,
      lastErrorMessage: undefined,
      blockedReason: undefined,
      previousStatus: item.status,
      replayCount: (item.replayCount ?? 0) + 1,
      replayReason: errorMessage ?? 'manual dead-letter replay',
      replayedAt: now,
    };
  }

  if (transition === 'retry' && isWorkflowOutboxItemRetryable(item)) {
    return {
      ...item,
      status: 'queued',
      updatedAt: now,
      nextAttemptAt: undefined,
      lastErrorMessage: undefined,
      blockedReason: undefined,
    };
  }

  return item;
}

export function summarizeWorkflowOutboxItems(items: WorkflowOutboxItem[]): WorkflowOutboxSummary {
  return items.reduce<WorkflowOutboxSummary>(
    (summary, item) => ({
      total: summary.total + 1,
      queued: summary.queued + (item.status === 'queued' ? 1 : 0),
      running: summary.running + (item.status === 'running' ? 1 : 0),
      succeeded: summary.succeeded + (item.status === 'succeeded' ? 1 : 0),
      failed: summary.failed + (item.status === 'failed' ? 1 : 0),
      blocked: summary.blocked + (item.status === 'blocked' ? 1 : 0),
      deadLetter: summary.deadLetter + (item.status === 'dead_letter' ? 1 : 0),
      retryable: summary.retryable + (isWorkflowOutboxItemRetryable(item) ? 1 : 0),
    }),
    {
      total: 0,
      queued: 0,
      running: 0,
      succeeded: 0,
      failed: 0,
      blocked: 0,
      deadLetter: 0,
      retryable: 0,
    },
  );
}

export function runWorkflowOutboxWorkerBatch(
  items: WorkflowOutboxItem[],
  options: {
    defaultOutcome?: WorkflowOutboxWorkerOutcome;
    outcomesByIdempotencyKey?: Record<string, WorkflowOutboxWorkerOutcome>;
    now?: string;
    triggeredBy?: string;
  } = {},
): WorkflowOutboxWorkerBatchResult {
  const now = options.now ?? new Date(0).toISOString();
  const runId = runIdFromTimestamp(now);
  const actor = options.triggeredBy ?? 'operator';
  const defaultOutcome = options.defaultOutcome ?? 'success';
  const itemResults: WorkflowOutboxWorkerItemResult[] = [];
  const auditTrail: WorkflowOutboxWorkerAuditEntry[] = [];
  const processedIdempotencyKeys = new Set<string>();
  const claimedCount = items.filter((item) => item.status === 'queued').length;
  const queueDepthAtStart = items.filter((item) => item.status !== 'succeeded' && item.status !== 'dead_letter').length;
  const appendAudit = (
    eventType: WorkflowOutboxWorkerAuditEventType,
    message: string,
    item?: WorkflowOutboxItem,
  ) => {
    auditTrail.push({
      id: `${runId}-audit-${auditTrail.length + 1}`,
      runId,
      eventType,
      actor,
      createdAt: now,
      outboxItemId: item?.id,
      idempotencyKey: item?.idempotencyKey,
      message,
    });
  };

  appendAudit('batch_started', 'workflow outbox worker batch started');

  const nextItems = items.map((item) => {
    if (item.status !== 'queued') {
      return item;
    }

    if (processedIdempotencyKeys.has(item.idempotencyKey)) {
      const message = 'duplicate idempotency key already processed in this batch';
      itemResults.push({
        outboxItemId: item.id,
        idempotencyKey: item.idempotencyKey,
        kind: item.kind,
        sourceType: item.sourceType,
        status: 'blocked',
        errorMessage: message,
        reasonCode: 'duplicate_idempotency_key',
      });
      appendAudit('item_blocked', message, item);
      return transitionWorkflowOutboxItem(item, 'block', now, message, 'duplicate_idempotency_key');
    }

    processedIdempotencyKeys.add(item.idempotencyKey);
    const running = transitionWorkflowOutboxItem(item, 'start', now);
    const outcome = options.outcomesByIdempotencyKey?.[item.idempotencyKey] ?? defaultOutcome;

    if (outcome === 'fail') {
      itemResults.push({
        outboxItemId: item.id,
        idempotencyKey: item.idempotencyKey,
        kind: item.kind,
        sourceType: item.sourceType,
        status: 'failed',
        errorMessage: 'worker execution failed',
      });
      appendAudit('item_failed', 'worker execution failed', item);
      return transitionWorkflowOutboxItem(running, 'fail', now, 'worker execution failed');
    }

    if (outcome === 'block') {
      const errorMessage = 'worker blocked by policy';
      itemResults.push({
        outboxItemId: item.id,
        idempotencyKey: item.idempotencyKey,
        kind: item.kind,
        sourceType: item.sourceType,
        status: 'blocked',
        errorMessage,
        reasonCode: 'policy_block',
      });
      appendAudit('item_blocked', errorMessage, item);
      return transitionWorkflowOutboxItem(running, 'block', now, errorMessage, 'policy_block');
    }

    itemResults.push({
      outboxItemId: item.id,
      idempotencyKey: item.idempotencyKey,
      kind: item.kind,
      sourceType: item.sourceType,
      status: 'succeeded',
    });
    appendAudit('item_succeeded', 'worker execution succeeded', item);
    return transitionWorkflowOutboxItem(running, 'succeed', now);
  });
  const succeededCount = itemResults.filter((item) => item.status === 'succeeded').length;
  const failedCount = itemResults.filter((item) => item.status === 'failed').length;
  const blockedCount = itemResults.filter((item) => item.status === 'blocked').length;
  const processedItemIds = new Set(itemResults.map((item) => item.outboxItemId));
  const processedItems = nextItems.filter((item) => processedItemIds.has(item.id));
  const deadLetterCount = processedItems.filter((item) => item.status === 'dead_letter').length;
  const retryScheduledCount = processedItems.filter(
    (item) => item.status === 'failed' && typeof item.nextAttemptAt === 'string',
  ).length;
  const queueDepthAtEnd = nextItems.filter((item) => item.status !== 'succeeded' && item.status !== 'dead_letter').length;
  const status: WorkflowOutboxWorkerRunStatus =
    itemResults.length === 0
      ? 'idle'
      : failedCount > 0
        ? 'completed_with_errors'
        : blockedCount > 0
          ? 'blocked'
          : 'completed';
  appendAudit('batch_completed', `workflow outbox worker batch completed with ${itemResults.length} processed items`);
  const run: WorkflowOutboxWorkerRun = {
    id: runId,
    status,
    triggeredBy: actor,
    startedAt: now,
    completedAt: now,
    claimedCount,
    queueDepthAtStart,
    queueDepthAtEnd,
    processedCount: itemResults.length,
    succeededCount,
    failedCount,
    blockedCount,
    deadLetterCount,
    retryScheduledCount,
    itemResults,
    auditTrail,
  };

  return {
    items: nextItems,
    processedCount: itemResults.length,
    summary: summarizeWorkflowOutboxItems(nextItems),
    run,
  };
}
