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
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];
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
      },
    ]);
  });
});
