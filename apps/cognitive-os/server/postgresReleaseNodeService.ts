import { createPgMigrationClient, type PostgresMigrationNodeClient } from './postgresMigrationNodeService';
import {
  buildPostgresProductionMigrations,
  runPostgresProductionMigrations,
  type PostgresProductionMigration,
} from './postgresResourceRepository';

export type PostgresReleaseNodeClient = PostgresMigrationNodeClient;

export interface PostgresReleaseCommandOptions {
  connectClient?: (databaseUrl: string) => Promise<PostgresReleaseNodeClient>;
  databaseUrl?: string;
  lockKey?: string;
  now?: string;
}

export interface PostgresReleaseCommandResult {
  appliedIds: PostgresProductionMigration['id'][];
  completedAt: string;
  database: 'configured';
  expectedMigrationIds: PostgresProductionMigration['id'][];
  mode: 'release';
  pendingIds: PostgresProductionMigration['id'][];
  releaseId: string;
  skippedIds: PostgresProductionMigration['id'][];
  startedAt: string;
  status: 'ready';
}

const defaultReleaseLockKey = 'cognitive_os_postgres_release';

const buildReleaseId = (now: string) => `postgres-release-${now.replace(/\D/g, '').slice(0, 14)}`;

const lockSql = 'SELECT pg_advisory_lock(hashtext($1))';
const unlockSql = 'SELECT pg_advisory_unlock(hashtext($1))';

export async function runPostgresReleaseCommand({
  connectClient = createPgMigrationClient,
  databaseUrl = process.env.DATABASE_URL,
  lockKey = process.env.DB_RELEASE_LOCK_KEY ?? defaultReleaseLockKey,
  now = new Date().toISOString(),
}: PostgresReleaseCommandOptions = {}): Promise<PostgresReleaseCommandResult> {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run the Postgres release job.');
  }

  const client = await connectClient(databaseUrl);
  const expectedMigrationIds = buildPostgresProductionMigrations().map((migration) => migration.id);

  try {
    await client.query(lockSql, [lockKey]);

    try {
      const migrationResult = await runPostgresProductionMigrations({
        client,
        now,
      });
      const completedMigrationIds = new Set([...migrationResult.appliedIds, ...migrationResult.skippedIds]);
      const pendingIds = expectedMigrationIds.filter((migrationId) => !completedMigrationIds.has(migrationId));

      if (pendingIds.length > 0) {
        throw new Error(`Postgres release job left pending migrations: ${pendingIds.join(', ')}`);
      }

      return {
        ...migrationResult,
        completedAt: now,
        database: 'configured',
        expectedMigrationIds,
        mode: 'release',
        pendingIds,
        releaseId: buildReleaseId(now),
        startedAt: now,
        status: 'ready',
      };
    } finally {
      await client.query(unlockSql, [lockKey]);
    }
  } finally {
    await client.end?.();
  }
}

const isMainModule = () => process.argv[1] && import.meta.url.endsWith(process.argv[1]);

if (isMainModule()) {
  runPostgresReleaseCommand()
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : 'Postgres release job failed.');
      process.exitCode = 1;
    });
}
