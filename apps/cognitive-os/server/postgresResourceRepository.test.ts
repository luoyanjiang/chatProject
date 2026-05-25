import { describe, expect, it } from 'vitest';
import {
  PostgresResourceRepository,
  buildPostgresProductionMigrations,
  claimPostgresWorkflowOutboxItems,
  markPostgresWorkflowOutboxDeadLetter,
  markPostgresWorkflowOutboxFailure,
  runPostgresProductionMigrations,
  seedPostgresResourceRows,
  type PostgresQueryClient,
} from './postgresResourceRepository';
import { buildResourceDatabaseFromSnapshot, resourceTableNames } from './resourceRepository';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import type { Channel } from '../src/domain/types';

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

describe('Postgres resource repository', () => {
  it('builds production migrations for resource rows, audit, outbox, connectors, RBAC and credentials', () => {
    const migrations = buildPostgresProductionMigrations();

    expect(migrations.map((migration) => migration.id)).toEqual([
      '001_resource_rows',
      '002_operational_tables',
      '003_rbac_and_credentials',
    ]);
    expect(migrations[0].sql).toContain('CREATE TABLE IF NOT EXISTS resource_rows');
    expect(migrations[1].sql).toContain('CREATE TABLE IF NOT EXISTS workflow_outbox_items');
    expect(migrations[1].sql).toContain('CREATE TABLE IF NOT EXISTS connector_jobs');
    expect(migrations[2].sql).toContain('CREATE TABLE IF NOT EXISTS role_bindings');
    expect(migrations[2].sql).toContain('CREATE TABLE IF NOT EXISTS service_credentials');
  });

  it('applies pending production migrations through an idempotent schema migration ledger', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push([], [{ migration_id: '001_resource_rows' }]);

    const result = await runPostgresProductionMigrations({
      client,
      now: '2026-05-25T13:00:00.000Z',
    });

    expect(result).toEqual({
      appliedIds: ['002_operational_tables', '003_rbac_and_credentials'],
      skippedIds: ['001_resource_rows'],
    });
    expect(client.calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS cognitive_os_schema_migrations');
    expect(client.calls[1].sql).toContain('SELECT migration_id');
    expect(client.calls.filter((call) => call.sql === 'BEGIN')).toHaveLength(2);
    expect(client.calls.filter((call) => call.sql === 'COMMIT')).toHaveLength(2);
    expect(client.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS workflow_outbox_items'))).toBe(true);
    expect(client.calls.some((call) => call.sql.includes('CREATE TABLE IF NOT EXISTS role_bindings'))).toBe(true);
    expect(client.calls.filter((call) => call.sql.includes('INSERT INTO cognitive_os_schema_migrations'))).toHaveLength(2);
  });

  it('scopes list, get, upsert and delete by tenant and workspace', async () => {
    const client = new RecordingPostgresClient();
    const channel: Channel = {
      id: 'channel-sales',
      aiMode: '协作',
      members: 3,
      name: '中型客户转化',
      status: 'Active',
      summary: '销售机会频道',
      type: '领域型',
    };
    client.rows.push([{ row_data: channel }], [{ row_data: channel }], [{ row_data: channel }], [{ row_data: channel }]);
    const repository = new PostgresResourceRepository({
      client,
      now: () => '2026-05-25T12:00:00.000Z',
      tenantId: 'tenant-acme',
    });

    await repository.list('ws-1', 'channels');
    await repository.get('ws-1', 'channels', channel.id);
    await repository.upsert('ws-1', 'channels', channel);
    await repository.delete('ws-1', 'channels', channel.id);

    expect(client.calls[0]).toMatchObject({
      params: ['tenant-acme', 'ws-1', 'channels'],
    });
    expect(client.calls[1]).toMatchObject({
      params: ['tenant-acme', 'ws-1', 'channels', 'channel-sales'],
    });
    expect(client.calls[2].sql).toContain('ON CONFLICT (tenant_id, workspace_id, table_name, resource_id)');
    expect(client.calls[2].params).toEqual([
      'tenant-acme',
      'ws-1',
      'channels',
      'channel-sales',
      channel,
      '2026-05-25T12:00:00.000Z',
    ]);
    expect(client.calls[3].sql).toContain('DELETE FROM resource_rows');
    expect(client.calls[3].params).toEqual(['tenant-acme', 'ws-1', 'channels', 'channel-sales']);
  });

  it('seeds all resource rows, including generated read models, into Postgres resource_rows', async () => {
    const client = new RecordingPostgresClient();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-25T13:10:00.000Z');
    const database = buildResourceDatabaseFromSnapshot({
      now: '2026-05-25T13:10:00.000Z',
      snapshot,
      workspaceId: 'ws-seed',
    });

    const result = await seedPostgresResourceRows({
      client,
      database,
      now: '2026-05-25T13:11:00.000Z',
      tenantId: 'tenant-acme',
    });

    expect(result.tableCount).toBe(resourceTableNames.length);
    expect(result.rowCount).toBeGreaterThan(0);
    expect(client.calls[0].sql).toContain('INSERT INTO resource_rows');
    expect(client.calls.some((call) => call.params[2] === 'project_initiation_packages')).toBe(true);
    expect(client.calls.some((call) => call.params[2] === 'project_handoff_payloads')).toBe(true);
    expect(client.calls.every((call) => call.params[0] === 'tenant-acme' && call.params[1] === 'ws-seed')).toBe(true);
  });

  it('claims workflow outbox rows with tenant scope and skip-locked semantics', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push([
      {
        row_data: {
          id: 'outbox-1',
          status: 'running',
        },
      },
    ]);

    const claimed = await claimPostgresWorkflowOutboxItems({
      client,
      limit: 10,
      now: '2026-05-25T12:00:00.000Z',
      tenantId: 'tenant-acme',
      workerId: 'worker-a',
      workspaceId: 'ws-1',
    });

    expect(claimed).toEqual([
      {
        id: 'outbox-1',
        status: 'running',
      },
    ]);
    expect(client.calls[0].sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(client.calls[0].sql).toContain("jsonb_set(row_data, '{status}', '\"running\"'::jsonb");
    expect(client.calls[0].params).toEqual(['tenant-acme', 'ws-1', '2026-05-25T12:00:00.000Z', 'worker-a', 10]);
  });

  it('marks workflow outbox rows as dead-letter with failure context', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push([
      {
        row_data: {
          id: 'outbox-1',
          status: 'dead_letter',
          lastErrorMessage: 'Jira 403',
        },
      },
    ]);

    const deadLetter = await markPostgresWorkflowOutboxDeadLetter({
      client,
      errorMessage: 'Jira 403',
      itemId: 'outbox-1',
      now: '2026-05-25T12:05:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(deadLetter).toMatchObject({
      id: 'outbox-1',
      status: 'dead_letter',
      lastErrorMessage: 'Jira 403',
    });
    expect(client.calls[0].sql).toContain("jsonb_set(row_data, '{status}', '\"dead_letter\"'::jsonb");
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      'workflow_outbox_items',
      'outbox-1',
      'Jira 403',
      '2026-05-25T12:05:00.000Z',
    ]);
  });

  it('marks workflow outbox failures with retry scheduling and max-attempt dead-letter handling', async () => {
    const client = new RecordingPostgresClient();
    client.rows.push(
      [
        {
          row_data: {
            id: 'outbox-retry',
            status: 'failed',
            attempts: 1,
            maxAttempts: 3,
            nextAttemptAt: '2026-05-25T12:15:00.000Z',
            lastErrorMessage: 'Jira 429',
          },
        },
      ],
      [
        {
          row_data: {
            id: 'outbox-dead',
            status: 'dead_letter',
            attempts: 3,
            maxAttempts: 3,
            deadLetteredAt: '2026-05-25T12:10:00.000Z',
            lastErrorMessage: 'Jira 403',
            blockedReason: {
              code: 'max_attempts_exceeded',
              message: 'Jira 403',
            },
          },
        },
      ],
    );

    const retryable = await markPostgresWorkflowOutboxFailure({
      client,
      errorMessage: 'Jira 429',
      itemId: 'outbox-retry',
      now: '2026-05-25T12:10:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });
    const exhausted = await markPostgresWorkflowOutboxFailure({
      client,
      errorMessage: 'Jira 403',
      itemId: 'outbox-dead',
      now: '2026-05-25T12:10:00.000Z',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(retryable).toMatchObject({
      id: 'outbox-retry',
      status: 'failed',
      attempts: 1,
      nextAttemptAt: '2026-05-25T12:15:00.000Z',
      lastErrorMessage: 'Jira 429',
    });
    expect(exhausted).toMatchObject({
      id: 'outbox-dead',
      status: 'dead_letter',
      attempts: 3,
      deadLetteredAt: '2026-05-25T12:10:00.000Z',
      blockedReason: {
        code: 'max_attempts_exceeded',
        message: 'Jira 403',
      },
    });
    expect(client.calls[0].sql).toContain("COALESCE((row_data->>'attempts')::int, 0) + 1");
    expect(client.calls[0].sql).toContain('FOR UPDATE');
    expect(client.calls[0].params).toEqual([
      'tenant-acme',
      'ws-1',
      'workflow_outbox_items',
      'outbox-retry',
      'Jira 429',
      '2026-05-25T12:10:00.000Z',
      '2026-05-25T12:15:00.000Z',
    ]);
  });
});
