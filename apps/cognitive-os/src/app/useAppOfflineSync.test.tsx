/**
 * @vitest-environment jsdom
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import { useAppOfflineSync } from './useAppOfflineSync';

const createResourceApi = () => ({ upsertResource: vi.fn() }) as unknown as BackendResourceMutationApi;

describe('useAppOfflineSync', () => {
  it('stays inert in mock mode: browser offline events never surface an offline state', () => {
    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: false,
        isEnabled: false,
        resourceApi: undefined,
      }),
    );

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(result.current.state.phase).toBe('online');
    expect(result.current.isOffline()).toBe(false);

    act(() => {
      result.current.enqueueOfflineMutation({
        options: { operation: 'channel_canvas.update', resourceTable: 'channel_canvases' },
        run: async () => undefined,
      });
    });
    expect(result.current.state.pendingMutationCount).toBe(0);
  });

  it('goes offline on the browser offline event, queues mutations, and replays them in order on reconnect', async () => {
    const resourceApi = createResourceApi();
    const replayedOperations: string[] = [];
    const onReplaySynced = vi.fn();
    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: false,
        isEnabled: true,
        onReplaySynced,
        resourceApi,
      }),
    );

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current.state.phase).toBe('offline');
    expect(result.current.isOffline()).toBe(true);

    act(() => {
      result.current.enqueueOfflineMutation({
        options: { operation: 'channel_canvas.update', resourceTable: 'channel_canvases' },
        run: async () => {
          replayedOperations.push('first');
        },
      });
      result.current.enqueueOfflineMutation({
        options: { operation: 'channel_canvas_block.update', resourceTable: 'channel_canvas_blocks' },
        run: async () => {
          replayedOperations.push('second');
        },
      });
    });
    expect(result.current.state.pendingMutationCount).toBe(2);

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => {
      expect(result.current.state.phase).toBe('synced');
    });
    expect(result.current.state.pendingMutationCount).toBe(0);
    expect(result.current.state.lastSyncedCount).toBe(2);
    expect(replayedOperations).toEqual(['first', 'second']);
    expect(onReplaySynced).toHaveBeenCalledWith(2, [
      'channel_canvas.update',
      'channel_canvas_block.update',
    ]);
  });

  it('keeps unsynced mutations queued when replay fails, then retries manually', async () => {
    const resourceApi = createResourceApi();
    let shouldFail = true;
    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: false,
        isEnabled: true,
        resourceApi,
      }),
    );

    act(() => {
      window.dispatchEvent(new Event('offline'));
      result.current.enqueueOfflineMutation({
        options: { operation: 'channel_canvas.update', resourceTable: 'channel_canvases' },
        run: async () => {
          if (shouldFail) {
            throw new TypeError('Failed to fetch');
          }
        },
      });
    });

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => {
      expect(result.current.state.phase).toBe('offline');
    });
    expect(result.current.state.pendingMutationCount).toBe(1);

    shouldFail = false;
    act(() => {
      result.current.retrySync();
    });
    await waitFor(() => {
      expect(result.current.state.phase).toBe('synced');
    });
    expect(result.current.state.pendingMutationCount).toBe(0);
  });

  it('starts offline when the initial hydration fell back to the local snapshot', () => {
    const { result } = renderHook(() =>
      useAppOfflineSync({
        isBackendOfflineFallback: true,
        isEnabled: true,
        resourceApi: createResourceApi(),
      }),
    );

    expect(result.current.state.phase).toBe('offline');
    expect(result.current.isOffline()).toBe(true);
  });
});
