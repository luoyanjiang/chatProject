import { describe, expect, it } from 'vitest';
import { runKnowledgePlatformCallbackRelay } from './knowledgePlatformCallbackService';
import type { KnowledgePlatformCallback } from '../src/domain/knowledgePlatformContract';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('knowledge platform callback relay service', () => {
  it('relays knowledge platform callbacks to the Cognitive OS command endpoint', async () => {
    const requests: Array<{ body?: unknown; headers?: Headers; method: string; url: string }> = [];
    const callback: KnowledgePlatformCallback = {
      id: 'callback-gap-roi',
      kind: 'knowledgeGapConfirmed',
      channelId: 'channel-sales',
      opportunityId: 'opp-budget-roi',
      summary: '知识库确认 ROI 证明材料仍缺少行业样本。',
      ontologyRefs: ['ontology:roi-proof'],
      sourceRefs: ['idea:idea-roi'],
      occurredAt: '2026-05-24T08:00:00.000Z',
    };

    const result = await runKnowledgePlatformCallbackRelay({
      actor: 'Knowledge OS',
      backendBaseUrl: 'http://127.0.0.1:4180/',
      callback,
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          headers: new Headers(init?.headers),
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          auditEvent: {
            action: 'knowledge.callback_received',
          },
        });
      },
      workspaceId: 'ws-knowledge',
    });

    expect(result).toMatchObject({
      callbackId: callback.id,
      responseStatus: 200,
      workspaceId: 'ws-knowledge',
    });
    expect(requests).toEqual([
      {
        url: 'http://127.0.0.1:4180/api/workspaces/ws-knowledge/commands/knowledge-platform-callback',
        method: 'POST',
        body: {
          actor: 'Knowledge OS',
          callback,
        },
        headers: expect.any(Headers),
      },
    ]);
  });

  it('signs relay requests when a shared secret is configured', async () => {
    const headers: Headers[] = [];
    const callback: KnowledgePlatformCallback = {
      id: 'callback-gap-roi',
      kind: 'knowledgeGapConfirmed',
      channelId: 'channel-sales',
      summary: '知识库确认 ROI 证明材料仍缺少行业样本。',
      ontologyRefs: ['ontology:roi-proof'],
      sourceRefs: ['idea:idea-roi'],
      occurredAt: '2026-05-24T08:00:00.000Z',
    };

    await runKnowledgePlatformCallbackRelay({
      backendBaseUrl: 'http://127.0.0.1:4180',
      callback,
      fetchFn: async (_input, init) => {
        headers.push(new Headers(init?.headers));

        return jsonResponse({ ok: true });
      },
      sharedSecret: 'shared-secret',
      timestamp: '2026-05-24T08:01:00.000Z',
      workspaceId: 'ws-knowledge',
    });

    expect(headers[0].get('x-cognitive-os-timestamp')).toBe('2026-05-24T08:01:00.000Z');
    expect(headers[0].get('x-cognitive-os-signature')).toMatch(/^v1=[a-f0-9]{64}$/);
  });

  it('sends service account identity for enterprise knowledge callbacks', async () => {
    const headers: Headers[] = [];
    const callback: KnowledgePlatformCallback = {
      id: 'callback-gap-roi',
      kind: 'knowledgeGapConfirmed',
      channelId: 'channel-sales',
      summary: '知识库确认 ROI 证明材料仍缺少行业样本。',
      ontologyRefs: ['ontology:roi-proof'],
      sourceRefs: ['idea:idea-roi'],
      occurredAt: '2026-05-24T08:00:00.000Z',
    };

    await runKnowledgePlatformCallbackRelay({
      backendBaseUrl: 'http://127.0.0.1:4180',
      callback,
      fetchFn: async (_input, init) => {
        headers.push(new Headers(init?.headers));

        return jsonResponse({ ok: true });
      },
      serviceAccountId: 'svc-knowledge-platform',
      workspaceId: 'ws-knowledge',
    });

    expect(headers[0].get('x-cognitive-os-service-account-id')).toBe('svc-knowledge-platform');
  });

  it('surfaces idempotent replay responses for callback troubleshooting', async () => {
    const callback: KnowledgePlatformCallback = {
      id: 'callback-gap-roi',
      kind: 'knowledgeGapConfirmed',
      channelId: 'channel-sales',
      summary: '知识库确认 ROI 证明材料仍缺少行业样本。',
      ontologyRefs: ['ontology:roi-proof'],
      sourceRefs: ['idea:idea-roi'],
      occurredAt: '2026-05-24T08:00:00.000Z',
    };
    let attempt = 0;

    const first = await runKnowledgePlatformCallbackRelay({
      backendBaseUrl: 'http://127.0.0.1:4180',
      callback,
      fetchFn: async () => {
        attempt += 1;

        return jsonResponse({
          idempotentReplay: attempt > 1,
          receipt: {
            idempotencyKey: 'resource-batch:knowledge-platform-callback:ws-knowledge:callback-gap-roi',
            replayCount: attempt > 1 ? 1 : 0,
          },
        });
      },
      workspaceId: 'ws-knowledge',
    });
    const second = await runKnowledgePlatformCallbackRelay({
      backendBaseUrl: 'http://127.0.0.1:4180',
      callback,
      fetchFn: async () => {
        attempt += 1;

        return jsonResponse({
          idempotentReplay: attempt > 1,
          receipt: {
            idempotencyKey: 'resource-batch:knowledge-platform-callback:ws-knowledge:callback-gap-roi',
            replayCount: attempt > 1 ? 1 : 0,
          },
        });
      },
      workspaceId: 'ws-knowledge',
    });

    expect(first.responseBody).toMatchObject({
      idempotentReplay: false,
    });
    expect(second.responseBody).toMatchObject({
      idempotentReplay: true,
      receipt: {
        replayCount: 1,
      },
    });
  });
});
