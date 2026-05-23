import { describe, expect, it } from 'vitest';
import {
  createBackendResourceMutationFailureAuditEvent,
  summarizeBackendResourceMutationError,
} from './backendResourceMutationTelemetry';
import {
  BackendResourceMutationBatchError,
  type BackendResourceMutationBatchReceipt,
} from './backendResourceMutations';

describe('backend resource mutation telemetry', () => {
  it('creates a deterministic audit event for backend resource mutation failures', () => {
    const event = createBackendResourceMutationFailureAuditEvent({
      actor: 'Cognitive OS Client',
      createdAt: '2026-05-21T12:00:00.000Z',
      error: new Error('HTTP 503'),
      mutationId: 'mutation-create-channel-sales',
      operation: '创建频道',
      resourceId: 'channel-sales',
      resourceTable: 'channels',
    });

    expect(event).toEqual({
      id: 'audit-backend-resource-failed-mutation-create-channel-sales',
      action: 'backend_resource.mutation_failed',
      actor: 'Cognitive OS Client',
      targetId: 'mutation-create-channel-sales',
      targetType: 'BackendResourceMutation',
      summary: '后端资源写入失败：创建频道（channels:channel-sales）- HTTP 503',
      createdAt: '2026-05-21T12:00:00.000Z',
    });
  });

  it('extracts useful messages and falls back safely for unknown thrown values', () => {
    expect(summarizeBackendResourceMutationError(new Error('network timeout'))).toBe('network timeout');
    expect(summarizeBackendResourceMutationError('plain failure')).toBe('plain failure');
    expect(summarizeBackendResourceMutationError({ code: 'E_BACKEND' })).toBe('未知错误');
  });

  it('summarizes backend resource batch receipts for faster operations triage', () => {
    const receipt: BackendResourceMutationBatchReceipt = {
      id: 'resource-batch-channel-creation-channel-growth',
      idempotencyKey: 'resource-batch:channel-creation:channel-growth',
      operation: '创建频道资源包',
      status: 'partial',
      startedAt: '2026-05-21T12:10:00.000Z',
      completedAt: '2026-05-21T12:10:00.000Z',
      succeededCount: 1,
      failedCount: 1,
      skippedCount: 1,
      steps: [
        {
          id: 'upsert-channel',
          operation: 'upsert',
          resourceId: 'channel-growth',
          tableName: 'channels',
          status: 'succeeded',
          completedAt: '2026-05-21T12:10:00.000Z',
        },
        {
          id: 'upsert-member',
          operation: 'upsert',
          resourceId: 'member-growth-admin',
          tableName: 'channel_members',
          status: 'failed',
          completedAt: '2026-05-21T12:10:00.000Z',
          errorMessage: 'HTTP 409',
        },
        {
          id: 'upsert-message',
          operation: 'upsert',
          resourceId: 'message-growth-created',
          tableName: 'channel_messages',
          status: 'skipped',
          completedAt: '2026-05-21T12:10:00.000Z',
        },
      ],
    };

    expect(summarizeBackendResourceMutationError(new BackendResourceMutationBatchError(receipt))).toBe(
      '批次 partial：成功 1，失败 1，跳过 1；首个失败步骤 upsert-member（channel_members:member-growth-admin）- HTTP 409',
    );
  });
});
