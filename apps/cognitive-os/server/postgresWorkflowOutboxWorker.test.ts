import { describe, expect, it } from 'vitest';
import type { WorkflowOutboxItem } from '../src/domain/workflowOutbox';
import {
  runPostgresWorkflowOutboxWorkerBatch,
  runPostgresWorkflowOutboxWorkerCommand,
} from './postgresWorkflowOutboxWorker';
import type { PostgresQueryClient } from './postgresResourceRepository';

class RecordingPostgresClient implements PostgresQueryClient {
  calls: Array<{ sql: string; params: unknown[] }> = [];
  closed = false;
  rows: unknown[][] = [];

  async query<Row = unknown>(sql: string, params: unknown[] = []) {
    this.calls.push({ sql, params });

    return {
      rows: (this.rows.shift() ?? []) as Row[],
    };
  }

  async end() {
    this.closed = true;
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

const buildAgentHubOutboxItem = (id: string, status: WorkflowOutboxItem['status'] = 'queued'): WorkflowOutboxItem => ({
  id,
  kind: 'agent_run',
  sourceId: `agent-run-${id}`,
  sourceType: 'AgentRuntimeRun',
  targetSystem: 'agenthub',
  status,
  summary: `Queue AgentHub execution ${id}`,
  payload: {
    agentHubRequest: {
      agentId: 'agent-market-analyst',
      channelId: 'channel-sales',
      input: {
        message: 'Run AgentHub from outbox.',
      },
    },
  },
  idempotencyKey: `agenthub-execution:ws-prod:channel-sales:github:${id}:high`,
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
      [{ open_count: '7' }],
      [{ row_data: successClaim }, { row_data: failureClaim }],
      [],
      [],
      [{ row_data: successPersisted }],
      [],
      [{ row_data: failurePersisted }],
      [],
      [{ open_count: '4' }],
      [],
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
      claimedCount: 2,
      deadLetterCount: 0,
      heartbeatAt: now,
      id: 'worker-run-2026-05-25T13-05-00-000Z',
      leaseExpiresAt: '2026-05-25T13:10:00.000Z',
      queueDepthAtEnd: 4,
      queueDepthAtStart: 7,
      retryScheduledCount: 1,
      succeededCount: 1,
      triggeredBy: 'worker-pg',
      workerId: 'worker-pg',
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
    expect(client.calls.some((call) => call.sql.includes('FOR UPDATE SKIP LOCKED'))).toBe(true);
    const successResourceCall = client.calls.find(
      (call) => call.params[2] === 'workflow_outbox_items' && call.params[3] === 'outbox-success',
    );
    expect(successResourceCall?.params.slice(0, 4)).toEqual([
      'tenant-acme',
      'ws-prod',
      'workflow_outbox_items',
      'outbox-success',
    ]);
    expect((successResourceCall?.params[4] as WorkflowOutboxItem).status).toBe('succeeded');
    expect(
      client.calls.some(
        (call) =>
          call.sql.includes('INSERT INTO workflow_outbox_items') &&
          call.params[2] === 'outbox-success' &&
          call.params[3] === 'succeeded',
      ),
    ).toBe(true);
    expect(client.calls.some((call) => call.sql.includes("COALESCE((row_data->>'attempts')::int, 0) + 1"))).toBe(true);
    expect(
      client.calls.some(
        (call) =>
          call.sql.includes('INSERT INTO workflow_outbox_items') &&
          call.params[2] === 'outbox-failure' &&
          call.params[3] === 'failed',
      ),
    ).toBe(true);
    const workerRunResourceCall = client.calls.find(
      (call) => call.params[2] === 'workflow_outbox_worker_runs' && call.params[3] === 'worker-run-2026-05-25T13-05-00-000Z',
    );
    expect(workerRunResourceCall?.params.slice(0, 4)).toEqual([
      'tenant-acme',
      'ws-prod',
      'workflow_outbox_worker_runs',
      'worker-run-2026-05-25T13-05-00-000Z',
    ]);
    expect(workerRunResourceCall?.params[4]).toMatchObject({
      failedCount: 1,
      heartbeatAt: now,
      leaseExpiresAt: '2026-05-25T13:10:00.000Z',
      retryScheduledCount: 1,
      queueDepthAtStart: 7,
      workerId: 'worker-pg',
    });
    expect(
      client.calls.some(
        (call) =>
          call.sql.includes('INSERT INTO workflow_outbox_worker_runs') &&
          call.params[2] === 'worker-run-2026-05-25T13-05-00-000Z',
      ),
    ).toBe(true);
  });

  it('reserves AgentHub outbox items for the backend worker cycle', async () => {
    const now = '2026-06-19T09:00:00.000Z';
    const agentHubItem = buildAgentHubOutboxItem('agenthub-queued');
    const genericClaim = {
      ...buildOutboxItem('outbox-generic', 'running'),
      claimedAt: now,
      claimedBy: 'worker-pg',
    };
    const genericPersisted = {
      ...genericClaim,
      completedAt: now,
      status: 'succeeded' as const,
      updatedAt: now,
    };
    const client = new RecordingPostgresClient();
    client.rows.push(
      [{ open_count: '2', reserved_target_count: '1' }],
      [{ row_data: genericClaim }],
      [],
      [{ row_data: genericPersisted }],
      [],
      [{ open_count: '1', reserved_target_count: '1' }],
      [],
      [],
    );

    const result = await runPostgresWorkflowOutboxWorkerBatch({
      client,
      limit: 10,
      now,
      tenantId: 'tenant-acme',
      workerId: 'worker-pg',
      workspaceId: 'ws-prod',
    });

    const claimCall = client.calls.find((call) => call.sql.includes('FOR UPDATE SKIP LOCKED'));
    const agentHubPersistCall = client.calls.find(
      (call) => call.params[2] === 'workflow_outbox_items' && call.params[3] === agentHubItem.id,
    );

    expect(claimCall?.sql).toContain("row_data->>'targetSystem'");
    expect(claimCall?.params).toContainEqual(['agenthub']);
    expect(result.processedCount).toBe(1);
    expect(result.run).toMatchObject({
      claimedCount: 1,
      processedCount: 1,
      queueDepthAtEnd: 1,
      queueDepthAtStart: 2,
      succeededCount: 1,
    });
    expect(result.items).toEqual([
      expect.objectContaining({
        id: genericClaim.id,
        status: 'succeeded',
      }),
    ]);
    expect(agentHubPersistCall).toBeUndefined();
    expect(result.run.auditTrail.some((entry) => entry.message.includes('AgentHub outbox dispatch is reserved'))).toBe(
      true,
    );
  });

  it('runs a one-shot CLI command with env-like options and closes the Postgres client', async () => {
    const now = '2026-05-25T13:15:00.000Z';
    const claim = {
      ...buildOutboxItem('outbox-cli', 'running'),
      claimedAt: now,
      claimedBy: 'worker-cli',
    };
    const persisted = {
      ...claim,
      status: 'succeeded' as const,
      completedAt: now,
      updatedAt: now,
    };
    const client = new RecordingPostgresClient();
    client.rows.push([{ open_count: '1' }], [{ row_data: claim }], [], [{ row_data: persisted }], [], [], []);
    const connectedUrls: string[] = [];

    const result = await runPostgresWorkflowOutboxWorkerCommand({
      connectClient: async (databaseUrl) => {
        connectedUrls.push(databaseUrl);

        return client;
      },
      databaseUrl: 'postgres://cognitive-os.local/outbox',
      limit: 5,
      now,
      tenantId: 'tenant-acme',
      workerId: 'worker-cli',
      workspaceId: 'ws-prod',
    });

    expect(connectedUrls).toEqual(['postgres://cognitive-os.local/outbox']);
    expect(result.processedCount).toBe(1);
    expect(result.run).toMatchObject({
      id: 'worker-run-2026-05-25T13-15-00-000Z',
      succeededCount: 1,
      triggeredBy: 'worker-cli',
    });
    expect(client.closed).toBe(true);
  });

  it('fails the CLI command clearly when DATABASE_URL is missing', async () => {
    await expect(
      runPostgresWorkflowOutboxWorkerCommand({
        databaseUrl: '',
        now: '2026-05-25T13:15:00.000Z',
        tenantId: 'tenant-acme',
        workerId: 'worker-cli',
        workspaceId: 'ws-prod',
      }),
    ).rejects.toThrow('DATABASE_URL is required to run the Postgres workflow outbox worker.');
  });
});
