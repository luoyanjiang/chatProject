import {
  compactResourceDate,
  getResourceId,
  isMutableResourceTableName,
  resourceTableNames,
  type CognitiveOsResourceDatabase,
  type CognitiveOsResourceRepository,
  type ResourceRowByTable,
  type ResourceTableName,
} from './resourceRepository';
import type { WorkflowOutboxItem } from '../src/domain/workflowOutbox';

export interface PostgresQueryResult<Row = unknown> {
  rows: Row[];
}

export interface PostgresQueryClient {
  query: <Row = unknown>(sql: string, params?: unknown[]) => Promise<PostgresQueryResult<Row>>;
}

export interface PostgresProductionMigration {
  id: '001_resource_rows' | '002_operational_tables' | '003_rbac_and_credentials';
  description: string;
  sql: string;
}

export interface PostgresProductionMigrationRunOptions {
  client: PostgresQueryClient;
  migrations?: PostgresProductionMigration[];
  now: string;
}

export interface PostgresProductionMigrationRunResult {
  appliedIds: PostgresProductionMigration['id'][];
  skippedIds: PostgresProductionMigration['id'][];
}

export interface PostgresResourceRepositoryOptions {
  client: PostgresQueryClient;
  tenantId?: string;
  now?: () => string;
}

export interface PostgresOutboxClaimOptions {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
  workerId: string;
  now: string;
  limit: number;
}

export interface PostgresOutboxDeadLetterOptions {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
  itemId: string;
  errorMessage: string;
  now: string;
}

export interface PostgresOutboxFailureOptions {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
  itemId: string;
  errorMessage: string;
  now: string;
}

export interface PostgresResourceSeedOptions {
  client: PostgresQueryClient;
  database: CognitiveOsResourceDatabase;
  now: string;
  tenantId: string;
}

export interface PostgresResourceSeedResult {
  rowCount: number;
  tableCount: number;
}

const defaultTenantId = 'default';
const workflowOutboxRetryDelaySeconds = 300;

const addSeconds = (isoString: string, seconds: number) =>
  new Date(Date.parse(isoString) + seconds * 1000).toISOString();

export function buildPostgresProductionMigrations(): PostgresProductionMigration[] {
  return [
    {
      id: '001_resource_rows',
      description: 'Create generic JSONB resource rows for Cognitive OS normalized resources.',
      sql: `
CREATE TABLE IF NOT EXISTS resource_rows (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  table_name text NOT NULL,
  resource_id text NOT NULL,
  row_data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, workspace_id, table_name, resource_id)
);
CREATE INDEX IF NOT EXISTS resource_rows_workspace_table_updated_idx
  ON resource_rows (tenant_id, workspace_id, table_name, updated_at DESC);
`.trim(),
    },
    {
      id: '002_operational_tables',
      description: 'Create typed operational tables for audit, outbox and connector observability.',
      sql: `
CREATE TABLE IF NOT EXISTS audit_events (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  event_id text NOT NULL,
  action text NOT NULL,
  actor text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  event_data jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, event_id)
);
CREATE TABLE IF NOT EXISTS workflow_outbox_items (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  item_id text NOT NULL,
  status text NOT NULL,
  kind text NOT NULL,
  idempotency_key text NOT NULL,
  item_data jsonb NOT NULL,
  next_attempt_at timestamptz,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, item_id)
);
CREATE TABLE IF NOT EXISTS connector_jobs (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  job_id text NOT NULL,
  target_system text NOT NULL,
  status text NOT NULL,
  idempotency_key text NOT NULL,
  job_data jsonb NOT NULL,
  next_run_at timestamptz,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, job_id)
);
`.trim(),
    },
    {
      id: '003_rbac_and_credentials',
      description: 'Create enterprise RBAC bindings and service credential tables.',
      sql: `
CREATE TABLE IF NOT EXISTS role_bindings (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  binding_id text NOT NULL,
  principal_id text NOT NULL,
  principal_type text NOT NULL,
  role text NOT NULL,
  scope_type text NOT NULL,
  scope_id text NOT NULL,
  binding_data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, workspace_id, binding_id)
);
CREATE TABLE IF NOT EXISTS service_credentials (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  credential_id text NOT NULL,
  service_account_id text NOT NULL,
  secret_ref text NOT NULL,
  scopes text[] NOT NULL DEFAULT '{}',
  credential_data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  rotated_at timestamptz,
  PRIMARY KEY (tenant_id, workspace_id, credential_id)
);
`.trim(),
    },
  ];
}

export async function runPostgresProductionMigrations({
  client,
  migrations = buildPostgresProductionMigrations(),
  now,
}: PostgresProductionMigrationRunOptions): Promise<PostgresProductionMigrationRunResult> {
  await client.query(`
CREATE TABLE IF NOT EXISTS cognitive_os_schema_migrations (
  migration_id text PRIMARY KEY,
  description text NOT NULL,
  applied_at timestamptz NOT NULL
)
  `.trim());

  const appliedRows = await client.query<{ migration_id: PostgresProductionMigration['id'] }>(`
SELECT migration_id
FROM cognitive_os_schema_migrations
ORDER BY migration_id
  `.trim());
  const alreadyApplied = new Set(appliedRows.rows.map((row) => row.migration_id));
  const result: PostgresProductionMigrationRunResult = {
    appliedIds: [],
    skippedIds: [],
  };

  for (const migration of migrations) {
    if (alreadyApplied.has(migration.id)) {
      result.skippedIds.push(migration.id);
      continue;
    }

    try {
      await client.query('BEGIN');
      await client.query(migration.sql);
      await client.query(
        `
INSERT INTO cognitive_os_schema_migrations (migration_id, description, applied_at)
VALUES ($1, $2, $3::timestamptz)
        `.trim(),
        [migration.id, migration.description, now],
      );
      await client.query('COMMIT');
      result.appliedIds.push(migration.id);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }

  return result;
}

const rowData = <Row>(row: { row_data?: Row; rowData?: Row }) => row.row_data ?? row.rowData;

export async function seedPostgresResourceRows({
  client,
  database,
  now,
  tenantId,
}: PostgresResourceSeedOptions): Promise<PostgresResourceSeedResult> {
  let rowCount = 0;

  for (const tableName of resourceTableNames) {
    const table = database.tables[tableName];

    for (const resourceId of table.order) {
      const row = table.rows[resourceId];
      const id = getResourceId(row) ?? resourceId;

      if (!id) {
        continue;
      }

      await client.query(
        `
INSERT INTO resource_rows (tenant_id, workspace_id, table_name, resource_id, row_data, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz, $6::timestamptz)
ON CONFLICT (tenant_id, workspace_id, table_name, resource_id)
DO UPDATE SET row_data = EXCLUDED.row_data, updated_at = EXCLUDED.updated_at
        `.trim(),
        [tenantId, database.workspaceId, tableName, id, row, now],
      );
      rowCount += 1;
    }
  }

  return {
    rowCount,
    tableCount: resourceTableNames.length,
  };
}

export class PostgresResourceRepository implements CognitiveOsResourceRepository {
  private readonly client: PostgresQueryClient;
  private readonly now: () => string;
  private readonly tenantId: string;

  constructor(options: PostgresResourceRepositoryOptions) {
    this.client = options.client;
    this.now = options.now ?? (() => new Date().toISOString());
    this.tenantId = options.tenantId ?? defaultTenantId;
  }

  async loadDatabase(workspaceId: string): Promise<CognitiveOsResourceDatabase> {
    throw new Error(`PostgresResourceRepository.loadDatabase(${workspaceId}) is intentionally not implemented; use list/get resource APIs.`);
  }

  async list<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
  ): Promise<ResourceRowByTable[TableName][]> {
    const result = await this.client.query<{ row_data: ResourceRowByTable[TableName] }>(
      `
SELECT row_data
FROM resource_rows
WHERE tenant_id = $1 AND workspace_id = $2 AND table_name = $3
ORDER BY updated_at DESC
      `.trim(),
      [this.tenantId, workspaceId, tableName],
    );

    return result.rows.map((row) => rowData(row)!);
  }

  async get<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    id: string,
  ): Promise<ResourceRowByTable[TableName] | undefined> {
    const result = await this.client.query<{ row_data: ResourceRowByTable[TableName] }>(
      `
SELECT row_data
FROM resource_rows
WHERE tenant_id = $1 AND workspace_id = $2 AND table_name = $3 AND resource_id = $4
      `.trim(),
      [this.tenantId, workspaceId, tableName, id],
    );

    return result.rows[0] ? rowData(result.rows[0]) : undefined;
  }

  async upsert<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    row: ResourceRowByTable[TableName],
  ): Promise<ResourceRowByTable[TableName]> {
    if (!isMutableResourceTableName(tableName)) {
      throw new Error(`Resource table ${tableName} is read-only because it is generated by domain read models.`);
    }

    const resourceId = getResourceId(row);
    if (!resourceId) {
      throw new Error(`Resource table ${tableName} rows must expose an id-like primary key.`);
    }

    const result = await this.client.query<{ row_data: ResourceRowByTable[TableName] }>(
      `
INSERT INTO resource_rows (tenant_id, workspace_id, table_name, resource_id, row_data, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz, $6::timestamptz)
ON CONFLICT (tenant_id, workspace_id, table_name, resource_id)
DO UPDATE SET row_data = EXCLUDED.row_data, updated_at = EXCLUDED.updated_at
RETURNING row_data
      `.trim(),
      [this.tenantId, workspaceId, tableName, resourceId, row, this.now()],
    );

    return rowData(result.rows[0]) ?? row;
  }

  async delete<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    id: string,
  ): Promise<ResourceRowByTable[TableName] | undefined> {
    if (!isMutableResourceTableName(tableName)) {
      throw new Error(`Resource table ${tableName} is read-only because it is generated by domain read models.`);
    }

    const result = await this.client.query<{ row_data: ResourceRowByTable[TableName] }>(
      `
DELETE FROM resource_rows
WHERE tenant_id = $1 AND workspace_id = $2 AND table_name = $3 AND resource_id = $4
RETURNING row_data
      `.trim(),
      [this.tenantId, workspaceId, tableName, id],
    );

    return result.rows[0] ? rowData(result.rows[0]) : undefined;
  }

  buildDailyPartitionKey() {
    return compactResourceDate(this.now());
  }
}

export async function claimPostgresWorkflowOutboxItems({
  client,
  limit,
  now,
  tenantId,
  workerId,
  workspaceId,
}: PostgresOutboxClaimOptions): Promise<WorkflowOutboxItem[]> {
  const result = await client.query<{ row_data: WorkflowOutboxItem }>(
    `
WITH claimable AS (
  SELECT resource_id
  FROM resource_rows
  WHERE tenant_id = $1
    AND workspace_id = $2
    AND table_name = 'workflow_outbox_items'
    AND (
      row_data->>'status' = 'queued'
      OR (
        row_data->>'status' = 'failed'
        AND COALESCE(row_data->>'nextAttemptAt', '') <= $3
      )
    )
  ORDER BY updated_at ASC
  LIMIT $5
  FOR UPDATE SKIP LOCKED
)
UPDATE resource_rows
SET row_data = jsonb_set(row_data, '{status}', '"running"'::jsonb)
  || jsonb_build_object('claimedBy', $4, 'claimedAt', $3),
  updated_at = $3::timestamptz
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = 'workflow_outbox_items'
  AND resource_id IN (SELECT resource_id FROM claimable)
RETURNING row_data
    `.trim(),
    [tenantId, workspaceId, now, workerId, limit],
  );

  return result.rows.map((row) => rowData(row)!);
}

export async function markPostgresWorkflowOutboxDeadLetter({
  client,
  errorMessage,
  itemId,
  now,
  tenantId,
  workspaceId,
}: PostgresOutboxDeadLetterOptions): Promise<WorkflowOutboxItem | undefined> {
  const result = await client.query<{ row_data: WorkflowOutboxItem }>(
    `
UPDATE resource_rows
SET row_data = jsonb_set(row_data, '{status}', '"dead_letter"'::jsonb)
  || jsonb_build_object('lastErrorMessage', $5, 'deadLetteredAt', $6),
  updated_at = $6::timestamptz
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = $3
  AND resource_id = $4
RETURNING row_data
    `.trim(),
    [tenantId, workspaceId, 'workflow_outbox_items', itemId, errorMessage, now],
  );

  return result.rows[0] ? rowData(result.rows[0]) : undefined;
}

export async function markPostgresWorkflowOutboxFailure({
  client,
  errorMessage,
  itemId,
  now,
  tenantId,
  workspaceId,
}: PostgresOutboxFailureOptions): Promise<WorkflowOutboxItem | undefined> {
  const nextAttemptAt = addSeconds(now, workflowOutboxRetryDelaySeconds);
  const result = await client.query<{ row_data: WorkflowOutboxItem }>(
    `
WITH current_row AS (
  SELECT
    resource_id,
    row_data,
    COALESCE((row_data->>'attempts')::int, 0) + 1 AS next_attempts,
    COALESCE((row_data->>'maxAttempts')::int, 3) AS max_attempts
  FROM resource_rows
  WHERE tenant_id = $1
    AND workspace_id = $2
    AND table_name = $3
    AND resource_id = $4
  FOR UPDATE
),
patched_row AS (
  SELECT
    resource_id,
    CASE
      WHEN next_attempts >= max_attempts THEN
        (row_data || jsonb_build_object(
          'status', 'dead_letter',
          'attempts', next_attempts,
          'updatedAt', $6,
          'deadLetteredAt', $6,
          'lastErrorMessage', $5,
          'blockedReason', jsonb_build_object(
            'code', 'max_attempts_exceeded',
            'message', $5
          )
        )) - 'nextAttemptAt'
      ELSE
        ((row_data || jsonb_build_object(
          'status', 'failed',
          'attempts', next_attempts,
          'updatedAt', $6,
          'nextAttemptAt', $7,
          'lastErrorMessage', $5
        )) - 'deadLetteredAt') - 'blockedReason'
    END AS row_data
  FROM current_row
)
UPDATE resource_rows
SET row_data = patched_row.row_data,
  updated_at = $6::timestamptz
FROM patched_row
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = $3
  AND resource_id = patched_row.resource_id
RETURNING resource_rows.row_data
    `.trim(),
    [tenantId, workspaceId, 'workflow_outbox_items', itemId, errorMessage, now, nextAttemptAt],
  );

  return result.rows[0] ? rowData(result.rows[0]) : undefined;
}
