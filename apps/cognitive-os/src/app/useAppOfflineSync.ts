import { useCallback, useEffect, useRef, useReducer } from 'react';
import {
  initialAppOfflineSyncState,
  isAppOfflineSyncOffline,
  reduceAppOfflineSync,
  type AppOfflineSyncState,
} from '../domain/appOfflineSyncModel';
import {
  readOfflineMutationQueue,
  writeOfflineMutationQueue,
  type SerializableOfflineMutation,
} from '../domain/appOfflineMutationQueuePersistence';
import {
  runSerializedBackendResourceMutationBatch,
  type BackendResourceMutationApi,
} from '../domain/backendResourceMutations';
import type { SnapshotStorage } from '../domain/mockApi';

/** 待同步队列元素：可序列化 batch 请求 + 纯数据 RunOptions（可跨刷新持久化）。 */
export type AppOfflineQueuedMutation = SerializableOfflineMutation;

const syncedBannerDismissDelayMs = 6000;

/**
 * 离线编辑保护运行时（Task 3.5 + P5-2 跨刷新持久化）：
 * - navigator.onLine + online/offline 事件 + backend 网络请求失败 → 离线状态；
 * - 离线期间的 backend mutation 以「可序列化 batch 请求」进有序队列，同步镜像
 *   localStorage（key 带 workspaceId 隔离），本地状态早已写入 + 整快照镜像
 *   localStorage（数据零丢失），重连后按序重放 → 后写胜出；
 * - 初始加载走离线快照回退（isBackendOfflineFallback）时同样进入离线态，
 *   期间的 mutation 不再静默丢弃而是排队，可经「立即同步」手动重放。
 *
 * 跨刷新持久化（P5-2）：队列元素改为纯数据（不再是不可序列化闭包），启动时从
 * localStorage 恢复待同步队列；若此刻联网即自动按序重放，否则保留待下次联网。
 * 重放冲突策略仍为「后写胜出」（不做逐资源 diff/合并）。
 */
export function useAppOfflineSync({
  isBackendOfflineFallback,
  isEnabled,
  onReplaySynced,
  queueStorage,
  resourceApi,
}: {
  isBackendOfflineFallback: boolean;
  /** 仅 backend 模式启用；mock 模式本地快照即真相，不显示离线条、不排队。 */
  isEnabled: boolean;
  /** 重放成功后记审计（后写胜出），由调用方接线 addAuditEvent。 */
  onReplaySynced?: (syncedCount: number, operations: string[]) => void;
  /** 待同步队列的 localStorage 持久化载体（key 带 workspaceId 隔离）；测试可注入内存实现。 */
  queueStorage?: SnapshotStorage;
  resourceApi?: BackendResourceMutationApi;
}) {
  const [state, dispatch] = useReducer(reduceAppOfflineSync, initialAppOfflineSyncState);
  const stateRef = useRef<AppOfflineSyncState>(state);
  const queueRef = useRef<AppOfflineQueuedMutation[]>([]);
  const isReplayingRef = useRef(false);
  const hasHydratedRef = useRef(false);
  const onReplaySyncedRef = useRef(onReplaySynced);
  const queueStorageRef = useRef(queueStorage);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    onReplaySyncedRef.current = onReplaySynced;
  }, [onReplaySynced]);
  useEffect(() => {
    queueStorageRef.current = queueStorage;
  }, [queueStorage]);

  const persistQueue = useCallback(() => {
    if (queueStorageRef.current) {
      writeOfflineMutationQueue(queueStorageRef.current, queueRef.current);
    }
  }, []);

  const isOffline = useCallback(
    () => isEnabled && isAppOfflineSyncOffline(stateRef.current),
    [isEnabled],
  );

  const enqueueOfflineMutation = useCallback(
    (mutation: AppOfflineQueuedMutation) => {
      if (!isEnabled) {
        return;
      }

      queueRef.current.push(mutation);
      persistQueue();
      dispatch({ type: 'mutation_queued' });
    },
    [isEnabled, persistQueue],
  );

  const replayQueuedMutations = useCallback(async () => {
    if (!isEnabled || !resourceApi || isReplayingRef.current) {
      return;
    }
    if (queueRef.current.length === 0 && stateRef.current.phase === 'online') {
      return;
    }

    isReplayingRef.current = true;
    dispatch({ type: 'replay_started' });
    const replayedOperations: string[] = [];
    try {
      // 按入队顺序逐条重放：同一资源的多次写入以最后一次为准（后写胜出）。
      while (queueRef.current.length > 0) {
        const nextMutation = queueRef.current[0];
        await runSerializedBackendResourceMutationBatch(resourceApi, nextMutation.request);
        replayedOperations.push(nextMutation.options.operation);
        queueRef.current.shift();
        // 每条成功即落盘：即便中途再次断网，已同步的部分不会在下次恢复时重放。
        persistQueue();
      }
      dispatch({ syncedCount: replayedOperations.length, type: 'replay_succeeded' });
      if (replayedOperations.length > 0) {
        onReplaySyncedRef.current?.(replayedOperations.length, replayedOperations);
      }
    } catch {
      persistQueue();
      dispatch({ remainingCount: queueRef.current.length, type: 'replay_failed' });
    } finally {
      isReplayingRef.current = false;
    }
  }, [isEnabled, persistQueue, resourceApi]);

  const retrySync = useCallback(() => {
    void replayQueuedMutations();
  }, [replayQueuedMutations]);

  // 跨刷新恢复：启动时读 localStorage 待同步队列；若此刻联网即按序重放，
  // 否则先进入离线态待下次联网/手动重放。
  useEffect(() => {
    if (!isEnabled || hasHydratedRef.current) {
      return;
    }
    hasHydratedRef.current = true;

    const persisted = queueStorageRef.current ? readOfflineMutationQueue(queueStorageRef.current) : [];
    if (persisted.length === 0) {
      return;
    }

    queueRef.current = [...persisted, ...queueRef.current];
    dispatch({ pendingCount: queueRef.current.length, type: 'queue_hydrated' });

    const browserOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    if (!isBackendOfflineFallback && !browserOffline) {
      void replayQueuedMutations();
    }
  }, [isBackendOfflineFallback, isEnabled, replayQueuedMutations]);

  // 初始加载即离线（离线快照回退）或浏览器本就断网 → 离线态。
  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    if (isBackendOfflineFallback || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      dispatch({ type: 'connection_lost' });
    }
  }, [isBackendOfflineFallback, isEnabled]);

  // online/offline 事件：断网亮起离线条，恢复联网自动按序重放。
  useEffect(() => {
    if (!isEnabled || typeof window === 'undefined') {
      return undefined;
    }

    const handleOffline = () => dispatch({ type: 'connection_lost' });
    const handleOnline = () => {
      void replayQueuedMutations();
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [isEnabled, replayQueuedMutations]);

  // synced 提示条短暂驻留后自动回归 online。
  useEffect(() => {
    if (state.phase !== 'synced' || typeof window === 'undefined') {
      return undefined;
    }

    const dismissTimer = window.setTimeout(
      () => dispatch({ type: 'synced_acknowledged' }),
      syncedBannerDismissDelayMs,
    );
    return () => window.clearTimeout(dismissTimer);
  }, [state.phase]);

  return {
    enqueueOfflineMutation,
    isOffline,
    retrySync,
    state,
  };
}
