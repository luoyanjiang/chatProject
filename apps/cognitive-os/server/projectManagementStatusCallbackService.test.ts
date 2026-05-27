import { describe, expect, it } from 'vitest';
import type { ProjectManagementStatusCallback } from '../src/domain/projectManagementStatusCallback';
import { runProjectManagementStatusCallbackRelay } from './projectManagementStatusCallbackService';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('project management status callback relay service', () => {
  it('relays signed project management status callbacks to the Cognitive OS command endpoint', async () => {
    const headers: Headers[] = [];
    const bodies: unknown[] = [];
    const callback: ProjectManagementStatusCallback = {
      id: 'pm-status-idea-roi-1',
      targetSystem: 'plane',
      projectPackageId: 'pip-idea-roi',
      externalProjectId: 'plane-project-roi',
      status: 'needs_review',
      occurredAt: '2026-05-24T09:10:00.000Z',
      externalItemStatuses: [
        {
          externalKey: 'pip-idea-roi-task-metric-1',
          externalId: 'plane-item-1',
          status: 'done',
        },
      ],
    };

    const result = await runProjectManagementStatusCallbackRelay({
      actor: 'plane-webhook',
      backendBaseUrl: 'http://127.0.0.1:4180/',
      callback,
      fetchFn: async (_input, init) => {
        headers.push(new Headers(init?.headers));
        bodies.push(init?.body ? JSON.parse(String(init.body)) : undefined);

        return jsonResponse({ ok: true });
      },
      sharedSecret: 'project-secret',
      timestamp: '2026-05-24T09:11:00.000Z',
      workspaceId: 'ws-project',
    });

    expect(result).toMatchObject({
      callbackId: callback.id,
      responseStatus: 200,
      workspaceId: 'ws-project',
    });
    expect(result.callbackUrl).toBe(
      'http://127.0.0.1:4180/api/workspaces/ws-project/commands/project-management-status-callback',
    );
    expect(bodies[0]).toEqual({
      actor: 'plane-webhook',
      callback,
    });
    expect(headers[0].get('x-cognitive-os-timestamp')).toBe('2026-05-24T09:11:00.000Z');
    expect(headers[0].get('x-cognitive-os-signature')).toMatch(/^v1=[a-f0-9]{64}$/);
  });

  it('sends service account identity for enterprise status callbacks', async () => {
    const headers: Headers[] = [];
    const callback: ProjectManagementStatusCallback = {
      id: 'jira-status-idea-roi-1',
      targetSystem: 'jira',
      projectPackageId: 'pip-idea-roi',
      status: 'measuring',
      occurredAt: '2026-05-25T09:10:00.000Z',
    };

    await runProjectManagementStatusCallbackRelay({
      backendBaseUrl: 'http://127.0.0.1:4180',
      callback,
      fetchFn: async (_input, init) => {
        headers.push(new Headers(init?.headers));

        return jsonResponse({ ok: true });
      },
      serviceAccountId: 'svc-jira-poller',
      workspaceId: 'ws-project',
    });

    expect(headers[0].get('x-cognitive-os-service-account-id')).toBe('svc-jira-poller');
  });
});
