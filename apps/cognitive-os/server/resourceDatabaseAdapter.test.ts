import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { FileResourceDatabaseAdapter, MemoryResourceDatabaseAdapter } from './resourceDatabaseAdapter';
import type { CognitiveOsResourceRepository } from './resourceRepository';

const temporaryDirectories: string[] = [];

const createTemporaryResourceDatabaseFile = async () => {
  const directory = await mkdtemp(join(tmpdir(), 'cognitive-os-resource-db-'));
  temporaryDirectories.push(directory);

  return join(directory, 'resources.json');
};

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { force: true, recursive: true })));
});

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
    const deletedMember = await repository.delete('ws-repository-port', 'channel_members', 'member-product');
    const detail = await repository.get('ws-repository-port', 'channels', snapshot.channels[0].id);
    const removedDetail = await repository.get('ws-repository-port', 'channel_members', 'member-product');
    const channels = await repository.list('ws-repository-port', 'channels');
    const members = await repository.list('ws-repository-port', 'channel_members');
    const database = await repository.loadDatabase('ws-repository-port');

    expect(updated).toMatchObject({
      id: snapshot.channels[0].id,
      summary: 'Memory resource database 已经接管资源写入。',
    });
    expect(deletedMember).toMatchObject({ id: 'member-product' });
    expect(detail).toMatchObject(updated);
    expect(removedDetail).toBeUndefined();
    expect(channels[0]).toMatchObject(updated);
    expect(members.some((member) => member.id === 'member-product')).toBe(false);
    expect(database.updatedAt).toBe('2026-05-21T16:10:00.000Z');
    expect(repository.buildDailyPartitionKey()).toBe('2026-05-21');
    await expect(
      repository.upsert('ws-repository-port', 'project_handoff_payloads', {
        ...database.tables.project_handoff_payloads.rows['handoff-pipeline-pip-idea-roi'],
        status: 'sent',
      }),
    ).rejects.toThrow('read-only');
  });

  it('persists resource databases to a file across adapter instances', async () => {
    const filePath = await createTemporaryResourceDatabaseFile();
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const firstAdapter = new FileResourceDatabaseAdapter({
      filePath,
      now: () => '2026-05-21T16:20:00.000Z',
    });
    await firstAdapter.seedWorkspace('ws-file-resources', snapshot);
    await firstAdapter.upsert('ws-file-resources', 'channels', {
      ...snapshot.channels[0],
      summary: '文件资源数据库保留了运行态写入。',
    });

    const secondAdapter = new FileResourceDatabaseAdapter({
      filePath,
      now: () => '2026-05-21T17:00:00.000Z',
    });
    const channel = await secondAdapter.get('ws-file-resources', 'channels', snapshot.channels[0].id);
    const state = await secondAdapter.describe();

    expect(channel).toMatchObject({
      id: snapshot.channels[0].id,
      summary: '文件资源数据库保留了运行态写入。',
    });
    expect(state.workspaces).toEqual(['ws-file-resources']);
    expect(state.appliedMigrations[0]).toMatchObject({
      id: '001_resource_tables',
      appliedAt: '2026-05-21T16:20:00.000Z',
    });
  });
});
