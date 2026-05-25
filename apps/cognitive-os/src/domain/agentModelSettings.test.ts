import { describe, expect, it } from 'vitest';
import {
  buildAgentModelProviderCatalog,
  buildDefaultAgentModelRoutes,
  summarizeAgentModelProviderCatalog,
} from './agentModelSettings';

describe('agent model settings', () => {
  it('groups mainstream hosted providers and local open-source runtimes for settings', () => {
    const catalog = buildAgentModelProviderCatalog();

    expect(catalog.filter((provider) => provider.kind === 'hosted').map((provider) => provider.id)).toEqual([
      'openai',
      'anthropic',
      'google-gemini',
      'deepseek',
      'qwen',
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
      hostedCount: 5,
      localCount: 3,
      openAiCompatibleCount: 7,
      total: 8,
    });
  });
});
