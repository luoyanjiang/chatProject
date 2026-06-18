/**
 * NexaOS Webhook Router.
 *
 * Intercepts four incoming webhook paths before the main CognitiveOs service handler:
 *
 *   POST /api/webhooks/github    GitHub PR merged -> certaintyLevel=high, code_merged
 *   POST /api/webhooks/jira      Jira issue released -> certaintyLevel=high, requirement_released
 *   POST /api/webhooks/agenthub  AgentHub execution callback (execution.status_changed, evolution.signal)
 *
 * NOTE: The OntoCore callback at POST /api/workspaces/:workspaceId/commands/knowledge-platform-callback
 * is handled by the existing backendService.ts / knowledgePlatformCallbackService.ts — NOT here.
 *
 * Returns null for any other path (caller falls through to the main service).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export interface NexaosWebhookConfig {
  githubWebhookSecret?: string;
  ontocoreCallbackSecret?: string;
  slackBotToken?: string;
  slackDefaultChannel?: string;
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
}

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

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
    return handleAgentHubWebhook(request, config);
  }
  // NOTE: /api/webhooks/nexaos/ontocore has been removed — the OntoCore callback
  // is already handled at /api/workspaces/:workspaceId/commands/knowledge-platform-callback
  // by backendService.ts / knowledgePlatformCallbackService.ts.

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

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
  }

  const event = payload.event as string | undefined;

  if (event === 'execution.status_changed') {
    // Route execution output back to the originating channel
    // (full routing logic lives in channelReplyService; stub acknowledgement here)
    return jsonResponse({ received: true });
  }

  if (event === 'evolution.signal') {
    // Surface insights to workspace channel or admin dashboard
    // (full surfacing logic lives in evolutionSignalService; stub acknowledgement here)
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
