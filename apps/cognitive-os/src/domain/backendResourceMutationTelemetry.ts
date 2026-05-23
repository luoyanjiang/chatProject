import { BackendResourceMutationBatchError } from './backendResourceMutations';
import type { AuditEvent } from './types';

export interface BackendResourceMutationFailureInput {
  actor?: string;
  createdAt: string;
  error: unknown;
  mutationId?: string;
  operation: string;
  resourceId?: string;
  resourceTable: string;
}

const fallbackErrorMessage = '未知错误';

const sanitizeIdPart = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'unknown';

const summarizeBackendResourceMutationBatchError = (error: BackendResourceMutationBatchError) => {
  const { receipt } = error;
  const firstFailedStep = receipt.steps.find((step) => step.status === 'failed');
  const failedStepLabel = firstFailedStep
    ? `；首个失败步骤 ${firstFailedStep.id}（${firstFailedStep.tableName}:${firstFailedStep.resourceId ?? 'unknown'}）- ${
        firstFailedStep.errorMessage ?? fallbackErrorMessage
      }`
    : '';

  return `批次 ${receipt.status}：成功 ${receipt.succeededCount}，失败 ${receipt.failedCount}，跳过 ${receipt.skippedCount}${failedStepLabel}`;
};

export function summarizeBackendResourceMutationError(error: unknown): string {
  if (error instanceof BackendResourceMutationBatchError) {
    return summarizeBackendResourceMutationBatchError(error);
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }

  return fallbackErrorMessage;
}

export function createBackendResourceMutationFailureAuditEvent({
  actor = 'Cognitive OS Client',
  createdAt,
  error,
  mutationId,
  operation,
  resourceId,
  resourceTable,
}: BackendResourceMutationFailureInput): AuditEvent {
  const targetId =
    mutationId ??
    [
      'backend-resource-mutation',
      resourceTable,
      resourceId ?? operation,
      createdAt,
    ]
      .map(sanitizeIdPart)
      .join('-');
  const resourceLabel = resourceId ? `${resourceTable}:${resourceId}` : resourceTable;
  const reason = summarizeBackendResourceMutationError(error);

  return {
    id: `audit-backend-resource-failed-${sanitizeIdPart(targetId)}`,
    action: 'backend_resource.mutation_failed',
    actor,
    targetId,
    targetType: 'BackendResourceMutation',
    summary: `后端资源写入失败：${operation}（${resourceLabel}）- ${reason}`,
    createdAt,
  };
}
