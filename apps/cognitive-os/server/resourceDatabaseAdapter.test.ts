import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { MemoryResourceDatabaseAdapter } from './resourceDatabaseAdapter';
import type { CognitiveOsResourceRepository } from './resourceRepository';

describe('resource database adapter', () => {
  it('applies migrations, seeds from snapshots, and reads collections by workspace', async () => {
    const adapter = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T16:00:00.000Z',
    });
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');

    await adapter.migrate();
    await adapter.seedWorkspace('ws-db', snapshot);
    const channels = await adapter.list('ws-db', 'channels');
    const idea = await adapter.get('ws-db', 'ideas', 'idea-roi');
    const state = await adapter.describe();

    expect(state.appliedMigrations).toEqual([
      {
        id: '001_resource_tables',
        appliedAt: '2026-05-21T16:00:00.000Z',
        description: 'Create normalized Cognitive OS resource tables.',
      },
    ]);
    expect(channels.map((channel) => channel.id)).toContain('channel-sales');
    expect(idea).toMatchObject({
      id: 'idea-roi',
      title: '行业化 ROI 证明材料',
    });
    expect(state.workspaces).toEqual(['ws-db']);
  });

  it('implements the resource repository port with mutable upserts and read-only guards', async () => {
    const adapter = new MemoryResourceDatabaseAdapter({
      now: () => '2026-05-21T16:10:00.000Z',
    });
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    await adapter.seedWorkspace('ws-repository-port', snapshot);
    const repository: CognitiveOsResourceRepository = adapter;

    const updated = await repository.upsert('ws-repository-port', 'channels', {
      ...snapshot.channels[0],
      summary: 'Memory resource database 已经接管资源写入。',
    });
    const detail = await repository.get('ws-repository-port', 'channels', snapshot.channels[0].id);
    const channels = await repository.list('ws-repository-port', 'channels');
    const database = await repository.loadDatabase('ws-repository-port');

    expect(updated).toMatchObject({
      id: snapshot.channels[0].id,
      summary: 'Memory resource database 已经接管资源写入。',
    });
    expect(detail).toMatchObject(updated);
    expect(channels[0]).toMatchObject(updated);
    expect(database.updatedAt).toBe('2026-05-21T16:10:00.000Z');
    expect(repository.buildDailyPartitionKey()).toBe('2026-05-21');
    await expect(
      repository.upsert('ws-repository-port', 'project_initiation_packages', {
        ...database.tables.project_initiation_packages.rows['pip-idea-roi'],
        status: 'approved',
      }),
    ).rejects.toThrow('read-only');
  });
});
