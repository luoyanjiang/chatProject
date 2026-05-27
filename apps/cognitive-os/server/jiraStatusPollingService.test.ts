import { describe, expect, it } from 'vitest';
import { runJiraStatusPollingService } from './jiraStatusPollingService';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('jira status polling service', () => {
  it('polls Jira issue updates and relays them as enterprise status callbacks', async () => {
    const requests: Array<{ body?: unknown; headers: Headers; method: string; url: string }> = [];
    const fetchFn: typeof fetch = async (input, init) => {
      const url = String(input);
      requests.push({
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
        headers: new Headers(init?.headers),
        method: init?.method ?? 'GET',
        url,
      });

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

      if (url.includes('/api/workspaces/ws-project/commands/project-management-status-callback')) {
        return jsonResponse({ ok: true });
      }
      if (url.includes('/api/workspaces/ws-project/connectors/jira/status-polling-runs')) {
        return jsonResponse({
          auditEvent: {
            id: 'audit-jira-status-polling-pip-idea-roi',
            action: 'project_management.status_polling_run',
          },
        });
      }

      return jsonResponse({ error: 'unexpected url' }, 404);
    };

    const result = await runJiraStatusPollingService({
      actor: 'jira-polling-worker',
      backendBaseUrl: 'http://127.0.0.1:4180',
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
      fetchFn,
      lastSyncAt: '2026-05-25T09:00:00.000Z',
      projectPackageId: 'pip-idea-roi',
      serviceAccountId: 'svc-jira-poller',
      sharedSecret: 'pm-secret',
      timestamp: '2026-05-25T10:30:00.000Z',
      workspaceId: 'ws-project',
    });

    const jiraRequest = requests.find((request) => request.url.includes('/rest/api/3/search'));
    const callbackRequest = requests.find((request) =>
      request.url.includes('/api/workspaces/ws-project/commands/project-management-status-callback'),
    );

    expect(result).toMatchObject({
      callbackCount: 1,
      failedCount: 0,
      lastSyncAt: '2026-05-25T09:00:00.000Z',
      nextSyncAt: '2026-05-25T10:20:00.000Z',
      projectPackageId: 'pip-idea-roi',
      succeededCount: 1,
      workspaceId: 'ws-project',
    });
    expect(decodeURIComponent(jiraRequest!.url)).toContain(
      'jql=project = COPS AND labels in ("cognitive-os") AND updated >= "2026-05-25T09:00:00.000Z"',
    );
    expect(callbackRequest!.headers.get('x-cognitive-os-service-account-id')).toBe('svc-jira-poller');
    expect(callbackRequest!.headers.get('x-cognitive-os-signature')).toMatch(/^v1=[a-f0-9]{64}$/);
    expect(callbackRequest!.body).toMatchObject({
      actor: 'jira-polling-worker',
      callback: {
        id: 'jira-status-COPS-3-2026-05-25T10-20-00-000Z',
        externalItemStatuses: [
          {
            externalId: 'COPS-3',
            externalKey: 'work-order-idea-roi-1',
            status: 'done',
          },
        ],
        status: 'measuring',
      },
    });
    const pollingRunRequest = requests.find((request) =>
      request.url.includes('/api/workspaces/ws-project/connectors/jira/status-polling-runs'),
    );
    expect(pollingRunRequest!.headers.get('x-cognitive-os-service-account-id')).toBe('svc-jira-poller');
    expect(pollingRunRequest!.headers.get('x-cognitive-os-signature')).toMatch(/^v1=[a-f0-9]{64}$/);
    expect(pollingRunRequest!.headers.get('idempotency-key')).toBe(
      'jira-status-polling:ws-project:pip-idea-roi:2026-05-25T09:00:00.000Z:2026-05-25T10:20:00.000Z:2026-05-25T10:30:00.000Z',
    );
    expect(pollingRunRequest!.body).toMatchObject({
      actor: 'jira-polling-worker',
      callbackCount: 1,
      failedCount: 0,
      lastSyncAt: '2026-05-25T09:00:00.000Z',
      nextSyncAt: '2026-05-25T10:20:00.000Z',
      projectPackageId: 'pip-idea-roi',
      succeededCount: 1,
    });
    expect(result.pollingRunRelay).toMatchObject({
      responseStatus: 200,
      runUrl: 'http://127.0.0.1:4180/api/workspaces/ws-project/connectors/jira/status-polling-runs',
    });
  });
});
