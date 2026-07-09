import { useMemo, useState } from 'react';
import { Bot } from 'lucide-react';

import { Badge, PanelHeader, StructuredList } from './commonUi';
import {
  summarizeAgentModelProviderCatalog,
  type AgentModelDryRunResult,
  type AgentModelCredentialStatus,
  type AgentModelProviderCatalogItem,
  type AgentModelRoute,
  type AgentModelServiceCredential,
} from '../domain/agentModelSettings';

type AgentModelProviderDraft = {
  apiKey: string;
  baseUrl: string;
  secretRef: string;
  status: AgentModelCredentialStatus;
};

const agentModelCredentialStatusOptions: Array<{ label: string; value: AgentModelCredentialStatus }> = [
  { label: '已配置', value: 'configured' },
  { label: 'Secret 引用', value: 'reference_only' },
  { label: '缺失', value: 'missing' },
  { label: '停用', value: 'disabled' },
];

const credentialIdFromSecretRef = (secretRef: string) => secretRef.replace(/^secret:\/\//, '').replace(/[^a-z0-9]+/gi, '-');

const buildProviderDrafts = (
  providers: AgentModelProviderCatalogItem[],
  credentials: AgentModelServiceCredential[],
): Record<string, AgentModelProviderDraft> =>
  Object.fromEntries(
    providers.map((provider) => {
      const credential = credentials.find((item) => item.providerId === provider.id);

      return [
        provider.id,
        {
          apiKey: credential?.apiKey ?? '',
          baseUrl: credential?.baseUrl ?? provider.defaultBaseUrl,
          secretRef: credential?.secretRef ?? provider.credentialHint,
          status: credential?.status ?? (provider.kind === 'local' ? 'configured' : 'reference_only'),
        },
      ];
    }),
  );

export function SettingsAgentModelPanel({
  agentModelDryRunResults,
  agentModelProviders,
  agentModelRoutes,
  serviceCredentials,
  onAgentModelCredentialChange,
  onAgentModelProviderChange,
  onAgentModelRouteChange,
  onAgentModelRouteDryRun,
}: {
  agentModelDryRunResults: Record<string, AgentModelDryRunResult>;
  agentModelProviders: AgentModelProviderCatalogItem[];
  agentModelRoutes: AgentModelRoute[];
  serviceCredentials: AgentModelServiceCredential[];
  onAgentModelCredentialChange: (credential: AgentModelServiceCredential) => void;
  onAgentModelProviderChange: (provider: AgentModelProviderCatalogItem) => void;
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
  const providerDraftDefaults = useMemo(
    () => buildProviderDrafts(agentModelProviders, serviceCredentials),
    [agentModelProviders, serviceCredentials],
  );
  const [providerDraftOverrides, setProviderDraftOverrides] = useState<Record<string, Partial<AgentModelProviderDraft>>>({});
  const providerDrafts = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(providerDraftDefaults).map(([providerId, draft]) => [
          providerId,
          {
            ...draft,
            ...providerDraftOverrides[providerId],
          },
        ]),
      ) as Record<string, AgentModelProviderDraft>,
    [providerDraftDefaults, providerDraftOverrides],
  );

  const updateProviderDraft = (providerId: string, patch: Partial<AgentModelProviderDraft>) => {
    setProviderDraftOverrides((current) => ({
      ...current,
      [providerId]: {
        ...current[providerId],
        ...patch,
      },
    }));
  };

  const saveProviderSettings = (provider: AgentModelProviderCatalogItem) => {
    const draft = providerDrafts[provider.id] ?? {
      apiKey: '',
      baseUrl: provider.defaultBaseUrl,
      secretRef: provider.credentialHint,
      status: provider.kind === 'local' ? 'configured' : 'reference_only',
    };
    const nextSecretRef = draft.secretRef.trim() || provider.credentialHint;
    const nextApiKey = draft.apiKey.trim();
    const nextBaseUrl = draft.baseUrl.trim() || provider.defaultBaseUrl;
    const nextProvider: AgentModelProviderCatalogItem = {
      ...provider,
      credentialHint: nextSecretRef,
      defaultBaseUrl: draft.baseUrl.trim() || provider.defaultBaseUrl,
    };
    const currentCredential = agentModelCredentialByProviderId.get(provider.id);
    const routeScopes = Array.from(
      new Set(
        agentModelRoutes
          .filter((route) => route.providerId === provider.id || route.fallbackProviderId === provider.id)
          .map((route) => route.agentWorkload),
      ),
    );
    const nextCredential: AgentModelServiceCredential = {
      id: currentCredential?.id ?? credentialIdFromSecretRef(nextSecretRef),
      metadata: {
        allowExternalData: provider.kind === 'hosted',
        providerKind: provider.kind,
      },
      providerId: provider.id,
      scopes: currentCredential?.scopes.length ? currentCredential.scopes : routeScopes,
      secretRef: nextSecretRef,
      serviceAccountId: currentCredential?.serviceAccountId ?? `llm-${provider.id}`,
      status: draft.status,
      // 前端直连：明文 key + base url（仅在填写时写入；⚠️ 明文存本地）。
      ...(nextApiKey ? { apiKey: nextApiKey } : {}),
      baseUrl: nextBaseUrl,
    };

    onAgentModelProviderChange(nextProvider);
    onAgentModelCredentialChange(nextCredential);
    agentModelRoutes
      .filter((route) => route.providerId === provider.id)
      .forEach((route) =>
        onAgentModelRouteChange({
          ...route,
          credentialRef: nextSecretRef,
        }),
      );
  };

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
    <section aria-label="大模型配置" className="panel wide">
      <PanelHeader
        icon={Bot}
        title="大模型配置"
        detail={`${agentModelProviderSummary.hostedCount} 个远程厂商 · ${agentModelProviderSummary.localCount} 个本地运行时`}
      />
      <div className="agent-model-summary">
        <span>OpenAI-compatible {agentModelProviderSummary.openAiCompatibleCount}</span>
        <span>默认只存 secret ref（服务端解析），不落明文</span>
        <span className="agent-model-summary-warn">
          ⚠️ 前端直连：填明文 API Key 后浏览器直调网关，密钥明文存本地，仅限自托管/内网可信环境（需网关允许 CORS）
        </span>
      </div>
      <div className="agent-model-provider-board" aria-label="大模型厂商与 API Key">
        {agentModelProviders.map((provider) => {
          const credential = agentModelCredentialByProviderId.get(provider.id);
          const draft = providerDrafts[provider.id] ?? {
            apiKey: credential?.apiKey ?? '',
            baseUrl: credential?.baseUrl ?? provider.defaultBaseUrl,
            secretRef: credential?.secretRef ?? provider.credentialHint,
            status: credential?.status ?? (provider.kind === 'local' ? 'configured' : 'reference_only'),
          };

          return (
            <article aria-label={`模型厂商：${provider.displayName}`} className="agent-model-provider-card" key={provider.id}>
              <div className="agent-model-provider-head">
                <div>
                  <strong>{provider.displayName}</strong>
                  <span>{provider.protocol}</span>
                </div>
                <Badge tone={provider.kind === 'local' ? 'accent' : 'positive'}>
                  {provider.kind === 'local' ? '本地' : '托管'}
                </Badge>
              </div>
              <div className="agent-model-provider-fields">
                <label>
                  <span>Base URL</span>
                  <input
                    aria-label={`${provider.displayName} Base URL`}
                    onChange={(event) => updateProviderDraft(provider.id, { baseUrl: event.target.value })}
                    value={draft.baseUrl}
                  />
                </label>
                <label>
                  <span>API Key Secret Ref</span>
                  <input
                    aria-label={`${provider.displayName} API Key Secret Ref`}
                    onChange={(event) => updateProviderDraft(provider.id, { secretRef: event.target.value })}
                    value={draft.secretRef}
                  />
                </label>
                {provider.protocol === 'openai-compatible' ? (
                  <label>
                    <span>API Key（明文·前端直连）</span>
                    <input
                      aria-label={`${provider.displayName} 前端直连 API Key`}
                      autoComplete="off"
                      onChange={(event) => updateProviderDraft(provider.id, { apiKey: event.target.value })}
                      placeholder="sk-…（自托管/内网网关，浏览器直调）"
                      type="password"
                      value={draft.apiKey}
                    />
                  </label>
                ) : null}
                <label>
                  <span>凭证状态</span>
                  <select
                    aria-label={`${provider.displayName} Credential 状态`}
                    onChange={(event) =>
                      updateProviderDraft(provider.id, { status: event.target.value as AgentModelCredentialStatus })
                    }
                    value={draft.status}
                  >
                    {agentModelCredentialStatusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="agent-model-provider-models" aria-label={`${provider.displayName} 默认模型`}>
                {provider.defaultModels.slice(0, 3).map((model) => (
                  <span key={model}>{model}</span>
                ))}
              </div>
              <p className="agent-model-note">{provider.deploymentNote}</p>
              <div className="package-actions">
                <button className="secondary-action" onClick={() => saveProviderSettings(provider)} type="button">
                  保存模型凭证：{provider.displayName}
                </button>
                <Badge tone={draft.status === 'configured' ? 'positive' : draft.status === 'disabled' ? 'neutral' : 'warn'}>
                  {draft.status}
                </Badge>
              </div>
            </article>
          );
        })}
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
                <button
                  aria-label={`测试路由：${route.label}`}
                  className="secondary-action"
                  onClick={() => onAgentModelRouteDryRun(route.id)}
                  type="button"
                >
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
    </section>
  );
}
