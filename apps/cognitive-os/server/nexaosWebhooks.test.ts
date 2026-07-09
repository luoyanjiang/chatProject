import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { handleNexaosWebhookRequest, type NexaosWebhookConfig } from './nexaosWebhooks';
import {
  createKnowledgeCallbackSignature,
  knowledgeCallbackSignatureHeader,
  knowledgeCallbackTimestampHeader,
} from './knowledgeCallbackSecurity';
import type { WebhookIdempotencyStore } from './webhookIdempotency';

class MemoryWebhookIdempotencyStore implements WebhookIdempotencyStore {
  readonly markedIds: string[] = [];
  private readonly seen = new Set<string>();

  async markIfAbsent(id: string): Promise<boolean> {
    this.markedIds.push(id);
    if (this.seen.has(id)) {
      return false;
    }

    this.seen.add(id);
    return true;
  }
}

const signAgentHubBody = (body: string, secret: string) =>
  `v1=${createHmac('sha256', secret).update(body).digest('hex')}`;

const agentHubRequest = (body: string, secret = 'agenthub-secret') =>
  new Request('http://localhost/api/webhooks/agenthub', {
    body,
    headers: {
      'content-type': 'application/json',
      'x-agenthub-signature': signAgentHubBody(body, secret),
    },
    method: 'POST',
  });

describe('nexaos webhook router', () => {
  it('deduplicates AgentHub webhook ids before Slack/Jira fan-out', async () => {
    const idempotencyStore = new MemoryWebhookIdempotencyStore();
    const slackRequests: unknown[] = [];
    const config: NexaosWebhookConfig = {
      agentHubWebhookSecret: 'agenthub-secret',
      fetchFn: async (_input, init) => {
        slackRequests.push(init?.body ? JSON.parse(String(init.body)) : undefined);

        return new Response(JSON.stringify({ ok: true }), {
          headers: { 'content-type': 'application/json' },
          status: 200,
        });
      },
      slackBotToken: 'slack-token',
      slackDefaultChannel: 'C-SIGNALHUB',
      webhookIdempotencyStore: idempotencyStore,
    };
    const body = JSON.stringify({
      data: {
        agentId: 'agent-market',
        channelId: 'C-SIGNALHUB',
        executionId: 'exec-agenthub-1',
        orgId: 'ws-agenthub',
        output: {
          text: 'AgentHub execution completed.',
        },
        status: 'completed',
      },
      event: 'execution.status_changed',
      id: 'evt-agenthub-content-hash',
    });

    // AgentHub webhook 现在做完 Slack/Jira 外发后返回 null 透传给 backendService（由后者渲染
    // 频道内 ai_insight 卡片，见 554803b）；此处断言透传语义 + 去重后仅一次外发的副作用。
    const first = await handleNexaosWebhookRequest(agentHubRequest(body), config);
    const second = await handleNexaosWebhookRequest(agentHubRequest(body), config);

    expect(first).toBeNull();
    expect(second).toBeNull();
    expect(idempotencyStore.markedIds).toEqual(['evt-agenthub-content-hash', 'evt-agenthub-content-hash']);
    expect(slackRequests).toHaveLength(1);
  });

  it('skips idempotency checks when AgentHub webhook id is missing', async () => {
    const idempotencyStore = new MemoryWebhookIdempotencyStore();
    const slackRequests: unknown[] = [];
    const config: NexaosWebhookConfig = {
      agentHubWebhookSecret: 'agenthub-secret',
      fetchFn: async (_input, init) => {
        slackRequests.push(init?.body ? JSON.parse(String(init.body)) : undefined);

        return new Response(JSON.stringify({ ok: true }), {
          headers: { 'content-type': 'application/json' },
          status: 200,
        });
      },
      slackBotToken: 'slack-token',
      webhookIdempotencyStore: idempotencyStore,
    };
    const body = JSON.stringify({
      data: {
        agentId: 'agent-market',
        channelId: 'C-SIGNALHUB',
        executionId: 'exec-agenthub-missing-id',
        orgId: 'ws-agenthub',
        status: 'completed',
      },
      event: 'execution.status_changed',
    });

    const response = await handleNexaosWebhookRequest(agentHubRequest(body), config);

    // 无 id 时跳过幂等检查，但仍返回 null 透传，且外发照常发生。
    expect(response).toBeNull();
    expect(idempotencyStore.markedIds).toEqual([]);
    expect(slackRequests).toHaveLength(1);
  });

  it('falls through non-fan-out knowledge callbacks so backendService can persist them', async () => {
    const body = JSON.stringify({
      id: 'callback-ontology-conflict-budget-approval',
      kind: 'ontologyConflictDetected',
      channelId: 'channel-sales',
      summary: 'Knowledge platform found an ontology conflict.',
      occurredAt: '2026-05-25T11:05:00.000Z',
      ontologyRefs: ['ontology:budget-approval'],
      sourceRefs: ['opportunity:opp-budget-roi'],
    });
    const timestamp = `${Math.floor(Date.parse('2026-05-25T11:05:30.000Z') / 1000)}`;

    const response = await handleNexaosWebhookRequest(
      new Request('http://localhost/api/workspaces/default/commands/knowledge-platform-callback', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
            body,
            secret: 'knowledge-secret',
            timestamp,
          }),
          [knowledgeCallbackTimestampHeader]: timestamp,
        },
        body,
      }),
      {
        ontocoreCallbackSecret: 'knowledge-secret',
      },
    );

    expect(response).toBeNull();
  });
});
