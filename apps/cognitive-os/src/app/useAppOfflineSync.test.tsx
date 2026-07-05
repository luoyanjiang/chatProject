/**
 * @vitest-environment jsdom
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  CognitiveOsBackendResourceMutationBatchRequest,
  CognitiveOsBackendResourceMutationBatchResult,
} from '../domain/backendApi';
import { createMemorySnapshotStorage } from '../domain/mockApi';
import {
  readOfflineMutationQueue,
  serializeOfflineMutationQueue,
  type SerializableOfflineMutation,
} from '../domain/appOfflineMutationQueuePersistence';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import { useAppOfflineSync, type AppOfflineQueuedMutation } from './useAppOfflineSync';

const buildRequest = (
  operation: string,
  resourceId: string,
): CognitiveOsBackendResourceMutationBatchRequest => ({
  id: `offline-mutation-${operation}-${resourceId}`,
  idempotencyKey: `offline-mutation:${operation}:${resourceId}`,
  operation,
  steps: [
    {
      id: `${operation}-${resourceId}-step-0`,
      operation: 'patch',
      patch: { operation, resourceId },
      resourceId,
      tableName: 'channel_canvases',
    },
  ],
});

const buildMutation = (
  operation: string,
  resourceId: string,
  resourceTable = 'channel_canvases',
): AppOfflineQueuedMutation => ({
  options: { operation, resourceId, resourceTable },
  request: buildRequest(operation, resourceId),
});

const createResourceApi = (options: { failTimes?: number } = {}) => {
  const batchRequests: CognitiveOsBackendResourceMutationBatchRequest[] = [];
  let remainingFailures = options.failTimes ?? 0;
  const runResourceMutationBatch = vi.fn(
    async (request: CognitiveOsBackendResourceMutationBatchRequest) => {
      if (remainingFailures > 0) {
        remainingFailures -= 1;
        throw new TypeError('Failed to fetch');
      }
      batchRequests.push(request);
      return {
        id: request.id,
        idempotencyKey: request.idempotencyKey,
        operation: request.operation,
        status: 'succeeded',
        startedAt: '2026-07-05T10:00:00.000Z',
        completedAt: '2026-07-05T10:00:00.000Z',
        succeededCount: request.steps.length,
        failedCount: 0,
        skippedCount: 0,
        steps: [],
      } as CognitiveOsBackendResourceMutationBatchResult;
    },
  );
  const api = {
    upsertResource: vi.fn(),
    patchResource: vi.fn(),
    deleteResource: vi.fn(),
    runResourceMutationBatch,
  } as unknown as BackendResourceMutationApi;
  return { api, batchRequests, runResourceMutationBatch };
};

const setBrowserOnline = (online: boolean) => {
  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value: online,
  });
};

afterEach(() => {
  setBrowserOnline(true);
});

describe('useAppOfflineSync', () => {
  it('stays inert in mock mode: browser offline events never surface an offline state', () => {
    const queueStorage = createMemorySnapshotStorage();
    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: false,
        isEnabled: false,
        queueStorage,
        resourceApi: undefined,
      }),
    );

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(result.current.state.phase).toBe('online');
    expect(result.current.isOffline()).toBe(false);

    act(() => {
      result.current.enqueueOfflineMutation(buildMutation('channel_canvas.update', 'canvas-1'));
    });
    expect(result.current.state.pendingMutationCount).toBe(0);
    expect(queueStorage.read()).toBeUndefined();
  });

  it('queues serializable mutations to localStorage and replays them in order on reconnect (last write wins)', async () => {
    const { api, batchRequests } = createResourceApi();
    const queueStorage = createMemorySnapshotStorage();
    const onReplaySynced = vi.fn();
    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: false,
        isEnabled: true,
        onReplaySynced,
        queueStorage,
        resourceApi: api,
      }),
    );

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current.state.phase).toBe('offline');
    expect(result.current.isOffline()).toBe(true);

    // 两次写入命中同一资源：按入队顺序重放，最后一次为准（后写胜出）。
    act(() => {
      result.current.enqueueOfflineMutation(buildMutation('channel_canvas.update', 'canvas-1'));
      result.current.enqueueOfflineMutation(buildMutation('channel_canvas.retitle', 'canvas-1'));
    });
    expect(result.current.state.pendingMutationCount).toBe(2);
    expect(readOfflineMutationQueue(queueStorage)).toHaveLength(2);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => {
      expect(result.current.state.phase).toBe('synced');
    });
    expect(result.current.state.pendingMutationCount).toBe(0);
    expect(result.current.state.lastSyncedCount).toBe(2);
    expect(batchRequests.map((request) => request.operation)).toEqual([
      'channel_canvas.update',
      'channel_canvas.retitle',
    ]);
    expect(onReplaySynced).toHaveBeenCalledWith(2, ['channel_canvas.update', 'channel_canvas.retitle']);
    // 全部同步后持久化队列清空。
    expect(queueStorage.read()).toBeUndefined();
  });

  it('keeps unsynced mutations persisted when replay fails, then retries manually', async () => {
    const { api, batchRequests } = createResourceApi({ failTimes: 1 });
    const queueStorage = createMemorySnapshotStorage();
    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: false,
        isEnabled: true,
        queueStorage,
        resourceApi: api,
      }),
    );

    act(() => {
      window.dispatchEvent(new Event('offline'));
      result.current.enqueueOfflineMutation(buildMutation('channel_canvas.update', 'canvas-1'));
    });

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => {
      expect(result.current.state.phase).toBe('offline');
    });
    expect(result.current.state.pendingMutationCount).toBe(1);
    // 重放失败：待同步项仍留在持久化队列，等下次联网/手动重放。
    expect(readOfflineMutationQueue(queueStorage)).toHaveLength(1);

    act(() => {
      result.current.retrySync();
    });
    await waitFor(() => {
      expect(result.current.state.phase).toBe('synced');
    });
    expect(result.current.state.pendingMutationCount).toBe(0);
    expect(batchRequests).toHaveLength(1);
    expect(queueStorage.read()).toBeUndefined();
  });

  it('recovers a persisted queue across a page refresh and replays it when online', async () => {
    const persisted: SerializableOfflineMutation[] = [
      buildMutation('channel_canvas.update', 'canvas-1'),
      buildMutation('channel_list_item.update', 'item-1', 'channel_list_items'),
    ];
    const queueStorage = createMemorySnapshotStorage(serializeOfflineMutationQueue(persisted));
    const { api, batchRequests } = createResourceApi();
    const onReplaySynced = vi.fn();

    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: false,
        isEnabled: true,
        onReplaySynced,
        queueStorage,
        resourceApi: api,
      }),
    );

    await waitFor(() => {
      expect(result.current.state.phase).toBe('synced');
    });
    expect(batchRequests.map((request) => request.operation)).toEqual([
      'channel_canvas.update',
      'channel_list_item.update',
    ]);
    expect(onReplaySynced).toHaveBeenCalledWith(2, ['channel_canvas.update', 'channel_list_item.update']);
    expect(queueStorage.read()).toBeUndefined();
  });

  it('keeps a recovered queue offline (no replay) when the browser is offline on load', async () => {
    setBrowserOnline(false);
    const persisted: SerializableOfflineMutation[] = [buildMutation('channel_canvas.update', 'canvas-1')];
    const raw = serializeOfflineMutationQueue(persisted);
    const queueStorage = createMemorySnapshotStorage(raw);
    const { api, runResourceMutationBatch } = createResourceApi();

    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: false,
        isEnabled: true,
        queueStorage,
        resourceApi: api,
      }),
    );

    await waitFor(() => {
      expect(result.current.state.phase).toBe('offline');
    });
    expect(result.current.state.pendingMutationCount).toBe(1);
    expect(runResourceMutationBatch).not.toHaveBeenCalled();
    // 未联网时恢复出的队列保持持久化，等联网再重放。
    expect(readOfflineMutationQueue(queueStorage)).toHaveLength(1);
  });

  it('starts offline when the initial hydration fell back to the local snapshot', () => {
    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: true,
        isEnabled: true,
        queueStorage: createMemorySnapshotStorage(),
        resourceApi: createResourceApi().api,
      }),
    );

    expect(result.current.state.phase).toBe('offline');
    expect(result.current.isOffline()).toBe(true);
  });
});
