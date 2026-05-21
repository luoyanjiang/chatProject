import { createServer } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildProjectHandoffPayload,
  buildProjectInitiationPackage,
  buildProjectManagementAdapterPayload,
  buildProjectManagementConnectorRequest,
  buildProductionPipeline,
} from '../../src/domain/selectors';
import type { IdeaRecord, ProjectManagementConnectorRequest } from '../../src/domain/types';
import {
  runPlaneProjectManagementAdapter,
  validatePlaneProjectManagementAdapterConfig,
} from './planeProjectManagementAdapter';

const idea: IdeaRecord = {
  id: 'idea-roi',
  title: '行业化 ROI 证明材料',
  status: 'Researched',
  summary: '帮助中型客户 champion 完成内部预算审批。',
  sourceChannelId: 'channel-sales',
  relatedTopicIds: ['topic-roi-proof'],
  evidence: [
    { id: 'ev-1', label: '3 个客户反馈审批材料不足', strength: 0.8 },
    { id: 'ev-2', label: '历史案例显示 ROI 材料缩短销售周期', strength: 0.7 },
  ],
  assumptions: [
    { id: 'asm-1', label: 'champion 会使用材料推进预算审批', status: 'supported' },
    { id: 'asm-2', label: '销售能稳定记录审批结果', status: 'unverified' },
  ],
  successMetrics: ['预算审批阶段推进率', '销售周期'],
  risks: ['客户不信任 ROI 假设'],
  knowledgeLinks: ['knowledge-budget-approval'],
  productType: '运营实验型',
};

const buildPlaneRequest = (): ProjectManagementConnectorRequest => {
  const projectPackage = {
    ...buildProjectInitiationPackage(idea),
    status: 'approved' as const,
  };
  const pipeline = buildProductionPipeline(projectPackage);
  const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
  const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'plane');

  return buildProjectManagementConnectorRequest(adapterPayload);
};

const openedServers: Array<{ close: () => Promise<void> }> = [];

const startPlaneServer = async () => {
  const received: Array<{
    body: unknown;
    headers: Record<string, string | string[] | undefined>;
    method?: string;
    url?: string;
  }> = [];
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];

    request.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
    request.on('end', () => {
      const bodyText = Buffer.concat(chunks).toString('utf8');
      const body = bodyText ? JSON.parse(bodyText) : undefined;
      received.push({
        body,
        headers: request.headers,
        method: request.method,
        url: request.url,
      });

      response.statusCode = 201;
      response.setHeader('content-type', 'application/json');

      if (request.url === '/api/v1/workspaces/acme/projects/') {
        response.end(JSON.stringify({ id: 'plane-project-42', identifier: 'PIP' }));
        return;
      }

      if (request.url === '/api/v1/workspaces/acme/projects/plane-project-42/work-items/') {
        response.end(JSON.stringify({ id: `plane-work-item-${received.length}` }));
        return;
      }

      if (request.url === '/api/v1/workspaces/acme/projects/plane-project-42/pages/') {
        response.end(JSON.stringify({ id: `plane-page-${received.length}` }));
        return;
      }

      response.statusCode = 404;
      response.end(JSON.stringify({ error: `Unexpected path ${request.url}` }));
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();

  if (!address || typeof address === 'string') {
    throw new Error('Test server did not open a TCP port');
  }

  const close = () =>
    new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  openedServers.push({ close });

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    received,
  };
};

afterEach(async () => {
  await Promise.all(openedServers.splice(0).map((server) => server.close()));
});

describe('Plane project management adapter', () => {
  it('validates live Plane configuration with a lightweight project-list request', async () => {
    const requests: Array<{ url: string; method: string; headers: HeadersInit | undefined }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      requests.push({
        url: String(input),
        method: init?.method ?? 'GET',
        headers: init?.headers,
      });

      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const validation = await validatePlaneProjectManagementAdapterConfig({
      apiKey: 'plane-secret',
      baseUrl: 'https://api.plane.so',
      fetchFn,
      now: () => '2026-05-21T11:25:00.000Z',
      workspaceSlug: 'acme',
    });

    expect(validation).toEqual({
      checkedAt: '2026-05-21T11:25:00.000Z',
      errorCode: undefined,
      errorMessage: undefined,
      missingFields: [],
      status: 'ready',
      targetSystem: 'plane',
      validationUrl: 'https://api.plane.so/api/v1/workspaces/acme/projects/',
    });
    expect(requests).toEqual([
      expect.objectContaining({
        method: 'GET',
        url: 'https://api.plane.so/api/v1/workspaces/acme/projects/',
      }),
    ]);
  });

  it('returns actionable Plane validation errors for missing configuration', async () => {
    const validation = await validatePlaneProjectManagementAdapterConfig({
      baseUrl: 'https://api.plane.so',
      workspaceSlug: '',
      apiKey: '',
      now: () => '2026-05-21T11:25:00.000Z',
    });

    expect(validation).toMatchObject({
      status: 'not_configured',
      missingFields: ['workspaceSlug', 'apiKey'],
      errorCode: 'MISSING_PLANE_CONFIG',
    });
  });

  it('creates a Plane project, work items, and project pages with traceable external ids', async () => {
    const request = buildPlaneRequest();
    const server = await startPlaneServer();

    const receipt = await runPlaneProjectManagementAdapter(request, {
      apiKey: 'plane-secret',
      baseUrl: server.baseUrl,
      workspaceSlug: 'acme',
      now: () => '2026-05-21T11:30:00.000Z',
    });

    expect(receipt).toMatchObject({
      status: 'accepted',
      submittedAt: '2026-05-21T11:30:00.000Z',
      externalProjectId: 'plane-project-42',
    });
    expect(receipt.externalItemIds).toHaveLength(request.body.items.length);
    expect(receipt.externalDocumentIds).toHaveLength(request.body.documents.length);
    expect(server.received[0]).toMatchObject({
      method: 'POST',
      url: '/api/v1/workspaces/acme/projects/',
      body: {
        name: '行业化 ROI 证明材料',
        identifier: 'pip-idea-roi',
      },
    });
    expect(server.received[0].headers['x-api-key']).toBe('plane-secret');
    expect(server.received[0].headers['idempotency-key']).toBe(request.idempotencyKey);
    expect(server.received[1]).toMatchObject({
      method: 'POST',
      url: '/api/v1/workspaces/acme/projects/plane-project-42/work-items/',
    });
    expect(server.received[1].body).toMatchObject({
      priority: 'medium',
      external_source: 'cognitive-os',
      external_id: request.body.items[0].externalKey,
    });
    expect(server.received.at(-1)).toMatchObject({
      method: 'POST',
      url: '/api/v1/workspaces/acme/projects/plane-project-42/pages/',
    });
  });

  it('blocks execution when Plane live configuration is incomplete', async () => {
    const request = buildPlaneRequest();

    const receipt = await runPlaneProjectManagementAdapter(request, {
      baseUrl: 'https://api.plane.so',
      workspaceSlug: '',
      apiKey: 'plane-secret',
      now: () => '2026-05-21T11:30:00.000Z',
    });

    expect(receipt).toMatchObject({
      status: 'blocked',
      errorCode: 'MISSING_PLANE_CONFIG',
      errorMessage: 'Plane connector requires baseUrl, workspaceSlug, and apiKey.',
    });
  });

  it('returns retryable failed receipts for Plane HTTP errors', async () => {
    const request = buildPlaneRequest();
    const fetchFn: typeof fetch = async () =>
      new Response(JSON.stringify({ message: 'Plane is temporarily unavailable' }), {
        status: 503,
        headers: { 'content-type': 'application/json' },
      });

    const receipt = await runPlaneProjectManagementAdapter(request, {
      baseUrl: 'https://api.plane.so',
      workspaceSlug: 'acme',
      apiKey: 'plane-secret',
      fetchFn,
      now: () => '2026-05-21T11:30:00.000Z',
    });

    expect(receipt).toMatchObject({
      status: 'failed',
      errorCode: 'PLANE_HTTP_503',
      errorMessage: 'Plane is temporarily unavailable',
      retryAfterSeconds: 300,
    });
  });
});
