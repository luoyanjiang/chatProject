import type {
  JiraDeploymentKind,
  JiraProjectManagementAdapterConfig,
  JiraProjectManagementAuthMode,
} from './connectors/jiraProjectManagementAdapter';
import {
  runJiraStatusPollingService,
  type JiraStatusPollingServiceOptions,
  type JiraStatusPollingServiceResult,
} from './jiraStatusPollingService';

export type JiraStatusPollingNodeServiceConfig = Omit<JiraStatusPollingServiceOptions, 'fetchFn' | 'timestamp'>;

export interface JiraStatusPollingNodeServiceOptions {
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
  timestamp?: string;
}

const deploymentKinds = new Set<JiraDeploymentKind>(['cloud', 'data_center']);
const authModes = new Set<JiraProjectManagementAuthMode>(['api_token', 'oauth_app', 'pat']);

const readDeploymentKind = (value: string | undefined): JiraDeploymentKind | undefined =>
  value && deploymentKinds.has(value as JiraDeploymentKind) ? (value as JiraDeploymentKind) : undefined;

const readAuthMode = (value: string | undefined): JiraProjectManagementAuthMode | undefined =>
  value && authModes.has(value as JiraProjectManagementAuthMode) ? (value as JiraProjectManagementAuthMode) : undefined;

const defaultLastSyncAt = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();

const readJiraConfig = (env: Record<string, string | undefined>): JiraProjectManagementAdapterConfig => {
  const sourceIdField = env.JIRA_SOURCE_ID_FIELD ?? env.JIRA_FIELD_SOURCE_ID;

  return {
    ...(readDeploymentKind(env.JIRA_DEPLOYMENT_KIND) ? { deploymentKind: readDeploymentKind(env.JIRA_DEPLOYMENT_KIND) } : {}),
    ...(readAuthMode(env.JIRA_AUTH_MODE) ? { authMode: readAuthMode(env.JIRA_AUTH_MODE) } : {}),
    ...(env.JIRA_BASE_URL ? { baseUrl: env.JIRA_BASE_URL } : {}),
    ...(env.JIRA_CLOUD_ID ? { cloudId: env.JIRA_CLOUD_ID } : {}),
    ...(env.JIRA_PROJECT_KEY ? { projectKey: env.JIRA_PROJECT_KEY } : {}),
    ...(env.JIRA_EMAIL ? { email: env.JIRA_EMAIL } : {}),
    ...(env.JIRA_API_TOKEN ? { apiToken: env.JIRA_API_TOKEN } : {}),
    ...(env.JIRA_PERSONAL_ACCESS_TOKEN ?? env.JIRA_PAT
      ? { personalAccessToken: env.JIRA_PERSONAL_ACCESS_TOKEN ?? env.JIRA_PAT }
      : {}),
    ...(env.JIRA_BEARER_TOKEN ? { bearerToken: env.JIRA_BEARER_TOKEN } : {}),
    ...(sourceIdField
      ? {
          fieldMap: {
            sourceId: sourceIdField,
          },
        }
      : {}),
  };
};

export function readJiraStatusPollingNodeServiceConfig(
  env: Record<string, string | undefined> = process.env,
): JiraStatusPollingNodeServiceConfig {
  const serviceAccountId =
    env.COGNITIVE_OS_JIRA_POLLING_SERVICE_ACCOUNT_ID ??
    env.COGNITIVE_OS_PM_SERVICE_ACCOUNT_ID ??
    env.COGNITIVE_OS_SERVICE_ACCOUNT_ID;

  return {
    actor: env.COGNITIVE_OS_JIRA_POLLING_ACTOR ?? 'Jira Polling Worker',
    backendBaseUrl: env.COGNITIVE_OS_BACKEND_URL ?? 'http://127.0.0.1:4180',
    config: readJiraConfig(env),
    lastSyncAt: env.COGNITIVE_OS_JIRA_LAST_SYNC_AT ?? env.JIRA_LAST_SYNC_AT ?? defaultLastSyncAt(),
    projectPackageId: env.COGNITIVE_OS_PM_PROJECT_PACKAGE_ID ?? 'pip-idea-roi',
    workspaceId: env.COGNITIVE_OS_WORKSPACE_ID ?? 'default',
    ...(env.COGNITIVE_OS_PM_EXTERNAL_PROJECT_ID ? { externalProjectId: env.COGNITIVE_OS_PM_EXTERNAL_PROJECT_ID } : {}),
    ...(serviceAccountId ? { serviceAccountId } : {}),
    ...(env.PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET
      ? { sharedSecret: env.PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET }
      : {}),
  };
}

export async function runJiraStatusPollingNodeService({
  env = process.env,
  fetchFn,
  timestamp,
}: JiraStatusPollingNodeServiceOptions = {}): Promise<JiraStatusPollingServiceResult> {
  return runJiraStatusPollingService({
    ...readJiraStatusPollingNodeServiceConfig(env),
    ...(fetchFn ? { fetchFn } : {}),
    ...(timestamp ? { timestamp } : {}),
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await runJiraStatusPollingNodeService();

  console.log(
    JSON.stringify(
      {
        workspaceId: result.workspaceId,
        projectPackageId: result.projectPackageId,
        lastSyncAt: result.lastSyncAt,
        nextSyncAt: result.nextSyncAt,
        callbackCount: result.callbackCount,
        succeededCount: result.succeededCount,
        failedCount: result.failedCount,
      },
      null,
      2,
    ),
  );
}
