import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPostgresProductionMigrations } from './postgresResourceRepository';
import { runPostgresReleaseCommand, type PostgresReleaseNodeClient } from './postgresReleaseNodeService';

class RecordingReleaseClient implements PostgresReleaseNodeClient {
  ended = false;
  calls: Array<{ sql: string; params: unknown[] }> = [];

  async query<Row = unknown>(sql: string, params: unknown[] = []) {
    this.calls.push({ sql, params });

    return {
      rows: [] as Row[],
    };
  }

  async end() {
    this.ended = true;
  }
}

describe('Postgres release node service', () => {
  it('runs production migrations under a release lock and returns an audit-safe readiness summary', async () => {
    const client = new RecordingReleaseClient();
    const expectedMigrationIds = buildPostgresProductionMigrations().map((migration) => migration.id);

    const result = await runPostgresReleaseCommand({
      connectClient: async () => client,
      databaseUrl: 'postgres://user:secret@localhost:5432/cognitive_os',
      lockKey: 'cognitive_os_release_test',
      now: '2026-05-27T08:30:00.000Z',
    });

    expect(result).toMatchObject({
      appliedIds: expectedMigrationIds,
      database: 'configured',
      expectedMigrationIds,
      mode: 'release',
      pendingIds: [],
      skippedIds: [],
      status: 'ready',
    });
    expect(JSON.stringify(result)).not.toContain('secret');
    expect(client.calls[0]).toEqual({
      sql: 'SELECT pg_advisory_lock(hashtext($1))',
      params: ['cognitive_os_release_test'],
    });
    expect(client.calls.at(-1)).toEqual({
      sql: 'SELECT pg_advisory_unlock(hashtext($1))',
      params: ['cognitive_os_release_test'],
    });
    expect(client.ended).toBe(true);
  });

  it('fails clearly before connecting when DATABASE_URL is missing', async () => {
    const client = new RecordingReleaseClient();

    await expect(
      runPostgresReleaseCommand({
        connectClient: async () => client,
        databaseUrl: '',
        now: '2026-05-27T08:31:00.000Z',
      }),
    ).rejects.toThrow('DATABASE_URL is required to run the Postgres release job.');
    expect(client.calls).toEqual([]);
  });

  it('exposes a package script for production release migrations', () => {
    const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      scripts: Record<string, string>;
    };

    expect(packageJson.scripts['db:release']).toBe('tsx server/postgresReleaseNodeService.ts');
  });
});
