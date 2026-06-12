import type { AuditEvent } from './types';
import type { WorkflowOutboxItem } from './workflowOutbox';
import type {
  WorkerOperationsApprovalHistoryEntry,
  WorkerOperationsApprovalRequest,
  WorkerOperationsGovernanceSummary,
} from './workerOperations';

const highRiskAuditActions = new Set<AuditEvent['action']>([
  'action.approved',
  'project.approved',
  'handoff.sent',
  'backend_resource.mutation_failed',
  'connector.accepted',
  'governance.approval_approved',
  'governance.approval_rejected',
  'work_order.started',
  'learning.synced',
  'agent.evolution_signal.sent',
  'personal_agent.external_receipt_received',
]);

export const buildGovernanceSummary = (
  workflowOutboxItems: WorkflowOutboxItem[],
  auditEvents: AuditEvent[],
): WorkerOperationsGovernanceSummary => ({
  approvalRequiredCount: workflowOutboxItems.filter(
    (item) => item.kind === 'human_approval' && item.status !== 'succeeded',
  ).length,
  auditTraceCount: auditEvents.length,
  protectedResources: ['channel_members', 'actions', 'knowledge_candidates', 'workflow_outbox_items', 'audit_events'],
  recentAuditTraces: auditEvents.slice(0, 6).map((event) => ({
    id: event.id,
    action: event.action,
    actor: event.actor,
    channelId: event.channelId,
    metadata: event.metadata,
    permissionScope: event.permissionScope,
    result: event.result,
    sessionId: event.sessionId,
    sourceRefs: event.sourceRefs,
    targetId: event.targetId,
    targetLabel: `${event.targetType}:${event.targetId}`,
    targetType: event.targetType,
    summary: event.summary,
    createdAt: event.createdAt,
    timestamp: event.timestamp ?? event.createdAt,
    relatedRisk: highRiskAuditActions.has(event.action) ? 'high' : 'normal',
  })),
});

const payloadText = (payload: Record<string, unknown>, key: string, fallback: string) =>
  typeof payload[key] === 'string' ? payload[key] : fallback;

const payloadOptionalText = (payload: Record<string, unknown>, key: string) =>
  typeof payload[key] === 'string' ? payload[key] : undefined;

const buildApprovalBase = (item: WorkflowOutboxItem): WorkerOperationsApprovalRequest => ({
  id: item.id,
  channelId: payloadOptionalText(item.payload, 'channelId'),
  createdAt: item.createdAt,
  operation: payloadText(item.payload, 'operation', payloadText(item.payload, 'decision', item.kind)),
  requestedBy: payloadText(item.payload, 'actor', payloadText(item.payload, 'approver', 'unknown')),
  requestedActionLabel: payloadText(item.payload, 'requestedActionLabel', item.summary),
  requiredRole: payloadText(item.payload, 'requiredRole', 'approval_operator'),
  sourceType: item.sourceType,
  status: item.status,
  summary: item.summary,
  targetId: payloadOptionalText(item.payload, 'targetId'),
  targetType: payloadOptionalText(item.payload, 'targetType'),
  reason: payloadText(item.payload, 'reason', item.blockedReason?.message ?? item.lastErrorMessage ?? ''),
});

export const buildApprovalQueue = (workflowOutboxItems: WorkflowOutboxItem[]): WorkerOperationsApprovalRequest[] =>
  workflowOutboxItems
    .filter((item) => item.kind === 'human_approval' && item.status !== 'succeeded')
    .map(buildApprovalBase)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, 8);

export const buildApprovalHistory = (workflowOutboxItems: WorkflowOutboxItem[]): WorkerOperationsApprovalHistoryEntry[] =>
  workflowOutboxItems
    .filter((item) => {
      const decision = payloadOptionalText(item.payload, 'approvalDecision');
      return item.kind === 'human_approval' && item.status === 'succeeded' && (decision === 'approved' || decision === 'rejected');
    })
    .map((item) => {
      const decision: WorkerOperationsApprovalHistoryEntry['decision'] =
        payloadText(item.payload, 'approvalDecision', 'approved') === 'rejected' ? 'rejected' : 'approved';

      return {
        ...buildApprovalBase(item),
        decision,
        reviewedAt: payloadText(item.payload, 'reviewedAt', item.completedAt ?? item.updatedAt),
        reviewedBy: payloadText(item.payload, 'reviewedBy', 'unknown'),
        reviewedById: payloadOptionalText(item.payload, 'reviewedById'),
        rejectionReason: payloadOptionalText(item.payload, 'rejectionReason'),
      };
    })
    .sort((left, right) => right.reviewedAt.localeCompare(left.reviewedAt))
    .slice(0, 8);
