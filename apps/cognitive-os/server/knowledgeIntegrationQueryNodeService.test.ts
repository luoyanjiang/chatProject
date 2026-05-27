import { describe, expect, it } from 'vitest';
import {
  readKnowledgeIntegrationQueryNodeServiceConfig,
  runKnowledgeIntegrationQueryNodeService,
} from './knowledgeIntegrationQueryNodeService';

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('knowledge integration query node service', () => {
  it('reads query config from environment', () => {
    expect(
      readKnowledgeIntegrationQueryNodeServiceConfig({
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL: 'https://knowledge.example.com',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY_MAX_ITEMS: '8',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY_MODE: 'both',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID: 'external_pm_system',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES: 'viewer,knowledge_reader',
      }),
    ).toEqual({
      action: 'query',
      auth: {
        roles: ['viewer', 'knowledge_reader'],
        userId: 'external_pm_system',
      },
      baseUrl: 'https://knowledge.example.com',
      query: {
        maxItems: 8,
        mode: 'both',
        query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
      },
    });
  });

  it('runs a stable knowledge integration query from environment config', async () => {
    const requests: Array<{ body?: unknown; headers: Headers; method: string; url: string }> = [];

    const result = await runKnowledgeIntegrationQueryNodeService({
      env: {
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL: 'https://knowledge.example.com',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_QUERY: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID: 'external_pm_system',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES: 'viewer',
      },
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          headers: new Headers(init?.headers),
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          answer: {
            citations: ['memory:crm-risk'],
            text: '主要风险是数据迁移 dry-run 和 rollback checklist 不完整。',
          },
        });
      },
    });

    expect(result).toMatchObject({
      action: 'query',
      result: {
        answer: {
          citations: ['memory:crm-risk'],
        },
      },
    });
    expect(requests).toEqual([
      {
        url: 'https://knowledge.example.com/api/integrations/knowledge/query',
        method: 'POST',
        headers: expect.any(Headers),
        body: {
          maxItems: 8,
          mode: 'both',
          query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
        },
      },
    ]);
    expect(requests[0].headers.get('x-user-id')).toBe('external_pm_system');
    expect(requests[0].headers.get('x-user-roles')).toBe('viewer');
  });

  it('can run contract discovery from environment config', async () => {
    const result = await runKnowledgeIntegrationQueryNodeService({
      env: {
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_ACTION: 'contract',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL: 'https://knowledge.example.com',
      },
      fetchFn: async () =>
        jsonResponse({
          endpoints: ['/api/integrations/knowledge/query'],
          schemaVersion: 'knowledge-integration.contract.v1',
        }),
    });

    expect(result).toEqual({
      action: 'contract',
      result: {
        endpoints: ['/api/integrations/knowledge/query'],
        schemaVersion: 'knowledge-integration.contract.v1',
      },
    });
  });
});
