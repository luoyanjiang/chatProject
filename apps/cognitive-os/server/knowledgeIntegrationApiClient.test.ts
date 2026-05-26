import { describe, expect, it } from 'vitest';
import {
  createKnowledgeIntegrationApiClient,
  type KnowledgeIntegrationQueryRequest,
} from './knowledgeIntegrationApiClient';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('knowledge integration api client', () => {
  it('discovers the stable knowledge integration contract with actor headers', async () => {
    const requests: Array<{ headers: Headers; method: string; url: string }> = [];
    const client = createKnowledgeIntegrationApiClient({
      baseUrl: 'https://knowledge.example.com/',
      auth: {
        userId: 'external_pm_system',
        roles: ['viewer'],
      },
      fetchFn: async (input, init) => {
        requests.push({
          headers: new Headers(init?.headers),
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          endpoints: ['/api/integrations/knowledge/query'],
          schemaVersion: 'knowledge-integration.contract.v1',
        });
      },
    });

    const contract = await client.discoverContract();

    expect(contract).toMatchObject({
      schemaVersion: 'knowledge-integration.contract.v1',
      endpoints: ['/api/integrations/knowledge/query'],
    });
    expect(requests).toEqual([
      {
        url: 'https://knowledge.example.com/api/integrations/knowledge/contract',
        method: 'GET',
        headers: expect.any(Headers),
      },
    ]);
    expect(requests[0].headers.get('x-user-id')).toBe('external_pm_system');
    expect(requests[0].headers.get('x-user-roles')).toBe('viewer');
  });

  it('queries search and cited answer packages from the stable knowledge integration API', async () => {
    const requests: Array<{ body?: unknown; headers: Headers; method: string; url: string }> = [];
    const client = createKnowledgeIntegrationApiClient({
      baseUrl: 'https://knowledge.example.com',
      auth: {
        userId: 'external_pm_system',
        roles: ['viewer'],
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
            text: 'CRM Revamp 上次复盘的主要风险是数据迁移和回滚演练不足。',
          },
          search: {
            items: [
              {
                id: 'memory:crm-risk',
                summary: '每个 release wave 必须包含一次数据迁移 dry-run。',
                title: 'CRM Revamp 复盘经验',
              },
            ],
          },
        });
      },
    });
    const request: KnowledgeIntegrationQueryRequest = {
      maxItems: 8,
      mode: 'both',
      query: 'CRM Revamp 上次复盘有哪些数据迁移风险？',
    };

    const result = await client.query(request);

    expect(result).toMatchObject({
      answer: {
        citations: ['memory:crm-risk'],
      },
      search: {
        items: [
          {
            id: 'memory:crm-risk',
          },
        ],
      },
    });
    expect(requests).toEqual([
      {
        url: 'https://knowledge.example.com/api/integrations/knowledge/query',
        method: 'POST',
        headers: expect.any(Headers),
        body: request,
      },
    ]);
    expect(requests[0].headers.get('content-type')).toBe('application/json');
    expect(requests[0].headers.get('x-user-id')).toBe('external_pm_system');
    expect(requests[0].headers.get('x-user-roles')).toBe('viewer');
  });
});
