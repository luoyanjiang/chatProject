import type { BackendResourceMutationBatchReceipt } from '../domain/backendResourceMutations';

export interface BackendResourceMutationRunOptions {
  operation: string;
  resourceId?: string;
  resourceTable: string;
}

export const getRecordText = (record: Record<string, unknown>, key: string) =>
  typeof record[key] === 'string' ? record[key] : undefined;

export const isBackendResourceMutationBatchReceipt = (
  value: unknown,
): value is BackendResourceMutationBatchReceipt => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.idempotencyKey === 'string' &&
    typeof record.operation === 'string' &&
    typeof record.status === 'string' &&
    Array.isArray(record.steps)
  );
};
