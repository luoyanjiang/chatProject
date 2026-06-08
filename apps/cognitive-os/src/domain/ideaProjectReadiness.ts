import { buildIdeaResearchPlaybookSnapshot } from './researchPlaybooks';
import type {
  AssumptionStatus,
  CognitiveDiff,
  EvidenceGraph,
  EvidenceGraphLink,
  HypothesisRecord,
  IdeaRecord,
  IdeaResearchCompletionResult,
  IdeaResearchDossier,
  IdeaResearchRecommendation,
  KnowledgeCandidate,
  KnowledgeInteractionRecord,
  Opportunity,
  ProjectInitiationDecisionLogEntry,
  ProjectInitiationPackage,
  ProjectQualityGate,
  ReadinessScore,
  Signal,
  TransitionResult,
} from './types';

const assumptionWeights: Record<AssumptionStatus, number> = {
  validated: 100,
  supported: 70,
  'needs-experiment': 55,
  unverified: 50,
  contradicted: 20,
  invalidated: 0,
};

const average = (values: number[]) => {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const uniqueStrings = (values: Array<string | undefined>) =>
  [...new Set(values.filter((value): value is string => Boolean(value)))];

const compactDate = (isoString: string) => isoString.slice(0, 10);

const makeIdeaProjectAuditEvent = (
  action: TransitionResult<unknown>['auditEvent']['action'],
  actor: string,
  targetId: string,
  targetType: TransitionResult<unknown>['auditEvent']['targetType'],
  summary: string,
): TransitionResult<unknown>['auditEvent'] => ({
  id: `audit-${targetId}-${action}`,
  action,
  actor,
  targetId,
  targetType,
  summary,
  createdAt: new Date(0).toISOString(),
});

const scoreRecommendation = (score: number): ReadinessScore['recommendation'] => {
  if (score >= 85) {
    return 'Ready for Project';
  }

  if (score >= 70) {
    return 'Run Experiment First';
  }

  if (score >= 55) {
    return 'Need More Research';
  }

  return 'Do Not Proceed';
};

export function calculateReadinessScore(idea: IdeaRecord): ReadinessScore {
  const dimensions: ReadinessScore['dimensions'] = {
    evidenceStrength: Math.round(average(idea.evidence.map((evidence) => evidence.strength * 100))),
    assumptionConfidence: Math.round(average(idea.assumptions.map((assumption) => assumptionWeights[assumption.status]))),
    metricClarity: Math.min(60 + idea.successMetrics.length * 15, 90),
    riskReadiness: idea.risks.length > 0 ? 75 : 45,
    knowledgeCoverage: idea.knowledgeLinks.length > 0 ? 80 : 40,
    scopeClarity: idea.productType ? 85 : 50,
  };

  const rawScore = average(Object.values(dimensions));
  const evidenceVolumePenalty = idea.evidence.length < 2 ? 2 : 0;
  const overall = Math.round(rawScore - evidenceVolumePenalty);

  return {
    overall,
    recommendation: scoreRecommendation(overall),
    dimensions,
  };
}

export interface ProjectInitiationPackageBuildContext {
  opportunity?: Opportunity;
  signals?: Signal[];
  hypotheses?: HypothesisRecord[];
  evidenceGraph?: EvidenceGraph;
  decisionLog?: ProjectInitiationDecisionLogEntry[];
  knowledgeConflictRefs?: string[];
}

export type ProjectQualityGateContext = Pick<
  ProjectInitiationPackageBuildContext,
  'evidenceGraph' | 'hypotheses' | 'knowledgeConflictRefs'
>;

const knowledgeConflictKeywords = ['冲突', 'conflict', 'contradiction', '不一致'];
const activeKnowledgeConflictStatuses = new Set<KnowledgeInteractionRecord['status']>(['received', 'proposed', 'failed']);

const hasKnowledgeConflictSignal = (record: KnowledgeInteractionRecord) =>
  activeKnowledgeConflictStatuses.has(record.status) &&
  (record.status === 'failed' ||
    knowledgeConflictKeywords.some((keyword) => record.summary.toLocaleLowerCase().includes(keyword)));

const hasSharedKnowledgeRef = (recordRefs: string[], projectRefs: Set<string>) =>
  recordRefs.some((ref) => projectRefs.has(ref));

export function resolveProjectKnowledgeConflictRefs({
  idea,
  interactions,
  opportunity,
}: {
  idea: IdeaRecord;
  interactions: KnowledgeInteractionRecord[];
  opportunity?: Opportunity;
}) {
  const projectKnowledgeRefs = new Set([
    ...idea.knowledgeLinks,
    ...(opportunity?.ontologyRefs ?? []),
    ...(opportunity?.knowledgeInteractionIds ?? []),
  ]);

  return uniqueStrings(
    interactions
      .filter((record) => {
        if (!hasKnowledgeConflictSignal(record)) {
          return false;
        }

        return (
          Boolean(opportunity && record.opportunityId === opportunity.id) ||
          Boolean(opportunity?.knowledgeInteractionIds.includes(record.id)) ||
          hasSharedKnowledgeRef(record.ontologyRefs, projectKnowledgeRefs) ||
          hasSharedKnowledgeRef(record.knowledgeBaseRef ? [record.knowledgeBaseRef] : [], projectKnowledgeRefs) ||
          record.sourceRefs.some((ref) => ref.includes(idea.id))
        );
      })
      .map((record) => record.id),
  );
}

const signalMatchesIdeaOrOpportunity = (signal: Signal, idea: IdeaRecord, opportunity?: Opportunity) =>
  signal.relatedIdeaIds.includes(idea.id) ||
  signal.channelIds.includes(idea.sourceChannelId) ||
  Boolean(opportunity?.signalIds.includes(signal.id));

const agentResearchArtifactEvidencePrefix = 'ev-agent-artifact-';

const deriveAgentResearchArtifactIds = (evidenceRefs: string[]) =>
  uniqueStrings(
    evidenceRefs
      .filter((ref) => ref.startsWith(agentResearchArtifactEvidencePrefix))
      .map((ref) => ref.replace(agentResearchArtifactEvidencePrefix, '')),
  );

const buildProjectHypothesisLedger = (idea: IdeaRecord, hypotheses?: HypothesisRecord[]) => {
  if (hypotheses) {
    return hypotheses.map((hypothesis) => ({
      id: hypothesis.id,
      statement: hypothesis.statement,
      status: hypothesis.status,
      evidenceRefs: hypothesis.evidenceRefs,
      ontologyRefs: hypothesis.ontologyRefs,
      ownerRole: hypothesis.ownerRole,
    }));
  }

  return idea.assumptions.map((assumption) => ({
    id: assumption.id,
    statement: assumption.label,
    status: assumption.status,
    evidenceRefs: idea.evidence.map((evidence) => evidence.id),
    ontologyRefs: [] as string[],
  }));
};

const buildProjectTraceability = (
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext,
) => {
  const matchingSignals = (context.signals ?? []).filter((signal) =>
    signalMatchesIdeaOrOpportunity(signal, idea, context.opportunity),
  );
  const signalIds = uniqueStrings([...(context.opportunity?.signalIds ?? []), ...matchingSignals.map((signal) => signal.id)]);
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceRefs = uniqueStrings([
    ...idea.evidence.map((evidence) => evidence.id),
    ...(context.opportunity?.evidenceRefs ?? []),
    ...matchingSignals.flatMap((signal) => signal.evidenceRefs),
    ...hypothesisLedger.flatMap((hypothesis) => hypothesis.evidenceRefs),
  ]);
  const ontologyRefs = uniqueStrings([
    ...(context.opportunity?.ontologyRefs ?? []),
    ...matchingSignals.flatMap((signal) => signal.ontologyRefs),
    ...hypothesisLedger.flatMap((hypothesis) => hypothesis.ontologyRefs),
    ...(context.evidenceGraph?.ontologyRefs ?? []),
  ]);

  return {
    ideaId: idea.id,
    opportunityId: context.opportunity?.id,
    signalIds,
    evidenceRefs,
    agentResearchArtifactIds: deriveAgentResearchArtifactIds(evidenceRefs),
    hypothesisIds: uniqueStrings([
      ...(context.opportunity?.hypothesisIds ?? []),
      ...hypothesisLedger.map((hypothesis) => hypothesis.id),
    ]),
    ontologyRefs,
    knowledgeLinkIds: idea.knowledgeLinks,
    knowledgeInteractionIds: context.opportunity?.knowledgeInteractionIds ?? [],
  };
};

const buildProjectEvidenceGraph = (
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext,
  traceability: ProjectInitiationPackage['traceability'],
): EvidenceGraph => {
  const opportunityNode = traceability.opportunityId ? [`opportunity:${traceability.opportunityId}`] : [];
  const hypothesisNodes = traceability.hypothesisIds.map((id) => `hypothesis:${id}`);
  const signalNodes = traceability.signalIds.map((id) => `signal:${id}`);
  const evidenceNodes = traceability.evidenceRefs.map((id) => `evidence:${id}`);
  const agentResearchArtifactNodes = (traceability.agentResearchArtifactIds ?? []).map(
    (id) => `agent_research_artifact:${id}`,
  );
  const counterEvidenceNodes = (idea.counterEvidence ?? []).map((counterEvidence) => `counter_evidence:${counterEvidence.id}`);
  const knowledgeNodes = traceability.knowledgeLinkIds.map((id) => `knowledge:${id}`);
  const baseLinks = context.evidenceGraph?.links ?? [];
  const evidenceLinks: EvidenceGraphLink[] = traceability.evidenceRefs.flatMap((evidenceId) =>
    traceability.hypothesisIds.map((hypothesisId) => ({
      id: `link-${idea.id}-${evidenceId}-${hypothesisId}`,
      fromRef: `evidence:${evidenceId}`,
      toRef: `hypothesis:${hypothesisId}`,
      relationship: 'supports' as const,
      confidence: idea.evidence.find((evidence) => evidence.id === evidenceId)?.strength ?? 0.7,
    })),
  );
  const agentArtifactEvidenceLinks: EvidenceGraphLink[] = (traceability.agentResearchArtifactIds ?? []).flatMap(
    (artifactId) => {
      const evidenceId = `${agentResearchArtifactEvidencePrefix}${artifactId}`;
      const evidence = idea.evidence.find((item) => item.id === evidenceId);

      if (!evidence) {
        return [];
      }

      return [
        {
          id: `link-${idea.id}-${artifactId}-${evidenceId}`,
          fromRef: `agent_research_artifact:${artifactId}`,
          toRef: `evidence:${evidenceId}`,
          relationship: 'derived_from' as const,
          confidence: evidence.strength,
        },
      ];
    },
  );
  const opportunityLinks: EvidenceGraphLink[] = traceability.opportunityId
    ? traceability.signalIds.map((signalId) => ({
        id: `link-${idea.id}-${signalId}-${traceability.opportunityId}`,
        fromRef: `signal:${signalId}`,
        toRef: `opportunity:${traceability.opportunityId}`,
        relationship: 'derived_from' as const,
        confidence: 0.8,
      }))
    : [];
  const counterEvidenceLinks: EvidenceGraphLink[] = (idea.counterEvidence ?? []).flatMap((counterEvidence) =>
    traceability.hypothesisIds.map((hypothesisId) => ({
      id: `link-${idea.id}-${counterEvidence.id}-${hypothesisId}`,
      fromRef: `counter_evidence:${counterEvidence.id}`,
      toRef: `hypothesis:${hypothesisId}`,
      relationship: 'contradicts' as const,
      confidence: counterEvidence.strength,
    })),
  );

  return {
    id: context.evidenceGraph?.id ?? `graph-${context.opportunity?.id ?? idea.id}`,
    opportunityId: context.evidenceGraph?.opportunityId ?? context.opportunity?.id ?? `opportunity-${idea.id}`,
    nodeRefs: uniqueStrings([
      ...(context.evidenceGraph?.nodeRefs ?? []),
      ...signalNodes,
      ...opportunityNode,
      `idea:${idea.id}`,
      ...evidenceNodes,
      ...agentResearchArtifactNodes,
      ...counterEvidenceNodes,
      ...hypothesisNodes,
      ...knowledgeNodes,
    ]),
    links: [...baseLinks, ...evidenceLinks, ...agentArtifactEvidenceLinks, ...counterEvidenceLinks, ...opportunityLinks],
    ontologyRefs: uniqueStrings([...(context.evidenceGraph?.ontologyRefs ?? []), ...traceability.ontologyRefs]),
    updatedAt: context.evidenceGraph?.updatedAt ?? context.opportunity?.updatedAt ?? new Date(0).toISOString(),
  };
};

const buildDefaultProjectDecisionLog = (
  idea: IdeaRecord,
  traceability: ProjectInitiationPackage['traceability'],
): ProjectInitiationDecisionLogEntry[] => [
  {
    id: `decision-pip-${idea.id}-draft-created`,
    at: new Date(0).toISOString(),
    actor: 'AI PM',
    decision: 'draft_created',
    summary: `根据 ${idea.title} 的证据、假设和知识引用生成立项包草案。`,
    sourceRefs: uniqueStrings([
      traceability.opportunityId,
      idea.id,
      ...traceability.signalIds,
      ...traceability.evidenceRefs,
      ...traceability.hypothesisIds,
    ]),
  },
];

export function buildProjectInitiationPackage(
  idea: IdeaRecord,
  context: ProjectInitiationPackageBuildContext = {},
): ProjectInitiationPackage {
  const readiness = calculateReadinessScore(idea);
  const traceability = buildProjectTraceability(idea, context);
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceGraph = buildProjectEvidenceGraph(idea, context, traceability);

  return {
    packageId: `pip-${idea.id}`,
    ideaId: idea.id,
    status: 'draft',
    projectType: idea.productType,
    summary: {
      title: idea.title,
      oneLiner: idea.summary,
      readinessScore: readiness.overall,
      recommendation: readiness.recommendation,
    },
    assumptions: idea.assumptions.map((assumption) => ({
      id: assumption.id,
      statement: assumption.label,
      status: assumption.status,
    })),
    risks: idea.risks.map((risk, index) => ({
      id: `${idea.id}-risk-${index + 1}`,
      description: risk,
    })),
    successMetrics: idea.successMetrics,
    knowledgeLinks: idea.knowledgeLinks.map((link) => ({
      id: link,
      usage: 'supports_problem_definition',
    })),
    traceability,
    hypothesisLedger,
    evidenceGraph,
    decisionLog: context.decisionLog ?? buildDefaultProjectDecisionLog(idea, traceability),
  };
}

const researchRecommendationByReadiness: Record<ReadinessScore['recommendation'], IdeaResearchRecommendation> = {
  'Ready for Project': 'proceed_to_project_package',
  'Run Experiment First': 'run_experiment_first',
  'Need More Research': 'needs_more_research',
  'Do Not Proceed': 'do_not_proceed',
};

const ideaStatusByResearchRecommendation: Record<IdeaResearchRecommendation, IdeaRecord['status']> = {
  proceed_to_project_package: 'Researched',
  run_experiment_first: 'Needs Experiment',
  needs_more_research: 'Researching',
  do_not_proceed: 'Rejected',
};

const researchRecommendationLabel: Record<IdeaResearchRecommendation, string> = {
  proceed_to_project_package: '证据、假设和知识引用已足够进入立项包。',
  run_experiment_first: '建议先运行受控实验，再提交立项审批。',
  needs_more_research: '需要继续补充关键证据和业务边界。',
  do_not_proceed: '当前证据不足或风险过高，不建议继续推进。',
};

export function buildIdeaResearchDossier(
  idea: IdeaRecord,
  diffs: CognitiveDiff[],
  knowledgeCandidates: KnowledgeCandidate[],
  now = new Date(0).toISOString(),
): IdeaResearchDossier {
  const readiness = calculateReadinessScore(idea);
  const projectPackage = buildProjectInitiationPackage(idea);
  const qualityGate = evaluateProjectQualityGate(idea);
  const recommendation = researchRecommendationByReadiness[readiness.recommendation];
  const matchingDiffs = diffs.filter((diff) => diff.channelId === idea.sourceChannelId);
  const matchingKnowledgeCandidates = knowledgeCandidates.filter(
    (candidate) =>
      candidate.sourceChannelId === idea.sourceChannelId ||
      candidate.id === `kc-${idea.id}` ||
      candidate.title === idea.title,
  );
  const researchQuestions = idea.assumptions
    .filter((assumption) => ['unverified', 'needs-experiment', 'contradicted'].includes(assumption.status))
    .map((assumption) => `需要验证：${assumption.label}`);

  const dossier: IdeaResearchDossier = {
    id: `ird-${idea.id}-${compactDate(now)}`,
    ideaId: idea.id,
    title: `${idea.title}调研论证`,
    status: 'ready_for_human_review',
    sourceChannelId: idea.sourceChannelId,
    targetProjectPackageId: projectPackage.packageId,
    generatedAt: now,
    internalSignals: [
      ...idea.evidence.map((evidence) => ({
        id: evidence.id,
        label: evidence.label,
        sourceType: 'idea_evidence' as const,
        strength: evidence.strength,
      })),
      ...matchingKnowledgeCandidates.map((candidate) => ({
        id: candidate.id,
        label: candidate.title,
        sourceType: 'knowledge_candidate' as const,
        strength: candidate.confidence,
      })),
    ],
    externalSignals: matchingDiffs.map((diff) => ({
      id: diff.id,
      label: diff.title,
      sourceType: 'cognitive_diff',
      strength: diff.confidence,
    })),
    keyFindings: [
      `准备度 ${readiness.overall}/100，系统建议：${readiness.recommendation}。`,
      `知识引用 ${idea.knowledgeLinks.length} 条，风险登记 ${idea.risks.length} 条，成功指标 ${idea.successMetrics.length} 个。`,
      matchingDiffs[0]?.suggestedAction ?? `继续围绕 ${idea.title} 补充真实业务证据。`,
    ],
    researchQuestions:
      researchQuestions.length > 0
        ? researchQuestions
        : [`哪些证据能进一步证明“${idea.title}”可规模化交付？`],
    suggestedExperiments: idea.successMetrics.map(
      (metric) => `围绕“${metric}”设计小范围试点，验证价值、数据可采集性和执行成本。`,
    ),
    feasibility: {
      score: readiness.overall,
      recommendation,
      rationale: researchRecommendationLabel[recommendation],
    },
    projectPackageIntent: {
      canCreateDraft: qualityGate.canCreateDraft,
      blockers: qualityGate.blockers,
      packageId: projectPackage.packageId,
    },
  };

  return {
    ...dossier,
    researchPlaybook: buildIdeaResearchPlaybookSnapshot(idea, dossier),
  };
}

export function completeIdeaResearchDossier(
  dossier: IdeaResearchDossier,
  idea: IdeaRecord,
  actor: string,
): IdeaResearchCompletionResult {
  const item: IdeaResearchDossier = {
    ...dossier,
    status: 'completed',
    completedAt: new Date(0).toISOString(),
  };
  const researchedIdea: IdeaRecord = {
    ...idea,
    status: ideaStatusByResearchRecommendation[dossier.feasibility.recommendation],
  };

  return {
    item,
    idea: researchedIdea,
    auditEvent: makeIdeaProjectAuditEvent(
      'idea_research.completed',
      actor,
      dossier.id,
      'IdeaResearchDossier',
      `${actor}确认 AI 调研论证：${dossier.title}`,
    ),
  };
}

export function evaluateProjectQualityGate(
  idea: IdeaRecord,
  context: ProjectQualityGateContext = {},
): ProjectQualityGate {
  const hypothesisLedger = buildProjectHypothesisLedger(idea, context.hypotheses);
  const evidenceRefs = uniqueStrings([
    ...idea.evidence.map((evidence) => evidence.id),
    ...(context.evidenceGraph?.nodeRefs
      .filter((nodeRef) => nodeRef.startsWith('evidence:'))
      .map((nodeRef) => nodeRef.replace('evidence:', '')) ?? []),
  ]);
  const knowledgeConflictRefs = context.knowledgeConflictRefs ?? [];
  const checks = [
    { label: '标题和一句话定义', passed: idea.title.trim().length > 0 && idea.summary.trim().length > 0 },
    { label: '至少一条证据', passed: evidenceRefs.length > 0 },
    { label: '至少一个关键假设', passed: idea.assumptions.length > 0 },
    { label: '假设台账已生成', passed: hypothesisLedger.length > 0 },
    { label: '至少一个成功指标', passed: idea.successMetrics.length > 0 },
    { label: '至少一个风险登记', passed: idea.risks.length > 0 },
    { label: '至少一个知识库引用或知识缺口说明', passed: idea.knowledgeLinks.length > 0 },
    { label: '知识库冲突已清理', passed: knowledgeConflictRefs.length === 0 },
  ];
  const blockers = checks.filter((check) => !check.passed).map((check) => check.label);

  return {
    canCreateDraft: blockers.length === 0,
    blockers,
    knowledgeConflictRefs,
    checks,
  };
}

export function buildKnowledgeCandidates(ideaRecords: IdeaRecord[], diffs: CognitiveDiff[]): KnowledgeCandidate[] {
  const diffCandidates: KnowledgeCandidate[] = diffs.map((diff) => ({
    id: `kc-${diff.id}`,
    type: 'CognitiveDiff',
    title: diff.title,
    summary: diff.suggestedAction,
    sourceChannelId: diff.channelId,
    evidenceIds: [`${diff.id}-evidence-count-${diff.evidenceCount}`],
    confidence: diff.confidence,
    sensitivity: 'internal',
    reviewStatus: 'auto_synced_temporary',
    targetZone: '临时区',
  }));

  const ideaCandidates: KnowledgeCandidate[] = ideaRecords.map((idea) => {
    const readiness = calculateReadinessScore(idea);

    return {
      id: `kc-${idea.id}`,
      type: 'IdeaRecord',
      title: idea.title,
      summary: idea.summary,
      sourceChannelId: idea.sourceChannelId,
      evidenceIds: idea.evidence.map((evidence) => evidence.id),
      confidence: readiness.overall / 100,
      sensitivity: 'internal',
      reviewStatus: 'pending_human_review',
      targetZone: '候选区',
    };
  });

  return [...diffCandidates, ...ideaCandidates];
}
