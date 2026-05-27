import { describe, expect, it } from 'vitest';
import {
  readJiraStatusPollingNodeServiceConfig,
  runJiraStatusPollingNodeService,
} from './jiraStatusPollingNodeService';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('jira status polling node service entrypoint', () => {
  it('reads Jira polling and enterprise callback config from environment', () => {
    expect(
      readJiraStatusPollingNodeServiceConfig({
        COGNITIVE_OS_BACKEND_URL: 'http://backend.internal',
        COGNITIVE_OS_JIRA_LAST_SYNC_AT: '2026-05-25T09:00:00.000Z',
        COGNITIVE_OS_JIRA_POLLING_SERVICE_ACCOUNT_ID: 'svc-jira-poller',
        COGNITIVE_OS_PM_EXTERNAL_PROJECT_ID: 'COPS-1',
        COGNITIVE_OS_PM_PROJECT_PACKAGE_ID: 'pip-idea-roi',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-project',
        JIRA_API_TOKEN: 'jira-token',
        JIRA_AUTH_MODE: 'api_token',
        JIRA_BASE_URL: 'https://acme.atlassian.net',
        JIRA_DEPLOYMENT_KIND: 'cloud',
        JIRA_EMAIL: 'ops@example.com',
        JIRA_PROJECT_KEY: 'COPS',
        JIRA_SOURCE_ID_FIELD: 'customfield_12000',
        PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET: 'pm-secret',
      }),
    ).toEqual({
      actor: 'Jira Polling Worker',
      backendBaseUrl: 'http://backend.internal',
      config: {
        apiToken: 'jira-token',
        authMode: 'api_token',
        baseUrl: 'https://acme.atlassian.net',
        deploymentKind: 'cloud',
        email: 'ops@example.com',
        fieldMap: {
          sourceId: 'customfield_12000',
        },
        projectKey: 'COPS',
      },
      externalProjectId: 'COPS-1',
      lastSyncAt: '2026-05-25T09:00:00.000Z',
      projectPackageId: 'pip-idea-roi',
      serviceAccountId: 'svc-jira-poller',
      sharedSecret: 'pm-secret',
      workspaceId: 'ws-project',
    });
  });

  it('reads Jira Cloud OAuth cloudId config from environment', () => {
    expect(
      readJiraStatusPollingNodeServiceConfig({
        COGNITIVE_OS_JIRA_LAST_SYNC_AT: '2026-05-25T09:00:00.000Z',
        COGNITIVE_OS_PM_PROJECT_PACKAGE_ID: 'pip-idea-roi',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-project',
        JIRA_AUTH_MODE: 'oauth_app',
        JIRA_BEARER_TOKEN: 'oauth-token',
        JIRA_CLOUD_ID: 'cloud-123',
        JIRA_DEPLOYMENT_KIND: 'cloud',
        JIRA_PROJECT_KEY: 'COPS',
      }).config,
    ).toMatchObject({
      authMode: 'oauth_app',
      bearerToken: 'oauth-token',
      cloudId: 'cloud-123',
      deploymentKind: 'cloud',
      projectKey: 'COPS',
    });
  });

  it('runs Jira polling from environment config', async () => {
    const requests: string[] = [];
    const fetchFn: typeof fetch = async (input) => {
      const url = String(input);
      requests.push(url);

      if (url.includes('/rest/api/3/search')) {
        return jsonResponse({
          issues: [
            {
              key: 'COPS-3',
              fields: {
                customfield_12000: 'work-order-idea-roi-1',
                status: {
                  statusCategory: {
                    name: 'Done',
                  },
                },
                updated: '2026-05-25T10:20:00.000Z',
              },
            },
          ],
        });
      }

      return jsonResponse({ ok: true });
    };

    const result = await runJiraStatusPollingNodeService({
      env: {
        COGNITIVE_OS_BACKEND_URL: 'http://backend.internal',
        COGNITIVE_OS_JIRA_LAST_SYNC_AT: '2026-05-25T09:00:00.000Z',
        COGNITIVE_OS_JIRA_POLLING_SERVICE_ACCOUNT_ID: 'svc-jira-poller',
        COGNITIVE_OS_PM_PROJECT_PACKAGE_ID: 'pip-idea-roi',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-project',
        JIRA_API_TOKEN: 'jira-token',
        JIRA_AUTH_MODE: 'api_token',
        JIRA_BASE_URL: 'https://acme.atlassian.net',
        JIRA_DEPLOYMENT_KIND: 'cloud',
        JIRA_EMAIL: 'ops@example.com',
        JIRA_PROJECT_KEY: 'COPS',
        JIRA_SOURCE_ID_FIELD: 'customfield_12000',
      },
      fetchFn,
      timestamp: '2026-05-25T10:30:00.000Z',
    });

    expect(result).toMatchObject({
      callbackCount: 1,
      failedCount: 0,
      nextSyncAt: '2026-05-25T10:20:00.000Z',
      succeededCount: 1,
    });
    expect(requests.some((url) => url.includes('/rest/api/3/search'))).toBe(true);
    expect(
      requests.some((url) => url.includes('/api/workspaces/ws-project/commands/project-management-status-callback')),
    ).toBe(true);
  });
});
