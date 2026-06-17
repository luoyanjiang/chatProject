import { describe, expect, it } from 'vitest';
import { createInitialCognitiveOsSnapshot, createMemorySnapshotStorage, type CognitiveOsMockApi } from './mockApi';
import {
  loadWorkspaceSnapshotWithOfflineFallback,
  loadWorkspaceSnapshotWithOfflineFallbackResult,
  persistWorkspaceSnapshot,
} from './workspacePersistence';

const createRecordingApi = () => {
  const calls: Array<{ method: string; body?: unknown }> = [];
  const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
  const api: CognitiveOsMockApi = {
    appendAuditEvent: async () => snapshot,
    clearSnapshot: async () => snapshot,
    loadSnapshot: async () => snapshot,
    patchSnapshot: async (patch) => {
      calls.push({ method: 'patchSnapshot', body: patch });
      return {
        ...snapshot,
        ...patch,
      };
    },
    saveSnapshot: async (nextSnapshot) => {
      calls.push({ method: 'saveSnapshot', body: nextSnapshot });
      return nextSnapshot;
    },
  };

  return { api, calls, snapshot };
};

describe('workspace persistence strategy', () => {
  it('saves the full workspace snapshot in local mode', async () => {
    const { api, calls, snapshot } = createRecordingApi();

    await persistWorkspaceSnapshot(
      api,
      {
        mode: 'local',
        workspaceId: 'ws-local',
      },
      {
        ...snapshot,
        uiState: {
          ...snapshot.uiState,
          activeView: 'ideas',
        },
      },
    );

    expect(calls).toEqual([
      {
        method: 'saveSnapshot',
        body: expect.objectContaining({
          uiState: expect.objectContaining({
            activeView: 'ideas',
          }),
          ideas: snapshot.ideas,
        }),
      },
    ]);
  });

  it('patches uiState and saved search subscriptions in backend mode without overwriting resource writes', async () => {
    const { api, calls, snapshot } = createRecordingApi();
    const savedSearchSubscriptions = [
      {
        createdAt: '2026-06-15T10:00:00.000Z',
        id: 'search-subscription-roi',
        lastSeenResultCount: 2,
        lastSeenSourceRefs: ['message:message-sales-1', 'opportunity:opp-budget-roi'],
        query: 'ROI',
        title: 'ROI',
      },
    ];

    await persistWorkspaceSnapshot(
      api,
      {
        backendBaseUrl: 'http://127.0.0.1:4180',
        mode: 'backend',
        workspaceId: 'ws-backend',
      },
      {
        ...snapshot,
        ideas: [
          {
            ...snapshot.ideas[0],
            title: '不应该通过 autosave 覆盖后端资源',
          },
        ],
        uiState: {
          ...snapshot.uiState,
          activeView: 'package',
        },
        savedSearchSubscriptions,
      },
    );

    expect(calls).toEqual([
      {
        method: 'patchSnapshot',
        body: {
          savedSearchSubscriptions,
          uiState: expect.objectContaining({
            activeView: 'package',
          }),
        },
      },
    ]);
  });

  it('mirrors the full workspace locally in backend mode before patching backend ui state', async () => {
    const { api, calls, snapshot } = createRecordingApi();
    const offlineStorage = createMemorySnapshotStorage();
    const nextSnapshot = {
      ...snapshot,
      channelCanvasBlocks: snapshot.channelCanvasBlocks.map((block) =>
        block.title === '验证假设' ? { ...block, body: '断网前已经输入的文档内容' } : block,
      ),
      uiState: {
        ...snapshot.uiState,
        activeChannelTab: 'canvas' as const,
      },
    };

    await persistWorkspaceSnapshot(
      api,
      {
        backendBaseUrl: 'http://127.0.0.1:4180',
        mode: 'backend',
        workspaceId: 'ws-backend',
      },
      nextSnapshot,
      { offlineStorage },
    );

    const offlineSnapshot = JSON.parse(offlineStorage.read() ?? '{}') as typeof nextSnapshot;
    expect(offlineSnapshot.channelCanvasBlocks.some((block) => block.body === '断网前已经输入的文档内容')).toBe(true);
    expect(calls).toEqual([
      {
        method: 'patchSnapshot',
        body: {
          savedSearchSubscriptions: nextSnapshot.savedSearchSubscriptions,
          uiState: expect.objectContaining({
            activeChannelTab: 'canvas',
          }),
        },
      },
    ]);
  });

  it('keeps the offline mirror when backend autosave fails', async () => {
    const { api, snapshot } = createRecordingApi();
    const offlineStorage = createMemorySnapshotStorage();
    api.patchSnapshot = async () => {
      throw new Error('network unavailable');
    };

    await expect(
      persistWorkspaceSnapshot(
        api,
        {
          backendBaseUrl: 'http://127.0.0.1:4180',
          mode: 'backend',
          workspaceId: 'ws-backend',
        },
        {
          ...snapshot,
          channelCanvasBlocks: snapshot.channelCanvasBlocks.map((block) =>
            block.title === '验证假设' ? { ...block, body: '后端失败也不能丢' } : block,
          ),
        },
        { offlineStorage },
      ),
    ).resolves.toBeTruthy();

    const offlineSnapshot = JSON.parse(offlineStorage.read() ?? '{}') as typeof snapshot;
    expect(offlineSnapshot.channelCanvasBlocks.some((block) => block.body === '后端失败也不能丢')).toBe(true);
  });

  it('skips backend autosave entirely when offline fallback is active', async () => {
    const { api, calls, snapshot } = createRecordingApi();
    const offlineStorage = createMemorySnapshotStorage();

    await persistWorkspaceSnapshot(
      api,
      {
        backendBaseUrl: 'http://127.0.0.1:4180',
        mode: 'backend',
        workspaceId: 'ws-backend',
      },
      {
        ...snapshot,
        channelCanvasBlocks: snapshot.channelCanvasBlocks.map((block) =>
          block.title === '验证假设' ? { ...block, body: '离线回退期间仅写本地' } : block,
        ),
      },
      { offlineStorage, preferOfflineOnly: true },
    );

    expect(calls).toEqual([]);
    const offlineSnapshot = JSON.parse(offlineStorage.read() ?? '{}') as typeof snapshot;
    expect(offlineSnapshot.channelCanvasBlocks.some((block) => block.body === '离线回退期间仅写本地')).toBe(true);
  });

  it('loads the offline mirror when the backend snapshot cannot be reached', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const offlineSnapshot = {
      ...snapshot,
      channelCanvasBlocks: snapshot.channelCanvasBlocks.map((block) =>
        block.title === '验证假设' ? { ...block, body: '刷新时从本地草稿恢复' } : block,
      ),
    };
    const offlineStorage = createMemorySnapshotStorage(JSON.stringify(offlineSnapshot));
    const api: Pick<CognitiveOsMockApi, 'loadSnapshot'> = {
      loadSnapshot: async () => {
        throw new Error('backend offline');
      },
    };

    const loaded = await loadWorkspaceSnapshotWithOfflineFallback(
      api,
      {
        backendBaseUrl: 'http://127.0.0.1:4180',
        mode: 'backend',
        workspaceId: 'ws-backend',
      },
      { offlineStorage },
    );

    expect(loaded.channelCanvasBlocks.some((block) => block.body === '刷新时从本地草稿恢复')).toBe(true);
  });

  it('reports when backend mode had to fall back to offline state', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const offlineStorage = createMemorySnapshotStorage(JSON.stringify(snapshot));
    const api: Pick<CognitiveOsMockApi, 'loadSnapshot'> = {
      loadSnapshot: async () => {
        throw new Error('backend offline');
      },
    };

    const loaded = await loadWorkspaceSnapshotWithOfflineFallbackResult(
      api,
      {
        backendBaseUrl: 'http://127.0.0.1:4180',
        mode: 'backend',
        workspaceId: 'ws-backend',
      },
      { offlineStorage },
    );

    expect(loaded.usedOfflineFallback).toBe(true);
    expect(loaded.snapshot.channels).toHaveLength(snapshot.channels.length);
  });

  it('keeps the newer local draft when the backend snapshot is reachable but stale', async () => {
    const backendSnapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const localDraftSnapshot = {
      ...backendSnapshot,
      persistedAt: '2026-05-21T12:05:00.000Z',
      channelCanvasBlocks: backendSnapshot.channelCanvasBlocks.map((block) =>
        block.title === '验证假设' ? { ...block, body: '后端在线时也保留本地新草稿' } : block,
      ),
    };
    const offlineStorage = createMemorySnapshotStorage(JSON.stringify(localDraftSnapshot));
    const api: Pick<CognitiveOsMockApi, 'loadSnapshot'> = {
      loadSnapshot: async () => backendSnapshot,
    };

    const loaded = await loadWorkspaceSnapshotWithOfflineFallback(
      api,
      {
        backendBaseUrl: 'http://127.0.0.1:4180',
        mode: 'backend',
        workspaceId: 'ws-backend',
      },
      { offlineStorage },
    );

    expect(loaded.channelCanvasBlocks.some((block) => block.body === '后端在线时也保留本地新草稿')).toBe(true);
  });

  it('reports backend availability when the snapshot comes from the primary source', async () => {
    const snapshot = createInitialCognitiveOsSnapshot('2026-05-21T12:00:00.000Z');
    const api: Pick<CognitiveOsMockApi, 'loadSnapshot'> = {
      loadSnapshot: async () => snapshot,
    };

    const loaded = await loadWorkspaceSnapshotWithOfflineFallbackResult(
      api,
      {
        backendBaseUrl: 'http://127.0.0.1:4180',
        mode: 'backend',
        workspaceId: 'ws-backend',
      },
      { offlineStorage: createMemorySnapshotStorage() },
    );

    expect(loaded.usedOfflineFallback).toBe(false);
    expect(loaded.snapshot.channels[0]?.id).toBe(snapshot.channels[0]?.id);
  });
});
