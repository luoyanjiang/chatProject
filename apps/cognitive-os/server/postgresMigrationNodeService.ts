import {
  buildPostgresProductionMigrations,
  runPostgresProductionMigrations,
  seedPostgresResourceRows,
  type PostgresProductionMigrationRunResult,
  type PostgresResourceSeedResult,
  type PostgresQueryClient,
} from './postgresResourceRepository';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { buildResourceDatabaseFromSnapshot } from './resourceRepository';

export type PostgresMigrationMode = 'plan' | 'apply' | 'seed-demo';

export interface PostgresMigrationNodeClient extends PostgresQueryClient {
  end?: () => Promise<void> | void;
}

export interface PostgresMigrationCommandOptions {
  connectClient?: (databaseUrl: string) => Promise<PostgresMigrationNodeClient>;
  databaseUrl?: string;
  mode: PostgresMigrationMode;
  now?: string;
  tenantId?: string;
  workspaceId?: string;
}

export interface PostgresMigrationCommandResult extends PostgresProductionMigrationRunResult {
  mode: PostgresMigrationMode;
  seedResult?: PostgresResourceSeedResult;
  sql?: string;
}

const migrationLedgerSql = `
CREATE TABLE IF NOT EXISTS cognitive_os_schema_migrations (
  migration_id text PRIMARY KEY,
  description text NOT NULL,
  applied_at timestamptz NOT NULL
)
`.trim();

export function buildPostgresMigrationSqlBundle() {
  return [
    '-- Cognitive OS production migration ledger',
    migrationLedgerSql,
    ...buildPostgresProductionMigrations().flatMap((migration) => [
      '',
      `-- ${migration.id}: ${migration.description}`,
      migration.sql,
    ]),
  ].join('\n');
}

export async function createPgMigrationClient(databaseUrl: string): Promise<PostgresMigrationNodeClient> {
  const pgModuleName = 'pg';
  const pgModule = (await import(pgModuleName)) as {
    Client: new (options: { connectionString: string }) => PostgresMigrationNodeClient & {
      connect: () => Promise<void>;
    };
  };
  const client = new pgModule.Client({ connectionString: databaseUrl });

  await client.connect();

  return client;
}

export async function runPostgresMigrationCommand({
  connectClient = createPgMigrationClient,
  databaseUrl = process.env.DATABASE_URL,
  mode,
  now = new Date().toISOString(),
  tenantId = process.env.TENANT_ID ?? 'default',
  workspaceId = process.env.WORKSPACE_ID ?? 'default',
}: PostgresMigrationCommandOptions): Promise<PostgresMigrationCommandResult> {
  if (mode === 'plan') {
    return {
      appliedIds: [],
      mode,
      skippedIds: [],
      sql: buildPostgresMigrationSqlBundle(),
    };
  }

  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to apply Postgres migrations.');
  }

  const client = await connectClient(databaseUrl);

  try {
    const migrationResult = await runPostgresProductionMigrations({
      client,
      now,
    });

    if (mode === 'seed-demo') {
      return {
        ...migrationResult,
        mode,
        seedResult: await seedPostgresResourceRows({
          client,
          database: buildResourceDatabaseFromSnapshot({
            now,
            snapshot: createInitialCognitiveOsSnapshot(now),
            workspaceId,
          }),
          now,
          tenantId,
        }),
      };
    }

    return {
      ...migrationResult,
      mode,
    };
  } finally {
    await client.end?.();
  }
}

const isMainModule = () => process.argv[1] && import.meta.url.endsWith(process.argv[1]);

if (isMainModule()) {
  const mode = process.argv[2] === 'apply' ? 'apply' : process.argv[2] === 'seed-demo' ? 'seed-demo' : 'plan';

  runPostgresMigrationCommand({ mode })
    .then((result) => {
      if (result.sql) {
        console.log(result.sql);
        return;
      }

      console.log(
        JSON.stringify(
          {
            appliedIds: result.appliedIds,
            seedResult: result.seedResult,
            skippedIds: result.skippedIds,
          },
          null,
          2,
        ),
      );
    })
    .catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : 'Postgres migration failed.');
      process.exitCode = 1;
    });
}
