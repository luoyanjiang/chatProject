import type {
  ExternalInformationSource,
  ExternalScannerResultPacket,
  ExternalScannerResultPacketV2,
  ExternalScannerRiskFlag,
  ExternalScannerSourcePolicyGate,
} from './types';

const sourcePolicyGateValues = ['approved', 'requires_legal_review', 'blocked'] as const;
const legalBasisValues = ['authorized_source', 'official_api', 'rss', 'public_low_risk', 'manual_upload'] as const;
const robotsStatusValues = ['allowed', 'disallowed', 'unknown', 'not_applicable'] as const;
const contentLicenseValues = ['open', 'unknown', 'restricted', 'internal'] as const;
const riskFlagValues = [
  'personal_data',
  'copyright',
  'anti_crawl',
  'login_required',
  'paid_content',
  'competitive_sensitive',
] as const;

export const externalScannerResultPacketV2JsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://cognitive-os.local/contracts/external-scanner-result-v2.schema.json',
  title: 'External Scanner Result Packet V2',
  type: 'object',
  additionalProperties: false,
  required: [
    'schemaVersion',
    'tenantId',
    'workspaceId',
    'externalRunId',
    'sourceId',
    'channelId',
    'status',
    'fetchedAt',
    'idempotencyKey',
    'sourcePolicy',
    'legalBasis',
    'robotsStatus',
    'contentLicense',
    'dedupeHashes',
    'signals',
    'digest',
    'rawContentRefs',
    'riskFlags',
  ],
  properties: {
    schemaVersion: { const: 'external-scanner.result.v2' },
    tenantId: { type: 'string', minLength: 1 },
    workspaceId: { type: 'string', minLength: 1 },
    jobId: { type: 'string', minLength: 1 },
    externalRunId: { type: 'string', minLength: 1 },
    sourceId: { type: 'string', minLength: 1 },
    channelId: { type: 'string', minLength: 1 },
    status: { type: 'string', enum: ['succeeded', 'failed', 'blocked'] },
    fetchedAt: { type: 'string', format: 'date-time' },
    idempotencyKey: { type: 'string', minLength: 1 },
    sourcePolicy: {
      type: 'object',
      additionalProperties: false,
      required: ['gate', 'reason'],
      properties: {
        gate: { type: 'string', enum: sourcePolicyGateValues },
        reason: { type: 'string', minLength: 1 },
        reviewedBy: { type: 'string', minLength: 1 },
      },
    },
    legalBasis: { type: 'string', enum: legalBasisValues },
    robotsStatus: { type: 'string', enum: robotsStatusValues },
    contentLicense: { type: 'string', enum: contentLicenseValues },
    dedupeHashes: {
      type: 'array',
      items: { type: 'string', minLength: 1 },
    },
    signals: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'sourceId', 'channelId', 'title', 'summary', 'url', 'publishedAt', 'confidence', 'tags'],
        properties: {
          id: { type: 'string', minLength: 1 },
          sourceId: { type: 'string', minLength: 1 },
          channelId: { type: 'string', minLength: 1 },
          title: { type: 'string', minLength: 1 },
          summary: { type: 'string', minLength: 1 },
          url: { type: 'string', minLength: 1 },
          publishedAt: { type: 'string', format: 'date-time' },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          tags: {
            type: 'array',
            items: { type: 'string' },
          },
          candidateIdeaTitle: { type: 'string' },
        },
      },
    },
    digest: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'summary', 'keyChanges', 'candidateIdeas'],
      properties: {
        title: { type: 'string', minLength: 1 },
        summary: { type: 'string', minLength: 1 },
        keyChanges: {
          type: 'array',
          items: { type: 'string' },
        },
        candidateIdeas: {
          type: 'array',
          items: { type: 'string' },
        },
      },
    },
    rawContentRefs: {
      type: 'array',
      items: { type: 'string', minLength: 1 },
    },
    riskFlags: {
      type: 'array',
      items: { type: 'string', enum: riskFlagValues },
    },
    errorMessage: { type: 'string' },
  },
} as const;

export const externalScannerResultPacketV2Example = {
  schemaVersion: 'external-scanner.result.v2',
  tenantId: 'tenant-acme',
  workspaceId: 'ws-1',
  jobId: 'external-scan-job-source-market-report',
  externalRunId: 'scanner-run-source-market-report-2026-05-25',
  sourceId: 'source-market-report',
  channelId: 'channel-sales',
  status: 'succeeded',
  fetchedAt: '2026-05-25T10:00:00.000Z',
  idempotencyKey: 'external-scan-result:tenant-acme:ws-1:source-market-report:2026-05-25',
  sourcePolicy: {
    gate: 'approved',
    reason: '信息源符合授权、robots、许可和风险策略。',
  },
  legalBasis: 'official_api',
  robotsStatus: 'allowed',
  contentLicense: 'open',
  dedupeHashes: ['sha256:market-report-cleaned-body'],
  digest: {
    title: '市场变化摘要',
    summary: '公开报告显示预算审批口径变化，ROI 证据要求变高。',
    keyChanges: ['预算审批更强调 ROI 证据'],
    candidateIdeas: ['ROI 证据助手'],
  },
  riskFlags: [],
  rawContentRefs: ['s3://scanner/raw/source-market-report/2026-05-25/report.json'],
  signals: [
    {
      id: 'signal-market-report-roi-2026-05-25',
      sourceId: 'source-market-report',
      channelId: 'channel-sales',
      title: '预算审批变化',
      summary: '预算审批更强调 ROI 证据。',
      url: 'https://example.com/report#roi',
      publishedAt: '2026-05-25T10:00:00.000Z',
      confidence: 0.86,
      tags: ['预算审批'],
      candidateIdeaTitle: 'ROI 证据助手',
    },
  ],
} satisfies ExternalScannerResultPacketV2;

export interface ExternalScannerSourcePolicyDecision {
  gate: ExternalScannerSourcePolicyGate;
  reason: string;
}

export type ExternalScannerPreflightAllowedOperation = 'scan' | 'metadata_only';

export interface ExternalScannerSourcePreflightDecision {
  schemaVersion: 'external-scanner.source-preflight.v1';
  id: string;
  tenantId: string;
  workspaceId: string;
  sourceId: string;
  channelId: string;
  sourceUrl: string;
  evaluatedAt: string;
  gate: ExternalScannerSourcePolicyGate;
  reason: string;
  legalBasis: ExternalScannerResultPacketV2['legalBasis'];
  robotsStatus: ExternalScannerResultPacketV2['robotsStatus'];
  contentLicense: ExternalScannerResultPacketV2['contentLicense'];
  riskFlags: ExternalScannerRiskFlag[];
  permissionScope: string;
  allowedOperations: ExternalScannerPreflightAllowedOperation[];
  idempotencyKey: string;
}

export interface ExternalScannerBlockedSourceAudit {
  schemaVersion: 'external-scanner.blocked-source-audit.v1';
  id: string;
  tenantId: string;
  workspaceId: string;
  sourceId: string;
  channelId: string;
  action: 'external_scanner.source_blocked';
  actor: string;
  decisionId: string;
  reason: string;
  riskFlags: ExternalScannerRiskFlag[];
  permissionScope: string;
  createdAt: string;
  idempotencyKey: string;
}

const legalReviewRiskFlags = new Set<ExternalScannerRiskFlag>(['personal_data', 'competitive_sensitive']);
const blockedRiskFlags = new Set<ExternalScannerRiskFlag>([
  'anti_crawl',
  'copyright',
  'login_required',
  'paid_content',
]);

const hasAny = <T>(items: T[] = [], candidates: Set<T>) => items.some((item) => candidates.has(item));

const compactDate = (value: string) => value.slice(0, 10);

const compactId = (value: string) => value.replace(/[^a-zA-Z0-9_-]/g, '-');

const defaultLegalBasis = (source: ExternalInformationSource): ExternalScannerResultPacketV2['legalBasis'] => {
  if (source.type === 'rss') {
    return 'rss';
  }

  if (source.type === 'manual') {
    return 'manual_upload';
  }

  return source.trustLevel === 'verified' ? 'authorized_source' : 'public_low_risk';
};

const defaultRobotsStatus = (source: ExternalInformationSource): ExternalScannerResultPacketV2['robotsStatus'] =>
  source.type === 'newsletter' || source.type === 'manual' || source.type === 'rss' ? 'not_applicable' : 'allowed';

const defaultContentLicense = (source: ExternalInformationSource): ExternalScannerResultPacketV2['contentLicense'] =>
  source.trustLevel === 'verified' ? 'open' : 'unknown';

const allowedOperationsByGate: Record<
  ExternalScannerSourcePolicyGate,
  ExternalScannerPreflightAllowedOperation[]
> = {
  approved: ['scan'],
  blocked: [],
  requires_legal_review: ['metadata_only'],
};

export function evaluateExternalScannerSourcePolicy(source: ExternalInformationSource): ExternalScannerSourcePolicyDecision {
  const riskFlags = source.riskFlags ?? [];

  if (
    source.sourcePolicyGate === 'blocked' ||
    source.robotsStatus === 'disallowed' ||
    source.contentLicense === 'restricted' ||
    hasAny(riskFlags, blockedRiskFlags)
  ) {
    return {
      gate: 'blocked',
      reason: source.sourcePolicyReason ?? '信息源触发禁止抓取条件。',
    };
  }

  if (
    source.sourcePolicyGate === 'requires_legal_review' ||
    source.robotsStatus === 'unknown' ||
    source.contentLicense === 'unknown' ||
    hasAny(riskFlags, legalReviewRiskFlags)
  ) {
    return {
      gate: 'requires_legal_review',
      reason: source.sourcePolicyReason ?? '信息源包含个人信息或竞争敏感风险，需要法务/合规复核。',
    };
  }

  return {
    gate: 'approved',
    reason: source.sourcePolicyReason ?? '信息源符合授权、robots、许可和风险策略。',
  };
}

export function buildExternalScannerSourcePreflightDecision({
  evaluatedAt,
  source,
  tenantId,
  workspaceId,
}: {
  evaluatedAt: string;
  source: ExternalInformationSource;
  tenantId: string;
  workspaceId: string;
}): ExternalScannerSourcePreflightDecision {
  const policy = evaluateExternalScannerSourcePolicy(source);

  return {
    schemaVersion: 'external-scanner.source-preflight.v1',
    id: `external-scanner-preflight-${compactId(source.id)}-${compactId(evaluatedAt)}`,
    tenantId,
    workspaceId,
    sourceId: source.id,
    channelId: source.channelId,
    sourceUrl: source.url,
    evaluatedAt,
    gate: policy.gate,
    reason: policy.reason,
    legalBasis: source.legalBasis ?? defaultLegalBasis(source),
    robotsStatus: source.robotsStatus ?? defaultRobotsStatus(source),
    contentLicense: source.contentLicense ?? defaultContentLicense(source),
    riskFlags: source.riskFlags ?? [],
    permissionScope: `channel:${source.channelId}`,
    allowedOperations: allowedOperationsByGate[policy.gate],
    idempotencyKey: `external-scanner-preflight:${tenantId}:${workspaceId}:${source.id}:${compactDate(evaluatedAt)}`,
  };
}

export function buildExternalScannerBlockedSourceAudit({
  actor,
  createdAt,
  decision,
}: {
  actor: string;
  createdAt: string;
  decision: ExternalScannerSourcePreflightDecision;
}): ExternalScannerBlockedSourceAudit {
  return {
    schemaVersion: 'external-scanner.blocked-source-audit.v1',
    id: `external-scanner-blocked-source-${compactId(decision.sourceId)}-${compactId(createdAt)}`,
    tenantId: decision.tenantId,
    workspaceId: decision.workspaceId,
    sourceId: decision.sourceId,
    channelId: decision.channelId,
    action: 'external_scanner.source_blocked',
    actor,
    decisionId: decision.id,
    reason: decision.reason,
    riskFlags: decision.riskFlags,
    permissionScope: decision.permissionScope,
    createdAt,
    idempotencyKey: `external-scanner-blocked-source:${decision.tenantId}:${decision.workspaceId}:${decision.sourceId}:${compactDate(createdAt)}`,
  };
}

export const externalScannerSourcePreflightExample = {
  schemaVersion: 'external-scanner.source-preflight.v1',
  id: 'external-scanner-preflight-source-market-report-2026-05-25T10-00-00-000Z',
  tenantId: 'tenant-acme',
  workspaceId: 'ws-1',
  sourceId: 'source-market-report',
  channelId: 'channel-sales',
  sourceUrl: 'https://example.com/report',
  evaluatedAt: '2026-05-25T10:00:00.000Z',
  gate: 'approved',
  reason: '信息源符合授权、robots、许可和风险策略。',
  legalBasis: 'official_api',
  robotsStatus: 'allowed',
  contentLicense: 'open',
  riskFlags: [],
  permissionScope: 'channel:channel-sales',
  allowedOperations: ['scan'],
  idempotencyKey: 'external-scanner-preflight:tenant-acme:ws-1:source-market-report:2026-05-25',
} satisfies ExternalScannerSourcePreflightDecision;

export const externalScannerBlockedSourceAuditExample = {
  schemaVersion: 'external-scanner.blocked-source-audit.v1',
  id: 'external-scanner-blocked-source-source-paid-report-2026-05-25T10-00-01-000Z',
  tenantId: 'tenant-acme',
  workspaceId: 'ws-1',
  sourceId: 'source-paid-report',
  channelId: 'channel-sales',
  action: 'external_scanner.source_blocked',
  actor: 'external-scanner-service',
  decisionId: 'external-scanner-preflight-source-paid-report-2026-05-25T10-00-00-000Z',
  reason: 'robots disallowed and paid content',
  riskFlags: ['paid_content'],
  permissionScope: 'channel:channel-sales',
  createdAt: '2026-05-25T10:00:01.000Z',
  idempotencyKey: 'external-scanner-blocked-source:tenant-acme:ws-1:source-paid-report:2026-05-25',
} satisfies ExternalScannerBlockedSourceAudit;

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

export function isExternalScannerResultPacketV2(value: unknown): value is ExternalScannerResultPacketV2 {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const packet = value as Partial<ExternalScannerResultPacketV2>;

  return (
    packet.schemaVersion === 'external-scanner.result.v2' &&
    typeof packet.tenantId === 'string' &&
    typeof packet.workspaceId === 'string' &&
    typeof packet.externalRunId === 'string' &&
    typeof packet.sourceId === 'string' &&
    typeof packet.channelId === 'string' &&
    (packet.status === 'succeeded' || packet.status === 'failed' || packet.status === 'blocked') &&
    typeof packet.fetchedAt === 'string' &&
    typeof packet.idempotencyKey === 'string' &&
    !!packet.sourcePolicy &&
    typeof packet.sourcePolicy.reason === 'string' &&
    (packet.sourcePolicy.gate === 'approved' ||
      packet.sourcePolicy.gate === 'requires_legal_review' ||
      packet.sourcePolicy.gate === 'blocked') &&
    Array.isArray(packet.signals) &&
    isStringArray(packet.rawContentRefs) &&
    isStringArray(packet.dedupeHashes) &&
    Array.isArray(packet.riskFlags) &&
    !!packet.digest &&
    typeof packet.digest.title === 'string' &&
    typeof packet.digest.summary === 'string' &&
    isStringArray(packet.digest.keyChanges) &&
    isStringArray(packet.digest.candidateIdeas)
  );
}

export function downgradeExternalScannerResultPacketV2(
  packet: ExternalScannerResultPacketV2,
): ExternalScannerResultPacket {
  return {
    externalRunId: packet.externalRunId,
    sourceId: packet.sourceId,
    channelId: packet.channelId,
    status: packet.status === 'succeeded' ? 'succeeded' : 'failed',
    fetchedAt: packet.fetchedAt,
    idempotencyKey: packet.idempotencyKey,
    signals: packet.sourcePolicy.gate === 'approved' ? packet.signals : [],
    rawContentRefs: packet.rawContentRefs,
    errorMessage:
      packet.errorMessage ??
      (packet.sourcePolicy.gate === 'approved' ? undefined : `External scanner policy ${packet.sourcePolicy.gate}: ${packet.sourcePolicy.reason}`),
  };
}
