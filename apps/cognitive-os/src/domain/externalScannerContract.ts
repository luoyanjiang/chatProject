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

const legalReviewRiskFlags = new Set<ExternalScannerRiskFlag>(['personal_data', 'competitive_sensitive']);
const blockedRiskFlags = new Set<ExternalScannerRiskFlag>([
  'anti_crawl',
  'copyright',
  'login_required',
  'paid_content',
]);

const hasAny = <T>(items: T[] = [], candidates: Set<T>) => items.some((item) => candidates.has(item));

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
