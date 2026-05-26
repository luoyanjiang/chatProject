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
  callbackCount: number;
  succeededCount: number;
  failedCount: number;
  callbacks: ProjectManagementStatusCallback[];
  relays: ProjectManagementStatusCallbackRelayResult[];
}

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

  return {
    workspaceId,
    projectPackageId,
    lastSyncAt,
    callbackCount: callbacks.length,
    succeededCount: relays.filter((relay) => relay.responseStatus >= 200 && relay.responseStatus < 300).length,
    failedCount: relays.filter((relay) => relay.responseStatus < 200 || relay.responseStatus >= 300).length,
    callbacks,
    relays,
  };
}
