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
  it('posts Cognitive OS intake payloads to the stable knowledge integration items API', async () => {
    const requests: Array<{ body?: unknown; headers: Headers; method: string; url: string }> = [];
    const payload: KnowledgeIntakeSyncRequest = {
      channelId: 'channel-sales',
      evidencePackageRefs: ['project-package:pip-idea-roi', 'review:review-idea-roi'],
      interactionRecordRef: 'knowledge-interaction-sync-review-idea-roi',
      ontologyRefs: ['ontology:roi-proof'],
      sourceRefs: ['review:idea-roi', 'metric:conversion-rate'],
      summary: 'ROI 证据助手复盘产生了可复用验证模式。',
    };

    const result = await runKnowledgePlatformIntakeSyncRelay({
      actor: 'review-owner',
      integrationApiBaseUrl: 'https://knowledge.example.com',
      integrationAuth: {
        userId: 'external_pm_system',
        roles: ['admin'],
      },
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          headers: new Headers(init?.headers),
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({
          created: { reviewCandidates: 1 },
          memories: [{ id: 'memory-roi-pattern' }],
          nextActions: ['/api/review/tasks'],
        });
      },
      idempotencyKey: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
      payload,
      tenantId: 'tenant-acme',
      timestamp: '2026-05-25T11:00:00.000Z',
      workspaceId: 'ws-1',
    });

    expect(result).toMatchObject({
      endpointUrl: 'https://knowledge.example.com/api/integrations/knowledge/items',
      operation: 'syncKnowledgeIntake',
      responseStatus: 200,
      workspaceId: 'ws-1',
    });
    expect(result.integrationApiRequest).toMatchObject({
      endpointKind: 'items',
      requestBody: {
        sourceSystem: 'cognitive_os',
        externalBatchId: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
        domain: 'channel-sales',
        scope: 'project',
        scopeRef: 'project-package:pip-idea-roi',
        promoteMode: 'memory_and_review_candidates',
        items: [
          {
            externalId: 'knowledge-interaction-sync-review-idea-roi',
            kind: 'observation',
            summary: 'ROI 证据助手复盘产生了可复用验证模式。',
            tags: ['ontology:roi-proof'],
          },
        ],
      },
    });
    expect(requests).toEqual([
      {
        url: 'https://knowledge.example.com/api/integrations/knowledge/items',
        method: 'POST',
        headers: expect.any(Headers),
        body: result.integrationApiRequest?.requestBody,
      },
    ]);
    expect(requests[0].headers.get('content-type')).toBe('application/json');
    expect(requests[0].headers.get('idempotency-key')).toBe('knowledge-sync:tenant-acme:ws-1:review:idea-roi');
    expect(requests[0].headers.get('x-user-id')).toBe('external_pm_system');
    expect(requests[0].headers.get('x-user-roles')).toBe('admin');
  });

  it('can route review intake to the knowledge integration project retrospective API', async () => {
    const requests: Array<{ body?: unknown; headers: Headers; method: string; url: string }> = [];

    const result = await runKnowledgePlatformIntakeSyncRelay({
      actor: 'review-owner',
      integrationApiBaseUrl: 'https://knowledge.example.com/',
      integrationApiTarget: 'project-retrospectives',
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          headers: new Headers(init?.headers),
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({ source: { id: 'source-retro-roi' }, created: { reviewCandidates: 2 } });
      },
      idempotencyKey: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
      payload: {
        channelId: 'channel-sales',
        evidencePackageRefs: ['project-package:pip-idea-roi'],
        interactionRecordRef: 'knowledge-interaction-sync-review-idea-roi',
        ontologyRefs: ['ontology:roi-proof'],
        sourceRefs: ['review-session:review-session-pip-idea-roi'],
        summary: '复盘确认 ROI 证明链路可作为中型客户转化的可复用模式。',
      },
      tenantId: 'tenant-acme',
      timestamp: '2026-05-25T11:00:00.000Z',
      workspaceId: 'ws-1',
    });

    expect(result.integrationApiRequest).toMatchObject({
      endpointKind: 'project-retrospectives',
      endpointUrl: 'https://knowledge.example.com/api/integrations/knowledge/project-retrospectives',
      requestBody: {
        sourceSystem: 'cognitive_os',
        externalId: 'knowledge-interaction-sync-review-idea-roi',
        projectId: 'pip-idea-roi',
        projectName: 'pip-idea-roi',
        domain: 'channel-sales',
        scope: 'project',
        period: '2026-05-25',
        summary: '复盘确认 ROI 证明链路可作为中型客户转化的可复用模式。',
        participants: ['review-owner'],
        lessons: ['复盘确认 ROI 证明链路可作为中型客户转化的可复用模式。'],
        promoteMode: 'memory_and_review_candidates',
        autoParse: true,
        autoExtract: false,
      },
    });
    expect(requests[0].url).toBe('https://knowledge.example.com/api/integrations/knowledge/project-retrospectives');
    expect(requests[0].body).toEqual(result.integrationApiRequest?.requestBody);
  });

  it('can route raw review content to the knowledge integration sources API', async () => {
    const requests: Array<{ body?: unknown; method: string; url: string }> = [];

    const result = await runKnowledgePlatformIntakeSyncRelay({
      integrationApiBaseUrl: 'https://knowledge.example.com',
      integrationApiTarget: 'sources',
      fetchFn: async (input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          method: init?.method ?? 'GET',
          url: String(input),
        });

        return jsonResponse({ source: { id: 'source-raw-retro' } });
      },
      idempotencyKey: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
      payload: {
        channelId: 'channel-sales',
        evidencePackageRefs: ['project-package:pip-idea-roi'],
        interactionRecordRef: 'knowledge-interaction-sync-review-idea-roi',
        sourceRefs: ['review-session:review-session-pip-idea-roi'],
        summary: '这里是 Cognitive OS 同步过来的复盘原始内容，包含足够长度用于解析。',
      },
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });

    expect(result.integrationApiRequest).toMatchObject({
      endpointKind: 'sources',
      endpointUrl: 'https://knowledge.example.com/api/integrations/knowledge/sources',
      requestBody: {
        sourceSystem: 'cognitive_os',
        externalId: 'knowledge-interaction-sync-review-idea-roi',
        title: '这里是 Cognitive OS 同步过来的复盘原始内容，包含足够长度用于解析。',
        sourceType: 'project_retrospective',
        domain: 'channel-sales',
        scope: 'project',
        projectId: 'pip-idea-roi',
        projectName: 'pip-idea-roi',
        content: '这里是 Cognitive OS 同步过来的复盘原始内容，包含足够长度用于解析。',
        autoParse: true,
        autoExtract: false,
      },
    });
    expect(requests[0].url).toBe('https://knowledge.example.com/api/integrations/knowledge/sources');
  });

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
