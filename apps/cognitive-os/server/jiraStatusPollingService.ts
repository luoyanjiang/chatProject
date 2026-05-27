import type { ProjectManagementStatusCallback } from '../src/domain/projectManagementStatusCallback';
import {
  pollJiraProjectManagementStatusCallbacks,
  type JiraProjectManagementAdapterConfig,
} from './connectors/jiraProjectManagementAdapter';
import {
  runProjectManagementStatusCallbackRelay,
  type ProjectManagementStatusCallbackRelayResult,
} from './projectManagementStatusCallbackService';
import {
  createKnowledgeCallbackSignature,
  knowledgeCallbackSignatureHeader,
  knowledgeCallbackTimestampHeader,
} from './knowledgeCallbackSecurity';

export interface JiraStatusPollingServiceOptions {
  workspaceId: string;
  backendBaseUrl: string;
  config: JiraProjectManagementAdapterConfig;
  projectPackageId: string;
  lastSyncAt: string;
  actor?: string;
  externalProjectId?: string;
  fetchFn?: typeof fetch;
  serviceAccountId?: string;
  sharedSecret?: string;
  timestamp?: string;
}

export interface JiraStatusPollingServiceResult {
  workspaceId: string;
  projectPackageId: string;
  lastSyncAt: string;
  nextSyncAt: string;
  callbackCount: number;
  succeededCount: number;
  failedCount: number;
  callbacks: ProjectManagementStatusCallback[];
  relays: ProjectManagementStatusCallbackRelayResult[];
  pollingRunRelay: JiraStatusPollingRunRelayResult;
}

export interface JiraStatusPollingRunRelayResult {
  workspaceId: string;
  projectPackageId: string;
  runUrl: string;
  responseStatus: number;
  responseBody?: unknown;
}

const maxIsoTimestamp = (timestamps: string[], fallback: string) =>
  timestamps.reduce((max, value) => (Date.parse(value) > Date.parse(max) ? value : max), fallback);

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const readResponseBody = async (response: Response) => {
  const contentType = response.headers.get('content-type') ?? '';

  if (!contentType.includes('application/json')) {
    return undefined;
  }

  return response.json() as Promise<unknown>;
};

const runJiraStatusPollingRunRelay = async ({
  actor,
  backendBaseUrl,
  callbackCount,
  externalProjectId,
  failedCount,
  fetchFn,
  lastSyncAt,
  nextSyncAt,
  projectPackageId,
  serviceAccountId,
  sharedSecret,
  succeededCount,
  timestamp,
  workspaceId,
}: {
  actor: string;
  backendBaseUrl: string;
  callbackCount: number;
  externalProjectId?: string;
  failedCount: number;
  fetchFn: typeof fetch;
  lastSyncAt: string;
  nextSyncAt: string;
  projectPackageId: string;
  serviceAccountId?: string;
  sharedSecret?: string;
  succeededCount: number;
  timestamp?: string;
  workspaceId: string;
}): Promise<JiraStatusPollingRunRelayResult> => {
  const runUrl = `${trimTrailingSlash(backendBaseUrl)}/api/workspaces/${encodeURIComponent(
    workspaceId,
  )}/connectors/jira/status-polling-runs`;
  const occurredAt = timestamp ?? new Date().toISOString();
  const body = JSON.stringify({
    actor,
    callbackCount,
    ...(externalProjectId ? { externalProjectId } : {}),
    failedCount,
    lastSyncAt,
    nextSyncAt,
    projectPackageId,
    succeededCount,
  });
  const idempotencyKey = `jira-status-polling:${workspaceId}:${projectPackageId}:${lastSyncAt}:${nextSyncAt}:${occurredAt}`;
  const response = await fetchFn(runUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': idempotencyKey,
      ...(serviceAccountId ? { 'x-cognitive-os-service-account-id': serviceAccountId } : {}),
      ...(sharedSecret
        ? {
            [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
              body,
              secret: sharedSecret,
              timestamp: occurredAt,
            }),
            [knowledgeCallbackTimestampHeader]: occurredAt,
          }
        : {}),
    },
    body,
  });

  return {
    workspaceId,
    projectPackageId,
    runUrl,
    responseStatus: response.status,
    responseBody: await readResponseBody(response),
  };
};

export async function runJiraStatusPollingService({
  actor = 'jira-polling-worker',
  backendBaseUrl,
  config,
  externalProjectId,
  fetchFn = fetch,
  lastSyncAt,
  projectPackageId,
  serviceAccountId,
  sharedSecret,
  timestamp,
  workspaceId,
}: JiraStatusPollingServiceOptions): Promise<JiraStatusPollingServiceResult> {
  const callbacks = await pollJiraProjectManagementStatusCallbacks({
    config: {
      ...config,
      fetchFn,
    },
    externalProjectId,
    lastSyncAt,
    projectPackageId,
  });
  const relays: ProjectManagementStatusCallbackRelayResult[] = [];

  for (const callback of callbacks) {
    relays.push(
      await runProjectManagementStatusCallbackRelay({
        actor,
        backendBaseUrl,
        callback,
        fetchFn,
        serviceAccountId,
        sharedSecret,
        timestamp,
        workspaceId,
      }),
    );
  }

  const failedCount = relays.filter((relay) => relay.responseStatus < 200 || relay.responseStatus >= 300).length;
  const nextSyncAt =
    failedCount === 0 ? maxIsoTimestamp(callbacks.map((callback) => callback.occurredAt), lastSyncAt) : lastSyncAt;
  const pollingRunRelay = await runJiraStatusPollingRunRelay({
    actor,
    backendBaseUrl,
    callbackCount: callbacks.length,
    externalProjectId,
    failedCount,
    fetchFn,
    lastSyncAt,
    nextSyncAt,
    projectPackageId,
    serviceAccountId,
    sharedSecret,
    succeededCount: relays.filter((relay) => relay.responseStatus >= 200 && relay.responseStatus < 300).length,
    timestamp,
    workspaceId,
  });

  return {
    workspaceId,
    projectPackageId,
    lastSyncAt,
    nextSyncAt,
    callbackCount: callbacks.length,
    succeededCount: relays.filter((relay) => relay.responseStatus >= 200 && relay.responseStatus < 300).length,
    failedCount,
    callbacks,
    relays,
    pollingRunRelay,
  };
}
