import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { handleNexaosWebhookRequest, type NexaosWebhookConfig } from './nexaosWebhooks';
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

const readJson = async <T>(response: Response): Promise<T> => response.json() as Promise<T>;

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

    const first = await handleNexaosWebhookRequest(agentHubRequest(body), config);
    const second = await handleNexaosWebhookRequest(agentHubRequest(body), config);
    const firstPayload = await readJson<{ received?: boolean }>(first!);
    const secondPayload = await readJson<{ deduplicated?: boolean; ok?: boolean }>(second!);

    expect(first?.status).toBe(200);
    expect(firstPayload).toMatchObject({ received: true });
    expect(second?.status).toBe(200);
    expect(secondPayload).toEqual({ ok: true, deduplicated: true });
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
    const payload = await readJson<{ received?: boolean }>(response!);

    expect(response?.status).toBe(200);
    expect(payload).toMatchObject({ received: true });
    expect(idempotencyStore.markedIds).toEqual([]);
    expect(slackRequests).toHaveLength(1);
  });
});
