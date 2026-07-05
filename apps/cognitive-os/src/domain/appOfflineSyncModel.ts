import type { AuditEvent } from './types';

/**
 * 离线编辑保护（Task 3.5）纯状态机：
 * online →（断网 / backend 网络请求失败 / 初始离线快照回退）→ offline
 * → （恢复联网，按序重放待同步队列）→ reconnecting → synced → online。
 *
 * 本地快照零丢失由既有 workspacePersistence 双写保证（backend 模式每次状态变更
 * 都镜像整快照到 localStorage）；本模型只负责离线状态与待同步计数的呈现与流转。
 */
export type AppOfflineSyncPhase = 'offline' | 'online' | 'reconnecting' | 'synced';

export interface AppOfflineSyncState {
  /** 最近一次重放成功同步的 mutation 数（synced 提示条展示用）。 */
  lastSyncedCount: number;
  /** 离线期间累计的待同步 backend mutation 数。 */
  pendingMutationCount: number;
  phase: AppOfflineSyncPhase;
}

export const initialAppOfflineSyncState: AppOfflineSyncState = {
  lastSyncedCount: 0,
  pendingMutationCount: 0,
  phase: 'online',
};

export type AppOfflineSyncEvent =
  /** navigator offline / backend 网络请求失败 / 初始加载即离线回退。 */
  | { type: 'connection_lost' }
  /** 页面刷新后从 localStorage 恢复出的待同步队列（跨刷新持久化）。 */
  | { pendingCount: number; type: 'queue_hydrated' }
  /** 离线期间新增一笔待同步 backend mutation（也用于「请求失败即离线」）。 */
  | { type: 'mutation_queued' }
  /** 恢复联网，开始按序重放待同步队列。 */
  | { type: 'replay_started' }
  | { syncedCount: number; type: 'replay_succeeded' }
  | { remainingCount: number; type: 'replay_failed' }
  /** synced 提示展示完毕，回归安静的 online。 */
  | { type: 'synced_acknowledged' };

export const reduceAppOfflineSync = (
  state: AppOfflineSyncState,
  event: AppOfflineSyncEvent,
): AppOfflineSyncState => {
  switch (event.type) {
    case 'connection_lost':
      return state.phase === 'offline' ? state : { ...state, lastSyncedCount: 0, phase: 'offline' };
    case 'queue_hydrated':
      // 恢复出的待同步项＝离线态（联网后由重放驱动流转到 synced/online）。
      return event.pendingCount > 0
        ? { ...state, lastSyncedCount: 0, pendingMutationCount: event.pendingCount, phase: 'offline' }
        : state;
    case 'mutation_queued':
      return {
        ...state,
        lastSyncedCount: 0,
        pendingMutationCount: state.pendingMutationCount + 1,
        // 重放进行中新入队的 mutation 由在途重放循环继续消化，不打断 reconnecting。
        phase: state.phase === 'reconnecting' ? 'reconnecting' : 'offline',
      };
    case 'replay_started':
      return { ...state, phase: 'reconnecting' };
    case 'replay_succeeded':
      return {
        lastSyncedCount: event.syncedCount,
        pendingMutationCount: 0,
        phase: event.syncedCount > 0 ? 'synced' : 'online',
      };
    case 'replay_failed':
      return { ...state, pendingMutationCount: event.remainingCount, phase: 'offline' };
    case 'synced_acknowledged':
      return state.phase === 'synced' ? { ...state, lastSyncedCount: 0, phase: 'online' } : state;
  }
};

/** offline 与 reconnecting 都算「离线中」：新 mutation 一律进待同步队列。 */
export const isAppOfflineSyncOffline = (state: AppOfflineSyncState) =>
  state.phase === 'offline' || state.phase === 'reconnecting';

export interface AppOfflineSyncBannerContent {
  message: string;
  pendingLabel: string;
  /** 浏览器在线但仍处离线态（如初始离线快照回退）时提供手动重试入口。 */
  showRetryAction: boolean;
  tone: 'offline' | 'reconnecting' | 'synced';
}

export const getAppOfflineSyncBannerContent = (
  state: AppOfflineSyncState,
): AppOfflineSyncBannerContent | undefined => {
  if (state.phase === 'offline') {
    return {
      message: '已离线 · 更改持续保存在本地快照，不会丢失；恢复联网后自动同步',
      pendingLabel: `待同步 ${state.pendingMutationCount} 项`,
      showRetryAction: state.pendingMutationCount > 0,
      tone: 'offline',
    };
  }
  if (state.phase === 'reconnecting') {
    return {
      message: '正在恢复联网 · 按顺序同步离线更改（后写胜出）',
      pendingLabel: `待同步 ${state.pendingMutationCount} 项`,
      showRetryAction: false,
      tone: 'reconnecting',
    };
  }
  if (state.phase === 'synced' && state.lastSyncedCount > 0) {
    return {
      message: '已恢复联网 · 离线更改已全部同步',
      pendingLabel: `已同步 ${state.lastSyncedCount} 项`,
      showRetryAction: false,
      tone: 'synced',
    };
  }
  return undefined;
};

/**
 * 网络类失败（浏览器离线 / fetch TypeError）视为离线；
 * 业务类失败（4xx 校验等）不进离线队列，仍走既有失败审计路径。
 */
export const isLikelyOfflineNetworkError = (error: unknown) =>
  (typeof navigator !== 'undefined' && navigator.onLine === false) || error instanceof TypeError;

/** 重连按序重放完成后的审计事件（冲突策略：后写胜出）。 */
export const buildAppOfflineMutationsReplayedAuditEvent = ({
  actor,
  now,
  operations,
  syncedCount,
}: {
  actor: string;
  now: string;
  operations: string[];
  syncedCount: number;
}): AuditEvent => ({
  action: 'workspace.offline_mutations_replayed',
  actor,
  createdAt: now,
  id: `audit-offline-replay-${now.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
  metadata: {
    operations,
    syncedCount,
  },
  summary: `离线期间的 ${syncedCount} 项变更已按序同步到 backend（冲突策略：后写胜出）`,
  targetId: 'workspace-offline-sync',
  targetType: 'operations',
});
