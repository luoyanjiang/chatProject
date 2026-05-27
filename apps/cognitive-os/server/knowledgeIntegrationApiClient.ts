import type { KnowledgeIntegrationApiAuth } from './knowledgePlatformIntakeSyncService';

export type KnowledgeIntegrationQueryMode = 'search' | 'ask' | 'both';

export interface KnowledgeIntegrationApiClientOptions {
  auth?: KnowledgeIntegrationApiAuth;
  baseUrl: string;
  fetchFn?: typeof fetch;
}

export interface KnowledgeIntegrationContract {
  schemaVersion?: string;
  endpoints?: string[];
  [key: string]: unknown;
}

export interface KnowledgeIntegrationQueryRequest {
  mode: KnowledgeIntegrationQueryMode;
  query: string;
  maxItems?: number;
}

export interface KnowledgeIntegrationQueryResult {
  search?: {
    items?: Array<{
      id?: string;
      title?: string;
      summary?: string;
      [key: string]: unknown;
    }>;
    [key: string]: unknown;
  };
  answer?: {
    text?: string;
    citations?: string[];
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface KnowledgeIntegrationApiClient {
  discoverContract: () => Promise<KnowledgeIntegrationContract>;
  query: (request: KnowledgeIntegrationQueryRequest) => Promise<KnowledgeIntegrationQueryResult>;
}

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const knowledgeIntegrationPath = (baseUrl: string, path: string) =>
  `${trimTrailingSlash(baseUrl)}/api/integrations/knowledge/${path}`;

const buildActorHeaders = (auth?: KnowledgeIntegrationApiAuth) => ({
  'x-user-id': auth?.userId ?? 'external_pm_system',
  'x-user-roles': (auth?.roles ?? ['viewer']).join(','),
});

const readJson = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    throw new Error(`Knowledge integration API request failed with HTTP ${response.status}.`);
  }

  return response.json() as Promise<T>;
};

export function createKnowledgeIntegrationApiClient({
  auth,
  baseUrl,
  fetchFn = fetch,
}: KnowledgeIntegrationApiClientOptions): KnowledgeIntegrationApiClient {
  return {
    discoverContract: async () =>
      readJson<KnowledgeIntegrationContract>(
        await fetchFn(knowledgeIntegrationPath(baseUrl, 'contract'), {
          method: 'GET',
          headers: buildActorHeaders(auth),
        }),
      ),
    query: async (request) =>
      readJson<KnowledgeIntegrationQueryResult>(
        await fetchFn(knowledgeIntegrationPath(baseUrl, 'query'), {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...buildActorHeaders(auth),
          },
          body: JSON.stringify(request),
        }),
      ),
  };
}
