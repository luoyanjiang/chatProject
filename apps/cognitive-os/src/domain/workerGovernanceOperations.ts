import type { AuditEvent } from './types';
import type { WorkflowOutboxItem } from './workflowOutbox';
import type {
  WorkerOperationsApprovalHistoryEntry,
  WorkerOperationsApprovalRequest,
  WorkerOperationsGovernanceSummary,
  WorkerOperationsSearchAnswerTraceEntry,
  WorkerOperationsSearchAnswerTraceSummary,
  WorkerOperationsWorkArtifactGovernanceFinding,
  WorkerOperationsWorkArtifactGovernanceSummary,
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

const governanceDiscoveryAction: AuditEvent['action'] = 'channel_artifact.governance_discovery_recorded';

const metadataText = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  return typeof value === 'string' ? value : undefined;
};

const metadataNumber = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
};

const metadataBoolean = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  return value === true || value === 'true';
};

const metadataStringArray = (metadata: Record<string, unknown> | undefined, key: string) => {
  const value = metadata?.[key];

  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
};

const uniqueStrings = (values: string[]) => Array.from(new Set(values));

const governanceDiscoveryHook = (value: string | undefined): WorkerOperationsWorkArtifactGovernanceFinding['hook'] =>
  value === 'dlp' ? 'dlp' : 'discovery';

const governanceDiscoverySeverity = (
  value: string | undefined,
): WorkerOperationsWorkArtifactGovernanceFinding['severity'] =>
  value === 'restricted' || value === 'review' ? value : 'info';

const governanceDiscoveryRecommendedAction = (
  value: string | undefined,
): WorkerOperationsWorkArtifactGovernanceFinding['recommendedAction'] =>
  value === 'preserve_evidence' || value === 'restrict_export' || value === 'review_before_share'
    ? value
    : 'unknown';

const governanceDiscoveryArtifactType = (
  value: string | undefined,
): WorkerOperationsWorkArtifactGovernanceFinding['artifactType'] =>
  value === 'canvas_block' || value === 'list_item' ? value : 'unknown';

const governanceDiscoveryRetentionCategory = (
  value: string | undefined,
): WorkerOperationsWorkArtifactGovernanceFinding['retentionCategory'] =>
  value === 'evidence' || value === 'regulated' ? value : 'standard';

const governanceDiscoveryExportEligibility = (
  value: string | undefined,
): WorkerOperationsWorkArtifactGovernanceFinding['exportEligibility'] =>
  value === 'blocked' || value === 'review_required' ? value : 'eligible';

const governanceDiscoveryAuditEvents = (auditEvents: AuditEvent[]) =>
  auditEvents
    .filter((event) => event.action === governanceDiscoveryAction)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

const buildWorkArtifactGovernanceFinding = (
  event: AuditEvent,
): WorkerOperationsWorkArtifactGovernanceFinding => {
  const severity = governanceDiscoverySeverity(metadataText(event.metadata, 'severity'));

  return {
    id: event.id,
    actor: event.actor,
    artifactType: governanceDiscoveryArtifactType(metadataText(event.metadata, 'artifactType')),
    channelId: event.channelId,
    createdAt: event.createdAt,
    evidencePreview: metadataText(event.metadata, 'evidencePreview'),
    exportEligibility: governanceDiscoveryExportEligibility(metadataText(event.metadata, 'exportEligibility')),
    hook: governanceDiscoveryHook(metadataText(event.metadata, 'hook')),
    legalHoldRecommended: metadataBoolean(event.metadata, 'legalHoldRecommended'),
    policyId: metadataText(event.metadata, 'policyId') ?? 'unknown',
    recommendedAction: governanceDiscoveryRecommendedAction(metadataText(event.metadata, 'recommendedAction')),
    retentionCategory: governanceDiscoveryRetentionCategory(metadataText(event.metadata, 'retentionCategory')),
    severity,
    sourceRefs: event.sourceRefs,
    summary: event.summary,
    targetId: event.targetId,
    targetType: event.targetType,
  };
};

export const buildWorkArtifactGovernanceSummary = (
  auditEvents: AuditEvent[],
): WorkerOperationsWorkArtifactGovernanceSummary => {
  const findings = governanceDiscoveryAuditEvents(auditEvents).map(buildWorkArtifactGovernanceFinding);

  return {
    byHook: {
      discovery: findings.filter((finding) => finding.hook === 'discovery').length,
      dlp: findings.filter((finding) => finding.hook === 'dlp').length,
    },
    bySeverity: {
      info: findings.filter((finding) => finding.severity === 'info').length,
      restricted: findings.filter((finding) => finding.severity === 'restricted').length,
      review: findings.filter((finding) => finding.severity === 'review').length,
    },
    byExportEligibility: {
      blocked: findings.filter((finding) => finding.exportEligibility === 'blocked').length,
      eligible: findings.filter((finding) => finding.exportEligibility === 'eligible').length,
      review_required: findings.filter((finding) => finding.exportEligibility === 'review_required').length,
    },
    byRecommendedAction: {
      preserve_evidence: findings.filter((finding) => finding.recommendedAction === 'preserve_evidence').length,
      restrict_export: findings.filter((finding) => finding.recommendedAction === 'restrict_export').length,
      review_before_share: findings.filter((finding) => finding.recommendedAction === 'review_before_share').length,
      unknown: findings.filter((finding) => finding.recommendedAction === 'unknown').length,
    },
    byRetentionCategory: {
      evidence: findings.filter((finding) => finding.retentionCategory === 'evidence').length,
      regulated: findings.filter((finding) => finding.retentionCategory === 'regulated').length,
      standard: findings.filter((finding) => finding.retentionCategory === 'standard').length,
    },
    legalHoldRecommendedCount: findings.filter((finding) => finding.legalHoldRecommended).length,
    operatorAttentionCount: findings.filter(
      (finding) => finding.severity === 'restricted' || finding.severity === 'review',
    ).length,
    recentFindings: findings.slice(0, 6),
    total: findings.length,
  };
};

const searchAnswerAuditAction: AuditEvent['action'] = 'search.answer_generated';

const searchAnswerAuditEvents = (auditEvents: AuditEvent[]) =>
  auditEvents
    .filter((event) => event.action === searchAnswerAuditAction)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

const queryFromSearchAnswerEvent = (event: AuditEvent) =>
  metadataText(event.metadata, 'query') ??
  event.sourceRefs?.find((sourceRef) => sourceRef.startsWith('search-query:'))?.slice('search-query:'.length) ??
  event.targetId;

const buildSearchAnswerTraceEntry = (event: AuditEvent): WorkerOperationsSearchAnswerTraceEntry => ({
  id: event.id,
  actor: event.actor,
  createdAt: event.createdAt,
  filteredCandidateCount: metadataNumber(event.metadata, 'filteredCandidateCount'),
  filteredPermissionScope: metadataStringArray(event.metadata, 'filteredPermissionScope'),
  permissionTraceAvailable: metadataBoolean(event.metadata, 'permissionTraceAvailable'),
  query: queryFromSearchAnswerEvent(event),
  selectedCitationCount: metadataNumber(event.metadata, 'selectedCitationCount'),
  sourceRefs: event.sourceRefs,
  summary: event.summary,
  targetId: event.targetId,
  visibleCandidateCount: metadataNumber(event.metadata, 'visibleCandidateCount'),
  visiblePermissionScope: metadataStringArray(event.metadata, 'visiblePermissionScope'),
});

export const buildSearchAnswerTraceSummary = (
  auditEvents: AuditEvent[],
): WorkerOperationsSearchAnswerTraceSummary => {
  const entries = searchAnswerAuditEvents(auditEvents).map(buildSearchAnswerTraceEntry);

  return {
    filteredCandidateCount: entries.reduce((total, entry) => total + entry.filteredCandidateCount, 0),
    filteredPermissionScope: uniqueStrings(entries.flatMap((entry) => entry.filteredPermissionScope)),
    permissionTraceAvailableCount: entries.filter((entry) => entry.permissionTraceAvailable).length,
    recentAnswers: entries.slice(0, 6),
    selectedCitationCount: entries.reduce((total, entry) => total + entry.selectedCitationCount, 0),
    total: entries.length,
    visibleCandidateCount: entries.reduce((total, entry) => total + entry.visibleCandidateCount, 0),
  };
};

const auditTraceRisk = (event: AuditEvent): 'normal' | 'high' => {
  if (highRiskAuditActions.has(event.action)) {
    return 'high';
  }

  if (
    event.action === governanceDiscoveryAction &&
    ['restricted', 'review'].includes(metadataText(event.metadata, 'severity') ?? '')
  ) {
    return 'high';
  }

  if (event.action === searchAnswerAuditAction && metadataNumber(event.metadata, 'filteredCandidateCount') > 0) {
    return 'high';
  }

  return 'normal';
};

export const buildGovernanceSummary = (
  workflowOutboxItems: WorkflowOutboxItem[],
  auditEvents: AuditEvent[],
): WorkerOperationsGovernanceSummary => ({
  approvalRequiredCount: workflowOutboxItems.filter(
    (item) => item.kind === 'human_approval' && item.status !== 'succeeded',
  ).length,
  auditTraceCount: auditEvents.length,
  protectedResources: [
    'channel_members',
    'actions',
    'knowledge_candidates',
    'workflow_outbox_items',
    'audit_events',
    'channel_canvas_blocks',
    'channel_list_items',
  ],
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
    relatedRisk: auditTraceRisk(event),
  })),
  searchAnswerTrace: buildSearchAnswerTraceSummary(auditEvents),
  workArtifactDiscovery: buildWorkArtifactGovernanceSummary(auditEvents),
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
