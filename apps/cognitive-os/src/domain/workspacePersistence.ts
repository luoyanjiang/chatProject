import type { CognitiveOsApiMode } from './backendApi';
import type { CognitiveOsMockApi, CognitiveOsSnapshot } from './mockApi';

export function persistWorkspaceSnapshot(
  api: Pick<CognitiveOsMockApi, 'patchSnapshot' | 'saveSnapshot'>,
  apiMode: CognitiveOsApiMode,
  snapshot: CognitiveOsSnapshot,
) {
  if (apiMode.mode === 'backend') {
    return api.patchSnapshot({ uiState: snapshot.uiState });
  }

  return api.saveSnapshot(snapshot);
}
