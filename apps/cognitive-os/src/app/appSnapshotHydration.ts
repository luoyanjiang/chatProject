import {
  cognitiveOsApi,
  cognitiveOsApiMode,
  cognitiveOsResourceApi,
} from './appRuntime';
import type {
  CognitiveOsApiContract,
  CognitiveOsBackendHealth,
  CognitiveOsBackendReadiness,
} from '../domain/backendApi';
import {
  hydrateSnapshotWithBackendResources,
  loadBackendResourceHydrationInput,
} from '../domain/backendResourceHydration';
import {
  archiveInactiveChannels,
} from '../domain/channelLifecycle';
import type { CognitiveOsSnapshot } from '../domain/mockApi';
import type {
  InnovationOperationsReadModel,
  WorkerOperationsOverview,
} from '../domain/workerOperations';
import {
  loadWorkspaceSnapshotWithOfflineFallbackResult,
  persistWorkspaceSnapshot,
} from '../domain/workspacePersistence';

export interface AppSnapshotHydrationResult {
  backendApiContract?: CognitiveOsApiContract;
  backendHealth?: CognitiveOsBackendHealth;
  backendInnovationOperations?: InnovationOperationsReadModel;
  isBackendOfflineFallback: boolean;
  backendReadiness?: CognitiveOsBackendReadiness;
  backendWorkerOperationsOverview?: WorkerOperationsOverview;
  snapshot: CognitiveOsSnapshot;
}

export async function loadAppSnapshotHydration(): Promise<AppSnapshotHydrationResult> {
  const loadResult = await loadWorkspaceSnapshotWithOfflineFallbackResult(cognitiveOsApi, cognitiveOsApiMode);
  const result: AppSnapshotHydrationResult = {
    isBackendOfflineFallback: loadResult.usedOfflineFallback,
    snapshot: loadResult.snapshot,
  };

  if (cognitiveOsResourceApi && !loadResult.usedOfflineFallback) {
    try {
      const backendResources = await loadBackendResourceHydrationInput(cognitiveOsResourceApi);
      result.snapshot = hydrateSnapshotWithBackendResources(loadResult.snapshot, backendResources);
      result.backendInnovationOperations = backendResources.innovationOperations;
      result.backendWorkerOperationsOverview = backendResources.workerOperations?.overview;
    } catch {
      result.snapshot = loadResult.snapshot;
      result.backendInnovationOperations = undefined;
      result.backendWorkerOperationsOverview = undefined;
    }

    const [healthResult, readinessResult, contractResult] = await Promise.allSettled([
      cognitiveOsResourceApi.getHealth(),
      cognitiveOsResourceApi.getReadiness(),
      cognitiveOsResourceApi.getApiContract(),
    ]);

    if (healthResult.status === 'fulfilled') {
      result.backendHealth = healthResult.value;
    }
    if (readinessResult.status === 'fulfilled') {
      result.backendReadiness = readinessResult.value;
    }
    if (contractResult.status === 'fulfilled') {
      result.backendApiContract = contractResult.value;
    }
  }

  const archiveResult = archiveInactiveChannels({
    auditEvents: result.snapshot.auditEvents,
    channels: result.snapshot.channels,
    messages: result.snapshot.channelMessages,
    now: new Date().toISOString(),
  });
  if (archiveResult.archivedChannelIds.length > 0) {
    result.snapshot = {
      ...result.snapshot,
      auditEvents: [...archiveResult.auditEvents, ...result.snapshot.auditEvents].slice(0, 8),
      channels: archiveResult.channels,
    };
  }

  return result;
}

export function persistAppSnapshot(
  snapshot: CognitiveOsSnapshot,
  options: { preferOfflineOnly?: boolean } = {},
) {
  return persistWorkspaceSnapshot(cognitiveOsApi, cognitiveOsApiMode, snapshot, options);
}
