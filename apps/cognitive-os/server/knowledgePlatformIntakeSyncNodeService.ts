import type { KnowledgeIntakeSyncRequest } from '../src/domain/knowledgePlatformContract';
import {
  runKnowledgePlatformIntakeSyncRelay,
  type KnowledgeIntegrationApiEndpointKind,
  type KnowledgePlatformIntakeSyncRelayOptions,
  type KnowledgePlatformIntakeSyncRelayResult,
} from './knowledgePlatformIntakeSyncService';

export type KnowledgePlatformIntakeSyncNodeServiceConfig = Omit<
  KnowledgePlatformIntakeSyncRelayOptions,
  'fetchFn' | 'timestamp'
>;

export interface KnowledgePlatformIntakeSyncNodeServiceOptions {
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
  timestamp?: string;
}

const parseIntakePayload = (env: Record<string, string | undefined>): KnowledgeIntakeSyncRequest => {
  const rawPayload = env.COGNITIVE_OS_KNOWLEDGE_INTAKE_JSON;

  if (!rawPayload) {
    return {
      channelId: env.COGNITIVE_OS_KNOWLEDGE_CHANNEL_ID ?? 'channel-sales',
      sourceRefs: (env.COGNITIVE_OS_KNOWLEDGE_INTAKE_SOURCE_REFS ?? 'review:idea-roi')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      ontologyRefs: (env.COGNITIVE_OS_KNOWLEDGE_INTAKE_ONTOLOGY_REFS ?? 'ontology:roi-proof')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      summary: env.COGNITIVE_OS_KNOWLEDGE_INTAKE_SUMMARY ?? '复盘知识包进入知识平台 intake。',
    };
  }

  return JSON.parse(rawPayload) as KnowledgeIntakeSyncRequest;
};

const parseIntegrationApiTarget = (value?: string): KnowledgeIntegrationApiEndpointKind | undefined => {
  if (value === 'items' || value === 'project-retrospectives' || value === 'sources') {
    return value;
  }

  return undefined;
};

export function readKnowledgePlatformIntakeSyncNodeServiceConfig(
  env: Record<string, string | undefined> = process.env,
): KnowledgePlatformIntakeSyncNodeServiceConfig {
  const endpointUrl = env.COGNITIVE_OS_KNOWLEDGE_INTAKE_ENDPOINT_URL ?? env.KNOWLEDGE_PLATFORM_INTAKE_URL;
  const integrationApiBaseUrl =
    env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL ??
    env.KNOWLEDGE_PLATFORM_INTEGRATION_BASE_URL ??
    env.KNOWLEDGE_PLATFORM_BASE_URL;

  if (!endpointUrl && !integrationApiBaseUrl) {
    throw new Error('COGNITIVE_OS_KNOWLEDGE_INTAKE_ENDPOINT_URL or COGNITIVE_OS_KNOWLEDGE_INTEGRATION_BASE_URL is required.');
  }

  const serviceAccountId =
    env.COGNITIVE_OS_KNOWLEDGE_INTAKE_SERVICE_ACCOUNT_ID ??
    env.COGNITIVE_OS_KNOWLEDGE_SERVICE_ACCOUNT_ID ??
    env.COGNITIVE_OS_SERVICE_ACCOUNT_ID;
  const integrationApiTarget = parseIntegrationApiTarget(env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_TARGET);

  return {
    actor: env.COGNITIVE_OS_KNOWLEDGE_INTAKE_ACTOR ?? 'Cognitive OS',
    payload: parseIntakePayload(env),
    tenantId: env.COGNITIVE_OS_TENANT_ID ?? 'tenant-local',
    workspaceId: env.COGNITIVE_OS_WORKSPACE_ID ?? 'default',
    ...(endpointUrl ? { endpointUrl } : {}),
    ...(integrationApiBaseUrl
      ? {
          integrationApiBaseUrl,
          ...(integrationApiTarget ? { integrationApiTarget } : {}),
          integrationAuth: {
            roles: (env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ROLES ?? 'admin')
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean),
            userId:
              env.COGNITIVE_OS_KNOWLEDGE_INTEGRATION_USER_ID ??
              serviceAccountId ??
              env.COGNITIVE_OS_KNOWLEDGE_INTAKE_ACTOR ??
              'external_pm_system',
          },
        }
      : {}),
    ...(env.COGNITIVE_OS_KNOWLEDGE_INTAKE_SYNC_IDEMPOTENCY_KEY
      ? { idempotencyKey: env.COGNITIVE_OS_KNOWLEDGE_INTAKE_SYNC_IDEMPOTENCY_KEY }
      : {}),
    ...(env.COGNITIVE_OS_KNOWLEDGE_INTAKE_PERMISSION_SCOPE
      ? { permissionScope: env.COGNITIVE_OS_KNOWLEDGE_INTAKE_PERMISSION_SCOPE }
      : {}),
    ...(serviceAccountId ? { serviceAccountId } : {}),
    ...(env.COGNITIVE_OS_KNOWLEDGE_INTAKE_SHARED_SECRET ?? env.KNOWLEDGE_PLATFORM_SHARED_SECRET
      ? { sharedSecret: env.COGNITIVE_OS_KNOWLEDGE_INTAKE_SHARED_SECRET ?? env.KNOWLEDGE_PLATFORM_SHARED_SECRET }
      : {}),
  };
}

export async function runKnowledgePlatformIntakeSyncNodeService({
  env = process.env,
  fetchFn,
  timestamp,
}: KnowledgePlatformIntakeSyncNodeServiceOptions = {}): Promise<KnowledgePlatformIntakeSyncRelayResult> {
  return runKnowledgePlatformIntakeSyncRelay({
    ...readKnowledgePlatformIntakeSyncNodeServiceConfig(env),
    ...(fetchFn ? { fetchFn } : {}),
    ...(timestamp ? { timestamp } : {}),
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const result = await runKnowledgePlatformIntakeSyncNodeService();

  console.log(
    JSON.stringify(
      {
        workspaceId: result.workspaceId,
        tenantId: result.tenantId,
        operation: result.operation,
        endpointUrl: result.endpointUrl,
        responseStatus: result.responseStatus,
        idempotencyKey: result.envelope.idempotencyKey,
      },
      null,
      2,
    ),
  );
}
