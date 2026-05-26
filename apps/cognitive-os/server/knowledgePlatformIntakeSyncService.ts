import {
  buildKnowledgePlatformRequestEnvelope,
  type KnowledgeIntakeSyncRequest,
  type KnowledgePlatformRequestEnvelope,
} from '../src/domain/knowledgePlatformContract';
import type { CognitiveOsSensitivity } from '../src/domain/types';
import {
  createKnowledgeCallbackSignature,
  knowledgeCallbackSignatureHeader,
  knowledgeCallbackTimestampHeader,
} from './knowledgeCallbackSecurity';

export interface KnowledgePlatformIntakeSyncRelayOptions {
  workspaceId: string;
  tenantId: string;
  endpointUrl: string;
  payload: KnowledgeIntakeSyncRequest;
  actor?: string;
  fetchFn?: typeof fetch;
  idempotencyKey?: string;
  permissionScope?: string;
  purpose?: string;
  sensitivity?: CognitiveOsSensitivity;
  serviceAccountId?: string;
  sharedSecret?: string;
  timestamp?: string;
}

export interface KnowledgePlatformIntakeSyncRelayResult {
  workspaceId: string;
  tenantId: string;
  endpointUrl: string;
  operation: 'syncKnowledgeIntake';
  responseStatus: number;
  envelope: KnowledgePlatformRequestEnvelope<KnowledgeIntakeSyncRequest>;
  responseBody?: unknown;
}

const readResponseBody = async (response: Response) => {
  const contentType = response.headers.get('content-type') ?? '';

  if (!contentType.includes('application/json')) {
    return undefined;
  }

  return response.json() as Promise<unknown>;
};

const buildDefaultIdempotencyKey = ({
  payload,
  tenantId,
  workspaceId,
}: {
  payload: KnowledgeIntakeSyncRequest;
  tenantId: string;
  workspaceId: string;
}) =>
  [
    'knowledge-sync',
    tenantId,
    workspaceId,
    payload.interactionRecordRef ?? payload.evidencePackageRefs?.[0] ?? payload.sourceRefs[0] ?? 'intake',
  ].join(':');

export async function runKnowledgePlatformIntakeSyncRelay({
  actor = 'Cognitive OS',
  endpointUrl,
  fetchFn = fetch,
  idempotencyKey,
  payload,
  permissionScope,
  purpose = 'Sync post-launch review knowledge intake package.',
  sensitivity = 'internal',
  serviceAccountId,
  sharedSecret,
  tenantId,
  timestamp = new Date().toISOString(),
  workspaceId,
}: KnowledgePlatformIntakeSyncRelayOptions): Promise<KnowledgePlatformIntakeSyncRelayResult> {
  const envelope = buildKnowledgePlatformRequestEnvelope<KnowledgeIntakeSyncRequest>({
    actor,
    idempotencyKey: idempotencyKey ?? buildDefaultIdempotencyKey({ payload, tenantId, workspaceId }),
    occurredAt: timestamp,
    operation: 'syncKnowledgeIntake',
    payload,
    permissionScope: permissionScope ?? (payload.channelId ? `channel:${payload.channelId}` : `workspace:${workspaceId}`),
    purpose,
    sensitivity,
    serviceAccount: serviceAccountId,
    tenantId,
    workspaceId,
  });
  const body = JSON.stringify(envelope);
  const response = await fetchFn(endpointUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': envelope.idempotencyKey,
      ...(sharedSecret
        ? {
            [knowledgeCallbackSignatureHeader]: createKnowledgeCallbackSignature({
              body,
              secret: sharedSecret,
              timestamp,
            }),
            [knowledgeCallbackTimestampHeader]: timestamp,
          }
        : {}),
    },
    body,
  });

  return {
    workspaceId,
    tenantId,
    endpointUrl,
    operation: 'syncKnowledgeIntake',
    responseStatus: response.status,
    envelope,
    responseBody: await readResponseBody(response),
  };
}
