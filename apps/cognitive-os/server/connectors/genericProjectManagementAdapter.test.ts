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
import { runGenericProjectManagementAdapter } from './genericProjectManagementAdapter';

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

const buildGenericRequest = (): ProjectManagementConnectorRequest => {
  const projectPackage = {
    ...buildProjectInitiationPackage(idea),
    status: 'approved' as const,
  };
  const pipeline = buildProductionPipeline(projectPackage);
  const handoff = buildProjectHandoffPayload(projectPackage, pipeline);
  const adapterPayload = buildProjectManagementAdapterPayload(handoff, 'generic');

  return buildProjectManagementConnectorRequest(adapterPayload);
};

const openedServers: Array<{ close: () => Promise<void> }> = [];

const startJsonServer = async (
  handler: (input: {
    body: unknown;
    headers: Record<string, string | string[] | undefined>;
    method?: string;
    url?: string;
  }) => { status?: number; body: unknown },
) => {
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
      const input = {
        body,
        headers: request.headers,
        method: request.method,
        url: request.url,
      };
      received.push(input);
      const result = handler(input);

      response.statusCode = result.status ?? 200;
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify(result.body));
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
    endpointUrl: `http://127.0.0.1:${address.port}/projects`,
    received,
  };
};

afterEach(async () => {
  await Promise.all(openedServers.splice(0).map((server) => server.close()));
});

describe('generic project management adapter', () => {
  it('posts a project payload to a real HTTP endpoint with idempotency headers and maps the receipt', async () => {
    const request = buildGenericRequest();
    const server = await startJsonServer(({ body }) => ({
      body: {
        externalProjectId: 'remote-project-42',
        externalItemIds: (body as ProjectManagementConnectorRequest['body']).items.map((item, index) => ({
          externalKey: item.externalKey,
          externalId: `remote-item-${index + 1}`,
        })),
      },
    }));

    const receipt = await runGenericProjectManagementAdapter(request, {
      endpointUrl: server.endpointUrl,
      authToken: 'secret-token',
      now: () => '2026-05-21T11:00:00.000Z',
    });

    expect(server.received).toHaveLength(1);
    expect(server.received[0]).toMatchObject({
      method: 'POST',
      url: '/projects',
    });
    expect(server.received[0].headers['idempotency-key']).toBe(request.idempotencyKey);
    expect(server.received[0].headers.authorization).toBe('Bearer secret-token');
    expect(server.received[0].body).toMatchObject({
      project: {
        key: 'pip-idea-roi',
        name: '行业化 ROI 证明材料',
      },
    });
    expect(receipt).toMatchObject({
      id: `receipt-${request.id}`,
      status: 'accepted',
      submittedAt: '2026-05-21T11:00:00.000Z',
      externalProjectId: 'remote-project-42',
    });
    expect(receipt.externalItemIds).toHaveLength(request.body.items.length);
  });

  it('blocks execution when the generic endpoint is not configured', async () => {
    const request = buildGenericRequest();

    const receipt = await runGenericProjectManagementAdapter(request, {
      endpointUrl: '',
      now: () => '2026-05-21T11:00:00.000Z',
    });

    expect(receipt).toMatchObject({
      status: 'blocked',
      errorCode: 'MISSING_GENERIC_PM_ENDPOINT',
      errorMessage: 'Generic project management endpoint is not configured.',
    });
  });

  it('returns a failed receipt for non-2xx HTTP responses', async () => {
    const request = buildGenericRequest();
    const server = await startJsonServer(() => ({
      status: 503,
      body: {
        message: 'project system temporarily unavailable',
      },
    }));

    const receipt = await runGenericProjectManagementAdapter(request, {
      endpointUrl: server.endpointUrl,
      now: () => '2026-05-21T11:00:00.000Z',
    });

    expect(receipt).toMatchObject({
      status: 'failed',
      errorCode: 'HTTP_503',
      errorMessage: 'project system temporarily unavailable',
      retryAfterSeconds: 300,
    });
  });
});
