import { describe, expect, it } from 'vitest';
import {
  readProjectManagementStatusCallbackNodeServiceConfig,
  runProjectManagementStatusCallbackNodeService,
} from './projectManagementStatusCallbackNodeService';

const callbackJson =
  '{"id":"jira-status-1","targetSystem":"jira","projectPackageId":"pip-idea-roi","status":"measuring","occurredAt":"2026-05-25T10:30:00.000Z"}';

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('project management status callback node service entrypoint', () => {
  it('reads service account identity from environment', () => {
    expect(
      readProjectManagementStatusCallbackNodeServiceConfig({
        COGNITIVE_OS_BACKEND_URL: 'http://backend.internal',
        COGNITIVE_OS_PM_ACTOR: 'Jira Polling Worker',
        COGNITIVE_OS_PM_SERVICE_ACCOUNT_ID: 'svc-jira-poller',
        COGNITIVE_OS_PM_STATUS_CALLBACK_JSON: callbackJson,
        COGNITIVE_OS_WORKSPACE_ID: 'ws-project',
        PROJECT_MANAGEMENT_CALLBACK_SHARED_SECRET: 'pm-secret',
      }),
    ).toEqual({
      actor: 'Jira Polling Worker',
      backendBaseUrl: 'http://backend.internal',
      callback: {
        id: 'jira-status-1',
        targetSystem: 'jira',
        projectPackageId: 'pip-idea-roi',
        status: 'measuring',
        occurredAt: '2026-05-25T10:30:00.000Z',
      },
      serviceAccountId: 'svc-jira-poller',
      sharedSecret: 'pm-secret',
      workspaceId: 'ws-project',
    });
  });

  it('passes service account identity to the relay service', async () => {
    const headers: Headers[] = [];

    const result = await runProjectManagementStatusCallbackNodeService({
      env: {
        COGNITIVE_OS_BACKEND_URL: 'http://backend.internal',
        COGNITIVE_OS_PM_SERVICE_ACCOUNT_ID: 'svc-jira-poller',
        COGNITIVE_OS_PM_STATUS_CALLBACK_JSON: callbackJson,
        COGNITIVE_OS_WORKSPACE_ID: 'ws-project',
      },
      fetchFn: async (_input, init) => {
        headers.push(new Headers(init?.headers));

        return jsonResponse({ ok: true });
      },
      timestamp: '2026-05-25T10:31:00.000Z',
    });

    expect(result).toMatchObject({
      callbackId: 'jira-status-1',
      responseStatus: 200,
    });
    expect(headers[0].get('x-cognitive-os-service-account-id')).toBe('svc-jira-poller');
  });
});
