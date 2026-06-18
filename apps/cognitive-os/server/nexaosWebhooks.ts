/**
 * NexaOS Webhook Router.
 *
 * Intercepts three incoming webhook paths before the main CognitiveOs service handler:
 *
 *   POST /api/webhooks/nexaos/github    GitHub PR merged -> certaintyLevel=high, code_merged
 *   POST /api/webhooks/nexaos/jira      Jira issue released -> certaintyLevel=high, requirement_released
 *   POST /api/webhooks/nexaos/ontocore  OntoCore ontologyChangeTaskCreated -> Slack + Jira fan-out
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

  if (pathname === '/api/webhooks/nexaos/github' && request.method === 'POST') {
    return handleGithubWebhook(request, config);
  }
  if (pathname === '/api/webhooks/nexaos/jira' && request.method === 'POST') {
    return handleJiraWebhook(request, config);
  }
  if (pathname === '/api/webhooks/nexaos/ontocore' && request.method === 'POST') {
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

// ---- OntoCore ontologyChangeTaskCreated fan-out --------------------------------

async function handleOntocoreCallback(request: Request, config: NexaosWebhookConfig): Promise<Response> {
  const rawBody = await request.text();
  const signatureHeader = request.headers.get('x-cognitive-os-signature');
  const timestamp = request.headers.get('x-cognitive-os-timestamp') ?? '';

  if (config.ontocoreCallbackSecret?.trim()) {
    const result = verifyCognitiveOsSignature(rawBody, signatureHeader, timestamp, config.ontocoreCallbackSecret);
    if (!result.ok) {
      return jsonResponse({ ok: false, error: result.errorCode }, 401);
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'INVALID_JSON' }, 400);
  }

  const event = payload.event as string | undefined;
  if (event !== 'ontologyChangeTaskCreated') {
    return jsonResponse({ ok: true, skipped: true, reason: `event=${event ?? 'unknown'} not handled` });
  }

  const taskId = payload.taskId as string | undefined;
  const title = payload.title as string | undefined;
  const reviewUrl = payload.reviewUrl as string | undefined;
  const certaintyBasis = payload.certaintyBasis as string | undefined;

  const fanOutResults = await Promise.allSettled([
    postSlackMessage(config, {
      text: `*Ontology Change Review Required*\n*Task:* ${title ?? taskId ?? 'unknown'}\n*Basis:* ${certaintyBasis ?? 'n/a'}\n*Review:* ${reviewUrl ?? '(no URL)'}`,
    }),
    createJiraIssue(config, {
      summary: `[OntoCore] ${title ?? 'Ontology change review required'}`,
      description: `Task ID: ${taskId ?? 'n/a'}\nCertainty basis: ${certaintyBasis ?? 'n/a'}\nReview URL: ${reviewUrl ?? 'n/a'}`,
    }),
  ]);

  const results = fanOutResults.map((r, i) => ({
    target: i === 0 ? 'slack' : 'jira',
    status: r.status,
    ...(r.status === 'rejected' ? { reason: String(r.reason) } : {}),
  }));

  return jsonResponse({ ok: true, event: 'ontologyChangeTaskCreated', fanOut: results });
}

function verifyCognitiveOsSignature(
  body: string,
  signatureHeader: string | null,
  timestamp: string,
  secret: string,
): { ok: boolean; errorCode?: string } {
  if (!signatureHeader || !timestamp) {
    return { ok: false, errorCode: 'SIGNATURE_MISSING' };
  }
  const normalized = (signatureHeader.split(',').find((p) => p.trim().startsWith('v1=')) ?? signatureHeader)
    .trim()
    .replace(/^v1=/, '');
  const expected = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  const expectedBuf = Buffer.from(expected, 'hex');
  const actualBuf = Buffer.from(normalized, 'hex');
  if (expectedBuf.length === 0 || expectedBuf.length !== actualBuf.length) {
    return { ok: false, errorCode: 'SIGNATURE_INVALID' };
  }
  return timingSafeEqual(expectedBuf, actualBuf) ? { ok: true } : { ok: false, errorCode: 'SIGNATURE_INVALID' };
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

async function forwardToAgentHub(
  config: NexaosWebhookConfig,
  signal: { certaintyLevel: string; sourceEvent: Record<string, unknown> },
): Promise<void> {
  if (!config.agentHubApiUrl) return;
  const fetchFn = config.fetchFn ?? fetch;
  const body = JSON.stringify(signal);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (config.agentHubWebhookSecret) {
    const ts = new Date().toISOString();
    const sig = createHmac('sha256', config.agentHubWebhookSecret).update(`${ts}.${body}`).digest('hex');
    headers['x-agenthub-signature'] = `v1=${sig}`;
    headers['x-agenthub-timestamp'] = ts;
  }
  await fetchFn(`${config.agentHubApiUrl}/api/webhooks/signalhub`, {
    method: 'POST',
    headers,
    body,
  });
}
