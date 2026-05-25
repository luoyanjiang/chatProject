import { describe, expect, it } from 'vitest';
import type { WorkflowOutboxItem } from '../src/domain/workflowOutbox';
import { runPostgresWorkflowOutboxWorkerBatch } from './postgresWorkflowOutboxWorker';
import type { PostgresQueryClient } from './postgresResourceRepository';

class RecordingPostgresClient implements PostgresQueryClient {
  calls: Array<{ sql: string; params: unknown[] }> = [];
  rows: unknown[][] = [];

  async query<Row = unknown>(sql: string, params: unknown[] = []) {
    this.calls.push({ sql, params });

    return {
      rows: (this.rows.shift() ?? []) as Row[],
    };
  }
}

const buildOutboxItem = (id: string, status: WorkflowOutboxItem['status'] = 'queued'): WorkflowOutboxItem => ({
  id,
  kind: 'knowledge_sync',
  sourceId: `source-${id}`,
  sourceType: 'ChannelKnowledgePacket',
  targetSystem: 'external-knowledge-base',
  status,
  summary: `同步 ${id}`,
  payload: {},
  idempotencyKey: `knowledge-sync:${id}`,
  attempts: 0,
  maxAttempts: 3,
  createdAt: '2026-05-25T13:00:00.000Z',
  updatedAt: '2026-05-25T13:00:00.000Z',
});

describe('Postgres workflow outbox worker', () => {
  it('claims due rows, persists successes, and stores failures through retry scheduling', async () => {
    const now = '2026-05-25T13:05:00.000Z';
    const successClaim = {
      ...buildOutboxItem('outbox-success', 'running'),
      claimedAt: now,
      claimedBy: 'worker-pg',
    };
    const failureClaim = {
      ...buildOutboxItem('outbox-failure', 'running'),
      claimedAt: now,
      claimedBy: 'worker-pg',
    };
    const successPersisted = {
      ...successClaim,
      status: 'succeeded' as const,
      completedAt: now,
      updatedAt: now,
    };
    const failurePersisted = {
      ...failureClaim,
      status: 'failed' as const,
      attempts: 1,
      lastErrorMessage: 'worker execution failed',
      nextAttemptAt: '2026-05-25T13:10:00.000Z',
      updatedAt: now,
    };
    const client = new RecordingPostgresClient();
    client.rows.push(
      [{ row_data: successClaim }, { row_data: failureClaim }],
      [{ row_data: successPersisted }],
      [{ row_data: failurePersisted }],
      [],
    );

    const result = await runPostgresWorkflowOutboxWorkerBatch({
      client,
      limit: 10,
      now,
      outcomesByIdempotencyKey: {
        [failureClaim.idempotencyKey]: 'fail',
      },
      tenantId: 'tenant-acme',
      workerId: 'worker-pg',
      workspaceId: 'ws-prod',
    });

    expect(result.processedCount).toBe(2);
    expect(result.run).toMatchObject({
      failedCount: 1,
      id: 'worker-run-2026-05-25T13-05-00-000Z',
      succeededCount: 1,
      triggeredBy: 'worker-pg',
    });
    expect(result.items).toEqual([
      expect.objectContaining({
        id: 'outbox-success',
        status: 'succeeded',
      }),
      expect.objectContaining({
        attempts: 1,
        id: 'outbox-failure',
        nextAttemptAt: '2026-05-25T13:10:00.000Z',
        status: 'failed',
      }),
    ]);
    expect(client.calls[0].sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(client.calls[1].params.slice(0, 4)).toEqual([
      'tenant-acme',
      'ws-prod',
      'workflow_outbox_items',
      'outbox-success',
    ]);
    expect((client.calls[1].params[4] as WorkflowOutboxItem).status).toBe('succeeded');
    expect(client.calls[2].sql).toContain("COALESCE((row_data->>'attempts')::int, 0) + 1");
    expect(client.calls[3].params.slice(0, 4)).toEqual([
      'tenant-acme',
      'ws-prod',
      'workflow_outbox_worker_runs',
      'worker-run-2026-05-25T13-05-00-000Z',
    ]);
    expect((client.calls[3].params[4] as { failedCount: number }).failedCount).toBe(1);
  });
});
