import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { MemoryResourceDatabaseAdapter } from './resourceDatabaseAdapter';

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
});
