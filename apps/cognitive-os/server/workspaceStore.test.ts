import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { force: true, recursive: true })));
});

describe('workspace stores', () => {
  it('persists workspace snapshots across file store instances', async () => {
    const workspaceStoreModule = (await import('./workspaceStore')) as typeof import('./workspaceStore') & {
      FileWorkspaceStore?: new (options: { filePath: string; now?: () => string }) => import('./workspaceStore').WorkspaceStore;
    };
    const dir = await mkdtemp(join(tmpdir(), 'cognitive-os-store-'));
    tempDirs.push(dir);
    const filePath = join(dir, 'workspaces.json');
    const firstStore = new workspaceStoreModule.FileWorkspaceStore!({
      filePath,
      now: () => '2026-05-21T14:00:00.000Z',
    });
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');

    await firstStore.putSnapshot('ws-file', {
      ...snapshot,
      projectStatuses: {
        'idea-roi': 'approved',
      },
    });

    const secondStore = new workspaceStoreModule.FileWorkspaceStore!({
      filePath,
      now: () => '2026-05-21T15:00:00.000Z',
    });
    const reloaded = await secondStore.getSnapshot('ws-file');
    const rawFile = JSON.parse(await readFile(filePath, 'utf8')) as {
      workspaces: Record<string, { projectStatuses?: Record<string, string> }>;
    };

    expect(typeof workspaceStoreModule.FileWorkspaceStore).toBe('function');
    expect(reloaded.projectStatuses['idea-roi']).toBe('approved');
    expect(await firstStore.listWorkspaceIds()).toEqual(['ws-file']);
    expect(await secondStore.listWorkspaceIds()).toEqual(['ws-file']);
    expect(rawFile.workspaces['ws-file'].projectStatuses).toEqual({
      'idea-roi': 'approved',
    });
  });

  it('lists memory workspace ids without creating extra snapshots', async () => {
    const { MemoryWorkspaceStore } = await import('./workspaceStore');
    const store = new MemoryWorkspaceStore({
      initialSnapshots: {
        'ws-a': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
        'ws-b': createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z'),
      },
    });

    expect(await store.listWorkspaceIds()).toEqual(['ws-a', 'ws-b']);
  });
});
