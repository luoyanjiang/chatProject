import { describe, expect, it } from 'vitest';
import {
  buildAgentModelProviderCatalog,
  buildDefaultAgentModelServiceCredentials,
  buildDefaultAgentModelRoutes,
  dryRunAgentModelRoute,
  resolveAgentModelRouteRuntime,
  summarizeAgentModelProviderCatalog,
} from './agentModelSettings';

describe('agent model settings', () => {
  it('groups mainstream hosted providers and local open-source runtimes for settings', () => {
    const catalog = buildAgentModelProviderCatalog();

    expect(catalog.filter((provider) => provider.kind === 'hosted').map((provider) => provider.id)).toEqual([
      'openai',
      'azure-openai',
      'anthropic',
      'google-gemini',
      'deepseek',
      'qwen',
      'doubao',
      'baidu-wenxin',
      'tencent-hunyuan',
      'moonshot-kimi',
      'zhipu',
      'minimax',
      'aws-bedrock',
      'openai-compatible-custom',
    ]);
    expect(catalog.filter((provider) => provider.kind === 'local').map((provider) => provider.id)).toEqual([
      'ollama',
      'lm-studio',
      'vllm',
    ]);
    expect(catalog.find((provider) => provider.id === 'openai')).toMatchObject({
      defaultBaseUrl: 'https://api.openai.com/v1',
      protocol: 'openai-compatible',
    });
    expect(catalog.find((provider) => provider.id === 'ollama')).toMatchObject({
      defaultBaseUrl: 'http://localhost:11434/v1',
      protocol: 'openai-compatible',
    });
  });

  it('builds default agent model routes without storing plaintext secrets', () => {
    const routes = buildDefaultAgentModelRoutes();

    expect(routes.map((route) => route.agentWorkload)).toEqual([
      'discussion',
      'daily_summary',
      'idea_research',
      'project_planning',
      'local_private',
    ]);
    expect(routes.every((route) => route.credentialRef.startsWith('secret://'))).toBe(true);
    const localPrivateRoute = routes.find((route) => route.agentWorkload === 'local_private');

    expect(localPrivateRoute).toMatchObject({
      providerId: 'ollama',
    });
    expect(localPrivateRoute).not.toHaveProperty('fallbackProviderId');
  });

  it('summarizes hosted/local readiness for the settings panel', () => {
    const summary = summarizeAgentModelProviderCatalog(buildAgentModelProviderCatalog());

    expect(summary).toEqual({
      hostedCount: 14,
      localCount: 3,
      openAiCompatibleCount: 14,
      total: 17,
    });
  });

  it('builds service credential resources without storing plaintext secret values', () => {
    const credentials = buildDefaultAgentModelServiceCredentials();

    expect(credentials.map((credential) => credential.id)).toContain('llm-openai-api-key');
    expect(credentials.every((credential) => credential.secretRef.startsWith('secret://llm/'))).toBe(true);
    expect(JSON.stringify(credentials)).not.toContain('sk-');
    expect(credentials.find((credential) => credential.providerId === 'openai')).toMatchObject({
      status: 'reference_only',
    });
    expect(credentials.find((credential) => credential.providerId === 'ollama')).toMatchObject({
      status: 'configured',
    });
  });

  it('resolves an agent model runtime with provider, route, credential, and policy', () => {
    const runtime = resolveAgentModelRouteRuntime({
      credentials: buildDefaultAgentModelServiceCredentials(),
      providers: buildAgentModelProviderCatalog(),
      routes: buildDefaultAgentModelRoutes(),
      workload: 'local_private',
    });

    expect(runtime).toMatchObject({
      credential: {
        providerId: 'ollama',
        secretRef: 'secret://llm/local-ollama',
      },
      provider: {
        id: 'ollama',
        kind: 'local',
      },
      route: {
        id: 'local_private',
        policy: {
          allowExternalData: false,
        },
      },
    });
  });

  it('dry-runs model routes without external calls when the secret is only a reference', async () => {
    const result = await dryRunAgentModelRoute({
      credentials: buildDefaultAgentModelServiceCredentials(),
      now: '2026-05-25T18:40:00.000Z',
      providers: buildAgentModelProviderCatalog(),
      request: {
        actor: 'platform-admin',
        workload: 'discussion',
      },
      routes: buildDefaultAgentModelRoutes(),
    });

    expect(result).toMatchObject({
      checkedAt: '2026-05-25T18:40:00.000Z',
      credentialRef: 'secret://llm/openai-api-key',
      missingFields: ['resolvedSecret'],
      model: 'gpt-5.4-mini',
      providerId: 'openai',
      status: 'not_configured',
      workload: 'discussion',
    });
    expect(JSON.stringify(result)).not.toContain('secretValue');
  });
});
