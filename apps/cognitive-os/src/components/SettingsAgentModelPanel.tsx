import { useMemo } from 'react';
import { Bot } from 'lucide-react';

import { Badge, PanelHeader, StructuredList } from './commonUi';
import {
  summarizeAgentModelProviderCatalog,
  type AgentModelDryRunResult,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelServiceCredential,
} from '../domain/agentModelSettings';

export function SettingsAgentModelPanel({
  agentModelDryRunResults,
  agentModelProviders,
  agentModelRoutes,
  serviceCredentials,
  onAgentModelRouteChange,
  onAgentModelRouteDryRun,
}: {
  agentModelDryRunResults: Record<string, AgentModelDryRunResult>;
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  serviceCredentials: AgentModelServiceCredential[];
  onAgentModelRouteChange: (route: AgentModelRoute) => void;
  onAgentModelRouteDryRun: (routeId: string) => void;
}) {
  const agentModelProviderSummary = useMemo(
    () => summarizeAgentModelProviderCatalog(agentModelProviders),
    [agentModelProviders],
  );
  const agentModelProviderById = useMemo(
    () => new Map(agentModelProviders.map((provider) => [provider.id, provider])),
    [agentModelProviders],
  );
  const agentModelCredentialByProviderId = useMemo(
    () => new Map(serviceCredentials.map((credential) => [credential.providerId, credential])),
    [serviceCredentials],
  );

  const updateAgentModelRoute = (route: AgentModelRoute, providerId: string) => {
    const provider = agentModelProviderById.get(providerId);
    const credential = agentModelCredentialByProviderId.get(providerId);

    onAgentModelRouteChange({
      ...route,
      credentialRef: credential?.secretRef ?? provider?.credentialHint ?? route.credentialRef,
      model: provider?.defaultModels[0] ?? route.model,
      providerId,
    });
  };

  const updateAgentModelRouteModel = (route: AgentModelRoute, model: string) => {
    onAgentModelRouteChange({
      ...route,
      model,
    });
  };

  return (
    <div className="panel wide">
      <PanelHeader
        icon={Bot}
        title="AI Agent 模型配置"
        detail={`${agentModelProviderSummary.hostedCount} 个远程厂商 · ${agentModelProviderSummary.localCount} 个本地运行时`}
      />
      <div className="agent-model-summary">
        <span>OpenAI-compatible {agentModelProviderSummary.openAiCompatibleCount}</span>
        <span>密钥只保存 secret ref，不在前端明文保存</span>
        <span>敏感材料默认可切到本地模型</span>
      </div>
      <div className="agent-model-route-grid">
        {agentModelRoutes.map((route) => {
          const provider = agentModelProviderById.get(route.providerId) ?? agentModelProviders[0];
          const fallbackProvider = route.fallbackProviderId
            ? agentModelProviderById.get(route.fallbackProviderId)
            : undefined;
          const credential = agentModelCredentialByProviderId.get(route.providerId);
          const dryRun = agentModelDryRunResults[route.id];

          return (
            <article className="agent-model-route-card" key={route.agentWorkload}>
              <div className="agent-model-route-head">
                <div>
                  <strong>{route.label}</strong>
                  <span>{route.agentWorkload}</span>
                </div>
                <Badge tone={provider.kind === 'local' ? 'accent' : 'positive'}>
                  {provider.kind === 'local' ? 'local' : 'hosted'}
                </Badge>
              </div>
              <div className="agent-model-controls">
                <label>
                  <span>模型厂商</span>
                  <select
                    aria-label={`${route.label}模型厂商`}
                    onChange={(event) => updateAgentModelRoute(route, event.target.value)}
                    value={route.providerId}
                  >
                    <optgroup label="远程托管">
                      {agentModelProviders
                        .filter((item) => item.kind === 'hosted')
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.displayName}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="本地 / 开源运行时">
                      {agentModelProviders
                        .filter((item) => item.kind === 'local')
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.displayName}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </label>
                <label>
                  <span>默认模型</span>
                  <select
                    aria-label={`${route.label}默认模型`}
                    onChange={(event) => updateAgentModelRouteModel(route, event.target.value)}
                    value={route.model}
                  >
                    {provider.defaultModels.map((model) => (
                      <option key={model} value={model}>
                        {model}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <StructuredList
                items={[
                  ['协议', provider.protocol],
                  ['Base URL', provider.defaultBaseUrl],
                  ['Credential', credential?.secretRef ?? route.credentialRef],
                  ['Credential 状态', credential?.status ?? 'missing'],
                  ['Fallback', fallbackProvider ? `${fallbackProvider.displayName} · ${route.fallbackModel}` : '无，保留本地私有'],
                  ['敏感审批', route.policy.requiresApprovalForSensitiveData ? '需要审批' : '本地私有免外发'],
                  ['外发数据', route.policy.allowExternalData ? '允许，遵守权限与审批' : '禁止外发'],
                  ['最近测试', dryRun ? `${dryRun.status} · ${dryRun.checkedAt}` : '未测试'],
                ]}
              />
              <p className="agent-model-note">{provider.deploymentNote}</p>
              {dryRun?.errorMessage && <p className="notice-text">{dryRun.errorMessage}</p>}
              <div className="package-actions">
                <button className="secondary-action" onClick={() => onAgentModelRouteDryRun(route.id)} type="button">
                  测试路由
                </button>
                {dryRun && (
                  <Badge tone={dryRun.status === 'ready' ? 'positive' : dryRun.status === 'failed' ? 'warn' : 'neutral'}>
                    {dryRun.status}
                  </Badge>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
