import {
  createCognitiveOsBackendCommandApi,
  createCognitiveOsBackendResourceApi,
  createCognitiveOsClientApi,
  resolveCognitiveOsApiMode,
} from '../domain/backendApi';
import { createInitialCognitiveOsSnapshot } from '../domain/mockApi';

export const initialSnapshot = createInitialCognitiveOsSnapshot();

export const cognitiveOsApiOptions = {
  backendBaseUrl: import.meta.env.VITE_COGNITIVE_OS_API_BASE_URL,
  workspaceId: import.meta.env.VITE_COGNITIVE_OS_WORKSPACE_ID,
  // Phase 6：生产可设 VITE_COGNITIVE_OS_REQUIRE_BACKEND=true 强制后端（无地址即报错，
  // 不静默降级单机 demo）。默认关闭，保持无后端也能跑演示。
  requireBackend: import.meta.env.VITE_COGNITIVE_OS_REQUIRE_BACKEND === 'true',
};

export const cognitiveOsApiMode = resolveCognitiveOsApiMode(cognitiveOsApiOptions);

export const cognitiveOsDemoToolsEnabled =
  import.meta.env.DEV || import.meta.env.VITE_COGNITIVE_OS_ENABLE_DEMO_TOOLS === 'true';

export const cognitiveOsApi = createCognitiveOsClientApi(cognitiveOsApiOptions);

export const cognitiveOsCommandApi =
  cognitiveOsApiMode.mode === 'backend'
    ? createCognitiveOsBackendCommandApi({
        baseUrl: cognitiveOsApiMode.backendBaseUrl,
        workspaceId: cognitiveOsApiMode.workspaceId,
      })
    : undefined;

export const cognitiveOsResourceApi =
  cognitiveOsApiMode.mode === 'backend'
    ? createCognitiveOsBackendResourceApi({
        baseUrl: cognitiveOsApiMode.backendBaseUrl,
        workspaceId: cognitiveOsApiMode.workspaceId,
      })
    : undefined;
