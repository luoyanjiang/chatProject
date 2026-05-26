import { describe, expect, it } from 'vitest';
import {
  readKnowledgePlatformIntakeSyncNodeServiceConfig,
  runKnowledgePlatformIntakeSyncNodeService,
} from './knowledgePlatformIntakeSyncNodeService';

const intakeJson =
  '{"channelId":"channel-sales","interactionRecordRef":"knowledge-interaction-sync-review-idea-roi","evidencePackageRefs":["project-package:pip-idea-roi","review:review-idea-roi"],"sourceRefs":["review:idea-roi"],"ontologyRefs":["ontology:roi-proof"],"summary":"ROI 证据助手复盘产生了可复用验证模式。"}';

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'content-type': 'application/json',
    },
  });

describe('knowledge platform intake sync node service entrypoint', () => {
  it('reads outbound intake sync config from environment', () => {
    expect(
      readKnowledgePlatformIntakeSyncNodeServiceConfig({
        COGNITIVE_OS_KNOWLEDGE_INTAKE_ACTOR: 'review-owner',
        COGNITIVE_OS_KNOWLEDGE_INTAKE_ENDPOINT_URL: 'https://knowledge.example.com/api/intake',
        COGNITIVE_OS_KNOWLEDGE_INTAKE_JSON: intakeJson,
        COGNITIVE_OS_KNOWLEDGE_INTAKE_SERVICE_ACCOUNT_ID: 'svc-cognitive-os-knowledge',
        COGNITIVE_OS_KNOWLEDGE_INTAKE_SHARED_SECRET: 'knowledge-outbound-secret',
        COGNITIVE_OS_KNOWLEDGE_INTAKE_SYNC_IDEMPOTENCY_KEY: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
        COGNITIVE_OS_TENANT_ID: 'tenant-acme',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-1',
      }),
    ).toEqual({
      actor: 'review-owner',
      endpointUrl: 'https://knowledge.example.com/api/intake',
      idempotencyKey: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
      payload: {
        channelId: 'channel-sales',
        evidencePackageRefs: ['project-package:pip-idea-roi', 'review:review-idea-roi'],
        interactionRecordRef: 'knowledge-interaction-sync-review-idea-roi',
        ontologyRefs: ['ontology:roi-proof'],
        sourceRefs: ['review:idea-roi'],
        summary: 'ROI 证据助手复盘产生了可复用验证模式。',
      },
      serviceAccountId: 'svc-cognitive-os-knowledge',
      sharedSecret: 'knowledge-outbound-secret',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });
  });

  it('reads stable knowledge integration API config from environment', () => {
    expect(
      readKnowledgePlatformIntakeSyncNodeServiceConfig({
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL: 'https://knowledge.example.com',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_TARGET: 'project-retrospectives',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID: 'external_pm_system',
        COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES: 'admin,knowledge_writer',
        COGNITIVE_OS_KNOWLEDGE_INTAKE_JSON: intakeJson,
        COGNITIVE_OS_KNOWLEDGE_INTAKE_SYNC_IDEMPOTENCY_KEY: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
        COGNITIVE_OS_TENANT_ID: 'tenant-acme',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-1',
      }),
    ).toMatchObject({
      integrationApiBaseUrl: 'https://knowledge.example.com',
      integrationApiTarget: 'project-retrospectives',
      integrationAuth: {
        userId: 'external_pm_system',
        roles: ['admin', 'knowledge_writer'],
      },
      idempotencyKey: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
      tenantId: 'tenant-acme',
      workspaceId: 'ws-1',
    });
  });

  it('runs outbound intake sync from environment config', async () => {
    const requests: Array<{ body?: unknown; headers: Headers }> = [];

    const result = await runKnowledgePlatformIntakeSyncNodeService({
      env: {
        COGNITIVE_OS_KNOWLEDGE_INTAKE_ENDPOINT_URL: 'https://knowledge.example.com/api/intake',
        COGNITIVE_OS_KNOWLEDGE_INTAKE_JSON: intakeJson,
        COGNITIVE_OS_KNOWLEDGE_INTAKE_SERVICE_ACCOUNT_ID: 'svc-cognitive-os-knowledge',
        COGNITIVE_OS_TENANT_ID: 'tenant-acme',
        COGNITIVE_OS_WORKSPACE_ID: 'ws-1',
      },
      fetchFn: async (_input, init) => {
        requests.push({
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
          headers: new Headers(init?.headers),
        });

        return jsonResponse({ status: 'accepted' });
      },
      timestamp: '2026-05-25T11:00:00.000Z',
    });

    expect(result).toMatchObject({
      operation: 'syncKnowledgeIntake',
      responseStatus: 200,
      workspaceId: 'ws-1',
    });
    expect(requests[0].body).toMatchObject({
      operation: 'syncKnowledgeIntake',
      serviceAccount: 'svc-cognitive-os-knowledge',
    });
  });
});
