import type {
  WorkflowFailureRemediation,
  WorkflowReliabilityRecord,
  WorkflowReliabilityRecordKind,
  WorkflowReliabilityRecordStatus,
} from '../src/domain/types';

const compactWorkflowReliabilityId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

export function buildWorkflowReliabilityRecord({
  createdAt,
  idempotencyKey,
  kind,
  sourceRefs,
  status,
  updatedAt = createdAt,
  workflowDraftId,
  workflowRunId,
  workspaceId,
}: {
  createdAt: string;
  idempotencyKey: string;
  kind: WorkflowReliabilityRecordKind;
  sourceRefs: string[];
  status: WorkflowReliabilityRecordStatus;
  updatedAt?: string;
  workflowDraftId?: string;
  workflowRunId?: string;
  workspaceId: string;
}): WorkflowReliabilityRecord {
  return {
    id: `workflow-reliability-${compactWorkflowReliabilityId(idempotencyKey)}`,
    idempotencyKey,
    kind,
    sourceRefs: Array.from(new Set(sourceRefs.map((sourceRef) => sourceRef.trim()).filter(Boolean))),
    status,
    ...(workflowDraftId ? { workflowDraftId } : {}),
    ...(workflowRunId ? { workflowRunId } : {}),
    workspaceId,
    createdAt,
    updatedAt,
  };
}

export function upsertWorkflowReliabilityRecord(
  records: WorkflowReliabilityRecord[],
  record: WorkflowReliabilityRecord,
): WorkflowReliabilityRecord[] {
  const existing = records.find((candidate) => candidate.idempotencyKey === record.idempotencyKey);
  const nextRecord = existing
    ? {
        ...record,
        createdAt: existing.createdAt,
      }
    : record;

  return [nextRecord, ...records.filter((candidate) => candidate.idempotencyKey !== record.idempotencyKey)];
}

export function buildWorkflowFailureRemediation({
  failureReason,
  remediationAction,
  retryAvailable,
  sourceRefs,
  workflowDraftId,
  workflowRunId,
}: WorkflowFailureRemediation): WorkflowFailureRemediation {
  return {
    failureReason,
    remediationAction,
    retryAvailable,
    sourceRefs,
    ...(workflowDraftId ? { workflowDraftId } : {}),
    ...(workflowRunId ? { workflowRunId } : {}),
  };
}
