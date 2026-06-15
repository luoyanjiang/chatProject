import type {
  Channel,
  ChannelMessage,
  EvidenceGraph,
  EvidenceGraphLink,
  HypothesisRecord,
  HypothesisStatus,
  IdeaRecord,
  IdeaResearchDossier,
  PostLaunchAnalysisModel,
  PostLaunchReviewSession,
  ProjectHandoffPayload,
  ReviewKnowledgeIntakePackage,
} from './types';
import { calculateReadinessScore } from './selectors';

export type IdeaMaturityDimensionKey =
  | 'evidence_strength'
  | 'problem_clarity'
  | 'knowledge_support'
  | 'counter_evidence_coverage'
  | 'experiment_feasibility'
  | 'business_value';

export interface IdeaMaturityDimension {
  key: IdeaMaturityDimensionKey;
  label: string;
  score: number;
  rationale: string;
}

export interface IdeaMaturityAssessment {
  overall: number;
  dimensions: IdeaMaturityDimension[];
}

export interface HypothesisLedgerItem extends HypothesisRecord {
  counterEvidenceRefs: string[];
  reactionSummary: {
    support: number;
    questions: number;
    counterEvidence: number;
  };
}

export interface HypothesisLedgerViewModel {
  hypotheses: HypothesisLedgerItem[];
  supportedCount: number;
  unresolvedCount: number;
  counterEvidenceCount: number;
}

export interface EvidenceGraphNode {
  id: string;
  label: string;
  type: 'evidence' | 'counter_evidence' | 'hypothesis' | 'knowledge' | 'risk' | 'metric';
}

export interface EvidenceGraphViewModel extends EvidenceGraph {
  nodes: EvidenceGraphNode[];
}

export interface IdeaDetailViewModel {
  header: {
    ideaId: string;
    title: string;
    ownerName: string;
    sourceChannelName: string;
    status: IdeaRecord['status'];
  };
  discussion: {
    messages: ChannelMessage[];
    aiCanAssist: boolean;
  };
  evidence: {
    items: IdeaRecord['evidence'];
    assumptionCount: number;
    riskCount: number;
  };
  evidenceGraph: EvidenceGraphViewModel;
  hypothesisLedger: HypothesisLedgerViewModel;
  maturity: IdeaMaturityAssessment;
  research: {
    status: IdeaResearchDossier['status'];
    canRunAiResearch: boolean;
    questionCount: number;
    feasibilityScore: number;
  };
  handoff: {
    status: ProjectHandoffPayload['status'];
    workItemCount: number;
    documentCount: number;
  };
  analysis: {
    status: PostLaunchAnalysisModel['status'];
    achievementRate: number;
    metricSqlSnippets: string[];
  };
  review: {
    title: string;
    status: PostLaunchReviewSession['status'];
    participantCount: number;
    knowledgeArtifactCount: number;
  };
}

const average = (values: number[]) => {
  if (values.length === 0) {
    return 0;
  }

  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
};

const clampScore = (value: number) => Math.max(0, Math.min(100, Math.round(value)));
const getCounterEvidence = (idea: IdeaRecord) => idea.counterEvidence ?? [];
const uniqueById = <Item extends { id: string }>(items: Item[]) => {
  const seenIds = new Set<string>();

  return items.filter((item) => {
    if (seenIds.has(item.id)) {
      return false;
    }

    seenIds.add(item.id);
    return true;
  });
};

const assumptionStatusToHypothesisStatus: Record<IdeaRecord['assumptions'][number]['status'], HypothesisStatus> = {
  contradicted: 'contradicted',
  invalidated: 'invalidated',
  'needs-experiment': 'researching',
  supported: 'supported',
  unverified: 'draft',
  validated: 'validated',
};

const buildMaturityAssessment = (
  idea: IdeaRecord,
  researchDossier: IdeaResearchDossier,
): IdeaMaturityAssessment => {
  const readiness = calculateReadinessScore(idea);
  const counterEvidence = getCounterEvidence(idea);
  const problemClarity = clampScore(50 + idea.evidence.length * 12 + idea.relatedTopicIds.length * 8);
  const counterEvidenceCoverage = clampScore(
    counterEvidence.length > 0
      ? 72 + counterEvidence.length * 6 + idea.risks.length * 2
      : idea.risks.length > 0
        ? 60 + idea.risks.length * 4
        : 42,
  );
  const experimentFeasibility = clampScore(
    researchDossier.suggestedExperiments.length > 0 ? 72 + researchDossier.suggestedExperiments.length * 5 : 45,
  );
  const businessValue = clampScore(
    48 + idea.successMetrics.length * 12 + Math.min(researchDossier.feasibility.score * 0.25, 24),
  );

  const dimensions: IdeaMaturityDimension[] = [
    {
      key: 'evidence_strength',
      label: '证据强度',
      score: readiness.dimensions.evidenceStrength,
      rationale: `${idea.evidence.length} 条核心证据，平均强度 ${readiness.dimensions.evidenceStrength}/100。`,
    },
    {
      key: 'problem_clarity',
      label: '问题清晰度',
      score: problemClarity,
      rationale: `${idea.relatedTopicIds.length} 个相关主题与 ${idea.evidence.length} 条证据共同定义问题边界。`,
    },
    {
      key: 'knowledge_support',
      label: '知识支持',
      score: readiness.dimensions.knowledgeCoverage,
      rationale: idea.knowledgeLinks.length > 0 ? `已关联 ${idea.knowledgeLinks.length} 条知识/本体引用。` : '暂未关联知识来源。',
    },
    {
      key: 'counter_evidence_coverage',
      label: '反证覆盖',
      score: counterEvidenceCoverage,
      rationale:
        counterEvidence.length > 0 || idea.risks.length > 0
          ? `已登记 ${counterEvidence.length} 条反证与 ${idea.risks.length} 个风险入口。`
          : '缺少明确反证或风险入口。',
    },
    {
      key: 'experiment_feasibility',
      label: '实验可行性',
      score: experimentFeasibility,
      rationale: `${researchDossier.suggestedExperiments.length} 个建议实验，调研可行性 ${researchDossier.feasibility.score}/100。`,
    },
    {
      key: 'business_value',
      label: '业务价值',
      score: businessValue,
      rationale: `${idea.successMetrics.length} 个成功指标支撑业务价值判断。`,
    },
  ];

  return {
    overall: average(dimensions.map((dimension) => dimension.score)),
    dimensions,
  };
};

const buildHypothesisLedger = (idea: IdeaRecord, now: string): HypothesisLedgerViewModel => {
  const evidenceRefs = idea.evidence.map((evidence) => evidence.id);
  const counterEvidenceRefs = getCounterEvidence(idea).map((counterEvidence) => `counter_evidence:${counterEvidence.id}`);
  const riskRefs = idea.risks.map((_, index) => `risk:${idea.id}:${index + 1}`);
  const contradictionRefs = [...counterEvidenceRefs, ...riskRefs];
  const hypotheses = idea.assumptions.map((assumption) => {
    const status = assumptionStatusToHypothesisStatus[assumption.status];
    const supported = status === 'supported' || status === 'validated';
    const unresolved = status === 'draft' || status === 'researching';
    const contradicted = status === 'contradicted' || status === 'invalidated';

    return {
      id: `hyp-${idea.id}-${assumption.id}`,
      opportunityId: idea.id,
      statement: assumption.label,
      status,
      evidenceRefs: supported ? evidenceRefs : evidenceRefs.slice(0, 1),
      ontologyRefs: idea.knowledgeLinks,
      ownerRole: idea.ownerName,
      createdAt: now,
      updatedAt: now,
      counterEvidenceRefs: contradicted || unresolved ? contradictionRefs : counterEvidenceRefs,
      reactionSummary: {
        support: supported ? Math.max(1, idea.evidence.length) : 0,
        questions: unresolved ? Math.max(1, idea.risks.length) : 0,
        counterEvidence: contradicted
          ? Math.max(1, contradictionRefs.length)
          : contradictionRefs.length,
      },
    };
  });

  return {
    hypotheses,
    supportedCount: hypotheses.filter((hypothesis) => ['supported', 'validated'].includes(hypothesis.status)).length,
    unresolvedCount: hypotheses.filter((hypothesis) => ['draft', 'researching'].includes(hypothesis.status)).length,
    counterEvidenceCount: hypotheses.reduce(
      (sum, hypothesis) => sum + hypothesis.counterEvidenceRefs.length,
      0,
    ),
  };
};

const buildEvidenceGraph = (
  idea: IdeaRecord,
  hypotheses: HypothesisLedgerItem[],
  now: string,
): EvidenceGraphViewModel => {
  const evidenceNodes = idea.evidence.map((evidence) => ({
    id: `evidence:${evidence.id}`,
    label: evidence.label,
    type: 'evidence' as const,
  }));
  const counterEvidenceNodes = getCounterEvidence(idea).map((counterEvidence) => ({
    id: `counter_evidence:${counterEvidence.id}`,
    label: counterEvidence.label,
    type: 'counter_evidence' as const,
  }));
  const hypothesisNodes = hypotheses.map((hypothesis) => ({
    id: `hypothesis:${hypothesis.id}`,
    label: hypothesis.statement,
    type: 'hypothesis' as const,
  }));
  const knowledgeNodes = idea.knowledgeLinks.map((knowledgeLink) => ({
    id: `knowledge:${knowledgeLink}`,
    label: knowledgeLink,
    type: 'knowledge' as const,
  }));
  const riskNodes = idea.risks.map((risk, index) => ({
    id: `risk:${idea.id}:${index + 1}`,
    label: risk,
    type: 'risk' as const,
  }));
  const supportLinks: EvidenceGraphLink[] = hypotheses.flatMap((hypothesis) =>
    hypothesis.evidenceRefs.map((evidenceRef) => ({
      id: `link-${evidenceRef}-${hypothesis.id}`,
      fromRef: `evidence:${evidenceRef}`,
      toRef: `hypothesis:${hypothesis.id}`,
      relationship: 'supports',
      confidence: 0.72,
    })),
  );
  const contradictionLinks: EvidenceGraphLink[] = hypotheses.flatMap((hypothesis) =>
    hypothesis.counterEvidenceRefs.map((riskRef) => ({
      id: `link-${riskRef}-${hypothesis.id}`,
      fromRef: riskRef,
      toRef: `hypothesis:${hypothesis.id}`,
      relationship: 'contradicts',
      confidence: 0.58,
    })),
  );
  const nodes = uniqueById([...evidenceNodes, ...counterEvidenceNodes, ...hypothesisNodes, ...knowledgeNodes, ...riskNodes]);
  const links = uniqueById([...supportLinks, ...contradictionLinks]);

  return {
    id: `evidence-graph-${idea.id}`,
    opportunityId: idea.id,
    nodeRefs: nodes.map((node) => node.id),
    nodes,
    links,
    ontologyRefs: idea.knowledgeLinks,
    updatedAt: now,
  };
};

export function buildIdeaDetailViewModel({
  analysis,
  channel,
  handoff,
  idea,
  messages,
  researchDossier,
  reviewKnowledgeIntakePackage,
  reviewSession,
}: {
  analysis: PostLaunchAnalysisModel;
  channel: Channel;
  handoff: ProjectHandoffPayload;
  idea: IdeaRecord;
  messages: ChannelMessage[];
  researchDossier: IdeaResearchDossier;
  reviewKnowledgeIntakePackage: ReviewKnowledgeIntakePackage;
  reviewSession: PostLaunchReviewSession;
}): IdeaDetailViewModel {
  const channelMessages = messages.filter((message) => message.channelId === idea.sourceChannelId);
  const now = researchDossier.generatedAt;
  const hypothesisLedger = buildHypothesisLedger(idea, now);
  const evidenceGraph = buildEvidenceGraph(idea, hypothesisLedger.hypotheses, now);

  return {
    header: {
      ideaId: idea.id,
      title: idea.title,
      ownerName: idea.ownerName ?? '待频道管理员指定',
      sourceChannelName: channel.name,
      status: idea.status,
    },
    discussion: {
      messages: channelMessages,
      aiCanAssist: researchDossier.status !== 'completed',
    },
    evidence: {
      items: idea.evidence,
      assumptionCount: idea.assumptions.length,
      riskCount: idea.risks.length,
    },
    evidenceGraph,
    hypothesisLedger,
    maturity: buildMaturityAssessment(idea, researchDossier),
    research: {
      status: researchDossier.status,
      canRunAiResearch: researchDossier.status === 'ready_for_human_review',
      questionCount: researchDossier.researchQuestions.length,
      feasibilityScore: researchDossier.feasibility.score,
    },
    handoff: {
      status: handoff.status,
      workItemCount: handoff.workItems.length,
      documentCount: handoff.documents.length,
    },
    analysis: {
      status: analysis.status,
      achievementRate: analysis.overallAchievementRate,
      metricSqlSnippets: analysis.metricModels.map((metric) => metric.sql),
    },
    review: {
      title: reviewSession.title,
      status: reviewSession.status,
      participantCount: reviewSession.participants.length,
      knowledgeArtifactCount: reviewKnowledgeIntakePackage.artifacts.length,
    },
  };
}
