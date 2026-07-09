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
import type { WorkflowOutboxItem, WorkflowOutboxTargetSystem } from '../src/domain/workflowOutbox';
import type { ProjectManagementConnectorJob } from '../src/domain/types';

export interface PostgresQueryResult<Row = unknown> {
  rows: Row[];
}

export interface PostgresQueryClient {
  query: <Row = unknown>(sql: string, params?: unknown[]) => Promise<PostgresQueryResult<Row>>;
}

export interface PostgresProductionMigration {
  id:
    | '001_resource_rows'
    | '002_operational_tables'
    | '003_rbac_and_credentials'
    | '004_runtime_fact_tables'
    | '005_outbox_claim_indexes'
    | '006_tenant_workspace_rls_policies'
    | '007_project_status_polling_runs'
    | '008_role_binding_status'
    | '009_connector_job_claim_indexes'
    | '010_connector_worker_runs'
    | '011_workflow_outbox_worker_run_operational_counts'
    | '012_connector_worker_run_operational_counts'
    | '013_connector_remediation_records'
    | '014_enterprise_query_indexes'
    | '015_assistant_conversations';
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
  excludedTargetSystems?: WorkflowOutboxTargetSystem[];
  leaseSeconds?: number;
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

export interface PostgresOutboxReplayOptions {
  actor: string;
  client: PostgresQueryClient;
  itemId: string;
  now: string;
  reason: string;
  tenantId: string;
  workspaceId: string;
}

export interface PostgresConnectorJobClaimOptions {
  client: PostgresQueryClient;
  leaseSeconds?: number;
  tenantId: string;
  workspaceId: string;
  workerId: string;
  now: string;
  limit: number;
}

export interface PostgresConnectorJobDeadLetterOptions {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
  jobId: string;
  errorCode: string;
  errorMessage: string;
  now: string;
}

export interface PostgresConnectorJobFailureOptions {
  client: PostgresQueryClient;
  tenantId: string;
  workspaceId: string;
  jobId: string;
  errorCode: string;
  errorMessage: string;
  now: string;
}

export interface PostgresConnectorJobReplayOptions {
  actor: string;
  client: PostgresQueryClient;
  jobId: string;
  now: string;
  reason: string;
  tenantId: string;
  workspaceId: string;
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
const connectorJobLeaseSeconds = 300;
const connectorJobRetryDelaySeconds = 300;
const workflowOutboxRetryDelaySeconds = 300;
const workflowOutboxLeaseSeconds = 300;
const tenantWorkspaceScopedPostgresTables = [
  'resource_rows',
  'audit_events',
  'workflow_outbox_items',
  'connector_jobs',
  'role_bindings',
  'service_credentials',
  'knowledge_interaction_records',
  'workflow_outbox_worker_runs',
  'backend_worker_cycles',
  'agent_runtime_runs',
] as const;

const addSeconds = (isoString: string, seconds: number) =>
  new Date(Date.parse(isoString) + seconds * 1000).toISOString();

const buildTenantWorkspaceRlsPolicySql = () =>
  tenantWorkspaceScopedPostgresTables
    .map((tableName) => {
      const policyName = `${tableName}_tenant_workspace_isolation`;

      return `
DROP POLICY IF EXISTS ${policyName} ON ${tableName};
CREATE POLICY ${policyName}
  ON ${tableName}
  USING (
    tenant_id = current_setting('cognitive_os.tenant_id', true)
    AND workspace_id = current_setting('cognitive_os.workspace_id', true)
  )
  WITH CHECK (
    tenant_id = current_setting('cognitive_os.tenant_id', true)
    AND workspace_id = current_setting('cognitive_os.workspace_id', true)
  );
COMMENT ON POLICY ${policyName} ON ${tableName}
  IS 'Cognitive OS tenant/workspace RLS policy scaffold. Enable RLS after the API connection sets cognitive_os.tenant_id and cognitive_os.workspace_id.';
      `.trim();
    })
    .join('\n');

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
  status text NOT NULL DEFAULT 'active',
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
    {
      id: '004_runtime_fact_tables',
      description: 'Create typed runtime fact tables for knowledge, worker, backend cycle and agent operations.',
      sql: `
CREATE TABLE IF NOT EXISTS knowledge_interaction_records (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  interaction_id text NOT NULL,
  direction text NOT NULL,
  status text NOT NULL,
  channel_id text,
  opportunity_id text,
  knowledge_base_ref text,
  interaction_data jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, interaction_id)
);
CREATE TABLE IF NOT EXISTS workflow_outbox_worker_runs (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  run_id text NOT NULL,
  worker_id text,
  status text NOT NULL,
  heartbeat_at timestamptz,
  lease_expires_at timestamptz,
  run_data jsonb NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, run_id)
);
CREATE TABLE IF NOT EXISTS backend_worker_cycles (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  cycle_id text NOT NULL,
  triggered_by text NOT NULL,
  outbox_processed_count integer NOT NULL DEFAULT 0,
  connector_processed_count integer NOT NULL DEFAULT 0,
  cycle_data jsonb NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, cycle_id)
);
CREATE TABLE IF NOT EXISTS agent_runtime_runs (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  run_id text NOT NULL,
  actor text NOT NULL,
  task_kind text NOT NULL,
  status text NOT NULL,
  risk_level text NOT NULL,
  run_data jsonb NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, run_id)
);
CREATE INDEX IF NOT EXISTS workflow_outbox_worker_runs_workspace_heartbeat_idx
  ON workflow_outbox_worker_runs (tenant_id, workspace_id, heartbeat_at DESC);
CREATE INDEX IF NOT EXISTS agent_runtime_runs_workspace_status_idx
  ON agent_runtime_runs (tenant_id, workspace_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS knowledge_interaction_records_workspace_status_idx
  ON knowledge_interaction_records (tenant_id, workspace_id, status, updated_at DESC);
`.trim(),
    },
    {
      id: '005_outbox_claim_indexes',
      description: 'Create expression indexes for Postgres workflow outbox worker claim queries.',
      sql: `
CREATE INDEX IF NOT EXISTS resource_rows_workflow_outbox_claim_idx
  ON resource_rows (
    tenant_id,
    workspace_id,
    ((row_data->>'status')),
    ((COALESCE(row_data->>'nextAttemptAt', row_data->>'leaseExpiresAt', ''))),
    updated_at
  )
  WHERE table_name = 'workflow_outbox_items';
      `.trim(),
    },
    {
      id: '006_tenant_workspace_rls_policies',
      description: 'Install optional tenant/workspace RLS policies for all production-scoped Postgres tables.',
      sql: buildTenantWorkspaceRlsPolicySql(),
    },
    {
      id: '007_project_status_polling_runs',
      description: 'Create typed Jira project status polling run facts for metrics, alerts and cursor audits.',
      sql: `
CREATE TABLE IF NOT EXISTS project_status_polling_runs (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  run_id text NOT NULL,
  project_package_id text NOT NULL,
  external_project_id text,
  callback_count integer NOT NULL DEFAULT 0,
  succeeded_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  last_sync_at timestamptz NOT NULL,
  next_sync_at timestamptz NOT NULL,
  run_data jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, run_id)
);
CREATE INDEX IF NOT EXISTS project_status_polling_runs_workspace_latest_idx
  ON project_status_polling_runs (tenant_id, workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS project_status_polling_runs_workspace_project_idx
  ON project_status_polling_runs (tenant_id, workspace_id, project_package_id, created_at DESC);
DROP POLICY IF EXISTS project_status_polling_runs_tenant_workspace_isolation ON project_status_polling_runs;
CREATE POLICY project_status_polling_runs_tenant_workspace_isolation
  ON project_status_polling_runs
  USING (
    tenant_id = current_setting('cognitive_os.tenant_id', true)
    AND workspace_id = current_setting('cognitive_os.workspace_id', true)
  )
  WITH CHECK (
    tenant_id = current_setting('cognitive_os.tenant_id', true)
    AND workspace_id = current_setting('cognitive_os.workspace_id', true)
  );
COMMENT ON POLICY project_status_polling_runs_tenant_workspace_isolation ON project_status_polling_runs
  IS 'Cognitive OS tenant/workspace RLS policy scaffold for Jira project status polling run facts.';
      `.trim(),
    },
    {
      id: '008_role_binding_status',
      description: 'Add first-class role binding status for RBAC disable/delete operations and audits.',
      sql: `
ALTER TABLE role_bindings
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
CREATE INDEX IF NOT EXISTS role_bindings_workspace_status_idx
  ON role_bindings (tenant_id, workspace_id, status, role);
      `.trim(),
    },
    {
      id: '009_connector_job_claim_indexes',
      description: 'Create expression indexes for Postgres connector worker claim queries.',
      sql: `
CREATE INDEX IF NOT EXISTS resource_rows_connector_job_claim_idx
  ON resource_rows (
    tenant_id,
    workspace_id,
    ((row_data->>'status')),
    ((COALESCE(row_data->>'nextRunAt', row_data->>'leaseExpiresAt', ''))),
    updated_at
  )
  WHERE table_name = 'connector_jobs';
      `.trim(),
    },
    {
      id: '010_connector_worker_runs',
      description: 'Create typed connector worker run facts for durable connector worker observability.',
      sql: `
CREATE TABLE IF NOT EXISTS connector_worker_runs (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  run_id text NOT NULL,
  worker_id text NOT NULL,
  status text NOT NULL,
  claimed_count integer NOT NULL DEFAULT 0,
  processed_count integer NOT NULL DEFAULT 0,
  succeeded_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  blocked_count integer NOT NULL DEFAULT 0,
  dead_letter_count integer NOT NULL DEFAULT 0,
  heartbeat_at timestamptz,
  lease_expires_at timestamptz,
  run_data jsonb NOT NULL,
  started_at timestamptz NOT NULL,
  completed_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, run_id)
);
CREATE INDEX IF NOT EXISTS connector_worker_runs_workspace_heartbeat_idx
  ON connector_worker_runs (tenant_id, workspace_id, heartbeat_at DESC);
DROP POLICY IF EXISTS connector_worker_runs_tenant_workspace_isolation ON connector_worker_runs;
CREATE POLICY connector_worker_runs_tenant_workspace_isolation
  ON connector_worker_runs
  USING (
    tenant_id = current_setting('cognitive_os.tenant_id', true)
    AND workspace_id = current_setting('cognitive_os.workspace_id', true)
  )
  WITH CHECK (
    tenant_id = current_setting('cognitive_os.tenant_id', true)
    AND workspace_id = current_setting('cognitive_os.workspace_id', true)
  );
COMMENT ON POLICY connector_worker_runs_tenant_workspace_isolation ON connector_worker_runs
  IS 'Cognitive OS tenant/workspace RLS policy scaffold for durable connector worker run facts.';
      `.trim(),
    },
    {
      id: '011_workflow_outbox_worker_run_operational_counts',
      description: 'Add first-class operational counts to workflow outbox worker run facts.',
      sql: `
ALTER TABLE workflow_outbox_worker_runs
  ADD COLUMN IF NOT EXISTS claimed_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS processed_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS succeeded_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS failed_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS blocked_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS dead_letter_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS retry_scheduled_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS queue_depth_at_start integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS queue_depth_at_end integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS workflow_outbox_worker_runs_workspace_status_idx
  ON workflow_outbox_worker_runs (tenant_id, workspace_id, status, updated_at DESC);
      `.trim(),
    },
    {
      id: '012_connector_worker_run_operational_counts',
      description: 'Add first-class operational counts to connector worker run facts.',
      sql: `
ALTER TABLE connector_worker_runs
  ADD COLUMN IF NOT EXISTS retry_scheduled_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS queue_depth_at_start integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS queue_depth_at_end integer NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS connector_worker_runs_workspace_status_idx
  ON connector_worker_runs (tenant_id, workspace_id, status, updated_at DESC);
      `.trim(),
    },
    {
      id: '013_connector_remediation_records',
      description: 'Create typed connector remediation records for dead-letter and failure operations.',
      sql: `
CREATE TABLE IF NOT EXISTS connector_remediation_records (
  tenant_id text NOT NULL,
  workspace_id text NOT NULL,
  record_id text NOT NULL,
  job_id text NOT NULL,
  target_system text NOT NULL,
  status text NOT NULL,
  remediation_kind text NOT NULL,
  error_class_label text NOT NULL,
  error_code text,
  actor text NOT NULL,
  replay_triggered boolean NOT NULL DEFAULT false,
  replay_job_status text,
  record_data jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, workspace_id, record_id)
);
CREATE INDEX IF NOT EXISTS connector_remediation_records_workspace_job_idx
  ON connector_remediation_records (tenant_id, workspace_id, job_id, created_at DESC);
CREATE INDEX IF NOT EXISTS connector_remediation_records_workspace_status_idx
  ON connector_remediation_records (tenant_id, workspace_id, status, remediation_kind, updated_at DESC);
DROP POLICY IF EXISTS connector_remediation_records_tenant_workspace_isolation ON connector_remediation_records;
CREATE POLICY connector_remediation_records_tenant_workspace_isolation
  ON connector_remediation_records
  USING (
    tenant_id = current_setting('cognitive_os.tenant_id', true)
    AND workspace_id = current_setting('cognitive_os.workspace_id', true)
  )
  WITH CHECK (
    tenant_id = current_setting('cognitive_os.tenant_id', true)
    AND workspace_id = current_setting('cognitive_os.workspace_id', true)
  );
COMMENT ON POLICY connector_remediation_records_tenant_workspace_isolation ON connector_remediation_records
  IS 'Cognitive OS tenant/workspace RLS policy scaffold for connector remediation records.';
      `.trim(),
    },
    {
      id: '014_enterprise_query_indexes',
      description: 'Add enterprise query indexes for paginated audit exports, permission-scoped resources and operator dashboards.',
      sql: `
CREATE INDEX IF NOT EXISTS audit_events_workspace_created_idx
  ON audit_events (tenant_id, workspace_id, created_at DESC, event_id);
CREATE INDEX IF NOT EXISTS audit_events_workspace_action_created_idx
  ON audit_events (tenant_id, workspace_id, action, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_workspace_target_created_idx
  ON audit_events (tenant_id, workspace_id, target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS workflow_outbox_items_workspace_status_due_idx
  ON workflow_outbox_items (tenant_id, workspace_id, status, next_attempt_at, updated_at DESC);
CREATE INDEX IF NOT EXISTS workflow_outbox_items_workspace_kind_status_idx
  ON workflow_outbox_items (tenant_id, workspace_id, kind, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS workflow_outbox_items_workspace_idempotency_idx
  ON workflow_outbox_items (tenant_id, workspace_id, idempotency_key);
CREATE INDEX IF NOT EXISTS connector_jobs_workspace_status_due_idx
  ON connector_jobs (tenant_id, workspace_id, status, next_run_at, updated_at DESC);
CREATE INDEX IF NOT EXISTS connector_jobs_workspace_target_status_idx
  ON connector_jobs (tenant_id, workspace_id, target_system, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS connector_jobs_workspace_idempotency_idx
  ON connector_jobs (tenant_id, workspace_id, idempotency_key);
CREATE INDEX IF NOT EXISTS backend_worker_cycles_workspace_latest_idx
  ON backend_worker_cycles (tenant_id, workspace_id, completed_at DESC, started_at DESC);
CREATE INDEX IF NOT EXISTS resource_rows_channel_scope_updated_idx
  ON resource_rows (
    tenant_id,
    workspace_id,
    table_name,
    ((row_data->>'channelId')),
    updated_at DESC
  )
  WHERE table_name IN (
    'channel_messages',
    'channel_members',
    'channel_threads',
    'channel_discussions',
    'channel_pinned_items',
    'channel_canvases',
    'channel_canvas_blocks',
    'channel_lists',
    'channel_list_items',
    'channel_huddle_notes',
    'cognitive_diffs',
    'channel_knowledge_packets',
    'notification_delivery_intents',
    'notification_delivery_receipts'
  );
CREATE INDEX IF NOT EXISTS resource_rows_workflow_run_status_idx
  ON resource_rows (
    tenant_id,
    workspace_id,
    ((row_data->>'channelId')),
    ((row_data->>'status')),
    updated_at DESC
  )
  WHERE table_name = 'channel_workflow_runs';
      `.trim(),
    },
    {
      id: '015_assistant_conversations',
      description:
        'Create per-actor personal AI assistant conversations and messages for the personal-workspace assistant.',
      sql: `
CREATE TABLE IF NOT EXISTS assistant_conversations (
  tenant_id text NOT NULL,
  actor text NOT NULL,
  conversation_id text NOT NULL,
  title text NOT NULL,
  agent_id text,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_message_at timestamptz,
  PRIMARY KEY (tenant_id, actor, conversation_id)
);
CREATE INDEX IF NOT EXISTS assistant_conversations_actor_updated_idx
  ON assistant_conversations (tenant_id, actor, archived, last_message_at DESC, updated_at DESC);
CREATE TABLE IF NOT EXISTS assistant_messages (
  tenant_id text NOT NULL,
  actor text NOT NULL,
  conversation_id text NOT NULL,
  message_id text NOT NULL,
  role text NOT NULL,
  content text NOT NULL,
  execution_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, actor, conversation_id, message_id)
);
CREATE INDEX IF NOT EXISTS assistant_messages_conversation_created_idx
  ON assistant_messages (tenant_id, actor, conversation_id, created_at, message_id);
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

interface TypedRuntimeFactUpsert {
  sql: string;
  params: unknown[];
}

const asRuntimeRecord = (row: unknown) =>
  row && typeof row === 'object' && !Array.isArray(row) ? (row as Record<string, unknown>) : {};

const runtimeString = (row: Record<string, unknown>, key: string, fallback = '') => {
  const value = row[key];

  return typeof value === 'string' ? value : fallback;
};

const runtimeOptionalString = (row: Record<string, unknown>, key: string) => {
  const value = row[key];

  return typeof value === 'string' ? value : null;
};

const runtimeNumber = (row: Record<string, unknown>, key: string, fallback = 0) => {
  const value = row[key];

  return typeof value === 'number' ? value : fallback;
};

const runtimeBoolean = (row: Record<string, unknown>, key: string, fallback = false) => {
  const value = row[key];

  return typeof value === 'boolean' ? value : fallback;
};

const runtimeStringArray = (row: Record<string, unknown>, key: string) => {
  const value = row[key];

  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
};

const buildProjectStatusPollingRunTypedUpsert = ({
  row,
  tenantId,
  workspaceId,
}: {
  row: unknown;
  tenantId: string;
  workspaceId: string;
}): TypedRuntimeFactUpsert | undefined => {
  const record = asRuntimeRecord(row);

  if (record.action !== 'project_management.status_polling_run') {
    return undefined;
  }

  const metadata = asRuntimeRecord(record.metadata);
  const runId = runtimeString(record, 'id');
  const projectPackageId = runtimeString(metadata, 'projectPackageId');
  const lastSyncAt = runtimeString(metadata, 'lastSyncAt');
  const nextSyncAt = runtimeString(metadata, 'nextSyncAt');

  if (!runId || !projectPackageId || !lastSyncAt || !nextSyncAt) {
    return undefined;
  }

  return {
    sql: `
INSERT INTO project_status_polling_runs (
  tenant_id,
  workspace_id,
  run_id,
  project_package_id,
  external_project_id,
  callback_count,
  succeeded_count,
  failed_count,
  last_sync_at,
  next_sync_at,
  run_data,
  created_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamptz, $10::timestamptz, $11::jsonb, $12::timestamptz)
ON CONFLICT (tenant_id, workspace_id, run_id)
DO UPDATE SET
  project_package_id = EXCLUDED.project_package_id,
  external_project_id = EXCLUDED.external_project_id,
  callback_count = EXCLUDED.callback_count,
  succeeded_count = EXCLUDED.succeeded_count,
  failed_count = EXCLUDED.failed_count,
  last_sync_at = EXCLUDED.last_sync_at,
  next_sync_at = EXCLUDED.next_sync_at,
  run_data = EXCLUDED.run_data,
  created_at = EXCLUDED.created_at
      `.trim(),
    params: [
      tenantId,
      workspaceId,
      runId,
      projectPackageId,
      runtimeOptionalString(metadata, 'externalProjectId'),
      runtimeNumber(metadata, 'callbackCount'),
      runtimeNumber(metadata, 'succeededCount'),
      runtimeNumber(metadata, 'failedCount'),
      lastSyncAt,
      nextSyncAt,
      row,
      runtimeString(record, 'createdAt'),
    ],
  };
};

const buildWorkflowOutboxItemTypedUpsert = ({
  now,
  row,
  tenantId,
  workspaceId,
}: {
  now: string;
  row: unknown;
  tenantId: string;
  workspaceId: string;
}): TypedRuntimeFactUpsert | undefined => {
  const record = asRuntimeRecord(row);
  const id = runtimeString(record, 'id');

  if (!id) {
    return undefined;
  }

  return {
    sql: `
INSERT INTO workflow_outbox_items (
  tenant_id,
  workspace_id,
  item_id,
  status,
  kind,
  idempotency_key,
  item_data,
  next_attempt_at,
  updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::timestamptz, $9::timestamptz)
ON CONFLICT (tenant_id, workspace_id, item_id)
DO UPDATE SET
  status = EXCLUDED.status,
  kind = EXCLUDED.kind,
  idempotency_key = EXCLUDED.idempotency_key,
  item_data = EXCLUDED.item_data,
  next_attempt_at = EXCLUDED.next_attempt_at,
  updated_at = EXCLUDED.updated_at
    `.trim(),
    params: [
      tenantId,
      workspaceId,
      id,
      runtimeString(record, 'status'),
      runtimeString(record, 'kind'),
      runtimeString(record, 'idempotencyKey'),
      row,
      runtimeOptionalString(record, 'nextAttemptAt'),
      runtimeString(record, 'updatedAt', now),
    ],
  };
};

const buildTypedOperationalFactUpsert = ({
  now,
  row,
  tableName,
  tenantId,
  workspaceId,
}: {
  now: string;
  row: unknown;
  tableName: ResourceTableName;
  tenantId: string;
  workspaceId: string;
}): TypedRuntimeFactUpsert | undefined => {
  const record = asRuntimeRecord(row);
  const id = runtimeString(record, 'id');

  if (!id) {
    return undefined;
  }

  if (tableName === 'audit_events') {
    return {
      sql: `
INSERT INTO audit_events (
  tenant_id,
  workspace_id,
  event_id,
  action,
  actor,
  target_type,
  target_id,
  event_data,
  created_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::timestamptz)
ON CONFLICT (tenant_id, workspace_id, event_id)
DO UPDATE SET
  action = EXCLUDED.action,
  actor = EXCLUDED.actor,
  target_type = EXCLUDED.target_type,
  target_id = EXCLUDED.target_id,
  event_data = EXCLUDED.event_data,
  created_at = EXCLUDED.created_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'action'),
        runtimeString(record, 'actor'),
        runtimeString(record, 'targetType'),
        runtimeString(record, 'targetId'),
        row,
        runtimeString(record, 'createdAt', now),
      ],
    };
  }

  if (tableName === 'workflow_outbox_items') {
    return buildWorkflowOutboxItemTypedUpsert({
      now,
      row,
      tenantId,
      workspaceId,
    });
  }

  if (tableName === 'connector_jobs') {
    return {
      sql: `
INSERT INTO connector_jobs (
  tenant_id,
  workspace_id,
  job_id,
  target_system,
  status,
  idempotency_key,
  job_data,
  next_run_at,
  updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::timestamptz, $9::timestamptz)
ON CONFLICT (tenant_id, workspace_id, job_id)
DO UPDATE SET
  target_system = EXCLUDED.target_system,
  status = EXCLUDED.status,
  idempotency_key = EXCLUDED.idempotency_key,
  job_data = EXCLUDED.job_data,
  next_run_at = EXCLUDED.next_run_at,
  updated_at = EXCLUDED.updated_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'targetSystem'),
        runtimeString(record, 'status'),
        runtimeString(record, 'idempotencyKey'),
        row,
        runtimeOptionalString(record, 'nextRunAt'),
        runtimeString(record, 'updatedAt', now),
      ],
    };
  }

  if (tableName === 'connector_remediation_records') {
    return {
      sql: `
INSERT INTO connector_remediation_records (
  tenant_id,
  workspace_id,
  record_id,
  job_id,
  target_system,
  status,
  remediation_kind,
  error_class_label,
  error_code,
  actor,
  replay_triggered,
  replay_job_status,
  record_data,
  created_at,
  updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::jsonb, $14::timestamptz, $15::timestamptz)
ON CONFLICT (tenant_id, workspace_id, record_id)
DO UPDATE SET
  job_id = EXCLUDED.job_id,
  target_system = EXCLUDED.target_system,
  status = EXCLUDED.status,
  remediation_kind = EXCLUDED.remediation_kind,
  error_class_label = EXCLUDED.error_class_label,
  error_code = EXCLUDED.error_code,
  actor = EXCLUDED.actor,
  replay_triggered = EXCLUDED.replay_triggered,
  replay_job_status = EXCLUDED.replay_job_status,
  record_data = EXCLUDED.record_data,
  created_at = EXCLUDED.created_at,
  updated_at = EXCLUDED.updated_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'jobId'),
        runtimeString(record, 'targetSystem'),
        runtimeString(record, 'status'),
        runtimeString(record, 'remediationKind'),
        runtimeString(record, 'errorClassLabel'),
        runtimeOptionalString(record, 'errorCode'),
        runtimeString(record, 'actor'),
        runtimeBoolean(record, 'replayTriggered'),
        runtimeOptionalString(record, 'replayJobStatus'),
        row,
        runtimeString(record, 'createdAt', now),
        runtimeString(record, 'updatedAt', now),
      ],
    };
  }

  if (tableName === 'service_credentials') {
    return {
      sql: `
INSERT INTO service_credentials (
  tenant_id,
  workspace_id,
  credential_id,
  service_account_id,
  secret_ref,
  scopes,
  credential_data,
  created_at,
  rotated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::timestamptz, $9::timestamptz)
ON CONFLICT (tenant_id, workspace_id, credential_id)
DO UPDATE SET
  service_account_id = EXCLUDED.service_account_id,
  secret_ref = EXCLUDED.secret_ref,
  scopes = EXCLUDED.scopes,
  credential_data = EXCLUDED.credential_data,
  rotated_at = EXCLUDED.rotated_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'serviceAccountId'),
        runtimeString(record, 'secretRef'),
        runtimeStringArray(record, 'scopes'),
        row,
        runtimeString(record, 'createdAt', now),
        runtimeOptionalString(record, 'rotatedAt'),
      ],
    };
  }

  if (tableName === 'role_bindings') {
    const scope = asRuntimeRecord(record.scope);

    return {
      sql: `
INSERT INTO role_bindings (
  tenant_id,
  workspace_id,
  binding_id,
  principal_id,
  principal_type,
  role,
  status,
  scope_type,
  scope_id,
  binding_data,
  created_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::timestamptz)
ON CONFLICT (tenant_id, workspace_id, binding_id)
DO UPDATE SET
  principal_id = EXCLUDED.principal_id,
  principal_type = EXCLUDED.principal_type,
  role = EXCLUDED.role,
  status = EXCLUDED.status,
  scope_type = EXCLUDED.scope_type,
  scope_id = EXCLUDED.scope_id,
  binding_data = EXCLUDED.binding_data
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'principalId'),
        runtimeString(record, 'principalType'),
        runtimeString(record, 'role'),
        runtimeString(record, 'status', 'active'),
        runtimeString(scope, 'type'),
        runtimeString(scope, 'id'),
        row,
        runtimeString(record, 'createdAt', now),
      ],
    };
  }

  return undefined;
};

const buildTypedRuntimeFactUpsert = ({
  now,
  row,
  tableName,
  tenantId,
  workspaceId,
}: {
  now: string;
  row: unknown;
  tableName: ResourceTableName;
  tenantId: string;
  workspaceId: string;
}): TypedRuntimeFactUpsert | undefined => {
  const record = asRuntimeRecord(row);
  const id = runtimeString(record, 'id');

  if (!id) {
    return undefined;
  }

  if (tableName === 'knowledge_interaction_records') {
    return {
      sql: `
INSERT INTO knowledge_interaction_records (
  tenant_id,
  workspace_id,
  interaction_id,
  direction,
  status,
  channel_id,
  opportunity_id,
  knowledge_base_ref,
  interaction_data,
  created_at,
  updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::timestamptz, $11::timestamptz)
ON CONFLICT (tenant_id, workspace_id, interaction_id)
DO UPDATE SET
  direction = EXCLUDED.direction,
  status = EXCLUDED.status,
  channel_id = EXCLUDED.channel_id,
  opportunity_id = EXCLUDED.opportunity_id,
  knowledge_base_ref = EXCLUDED.knowledge_base_ref,
  interaction_data = EXCLUDED.interaction_data,
  created_at = EXCLUDED.created_at,
  updated_at = EXCLUDED.updated_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'direction'),
        runtimeString(record, 'status'),
        runtimeOptionalString(record, 'channelId'),
        runtimeOptionalString(record, 'opportunityId'),
        runtimeOptionalString(record, 'knowledgeBaseRef'),
        row,
        runtimeString(record, 'createdAt', now),
        runtimeString(record, 'updatedAt', runtimeString(record, 'completedAt', now)),
      ],
    };
  }

  if (tableName === 'workflow_outbox_worker_runs') {
    return {
      sql: `
INSERT INTO workflow_outbox_worker_runs (
  tenant_id,
  workspace_id,
  run_id,
  worker_id,
  status,
  claimed_count,
  processed_count,
  succeeded_count,
  failed_count,
  blocked_count,
  dead_letter_count,
  retry_scheduled_count,
  queue_depth_at_start,
  queue_depth_at_end,
  heartbeat_at,
  lease_expires_at,
  run_data,
  started_at,
  completed_at,
  updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::timestamptz, $16::timestamptz, $17::jsonb, $18::timestamptz, $19::timestamptz, $20::timestamptz)
ON CONFLICT (tenant_id, workspace_id, run_id)
DO UPDATE SET
  worker_id = EXCLUDED.worker_id,
  status = EXCLUDED.status,
  claimed_count = EXCLUDED.claimed_count,
  processed_count = EXCLUDED.processed_count,
  succeeded_count = EXCLUDED.succeeded_count,
  failed_count = EXCLUDED.failed_count,
  blocked_count = EXCLUDED.blocked_count,
  dead_letter_count = EXCLUDED.dead_letter_count,
  retry_scheduled_count = EXCLUDED.retry_scheduled_count,
  queue_depth_at_start = EXCLUDED.queue_depth_at_start,
  queue_depth_at_end = EXCLUDED.queue_depth_at_end,
  heartbeat_at = EXCLUDED.heartbeat_at,
  lease_expires_at = EXCLUDED.lease_expires_at,
  run_data = EXCLUDED.run_data,
  started_at = EXCLUDED.started_at,
  completed_at = EXCLUDED.completed_at,
  updated_at = EXCLUDED.updated_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'workerId', runtimeString(record, 'triggeredBy')),
        runtimeString(record, 'status'),
        runtimeNumber(record, 'claimedCount', runtimeNumber(record, 'processedCount')),
        runtimeNumber(record, 'processedCount'),
        runtimeNumber(record, 'succeededCount'),
        runtimeNumber(record, 'failedCount'),
        runtimeNumber(record, 'blockedCount'),
        runtimeNumber(record, 'deadLetterCount'),
        runtimeNumber(record, 'retryScheduledCount'),
        runtimeNumber(record, 'queueDepthAtStart'),
        runtimeNumber(record, 'queueDepthAtEnd'),
        runtimeString(record, 'heartbeatAt', runtimeString(record, 'completedAt', runtimeString(record, 'startedAt', now))),
        runtimeOptionalString(record, 'leaseExpiresAt'),
        row,
        runtimeString(record, 'startedAt', now),
        runtimeString(record, 'completedAt', now),
        now,
      ],
    };
  }

  if (tableName === 'connector_worker_runs') {
    return {
      sql: `
INSERT INTO connector_worker_runs (
  tenant_id,
  workspace_id,
  run_id,
  worker_id,
  status,
  claimed_count,
  processed_count,
  succeeded_count,
  failed_count,
  blocked_count,
  dead_letter_count,
  retry_scheduled_count,
  queue_depth_at_start,
  queue_depth_at_end,
  heartbeat_at,
  lease_expires_at,
  run_data,
  started_at,
  completed_at,
  updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15::timestamptz, $16::timestamptz, $17::jsonb, $18::timestamptz, $19::timestamptz, $20::timestamptz)
ON CONFLICT (tenant_id, workspace_id, run_id)
DO UPDATE SET
  worker_id = EXCLUDED.worker_id,
  status = EXCLUDED.status,
  claimed_count = EXCLUDED.claimed_count,
  processed_count = EXCLUDED.processed_count,
  succeeded_count = EXCLUDED.succeeded_count,
  failed_count = EXCLUDED.failed_count,
  blocked_count = EXCLUDED.blocked_count,
  dead_letter_count = EXCLUDED.dead_letter_count,
  retry_scheduled_count = EXCLUDED.retry_scheduled_count,
  queue_depth_at_start = EXCLUDED.queue_depth_at_start,
  queue_depth_at_end = EXCLUDED.queue_depth_at_end,
  heartbeat_at = EXCLUDED.heartbeat_at,
  lease_expires_at = EXCLUDED.lease_expires_at,
  run_data = EXCLUDED.run_data,
  started_at = EXCLUDED.started_at,
  completed_at = EXCLUDED.completed_at,
  updated_at = EXCLUDED.updated_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'workerId'),
        runtimeString(record, 'status'),
        runtimeNumber(record, 'claimedCount'),
        runtimeNumber(record, 'processedCount'),
        runtimeNumber(record, 'succeededCount'),
        runtimeNumber(record, 'failedCount'),
        runtimeNumber(record, 'blockedCount'),
        runtimeNumber(record, 'deadLetterCount'),
        runtimeNumber(record, 'retryScheduledCount'),
        runtimeNumber(record, 'queueDepthAtStart'),
        runtimeNumber(record, 'queueDepthAtEnd'),
        runtimeString(record, 'heartbeatAt', runtimeString(record, 'completedAt', runtimeString(record, 'startedAt', now))),
        runtimeOptionalString(record, 'leaseExpiresAt'),
        row,
        runtimeString(record, 'startedAt', now),
        runtimeString(record, 'completedAt', now),
        now,
      ],
    };
  }

  if (tableName === 'backend_worker_cycles') {
    return {
      sql: `
INSERT INTO backend_worker_cycles (
  tenant_id,
  workspace_id,
  cycle_id,
  triggered_by,
  outbox_processed_count,
  connector_processed_count,
  cycle_data,
  started_at,
  completed_at,
  updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::timestamptz, $9::timestamptz, $10::timestamptz)
ON CONFLICT (tenant_id, workspace_id, cycle_id)
DO UPDATE SET
  triggered_by = EXCLUDED.triggered_by,
  outbox_processed_count = EXCLUDED.outbox_processed_count,
  connector_processed_count = EXCLUDED.connector_processed_count,
  cycle_data = EXCLUDED.cycle_data,
  started_at = EXCLUDED.started_at,
  completed_at = EXCLUDED.completed_at,
  updated_at = EXCLUDED.updated_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'triggeredBy'),
        runtimeNumber(record, 'outboxProcessedCount'),
        runtimeNumber(record, 'connectorProcessedCount'),
        row,
        runtimeString(record, 'startedAt', now),
        runtimeString(record, 'completedAt', now),
        now,
      ],
    };
  }

  if (tableName === 'agent_runtime_runs') {
    return {
      sql: `
INSERT INTO agent_runtime_runs (
  tenant_id,
  workspace_id,
  run_id,
  actor,
  task_kind,
  status,
  risk_level,
  run_data,
  started_at,
  completed_at,
  updated_at
)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::timestamptz, $10::timestamptz, $11::timestamptz)
ON CONFLICT (tenant_id, workspace_id, run_id)
DO UPDATE SET
  actor = EXCLUDED.actor,
  task_kind = EXCLUDED.task_kind,
  status = EXCLUDED.status,
  risk_level = EXCLUDED.risk_level,
  run_data = EXCLUDED.run_data,
  started_at = EXCLUDED.started_at,
  completed_at = EXCLUDED.completed_at,
  updated_at = EXCLUDED.updated_at
      `.trim(),
      params: [
        tenantId,
        workspaceId,
        id,
        runtimeString(record, 'actor'),
        runtimeString(record, 'taskKind'),
        runtimeString(record, 'status'),
        runtimeString(record, 'riskLevel'),
        row,
        runtimeString(record, 'startedAt', now),
        runtimeOptionalString(record, 'completedAt'),
        now,
      ],
    };
  }

  return undefined;
};

const buildTypedResourceMirrorUpserts = ({
  now,
  row,
  tableName,
  tenantId,
  workspaceId,
}: {
  now: string;
  row: unknown;
  tableName: ResourceTableName;
  tenantId: string;
  workspaceId: string;
}): TypedRuntimeFactUpsert[] => {
  const upserts = [
    buildTypedOperationalFactUpsert({
      now,
      row,
      tableName,
      tenantId,
      workspaceId,
    }),
    buildTypedRuntimeFactUpsert({
      now,
      row,
      tableName,
      tenantId,
      workspaceId,
    }),
    tableName === 'audit_events'
      ? buildProjectStatusPollingRunTypedUpsert({
          row,
          tenantId,
          workspaceId,
        })
      : undefined,
  ];

  return upserts.filter((upsert): upsert is TypedRuntimeFactUpsert => !!upsert);
};

export const mirrorTypedResourceUpsert = async ({
  client,
  now,
  row,
  tableName,
  tenantId,
  workspaceId,
}: {
  client: PostgresQueryClient;
  now: string;
  row: unknown;
  tableName: ResourceTableName;
  tenantId: string;
  workspaceId: string;
}) => {
  const typedResourceUpserts = buildTypedResourceMirrorUpserts({
    now,
    row,
    tableName,
    tenantId,
    workspaceId,
  });

  for (const typedResourceUpsert of typedResourceUpserts) {
    await client.query(typedResourceUpsert.sql, typedResourceUpsert.params);
  }
};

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
      await mirrorTypedResourceUpsert({
        client,
        now,
        row,
        tableName,
        tenantId,
        workspaceId: database.workspaceId,
      });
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

    const now = this.now();
    const result = await this.client.query<{ row_data: ResourceRowByTable[TableName] }>(
      `
INSERT INTO resource_rows (tenant_id, workspace_id, table_name, resource_id, row_data, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5::jsonb, $6::timestamptz, $6::timestamptz)
ON CONFLICT (tenant_id, workspace_id, table_name, resource_id)
DO UPDATE SET row_data = EXCLUDED.row_data, updated_at = EXCLUDED.updated_at
RETURNING row_data
      `.trim(),
      [this.tenantId, workspaceId, tableName, resourceId, row, now],
    );
    await mirrorTypedResourceUpsert({
      client: this.client,
      now,
      row,
      tableName,
      tenantId: this.tenantId,
      workspaceId,
    });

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
  excludedTargetSystems = [],
  leaseSeconds = workflowOutboxLeaseSeconds,
  limit,
  now,
  tenantId,
  workerId,
  workspaceId,
}: PostgresOutboxClaimOptions): Promise<WorkflowOutboxItem[]> {
  const leaseExpiresAt = addSeconds(now, leaseSeconds);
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
	      OR (
	        row_data->>'status' = 'running'
	        AND COALESCE(row_data->>'leaseExpiresAt', '') <= $3
	      )
	    )
    AND (
      cardinality($7::text[]) = 0
      OR NOT (COALESCE(row_data->>'targetSystem', '') = ANY($7::text[]))
    )
  ORDER BY updated_at ASC
  LIMIT $5
  FOR UPDATE SKIP LOCKED
)
	UPDATE resource_rows
	SET row_data = jsonb_set(row_data, '{status}', '"running"'::jsonb)
	  || jsonb_build_object('claimedBy', $4::text, 'claimedAt', $3, 'leaseExpiresAt', $6::text),
	  updated_at = $3::timestamptz
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = 'workflow_outbox_items'
  AND resource_id IN (SELECT resource_id FROM claimable)
	RETURNING row_data
	    `.trim(),
    [tenantId, workspaceId, now, workerId, limit, leaseExpiresAt, excludedTargetSystems],
  );

  const items = result.rows.map((row) => ({
    ...rowData(row)!,
    claimedAt: now,
    claimedBy: workerId,
    leaseExpiresAt,
  }));

  for (const item of items) {
    await mirrorTypedResourceUpsert({
      client,
      now,
      row: item,
      tableName: 'workflow_outbox_items',
      tenantId,
      workspaceId,
    });
  }

  return items;
}

export async function claimPostgresConnectorJobs({
  client,
  leaseSeconds = connectorJobLeaseSeconds,
  limit,
  now,
  tenantId,
  workerId,
  workspaceId,
}: PostgresConnectorJobClaimOptions): Promise<ProjectManagementConnectorJob[]> {
  const leaseExpiresAt = addSeconds(now, leaseSeconds);
  const result = await client.query<{ row_data: ProjectManagementConnectorJob }>(
    `
WITH claimable AS (
  SELECT resource_id
  FROM resource_rows
  WHERE tenant_id = $1
    AND workspace_id = $2
    AND table_name = 'connector_jobs'
    AND (
      row_data->>'status' = 'queued'
      OR (
        row_data->>'status' = 'failed'
        AND COALESCE(row_data->>'retryable', 'false') = 'true'
        AND COALESCE(row_data->>'nextRunAt', '') <= $3
        AND COALESCE((row_data->>'attempt')::int, 1) < COALESCE((row_data->>'maxAttempts')::int, 3)
      )
      OR (
        row_data->>'status' = 'running'
        AND COALESCE(row_data->>'leaseExpiresAt', '') <= $3
      )
    )
  ORDER BY updated_at ASC
  LIMIT $5
  FOR UPDATE SKIP LOCKED
)
UPDATE resource_rows
SET row_data = jsonb_set(row_data, '{status}', '"running"'::jsonb)
  || jsonb_build_object(
    'claimedBy', $4::text,
    'claimedAt', $3,
    'leaseExpiresAt', $6::text,
    'retryable', false,
    'attempt',
    CASE
      WHEN row_data->>'status' = 'failed' THEN COALESCE((row_data->>'attempt')::int, 1) + 1
      ELSE COALESCE((row_data->>'attempt')::int, 1)
    END
  ),
  updated_at = $3::timestamptz
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = 'connector_jobs'
  AND resource_id IN (SELECT resource_id FROM claimable)
RETURNING row_data
    `.trim(),
    [tenantId, workspaceId, now, workerId, limit, leaseExpiresAt],
  );

  const jobs = result.rows.map((row) => ({
    ...rowData(row)!,
    claimedAt: now,
    claimedBy: workerId,
    leaseExpiresAt,
    retryable: false,
    status: 'running' as const,
  }));

  for (const job of jobs) {
    await mirrorTypedResourceUpsert({
      client,
      now,
      row: job,
      tableName: 'connector_jobs',
      tenantId,
      workspaceId,
    });
  }

  return jobs;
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

  const item = result.rows[0] ? rowData(result.rows[0]) : undefined;

  if (item) {
    await mirrorTypedResourceUpsert({
      client,
      now,
      row: item,
      tableName: 'workflow_outbox_items',
      tenantId,
      workspaceId,
    });
  }

  return item;
}

export async function markPostgresConnectorJobDeadLetter({
  client,
  errorCode,
  errorMessage,
  jobId,
  now,
  tenantId,
  workspaceId,
}: PostgresConnectorJobDeadLetterOptions): Promise<ProjectManagementConnectorJob | undefined> {
  const result = await client.query<{ row_data: ProjectManagementConnectorJob }>(
    `
UPDATE resource_rows
SET row_data = jsonb_set(row_data, '{status}', '"dead_letter"'::jsonb)
  || jsonb_build_object(
    'lastErrorCode', $5,
    'lastErrorMessage', $6,
    'deadLetteredAt', $7,
    'retryable', false,
    'blockedReason', jsonb_build_object(
      'code', 'manual_dead_letter',
      'message', $6
    )
  ) - 'nextRunAt',
  updated_at = $7::timestamptz
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = $3
  AND resource_id = $4
RETURNING row_data
    `.trim(),
    [tenantId, workspaceId, 'connector_jobs', jobId, errorCode, errorMessage, now],
  );

  const job = result.rows[0] ? rowData(result.rows[0]) : undefined;

  if (job) {
    await mirrorTypedResourceUpsert({
      client,
      now,
      row: job,
      tableName: 'connector_jobs',
      tenantId,
      workspaceId,
    });
  }

  return job;
}

export async function markPostgresConnectorJobFailure({
  client,
  errorCode,
  errorMessage,
  jobId,
  now,
  tenantId,
  workspaceId,
}: PostgresConnectorJobFailureOptions): Promise<ProjectManagementConnectorJob | undefined> {
  const nextRunAt = addSeconds(now, connectorJobRetryDelaySeconds);
  const result = await client.query<{ row_data: ProjectManagementConnectorJob }>(
    `
WITH current_row AS (
  SELECT
    resource_id,
    row_data,
    COALESCE((row_data->>'attempt')::int, 1) AS current_attempt,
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
      WHEN current_attempt >= max_attempts THEN
        (row_data || jsonb_build_object(
          'status', 'dead_letter',
          'attempt', current_attempt,
          'updatedAt', $7,
          'deadLetteredAt', $7,
          'retryable', false,
          'lastErrorCode', $5,
          'lastErrorMessage', $6,
          'blockedReason', jsonb_build_object(
            'code', 'max_attempts_exceeded',
            'message', $6
          )
        )) - 'nextRunAt'
      ELSE
        (((row_data || jsonb_build_object(
          'status', 'failed',
          'attempt', current_attempt,
          'updatedAt', $7,
          'nextRunAt', $8,
          'retryable', true,
          'lastErrorCode', $5,
          'lastErrorMessage', $6
        )) - 'deadLetteredAt') - 'blockedReason') - 'leaseExpiresAt'
    END AS row_data
  FROM current_row
)
UPDATE resource_rows
SET row_data = patched_row.row_data,
  updated_at = $7::timestamptz
FROM patched_row
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = $3
  AND resource_id = patched_row.resource_id
RETURNING resource_rows.row_data
    `.trim(),
    [tenantId, workspaceId, 'connector_jobs', jobId, errorCode, errorMessage, now, nextRunAt],
  );

  const job = result.rows[0] ? rowData(result.rows[0]) : undefined;

  if (job) {
    await mirrorTypedResourceUpsert({
      client,
      now,
      row: job,
      tableName: 'connector_jobs',
      tenantId,
      workspaceId,
    });
  }

  return job;
}

export async function replayPostgresConnectorJob({
  actor,
  client,
  jobId,
  now,
  reason,
  tenantId,
  workspaceId,
}: PostgresConnectorJobReplayOptions): Promise<ProjectManagementConnectorJob | undefined> {
  const result = await client.query<{ row_data: ProjectManagementConnectorJob }>(
    `
UPDATE resource_rows
SET row_data = (((((((((
  row_data || jsonb_build_object(
    'status', 'queued',
    'attempt', 1,
    'updatedAt', $6,
    'nextRunAt', $6,
    'retryable', false,
    'previousStatus', row_data->>'status',
    'replayedAt', $6,
    'replayedBy', $5,
    'replayReason', $7,
    'replayCount', COALESCE((row_data->>'replayCount')::int, 0) + 1
  )
) - 'deadLetteredAt') - 'blockedReason') - 'leaseExpiresAt') - 'claimedAt') - 'claimedBy') - 'lastErrorCode') - 'lastErrorMessage') - 'completedAt') - 'submittedAt',
  updated_at = $6::timestamptz
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = $3
  AND resource_id = $4
  AND row_data->>'status' IN ('failed', 'blocked', 'dead_letter')
RETURNING row_data
    `.trim(),
    [tenantId, workspaceId, 'connector_jobs', jobId, actor, now, reason],
  );

  const job = result.rows[0] ? rowData(result.rows[0]) : undefined;

  if (job) {
    await mirrorTypedResourceUpsert({
      client,
      now,
      row: job,
      tableName: 'connector_jobs',
      tenantId,
      workspaceId,
    });
  }

  return job;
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

  const item = result.rows[0] ? rowData(result.rows[0]) : undefined;

  if (item) {
    await mirrorTypedResourceUpsert({
      client,
      now,
      row: item,
      tableName: 'workflow_outbox_items',
      tenantId,
      workspaceId,
    });
  }

  return item;
}

export async function replayPostgresWorkflowOutboxItem({
  actor,
  client,
  itemId,
  now,
  reason,
  tenantId,
  workspaceId,
}: PostgresOutboxReplayOptions): Promise<WorkflowOutboxItem | undefined> {
  const result = await client.query<{ row_data: WorkflowOutboxItem }>(
    `
UPDATE resource_rows
SET row_data = ((((((
  row_data || jsonb_build_object(
    'status', 'queued',
    'attempts', 0,
    'updatedAt', $6,
    'nextAttemptAt', $6,
    'previousStatus', row_data->>'status',
    'replayedAt', $6,
    'replayedBy', $5,
    'replayReason', $7,
    'replayCount', COALESCE((row_data->>'replayCount')::int, 0) + 1
  )
) - 'deadLetteredAt') - 'blockedReason') - 'leaseExpiresAt') - 'claimedAt') - 'claimedBy') - 'completedAt',
  updated_at = $6::timestamptz
WHERE tenant_id = $1
  AND workspace_id = $2
  AND table_name = $3
  AND resource_id = $4
  AND row_data->>'status' IN ('failed', 'blocked', 'dead_letter')
RETURNING row_data
    `.trim(),
    [tenantId, workspaceId, 'workflow_outbox_items', itemId, actor, now, reason],
  );

  const item = result.rows[0] ? rowData(result.rows[0]) : undefined;

  if (item) {
    await mirrorTypedResourceUpsert({
      client,
      now,
      row: item,
      tableName: 'workflow_outbox_items',
      tenantId,
      workspaceId,
    });
  }

  return item;
}
