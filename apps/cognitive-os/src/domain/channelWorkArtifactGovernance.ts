import type { AuditEvent, ChannelCanvasBlock, ChannelListItem } from './types';

export type ChannelWorkArtifactGovernanceHook = 'discovery' | 'dlp';
export type ChannelWorkArtifactGovernanceSeverity = 'info' | 'restricted' | 'review';
export type ChannelWorkArtifactGovernanceRecommendedAction =
  | 'preserve_evidence'
  | 'restrict_export'
  | 'review_before_share';
export type ChannelWorkArtifactGovernanceArtifactType = 'canvas_block' | 'list_item';
export type ChannelWorkArtifactGovernanceRetentionCategory = 'evidence' | 'regulated' | 'standard';
export type ChannelWorkArtifactGovernanceExportEligibility = 'blocked' | 'eligible' | 'review_required';

export interface ChannelWorkArtifactGovernanceFinding {
  artifactId: string;
  artifactType: ChannelWorkArtifactGovernanceArtifactType;
  channelId: string;
  evidencePreview: string;
  hook: ChannelWorkArtifactGovernanceHook;
  id: string;
  label: string;
  legalHoldRecommended: boolean;
  policyId: string;
  recommendedAction: ChannelWorkArtifactGovernanceRecommendedAction;
  retentionCategory: ChannelWorkArtifactGovernanceRetentionCategory;
  severity: ChannelWorkArtifactGovernanceSeverity;
  exportEligibility: ChannelWorkArtifactGovernanceExportEligibility;
  sourceRefs: string[];
}

export interface ChannelWorkArtifactGovernanceDiscoveryInput {
  actorId: string;
  actorName?: string;
  canvasBlocks: ChannelCanvasBlock[];
  listItems: ChannelListItem[];
  now: string;
}

export interface ChannelWorkArtifactGovernanceDiscoveryResult {
  auditEvents: AuditEvent[];
  findings: ChannelWorkArtifactGovernanceFinding[];
}

interface ChannelWorkArtifactGovernanceCandidate {
  artifactId: string;
  artifactRef: string;
  artifactType: ChannelWorkArtifactGovernanceArtifactType;
  channelId: string;
  sourceRefs: string[];
  targetType: 'ChannelCanvasBlock' | 'ChannelListItem';
  text: string;
}

interface ChannelWorkArtifactGovernancePolicy {
  hook: ChannelWorkArtifactGovernanceHook;
  label: string;
  matches: (candidate: ChannelWorkArtifactGovernanceCandidate) => boolean;
  policyId: string;
  legalHoldRecommended: boolean;
  recommendedAction: ChannelWorkArtifactGovernanceRecommendedAction;
  retentionCategory: ChannelWorkArtifactGovernanceRetentionCategory;
  severity: ChannelWorkArtifactGovernanceSeverity;
  exportEligibility: ChannelWorkArtifactGovernanceExportEligibility;
}

const uniqueStrings = (values: string[]) => Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));

const credentialPattern =
  /(secret:\/\/\S+|api[\s_-]*key|access\s+token|bearer\s+token|private\s+key|密钥|令牌|密码)/i;
const personalDataPattern = /(\b1[3-9]\d{9}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|身份证|手机号|联系电话|SSN|social security)/i;
const externalEvidencePattern = /(https?:\/\/\S+|external:|shared-post:)/i;

const governancePolicies: ChannelWorkArtifactGovernancePolicy[] = [
  {
    hook: 'dlp',
    label: '凭证或密钥线索',
    matches: (candidate) => credentialPattern.test(candidate.text),
    policyId: 'credential_secret_reference',
    legalHoldRecommended: true,
    recommendedAction: 'restrict_export',
    retentionCategory: 'regulated',
    severity: 'restricted',
    exportEligibility: 'blocked',
  },
  {
    hook: 'dlp',
    label: '个人联系信息线索',
    matches: (candidate) => personalDataPattern.test(candidate.text),
    policyId: 'personal_data_contact',
    legalHoldRecommended: false,
    recommendedAction: 'review_before_share',
    retentionCategory: 'regulated',
    severity: 'review',
    exportEligibility: 'review_required',
  },
  {
    hook: 'discovery',
    label: '外部证据引用',
    matches: (candidate) => externalEvidencePattern.test(candidate.text) || candidate.sourceRefs.some((ref) => externalEvidencePattern.test(ref)),
    policyId: 'external_evidence_reference',
    legalHoldRecommended: true,
    recommendedAction: 'preserve_evidence',
    retentionCategory: 'evidence',
    severity: 'info',
    exportEligibility: 'eligible',
  },
];

const normalizeText = (value: unknown) => {
  if (value === undefined || value === null) {
    return '';
  }

  return String(value).trim();
};

const redactEvidencePreview = (value: string) =>
  value
    .replace(/secret:\/\/\S+/gi, 'secret://[redacted]')
    .replace(/((?:api[\s_-]*key|access\s+token|bearer\s+token|private\s+key)\s*[:=]?\s*)\S+/gi, '$1[redacted]')
    .replace(/\b1[3-9]\d{9}\b/g, '[redacted-phone]')
    .slice(0, 180)
    .trim();

const canvasBlockCandidate = (block: ChannelCanvasBlock): ChannelWorkArtifactGovernanceCandidate => ({
  artifactId: block.id,
  artifactRef: `canvas-block:${block.id}`,
  artifactType: 'canvas_block',
  channelId: block.channelId,
  sourceRefs: block.sourceRefs,
  targetType: 'ChannelCanvasBlock',
  text: [block.title, block.body, ...block.sourceRefs].map(normalizeText).filter(Boolean).join('\n'),
});

const listItemCandidate = (item: ChannelListItem): ChannelWorkArtifactGovernanceCandidate => ({
  artifactId: item.id,
  artifactRef: `list-item:${item.id}`,
  artifactType: 'list_item',
  channelId: item.channelId,
  sourceRefs: item.sourceRefs,
  targetType: 'ChannelListItem',
  text: [
    item.title,
    ...Object.values(item.fieldValues).map(normalizeText),
    ...item.sourceRefs,
  ]
    .filter(Boolean)
    .join('\n'),
});

const findingId = (candidate: ChannelWorkArtifactGovernanceCandidate, policy: ChannelWorkArtifactGovernancePolicy) =>
  `governance-${policy.hook}-${policy.policyId}-${candidate.artifactType}-${candidate.artifactId}`;

const findingFromPolicy = (
  candidate: ChannelWorkArtifactGovernanceCandidate,
  policy: ChannelWorkArtifactGovernancePolicy,
): ChannelWorkArtifactGovernanceFinding => ({
  artifactId: candidate.artifactId,
  artifactType: candidate.artifactType,
  channelId: candidate.channelId,
  evidencePreview: redactEvidencePreview(candidate.text),
  hook: policy.hook,
  id: findingId(candidate, policy),
  label: policy.label,
  legalHoldRecommended: policy.legalHoldRecommended,
  policyId: policy.policyId,
  recommendedAction: policy.recommendedAction,
  retentionCategory: policy.retentionCategory,
  severity: policy.severity,
  exportEligibility: policy.exportEligibility,
  sourceRefs: uniqueStrings([...candidate.sourceRefs, candidate.artifactRef]),
});

const auditEventFromFinding = ({
  actor,
  candidate,
  finding,
  now,
}: {
  actor: string;
  candidate: ChannelWorkArtifactGovernanceCandidate;
  finding: ChannelWorkArtifactGovernanceFinding;
  now: string;
}): AuditEvent => ({
  action: 'channel_artifact.governance_discovery_recorded',
  actor,
  channelId: candidate.channelId,
  createdAt: now,
  id: `audit-${finding.id}`,
  metadata: {
    artifactType: finding.artifactType,
    evidencePreview: finding.evidencePreview,
    exportEligibility: finding.exportEligibility,
    findingId: finding.id,
    hook: finding.hook,
    legalHoldRecommended: finding.legalHoldRecommended,
    policyId: finding.policyId,
    recommendedAction: finding.recommendedAction,
    retentionCategory: finding.retentionCategory,
    severity: finding.severity,
  },
  permissionScope: [`channel:${candidate.channelId}`],
  sourceRefs: finding.sourceRefs,
  summary: `${finding.label}：${finding.evidencePreview || finding.artifactId}`,
  targetId: candidate.artifactId,
  targetType: candidate.targetType,
});

export function buildChannelWorkArtifactGovernanceDiscovery(
  input: ChannelWorkArtifactGovernanceDiscoveryInput,
): ChannelWorkArtifactGovernanceDiscoveryResult {
  const actor = input.actorName?.trim() || input.actorId;
  const candidates = [...input.canvasBlocks.map(canvasBlockCandidate), ...input.listItems.map(listItemCandidate)];
  const candidatesByFindingId = new Map<string, ChannelWorkArtifactGovernanceCandidate>();
  const findings: ChannelWorkArtifactGovernanceFinding[] = [];

  candidates.forEach((candidate) => {
    governancePolicies.forEach((policy) => {
      if (!policy.matches(candidate)) {
        return;
      }

      const finding = findingFromPolicy(candidate, policy);
      if (candidatesByFindingId.has(finding.id)) {
        return;
      }

      candidatesByFindingId.set(finding.id, candidate);
      findings.push(finding);
    });
  });

  return {
    auditEvents: findings.map((finding) =>
      auditEventFromFinding({
        actor,
        candidate: candidatesByFindingId.get(finding.id)!,
        finding,
        now: input.now,
      }),
    ),
    findings,
  };
}

export function summarizeChannelWorkArtifactGovernanceFindings(
  findings: ChannelWorkArtifactGovernanceFinding[],
) {
  return {
    byHook: {
      discovery: findings.filter((finding) => finding.hook === 'discovery').length,
      dlp: findings.filter((finding) => finding.hook === 'dlp').length,
    },
    bySeverity: {
      info: findings.filter((finding) => finding.severity === 'info').length,
      restricted: findings.filter((finding) => finding.severity === 'restricted').length,
      review: findings.filter((finding) => finding.severity === 'review').length,
    },
    byExportEligibility: {
      blocked: findings.filter((finding) => finding.exportEligibility === 'blocked').length,
      eligible: findings.filter((finding) => finding.exportEligibility === 'eligible').length,
      review_required: findings.filter((finding) => finding.exportEligibility === 'review_required').length,
    },
    byRecommendedAction: {
      preserve_evidence: findings.filter((finding) => finding.recommendedAction === 'preserve_evidence').length,
      restrict_export: findings.filter((finding) => finding.recommendedAction === 'restrict_export').length,
      review_before_share: findings.filter((finding) => finding.recommendedAction === 'review_before_share').length,
    },
    byRetentionCategory: {
      evidence: findings.filter((finding) => finding.retentionCategory === 'evidence').length,
      regulated: findings.filter((finding) => finding.retentionCategory === 'regulated').length,
      standard: findings.filter((finding) => finding.retentionCategory === 'standard').length,
    },
    legalHoldRecommendedCount: findings.filter((finding) => finding.legalHoldRecommended).length,
    total: findings.length,
  };
}
