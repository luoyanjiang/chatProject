import type { HypothesisLedgerViewModel, IdeaDetailViewModel } from './ideaDetailView';
import type { ActionItem, IdeaRecord, IdeaResearchDossier, IdeaResearchRecommendation } from './types';

export type ValidationDossierStatus = 'draft' | 'ready_for_review' | 'confirmed' | 'rejected';
export type ExperimentCardStatus = 'proposed' | 'approved' | 'running' | 'completed' | 'rejected';
export type ValidationDossierSectionKey =
  | 'facts'
  | 'evidenceBackedClaims'
  | 'aiInferences'
  | 'openQuestions'
  | 'counterEvidence'
  | 'risks'
  | 'recommendation';

export interface ValidationDossierSectionSource {
  label: string;
  sourceRefs: string[];
}

export interface ExperimentCard {
  id: string;
  dossierId: string;
  title: string;
  hypothesisId?: string;
  method: string;
  successMetric: string;
  status: ExperimentCardStatus;
}

export interface ValidationDossier {
  id: string;
  ideaId: string;
  title: string;
  status: ValidationDossierStatus;
  facts: string[];
  evidenceBackedClaims: string[];
  aiInferences: string[];
  openQuestions: string[];
  counterEvidence: string[];
  risks: string[];
  sectionSources: Record<ValidationDossierSectionKey, ValidationDossierSectionSource[]>;
  recommendation: {
    decision: IdeaResearchRecommendation;
    rationale: string;
  };
  experimentCards: ExperimentCard[];
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface BuildValidationDossierInput {
  idea: IdeaRecord;
  ideaDetail: Pick<Partial<IdeaDetailViewModel>, 'hypothesisLedger' | 'maturity'> & {
    hypothesisLedger?: HypothesisLedgerViewModel;
  };
  researchDossier: IdeaResearchDossier;
  now?: string;
}

export interface ValidationDossierReviewResult {
  dossier: ValidationDossier;
  canAdvanceIdea: boolean;
  blocker?: string;
}

export function buildValidationExperimentAction({
  card,
  idea,
}: {
  card: ExperimentCard;
  idea: Pick<IdeaRecord, 'id' | 'sourceChannelId' | 'title'>;
}): ActionItem {
  const sourceRefs = [
    `idea:${idea.id}`,
    `validation-dossier:${card.dossierId}`,
    `validation-experiment:${card.id}`,
    ...(card.hypothesisId ? [`hypothesis:${card.hypothesisId}`] : []),
  ];

  return {
    id: `action-${card.id}`,
    origin: {
      channelId: idea.sourceChannelId,
      dossierId: card.dossierId,
      experimentId: card.id,
      hypothesisId: card.hypothesisId,
      ideaId: idea.id,
      label: `验证实验 · ${idea.title}`,
      sourceRefs,
      type: 'ValidationExperiment',
    },
    priority: 'P1',
    riskLevel: 'L1',
    status: 'Suggested',
    title: `运行验证实验：${card.title}`,
  };
}

const compactId = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);

const validationStatusByResearchStatus: Record<IdeaResearchDossier['status'], ValidationDossierStatus> = {
  completed: 'confirmed',
  ready_for_human_review: 'ready_for_review',
  rejected: 'rejected',
};

const uniqueStrings = (values: string[]) => Array.from(new Set(values.filter(Boolean)));
const prefixRef = (prefix: string, value: string) => (value.includes(':') ? value : `${prefix}:${value}`);

const makeSource = (label: string, sourceRefs: string[]): ValidationDossierSectionSource => ({
  label,
  sourceRefs: uniqueStrings(sourceRefs),
});

const uniqueSourcesByLabel = (sources: ValidationDossierSectionSource[]) => {
  const sourcesByLabel = new Map<string, ValidationDossierSectionSource>();

  for (const source of sources) {
    const existing = sourcesByLabel.get(source.label);
    sourcesByLabel.set(source.label, {
      label: source.label,
      sourceRefs: uniqueStrings([...(existing?.sourceRefs ?? []), ...source.sourceRefs]),
    });
  }

  return Array.from(sourcesByLabel.values());
};

const buildExperimentCards = ({
  dossierId,
  idea,
  hypothesisLedger,
  researchDossier,
}: {
  dossierId: string;
  idea: IdeaRecord;
  hypothesisLedger?: HypothesisLedgerViewModel;
  researchDossier: IdeaResearchDossier;
}): ExperimentCard[] => {
  const unresolvedHypotheses =
    hypothesisLedger?.hypotheses.filter((hypothesis) => ['draft', 'researching'].includes(hypothesis.status)) ?? [];
  const hypothesisCards = unresolvedHypotheses.map((hypothesis, index) => ({
    id: `experiment-${dossierId}-${index + 1}`,
    dossierId,
    title: `验证假设：${hypothesis.statement}`,
    hypothesisId: hypothesis.id,
    method: researchDossier.suggestedExperiments[index] ?? '设计小流量业务实验，观察关键转化指标变化。',
    successMetric: idea.successMetrics[index] ?? idea.successMetrics[0] ?? '验证通过率',
    status: 'proposed' as const,
  }));

  if (hypothesisCards.length > 0) {
    return hypothesisCards;
  }

  return researchDossier.suggestedExperiments.slice(0, 2).map((experiment, index) => ({
    id: `experiment-${dossierId}-${index + 1}`,
    dossierId,
    title: experiment,
    method: experiment,
    successMetric: idea.successMetrics[index] ?? idea.successMetrics[0] ?? '实验达成率',
    status: 'proposed',
  }));
};

export function buildValidationDossier({
  idea,
  ideaDetail,
  now = new Date(0).toISOString(),
  researchDossier,
}: BuildValidationDossierInput): ValidationDossier {
  const dossierId = `validation-dossier-${compactId(idea.id)}`;
  const supportedHypotheses =
    ideaDetail.hypothesisLedger?.hypotheses.filter((hypothesis) => ['supported', 'validated'].includes(hypothesis.status)) ??
    [];
  const unresolvedHypotheses =
    ideaDetail.hypothesisLedger?.hypotheses.filter((hypothesis) => ['draft', 'researching'].includes(hypothesis.status)) ??
    [];
  const counterEvidenceFromHypotheses =
    ideaDetail.hypothesisLedger?.hypotheses.flatMap((hypothesis) =>
      hypothesis.counterEvidenceRefs.filter((ref) => ref.startsWith('counter_evidence:')),
    ) ?? [];
  const structuredCounterEvidence = (idea.counterEvidence ?? []).map((counterEvidence) => counterEvidence.label);
  const facts = [
    `来源频道：${idea.sourceChannelId}`,
    `当前状态：${idea.status}`,
    ...idea.evidence.map((evidence) => evidence.label),
  ];
  const evidenceBackedClaims = [
    ...supportedHypotheses.map((hypothesis) => hypothesis.statement),
    ...researchDossier.keyFindings.slice(0, 2),
  ];
  const aiInferences = [
    researchDossier.feasibility.rationale,
    ...(ideaDetail.maturity ? [`成熟度 ${ideaDetail.maturity.overall}/100。`] : []),
  ];
  const counterEvidence = uniqueStrings([...structuredCounterEvidence, ...counterEvidenceFromHypotheses]);
  const recommendationRationale =
    unresolvedHypotheses.length > 0
      ? `仍有 ${unresolvedHypotheses.length} 个假设需要实验验证。`
      : researchDossier.feasibility.rationale;
  const sectionSources: ValidationDossier['sectionSources'] = {
    facts: [
      makeSource(`来源频道：${idea.sourceChannelId}`, [`channel:${idea.sourceChannelId}`]),
      makeSource(`当前状态：${idea.status}`, [`idea:${idea.id}`]),
      ...idea.evidence.map((evidence) =>
        makeSource(evidence.label, [`idea:${idea.id}`, `evidence:${evidence.id}`]),
      ),
    ],
    evidenceBackedClaims: [
      ...supportedHypotheses.map((hypothesis) =>
        makeSource(hypothesis.statement, [
          `hypothesis:${hypothesis.id}`,
          ...hypothesis.evidenceRefs.map((ref) => prefixRef('evidence', ref)),
          ...hypothesis.ontologyRefs.map((ref) => prefixRef('knowledge', ref)),
        ]),
      ),
      ...researchDossier.keyFindings.slice(0, 2).map((finding) =>
        makeSource(finding, [`idea-research-dossier:${researchDossier.id}`]),
      ),
    ],
    aiInferences: [
      makeSource(researchDossier.feasibility.rationale, [`idea-research-dossier:${researchDossier.id}`]),
      ...(ideaDetail.maturity ? [makeSource(`成熟度 ${ideaDetail.maturity.overall}/100。`, [`idea-maturity:${idea.id}`])] : []),
    ],
    openQuestions: researchDossier.researchQuestions.map((question) =>
      makeSource(question, [`idea-research-dossier:${researchDossier.id}`]),
    ),
    counterEvidence: uniqueSourcesByLabel([
      ...(idea.counterEvidence ?? []).map((item) =>
        makeSource(item.label, [`idea:${idea.id}`, `counter_evidence:${item.id}`]),
      ),
      ...counterEvidenceFromHypotheses.map((ref) => makeSource(ref, [ref])),
    ]),
    risks: idea.risks.map((risk, index) => makeSource(risk, [`idea:${idea.id}`, `risk:${idea.id}:${index + 1}`])),
    recommendation: [makeSource(recommendationRationale, [`idea-research-dossier:${researchDossier.id}`])],
  };

  return {
    id: dossierId,
    ideaId: idea.id,
    title: `${idea.title}验证档案`,
    status: validationStatusByResearchStatus[researchDossier.status],
    facts,
    evidenceBackedClaims,
    aiInferences,
    openQuestions: researchDossier.researchQuestions,
    counterEvidence,
    risks: idea.risks,
    sectionSources,
    recommendation: {
      decision: researchDossier.feasibility.recommendation,
      rationale: recommendationRationale,
    },
    experimentCards: buildExperimentCards({
      dossierId,
      idea,
      hypothesisLedger: ideaDetail.hypothesisLedger,
      researchDossier,
    }),
    createdAt: now,
    reviewedAt: researchDossier.completedAt,
  };
}

export function reviewValidationDossier(
  dossier: ValidationDossier,
  {
    decision,
    now = new Date(0).toISOString(),
    reviewer,
  }: {
    decision: 'advance' | 'confirm' | 'reject';
    now?: string;
    reviewer?: string;
  },
): ValidationDossierReviewResult {
  if (decision === 'advance' && dossier.status !== 'confirmed') {
    return {
      dossier,
      canAdvanceIdea: false,
      blocker: '需要人类确认后才能推进 Idea 状态。',
    };
  }

  if (decision === 'reject') {
    return {
      dossier: {
        ...dossier,
        status: 'rejected',
        reviewedAt: now,
        reviewedBy: reviewer,
      },
      canAdvanceIdea: false,
      blocker: '验证档案已被驳回。',
    };
  }

  if (decision === 'confirm') {
    return {
      dossier: {
        ...dossier,
        status: 'confirmed',
        reviewedAt: now,
        reviewedBy: reviewer,
      },
      canAdvanceIdea: true,
    };
  }

  return {
    dossier,
    canAdvanceIdea: true,
  };
}
