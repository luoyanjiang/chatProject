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
  setAgentModelRoutes: (updater: (current: AgentModelRoute[]) => AgentModelRoute[]) => void;
}

export function createAgentModelRouteActions({
  addAuditEvent,
  agentModelProviders,
  agentModelRoutes,
  resourceApi,
  serviceCredentials,
  setAgentModelDryRunResults,
  setAgentModelRoutes,
}: CreateAgentModelRouteActionsOptions) {
  const handleAgentModelRouteChange = (nextRoute: AgentModelRoute) => {
    setAgentModelRoutes((current) =>
      current.map((route) =>
        route.id === nextRoute.id || route.agentWorkload === nextRoute.agentWorkload ? nextRoute : route,
      ),
    );

    if (resourceApi) {
      void resourceApi.upsertResource('agent_model_routes', nextRoute, nextRoute.id).catch((error: unknown) => {
        addAuditEvent(
          createBackendResourceMutationFailureAuditEvent({
            actor: 'Cognitive OS Client',
            createdAt: new Date().toISOString(),
            error,
            operation: '更新 Agent 模型路由',
            resourceId: nextRoute.id,
            resourceTable: 'agent_model_routes',
          }),
          { openPanel: true },
        );
      });
    }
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
    handleAgentModelRouteChange,
    handleAgentModelRouteDryRun,
  };
}
