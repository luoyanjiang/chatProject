import { describe, expect, it } from 'vitest';
import {
  readKnowledgePlatformCallbackNodeServiceConfig,
  runKnowledgePlatformCallbackNodeService,
} from './knowledgePlatformCallbackNodeService';

const callbackJson =
  '{"id":"callback-gap-roi","kind":"knowledgeGapConfirmed","channelId":"channel-sales","summary":"知识库确认 ROI 证明材料仍缺少行业样本。","ontologyRefs":["ontology:roi-proof"],"sourceRefs":["idea:idea-roi"],"occurredAt":"2026-05-24T08:00:00.000Z"}';

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('knowledge platform callback node service entrypoint', () => {
  it('reads service account identity from environment', () => {
    expect(
      readKnowledgePlatformCallbackNodeServiceConfig({
        COGNITIVE_OS_BACKEND_URL: 'http://backend.internal',
        COGNITIVE_OS_KNOWLEDGE_ACTOR: 'Knowledge OS',
        COGNITIVE_OS_KNOWLEDGE_CALLBACK_JSON: callbackJson,
        COGNITIVE_OS_KNOWLEDGE_SERVICE_ACCOUNT_ID: 'svc-knowledge-platform',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-knowledge',
        KNOWLEDGE_CALLBACK_SHARED_SECRET: 'knowledge-secret',
      }),
    ).toEqual({
      actor: 'Knowledge OS',
      backendBaseUrl: 'http://backend.internal',
      callback: {
        id: 'callback-gap-roi',
        kind: 'knowledgeGapConfirmed',
        channelId: 'channel-sales',
        summary: '知识库确认 ROI 证明材料仍缺少行业样本。',
        ontologyRefs: ['ontology:roi-proof'],
        sourceRefs: ['idea:idea-roi'],
        occurredAt: '2026-05-24T08:00:00.000Z',
      },
      serviceAccountId: 'svc-knowledge-platform',
      sharedSecret: 'knowledge-secret',
      workspaceId: 'ws-knowledge',
    });
  });

  it('passes service account identity to the relay service', async () => {
    const headers: Headers[] = [];

    const result = await runKnowledgePlatformCallbackNodeService({
      env: {
        COGNITIVE_OS_BACKEND_URL: 'http://backend.internal',
        COGNITIVE_OS_KNOWLEDGE_CALLBACK_JSON: callbackJson,
        COGNITIVE_OS_KNOWLEDGE_SERVICE_ACCOUNT_ID: 'svc-knowledge-platform',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-knowledge',
      },
      fetchFn: async (_input, init) => {
        headers.push(new Headers(init?.headers));

        return jsonResponse({ ok: true });
      },
      timestamp: '2026-05-24T08:01:00.000Z',
    });

    expect(result).toMatchObject({
      callbackId: 'callback-gap-roi',
      responseStatus: 200,
    });
    expect(headers[0].get('x-cognitive-os-service-account-id')).toBe('svc-knowledge-platform');
  });
});
