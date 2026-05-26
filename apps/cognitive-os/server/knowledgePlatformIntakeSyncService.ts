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
  endpointUrl?: string;
  integrationApiBaseUrl?: string;
  integrationApiTarget?: KnowledgeIntegrationApiEndpointKind;
  integrationAuth?: KnowledgeIntegrationApiAuth;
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

export interface KnowledgeIntegrationApiAuth {
  userId?: string;
  roles?: string[];
}

export interface KnowledgeIntegrationApiItem {
  externalId: string;
  kind: 'decision' | 'lesson' | 'risk' | 'sop' | 'observation';
  summary: string;
  details?: string;
  confidence?: number;
  tags?: string[];
}

export interface KnowledgeIntegrationApiItemsRequest {
  sourceSystem: string;
  externalBatchId: string;
  domain: string;
  scope: string;
  scopeRef: string;
  promoteMode: 'memory_only' | 'memory_and_review_candidates';
  items: KnowledgeIntegrationApiItem[];
}

export interface KnowledgeIntegrationApiProjectRetrospectiveRequest {
  sourceSystem: string;
  externalId: string;
  projectId: string;
  projectName: string;
  domain: string;
  scope: string;
  period: string;
  summary: string;
  participants: string[];
  decisions: string[];
  lessons: string[];
  risks: Array<{ summary: string; ownerId?: string; status?: string }>;
  actionItems: Array<{ summary: string; ownerId?: string }>;
  promoteMode: 'memory_only' | 'memory_and_review_candidates';
  autoParse: boolean;
  autoExtract: boolean;
}

export interface KnowledgeIntegrationApiSourceRequest {
  sourceSystem: string;
  externalId: string;
  title: string;
  sourceType: 'project_retrospective' | 'meeting_notes' | 'weekly_report' | 'incident_report' | 'prd_notes';
  domain: string;
  scope: string;
  projectId?: string;
  projectName?: string;
  content: string;
  autoParse: boolean;
  autoExtract: boolean;
}

export type KnowledgeIntegrationApiEndpointKind = 'items' | 'project-retrospectives' | 'sources';
export type KnowledgeIntegrationApiRequestBody =
  | KnowledgeIntegrationApiItemsRequest
  | KnowledgeIntegrationApiProjectRetrospectiveRequest
  | KnowledgeIntegrationApiSourceRequest;

export interface KnowledgeIntegrationApiRequestTrace {
  endpointKind: KnowledgeIntegrationApiEndpointKind;
  endpointUrl: string;
  requestBody: KnowledgeIntegrationApiRequestBody;
}

export interface KnowledgePlatformIntakeSyncRelayResult {
  workspaceId: string;
  tenantId: string;
  endpointUrl: string;
  operation: 'syncKnowledgeIntake';
  responseStatus: number;
  envelope: KnowledgePlatformRequestEnvelope<KnowledgeIntakeSyncRequest>;
  integrationApiRequest?: KnowledgeIntegrationApiRequestTrace;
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

const trimTrailingSlash = (value: string) => value.replace(/\/+$/, '');

const buildKnowledgeIntegrationItemsUrl = (baseUrl: string) =>
  `${trimTrailingSlash(baseUrl)}/api/integrations/knowledge/items`;

const buildKnowledgeIntegrationProjectRetrospectivesUrl = (baseUrl: string) =>
  `${trimTrailingSlash(baseUrl)}/api/integrations/knowledge/project-retrospectives`;

const buildKnowledgeIntegrationSourcesUrl = (baseUrl: string) =>
  `${trimTrailingSlash(baseUrl)}/api/integrations/knowledge/sources`;

const firstProjectRef = (payload: KnowledgeIntakeSyncRequest) =>
  payload.evidencePackageRefs?.find((ref) => ref.startsWith('project-package:'));

const projectIdFromRef = (ref: string | undefined) => ref?.replace(/^project-package:/, '') ?? 'cognitive-os-project';

const buildKnowledgeIntegrationItemsRequest = ({
  idempotencyKey,
  payload,
}: {
  idempotencyKey: string;
  payload: KnowledgeIntakeSyncRequest;
}): KnowledgeIntegrationApiItemsRequest => {
  const projectRef = firstProjectRef(payload);
  const scopeRef =
    projectRef ?? payload.evidencePackageRefs?.[0] ?? payload.opportunityId ?? payload.channelId ?? payload.sourceRefs[0] ?? idempotencyKey;
  const itemExternalId = payload.interactionRecordRef ?? payload.sourceRefs[0] ?? idempotencyKey;

  return {
    sourceSystem: 'cognitive_os',
    externalBatchId: idempotencyKey,
    domain: payload.channelId ?? payload.opportunityId ?? 'cognitive-os',
    scope: projectRef ? 'project' : payload.opportunityId ? 'opportunity' : payload.channelId ? 'channel' : 'workspace',
    scopeRef,
    promoteMode: 'memory_and_review_candidates',
    items: [
      {
        externalId: itemExternalId,
        kind: 'observation',
        summary: payload.summary ?? `Cognitive OS knowledge intake: ${itemExternalId}`,
        details: [...payload.sourceRefs, ...(payload.evidencePackageRefs ?? [])].join('\n'),
        tags: payload.ontologyRefs,
      },
    ],
  };
};

const buildKnowledgeIntegrationProjectRetrospectiveRequest = ({
  actor,
  idempotencyKey,
  payload,
  timestamp,
}: {
  actor: string;
  idempotencyKey: string;
  payload: KnowledgeIntakeSyncRequest;
  timestamp: string;
}): KnowledgeIntegrationApiProjectRetrospectiveRequest => {
  const projectRef = firstProjectRef(payload);
  const projectId = projectIdFromRef(projectRef ?? payload.evidencePackageRefs?.[0]);
  const summary = payload.summary ?? `Cognitive OS project retrospective: ${projectId}`;

  return {
    sourceSystem: 'cognitive_os',
    externalId: payload.interactionRecordRef ?? payload.sourceRefs[0] ?? idempotencyKey,
    projectId,
    projectName: projectId,
    domain: payload.channelId ?? payload.opportunityId ?? 'cognitive-os',
    scope: 'project',
    period: timestamp.slice(0, 10),
    summary,
    participants: [actor],
    decisions: [],
    lessons: [summary],
    risks: [],
    actionItems: [],
    promoteMode: 'memory_and_review_candidates',
    autoParse: true,
    autoExtract: false,
  };
};

const buildKnowledgeIntegrationSourceRequest = ({
  idempotencyKey,
  payload,
}: {
  idempotencyKey: string;
  payload: KnowledgeIntakeSyncRequest;
}): KnowledgeIntegrationApiSourceRequest => {
  const projectRef = firstProjectRef(payload);
  const projectId = projectIdFromRef(projectRef ?? payload.evidencePackageRefs?.[0]);
  const content = payload.summary ?? `Cognitive OS knowledge source: ${payload.sourceRefs.join(', ') || idempotencyKey}`;

  return {
    sourceSystem: 'cognitive_os',
    externalId: payload.interactionRecordRef ?? payload.sourceRefs[0] ?? idempotencyKey,
    title: content.length > 80 ? `${content.slice(0, 77)}...` : content,
    sourceType: 'project_retrospective',
    domain: payload.channelId ?? payload.opportunityId ?? 'cognitive-os',
    scope: projectRef ? 'project' : payload.opportunityId ? 'opportunity' : payload.channelId ? 'channel' : 'workspace',
    ...(projectRef ? { projectId, projectName: projectId } : {}),
    content,
    autoParse: true,
    autoExtract: false,
  };
};

export async function runKnowledgePlatformIntakeSyncRelay({
  actor = 'Cognitive OS',
  endpointUrl,
  integrationApiBaseUrl,
  integrationApiTarget = 'items',
  integrationAuth,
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
  const resolvedIdempotencyKey = idempotencyKey ?? buildDefaultIdempotencyKey({ payload, tenantId, workspaceId });
  const envelope = buildKnowledgePlatformRequestEnvelope<KnowledgeIntakeSyncRequest>({
    actor,
    idempotencyKey: resolvedIdempotencyKey,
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

  if (integrationApiBaseUrl) {
    const integrationEndpointUrl =
      integrationApiTarget === 'project-retrospectives'
        ? buildKnowledgeIntegrationProjectRetrospectivesUrl(integrationApiBaseUrl)
        : integrationApiTarget === 'sources'
          ? buildKnowledgeIntegrationSourcesUrl(integrationApiBaseUrl)
        : buildKnowledgeIntegrationItemsUrl(integrationApiBaseUrl);
    const requestBody =
      integrationApiTarget === 'project-retrospectives'
        ? buildKnowledgeIntegrationProjectRetrospectiveRequest({
            actor,
            idempotencyKey: resolvedIdempotencyKey,
            payload,
            timestamp,
          })
        : integrationApiTarget === 'sources'
          ? buildKnowledgeIntegrationSourceRequest({
              idempotencyKey: resolvedIdempotencyKey,
              payload,
            })
        : buildKnowledgeIntegrationItemsRequest({
            idempotencyKey: resolvedIdempotencyKey,
            payload,
          });
    const response = await fetchFn(integrationEndpointUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'idempotency-key': resolvedIdempotencyKey,
        'x-user-id': integrationAuth?.userId ?? serviceAccountId ?? actor,
        'x-user-roles': (integrationAuth?.roles ?? ['admin']).join(','),
      },
      body: JSON.stringify(requestBody),
    });

    return {
      workspaceId,
      tenantId,
      endpointUrl: integrationEndpointUrl,
      operation: 'syncKnowledgeIntake',
      responseStatus: response.status,
      envelope,
      integrationApiRequest: {
        endpointKind: integrationApiTarget,
        endpointUrl: integrationEndpointUrl,
        requestBody,
      },
      responseBody: await readResponseBody(response),
    };
  }

  if (!endpointUrl) {
    throw new Error('endpointUrl or integrationApiBaseUrl is required.');
  }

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
