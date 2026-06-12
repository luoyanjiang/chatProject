export type AgentRegistrationSource = 'internal' | 'marketplace' | 'custom' | 'personal';
export type AgentDataAccessLevel = 'read_public' | 'read_permitted' | 'read_all';
export type AgentRegistrationStatus = 'active' | 'deprecated' | 'suspended';
export type AgentEvaluationScore = 1 | 2 | 3 | 4 | 5;
export type AgentOutputAdoptionStatus = 'accepted' | 'modified_accepted' | 'rejected' | 'partial';
export type ImprovementSuggestionCategory = 'prompt' | 'skill' | 'context_policy' | 'memory' | 'tool' | 'workflow';
export type ImprovementSuggestionPriority = 'low' | 'medium' | 'high';
export type AgentEvolutionSignalStatus = 'ready_for_submission' | 'submitted' | 'dismissed';
export type AgentRecommendationStatus = 'candidate' | 'adopted' | 'dismissed';

export interface AgentRegistrationView {
  id: string;
  name: string;
  description: string;
  avatar?: string;
  version: string;
  source: AgentRegistrationSource;
  externalRegistryId?: string;
  maintainerId: string;
  capabilities: string[];
  supportedContextTypes: string[];
  supportedOutputTypes: string[];
  supportedActions: string[];
  permissionScope: string[];
  dataAccessLevel: AgentDataAccessLevel;
  status: AgentRegistrationStatus;
}

export interface AgentOutputScores {
  accuracy: AgentEvaluationScore;
  relevance: AgentEvaluationScore;
  actionability: AgentEvaluationScore;
  contextUsage: AgentEvaluationScore;
  overallSatisfaction: AgentEvaluationScore;
}

export interface ImprovementSuggestion {
  id: string;
  category: ImprovementSuggestionCategory;
  priority: ImprovementSuggestionPriority;
  proposalKey?: string;
  sourceRefs: string[];
  summary: string;
  title: string;
}

export interface AgentOutputEvaluation {
  id: string;
  agentId: string;
  agentVersion: string;
  sessionId: string;
  outputId: string;
  evaluatorId: string;
  evaluatorRole: string;
  channelId: string;
  topicContext: string[];
  scores: AgentOutputScores;
  adoptionStatus: AgentOutputAdoptionStatus;
  modificationSummary?: string;
  improvementSuggestions: ImprovementSuggestion[];
  scenarioTags: string[];
  createdAt: string;
  isPublic: boolean;
}

export interface AgentRatingRoleBreakdown {
  averageOverallSatisfaction: number;
  count: number;
  role: string;
}

export interface AgentRatingScenarioSupport {
  count: number;
  scenario: string;
}

export interface AgentRating {
  adoptionCounts: Record<AgentOutputAdoptionStatus, number>;
  agentId: string;
  averageScores: Record<keyof AgentOutputScores, number>;
  latestEvaluationAt?: string;
  publicEvaluations: number;
  roleBreakdown: AgentRatingRoleBreakdown[];
  scenarioSupport: AgentRatingScenarioSupport[];
  totalEvaluations: number;
}

export interface AgentEvolutionSignal {
  agentId: string;
  category: ImprovementSuggestionCategory;
  createdAt: string;
  externalSystem: 'agent-management';
  id: string;
  priority: ImprovementSuggestionPriority;
  proposalKey: string;
  sourceEvaluationIds: string[];
  sourceRefs: string[];
  status: AgentEvolutionSignalStatus;
  summary: string;
  supportCount: number;
  title: string;
}

export interface AgentRecommendationTargetScope {
  channelIds: string[];
  roleIds?: string[];
  supportCount: number;
  topicContext: string[];
}

export interface AgentRecommendation {
  agentId: string;
  confidence: number;
  createdAt: string;
  id: string;
  rankScore?: number;
  reason: string;
  sourceRefs: string[];
  status: AgentRecommendationStatus;
  targetScope: AgentRecommendationTargetScope;
}

const scoreKeys: Array<keyof AgentOutputScores> = [
  'accuracy',
  'actionability',
  'contextUsage',
  'overallSatisfaction',
  'relevance',
];

const priorityWeight: Record<ImprovementSuggestionPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

const uniqueStrings = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))];

const roundScore = (value: number) => Math.round(value * 100) / 100;

const compactId = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'local-agent-signal';

const emptyScoreAverages = (): Record<keyof AgentOutputScores, number> => ({
  accuracy: 0,
  actionability: 0,
  contextUsage: 0,
  overallSatisfaction: 0,
  relevance: 0,
});

const emptyAdoptionCounts = (): Record<AgentOutputAdoptionStatus, number> => ({
  accepted: 0,
  modified_accepted: 0,
  partial: 0,
  rejected: 0,
});

export function aggregateAgentRating(agentId: string, evaluations: AgentOutputEvaluation[]): AgentRating {
  const scopedEvaluations = evaluations.filter((evaluation) => evaluation.agentId === agentId);

  if (scopedEvaluations.length === 0) {
    return {
      adoptionCounts: emptyAdoptionCounts(),
      agentId,
      averageScores: emptyScoreAverages(),
      publicEvaluations: 0,
      roleBreakdown: [],
      scenarioSupport: [],
      totalEvaluations: 0,
    };
  }

  const scoreSums = emptyScoreAverages();
  const adoptionCounts = emptyAdoptionCounts();
  const roleCounts = new Map<string, { count: number; firstSeen: number; overallSum: number }>();
  const scenarioCounts = new Map<string, { count: number; firstSeen: number }>();

  scopedEvaluations.forEach((evaluation, index) => {
    scoreKeys.forEach((scoreKey) => {
      scoreSums[scoreKey] += evaluation.scores[scoreKey];
    });
    adoptionCounts[evaluation.adoptionStatus] += 1;

    const currentRole = roleCounts.get(evaluation.evaluatorRole) ?? { count: 0, firstSeen: index, overallSum: 0 };
    currentRole.count += 1;
    currentRole.overallSum += evaluation.scores.overallSatisfaction;
    roleCounts.set(evaluation.evaluatorRole, currentRole);

    evaluation.scenarioTags.forEach((scenario) => {
      const currentScenario = scenarioCounts.get(scenario) ?? { count: 0, firstSeen: index };
      currentScenario.count += 1;
      scenarioCounts.set(scenario, currentScenario);
    });
  });

  const averageScores = scoreKeys.reduce(
    (scores, scoreKey) => ({
      ...scores,
      [scoreKey]: roundScore(scoreSums[scoreKey] / scopedEvaluations.length),
    }),
    emptyScoreAverages(),
  );

  return {
    adoptionCounts,
    agentId,
    averageScores,
    latestEvaluationAt: scopedEvaluations
      .map((evaluation) => evaluation.createdAt)
      .sort((left, right) => right.localeCompare(left))[0],
    publicEvaluations: scopedEvaluations.filter((evaluation) => evaluation.isPublic).length,
    roleBreakdown: [...roleCounts.entries()]
      .map(([role, value]) => ({
        averageOverallSatisfaction: roundScore(value.overallSum / value.count),
        count: value.count,
        role,
      }))
      .sort((left, right) => right.count - left.count || left.role.localeCompare(right.role, 'zh-Hans-CN')),
    scenarioSupport: [...scenarioCounts.entries()]
      .map(([scenario, value]) => ({
        count: value.count,
        scenario,
        firstSeen: value.firstSeen,
      }))
      .sort((left, right) => right.count - left.count || left.firstSeen - right.firstSeen)
      .map(({ count, scenario }) => ({ count, scenario })),
    totalEvaluations: scopedEvaluations.length,
  };
}

export function collectEvolutionSignals({
  evaluations,
  now,
}: {
  evaluations: AgentOutputEvaluation[];
  now: string;
}): AgentEvolutionSignal[] {
  const groupedSuggestions = new Map<
    string,
    {
      agentId: string;
      category: ImprovementSuggestionCategory;
      priority: ImprovementSuggestionPriority;
      proposalKey: string;
      sourceEvaluationIds: string[];
      sourceRefs: string[];
      summaries: string[];
      supporterIds: Set<string>;
      title: string;
    }
  >();

  evaluations
    .filter((evaluation) => evaluation.isPublic)
    .forEach((evaluation) => {
      evaluation.improvementSuggestions.forEach((suggestion) => {
        const proposalKey = suggestion.proposalKey ?? compactId(suggestion.title);
        const groupKey = `${evaluation.agentId}:${proposalKey}`;
        const current = groupedSuggestions.get(groupKey) ?? {
          agentId: evaluation.agentId,
          category: suggestion.category,
          priority: suggestion.priority,
          proposalKey,
          sourceEvaluationIds: [],
          sourceRefs: [],
          summaries: [],
          supporterIds: new Set<string>(),
          title: suggestion.title,
        };

        current.priority =
          priorityWeight[suggestion.priority] > priorityWeight[current.priority] ? suggestion.priority : current.priority;
        current.sourceEvaluationIds = uniqueStrings([...current.sourceEvaluationIds, evaluation.id]);
        current.sourceRefs = uniqueStrings([...current.sourceRefs, ...suggestion.sourceRefs]);
        current.summaries = uniqueStrings([...current.summaries, suggestion.summary]);
        current.supporterIds.add(evaluation.evaluatorId);
        groupedSuggestions.set(groupKey, current);
      });
    });

  return [...groupedSuggestions.values()]
    .filter((group) => group.supporterIds.size >= 2)
    .map((group) => ({
      agentId: group.agentId,
      category: group.category,
      createdAt: now,
      externalSystem: 'agent-management' as const,
      id: `agent-evolution-${compactId(group.agentId)}-${compactId(group.proposalKey)}-${compactId(now)}`,
      priority: group.priority,
      proposalKey: group.proposalKey,
      sourceEvaluationIds: group.sourceEvaluationIds,
      sourceRefs: group.sourceRefs,
      status: 'ready_for_submission' as const,
      summary: group.summaries.join('；'),
      supportCount: group.supporterIds.size,
      title: group.title,
    }))
    .sort((left, right) => priorityWeight[right.priority] - priorityWeight[left.priority] || right.supportCount - left.supportCount);
}

export function rankAgentRecommendations(
  recommendations: AgentRecommendation[],
  ratings: AgentRating[],
): AgentRecommendation[] {
  const ratingByAgentId = new Map(ratings.map((rating) => [rating.agentId, rating]));
  const recommendationScore = (recommendation: AgentRecommendation) => {
    const rating = ratingByAgentId.get(recommendation.agentId);
    const ratingScore = rating ? rating.averageScores.overallSatisfaction * 20 : 0;
    const supportScore = Math.log1p(Math.max(0, recommendation.targetScope.supportCount)) * 10;
    const confidenceScore = Math.max(0, Math.min(1, recommendation.confidence)) * 10;
    const evidenceScore = rating ? Math.log1p(rating.totalEvaluations) * 2 : 0;

    return roundScore(ratingScore + supportScore + confidenceScore + evidenceScore);
  };

  return recommendations
    .map((recommendation) => ({
      ...recommendation,
      rankScore: recommendationScore(recommendation),
    }))
    .sort(
      (left, right) =>
        (right.rankScore ?? 0) - (left.rankScore ?? 0) ||
        right.createdAt.localeCompare(left.createdAt) ||
        left.id.localeCompare(right.id),
    );
}
