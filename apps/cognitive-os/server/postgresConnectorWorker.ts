import type {
  AuditEvent,
  ConnectorWorkerRun,
  ProjectManagementConnectorJob,
  ProjectManagementConnectorReceipt,
  ProjectManagementConnectorRequest,
} from '../src/domain/types';
import {
  applyReceiptToConnectorJob,
  makeConnectorJobAuditEvent,
} from './backendConnectorJobs';
import { runGenericProjectManagementAdapter, type GenericProjectManagementAdapterConfig } from './connectors/genericProjectManagementAdapter';
import {
  runJiraProjectManagementAdapter,
  type JiraProjectManagementAdapterConfig,
} from './connectors/jiraProjectManagementAdapter';
import { runPlaneProjectManagementAdapter, type PlaneProjectManagementAdapterConfig } from './connectors/planeProjectManagementAdapter';
import {
  claimPostgresConnectorJobs,
  markPostgresConnectorJobDeadLetter,
  markPostgresConnectorJobFailure,
  mirrorTypedResourceUpsert,
  type PostgresQueryClient,
} from './postgresResourceRepository';
import { createPgMigrationClient, type PostgresMigrationNodeClient } from './postgresMigrationNodeService';
import type { ResourceTableName } from './resourceRepository';

export interface PostgresConnectorWorkerRunnerContext {
  job: ProjectManagementConnectorJob;
  now: string;
  resumeReceipt?: ProjectManagementConnectorReceipt;
}

export type PostgresConnectorWorkerRunner = (
  request: ProjectManagementConnectorRequest,
  context: PostgresConnectorWorkerRunnerContext,
) => Promise<ProjectManagementConnectorReceipt | undefined> | ProjectManagementConnectorReceipt | undefined;

export interface PostgresConnectorWorkerBatchOptions {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
  workerId: string;
  now: string;
  limit: number;
  leaseSeconds?: number;
  genericConnector?: Omit<GenericProjectManagementAdapterConfig, 'now'>;
  jiraConnector?: Omit<JiraProjectManagementAdapterConfig, 'now' | 'resumeReceipt'>;
  planeConnector?: Omit<PlaneProjectManagementAdapterConfig, 'now'>;
  runConnectorRequest?: PostgresConnectorWorkerRunner;
}

export interface PostgresConnectorWorkerCommandOptions
  extends Omit<PostgresConnectorWorkerBatchOptions, 'client'> {
  connectClient?: (databaseUrl: string) => Promise<PostgresMigrationNodeClient>;
  databaseUrl?: string;
}

export interface PostgresConnectorWorkerBatchResult {
  claimedCount: number;
  processedCount: number;
  succeededCount: number;
  failedCount: number;
  blockedCount: number;
  deadLetterCount: number;
  jobs: ProjectManagementConnectorJob[];
  auditEvents: AuditEvent[];
  run: ConnectorWorkerRun;
}

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');
const addSeconds = (isoString: string, seconds: number) =>
  new Date(Date.parse(isoString) + seconds * 1000).toISOString();

const parsePostgresCount = (value: unknown) => {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);

    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
};

const persistPostgresResourceRow = async <Row>({
  client,
  now,
  resourceId,
  row,
  tableName,
  tenantId,
  workspaceId,
}: {
  client: PostgresQueryClient;
  now: string;
  resourceId: string;
  row: Row;
  tableName: ResourceTableName;
  tenantId: string;
  workspaceId: string;
}) => {
  const result = await client.query<{ row_data: Row }>(
    `
INSERT INTO resource_rows (tenant_id, workspace_id, table_name, resource_id, row_data, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz, $6::timestamptz)
ON CONFLICT (tenant_id, workspace_id, table_name, resource_id)
DO UPDATE SET row_data = EXCLUDED.row_data, updated_at = EXCLUDED.updated_at
RETURNING row_data
    `.trim(),
    [tenantId, workspaceId, tableName, resourceId, row, now],
  );
  const persisted = result.rows[0]?.row_data ?? row;

  await mirrorTypedResourceUpsert({
    client,
    now,
    row: persisted,
    tableName,
    tenantId,
    workspaceId,
  });

  return persisted;
};

const loadPostgresConnectorRequest = async ({
  client,
  requestId,
  tenantId,
  workspaceId,
}: {
  client: PostgresQueryClient;
  requestId: string;
  tenantId: string;
  workspaceId: string;
}) => {
  const result = await client.query<{ row_data: ProjectManagementConnectorRequest }>(
    `
SELECT row_data
FROM resource_rows
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = $3
  AND resource_id = $4
    `.trim(),
    [tenantId, workspaceId, 'connector_requests', requestId],
  );

  return result.rows[0]?.row_data;
};

const countPostgresConnectorOpenJobs = async ({
  client,
  tenantId,
  workspaceId,
}: {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
}) => {
  const result = await client.query<{ open_count: string | number }>(
    `
SELECT COUNT(*)::int AS open_count
FROM resource_rows
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = 'connector_jobs'
  AND COALESCE(row_data->>'status', '') NOT IN ('succeeded', 'dead_letter')
    `.trim(),
    [tenantId, workspaceId],
  );

  return parsePostgresCount(result.rows[0]?.open_count);
};

const makeConnectorWorkerFailureReceipt = ({
  errorCode,
  errorMessage,
  job,
  now,
  status = 'failed',
}: {
  errorCode: string;
  errorMessage: string;
  job: ProjectManagementConnectorJob;
  now: string;
  status?: Extract<ProjectManagementConnectorReceipt['status'], 'failed' | 'blocked'>;
}): ProjectManagementConnectorReceipt => ({
  id: `receipt-${job.id}-${compactId(errorCode)}-${compactId(now)}`,
  requestId: job.requestId,
  adapterPayloadId: job.adapterPayloadId,
  targetSystem: job.targetSystem,
  status,
  idempotencyKey: job.idempotencyKey,
  attempt: job.attempt,
  submittedAt: now,
  externalItemIds: [],
  externalDocumentIds: [],
  errorCode,
  errorMessage,
  retryAfterSeconds: status === 'failed' ? 300 : undefined,
});

const defaultPostgresConnectorRunner = ({
  genericConnector,
  jiraConnector,
  now,
  planeConnector,
}: {
  genericConnector?: Omit<GenericProjectManagementAdapterConfig, 'now'>;
  jiraConnector?: Omit<JiraProjectManagementAdapterConfig, 'now' | 'resumeReceipt'>;
  now: string;
  planeConnector?: Omit<PlaneProjectManagementAdapterConfig, 'now'>;
}): PostgresConnectorWorkerRunner => async (request, context) => {
  if (request.targetSystem === 'generic') {
    return runGenericProjectManagementAdapter(request, {
      ...genericConnector,
      now: () => now,
    });
  }

  if (request.targetSystem === 'plane') {
    return runPlaneProjectManagementAdapter(request, {
      ...planeConnector,
      now: () => now,
    });
  }

  if (request.targetSystem === 'jira') {
    return runJiraProjectManagementAdapter(request, {
      ...jiraConnector,
      now: () => now,
      resumeReceipt: context.resumeReceipt,
    });
  }

  return undefined;
};

const persistConnectorJobAudit = async ({
  auditEvent,
  client,
  now,
  tenantId,
  workspaceId,
}: {
  auditEvent: AuditEvent;
  client: PostgresQueryClient;
  now: string;
  tenantId: string;
  workspaceId: string;
}) =>
  persistPostgresResourceRow<AuditEvent>({
    client,
    now,
    resourceId: auditEvent.id,
    row: auditEvent,
    tableName: 'audit_events',
    tenantId,
    workspaceId,
  });

const persistConnectorJobWithReceipt = async ({
  client,
  job,
  now,
  receipt,
  tenantId,
  workspaceId,
}: {
  client: PostgresQueryClient;
  job: ProjectManagementConnectorJob;
  now: string;
  receipt: ProjectManagementConnectorReceipt;
  tenantId: string;
  workspaceId: string;
}) =>
  persistPostgresResourceRow<ProjectManagementConnectorJob>({
    client,
    now,
    resourceId: job.id,
    row: {
      ...job,
      receipt,
    },
    tableName: 'connector_jobs',
    tenantId,
    workspaceId,
  });

export async function runPostgresConnectorWorkerBatch({
  client,
  genericConnector,
  jiraConnector,
  leaseSeconds = 300,
  limit,
  now,
  planeConnector,
  runConnectorRequest,
  tenantId,
  workerId,
  workspaceId,
}: PostgresConnectorWorkerBatchOptions): Promise<PostgresConnectorWorkerBatchResult> {
  const queueDepthAtStart = await countPostgresConnectorOpenJobs({
    client,
    tenantId,
    workspaceId,
  });
  const claimedJobs = await claimPostgresConnectorJobs({
    client,
    leaseSeconds,
    limit,
    now,
    tenantId,
    workerId,
    workspaceId,
  });
  const runner =
    runConnectorRequest ??
    defaultPostgresConnectorRunner({
      genericConnector,
      jiraConnector,
      now,
      planeConnector,
    });
  const jobs: ProjectManagementConnectorJob[] = [];
  const auditEvents: AuditEvent[] = [];

  for (const job of claimedJobs) {
    const request = await loadPostgresConnectorRequest({
      client,
      requestId: job.requestId,
      tenantId,
      workspaceId,
    });

    if (!request) {
      const receipt = makeConnectorWorkerFailureReceipt({
        errorCode: 'CONNECTOR_REQUEST_NOT_FOUND',
        errorMessage: `Connector request ${job.requestId} was not found in Postgres resources.`,
        job,
        now,
      });
      const deadLettered =
        (await markPostgresConnectorJobDeadLetter({
          client,
          errorCode: receipt.errorCode ?? 'CONNECTOR_REQUEST_NOT_FOUND',
          errorMessage: receipt.errorMessage ?? 'Connector request was not found.',
          jobId: job.id,
          now,
          tenantId,
          workspaceId,
        })) ?? job;
      const persisted = await persistConnectorJobWithReceipt({
        client,
        job: deadLettered,
        now,
        receipt,
        tenantId,
        workspaceId,
      });
      const auditEvent = makeConnectorJobAuditEvent(persisted, receipt, workerId, now);
      await persistConnectorJobAudit({
        auditEvent,
        client,
        now,
        tenantId,
        workspaceId,
      });
      jobs.push(persisted);
      auditEvents.push(auditEvent);
      continue;
    }

    const requestForAttempt: ProjectManagementConnectorRequest = {
      ...request,
      attempt: job.attempt,
    };
    const receipt = await runner(requestForAttempt, {
      job,
      now,
      resumeReceipt: job.receipt,
    });

    if (!receipt) {
      const missingRunnerReceipt = makeConnectorWorkerFailureReceipt({
        errorCode: 'CONNECTOR_RUNNER_NOT_CONFIGURED',
        errorMessage: `Connector runner for ${request.targetSystem} is not configured.`,
        job,
        now,
      });
      const deadLettered =
        (await markPostgresConnectorJobDeadLetter({
          client,
          errorCode: missingRunnerReceipt.errorCode ?? 'CONNECTOR_RUNNER_NOT_CONFIGURED',
          errorMessage: missingRunnerReceipt.errorMessage ?? 'Connector runner is not configured.',
          jobId: job.id,
          now,
          tenantId,
          workspaceId,
        })) ?? job;
      const persisted = await persistConnectorJobWithReceipt({
        client,
        job: deadLettered,
        now,
        receipt: missingRunnerReceipt,
        tenantId,
        workspaceId,
      });
      const auditEvent = makeConnectorJobAuditEvent(persisted, missingRunnerReceipt, workerId, now);
      await persistConnectorJobAudit({
        auditEvent,
        client,
        now,
        tenantId,
        workspaceId,
      });
      jobs.push(persisted);
      auditEvents.push(auditEvent);
      continue;
    }

    const tracedReceipt: ProjectManagementConnectorReceipt = {
      ...receipt,
      requestedBy: workerId,
    };
    const updatedJob =
      tracedReceipt.status === 'failed'
        ? await markPostgresConnectorJobFailure({
            client,
            errorCode: tracedReceipt.errorCode ?? 'CONNECTOR_FAILED',
            errorMessage: tracedReceipt.errorMessage ?? 'Connector worker failed.',
            jobId: job.id,
            now,
            tenantId,
            workspaceId,
          })
        : applyReceiptToConnectorJob(job, tracedReceipt, now);
    const persisted = await persistConnectorJobWithReceipt({
      client,
      job: updatedJob ?? applyReceiptToConnectorJob(job, tracedReceipt, now),
      now,
      receipt: tracedReceipt,
      tenantId,
      workspaceId,
    });
    const auditEvent = makeConnectorJobAuditEvent(persisted, tracedReceipt, workerId, now);
    await persistConnectorJobAudit({
      auditEvent,
      client,
      now,
      tenantId,
      workspaceId,
    });
    jobs.push(persisted);
    auditEvents.push(auditEvent);
  }

  const succeededCount = jobs.filter((job) => job.status === 'succeeded').length;
  const failedCount = jobs.filter((job) => job.status === 'failed').length;
  const blockedCount = jobs.filter((job) => job.status === 'blocked').length;
  const deadLetterCount = jobs.filter((job) => job.status === 'dead_letter').length;
  const retryScheduledCount = jobs.filter((job) => job.status === 'failed' && job.retryable && job.nextRunAt).length;
  const queueDepthAtEnd = await countPostgresConnectorOpenJobs({
    client,
    tenantId,
    workspaceId,
  });
  const run: ConnectorWorkerRun = {
    id: `connector-worker-run-${compactId(now)}`,
    blockedCount,
    claimedCount: claimedJobs.length,
    completedAt: now,
    deadLetterCount,
    failedCount,
    heartbeatAt: now,
    jobResults: jobs.map((job) => ({
      errorCode: job.lastErrorCode,
      errorMessage: job.lastErrorMessage,
      jobId: job.id,
      receiptId: job.receipt?.id,
      requestId: job.requestId,
      status: job.status,
      targetSystem: job.targetSystem,
    })),
    leaseExpiresAt: addSeconds(now, leaseSeconds),
    processedCount: jobs.length,
    queueDepthAtEnd,
    queueDepthAtStart,
    retryScheduledCount,
    startedAt: now,
    status:
      claimedJobs.length === 0
        ? 'idle'
        : failedCount > 0 || blockedCount > 0 || deadLetterCount > 0
          ? 'completed_with_errors'
          : 'completed',
    succeededCount,
    workerId,
  };
  const persistedRun = await persistPostgresResourceRow<ConnectorWorkerRun>({
    client,
    now,
    resourceId: run.id,
    row: run,
    tableName: 'connector_worker_runs',
    tenantId,
    workspaceId,
  });

  return {
    auditEvents,
    blockedCount,
    claimedCount: claimedJobs.length,
    deadLetterCount,
    failedCount,
    jobs,
    processedCount: jobs.length,
    run: persistedRun,
    succeededCount,
  };
}

export async function runPostgresConnectorWorkerCommand({
  connectClient = createPgMigrationClient,
  databaseUrl = process.env.DATABASE_URL,
  genericConnector,
  jiraConnector,
  leaseSeconds = Number(process.env.CONNECTOR_WORKER_LEASE_SECONDS ?? 300),
  limit = Number(process.env.CONNECTOR_WORKER_LIMIT ?? 25),
  now = new Date().toISOString(),
  planeConnector,
  runConnectorRequest,
  tenantId = process.env.TENANT_ID ?? 'default',
  workerId = process.env.CONNECTOR_WORKER_ID ?? `connector-worker-${process.pid}`,
  workspaceId = process.env.WORKSPACE_ID ?? 'default',
}: Partial<PostgresConnectorWorkerCommandOptions> & {
  tenantId?: string;
  workerId?: string;
  workspaceId?: string;
} = {}): Promise<PostgresConnectorWorkerBatchResult> {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run the Postgres connector worker.');
  }

  const client = await connectClient(databaseUrl);

  try {
    return await runPostgresConnectorWorkerBatch({
      client,
      genericConnector,
      jiraConnector,
      leaseSeconds,
      limit,
      now,
      planeConnector,
      runConnectorRequest,
      tenantId,
      workerId,
      workspaceId,
    });
  } finally {
    await client.end?.();
  }
}

const isMainModule = () => process.argv[1] && import.meta.url.endsWith(process.argv[1]);

if (isMainModule()) {
  runPostgresConnectorWorkerCommand()
    .then((result) => {
      console.log(
        JSON.stringify(
          {
            blockedCount: result.blockedCount,
            claimedCount: result.claimedCount,
            deadLetterCount: result.deadLetterCount,
            failedCount: result.failedCount,
            processedCount: result.processedCount,
            runId: result.run.id,
            succeededCount: result.succeededCount,
          },
          null,
          2,
        ),
      );
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : 'Postgres connector worker failed.');
      process.exitCode = 1;
    });
}
