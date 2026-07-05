import { buildBrdSectionBlockFromSource } from './channelWorkArtifacts';
import { type ProjectBrdSectionKey } from './projectChannelGovernance';
import type {
  ChannelCanvasBlock,
  FeasibilityAssessment,
  FeasibilityDimension,
  FeasibilityRecommendation,
  FeasibilitySubjectKind,
  IdeaRecord,
  Opportunity,
  RiskLevel,
} from './types';

// 可行性评估模型（纯函数、可判定，无 LLM 调用）：把一个候选（已验证想法 / 已承诺战役 / 机会）
// 与其自底向上的证据（关联机会 / 想法）折算成四维评分（市场 / 技术 / 资源 / 风险），给出 go / no_go / hold
// 立项建议。所有文案都由输入模板化派生，不编造任何事实。风格对齐 strategyDecompositionModel 等既有可判定构建器。
//
// 「go → 生成立项 BRD 草案」桥接：deriveFeasibilityAssessment 的结果 + 候选主体经 buildInitiationBrdDraftFromFeasibility
// 折算成既有 fixedProjectBrdSections 固定块的内容/块，复用 buildBrdSectionBlockFromSource / buildDefaultProjectBrdDocument
// 机器，产出可直接喂给既有立项管线（buildProjectBrdDocumentFromCanvas / createProjectInitiationSnapshot）的输入。

export interface FeasibilitySubject {
  id: string;
  kind: FeasibilitySubjectKind;
  title: string;
  summary: string;
  channelId?: string;
}

export interface DeriveFeasibilityAssessmentInput {
  subject: FeasibilitySubject;
  linkedOpportunities?: Opportunity[];
  linkedIdeas?: IdeaRecord[];
  now: string;
}

export interface BuildInitiationBrdDraftFromFeasibilityInput {
  assessment: FeasibilityAssessment;
  subject: FeasibilitySubject;
  channelId: string;
  actorId: string;
  now: string;
}

export interface FeasibilityInitiationBrdDraft {
  channelId: string;
  projectTitle: string;
  createdAt: string;
  sectionContent: Partial<Record<ProjectBrdSectionKey, string>>;
  blocks: ChannelCanvasBlock[];
  sourceRefs: string[];
}

// 维度权重（合计 1.0）：市场决定立项是否值得，风险与技术次之，资源最轻。
const DIMENSION_WEIGHTS = { market: 0.3, tech: 0.25, resource: 0.2, risk: 0.25 } as const;
// 建议阈值：overall ≥ GO 且风险维度不低于 RISK_FLOOR → go；overall < NO_GO → no_go；其余为 hold。
const GO_THRESHOLD = 68;
const NO_GO_THRESHOLD = 48;
const RISK_FLOOR = 50;
// 缺失自底向上信号时各维度的保守基线（避免恒为 0，也避免无证据即高分）。
const MARKET_NO_LINK_BASE = 38;
const TECH_NO_SIGNAL_BASE = 35;
const RESOURCE_NO_SIGNAL_BASE = 40;

const clampScore = (value: number): number => Math.max(0, Math.min(100, Math.round(value)));

const mean = (values: number[]): number =>
  values.length === 0 ? 0 : values.reduce((total, value) => total + value, 0) / values.length;

const riskLevelPenalty: Record<RiskLevel, number> = {
  L0: 0,
  L1: 0,
  L2: 8,
  L3: 16,
  L4: 24,
};

const deriveMarketDimension = (opportunities: Opportunity[]): FeasibilityDimension => {
  const impacts = opportunities.map((opportunity) => opportunity.businessImpact);

  if (impacts.length === 0) {
    return {
      score: MARKET_NO_LINK_BASE,
      rationale: '暂无关联机会，市场窗口需补齐自底向上证据后再评估。',
      signals: ['无关联机会'],
    };
  }

  const average = mean(impacts);
  const highest = Math.max(...impacts);
  const countBonus = Math.min(opportunities.length - 1, 3) * 5;
  const score = clampScore(average + countBonus);

  return {
    score,
    rationale: `关联 ${opportunities.length} 条自底向上机会，平均业务影响 ${Math.round(average)}、最高 ${highest}；市场窗口${
      score >= 65 ? '较清晰' : '需继续验证'
    }。`,
    signals: [`关联机会 ${opportunities.length} 条`, `平均业务影响 ${Math.round(average)}`, `最高业务影响 ${highest}`],
  };
};

const deriveTechDimension = (opportunities: Opportunity[], ideas: IdeaRecord[]): FeasibilityDimension => {
  const strengths = [
    ...opportunities.map((opportunity) => opportunity.evidenceStrength),
    ...ideas.flatMap((idea) => idea.evidence.map((item) => item.strength)),
  ];

  if (strengths.length === 0) {
    return {
      score: TECH_NO_SIGNAL_BASE,
      rationale: '暂无可量化证据，技术与验证成熟度需要补齐数据分析或验证材料。',
      signals: ['无证据条目'],
    };
  }

  const average = mean(strengths);
  const score = clampScore(average * 100);

  return {
    score,
    rationale: `汇总 ${strengths.length} 项数据/验证证据，平均强度 ${Math.round(average * 100)}；技术与验证成熟度${
      score >= 65 ? '较高' : '仍需补齐'
    }。`,
    signals: [`证据条目 ${strengths.length} 项`, `平均证据强度 ${Math.round(average * 100)}`],
  };
};

const deriveResourceDimension = (opportunities: Opportunity[], ideas: IdeaRecord[]): FeasibilityDimension => {
  const knowledgeSupports = opportunities.map((opportunity) => opportunity.knowledgeSupport);
  const readinessCount =
    ideas.reduce(
      (total, idea) => total + idea.successMetrics.length + idea.knowledgeLinks.length + idea.assumptions.length,
      0,
    ) +
    opportunities.reduce(
      (total, opportunity) => total + opportunity.knowledgeInteractionIds.length + opportunity.evidenceRefs.length,
      0,
    );
  const supportLabel = knowledgeSupports.length > 0 ? Math.round(mean(knowledgeSupports) * 100) : 0;
  const base = knowledgeSupports.length > 0 ? mean(knowledgeSupports) * 100 : RESOURCE_NO_SIGNAL_BASE;
  const readinessBonus = Math.min(readinessCount, 4) * 3;
  const score = clampScore(base + readinessBonus);

  return {
    score,
    rationale: `资源就绪度：知识支撑 ${supportLabel}、就绪信号 ${readinessCount} 项；投入与协同${
      score >= 60 ? '基本可控' : '需进一步确认'
    }。`,
    signals: [`知识支撑 ${supportLabel}`, `就绪信号 ${readinessCount} 项`],
  };
};

const deriveRiskDimension = (opportunities: Opportunity[], ideas: IdeaRecord[]): FeasibilityDimension => {
  const flaggedRisks = ideas.flatMap((idea) => idea.risks).length;
  const counterEvidence = ideas.flatMap((idea) => idea.counterEvidence ?? []).length;
  const levelPenalty = opportunities.reduce((total, opportunity) => total + riskLevelPenalty[opportunity.riskLevel], 0);
  const unverifiedAssumptions = ideas
    .flatMap((idea) => idea.assumptions)
    .filter((item) => item.status !== 'supported' && item.status !== 'validated').length;
  const coverage =
    ideas.flatMap((idea) => idea.evidence).length +
    opportunities.filter((opportunity) => opportunity.evidenceStrength >= 0.5).length;
  const coveragePenalty = coverage === 0 ? 25 : Math.max(0, 2 - coverage) * 6;
  const penalty =
    flaggedRisks * 8 + counterEvidence * 6 + levelPenalty + unverifiedAssumptions * 4 + coveragePenalty;
  const score = clampScore(100 - penalty);

  return {
    score,
    rationale: `风险与依赖：已标记风险 ${flaggedRisks} 条、反证 ${counterEvidence} 条、证据覆盖 ${coverage} 项；${
      score >= RISK_FLOOR ? '风险可控' : '风险偏高，暂不建议立项'
    }。`,
    signals: [`风险项 ${flaggedRisks} 条`, `反证 ${counterEvidence} 条`, `证据覆盖 ${coverage} 项`],
  };
};

const deriveRecommendation = (overallScore: number, riskScore: number): FeasibilityRecommendation => {
  if (overallScore >= GO_THRESHOLD && riskScore >= RISK_FLOOR) {
    return 'go';
  }

  if (overallScore < NO_GO_THRESHOLD) {
    return 'no_go';
  }

  return 'hold';
};

export function deriveFeasibilityAssessment({
  subject,
  linkedOpportunities = [],
  linkedIdeas = [],
  now,
}: DeriveFeasibilityAssessmentInput): FeasibilityAssessment {
  const market = deriveMarketDimension(linkedOpportunities);
  const tech = deriveTechDimension(linkedOpportunities, linkedIdeas);
  const resource = deriveResourceDimension(linkedOpportunities, linkedIdeas);
  const risk = deriveRiskDimension(linkedOpportunities, linkedIdeas);
  const overallScore = clampScore(
    market.score * DIMENSION_WEIGHTS.market +
      tech.score * DIMENSION_WEIGHTS.tech +
      resource.score * DIMENSION_WEIGHTS.resource +
      risk.score * DIMENSION_WEIGHTS.risk,
  );

  return {
    id: `feasibility-${subject.id}`,
    subjectId: subject.id,
    subjectKind: subject.kind,
    dimensions: { market, tech, resource, risk },
    overallScore,
    recommendation: deriveRecommendation(overallScore, risk.score),
    createdAt: now,
  };
}

const subjectKindLabel: Record<FeasibilitySubjectKind, string> = {
  idea: '已验证想法',
  strategy_bet: '已承诺战役',
  opportunity: '机会',
};

const recommendationLabel: Record<FeasibilityRecommendation, string> = {
  go: '建议立项（go）',
  hold: '暂缓（hold）',
  no_go: '不建议立项（no-go）',
};

// 四维评估 → BRD 固定块内容：市场→市场机会、技术证据→核心假设证据、资源→资源与成本、风险→风险与依赖，
// 主体摘要→用户/客户问题，整体评估→战略或业绩支撑 + 业务目标。全部复用既有 fixedProjectBrdSections 的 keys。
const buildFeasibilitySectionContent = (
  assessment: FeasibilityAssessment,
  subject: FeasibilitySubject,
): Partial<Record<ProjectBrdSectionKey, string>> => {
  const { market, tech, resource, risk } = assessment.dimensions;
  const subjectLine = `候选「${subject.title}」（${subjectKindLabel[subject.kind]}）：${subject.summary || '待补充候选摘要。'}`;

  return {
    marketOpportunity: `市场可行性（评分 ${market.score}）：${market.rationale}\n信号：${market.signals.join('、')}\n${subjectLine}`,
    userProblem: `${subjectLine}\n可行性四维评估显示该候选值得进入立项 BRD 补齐。`,
    strategicSupport: `可行性综合评分 ${assessment.overallScore}，${recommendationLabel[assessment.recommendation]}。市场 ${market.score} / 技术 ${tech.score} / 资源 ${resource.score} / 风险 ${risk.score}。`,
    assumptionEvidence: `技术与证据可行性（评分 ${tech.score}）：${tech.rationale}\n证据信号：${tech.signals.join('、')}`,
    businessGoals: `以可行性评估为基线，目标是把综合评分 ${assessment.overallScore} 的候选推进到可评审的立项材料，并在评审中校准市场、技术、资源与风险四维的量化基线。`,
    resourceCost: `资源与成本可行性（评分 ${resource.score}）：${resource.rationale}\n就绪信号：${resource.signals.join('、')}`,
    risksDependencies: `风险可行性（评分 ${risk.score}）：${risk.rationale}\n风险信号：${risk.signals.join('、')}`,
  };
};

export function buildInitiationBrdDraftFromFeasibility({
  assessment,
  subject,
  channelId,
  actorId,
  now,
}: BuildInitiationBrdDraftFromFeasibilityInput): FeasibilityInitiationBrdDraft {
  const sectionContent = buildFeasibilitySectionContent(assessment, subject);
  const sourceRef = `feasibility:${assessment.id}`;
  const canvas = {
    channelId,
    id: `project-brd-${channelId}`,
    sourceRefs: [] as string[],
  };
  const blocks: ChannelCanvasBlock[] = [];

  for (const [sectionKey, body] of Object.entries(sectionContent) as Array<[ProjectBrdSectionKey, string]>) {
    if (!body || !body.trim()) {
      continue;
    }

    const block = buildBrdSectionBlockFromSource({
      actorId,
      body,
      canvas,
      existingBlocks: blocks,
      now,
      sectionKey,
      sourceRef,
    });
    blocks.push(block);
  }

  return {
    channelId,
    projectTitle: subject.title,
    createdAt: now,
    sectionContent,
    blocks,
    sourceRefs: [sourceRef, `feasibility-subject:${subject.kind}:${subject.id}`],
  };
}
