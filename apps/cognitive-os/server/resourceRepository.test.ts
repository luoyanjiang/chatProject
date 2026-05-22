import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { MemoryWorkspaceStore } from './workspaceStore';
import {
  SnapshotResourceRepository,
  buildResourceDatabaseFromSnapshot,
} from './resourceRepository';

describe('resource repository', () => {
  it('projects a workspace snapshot into normalized backend resource tables', () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const database = buildResourceDatabaseFromSnapshot({
      snapshot,
      workspaceId: 'ws-resources',
      now: '2026-05-21T12:05:00.000Z',
    });

    expect(database.schemaVersion).toBe('cognitive-os.resource-db.v1');
    expect(database.workspaceId).toBe('ws-resources');
    expect(database.tables.channels.order).toContain('channel-sales');
    expect(database.tables.ideas.order).toContain('idea-roi');
    expect(database.tables.project_initiation_packages.order).toContain('pip-idea-roi');
    expect(database.tables.external_information_sources.order).toContain('source-budget-report');
    expect(database.tables.agent_runtime_runs.order).toEqual([]);
    expect(database.tables.connector_configs.order).toEqual(['generic', 'plane', 'linear', 'jira', 'feishu']);
    expect(database.tables.workflow_outbox_items.order).toEqual([]);
  });

  it('reads and upserts native mutable resources through the store-backed repository', async () => {
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-resources': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
      now: () => '2026-05-21T12:06:00.000Z',
    });
    const repository = new SnapshotResourceRepository(store, {
      now: () => '2026-05-21T12:06:00.000Z',
    });

    const channels = await repository.list('ws-resources', 'channels');
    const updated = await repository.upsert('ws-resources', 'channels', {
      ...channels[0],
      summary: '已升级为真实资源集合的频道。',
    });
    const detail = await repository.get('ws-resources', 'channels', channels[0].id);
    const snapshot = await store.getSnapshot('ws-resources');

    expect(updated).toMatchObject({
      id: channels[0].id,
      summary: '已升级为真实资源集合的频道。',
    });
    expect(detail).toMatchObject(updated);
    expect(snapshot.channels[0].summary).toBe('已升级为真实资源集合的频道。');
  });
});
