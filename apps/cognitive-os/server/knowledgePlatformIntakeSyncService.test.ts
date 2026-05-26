import { describe, expect, it } from 'vitest';
import type { KnowledgeIntakeSyncRequest } from '../src/domain/knowledgePlatformContract';
import { runKnowledgePlatformIntakeSyncRelay } from './knowledgePlatformIntakeSyncService';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('knowledge platform intake sync relay service', () => {
  it('posts syncKnowledgeIntake envelopes with idempotency, signature and service account metadata', async () => {
    const requests: Array<{ body?: unknown; headers: Headers; method: string; url: string }> = [];
    const payload: KnowledgeIntakeSyncRequest = {
      channelId: 'channel-sales',
      evidencePackageRefs: ['project-package:pip-idea-roi', 'review:review-idea-roi'],
      interactionRecordRef: 'knowledge-interaction-sync-review-idea-roi',
      ontologyRefs: ['ontology:roi-proof'],
      sourceRefs: ['review:idea-roi'],
      summary: 'ROI 证据助手复盘产生了可复用验证模式。',
    };

    const result = await runKnowledgePlatformIntakeSyncRelay({
      actor: 'review-owner',
      endpointUrl: 'https://knowledge.example.com/api/intake',
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          headers: new Headers(init?.headers),
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          intakeId: 'intake-idea-roi',
          status: 'accepted',
        });
      },
      idempotencyKey: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
      payload,
      permissionScope: 'channel:channel-sales',
      serviceAccountId: 'svc-cognitive-os-knowledge',
      sharedSecret: 'knowledge-outbound-secret',
      tenantId: 'tenant-acme',
      timestamp: '2026-05-25T11:00:00.000Z',
      workspaceId: 'ws-1',
    });

    expect(result).toMatchObject({
      endpointUrl: 'https://knowledge.example.com/api/intake',
      operation: 'syncKnowledgeIntake',
      responseStatus: 200,
      workspaceId: 'ws-1',
    });
    expect(requests).toEqual([
      {
        url: 'https://knowledge.example.com/api/intake',
        method: 'POST',
        headers: expect.any(Headers),
        body: {
          schemaVersion: 'knowledge-platform.request.v1',
          tenantId: 'tenant-acme',
          workspaceId: 'ws-1',
          operation: 'syncKnowledgeIntake',
          actor: 'review-owner',
          serviceAccount: 'svc-cognitive-os-knowledge',
          purpose: 'Sync post-launch review knowledge intake package.',
          permissionScope: 'channel:channel-sales',
          sensitivity: 'internal',
          idempotencyKey: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
          occurredAt: '2026-05-25T11:00:00.000Z',
          payload,
        },
      },
    ]);
    expect(requests[0].headers.get('idempotency-key')).toBe('knowledge-sync:tenant-acme:ws-1:review:idea-roi');
    expect(requests[0].headers.get('x-cognitive-os-timestamp')).toBe('2026-05-25T11:00:00.000Z');
    expect(requests[0].headers.get('x-cognitive-os-signature')).toMatch(/^v1=[a-f0-9]{64}$/);
  });

  it('preserves explicit permission scope over payload channel defaults', async () => {
    const result = await runKnowledgePlatformIntakeSyncRelay({
      endpointUrl: 'https://knowledge.example.com/api/intake',
      fetchFn: async () => jsonResponse({ ok: true }),
      payload: {
        channelId: 'channel-sales',
        sourceRefs: ['review:idea-roi'],
      },
      permissionScope: 'project_package:pip-idea-roi',
      tenantId: 'tenant-acme',
      timestamp: '2026-05-25T11:00:00.000Z',
      workspaceId: 'ws-1',
    });

    expect(result.envelope.permissionScope).toBe('project_package:pip-idea-roi');
  });
});
