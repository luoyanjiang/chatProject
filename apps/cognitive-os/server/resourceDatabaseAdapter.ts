import type { CognitiveOsSnapshot } from '../src/domain/mockApi';
import {
  buildResourceDatabaseFromSnapshot,
  type CognitiveOsResourceDatabase,
  type ResourceRowByTable,
  type ResourceTableName,
} from './resourceRepository';

export interface ResourceDatabaseMigration {
  id: '001_resource_tables';
  description: string;
  appliedAt: string;
}

export interface ResourceDatabaseAdapterState {
  appliedMigrations: ResourceDatabaseMigration[];
  workspaces: string[];
}

export class MemoryResourceDatabaseAdapter {
  private readonly now: () => string;
  private readonly migrations: ResourceDatabaseMigration[] = [];
  private readonly databases = new Map<string, CognitiveOsResourceDatabase>();

  constructor(options: { now?: () => string } = {}) {
    this.now = options.now ?? (() => new Date().toISOString());
  }

  async migrate(): Promise<ResourceDatabaseMigration[]> {
    if (this.migrations.some((migration) => migration.id === '001_resource_tables')) {
      return this.migrations;
    }

    const migration: ResourceDatabaseMigration = {
      id: '001_resource_tables',
      appliedAt: this.now(),
      description: 'Create normalized Cognitive OS resource tables.',
    };
    this.migrations.push(migration);

    return this.migrations;
  }

  async seedWorkspace(workspaceId: string, snapshot: CognitiveOsSnapshot): Promise<CognitiveOsResourceDatabase> {
    await this.migrate();
    const database = buildResourceDatabaseFromSnapshot({
      now: this.now(),
      snapshot,
      workspaceId,
    });
    this.databases.set(workspaceId, database);

    return database;
  }

  async list<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
  ): Promise<ResourceRowByTable[TableName][]> {
    const table = this.databases.get(workspaceId)?.tables[tableName];

    if (!table) {
      return [];
    }

    return table.order.map((id) => table.rows[id] as ResourceRowByTable[TableName]);
  }

  async get<TableName extends ResourceTableName>(
    workspaceId: string,
    tableName: TableName,
    id: string,
  ): Promise<ResourceRowByTable[TableName] | undefined> {
    return this.databases.get(workspaceId)?.tables[tableName].rows[id] as ResourceRowByTable[TableName] | undefined;
  }

  async describe(): Promise<ResourceDatabaseAdapterState> {
    return {
      appliedMigrations: this.migrations,
      workspaces: [...this.databases.keys()],
    };
  }
}
