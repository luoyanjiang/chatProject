import { createBackendResourceMutationFailureAuditEvent } from '../domain/backendResourceMutationTelemetry';
import type { CognitiveOsBackendResourceApi } from '../domain/backendApi';
import {
  dryRunAgentModelRoute,
  type AgentModelDryRunResult,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelServiceCredential,
} from '../domain/agentModelSettings';
import type { AuditEvent } from '../domain/types';

interface CreateAgentModelRouteActionsOptions {
  addAuditEvent: (event: AuditEvent, options?: { openPanel?: boolean }) => void;
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  resourceApi?: CognitiveOsBackendResourceApi;
  serviceCredentials: AgentModelServiceCredential[];
  setAgentModelDryRunResults: (
    updater: (current: Record<string, AgentModelDryRunResult>) => Record<string, AgentModelDryRunResult>,
  ) => void;
  setAgentModelProviders: (updater: (current: AgentModelProviderCatalogItem[]) => AgentModelProviderCatalogItem[]) => void;
  setAgentModelRoutes: (updater: (current: AgentModelRoute[]) => AgentModelRoute[]) => void;
  setServiceCredentials: (updater: (current: AgentModelServiceCredential[]) => AgentModelServiceCredential[]) => void;
}

export function createAgentModelRouteActions({
  addAuditEvent,
  agentModelProviders,
  agentModelRoutes,
  resourceApi,
  serviceCredentials,
  setAgentModelDryRunResults,
  setAgentModelProviders,
  setAgentModelRoutes,
  setServiceCredentials,
}: CreateAgentModelRouteActionsOptions) {
  const persistResource = <TableName extends 'agent_model_providers' | 'agent_model_routes' | 'service_credentials'>(
    tableName: TableName,
    row: TableName extends 'agent_model_providers'
      ? AgentModelProviderCatalogItem
      : TableName extends 'agent_model_routes'
        ? AgentModelRoute
        : AgentModelServiceCredential,
    resourceId: string,
    operation: string,
  ) => {
    if (!resourceApi) {
      return;
    }

    void resourceApi.upsertResource(tableName, row, resourceId).catch((error: unknown) => {
      // 非阻断浮现：失败以徽标/toast 呈现，不强制弹开 AI 事件面板（避免刷屏抢占）。
      addAuditEvent(
        createBackendResourceMutationFailureAuditEvent({
          actor: 'Cognitive OS Client',
          createdAt: new Date().toISOString(),
          error,
          operation,
          resourceId,
          resourceTable: tableName,
        }),
      );
    });
  };

  const handleAgentModelProviderChange = (nextProvider: AgentModelProviderCatalogItem) => {
    setAgentModelProviders((current) =>
      current.map((provider) => (provider.id === nextProvider.id ? nextProvider : provider)),
    );
    persistResource('agent_model_providers', nextProvider, nextProvider.id, '更新 Agent 模型厂商配置');
  };

  const handleAgentModelRouteChange = (nextRoute: AgentModelRoute) => {
    setAgentModelRoutes((current) =>
      current.map((route) =>
        route.id === nextRoute.id || route.agentWorkload === nextRoute.agentWorkload ? nextRoute : route,
      ),
    );
    persistResource('agent_model_routes', nextRoute, nextRoute.id, '更新 Agent 模型路由');
  };

  const handleAgentModelCredentialChange = (nextCredential: AgentModelServiceCredential) => {
    setServiceCredentials((current) => {
      const credentialIndex = current.findIndex((credential) => credential.id === nextCredential.id);

      if (credentialIndex < 0) {
        return [...current, nextCredential];
      }

      return current.map((credential) => (credential.id === nextCredential.id ? nextCredential : credential));
    });
    persistResource('service_credentials', nextCredential, nextCredential.id, '更新 Agent 模型凭证引用');
  };

  const handleAgentModelRouteDryRun = (routeId: string) => {
    const route = agentModelRoutes.find((item) => item.id === routeId || item.agentWorkload === routeId);
    if (!route) {
      return;
    }

    const applyResult = (result: AgentModelDryRunResult) => {
      setAgentModelDryRunResults((current) => ({
        ...current,
        [route.id]: result,
      }));
    };

    if (resourceApi) {
      void resourceApi
        .dryRunAgentModelRoute({
          actor: 'platform-admin',
          workload: route.agentWorkload,
        })
        .then(applyResult)
        .catch((error: unknown) => {
          applyResult({
            checkedAt: new Date().toISOString(),
            errorCode: 'FRONTEND_AGENT_MODEL_DRY_RUN_FAILED',
            errorMessage: error instanceof Error ? error.message : 'Agent model dry-run failed.',
            missingFields: [],
            status: 'failed',
            workload: route.agentWorkload,
          });
        });
      return;
    }

    void dryRunAgentModelRoute({
      credentials: serviceCredentials,
      now: new Date().toISOString(),
      providers: agentModelProviders,
      request: {
        actor: 'platform-admin',
        workload: route.agentWorkload,
      },
      routes: agentModelRoutes,
    }).then(applyResult);
  };

  return {
    handleAgentModelCredentialChange,
    handleAgentModelProviderChange,
    handleAgentModelRouteChange,
    handleAgentModelRouteDryRun,
  };
}
