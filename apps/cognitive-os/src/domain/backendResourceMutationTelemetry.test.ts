import { describe, expect, it } from 'vitest';
import {
  createBackendResourceMutationFailureAuditEvent,
  summarizeBackendResourceMutationError,
} from './backendResourceMutationTelemetry';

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
});
