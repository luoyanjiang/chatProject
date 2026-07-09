import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildPostgresMigrationSqlBundle,
  runPostgresMigrationCommand,
  type PostgresMigrationNodeClient,
} from './postgresMigrationNodeService';

class RecordingMigrationClient implements PostgresMigrationNodeClient {
  ended = false;
  calls: Array<{ sql: string; params: unknown[] }> = [];
  rows: unknown[][] = [[], []];

  async query<Row = unknown>(sql: string, params: unknown[] = []) {
    this.calls.push({ sql, params });

    return {
      rows: (this.rows.shift() ?? []) as Row[],
    };
  }

  async end() {
    this.ended = true;
  }
}

describe('Postgres migration node service', () => {
  it('builds a dry-run SQL bundle with the migration ledger and production migrations', async () => {
    const result = await runPostgresMigrationCommand({
      mode: 'plan',
      now: '2026-05-25T16:50:00.000Z',
    });

    expect(result).toMatchObject({
      appliedIds: [],
      mode: 'plan',
      skippedIds: [],
    });
    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS cognitive_os_schema_migrations');
    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS resource_rows');
    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS service_credentials');
    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS agent_runtime_runs');
    expect(result.sql).toContain('CREATE TABLE IF NOT EXISTS project_status_polling_runs');
    expect(buildPostgresMigrationSqlBundle()).toContain('-- 001_resource_rows');
  });

  it('requires DATABASE_URL for apply mode and closes the pg client after migration', async () => {
    const client = new RecordingMigrationClient();
    const missingDatabaseUrl = runPostgresMigrationCommand({
      connectClient: async () => client,
      mode: 'apply',
      now: '2026-05-25T16:51:00.000Z',
    });

    await expect(missingDatabaseUrl).rejects.toThrow('DATABASE_URL is required to apply Postgres migrations.');

    const applied = await runPostgresMigrationCommand({
      connectClient: async () => client,
      databaseUrl: 'postgres://user:pass@localhost:5432/cognitive_os',
      mode: 'apply',
      now: '2026-05-25T16:51:00.000Z',
    });

    expect(applied).toMatchObject({
      appliedIds: [
        '001_resource_rows',
        '002_operational_tables',
        '003_rbac_and_credentials',
        '004_runtime_fact_tables',
        '005_outbox_claim_indexes',
        '006_tenant_workspace_rls_policies',
        '007_project_status_polling_runs',
        '008_role_binding_status',
        '009_connector_job_claim_indexes',
        '010_connector_worker_runs',
        '011_workflow_outbox_worker_run_operational_counts',
        '012_connector_worker_run_operational_counts',
        '013_connector_remediation_records',
        '014_enterprise_query_indexes',
        '015_assistant_conversations',
      ],
      mode: 'apply',
      skippedIds: [],
    });
    expect(client.calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS cognitive_os_schema_migrations');
    expect(client.ended).toBe(true);
  });

  it('runs migrations and seeds the demo snapshot for a workspace', async () => {
    const client = new RecordingMigrationClient();

    const result = await runPostgresMigrationCommand({
      connectClient: async () => client,
      databaseUrl: 'postgres://user:pass@localhost:5432/cognitive_os',
      mode: 'seed-demo',
      now: '2026-05-25T16:52:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-demo',
    });

    expect(result.mode).toBe('seed-demo');
    expect(result.appliedIds).toEqual([
      '001_resource_rows',
      '002_operational_tables',
      '003_rbac_and_credentials',
      '004_runtime_fact_tables',
      '005_outbox_claim_indexes',
      '006_tenant_workspace_rls_policies',
      '007_project_status_polling_runs',
      '008_role_binding_status',
      '009_connector_job_claim_indexes',
      '010_connector_worker_runs',
      '011_workflow_outbox_worker_run_operational_counts',
      '012_connector_worker_run_operational_counts',
      '013_connector_remediation_records',
      '014_enterprise_query_indexes',
      '015_assistant_conversations',
    ]);
    expect(result.seedResult?.tableCount).toBeGreaterThan(0);
    expect(result.seedResult?.rowCount).toBeGreaterThan(0);
    expect(client.calls.some((call) => call.sql.includes('INSERT INTO resource_rows'))).toBe(true);
    expect(client.calls.some((call) => call.params[1] === 'ws-demo')).toBe(true);
    expect(client.ended).toBe(true);
  });

  it('exposes package scripts for planning and applying production migrations', () => {
    const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      scripts: Record<string, string>;
    };

    expect(packageJson.scripts['db:migrations:plan']).toBe('tsx server/postgresMigrationNodeService.ts plan');
    expect(packageJson.scripts['db:migrate']).toBe('tsx server/postgresMigrationNodeService.ts apply');
    expect(packageJson.scripts['db:seed:demo']).toBe('tsx server/postgresMigrationNodeService.ts seed-demo');
  });
});
