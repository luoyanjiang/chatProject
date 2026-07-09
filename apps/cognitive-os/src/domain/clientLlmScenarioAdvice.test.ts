import { describe, expect, it, vi } from 'vitest';

import type {
  AgentModelProviderCatalogItem,
  AgentModelRoute,
  AgentModelServiceCredential,
} from './agentModelSettings';
import {
  buildScenarioAdvicePromptMessage,
  createClientScenarioAdviceApi,
  resolveClientLlmConnection,
} from './clientLlmScenarioAdvice';
import type { CognitiveOsBackendScenarioAdviceRequest } from './backendApi';

const request: CognitiveOsBackendScenarioAdviceRequest = {
  contextSummary: '3 支必赢战役，机会覆盖率 60%。',
  items: [
    { title: '门店销售战役', detail: '关联 3 条机会', metrics: ['机会覆盖率'] },
    { title: '履约效率战役' },
  ],
  scenario: 'strategy',
};

const provider = (overrides: Partial<AgentModelProviderCatalogItem> = {}): AgentModelProviderCatalogItem =>
  ({
    id: 'custom-openai-compatible',
    displayName: '内网网关',
    kind: 'hosted',
    protocol: 'openai-compatible',
    defaultBaseUrl: 'https://gateway.internal/v1',
    credentialHint: 'secret://llm/custom-openai-compatible-api-key',
    defaultModels: ['internal-gpt'],
    capabilities: ['chat'],
    deploymentNote: '',
    ...overrides,
  }) as AgentModelProviderCatalogItem;

const credential = (overrides: Partial<AgentModelServiceCredential> = {}): AgentModelServiceCredential =>
  ({
    id: 'cred-1',
    providerId: 'custom-openai-compatible',
    serviceAccountId: 'svc-1',
    secretRef: 'secret://llm/custom-openai-compatible-api-key',
    status: 'configured',
    scopes: [],
    apiKey: 'sk-internal-123',
    baseUrl: 'https://gateway.internal/v1',
    metadata: { allowExternalData: false, providerKind: 'hosted' },
    ...overrides,
  }) as AgentModelServiceCredential;

const route = (overrides: Partial<AgentModelRoute> = {}): AgentModelRoute =>
  ({
    id: 'route-planning',
    workload: 'project_planning',
    providerId: 'custom-openai-compatible',
    model: 'internal-gpt-planning',
    fallbackProviderId: 'custom-openai-compatible',
    fallbackModel: 'internal-gpt',
    policy: { allowExternalData: false, requiresApprovalForSensitiveData: false, maxOutputTokens: 2048 },
    ...overrides,
  }) as AgentModelRoute;

describe('buildScenarioAdvicePromptMessage', () => {
  it('serializes scenario + summary + numbered items with metrics', () => {
    const message = buildScenarioAdvicePromptMessage(request);
    expect(message).toContain('场景「战略拆解」');
    expect(message).toContain('场景说明：3 支必赢战役');
    expect(message).toContain('1. 门店销售战役：关联 3 条机会（指标：机会覆盖率）');
    expect(message).toContain('2. 履约效率战役');
  });
});

describe('resolveClientLlmConnection', () => {
  it('resolves the first configured plaintext credential on an openai-compatible provider', () => {
    const connection = resolveClientLlmConnection({
      credentials: [credential()],
      providers: [provider()],
      routes: [route()],
    });
    expect(connection).toEqual({
      apiKey: 'sk-internal-123',
      baseUrl: 'https://gateway.internal/v1',
      model: 'internal-gpt-planning',
    });
  });

  it('falls back to the provider default model + base url when route/credential omit them', () => {
    const connection = resolveClientLlmConnection({
      credentials: [credential({ baseUrl: undefined })],
      providers: [provider()],
      routes: [],
    });
    expect(connection).toEqual({
      apiKey: 'sk-internal-123',
      baseUrl: 'https://gateway.internal/v1',
      model: 'internal-gpt',
    });
  });

  it('returns undefined when no plaintext key is configured or status is not configured', () => {
    expect(
      resolveClientLlmConnection({ credentials: [credential({ apiKey: undefined })], providers: [provider()], routes: [] }),
    ).toBeUndefined();
    expect(
      resolveClientLlmConnection({
        credentials: [credential({ status: 'reference_only' })],
        providers: [provider()],
        routes: [],
      }),
    ).toBeUndefined();
  });
});

describe('createClientScenarioAdviceApi', () => {
  it('POSTs to {baseUrl}/chat/completions with the key and returns the model advice', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL, _init?: RequestInit) =>
      new Response(
        JSON.stringify({ model: 'internal-gpt', choices: [{ message: { content: '模型建议：先补齐覆盖率最低的战役。' } }] }),
        { status: 200 },
      ),
    );
    const api = createClientScenarioAdviceApi(
      { apiKey: 'sk-internal-123', baseUrl: 'https://gateway.internal/v1', model: 'internal-gpt' },
      fetchImpl as unknown as typeof fetch,
    );

    const result = await api.generateScenarioAdvice(request);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://gateway.internal/v1/chat/completions');
    expect((init as RequestInit).headers).toMatchObject({ Authorization: 'Bearer sk-internal-123' });
    expect(result).toEqual({
      advice: '模型建议：先补齐覆盖率最低的战役。',
      model: 'internal-gpt',
      provider: 'openai-compatible-chat',
    });
  });

  it('throws on non-ok responses so the caller can fall back to local rules', async () => {
    const fetchImpl = vi.fn(async () => new Response('nope', { status: 401 }));
    const api = createClientScenarioAdviceApi(
      { apiKey: 'bad', baseUrl: 'https://gateway.internal/v1', model: 'internal-gpt' },
      fetchImpl as unknown as typeof fetch,
    );
    await expect(api.generateScenarioAdvice(request)).rejects.toThrow(/HTTP 401/);
  });
});
