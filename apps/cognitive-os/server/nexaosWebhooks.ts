/**
 * NexaOS Webhook Router.
 *
 * Intercepts four incoming webhook paths before the main CognitiveOs service handler:
 *
 *   POST /api/webhooks/github    GitHub PR merged -> certaintyLevel=high, code_merged
 *   POST /api/webhooks/jira      Jira issue released -> certaintyLevel=high, requirement_released
 *   POST /api/webhooks/agenthub  AgentHub execution callback (execution.status_changed, evolution.signal)
 *   POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback
 *                                OntoCore ontologyChangeTaskCreated -> Slack + Jira fan-out
 *                                (intercepts BEFORE backendService sees the request; backendService
 *                                 handles the same path for its own persistence logic — this layer
 *                                 only handles the outbound notification fan-out)
 *
 * Returns null for any other path (caller falls through to the main service).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  createIdempotencyStore,
  type WebhookIdempotencyStore,
} from './webhookIdempotency';

export interface NexaosWebhookConfig {
  githubWebhookSecret?: string;
  ontocoreCallbackSecret?: string;
  slackBotToken?: string;
  slackDefaultChannel?: string;
  slackWebhookUrl?: string;
  agentHubWebhookSecret?: string;
  agentHubApiUrl?: string;
  agentHubServiceJwt?: string;
  agentHubAgentId?: string;
  jiraConnector?: {
    baseUrl?: string;
    email?: string;
    apiToken?: string;
    projectKey?: string;
  };
  fetchFn?: typeof fetch;
  webhookIdempotencyStore?: WebhookIdempotencyStore;
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

let idempotencyStore: WebhookIdempotencyStore | undefined;

const idempotencyStoreReady = createIdempotencyStore().then((store) => {
  idempotencyStore = store;

  return store;
});

const resolveWebhookIdempotencyStore = async (config: NexaosWebhookConfig) =>
  config.webhookIdempotencyStore ?? idempotencyStore ?? idempotencyStoreReady;

export async function handleNexaosWebhookRequest(
  request: Request,
  config: NexaosWebhookConfig,
): Promise<Response | null> {
  const { pathname } = new URL(request.url);

  // M-1: Canonical path is /api/webhooks/github (not /api/webhooks/nexaos/github)
  if (pathname === '/api/webhooks/github' && request.method === 'POST') {
    return handleGithubWebhook(request, config);
  }
  // M-2: Canonical path is /api/webhooks/jira (not /api/webhooks/nexaos/jira)
  if (pathname === '/api/webhooks/jira' && request.method === 'POST') {
    return handleJiraWebhook(request, config);
  }
  // AgentHub → SignalHub callback (execution.status_changed, evolution.signal)
  // M-4: HMAC verification uses rawBody only (no timestamp component)
  if (pathname === '/api/webhooks/agenthub' && request.method === 'POST') {
    // 外发通道（Slack/Jira）尽力而为处理,然后透传(返回 null)给 backendService 的 AgentHub
    // webhook 处理器,由后者把 execution.replied / status_changed 渲染成频道内 ai_insight 消息卡片
    // (含 HITL「等待人工确认」+ marking)。此前直接 return 会截断请求,导致回帖永远不进内部频道。
    await handleAgentHubWebhook(request.clone(), config).catch(() => {});
    return null;
  }
  // OntoCore → SignalHub callback (ontologyChangeTaskCreated).
  // This intercepts BEFORE backendService handles the same path for persistence;
  // we only perform outbound Slack + Jira fan-out here and return null so the
  // request continues to the main handler.
  if (
    /^\/api\/workspaces\/[^/]+\/commands\/knowledge-platform-callback$/.test(pathname) &&
    request.method === 'POST'
  ) {
    return handleOntocoreCallback(request, config);
  }

  return null;
}

// ---- GitHub PR merged ---------------------------------------------------------

async function handleGithubWebhook(request: Request, config: NexaosWebhookConfig): Promise<Response> {
  const rawBody = await request.text();
  const signature = request.headers.get('x-hub-signature-256') ?? '';

  if (config.githubWebhookSecret) {
    if (!verifyGithubSignature(rawBody, signature, config.githubWebhookSecret)) {
      return jsonResponse({ ok: false, error: 'SIGNATURE_INVALID' }, 401);
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
  }

  const event = request.headers.get('x-github-event');
  if (event !== 'pull_request') {
    return jsonResponse({ ok: true, skipped: true, reason: `event=${event ?? 'unknown'} not handled` });
  }

  const action = payload.action as string | undefined;
  if (action !== 'closed') {
    return jsonResponse({ ok: true, skipped: true, reason: `action=${action ?? 'unknown'} not merged` });
  }

  const pr = payload.pull_request as Record<string, unknown> | undefined;
  if (!pr?.merged) {
    return jsonResponse({ ok: true, skipped: true, reason: 'PR closed but not merged' });
  }

  const prNumber = pr.number as number | undefined;
  const prTitle = pr.title as string | undefined;
  const repo = (payload.repository as Record<string, unknown> | undefined)?.full_name as string | undefined;

  await forwardToAgentHub(config, {
    certaintyLevel: 'high',
    sourceEvent: {
      type: 'code_merged',
      sourceSystem: 'github',
      sourceId: repo != null && prNumber != null ? `${repo}#${prNumber}` : undefined,
      summary: prTitle ?? 'GitHub PR merged',
    },
  });

  return jsonResponse({ ok: true, event: 'code_merged', certaintyLevel: 'high' });
}

function verifyGithubSignature(body: string, signatureHeader: string, secret: string): boolean {
  const expected = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(signatureHeader);
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

// ---- Jira issue released -----------------------------------------------------

async function handleJiraWebhook(request: Request, config: NexaosWebhookConfig): Promise<Response> {
  const rawBody = await request.text();

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
  }

  const webhookEvent = payload.webhookEvent as string | undefined;
  if (webhookEvent !== 'jira:issue_updated') {
    return jsonResponse({ ok: true, skipped: true, reason: `webhookEvent=${webhookEvent ?? 'unknown'} not handled` });
  }

  const issue = payload.issue as Record<string, unknown> | undefined;
  const fields = issue?.fields as Record<string, unknown> | undefined;
  const statusName = ((fields?.status as Record<string, unknown> | undefined)?.name as string | undefined)?.toLowerCase();

  const releasedStatuses = new Set(['released', 'done', 'closed', 'resolved']);
  if (!statusName || !releasedStatuses.has(statusName)) {
    return jsonResponse({ ok: true, skipped: true, reason: `status=${statusName ?? 'unknown'} not a release event` });
  }

  const issueKey = issue?.key as string | undefined;
  const summary = (fields?.summary as string | undefined) ?? 'Jira requirement released';

  await forwardToAgentHub(config, {
    certaintyLevel: 'high',
    sourceEvent: {
      type: 'requirement_released',
      sourceSystem: 'jira',
      sourceId: issueKey,
      summary,
    },
  });

  return jsonResponse({ ok: true, event: 'requirement_released', certaintyLevel: 'high' });
}

// ---- AgentHub webhook receiver (execution.status_changed, evolution.signal) --
// M-4: HMAC verification uses rawBody only — no timestamp component.

async function handleAgentHubWebhook(request: Request, config: NexaosWebhookConfig): Promise<Response> {
  const rawBody = await request.text();

  if (config.agentHubWebhookSecret) {
    const signatureHeader = request.headers.get('x-agenthub-signature') ?? '';
    if (!verifyAgentHubSignature(rawBody, signatureHeader, config.agentHubWebhookSecret)) {
      return jsonResponse({ ok: false, error: 'SIGNATURE_INVALID' }, 401);
    }
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
  }

  const webhookId = typeof body.id === 'string' && body.id.trim().length > 0 ? body.id.trim() : undefined;
  if (webhookId) {
    const idempotencyStore = await resolveWebhookIdempotencyStore(config);
    const isNew = await idempotencyStore.markIfAbsent(webhookId);
    if (!isNew) {
      return jsonResponse({ ok: true, deduplicated: true });
    }
  }

  const event = body.event as string | undefined;

  if (event === 'execution.status_changed') {
    const data = body.data as
      | {
          executionId?: string;
          agentId?: string;
          orgId?: string;
          channelId?: string;
          status?: 'completed' | 'failed' | 'paused_for_human' | 'cancelled';
          output?: { text?: string; citations?: Array<{ title: string; url?: string }> };
        }
      | undefined;

    const executionId = data?.executionId ?? 'unknown';
    const channelId = data?.channelId;
    const status = data?.status;
    const output = data?.output;

    // Slack fan-out: notify the originating channel of the execution outcome
    if (config.slackBotToken) {
      const emoji =
        status === 'completed' ? '✅' : status === 'failed' ? '❌' : '⏸';
      const label =
        status === 'completed'
          ? 'completed'
          : status === 'failed'
            ? 'failed'
            : 'paused for human review';
      const text = `${emoji} Agent execution ${label}\n${output?.text ?? ''}`;
      // Override default channel with the originating channelId when available
      const effectiveConfig: NexaosWebhookConfig = channelId
        ? { ...config, slackDefaultChannel: channelId }
        : config;
      await postSlackMessage(effectiveConfig, { text });
    }

    // Jira fan-out: create an issue when execution needs attention
    if (status === 'paused_for_human' || status === 'failed') {
      const summary =
        status === 'paused_for_human'
          ? `[AgentHub] Execution needs review: ${executionId}`
          : `[AgentHub] Execution failed: ${executionId}`;
      const description = output?.text ?? `Execution ${executionId} ${status ?? 'unknown'}`;
      await createJiraIssue(config, { summary, description });
    }

    // cancelled: brief Slack notification, no Jira ticket
    if (status === 'cancelled') {
      if (config.slackWebhookUrl) {
        await postSlackMessage({ ...config }, {
          text: `🚫 Agent execution cancelled: ${executionId}`,
        })
      }
      return new Response(JSON.stringify({ received: true }), { status: 200 })
    }

    return jsonResponse({ received: true });
  }

  if (event === 'evolution.signal') {
    const data = body.data as
      | {
          signalId?: string;
          channelId?: string;
          title?: string;
          summary?: string;
          severity?: string;
        }
      | undefined;

    const title = data?.title ?? 'Evolution signal received';
    const summary = data?.summary ?? title;
    const channelId = data?.channelId;

    // Slack fan-out: surface the evolution insight to the workspace channel
    if (config.slackBotToken) {
      const text = `📈 *Evolution signal*: ${title}\n${summary}`;
      const effectiveConfig: NexaosWebhookConfig = channelId
        ? { ...config, slackDefaultChannel: channelId }
        : config;
      await postSlackMessage(effectiveConfig, { text });
    }

    return jsonResponse({ received: true });
  }

  // Unknown event — acknowledge to prevent AgentHub retry storms
  return jsonResponse({ received: true, skipped: true, reason: `event=${event ?? 'unknown'} not handled` });
}

/**
 * Verify AgentHub → SignalHub webhook signature.
 *
 * Contract (CONTRACT-SIGNALHUB.md §2.1):
 *   Header: x-agenthub-signature: v1=<HMAC_SHA256(secret, rawBody)>
 *   HMAC input: rawBody only — no timestamp, no "${ts}.${body}" pattern.
 */
function verifyAgentHubSignature(rawBody: string, signatureHeader: string, secret: string): boolean {
  if (!signatureHeader) return false;
  // Accept "v1=<hex>" format
  const normalized = (signatureHeader.split(',').find((p) => p.trim().startsWith('v1=')) ?? signatureHeader)
    .trim()
    .replace(/^v1=/, '');
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  const actualBuf = Buffer.from(normalized, 'hex');
  if (expectedBuf.length === 0 || expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, actualBuf);
}

// ---- OntoCore knowledge-platform callback ------------------------------------
// Handles POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback
// sent by OntoCore's MemoryIntakeService.notifySignalHub() when an ontology
// change task is created. This layer handles outbound Slack + Jira fan-out
// only; non fan-out callbacks must return null so nodeServer continues to
// backendService, which owns persistence on the same path.
//
// HMAC contract: x-cognitive-os-signature: v1=HMAC-SHA256(secret, "${timestamp}.${rawBody}")
//                x-cognitive-os-timestamp: <Unix seconds>

async function handleOntocoreCallback(request: Request, config: NexaosWebhookConfig): Promise<Response | null> {
  const rawBody = await request.text();

  if (config.ontocoreCallbackSecret) {
    const signatureHeader = request.headers.get('x-cognitive-os-signature') ?? '';
    const timestampHeader = request.headers.get('x-cognitive-os-timestamp') ?? '';
    if (!verifyOntocoreSignature(rawBody, signatureHeader, timestampHeader, config.ontocoreCallbackSecret)) {
      return jsonResponse({ ok: false, error: 'SIGNATURE_INVALID' }, 401);
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
  }

  const eventType =
    typeof payload.event === 'string'
      ? payload.event
      : typeof payload.kind === 'string'
        ? payload.kind
        : undefined;
  if (eventType !== 'ontologyChangeTaskCreated') {
    return null;
  }

  const data = payload.data as
    | {
        taskId?: string;
        title?: string;
        description?: string;
        proposedChanges?: Array<{ operation?: string; conceptTitle?: string; rationale?: string }>;
        certaintyBasis?: string;
        priority?: string;
        reviewUrl?: string;
        sourceRefs?: unknown[];
        ontologyRefs?: unknown[];
        channelId?: string;
      }
    | undefined;

  const taskId = data?.taskId ?? 'unknown';
  const title = data?.title ?? 'Ontology change task';
  const description = data?.description ?? '';
  const reviewUrl = data?.reviewUrl ?? '';
  const channelId = data?.channelId;

  // Slack fan-out: post review notification to the originating channel
  if (config.slackBotToken) {
    const reviewLink = reviewUrl ? ` <${reviewUrl}|Open review>` : '';
    const text = `🔍 *Ontology review needed*: ${title}\n${description}${reviewLink}`;
    const effectiveConfig: NexaosWebhookConfig = channelId
      ? { ...config, slackDefaultChannel: channelId }
      : config;
    await postSlackMessage(effectiveConfig, { text });
  }

  // Jira fan-out: create a review ticket
  const jiraSummary = `[OntoCore] Review required: ${title}`;
  const jiraDescription = [
    description,
    reviewUrl ? `Review URL: ${reviewUrl}` : '',
    `Task ID: ${taskId}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  await createJiraIssue(config, { summary: jiraSummary, description: jiraDescription });

  // Slack/Jira 外发后返回 null 透传,让主 handler(backendService)把本体变更任务
  // 渲染成频道内 ai_insight 卡片(含 Review in OntoCore 链接)。此前误返回 received:true
  // 截断了请求,与本文件顶部注释的既定意图("return null so the request continues")矛盾,
  // 导致回调被 200 接收却不进频道消息流。
  return null;
}

/**
 * Verify OntoCore → SignalHub HMAC signature.
 *
 * Contract: x-cognitive-os-signature: v1=HMAC-SHA256(secret, "${timestamp}.${rawBody}")
 *           x-cognitive-os-timestamp: <Unix seconds string>
 */
function verifyOntocoreSignature(
  rawBody: string,
  signatureHeader: string,
  timestampHeader: string,
  secret: string,
): boolean {
  if (!signatureHeader) return false;
  const normalized = (signatureHeader.split(',').find((p) => p.trim().startsWith('v1=')) ?? signatureHeader)
    .trim()
    .replace(/^v1=/, '');
  const signingInput = `${timestampHeader}.${rawBody}`;
  const expected = createHmac('sha256', secret).update(signingInput).digest('hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  const actualBuf = Buffer.from(normalized, 'hex');
  if (expectedBuf.length === 0 || expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, actualBuf);
}

// ---- Fan-out helpers ----------------------------------------------------------

async function postSlackMessage(
  config: NexaosWebhookConfig,
  message: { text: string },
): Promise<void> {
  if (!config.slackBotToken) return;
  const fetchFn = config.fetchFn ?? fetch;
  const channel = config.slackDefaultChannel ?? '#nexaos-ontology';
  const res = await fetchFn('https://slack.com/api/chat.postMessage', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${config.slackBotToken}`,
    },
    body: JSON.stringify({ channel, text: message.text }),
  });
  if (!res.ok) throw new Error(`Slack API error: ${res.status}`);
}

async function createJiraIssue(
  config: NexaosWebhookConfig,
  issue: { summary: string; description: string },
): Promise<void> {
  const { jiraConnector } = config;
  if (!jiraConnector?.baseUrl || !jiraConnector?.apiToken || !jiraConnector?.projectKey) return;
  const fetchFn = config.fetchFn ?? fetch;
  const credentials = Buffer.from(`${jiraConnector.email ?? ''}:${jiraConnector.apiToken}`).toString('base64');
  const res = await fetchFn(`${jiraConnector.baseUrl}/rest/api/2/issue`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Basic ${credentials}`,
    },
    body: JSON.stringify({
      fields: {
        project: { key: jiraConnector.projectKey },
        summary: issue.summary,
        description: issue.description,
        issuetype: { name: 'Task' },
      },
    }),
  });
  if (!res.ok) throw new Error(`Jira create issue error: ${res.status}`);
}

/**
 * Forward a strong-certainty signal to AgentHub by triggering an execution.
 *
 * M-3: Correct outbound call is POST {AGENTHUB_URL}/api/executions with
 * Authorization: Bearer <AGENTHUB_SERVICE_JWT>.
 *
 * Previously this incorrectly called POST {agentHubApiUrl}/api/webhooks/signalhub
 * (wrong direction — that would be SignalHub calling a webhook on itself).
 */
async function forwardToAgentHub(
  config: NexaosWebhookConfig,
  signal: { certaintyLevel: string; sourceEvent: Record<string, unknown> },
): Promise<void> {
  if (!config.agentHubApiUrl) return;
  const fetchFn = config.fetchFn ?? fetch;

  const { sourceEvent } = signal;
  const channelId = (sourceEvent.sourceId as string | undefined) ?? 'default';

  const body = JSON.stringify({
    agentId: config.agentHubAgentId,
    channelId,
    input: {
      message: (sourceEvent.summary as string | undefined) ?? 'Incoming external event',
      certaintyLevel: signal.certaintyLevel,
      sourceEvent: {
        type: sourceEvent.type,
        sourceSystem: sourceEvent.sourceSystem,
        sourceId: sourceEvent.sourceId,
        summary: sourceEvent.summary,
      },
    },
  });

  const headers: Record<string, string> = {
    'content-type': 'application/json',
  };

  // Auth: Bearer JWT for SignalHub → AgentHub service-to-service calls
  const serviceJwt = config.agentHubServiceJwt ?? process.env['AGENTHUB_SERVICE_JWT'];
  if (serviceJwt) {
    headers['authorization'] = `Bearer ${serviceJwt}`;
  }

  await fetchFn(`${config.agentHubApiUrl}/api/executions`, {
    method: 'POST',
    headers,
    body,
  });
}
