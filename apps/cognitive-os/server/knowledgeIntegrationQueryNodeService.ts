import {
  createKnowledgeIntegrationApiClient,
  type KnowledgeIntegrationContract,
  type KnowledgeIntegrationQueryMode,
  type KnowledgeIntegrationQueryRequest,
  type KnowledgeIntegrationQueryResult,
} from './knowledgeIntegrationApiClient';
import type { KnowledgeIntegrationApiAuth } from './knowledgePlatformIntakeSyncService';

export type KnowledgeIntegrationQueryNodeServiceAction = 'contract' | 'query';

export interface KnowledgeIntegrationQueryNodeServiceConfig {
  action: KnowledgeIntegrationQueryNodeServiceAction;
  auth: KnowledgeIntegrationApiAuth;
  baseUrl: string;
  query: KnowledgeIntegrationQueryRequest;
}

export interface KnowledgeIntegrationQueryNodeServiceOptions {
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
}

export type KnowledgeIntegrationQueryNodeServiceResult =
  | {
      action: 'contract';
      result: KnowledgeIntegrationContract;
    }
  | {
      action: 'query';
      result: KnowledgeIntegrationQueryResult;
    };

const parseRoles = (value?: string) =>
  (value ?? 'viewer')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const parseQueryMode = (value?: string): KnowledgeIntegrationQueryMode => {
  if (value === 'search' || value === 'ask' || value === 'both') {
    return value;
  }

  return 'both';
};

const parseAction = (value?: string): KnowledgeIntegrationQueryNodeServiceAction =>
  value === 'contract' ? 'contract' : 'query';

export function readKnowledgeIntegrationQueryNodeServiceConfig(
  env: Record<string, string | undefined> = process.env,
): KnowledgeIntegrationQueryNodeServiceConfig {
  const baseUrl =
    env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL ??
    env.KNOWLEDGE_PLATFORM_INTEGRATION_BASE_URL ??
    env.KNOWLEDGE_PLATFORM_BASE_URL;

  if (!baseUrl) {
    throw new Error('COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL is required.');
  }

  return {
    action: parseAction(env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_ACTION),
    auth: {
      roles: parseRoles(env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES),
      userId: env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID ?? 'external_pm_system',
    },
    baseUrl,
    query: {
      maxItems: Number(env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY_MAX_ITEMS ?? '8'),
      mode: parseQueryMode(env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY_MODE),
      query: env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY ?? '',
    },
  };
}

export async function runKnowledgeIntegrationQueryNodeService({
  env = process.env,
  fetchFn,
}: KnowledgeIntegrationQueryNodeServiceOptions = {}): Promise<KnowledgeIntegrationQueryNodeServiceResult> {
  const config = readKnowledgeIntegrationQueryNodeServiceConfig(env);
  const client = createKnowledgeIntegrationApiClient({
    auth: config.auth,
    baseUrl: config.baseUrl,
    ...(fetchFn ? { fetchFn } : {}),
  });

  if (config.action === 'contract') {
    return {
      action: 'contract',
      result: await client.discoverContract(),
    };
  }

  return {
    action: 'query',
    result: await client.query(config.query),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await runKnowledgeIntegrationQueryNodeService();

  console.log(JSON.stringify(result, null, 2));
}
