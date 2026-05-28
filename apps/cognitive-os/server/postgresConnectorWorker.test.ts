import { describe, expect, it } from 'vitest';
import type {
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
} from '../src/domain/types';
import { runPostgresConnectorWorkerBatch, runPostgresConnectorWorkerCommand } from './postgresConnectorWorker';
import type { PostgresQueryClient } from './postgresResourceRepository';

class PatternPostgresClient implements PostgresQueryClient {
  calls: Array<{ sql: string; params: unknown[] }> = [];
  closed = false;
  private readonly openCountResponses: Array<string | number>;
  private readonly jobs: ProjectManagementConnectorJob[];
  private readonly requests: Record<string, ProjectManagementConnectorRequest>;

  constructor(
    jobs: ProjectManagementConnectorJob[],
    requests: Record<string, ProjectManagementConnectorRequest>,
    openCountResponses: Array<string | number> = ['4'],
  ) {
    this.jobs = jobs;
    this.openCountResponses = [...openCountResponses];
    this.requests = requests;
  }

  async query<Row = unknown>(sql: string, params: unknown[] = []) {
    this.calls.push({ sql, params });

    if (sql.includes('WITH claimable') && sql.includes("table_name = 'connector_jobs'")) {
      return {
        rows: this.jobs.map((job) => ({ row_data: job })) as Row[],
      };
    }

    if (sql.includes('FROM resource_rows') && params[2] === 'connector_requests') {
      const request = this.requests[String(params[3])];

      return {
        rows: request ? ([{ row_data: request }] as Row[]) : [],
      };
    }

    if (sql.includes('SELECT COUNT') && sql.includes("table_name = 'connector_jobs'")) {
      const openCount = this.openCountResponses.shift() ?? this.openCountResponses.at(-1) ?? '0';

      return {
        rows: [{ open_count: openCount }] as Row[],
      };
    }

    if (sql.includes('WITH current_row') && params[2] === 'connector_jobs') {
      const source = this.jobs.find((job) => job.id === params[3]);
      const failedJob = {
        ...source,
        status: 'failed' as const,
        retryable: true,
        nextRunAt: '2026-05-25T13:10:00.000Z',
        lastErrorCode: params[4],
        lastErrorMessage: params[5],
        updatedAt: params[6],
      };

      return {
        rows: [{ row_data: failedJob }] as Row[],
      };
    }

    if (sql.includes('UPDATE resource_rows') && params[2] === 'connector_jobs' && params[4] === 'CONNECTOR_REQUEST_NOT_FOUND') {
      const source = this.jobs.find((job) => job.id === params[3]);
      const deadLetterJob = {
        ...source,
        status: 'dead_letter' as const,
        retryable: false,
        deadLetteredAt: params[6],
        lastErrorCode: params[4],
        lastErrorMessage: params[5],
      };

      return {
        rows: [{ row_data: deadLetterJob }] as Row[],
      };
    }

    if (sql.includes('INSERT INTO resource_rows')) {
      return {
        rows: [{ row_data: params[4] }] as Row[],
      };
    }

    return {
      rows: [] as Row[],
    };
  }

  async end() {
    this.closed = true;
  }
}

const buildConnectorRequest = (id: string): ProjectManagementConnectorRequest => ({
  id,
  adapterPayloadId: `payload-${id}`,
  sourceHandoffId: `handoff-${id}`,
  targetSystem: 'jira',
  idempotencyKey: `jira:${id}`,
  method: 'POST',
  endpoint: '/connectors/jira/projects',
  attempt: 1,
    body: {
      id: `payload-${id}`,
      sourceHandoffId: `handoff-${id}`,
      targetSystem: 'jira',
      displayName: `项目 ${id}`,
      status: 'ready',
      project: {
        key: `pip-${id}`,
        name: `项目 ${id}`,
        description: '用于 Postgres connector worker 测试的交接包。',
        fields: {
          owner: '项目交接管理员',
          priority: 'High',
        },
      },
    items: [],
    documents: [],
    stageGates: [],
  },
});

const buildConnectorJob = (
  id: string,
  requestId: string,
  overrides: Partial<ProjectManagementConnectorJob> = {},
): ProjectManagementConnectorJob => ({
  id,
  requestId,
  adapterPayloadId: `payload-${requestId}`,
  targetSystem: 'jira',
  status: 'running',
  attempt: 1,
  maxAttempts: 3,
  idempotencyKey: `jira:${requestId}`,
  queuedAt: '2026-05-25T13:00:00.000Z',
  updatedAt: '2026-05-25T13:00:00.000Z',
  retryable: false,
  claimedAt: '2026-05-25T13:05:00.000Z',
  claimedBy: 'connector-worker-pg',
  leaseExpiresAt: '2026-05-25T13:10:00.000Z',
  ...overrides,
});

describe('Postgres connector worker', () => {
  it('claims connector jobs, runs configured adapters, persists receipts, failures, and audit events', async () => {
    const now = '2026-05-25T13:05:00.000Z';
    const successRequest = buildConnectorRequest('request-success');
    const failureRequest = buildConnectorRequest('request-failure');
    const successJob = buildConnectorJob('connector-job-success', successRequest.id);
    const failureJob = buildConnectorJob('connector-job-failure', failureRequest.id);
    const client = new PatternPostgresClient(
      [successJob, failureJob],
      {
        [successRequest.id]: successRequest,
        [failureRequest.id]: failureRequest,
      },
      ['6', '4'],
    );
    const receipts: Record<string, ProjectManagementConnectorReceipt> = {
      [successRequest.id]: {
        id: 'receipt-success',
        requestId: successRequest.id,
        adapterPayloadId: successRequest.adapterPayloadId,
        targetSystem: 'jira',
        status: 'accepted',
        idempotencyKey: successRequest.idempotencyKey,
        attempt: 1,
        submittedAt: now,
        externalProjectId: 'JIRA-EPIC-100',
        externalItemIds: [],
        externalDocumentIds: [],
      },
      [failureRequest.id]: {
        id: 'receipt-failure',
        requestId: failureRequest.id,
        adapterPayloadId: failureRequest.adapterPayloadId,
        targetSystem: 'jira',
        status: 'failed',
        idempotencyKey: failureRequest.idempotencyKey,
        attempt: 1,
        submittedAt: now,
        externalItemIds: [],
        externalDocumentIds: [],
        errorCode: 'JIRA_RATE_LIMITED',
        errorMessage: 'Jira 429',
        retryAfterSeconds: 300,
      },
    };

    const result = await runPostgresConnectorWorkerBatch({
      client,
      limit: 10,
      now,
      runConnectorRequest: async (request) => receipts[request.id],
      tenantId: 'tenant-acme',
      workerId: 'connector-worker-pg',
      workspaceId: 'ws-prod',
    });

    expect(result).toMatchObject({
      claimedCount: 2,
      run: {
        blockedCount: 0,
        claimedCount: 2,
        completedAt: now,
        deadLetterCount: 0,
        failedCount: 1,
        heartbeatAt: now,
        id: 'connector-worker-run-2026-05-25T13-05-00-000Z',
        leaseExpiresAt: '2026-05-25T13:10:00.000Z',
        processedCount: 2,
        queueDepthAtEnd: 4,
        queueDepthAtStart: 6,
        retryScheduledCount: 1,
        status: 'completed_with_errors',
        succeededCount: 1,
        workerId: 'connector-worker-pg',
      },
      processedCount: 2,
      succeededCount: 1,
      failedCount: 1,
      deadLetterCount: 0,
    });
    expect(result.jobs).toEqual([
      expect.objectContaining({
        id: successJob.id,
        receipt: expect.objectContaining({ externalProjectId: 'JIRA-EPIC-100' }),
        status: 'succeeded',
      }),
      expect.objectContaining({
        id: failureJob.id,
        lastErrorCode: 'JIRA_RATE_LIMITED',
        receipt: expect.objectContaining({ errorCode: 'JIRA_RATE_LIMITED' }),
        status: 'failed',
      }),
    ]);
    expect(client.calls.some((call) => call.sql.includes('FOR UPDATE SKIP LOCKED'))).toBe(true);
    expect(
      client.calls.some(
        (call) =>
          call.sql.includes('INSERT INTO connector_jobs') &&
          call.params[2] === successJob.id &&
          call.params[4] === 'succeeded',
      ),
    ).toBe(true);
    expect(
      client.calls.some(
        (call) =>
          call.sql.includes('INSERT INTO connector_jobs') &&
          call.params[2] === failureJob.id &&
          call.params[4] === 'failed',
      ),
    ).toBe(true);
    expect(
      client.calls.filter((call) => call.sql.includes('INSERT INTO audit_events')).map((call) => call.params[3]),
    ).toEqual(['connector.job_succeeded', 'connector.job_failed']);
    const runResourceCall = client.calls.find(
      (call) =>
        call.params[2] === 'connector_worker_runs' &&
        call.params[3] === 'connector-worker-run-2026-05-25T13-05-00-000Z',
    );
    expect(runResourceCall?.params.slice(0, 4)).toEqual([
      'tenant-acme',
      'ws-prod',
      'connector_worker_runs',
      'connector-worker-run-2026-05-25T13-05-00-000Z',
    ]);
    expect(runResourceCall?.params[4]).toMatchObject({
      claimedCount: 2,
      failedCount: 1,
      heartbeatAt: now,
      leaseExpiresAt: '2026-05-25T13:10:00.000Z',
      queueDepthAtEnd: 4,
      queueDepthAtStart: 6,
      retryScheduledCount: 1,
      workerId: 'connector-worker-pg',
    });
    expect(
      client.calls.some(
        (call) =>
          call.sql.includes('INSERT INTO connector_worker_runs') &&
          call.params[2] === 'connector-worker-run-2026-05-25T13-05-00-000Z',
      ),
    ).toBe(true);
  });

  it('dead-letters claimed connector jobs whose request resource is missing', async () => {
    const now = '2026-05-25T13:05:00.000Z';
    const orphanJob = buildConnectorJob('connector-job-orphan', 'missing-request');
    const client = new PatternPostgresClient([orphanJob], {});

    const result = await runPostgresConnectorWorkerBatch({
      client,
      limit: 10,
      now,
      runConnectorRequest: async () => undefined,
      tenantId: 'tenant-acme',
      workerId: 'connector-worker-pg',
      workspaceId: 'ws-prod',
    });

    expect(result).toMatchObject({
      claimedCount: 1,
      deadLetterCount: 1,
      processedCount: 1,
      run: {
        deadLetterCount: 1,
        status: 'completed_with_errors',
      },
    });
    expect(result.jobs[0]).toMatchObject({
      id: orphanJob.id,
      lastErrorCode: 'CONNECTOR_REQUEST_NOT_FOUND',
      status: 'dead_letter',
    });
    expect(client.calls.some((call) => call.sql.includes("jsonb_set(row_data, '{status}', '\"dead_letter\"'::jsonb"))).toBe(true);
  });

  it('runs a one-shot CLI command and closes the Postgres client', async () => {
    const now = '2026-05-25T13:15:00.000Z';
    const request = buildConnectorRequest('request-cli');
    const job = buildConnectorJob('connector-job-cli', request.id);
    const client = new PatternPostgresClient([job], {
      [request.id]: request,
    });
    const connectedUrls: string[] = [];

    const result = await runPostgresConnectorWorkerCommand({
      connectClient: async (databaseUrl) => {
        connectedUrls.push(databaseUrl);

        return client;
      },
      databaseUrl: 'postgres://cognitive-os.local/connectors',
      limit: 5,
      now,
      runConnectorRequest: async (connectorRequest) => ({
        id: 'receipt-cli',
        requestId: connectorRequest.id,
        adapterPayloadId: connectorRequest.adapterPayloadId,
        targetSystem: connectorRequest.targetSystem,
        status: 'accepted',
        idempotencyKey: connectorRequest.idempotencyKey,
        attempt: 1,
        submittedAt: now,
        externalProjectId: 'JIRA-CLI-1',
        externalItemIds: [],
        externalDocumentIds: [],
      }),
      tenantId: 'tenant-acme',
      workerId: 'connector-worker-cli',
      workspaceId: 'ws-prod',
    });

    expect(connectedUrls).toEqual(['postgres://cognitive-os.local/connectors']);
    expect(result.succeededCount).toBe(1);
    expect(client.closed).toBe(true);
  });

  it('fails the CLI command clearly when DATABASE_URL is missing', async () => {
    await expect(
      runPostgresConnectorWorkerCommand({
        databaseUrl: '',
        now: '2026-05-25T13:15:00.000Z',
        tenantId: 'tenant-acme',
        workerId: 'connector-worker-cli',
        workspaceId: 'ws-prod',
      }),
    ).rejects.toThrow('DATABASE_URL is required to run the Postgres connector worker.');
  });
});
