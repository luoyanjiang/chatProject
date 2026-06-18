import type { CognitiveOsSnapshot } from './mockApi';
import type {
  CognitiveOsSensitivity,
  IdeaRecord,
  KnowledgeInteractionRecord,
  KnowledgeInteractionRecordV2,
  KnowledgeInteractionStatus,
  Signal,
  SignalRecommendedAction,
  SignalType,
} from './types';

export interface KnowledgeContextSearchRequest {
  query: string;
  channelId?: string;
  ontologyRefs?: string[];
}

export interface KnowledgeContextHit {
  id: string;
  title: string;
  summary: string;
  sourceRefs: string[];
  ontologyRefs: string[];
  confidence: number;
}

export interface KnowledgeContextSearchResult {
  contexts: KnowledgeContextHit[];
}

export interface OntologyResolutionResult {
  ontologyRefs: string[];
  unresolvedTerms: string[];
}

export interface KnowledgeGap {
  id: string;
  title: string;
  summary: string;
  ontologyRefs: string[];
  recommendedAction: SignalRecommendedAction;
}

export interface ReusablePatternRecommendation {
  id: string;
  title: string;
  summary: string;
  ontologyRefs: string[];
  confidence: number;
  sourceRefs: string[];
}

export interface KnowledgeIntakeSyncRequest {
  channelId?: string;
  opportunityId?: string;
  interactionRecordRef?: string;
  evidencePackageRefs?: string[];
  sourceRefs: string[];
  ontologyRefs?: string[];
  summary?: string;
}

export interface KnowledgeIntakeSyncResult {
  record: KnowledgeInteractionRecord;
}

export interface KnowledgePlatformClient {
  searchKnowledgeContext: (request: KnowledgeContextSearchRequest) => Promise<KnowledgeContextSearchResult>;
  resolveOntologyRefs: (request: { texts: string[] }) => Promise<OntologyResolutionResult>;
  detectKnowledgeGaps: (request: { idea?: IdeaRecord; opportunityId?: string }) => Promise<{ gaps: KnowledgeGap[] }>;
  recommendReusablePatterns: (request: {
    idea?: IdeaRecord;
    ontologyRefs?: string[];
  }) => Promise<{ patterns: ReusablePatternRecommendation[] }>;
  syncKnowledgeIntake: (request: KnowledgeIntakeSyncRequest) => Promise<KnowledgeIntakeSyncResult>;
}

export type KnowledgePlatformCallbackKind =
  | 'knowledgeUpdated'
  | 'similarCaseFound'
  | 'ontologyConflictDetected'
  | 'knowledgeGapConfirmed'
  | 'patternRecommended'
  | 'intakeAccepted'
  | 'intakeRejected'
  | 'ontologyRefUpdated'
  | 'ontologyChangeTaskCreated';

const knowledgePlatformOperationValues = [
  'searchKnowledgeContext',
  'resolveOntologyRefs',
  'detectKnowledgeGaps',
  'recommendReusablePatterns',
  'syncKnowledgeIntake',
  'recordInteraction',
] as const;

const knowledgePlatformCallbackKindValues = [
  'knowledgeUpdated',
  'similarCaseFound',
  'ontologyConflictDetected',
  'knowledgeGapConfirmed',
  'patternRecommended',
  'intakeAccepted',
  'intakeRejected',
  'ontologyRefUpdated',
  'ontologyChangeTaskCreated',
] as const;

const cognitiveOsSensitivityValues = ['public', 'internal', 'confidential', 'restricted'] as const;
const knowledgeInteractionDirectionV2Values = ['outbound_query', 'outbound_sync', 'inbound_callback'] as const;
const knowledgeInteractionSourceObjectTypeValues = [
  'channel',
  'idea',
  'project_package',
  'review',
  'work_order',
  'signal',
  'knowledge_callback',
] as const;
const knowledgeInteractionStatusV2Values = [
  'queued',
  'running',
  'succeeded',
  'failed',
  'blocked',
  'received',
  'approved',
  'rejected',
  'synced',
] as const;

const stringArraySchema = {
  type: 'array',
  items: { type: 'string' },
} as const;

export const knowledgePlatformRequestEnvelopeJsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://cognitive-os.local/contracts/knowledge-platform-request-v1.schema.json',
  title: 'Knowledge Platform Request Envelope V1',
  type: 'object',
  additionalProperties: false,
  required: [
    'schemaVersion',
    'tenantId',
    'workspaceId',
    'operation',
    'actor',
    'purpose',
    'permissionScope',
    'sensitivity',
    'idempotencyKey',
    'occurredAt',
    'payload',
  ],
  properties: {
    schemaVersion: { const: 'knowledge-platform.request.v1' },
    tenantId: { type: 'string', minLength: 1 },
    workspaceId: { type: 'string', minLength: 1 },
    operation: { type: 'string', enum: knowledgePlatformOperationValues },
    actor: { type: 'string', minLength: 1 },
    serviceAccount: { type: 'string', minLength: 1 },
    purpose: { type: 'string', minLength: 1 },
    permissionScope: { type: 'string', minLength: 1 },
    sensitivity: { type: 'string', enum: cognitiveOsSensitivityValues },
    idempotencyKey: { type: 'string', minLength: 1 },
    occurredAt: { type: 'string', format: 'date-time' },
    payload: { type: 'object' },
  },
} as const;

export const knowledgePlatformCallbackV2JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://cognitive-os.local/contracts/knowledge-platform-callback-v2.schema.json',
  title: 'Knowledge Platform Callback V2',
  type: 'object',
  additionalProperties: false,
  required: [
    'schemaVersion',
    'id',
    'tenantId',
    'workspaceId',
    'kind',
    'linkedKnowledgeIds',
    'summary',
    'ontologyRefs',
    'sourceRefs',
    'permissionScope',
    'sensitivity',
    'occurredAt',
  ],
  properties: {
    schemaVersion: { const: 'knowledge-platform.callback.v2' },
    id: { type: 'string', minLength: 1 },
    tenantId: { type: 'string', minLength: 1 },
    workspaceId: { type: 'string', minLength: 1 },
    kind: { type: 'string', enum: knowledgePlatformCallbackKindValues },
    channelId: { type: 'string', minLength: 1 },
    opportunityId: { type: 'string', minLength: 1 },
    ideaId: { type: 'string', minLength: 1 },
    projectPackageId: { type: 'string', minLength: 1 },
    reviewId: { type: 'string', minLength: 1 },
    knowledgeBaseRef: { type: 'string', minLength: 1 },
    linkedKnowledgeIds: stringArraySchema,
    taskId: { type: 'string', minLength: 1 },
    title: { type: 'string', minLength: 1 },
    description: { type: 'string', minLength: 1 },
    summary: { type: 'string', minLength: 1 },
    ontologyRefs: stringArraySchema,
    sourceRefs: stringArraySchema,
    certaintyBasis: { type: 'string', minLength: 1 },
    priority: { type: 'string', enum: ['high', 'medium', 'low'] },
    reviewUrl: { type: 'string', minLength: 1 },
    expiresAt: { type: 'string', format: 'date-time' },
    proposedChanges: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['operation', 'conceptTitle', 'rationale'],
        properties: {
          operation: {
            type: 'string',
            enum: ['create_concept', 'update_concept', 'merge_concepts', 'deprecate_concept'],
          },
          conceptId: { type: 'string', minLength: 1 },
          conceptTitle: { type: 'string', minLength: 1 },
          rationale: { type: 'string', minLength: 1 },
        },
      },
    },
    permissionScope: { type: 'string', minLength: 1 },
    sensitivity: { type: 'string', enum: cognitiveOsSensitivityValues },
    occurredAt: { type: 'string', format: 'date-time' },
  },
} as const;

export const knowledgeInteractionRecordV2JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://cognitive-os.local/contracts/knowledge-interaction-record-v2.schema.json',
  title: 'Knowledge Interaction Record V2',
  type: 'object',
  additionalProperties: false,
  required: [
    'id',
    'tenantId',
    'workspaceId',
    'direction',
    'operation',
    'sourceObjectType',
    'sourceObjectId',
    'permissionScope',
    'sensitivity',
    'requestedBy',
    'status',
    'linkedKnowledgeIds',
    'ontologyRefs',
    'sourceRefs',
    'createdAt',
  ],
  properties: {
    id: { type: 'string', minLength: 1 },
    tenantId: { type: 'string', minLength: 1 },
    workspaceId: { type: 'string', minLength: 1 },
    direction: { type: 'string', enum: knowledgeInteractionDirectionV2Values },
    operation: { type: 'string', enum: knowledgePlatformOperationValues },
    sourceObjectType: { type: 'string', enum: knowledgeInteractionSourceObjectTypeValues },
    sourceObjectId: { type: 'string', minLength: 1 },
    channelId: { type: 'string', minLength: 1 },
    ideaId: { type: 'string', minLength: 1 },
    projectPackageId: { type: 'string', minLength: 1 },
    reviewId: { type: 'string', minLength: 1 },
    permissionScope: { type: 'string', minLength: 1 },
    sensitivity: { type: 'string', enum: cognitiveOsSensitivityValues },
    requestedBy: { type: 'string', minLength: 1 },
    serviceAccount: { type: 'string', minLength: 1 },
    status: { type: 'string', enum: knowledgeInteractionStatusV2Values },
    linkedKnowledgeIds: stringArraySchema,
    ontologyRefs: stringArraySchema,
    sourceRefs: stringArraySchema,
    error: {
      type: 'object',
      additionalProperties: false,
      required: ['code', 'message', 'retryable'],
      properties: {
        code: { type: 'string', minLength: 1 },
        message: { type: 'string', minLength: 1 },
        retryable: { type: 'boolean' },
      },
    },
    createdAt: { type: 'string', format: 'date-time' },
    completedAt: { type: 'string', format: 'date-time' },
  },
} as const;

export interface KnowledgePlatformRequestEnvelope<T> {
  schemaVersion: 'knowledge-platform.request.v1';
  tenantId: string;
  workspaceId: string;
  operation:
    | 'searchKnowledgeContext'
    | 'resolveOntologyRefs'
    | 'detectKnowledgeGaps'
    | 'recommendReusablePatterns'
    | 'syncKnowledgeIntake'
    | 'recordInteraction';
  actor: string;
  serviceAccount?: string;
  purpose: string;
  permissionScope: string;
  sensitivity: CognitiveOsSensitivity;
  idempotencyKey: string;
  occurredAt: string;
  payload: T;
}

export interface KnowledgePlatformCallback {
  schemaVersion?: 'knowledge-platform.callback.v2';
  id: string;
  kind: KnowledgePlatformCallbackKind;
  tenantId?: string;
  workspaceId?: string;
  channelId?: string;
  opportunityId?: string;
  ideaId?: string;
  projectPackageId?: string;
  reviewId?: string;
  knowledgeBaseRef?: string;
  linkedKnowledgeIds?: string[];
  summary: string;
  title?: string;
  description?: string;
  ontologyRefs: string[];
  sourceRefs: string[];
  taskId?: string;
  certaintyBasis?: string;
  priority?: 'high' | 'medium' | 'low';
  reviewUrl?: string;
  expiresAt?: string;
  proposedChanges?: Array<{
    operation: 'create_concept' | 'update_concept' | 'merge_concepts' | 'deprecate_concept';
    conceptId?: string;
    conceptTitle: string;
    rationale: string;
  }>;
  permissionScope?: string;
  sensitivity?: CognitiveOsSensitivity;
  occurredAt: string;
}

export const knowledgePlatformRequestEnvelopeExample = {
  schemaVersion: 'knowledge-platform.request.v1',
  tenantId: 'tenant-acme',
  workspaceId: 'ws-1',
  operation: 'syncKnowledgeIntake',
  actor: 'review-owner',
  serviceAccount: 'svc-cognitive-os-knowledge',
  purpose: '同步复盘知识包到知识平台 intake',
  permissionScope: 'channel:channel-sales',
  sensitivity: 'internal',
  idempotencyKey: 'knowledge-sync:tenant-acme:ws-1:review:idea-roi',
  occurredAt: '2026-05-25T11:00:00.000Z',
  payload: {
    channelId: 'channel-sales',
    interactionRecordRef: 'knowledge-interaction-sync-review-idea-roi',
    evidencePackageRefs: ['project-package:pip-idea-roi', 'review:review-idea-roi'],
    sourceRefs: ['review:idea-roi'],
    ontologyRefs: ['ontology:roi-proof'],
    summary: 'ROI 证据助手复盘产生了可复用验证模式。',
  },
} satisfies KnowledgePlatformRequestEnvelope<KnowledgeIntakeSyncRequest>;

export const knowledgePlatformCallbackV2Example = {
  schemaVersion: 'knowledge-platform.callback.v2',
  id: 'callback-ontology-conflict-budget-approval',
  tenantId: 'tenant-acme',
  workspaceId: 'ws-1',
  kind: 'ontologyConflictDetected',
  channelId: 'channel-sales',
  opportunityId: 'opp-budget-roi',
  projectPackageId: 'pip-idea-roi',
  knowledgeBaseRef: 'knowledge-budget-approval',
  linkedKnowledgeIds: ['knowledge-budget-approval'],
  summary: '知识平台发现预算委员会定义与当前 ROI 证明材料存在冲突。',
  ontologyRefs: ['ontology:budget-approval'],
  sourceRefs: ['opportunity:opp-budget-roi'],
  permissionScope: 'channel:channel-sales',
  sensitivity: 'internal',
  occurredAt: '2026-05-25T11:05:00.000Z',
} satisfies KnowledgePlatformCallback;

export const ontologyChangeTaskCreatedCallbackExample = {
  schemaVersion: 'knowledge-platform.callback.v2',
  id: 'callback-ontology-task-pr-123',
  tenantId: 'tenant-acme',
  workspaceId: 'ws-1',
  kind: 'ontologyChangeTaskCreated',
  channelId: 'channel-sales',
  taskId: 'ontology-task-pr-123',
  title: '预算审批概念需要补充 ROI 证据链语义',
  description: '上线需求与代码变更显示预算审批节点需要更明确地区分 ROI 证明材料和价格异议。',
  summary: '预算审批概念需要补充 ROI 证据链语义',
  ontologyRefs: ['ontology:budget-approval', 'ontology:roi-proof'],
  sourceRefs: ['github:pull_request:123', 'jira:issue:ROI-42'],
  certaintyBasis: 'code_merged: PR#123',
  priority: 'high',
  reviewUrl: 'https://ontocore.example.com/tasks/ontology-task-pr-123',
  proposedChanges: [
    {
      conceptTitle: 'ROI 证据链',
      operation: 'update_concept',
      rationale: '把上线后已确认的证据链结构沉淀回本体。',
    },
  ],
  permissionScope: 'channel:channel-sales',
  sensitivity: 'internal',
  occurredAt: '2026-06-18T10:10:00.000Z',
} satisfies KnowledgePlatformCallback;

export const knowledgeInteractionRecordV2Example = {
  id: 'knowledge-interaction-sync-review-idea-roi',
  tenantId: 'tenant-acme',
  workspaceId: 'ws-1',
  direction: 'outbound_sync',
  operation: 'syncKnowledgeIntake',
  sourceObjectType: 'review',
  sourceObjectId: 'review-idea-roi',
  channelId: 'channel-sales',
  ideaId: 'idea-roi',
  projectPackageId: 'pip-idea-roi',
  reviewId: 'review-idea-roi',
  permissionScope: 'channel:channel-sales',
  sensitivity: 'internal',
  requestedBy: 'review-owner',
  serviceAccount: 'svc-cognitive-os-knowledge',
  status: 'succeeded',
  linkedKnowledgeIds: ['knowledge:roi-pattern'],
  ontologyRefs: ['ontology:roi-proof'],
  sourceRefs: ['review:idea-roi'],
  createdAt: '2026-05-25T11:00:00.000Z',
  completedAt: '2026-05-25T11:01:00.000Z',
} satisfies KnowledgeInteractionRecordV2;

export interface KnowledgePlatformCallbackResult {
  interactionRecord: KnowledgeInteractionRecord;
  signals: Signal[];
  blockers: string[];
  recommendedActions: SignalRecommendedAction[];
  snapshotPatch: Partial<CognitiveOsSnapshot>;
}

const compactId = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

const unique = (values: string[]) => [...new Set(values.filter((value) => value.length > 0))];

export const toKnowledgeCallbackInteractionId = (callbackId: string) => `knowledge-interaction-${compactId(callbackId)}`;

export const toKnowledgeCallbackSignalId = (callbackId: string) => `signal-knowledge-callback-${compactId(callbackId)}`;

const ontologyDictionary: Array<{ pattern: RegExp; ref: string }> = [
  { pattern: /预算|审批|委员会/, ref: 'ontology:budget-approval' },
  { pattern: /ROI|roi|价值证明/, ref: 'ontology:roi-proof' },
  { pattern: /流失|客户反馈|使用场景/, ref: 'ontology:customer-insight' },
  { pattern: /复盘|实验|指标/, ref: 'ontology:learning-loop' },
];

const inferOntologyRefs = (texts: string[]) =>
  unique(
    texts.flatMap((text) =>
      ontologyDictionary.filter((entry) => entry.pattern.test(text)).map((entry) => entry.ref),
    ),
  );

const buildInteractionRecord = ({
  channelId,
  createdAt,
  direction,
  id,
  knowledgeBaseRef,
  ontologyRefs,
  opportunityId,
  sourceRefs,
  status,
  summary,
}: {
  id: string;
  direction: KnowledgeInteractionRecord['direction'];
  status: KnowledgeInteractionStatus;
  summary: string;
  channelId?: string;
  opportunityId?: string;
  knowledgeBaseRef?: string;
  ontologyRefs: string[];
  sourceRefs: string[];
  createdAt: string;
}): KnowledgeInteractionRecord => ({
  id,
  direction,
  status,
  summary,
  channelId,
  opportunityId,
  knowledgeBaseRef,
  ontologyRefs,
  sourceRefs,
  createdAt,
  updatedAt: createdAt,
});

export function buildKnowledgePlatformRequestEnvelope<T>({
  actor,
  idempotencyKey,
  occurredAt,
  operation,
  payload,
  permissionScope,
  purpose,
  sensitivity,
  serviceAccount,
  tenantId,
  workspaceId,
}: Omit<KnowledgePlatformRequestEnvelope<T>, 'schemaVersion'>): KnowledgePlatformRequestEnvelope<T> {
  return {
    schemaVersion: 'knowledge-platform.request.v1',
    actor,
    idempotencyKey,
    occurredAt,
    operation,
    payload,
    permissionScope,
    purpose,
    sensitivity,
    serviceAccount,
    tenantId,
    workspaceId,
  };
}

const legacyDirectionByV2: Record<KnowledgeInteractionRecordV2['direction'], KnowledgeInteractionRecord['direction']> = {
  inbound_callback: 'knowledge_to_cognitive_os',
  outbound_query: 'cognitive_os_to_knowledge',
  outbound_sync: 'cognitive_os_to_knowledge',
};

const legacyStatusByV2 = (status: KnowledgeInteractionRecordV2['status']): KnowledgeInteractionStatus => {
  if (status === 'succeeded') {
    return 'synced';
  }

  if (status === 'queued' || status === 'running' || status === 'blocked') {
    return 'proposed';
  }

  return status;
};

export function mapKnowledgeInteractionRecordV2ToLegacy(
  record: KnowledgeInteractionRecordV2,
): KnowledgeInteractionRecord {
  return {
    id: record.id,
    direction: legacyDirectionByV2[record.direction],
    status: legacyStatusByV2(record.status),
    summary: `${record.operation} · ${record.sourceObjectType}:${record.sourceObjectId}`,
    channelId: record.channelId,
    opportunityId: record.sourceObjectType === 'signal' ? record.sourceObjectId : undefined,
    knowledgeBaseRef: record.linkedKnowledgeIds[0],
    ontologyRefs: record.ontologyRefs,
    sourceRefs: record.sourceRefs,
    createdAt: record.createdAt,
    updatedAt: record.completedAt ?? record.createdAt,
  };
}

export function createMockKnowledgePlatformClient(
  snapshot: CognitiveOsSnapshot,
  options: { now?: () => string } = {},
): KnowledgePlatformClient {
  const now = options.now ?? (() => new Date(0).toISOString());

  return {
    searchKnowledgeContext: async ({ channelId, ontologyRefs = [], query }) => {
      const queryTerms = [query, ...ontologyRefs].join(' ');
      const ideaHits = snapshot.ideas
        .filter((idea) => (channelId ? idea.sourceChannelId === channelId : true))
        .filter((idea) => queryTerms.includes(idea.title) || idea.title.includes(query) || idea.summary.includes(query))
        .map((idea) => ({
          id: `knowledge-context-${idea.id}`,
          title: idea.title,
          summary: idea.summary,
          sourceRefs: [`idea:${idea.id}`],
          ontologyRefs: idea.knowledgeLinks,
          confidence: 0.84,
        }));
      const candidateHits = snapshot.knowledgeCandidates
        .filter((candidate) => (channelId ? candidate.sourceChannelId === channelId : true))
        .map((candidate) => ({
          id: `knowledge-context-${candidate.id}`,
          title: candidate.title,
          summary: candidate.summary,
          sourceRefs: [`knowledge-candidate:${candidate.id}`],
          ontologyRefs: candidate.evidenceIds,
          confidence: candidate.confidence,
        }));

      return {
        contexts: [...ideaHits, ...candidateHits].slice(0, 5),
      };
    },

    resolveOntologyRefs: async ({ texts }) => ({
      ontologyRefs: inferOntologyRefs(texts),
      unresolvedTerms: texts.filter((text) => inferOntologyRefs([text]).length === 0),
    }),

    detectKnowledgeGaps: async ({ idea }) => ({
      gaps: idea
        ? [
            {
              id: `knowledge-gap-${idea.id}`,
              title: `${idea.title} 知识缺口`,
              summary: `${idea.title} 仍需要补齐行业样本、反例和执行边界。`,
              ontologyRefs: unique([...idea.knowledgeLinks, ...inferOntologyRefs([idea.title, idea.summary])]),
              recommendedAction: 'ask_ai_research',
            },
          ]
        : [],
    }),

    recommendReusablePatterns: async ({ idea, ontologyRefs = [] }) => ({
      patterns: [
        {
          id: `pattern-${compactId(idea?.id ?? (ontologyRefs.join('-') || 'generic'))}`,
          title: idea?.title.includes('ROI') ? 'ROI 证明材料复用模式' : '跨频道验证材料复用模式',
          summary: '将频道讨论中的证据、反证和本体引用打包为可复用论证模板。',
          ontologyRefs: unique([...(idea?.knowledgeLinks ?? []), ...ontologyRefs]),
          confidence: 0.78,
          sourceRefs: idea ? [`idea:${idea.id}`] : [],
        },
      ],
    }),

    syncKnowledgeIntake: async ({ channelId, ontologyRefs = [], opportunityId, sourceRefs, summary }) => ({
      record: buildInteractionRecord({
        id: `knowledge-interaction-sync-${compactId(sourceRefs.join('-') || now())}`,
        direction: 'cognitive_os_to_knowledge',
        status: 'synced',
        summary: summary ?? 'Cognitive OS 已同步知识素材到知识管理系统。',
        channelId,
        opportunityId,
        ontologyRefs,
        sourceRefs,
        createdAt: now(),
      }),
    }),
  };
}

const callbackSignalShape: Record<
  KnowledgePlatformCallbackKind,
  {
    recommendedAction: SignalRecommendedAction;
    signalType: SignalType;
  }
> = {
  knowledgeGapConfirmed: {
    recommendedAction: 'ask_ai_research',
    signalType: 'knowledge_gap',
  },
  knowledgeUpdated: {
    recommendedAction: 'observe',
    signalType: 'market_change',
  },
  intakeAccepted: {
    recommendedAction: 'observe',
    signalType: 'reuse_pattern',
  },
  intakeRejected: {
    recommendedAction: 'request_human_review',
    signalType: 'risk',
  },
  ontologyConflictDetected: {
    recommendedAction: 'request_human_review',
    signalType: 'risk',
  },
  ontologyRefUpdated: {
    recommendedAction: 'request_human_review',
    signalType: 'risk',
  },
  ontologyChangeTaskCreated: {
    recommendedAction: 'request_human_review',
    signalType: 'risk',
  },
  patternRecommended: {
    recommendedAction: 'promote_opportunity',
    signalType: 'reuse_pattern',
  },
  similarCaseFound: {
    recommendedAction: 'promote_opportunity',
    signalType: 'reuse_pattern',
  },
};

export function handleKnowledgePlatformCallback(
  callback: KnowledgePlatformCallback,
  snapshot: CognitiveOsSnapshot,
): KnowledgePlatformCallbackResult {
  const shape = callbackSignalShape[callback.kind];
  const blockers =
    callback.kind === 'ontologyConflictDetected' || callback.kind === 'ontologyChangeTaskCreated'
      ? [callback.summary]
      : [];
  const sourceChannelId = callback.channelId ?? snapshot.channels[0]?.id;
  const signal: Signal = {
    id: toKnowledgeCallbackSignalId(callback.id),
    title: callback.summary,
    summary: callback.summary,
    signalType: shape.signalType,
    sourceRef: {
      type: 'knowledge_callback',
      id: callback.id,
      label: callback.kind,
      occurredAt: callback.occurredAt,
    },
    channelIds: sourceChannelId ? [sourceChannelId] : [],
    evidenceRefs: callback.sourceRefs,
    ontologyRefs: callback.ontologyRefs,
    confidence: callback.kind === 'ontologyConflictDetected' ? 0.86 : 0.78,
    heat: callback.kind === 'ontologyConflictDetected' ? 0.82 : 0.74,
    status: 'new',
    recommendedAction: shape.recommendedAction,
    sensitivity: 'internal',
    permission: {
      visibility: 'channel_members',
      sourceChannelId,
      requiresSourceChannelAdminConfirmation: true,
      requiresTargetChannelAdminConfirmation: true,
    },
    tags: [callback.kind],
    relatedIdeaIds: callback.sourceRefs
      .filter((ref) => ref.startsWith('idea:'))
      .map((ref) => ref.replace(/^idea:/, '')),
    createdAt: callback.occurredAt,
    updatedAt: callback.occurredAt,
  };

  return {
    interactionRecord: buildInteractionRecord({
      id: toKnowledgeCallbackInteractionId(callback.id),
      direction: 'knowledge_to_cognitive_os',
      status: 'received',
      summary: callback.summary,
      channelId: callback.channelId,
      opportunityId: callback.opportunityId,
      knowledgeBaseRef: callback.knowledgeBaseRef,
      ontologyRefs: callback.ontologyRefs,
      sourceRefs: callback.sourceRefs,
      createdAt: callback.occurredAt,
    }),
    signals: [signal],
    blockers,
    recommendedActions: blockers.length > 0 ? [shape.recommendedAction] : [],
    snapshotPatch: {},
  };
}
