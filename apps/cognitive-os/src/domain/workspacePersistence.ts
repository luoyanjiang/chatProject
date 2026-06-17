import type { CognitiveOsApiMode } from './backendApi';
import {
  createBrowserSnapshotStorage,
  createCognitiveOsMockApi,
  normalizeCognitiveOsSnapshot,
  type CognitiveOsMockApi,
  type CognitiveOsSnapshot,
  type SnapshotStorage,
} from './mockApi';

type WorkspacePersistenceOptions = {
  offlineStorage?: SnapshotStorage;
  preferOfflineOnly?: boolean;
};

export interface WorkspaceSnapshotLoadResult {
  snapshot: CognitiveOsSnapshot;
  usedOfflineFallback: boolean;
}

const resolveOfflineStorage = (storage?: SnapshotStorage) => storage ?? createBrowserSnapshotStorage();

const snapshotTimestamp = (snapshot: CognitiveOsSnapshot) => {
  const timestamp = Date.parse(snapshot.persistedAt);
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

const isNewerSnapshot = (candidate: CognitiveOsSnapshot, base: CognitiveOsSnapshot) =>
  snapshotTimestamp(candidate) > snapshotTimestamp(base);

function loadOfflineSnapshot(storage: SnapshotStorage) {
  const rawSnapshot = storage.read();
  if (!rawSnapshot) {
    return undefined;
  }

  try {
    return normalizeCognitiveOsSnapshot(JSON.parse(rawSnapshot));
  } catch {
    return undefined;
  }
}

function mirrorWorkspaceSnapshotOffline(snapshot: CognitiveOsSnapshot, storage?: SnapshotStorage) {
  try {
    resolveOfflineStorage(storage).write(
      JSON.stringify({
        ...snapshot,
        persistedAt: new Date().toISOString(),
      }),
    );
  } catch {
    // Local draft persistence is best effort; backend persistence should continue.
  }
}

export async function loadWorkspaceSnapshotWithOfflineFallbackResult(
  api: Pick<CognitiveOsMockApi, 'loadSnapshot'>,
  apiMode: CognitiveOsApiMode,
  options: WorkspacePersistenceOptions = {},
): Promise<WorkspaceSnapshotLoadResult> {
  const offlineStorage = resolveOfflineStorage(options.offlineStorage);

  try {
    const snapshot = await api.loadSnapshot();
    if (apiMode.mode === 'backend') {
      const offlineSnapshot = loadOfflineSnapshot(offlineStorage);
      if (offlineSnapshot && isNewerSnapshot(offlineSnapshot, snapshot)) {
        return {
          snapshot: offlineSnapshot,
          usedOfflineFallback: true,
        };
      }

      mirrorWorkspaceSnapshotOffline(snapshot, offlineStorage);
    }
    return {
      snapshot,
      usedOfflineFallback: false,
    };
  } catch (error) {
    if (apiMode.mode !== 'backend') {
      throw error;
    }

    return {
      snapshot: await createCognitiveOsMockApi(offlineStorage).loadSnapshot(),
      usedOfflineFallback: true,
    };
  }
}

export async function loadWorkspaceSnapshotWithOfflineFallback(
  api: Pick<CognitiveOsMockApi, 'loadSnapshot'>,
  apiMode: CognitiveOsApiMode,
  options: WorkspacePersistenceOptions = {},
) {
  return (await loadWorkspaceSnapshotWithOfflineFallbackResult(api, apiMode, options)).snapshot;
}

export async function persistWorkspaceSnapshot(
  api: Pick<CognitiveOsMockApi, 'patchSnapshot' | 'saveSnapshot'>,
  apiMode: CognitiveOsApiMode,
  snapshot: CognitiveOsSnapshot,
  options: WorkspacePersistenceOptions = {},
) {
  if (apiMode.mode === 'backend') {
    mirrorWorkspaceSnapshotOffline(snapshot, options.offlineStorage);
    if (options.preferOfflineOnly) {
      return snapshot;
    }
    try {
      return await api.patchSnapshot({
        savedSearchSubscriptions: snapshot.savedSearchSubscriptions,
        uiState: snapshot.uiState,
      });
    } catch {
      return snapshot;
    }
  }

  return api.saveSnapshot(snapshot);
}
