import {
  runWorkflowOutboxWorkerBatch,
  type WorkflowOutboxItem,
  type WorkflowOutboxWorkerBatchResult,
  type WorkflowOutboxWorkerOutcome,
  type WorkflowOutboxWorkerRun,
} from '../src/domain/workflowOutbox';
import {
  claimPostgresWorkflowOutboxItems,
  markPostgresWorkflowOutboxFailure,
  type PostgresQueryClient,
} from './postgresResourceRepository';

export interface PostgresWorkflowOutboxWorkerBatchOptions {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
  workerId: string;
  now: string;
  limit: number;
  defaultOutcome?: WorkflowOutboxWorkerOutcome;
  outcomesByIdempotencyKey?: Record<string, WorkflowOutboxWorkerOutcome>;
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
  tableName: string;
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

  return result.rows[0]?.row_data ?? row;
};

const asQueuedForExecution = (item: WorkflowOutboxItem): WorkflowOutboxItem => ({
  ...item,
  status: 'queued',
  nextAttemptAt: undefined,
});

export async function runPostgresWorkflowOutboxWorkerBatch({
  client,
  defaultOutcome,
  limit,
  now,
  outcomesByIdempotencyKey,
  tenantId,
  workerId,
  workspaceId,
}: PostgresWorkflowOutboxWorkerBatchOptions): Promise<WorkflowOutboxWorkerBatchResult> {
  const claimedItems = await claimPostgresWorkflowOutboxItems({
    client,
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

  const persistedRun = await persistPostgresResourceRow<WorkflowOutboxWorkerRun>({
    client,
    now,
    resourceId: batch.run.id,
    row: batch.run,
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
