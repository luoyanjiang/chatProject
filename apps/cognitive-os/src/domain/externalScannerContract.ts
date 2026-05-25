import type {
  ExternalInformationSource,
  ExternalScannerResultPacket,
  ExternalScannerResultPacketV2,
  ExternalScannerRiskFlag,
  ExternalScannerSourcePolicyGate,
} from './types';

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
