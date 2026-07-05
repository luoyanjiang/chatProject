import { describe, expect, it } from 'vitest';
import {
  buildAppOfflineMutationsReplayedAuditEvent,
  getAppOfflineSyncBannerContent,
  initialAppOfflineSyncState,
  isAppOfflineSyncOffline,
  isLikelyOfflineNetworkError,
  reduceAppOfflineSync,
  type AppOfflineSyncState,
} from './appOfflineSyncModel';

const stateOf = (patch: Partial<AppOfflineSyncState>): AppOfflineSyncState => ({
  ...initialAppOfflineSyncState,
  ...patch,
});

describe('app offline sync model', () => {
  it('starts online with no pending mutations', () => {
    expect(initialAppOfflineSyncState).toEqual({
      lastSyncedCount: 0,
      pendingMutationCount: 0,
      phase: 'online',
    });
    expect(isAppOfflineSyncOffline(initialAppOfflineSyncState)).toBe(false);
  });

  it('transitions online → offline on connection loss and counts queued mutations', () => {
    const offline = reduceAppOfflineSync(initialAppOfflineSyncState, { type: 'connection_lost' });
    expect(offline.phase).toBe('offline');
    expect(isAppOfflineSyncOffline(offline)).toBe(true);

    const afterFirstQueued = reduceAppOfflineSync(offline, { type: 'mutation_queued' });
    const afterSecondQueued = reduceAppOfflineSync(afterFirstQueued, { type: 'mutation_queued' });
    expect(afterSecondQueued.pendingMutationCount).toBe(2);
    expect(afterSecondQueued.phase).toBe('offline');
  });

  it('hydrates a persisted queue into an offline state carrying the restored pending count', () => {
    const hydrated = reduceAppOfflineSync(initialAppOfflineSyncState, {
      pendingCount: 3,
      type: 'queue_hydrated',
    });
    expect(hydrated.phase).toBe('offline');
    expect(hydrated.pendingMutationCount).toBe(3);
    expect(isAppOfflineSyncOffline(hydrated)).toBe(true);

    // 空队列的恢复是无操作，保持 online。
    expect(reduceAppOfflineSync(initialAppOfflineSyncState, { pendingCount: 0, type: 'queue_hydrated' })).toEqual(
      initialAppOfflineSyncState,
    );
  });

  it('marks offline when a mutation is queued from a backend request failure while nominally online', () => {
    const state = reduceAppOfflineSync(initialAppOfflineSyncState, { type: 'mutation_queued' });
    expect(state.phase).toBe('offline');
    expect(state.pendingMutationCount).toBe(1);
  });

  it('keeps the reconnecting phase when new mutations are queued during replay', () => {
    const reconnecting = reduceAppOfflineSync(
      stateOf({ pendingMutationCount: 2, phase: 'offline' }),
      { type: 'replay_started' },
    );
    expect(reconnecting.phase).toBe('reconnecting');
    expect(isAppOfflineSyncOffline(reconnecting)).toBe(true);

    const queuedDuringReplay = reduceAppOfflineSync(reconnecting, { type: 'mutation_queued' });
    expect(queuedDuringReplay.phase).toBe('reconnecting');
    expect(queuedDuringReplay.pendingMutationCount).toBe(3);
  });

  it('completes offline → reconnecting → synced → online with the synced count', () => {
    const synced = reduceAppOfflineSync(
      stateOf({ pendingMutationCount: 3, phase: 'reconnecting' }),
      { syncedCount: 3, type: 'replay_succeeded' },
    );
    expect(synced).toEqual({ lastSyncedCount: 3, pendingMutationCount: 0, phase: 'synced' });

    const backOnline = reduceAppOfflineSync(synced, { type: 'synced_acknowledged' });
    expect(backOnline.phase).toBe('online');
    expect(backOnline.lastSyncedCount).toBe(0);
  });

  it('returns straight to online when reconnecting had nothing to sync', () => {
    const synced = reduceAppOfflineSync(
      stateOf({ phase: 'reconnecting' }),
      { syncedCount: 0, type: 'replay_succeeded' },
    );
    expect(synced.phase).toBe('online');
  });

  it('falls back to offline with the remaining count when a replay fails midway', () => {
    const failed = reduceAppOfflineSync(
      stateOf({ pendingMutationCount: 3, phase: 'reconnecting' }),
      { remainingCount: 2, type: 'replay_failed' },
    );
    expect(failed.phase).toBe('offline');
    expect(failed.pendingMutationCount).toBe(2);
  });

  it('derives the amber offline banner with the pending sync count', () => {
    const content = getAppOfflineSyncBannerContent(stateOf({ pendingMutationCount: 4, phase: 'offline' }));
    expect(content?.tone).toBe('offline');
    expect(content?.message).toBe('已离线 · 更改持续保存在本地快照，不会丢失；恢复联网后自动同步');
    expect(content?.pendingLabel).toBe('待同步 4 项');
    expect(content?.showRetryAction).toBe(true);
  });

  it('hides the retry action while offline without pending mutations', () => {
    const content = getAppOfflineSyncBannerContent(stateOf({ phase: 'offline' }));
    expect(content?.showRetryAction).toBe(false);
    expect(content?.pendingLabel).toBe('待同步 0 项');
  });

  it('derives reconnecting and synced banner content, and none while online', () => {
    expect(getAppOfflineSyncBannerContent(initialAppOfflineSyncState)).toBeUndefined();

    const reconnecting = getAppOfflineSyncBannerContent(
      stateOf({ pendingMutationCount: 2, phase: 'reconnecting' }),
    );
    expect(reconnecting?.tone).toBe('reconnecting');
    expect(reconnecting?.message).toContain('正在恢复联网');
    expect(reconnecting?.pendingLabel).toBe('待同步 2 项');

    const synced = getAppOfflineSyncBannerContent(stateOf({ lastSyncedCount: 2, phase: 'synced' }));
    expect(synced?.tone).toBe('synced');
    expect(synced?.message).toContain('已恢复联网');
    expect(synced?.pendingLabel).toBe('已同步 2 项');

    expect(getAppOfflineSyncBannerContent(stateOf({ phase: 'synced' }))).toBeUndefined();
  });

  it('classifies network failures as offline errors', () => {
    expect(isLikelyOfflineNetworkError(new TypeError('Failed to fetch'))).toBe(true);
    expect(isLikelyOfflineNetworkError(new Error('validation failed'))).toBe(false);
  });

  it('builds the last-write-wins replay audit event', () => {
    const event = buildAppOfflineMutationsReplayedAuditEvent({
      actor: 'SignalHub User',
      now: '2026-07-04T10:00:00.000Z',
      operations: ['channel_canvas.update', 'channel_canvas_block.update'],
      syncedCount: 2,
    });
    expect(event.action).toBe('workspace.offline_mutations_replayed');
    expect(event.summary).toContain('2 项');
    expect(event.summary).toContain('后写胜出');
    expect(event.metadata).toMatchObject({
      operations: ['channel_canvas.update', 'channel_canvas_block.update'],
      syncedCount: 2,
    });
  });
});
