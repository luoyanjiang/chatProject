import type { AgentModelServiceCredential } from '../src/domain/agentModelSettings';
import type { JiraProjectManagementAdapterConfig } from './connectors/jiraProjectManagementAdapter';

export type SecretResolvePurpose =
  | 'agent_model_dry_run'
  | 'jira_connector_validate'
  | 'jira_connector_run'
  | 'jira_webhook';

export type SecretResolutionStatus = 'blocked' | 'missing' | 'resolved';

export interface SecretResolveContext {
  actor?: string;
  purpose: SecretResolvePurpose;
  serviceAccountId?: string;
  tenantId?: string;
  workspaceId?: string;
}

export interface SecretResolution {
  errorMessage?: string;
  ref: string;
  source?: string;
  status: SecretResolutionStatus;
  value?: string;
}

export interface SecretResolutionSummary {
  errorMessage?: string;
  ref: string;
  source?: string;
  status: SecretResolutionStatus;
}

export interface SecretResolver {
  resolve: (ref: string, context: SecretResolveContext) => Promise<SecretResolution>;
}

export interface EnvSecretResolverOptions {
  env?: Record<string, string | undefined>;
  mappings?: Record<string, string | string[]>;
}

export interface AgentModelCredentialMaterializationResult {
  credentials: AgentModelServiceCredential[];
  resolutions: SecretResolutionSummary[];
}

export interface JiraConfigMaterializationResult {
  config: JiraProjectManagementAdapterConfig;
  resolutions: SecretResolutionSummary[];
}

const defaultSecretEnvMappings: Record<string, string[]> = {
  'secret://jira/api-token': ['JIRA_API_TOKEN'],
  'secret://jira/base-url': ['JIRA_BASE_URL'],
  'secret://jira/bearer-token': ['JIRA_BEARER_TOKEN'],
  'secret://jira/cloud-id': ['JIRA_CLOUD_ID'],
  'secret://jira/email': ['JIRA_EMAIL'],
  'secret://jira/pat': ['JIRA_PERSONAL_ACCESS_TOKEN', 'JIRA_PAT'],
  'secret://jira/project-key': ['JIRA_PROJECT_KEY'],
  'secret://jira/webhook-secret': ['JIRA_WEBHOOK_SECRET'],
  'secret://llm/anthropic-api-key': ['LLM_ANTHROPIC_API_KEY', 'ANTHROPIC_API_KEY'],
  'secret://llm/deepseek-api-key': ['LLM_DEEPSEEK_API_KEY', 'DEEPSEEK_API_KEY'],
  'secret://llm/google-gemini-api-key': ['LLM_GOOGLE_GEMINI_API_KEY', 'GEMINI_API_KEY'],
  'secret://llm/openai-api-key': ['LLM_OPENAI_API_KEY', 'OPENAI_API_KEY'],
  'secret://llm/qwen-dashscope-api-key': ['LLM_QWEN_DASHSCOPE_API_KEY', 'DASHSCOPE_API_KEY'],
};

const normalizeMapping = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value : value ? [value] : [];

export const canonicalEnvNameForSecretRef = (ref: string) =>
  ref.replace(/^secret:\/\//, '').replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toUpperCase();

const envNamesForSecretRef = (ref: string, mappings: Record<string, string | string[]>) => {
  const configured = normalizeMapping(mappings[ref]);
  const defaults = defaultSecretEnvMappings[ref] ?? [];
  const canonical = canonicalEnvNameForSecretRef(ref);

  return Array.from(new Set([...configured, ...defaults, canonical]));
};

const summarizeResolution = (resolution: SecretResolution): SecretResolutionSummary => ({
  errorMessage: resolution.errorMessage,
  ref: resolution.ref,
  source: resolution.source,
  status: resolution.status,
});

export const buildEnvSecretResolver = ({
  env = typeof process === 'undefined' ? {} : process.env,
  mappings = {},
}: EnvSecretResolverOptions = {}): SecretResolver => ({
  resolve: async (ref) => {
    const envNames = envNamesForSecretRef(ref, mappings);
    const envName = envNames.find((name) => {
      const value = env[name];

      return typeof value === 'string' && value.trim().length > 0;
    });

    if (!envName) {
      return {
        ref,
        status: 'missing',
      };
    }

    return {
      ref,
      source: `env:${envName}`,
      status: 'resolved',
      value: env[envName],
    };
  },
});

export const materializeAgentModelCredentials = async ({
  context,
  credentials,
  resolver,
}: {
  context: SecretResolveContext;
  credentials: AgentModelServiceCredential[];
  resolver?: SecretResolver;
}): Promise<AgentModelCredentialMaterializationResult> => {
  if (!resolver) {
    return {
      credentials,
      resolutions: [],
    };
  }

  const resolutions: SecretResolutionSummary[] = [];
  const materializedCredentials = await Promise.all(
    credentials.map(async (credential) => {
      if (credential.metadata.providerKind === 'local' && credential.status === 'configured') {
        return credential;
      }

      const resolution = await resolver.resolve(credential.secretRef, {
        ...context,
        serviceAccountId: credential.serviceAccountId,
      });
      resolutions.push(summarizeResolution(resolution));

      if (resolution.status === 'resolved') {
        return {
          ...credential,
          status: 'configured' as const,
        };
      }

      if (resolution.status === 'missing') {
        return {
          ...credential,
          status: 'missing' as const,
        };
      }

      return {
        ...credential,
        status: 'disabled' as const,
      };
    }),
  );

  return {
    credentials: materializedCredentials,
    resolutions,
  };
};

const resolveConfigValue = async ({
  context,
  currentValue,
  ref,
  resolver,
  resolutions,
}: {
  context: SecretResolveContext;
  currentValue?: string;
  ref?: string;
  resolver?: SecretResolver;
  resolutions: SecretResolutionSummary[];
}) => {
  if (currentValue || !ref || !resolver) {
    return currentValue;
  }

  const resolution = await resolver.resolve(ref, context);
  resolutions.push(summarizeResolution(resolution));

  return resolution.status === 'resolved' ? resolution.value : undefined;
};

export const materializeJiraProjectManagementAdapterConfig = async ({
  config,
  context,
  resolver,
}: {
  config: JiraProjectManagementAdapterConfig;
  context: SecretResolveContext;
  resolver?: SecretResolver;
}): Promise<JiraConfigMaterializationResult> => {
  const resolutions: SecretResolutionSummary[] = [];

  return {
    config: {
      ...config,
      apiToken: await resolveConfigValue({
        context,
        currentValue: config.apiToken,
        ref: config.apiTokenRef,
        resolver,
        resolutions,
      }),
      baseUrl: await resolveConfigValue({
        context,
        currentValue: config.baseUrl,
        ref: config.baseUrlRef,
        resolver,
        resolutions,
      }),
      bearerToken: await resolveConfigValue({
        context,
        currentValue: config.bearerToken,
        ref: config.bearerTokenRef,
        resolver,
        resolutions,
      }),
      cloudId: await resolveConfigValue({
        context,
        currentValue: config.cloudId,
        ref: config.cloudIdRef,
        resolver,
        resolutions,
      }),
      email: await resolveConfigValue({
        context,
        currentValue: config.email,
        ref: config.emailRef,
        resolver,
        resolutions,
      }),
      personalAccessToken: await resolveConfigValue({
        context,
        currentValue: config.personalAccessToken,
        ref: config.personalAccessTokenRef,
        resolver,
        resolutions,
      }),
      projectKey: await resolveConfigValue({
        context,
        currentValue: config.projectKey,
        ref: config.projectKeyRef,
        resolver,
        resolutions,
      }),
      webhookSecret: await resolveConfigValue({
        context,
        currentValue: config.webhookSecret,
        ref: config.webhookSecretRef,
        resolver,
        resolutions,
      }),
    },
    resolutions,
  };
};
