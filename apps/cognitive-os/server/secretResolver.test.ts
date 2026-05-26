import { describe, expect, it } from 'vitest';
import {
  buildDefaultAgentModelServiceCredentials,
  type AgentModelServiceCredential,
} from '../src/domain/agentModelSettings';
import {
  buildEnvSecretResolver,
  materializeAgentModelCredentials,
  materializeJiraProjectManagementAdapterConfig,
} from './secretResolver';

describe('server secret resolver', () => {
  it('resolves secret refs from environment mappings without exposing plaintext in summaries', async () => {
    const resolver = buildEnvSecretResolver({
      env: {
        JIRA_API_TOKEN: 'jira-token-secret',
      },
    });

    const resolution = await resolver.resolve('secret://jira/api-token', {
      purpose: 'jira_connector_validate',
      workspaceId: 'ws-1',
    });

    expect(resolution).toMatchObject({
      ref: 'secret://jira/api-token',
      status: 'resolved',
      source: 'env:JIRA_API_TOKEN',
    });
    expect(JSON.stringify({ ...resolution, value: undefined })).not.toContain('jira-token-secret');
  });

  it('marks hosted agent model credentials configured only when the secret ref resolves', async () => {
    const credentials = buildDefaultAgentModelServiceCredentials();
    const resolver = buildEnvSecretResolver({
      env: {
        LLM_OPENAI_API_KEY: 'sk-openai',
      },
    });

    const result = await materializeAgentModelCredentials({
      credentials,
      resolver,
      context: {
        purpose: 'agent_model_dry_run',
        workspaceId: 'default',
      },
    });

    const openAiCredential = result.credentials.find((credential) => credential.providerId === 'openai');
    const anthropicCredential = result.credentials.find((credential) => credential.providerId === 'anthropic');

    expect(openAiCredential).toMatchObject({
      providerId: 'openai',
      secretRef: 'secret://llm/openai-api-key',
      status: 'configured',
    });
    expect(anthropicCredential).toMatchObject({
      providerId: 'anthropic',
      status: 'missing',
    });
    expect(JSON.stringify(result.resolutions)).not.toContain('sk-openai');
  });

  it('leaves local model credentials configured without resolving external secrets', async () => {
    const credentials: AgentModelServiceCredential[] = [
      {
        id: 'llm-local',
        metadata: {
          allowExternalData: false,
          providerKind: 'local',
        },
        providerId: 'ollama',
        scopes: ['local_private'],
        secretRef: 'secret://llm/local-ollama',
        serviceAccountId: 'llm-ollama',
        status: 'configured',
      },
    ];
    const resolver = buildEnvSecretResolver({ env: {} });

    const result = await materializeAgentModelCredentials({
      credentials,
      resolver,
      context: {
        purpose: 'agent_model_dry_run',
        workspaceId: 'default',
      },
    });

    expect(result.credentials[0].status).toBe('configured');
    expect(result.resolutions).toEqual([]);
  });

  it('materializes Jira config from refs for server-only adapter use', async () => {
    const resolver = buildEnvSecretResolver({
      env: {
        JIRA_API_TOKEN: 'jira-token-secret',
        JIRA_BASE_URL: 'https://acme.atlassian.net',
        JIRA_EMAIL: 'ops@example.com',
        JIRA_PROJECT_KEY: 'COPS',
        JIRA_WEBHOOK_SECRET: 'jira-webhook-secret',
      },
    });

    const result = await materializeJiraProjectManagementAdapterConfig({
      config: {
        apiTokenRef: 'secret://jira/api-token',
        authMode: 'api_token',
        baseUrlRef: 'secret://jira/base-url',
        deploymentKind: 'cloud',
        emailRef: 'secret://jira/email',
        projectKeyRef: 'secret://jira/project-key',
        webhookSecretRef: 'secret://jira/webhook-secret',
      },
      context: {
        purpose: 'jira_connector_validate',
        workspaceId: 'default',
      },
      resolver,
    });

    expect(result.config).toMatchObject({
      apiToken: 'jira-token-secret',
      baseUrl: 'https://acme.atlassian.net',
      email: 'ops@example.com',
      projectKey: 'COPS',
      webhookSecret: 'jira-webhook-secret',
    });
    expect(JSON.stringify(result.resolutions)).not.toContain('jira-token-secret');
    expect(JSON.stringify(result.resolutions)).not.toContain('jira-webhook-secret');
  });
});
