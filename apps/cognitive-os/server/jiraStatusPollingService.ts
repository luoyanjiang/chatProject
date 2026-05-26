import type { ProjectManagementStatusCallback } from '../src/domain/projectManagementStatusCallback';
import {
  pollJiraProjectManagementStatusCallbacks,
  type JiraProjectManagementAdapterConfig,
} from './connectors/jiraProjectManagementAdapter';
import {
  runProjectManagementStatusCallbackRelay,
  type ProjectManagementStatusCallbackRelayResult,
} from './projectManagementStatusCallbackService';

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
}

const maxIsoTimestamp = (timestamps: string[], fallback: string) =>
  timestamps.reduce((max, value) => (Date.parse(value) > Date.parse(max) ? value : max), fallback);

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

  return {
    workspaceId,
    projectPackageId,
    lastSyncAt,
    nextSyncAt: failedCount === 0 ? maxIsoTimestamp(callbacks.map((callback) => callback.occurredAt), lastSyncAt) : lastSyncAt,
    callbackCount: callbacks.length,
    succeededCount: relays.filter((relay) => relay.responseStatus >= 200 && relay.responseStatus < 300).length,
    failedCount,
    callbacks,
    relays,
  };
}
