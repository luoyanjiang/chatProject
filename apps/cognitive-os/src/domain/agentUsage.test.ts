import { describe, expect, it } from 'vitest';
import {
  aggregateAgentRating,
  collectEvolutionSignals,
  rankAgentRecommendations,
  type AgentOutputEvaluation,
  type AgentRecommendation,
} from './agentUsage';

const evaluation = (overrides: Partial<AgentOutputEvaluation>): AgentOutputEvaluation => ({
  id: 'evaluation-default',
  agentId: 'agent-market-analyst',
  agentVersion: '2026.06.1',
  sessionId: 'session-default',
  outputId: 'output-default',
  evaluatorId: 'member-default',
  evaluatorRole: '销售负责人',
  channelId: 'channel-sales',
  topicContext: ['价格异议归因', 'ROI 证明链路'],
  scores: {
    accuracy: 4,
    actionability: 4,
    contextUsage: 4,
    overallSatisfaction: 4,
    relevance: 4,
  },
  adoptionStatus: 'accepted',
  improvementSuggestions: [],
  scenarioTags: ['roi-proof'],
  createdAt: '2026-06-12T09:00:00.000Z',
  isPublic: true,
  ...overrides,
});

describe('agent usage domain', () => {
  it('aggregates agent output evaluations by score adoption scenario and role', () => {
    const rating = aggregateAgentRating('agent-market-analyst', [
      evaluation({
        id: 'evaluation-product-accepted',
        evaluatorRole: '产品负责人',
        scores: {
          accuracy: 5,
          actionability: 5,
          contextUsage: 4,
          overallSatisfaction: 5,
          relevance: 5,
        },
        scenarioTags: ['roi-proof', 'budget-committee'],
      }),
      evaluation({
        id: 'evaluation-sales-modified',
        adoptionStatus: 'modified_accepted',
        evaluatorRole: '销售负责人',
        scores: {
          accuracy: 4,
          actionability: 4,
          contextUsage: 3,
          overallSatisfaction: 4,
          relevance: 4,
        },
        scenarioTags: ['roi-proof'],
      }),
      evaluation({
        id: 'evaluation-sales-rejected',
        adoptionStatus: 'rejected',
        evaluatorRole: '销售负责人',
        isPublic: false,
        scores: {
          accuracy: 2,
          actionability: 2,
          contextUsage: 2,
          overallSatisfaction: 2,
          relevance: 3,
        },
        scenarioTags: ['pricing-objection'],
      }),
      evaluation({
        id: 'evaluation-other-agent',
        agentId: 'agent-ops',
        scores: {
          accuracy: 1,
          actionability: 1,
          contextUsage: 1,
          overallSatisfaction: 1,
          relevance: 1,
        },
      }),
    ]);

    expect(rating.agentId).toBe('agent-market-analyst');
    expect(rating.totalEvaluations).toBe(3);
    expect(rating.publicEvaluations).toBe(2);
    expect(rating.averageScores).toMatchObject({
      accuracy: 3.67,
      actionability: 3.67,
      contextUsage: 3,
      overallSatisfaction: 3.67,
      relevance: 4,
    });
    expect(rating.adoptionCounts).toMatchObject({
      accepted: 1,
      modified_accepted: 1,
      rejected: 1,
      partial: 0,
    });
    expect(rating.scenarioSupport).toEqual([
      { scenario: 'roi-proof', count: 2 },
      { scenario: 'budget-committee', count: 1 },
      { scenario: 'pricing-objection', count: 1 },
    ]);
    expect(rating.roleBreakdown).toEqual([
      { averageOverallSatisfaction: 3, count: 2, role: '销售负责人' },
      { averageOverallSatisfaction: 5, count: 1, role: '产品负责人' },
    ]);
  });

  it('promotes highly supported improvement suggestions into evolution signals', () => {
    const signals = collectEvolutionSignals({
      evaluations: [
        evaluation({
          id: 'evaluation-roi-gap-1',
          evaluatorId: 'member-sales',
          improvementSuggestions: [
            {
              id: 'suggestion-roi-gap-1',
              category: 'skill',
              priority: 'high',
              proposalKey: 'skill:roi-evidence:source-coverage',
              sourceRefs: ['output:agent-output-1'],
              summary: 'ROI 证据链需要补充反证和预算委员会视角。',
              title: '增强 ROI 证据链 skill',
            },
          ],
        }),
        evaluation({
          id: 'evaluation-roi-gap-2',
          evaluatorId: 'member-product',
          evaluatorRole: '产品负责人',
          improvementSuggestions: [
            {
              id: 'suggestion-roi-gap-2',
              category: 'skill',
              priority: 'medium',
              proposalKey: 'skill:roi-evidence:source-coverage',
              sourceRefs: ['output:agent-output-2', 'channel:channel-sales'],
              summary: '把预算委员会可转述材料加入 ROI 证据链分析。',
              title: '增强 ROI 证据链 skill',
            },
          ],
        }),
        evaluation({
          id: 'evaluation-private',
          evaluatorId: 'member-private',
          isPublic: false,
          improvementSuggestions: [
            {
              id: 'suggestion-private',
              category: 'prompt',
              priority: 'high',
              proposalKey: 'prompt:private-note',
              sourceRefs: ['output:private'],
              summary: '私有评价不应提升为演进信号。',
              title: '私有提示词调整',
            },
          ],
        }),
      ],
      now: '2026-06-12T10:00:00.000Z',
    });

    expect(signals).toEqual([
      expect.objectContaining({
        agentId: 'agent-market-analyst',
        createdAt: '2026-06-12T10:00:00.000Z',
        externalSystem: 'agent-management',
        priority: 'high',
        proposalKey: 'skill:roi-evidence:source-coverage',
        sourceEvaluationIds: ['evaluation-roi-gap-1', 'evaluation-roi-gap-2'],
        sourceRefs: ['output:agent-output-1', 'output:agent-output-2', 'channel:channel-sales'],
        status: 'ready_for_submission',
        supportCount: 2,
      }),
    ]);
  });

  it('ranks agent recommendations by target scope support and rating', () => {
    const recommendations: AgentRecommendation[] = [
      {
        id: 'recommendation-beta',
        agentId: 'agent-beta',
        createdAt: '2026-06-12T08:00:00.000Z',
        confidence: 0.95,
        reason: '被多个频道请求，但评价一般。',
        sourceRefs: ['channel:channel-sales'],
        status: 'candidate',
        targetScope: {
          channelIds: ['channel-sales'],
          supportCount: 7,
          topicContext: ['roi-proof'],
        },
      },
      {
        id: 'recommendation-alpha',
        agentId: 'agent-alpha',
        createdAt: '2026-06-12T09:00:00.000Z',
        confidence: 0.8,
        reason: '目标场景评价更高，支持数足够。',
        sourceRefs: ['channel:channel-sales', 'agent-rating:agent-alpha'],
        status: 'candidate',
        targetScope: {
          channelIds: ['channel-sales'],
          supportCount: 4,
          topicContext: ['roi-proof', 'budget-committee'],
        },
      },
      {
        id: 'recommendation-gamma',
        agentId: 'agent-gamma',
        createdAt: '2026-06-12T07:00:00.000Z',
        confidence: 0.9,
        reason: '支持数高但缺少本地评价。',
        sourceRefs: ['channel:channel-ops'],
        status: 'candidate',
        targetScope: {
          channelIds: ['channel-ops'],
          supportCount: 9,
          topicContext: ['ops'],
        },
      },
    ];
    const ratings = [
      aggregateAgentRating('agent-alpha', [
        evaluation({
          agentId: 'agent-alpha',
          id: 'evaluation-alpha-1',
          scores: {
            accuracy: 5,
            actionability: 5,
            contextUsage: 4,
            overallSatisfaction: 5,
            relevance: 5,
          },
        }),
      ]),
      aggregateAgentRating('agent-beta', [
        evaluation({
          agentId: 'agent-beta',
          id: 'evaluation-beta-1',
          scores: {
            accuracy: 3,
            actionability: 3,
            contextUsage: 3,
            overallSatisfaction: 3,
            relevance: 3,
          },
        }),
      ]),
    ];

    expect(rankAgentRecommendations(recommendations, ratings).map((recommendation) => recommendation.id)).toEqual([
      'recommendation-alpha',
      'recommendation-beta',
      'recommendation-gamma',
    ]);
  });
});
