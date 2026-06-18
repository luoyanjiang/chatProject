import { createInitialCognitiveOsSnapshot } from '../src/domain/mockApi';
import { createCognitiveOsBackendService } from './backendService';
import {
  createKnowledgeCallbackSignature,
  knowledgeCallbackSignatureHeader,
  knowledgeCallbackTimestampHeader,
} from './knowledgeCallbackSecurity';
import { createRawWebhookSignature } from './rawWebhookSecurity';
import { MemoryResourceDatabaseAdapter } from './resourceDatabaseAdapter';
import { MemoryWorkspaceStore } from './workspaceStore';

export interface NexaosIntegrationSmokeStep {
  endpoint: string;
  ok: boolean;
  status: number;
  response?: unknown;
}

export interface NexaosIntegrationSmokeResult {
  agentHubRequests: number;
  jiraRequests: number;
  ok: boolean;
  slackRequests: number;
  steps: NexaosIntegrationSmokeStep[];
  workspaceId: string;
}

export interface NexaosIntegrationSmokeOptions {
  now?: string;
}

const workspaceId = 'ws-nexaos-smoke';
const channelId = 'channel-sales';
const githubSecret = 'smoke-github-secret';
const agentHubSecret = 'smoke-agenthub-secret';
const jiraSecret = 'smoke-jira-secret';
const knowledgeSecret = 'smoke-knowledge-secret';

const readJson = async (response: Response) => {
  const text = await response.text();
  return text ? JSON.parse(text) : undefined;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const pickString = (record: Record<string, unknown>, key: string) =>
  typeof record[key] === 'string' ? record[key] : undefined;

const summarizeReceipt = (value: unknown) => {
  if (!isRecord(value)) return undefined;

  return {
    id: pickString(value, 'id'),
    idempotencyKey: pickString(value, 'idempotencyKey'),
    status: pickString(value, 'status'),
  };
};

const summarizeFanout = (value: unknown) => {
  if (!isRecord(value)) return undefined;

  return Object.fromEntries(
    Object.entries(value).map(([target, result]) => {
      if (!isRecord(result)) {
        return [target, { ok: false }];
      }

      return [
        target,
        {
          ok: result.ok === true,
          responseStatus: typeof result.responseStatus === 'number' ? result.responseStatus : undefined,
        },
      ];
    }),
  );
};

const summarizeResponse = (value: unknown) => {
  if (!isRecord(value)) return value;

  const trigger = isRecord(value.trigger) ? value.trigger : undefined;
  const sourceEvent = trigger && isRecord(trigger.sourceEvent) ? trigger.sourceEvent : undefined;

  return {
    error: pickString(value, 'error'),
    errorCode: pickString(value, 'errorCode'),
    event: pickString(value, 'event'),
    executionId: pickString(value, 'executionId'),
    fanout: summarizeFanout(value.fanout),
    ignored: value.ignored === true || undefined,
    mode: pickString(value, 'mode'),
    outboxItemCount: Array.isArray(value.outboxItems) ? value.outboxItems.length : undefined,
    receipt: summarizeReceipt(value.receipt),
    received: value.received === true || undefined,
    status: pickString(value, 'status'),
    trigger: trigger
      ? {
          certaintyLevel: pickString(trigger, 'certaintyLevel'),
          sourceEvent: sourceEvent
            ? {
                sourceId: pickString(sourceEvent, 'sourceId'),
                sourceSystem: pickString(sourceEvent, 'sourceSystem'),
                type: pickString(sourceEvent, 'type'),
              }
            : undefined,
        }
      : undefined,
    workspaceId: pickString(value, 'workspaceId'),
  };
};

const recordStep = async (endpoint: string, response: Response): Promise<NexaosIntegrationSmokeStep> => ({
  endpoint,
  ok: response.ok,
  response: summarizeResponse(await readJson(response)),
  status: response.status,
});

export async function runNexaosIntegrationSmoke({
  now = new Date().toISOString(),
}: NexaosIntegrationSmokeOptions = {}): Promise<NexaosIntegrationSmokeResult> {
  const snapshot = createInitialCognitiveOsSnapshot(now);
  const store = new MemoryWorkspaceStore({
    initialSnapshots: {
      [workspaceId]: snapshot,
    },
    now: () => now,
  });
  const resourceRepository = new MemoryResourceDatabaseAdapter({
    now: () => now,
  });
  await resourceRepository.seedWorkspace(workspaceId, snapshot);

  const agentHubRequests: unknown[] = [];
  const slackRequests: unknown[] = [];
  const jiraRequests: unknown[] = [];
  const service = createCognitiveOsBackendService({
    agentHub: {
      baseUrl: 'https://agenthub.smoke.local',
      fetchFn: async (_input, init) => {
        agentHubRequests.push(init?.body ? JSON.parse(String(init.body)) : undefined);

        return new Response(JSON.stringify({ executionId: `exec-smoke-${agentHubRequests.length}` }), {
          headers: { 'content-type': 'application/json' },
          status: 201,
        });
      },
      serviceJwt: 'smoke-agenthub-jwt',
      webhookSecret: agentHubSecret,
    },
    githubWebhookSecret: githubSecret,
    jiraConnector: {
      apiToken: 'smoke-jira-token',
      authMode: 'api_token',
      baseUrl: 'https://jira.smoke.local',
      email: 'signalhub-smoke@example.com',
      fetchFn: async (_input, init) => {
        jiraRequests.push(init?.body ? JSON.parse(String(init.body)) : undefined);

        return new Response(JSON.stringify({ id: '10001', key: 'ONTO-1' }), {
          headers: { 'content-type': 'application/json' },
          status: 201,
        });
      },
      projectKey: 'ONTO',
      webhookSecret: jiraSecret,
    },
    knowledgeCallbackSharedSecret: knowledgeSecret,
    now: () => now,
    resourceRepository,
    slackFanout: {
      botToken: 'smoke-slack-token',
      channelId: 'C-SMOKE',
      fetchFn: async (_input, init) => {
        slackRequests.push(init?.body ? JSON.parse(String(init.body)) : undefined);

        return new Response(JSON.stringify({ ok: true, ts: '1771247400.000100' }), {
          headers: { 'content-type': 'application/json' },
          status: 200,
        });
      },
    },
    store,
  });

  const steps: NexaosIntegrationSmokeStep[] = [];
  const githubBody = JSON.stringify({
    channelId,
    workspaceId,
    payload: {
      action: 'closed',
      pull_request: {
        merged: true,
        number: 123,
        title: 'Smoke PR merged',
      },
      repository: {
        full_name: 'acme/signalhub',
      },
    },
  });
  steps.push(
    await recordStep(
      '/api/webhooks/github',
      await service.handle(
        new Request('http://localhost/api/webhooks/github', {
          body: githubBody,
          headers: {
            'content-type': 'application/json',
            'x-github-delivery': 'smoke-delivery-123',
            'x-github-event': 'pull_request',
            'x-hub-signature-256': createRawWebhookSignature({
              body: githubBody,
              prefix: 'sha256=',
              secret: githubSecret,
            }),
          },
          method: 'POST',
        }),
      ),
    ),
  );

  const agentHubBody = JSON.stringify({
    data: {
      agentId: 'agent-roi',
      channelId,
      executionId: 'exec-smoke-1',
      orgId: workspaceId,
      output: {
        citations: ['github:pull_request:123'],
        text: 'Smoke AgentHub execution completed.',
      },
      status: 'completed',
    },
    event: 'execution.status_changed',
    id: 'evt-smoke-agenthub-completed',
    timestamp: now,
  });
  steps.push(
    await recordStep(
      '/api/webhooks/agenthub',
      await service.handle(
        new Request('http://localhost/api/webhooks/agenthub', {
          body: agentHubBody,
          headers: {
            'content-type': 'application/json',
            'x-agenthub-signature': createRawWebhookSignature({
              body: agentHubBody,
              prefix: 'v1=',
              secret: agentHubSecret,
            }),
          },
          method: 'POST',
        }),
      ),
    ),
  );

  const jiraBody = JSON.stringify({
    channelId,
    workspaceId,
    payload: {
      issue: {
        fields: {
          status: {
            name: 'Released',
          },
          summary: 'Smoke Jira requirement released',
        },
        key: 'SMOKE-42',
      },
      webhookEvent: 'jira:issue_updated',
    },
  });
  steps.push(
    await recordStep(
      '/api/webhooks/jira',
      await service.handle(
        new Request('http://localhost/api/webhooks/jira', {
          body: jiraBody,
          headers: {
            'content-type': 'application/json',
            'x-jira-signature': createRawWebhookSignature({
              body: jiraBody,
              secret: jiraSecret,
            }),
          },
          method: 'POST',
        }),
      ),
    ),
  );

  const knowledgeEndpoint = `/api/workspaces/${workspaceId}/commands/knowledge-platform-callback`;
  const knowledgeBody = JSON.stringify({
    actor: 'OntoCore',
    data: {
      certaintyBasis: 'code_merged: PR#123',
      channelId,
      description: 'Smoke ontology change task created from strong-certainty delivery evidence.',
      ontologyRefs: ['ontology:smoke'],
      priority: 'high',
      proposedChanges: [
        {
          conceptTitle: 'Smoke readiness proof',
          operation: 'update_concept',
          rationale: 'Validate SignalHub fan-out before real integration credentials are used.',
        },
      ],
      reviewUrl: 'https://ontocore.smoke.local/tasks/ontology-smoke-123',
      sourceRefs: ['github:pull_request:123', 'jira:issue:SMOKE-42'],
      taskId: 'ontology-smoke-123',
      title: 'Smoke ontology review required',
    },
    event: 'ontologyChangeTaskCreated',
  });
  steps.push(
    await recordStep(
      knowledgeEndpoint,
      await service.handle(
        new Request(`http://localhost${knowledgeEndpoint}`, {
          body: knowledgeBody,
          headers: {
            'content-type': 'application/json',
            [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
              body: knowledgeBody,
              secret: knowledgeSecret,
              timestamp: now,
            }),
            [knowledgeCallbackTimestampHeader]: now,
          },
          method: 'POST',
        }),
      ),
    ),
  );

  return {
    agentHubRequests: agentHubRequests.length,
    jiraRequests: jiraRequests.length,
    ok: steps.every((step) => step.ok),
    slackRequests: slackRequests.length,
    steps,
    workspaceId,
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await runNexaosIntegrationSmoke();

  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) {
    process.exitCode = 1;
  }
}
