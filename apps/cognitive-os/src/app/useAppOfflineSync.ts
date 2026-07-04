import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  initialAppOfflineSyncState,
  isAppOfflineSyncOffline,
  reduceAppOfflineSync,
  type AppOfflineSyncState,
} from '../domain/appOfflineSyncModel';
import type { BackendResourceMutationApi } from '../domain/backendResourceMutations';
import type { BackendResourceMutationRunOptions } from './appBackendMutationHelpers';

export interface AppOfflineQueuedMutation {
  options: BackendResourceMutationRunOptions;
  run: (api: BackendResourceMutationApi) => Promise<unknown>;
}

const syncedBannerDismissDelayMs = 6000;

/**
 * 离线编辑保护运行时（Task 3.5）：
 * - navigator.onLine + online/offline 事件 + backend 网络请求失败 → 离线状态；
 * - 离线期间的 backend mutation 进内存有序队列（本地状态早已写入 + 整快照镜像
 *   localStorage，数据零丢失），重连后按序重放 → 后写胜出；
 * - 初始加载走离线快照回退（isBackendOfflineFallback）时同样进入离线态，
 *   期间的 mutation 不再静默丢弃而是排队，可经「立即同步」手动重放。
 *
 * 诚实边界：队列不跨页面刷新持久化（闭包不可序列化）；刷新后由既有
 * 「本地快照较新 → 离线回退加载」路径兜底数据，队列重放列为遗留。
 */
export function useAppOfflineSync({
  isBackendOfflineFallback,
  isEnabled,
  onReplaySynced,
  resourceApi,
}: {
  isBackendOfflineFallback: boolean;
  /** 仅 backend 模式启用；mock 模式本地快照即真相，不显示离线条、不排队。 */
  isEnabled: boolean;
  /** 重放成功后记审计（后写胜出），由调用方接线 addAuditEvent。 */
  onReplaySynced?: (syncedCount: number, operations: string[]) => void;
  resourceApi?: BackendResourceMutationApi;
}) {
  const [state, dispatch] = useReducer(reduceAppOfflineSync, initialAppOfflineSyncState);
  const stateRef = useRef<AppOfflineSyncState>(state);
  const queueRef = useRef<AppOfflineQueuedMutation[]>([]);
  const isReplayingRef = useRef(false);
  const onReplaySyncedRef = useRef(onReplaySynced);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    onReplaySyncedRef.current = onReplaySynced;
  }, [onReplaySynced]);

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
      dispatch({ type: 'mutation_queued' });
    },
    [isEnabled],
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
        await nextMutation.run(resourceApi);
        replayedOperations.push(nextMutation.options.operation);
        queueRef.current.shift();
      }
      dispatch({ syncedCount: replayedOperations.length, type: 'replay_succeeded' });
      if (replayedOperations.length > 0) {
        onReplaySyncedRef.current?.(replayedOperations.length, replayedOperations);
      }
    } catch {
      dispatch({ remainingCount: queueRef.current.length, type: 'replay_failed' });
    } finally {
      isReplayingRef.current = false;
    }
  }, [isEnabled, resourceApi]);

  const retrySync = useCallback(() => {
    void replayQueuedMutations();
  }, [replayQueuedMutations]);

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
