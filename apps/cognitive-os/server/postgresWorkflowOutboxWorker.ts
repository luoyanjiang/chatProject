import {
  runWorkflowOutboxWorkerBatch,
  type WorkflowOutboxItem,
  type WorkflowOutboxTargetSystem,
  type WorkflowOutboxWorkerBatchResult,
  type WorkflowOutboxWorkerOutcome,
  type WorkflowOutboxWorkerRun,
} from '../src/domain/workflowOutbox';
import {
  claimPostgresWorkflowOutboxItems,
  markPostgresWorkflowOutboxFailure,
  mirrorTypedResourceUpsert,
  type PostgresQueryClient,
} from './postgresResourceRepository';
import type { ResourceTableName } from './resourceRepository';
import { createPgMigrationClient, type PostgresMigrationNodeClient } from './postgresMigrationNodeService';

export interface PostgresWorkflowOutboxWorkerBatchOptions {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
  workerId: string;
  now: string;
  limit: number;
  leaseSeconds?: number;
  reservedTargetSystems?: WorkflowOutboxTargetSystem[];
  defaultOutcome?: WorkflowOutboxWorkerOutcome;
  outcomesByIdempotencyKey?: Record<string, WorkflowOutboxWorkerOutcome>;
}

export interface PostgresWorkflowOutboxWorkerCommandOptions
  extends Omit<PostgresWorkflowOutboxWorkerBatchOptions, 'client'> {
  connectClient?: (databaseUrl: string) => Promise<PostgresMigrationNodeClient>;
  databaseUrl?: string;
}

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

const asQueuedForExecution = (item: WorkflowOutboxItem): WorkflowOutboxItem => ({
  ...item,
  status: 'queued',
  nextAttemptAt: undefined,
});

const addSeconds = (isoString: string, seconds: number) =>
  new Date(Date.parse(isoString) + seconds * 1000).toISOString();

const defaultReservedTargetSystems: WorkflowOutboxTargetSystem[] = ['agenthub'];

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

const countPostgresWorkflowOutboxOpenItems = async ({
  client,
  reservedTargetSystems = [],
  tenantId,
  workspaceId,
}: {
  client: PostgresQueryClient;
  reservedTargetSystems?: WorkflowOutboxTargetSystem[];
  tenantId: string;
  workspaceId: string;
}) => {
  const result = await client.query<{ open_count: string | number; reserved_target_count?: string | number }>(
    `
SELECT
  COUNT(*)::int AS open_count,
  COUNT(*) FILTER (
    WHERE COALESCE(row_data->>'targetSystem', '') = ANY($3::text[])
  )::int AS reserved_target_count
FROM resource_rows
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = 'workflow_outbox_items'
  AND COALESCE(row_data->>'status', '') NOT IN ('succeeded', 'dead_letter')
    `.trim(),
    [tenantId, workspaceId, reservedTargetSystems],
  );

  return {
    openCount: parsePostgresCount(result.rows[0]?.open_count),
    reservedTargetCount: parsePostgresCount(result.rows[0]?.reserved_target_count),
  };
};

export async function runPostgresWorkflowOutboxWorkerBatch({
  client,
  defaultOutcome,
  limit,
  leaseSeconds = 300,
  now,
  outcomesByIdempotencyKey,
  reservedTargetSystems = defaultReservedTargetSystems,
  tenantId,
  workerId,
  workspaceId,
}: PostgresWorkflowOutboxWorkerBatchOptions): Promise<WorkflowOutboxWorkerBatchResult> {
  const queueDepthAtStartCounts = await countPostgresWorkflowOutboxOpenItems({
    client,
    reservedTargetSystems,
    tenantId,
    workspaceId,
  });
  const queueDepthAtStart = queueDepthAtStartCounts.openCount;
  const claimedItems = await claimPostgresWorkflowOutboxItems({
    client,
    excludedTargetSystems: reservedTargetSystems,
    leaseSeconds,
    limit,
    now,
    tenantId,
    workerId,
    workspaceId,
  });
  const batch = runWorkflowOutboxWorkerBatch(claimedItems.map(asQueuedForExecution), {
    defaultOutcome,
    now,
    outcomesByIdempotencyKey,
    triggeredBy: workerId,
  });
  const persistedItems: WorkflowOutboxItem[] = [];

  for (const item of batch.items) {
    if (item.status === 'failed' || item.status === 'dead_letter') {
      const persisted = await markPostgresWorkflowOutboxFailure({
        client,
        errorMessage: item.lastErrorMessage ?? 'workflow outbox worker failed',
        itemId: item.id,
        now,
        tenantId,
        workspaceId,
      });
      persistedItems.push(persisted ?? item);
      continue;
    }

    const persisted = await persistPostgresResourceRow<WorkflowOutboxItem>({
      client,
      now,
      resourceId: item.id,
      row: item,
      tableName: 'workflow_outbox_items',
      tenantId,
      workspaceId,
    });
    persistedItems.push(persisted);
  }

  const queueDepthAtEndCounts = await countPostgresWorkflowOutboxOpenItems({
    client,
    reservedTargetSystems,
    tenantId,
    workspaceId,
  });
  const queueDepthAtEnd = queueDepthAtEndCounts.openCount;
  const retryScheduledCount = persistedItems.filter(
    (item) => item.status === 'failed' && typeof item.nextAttemptAt === 'string',
  ).length;
  const deadLetterCount = persistedItems.filter((item) => item.status === 'dead_letter').length;
  const reservedTargetCount = Math.max(
    queueDepthAtStartCounts.reservedTargetCount,
    queueDepthAtEndCounts.reservedTargetCount,
  );
  const reservedTargetAudit =
    reservedTargetCount > 0
      ? [
          {
            actor: workerId,
            createdAt: now,
            eventType: 'batch_completed' as const,
            id: `${batch.run.id}-audit-${batch.run.auditTrail.length + 1}`,
            message: `AgentHub outbox dispatch is reserved for backend worker cycle; ${reservedTargetCount} open AgentHub item(s) were left unclaimed by this standalone worker.`,
            runId: batch.run.id,
          },
        ]
      : [];
  const runWithDeploymentMetadata: WorkflowOutboxWorkerRun = {
    ...batch.run,
    auditTrail: [...batch.run.auditTrail, ...reservedTargetAudit],
    claimedCount: claimedItems.length,
    deadLetterCount,
    heartbeatAt: now,
    leaseExpiresAt: addSeconds(now, leaseSeconds),
    queueDepthAtEnd,
    queueDepthAtStart,
    retryScheduledCount,
    workerId,
  };
  const persistedRun = await persistPostgresResourceRow<WorkflowOutboxWorkerRun>({
    client,
    now,
    resourceId: batch.run.id,
    row: runWithDeploymentMetadata,
    tableName: 'workflow_outbox_worker_runs',
    tenantId,
    workspaceId,
  });

  return {
    ...batch,
    items: persistedItems,
    run: persistedRun,
  };
}

export async function runPostgresWorkflowOutboxWorkerCommand({
  connectClient = createPgMigrationClient,
  databaseUrl = process.env.DATABASE_URL,
  defaultOutcome,
  leaseSeconds = Number(process.env.OUTBOX_WORKER_LEASE_SECONDS ?? 300),
  limit = Number(process.env.OUTBOX_WORKER_LIMIT ?? 25),
  now = new Date().toISOString(),
  outcomesByIdempotencyKey,
  tenantId = process.env.TENANT_ID ?? 'default',
  workerId = process.env.OUTBOX_WORKER_ID ?? `outbox-worker-${process.pid}`,
  workspaceId = process.env.WORKSPACE_ID ?? 'default',
}: Partial<PostgresWorkflowOutboxWorkerCommandOptions> & {
  tenantId?: string;
  workerId?: string;
  workspaceId?: string;
} = {}): Promise<WorkflowOutboxWorkerBatchResult> {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run the Postgres workflow outbox worker.');
  }

  const client = await connectClient(databaseUrl);

  try {
    return await runPostgresWorkflowOutboxWorkerBatch({
      client,
      defaultOutcome,
      leaseSeconds,
      limit,
      now,
      outcomesByIdempotencyKey,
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
  runPostgresWorkflowOutboxWorkerCommand()
    .then((result) => {
      console.log(
        JSON.stringify(
          {
            failedCount: result.run.failedCount,
            processedCount: result.processedCount,
            runId: result.run.id,
            succeededCount: result.run.succeededCount,
          },
          null,
          2,
        ),
      );
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : 'Postgres workflow outbox worker failed.');
      process.exitCode = 1;
    });
}
