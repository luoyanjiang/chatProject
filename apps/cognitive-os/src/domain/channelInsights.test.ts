import { describe, expect, it } from 'vitest';
import {
  acceptExternalScannerResultPacket,
  buildChannelDailyInsight,
  buildExternalScannerJob,
  buildExternalInformationScanRun,
  buildMockExternalScannerResultPacket,
  buildExternalScanDigest,
  ideaCandidateFeedbackOptions,
  summarizeIdeaCandidateFeedback,
  type IdeaCandidateFeedbackCounts,
} from './channelInsights';
import type {
  ChannelDailyInsightExternalSignal,
  ChannelIdeaCandidate,
  ChannelSummarySnapshot,
  ChannelWorkspace,
  ExternalInformationSource,
} from './types';

const workspace: ChannelWorkspace = {
  channel: {
    id: 'channel-sales',
    name: '中型客户转化',
    type: '议题型',
    status: 'Active',
    aiMode: '协作',
    members: 4,
    summary: '围绕预算审批和 ROI 材料推进中型客户转化。',
  },
  admins: [],
  participants: [],
  aiParticipants: [],
  messages: [
    {
      id: 'message-1',
      channelId: 'channel-sales',
      authorId: 'human-1',
      authorName: '销售负责人',
      authorKind: 'human',
      authorRole: '频道创建者',
      content: '预算委员会需要能复述的价值材料。',
      createdAt: '2026-05-21T08:00:00.000Z',
      kind: 'message',
    },
    {
      id: 'message-2',
      channelId: 'channel-sales',
      authorId: 'ai-1',
      authorName: 'AI 专家同事',
      authorKind: 'ai',
      authorRole: '专家同事',
      content: '我看到 ROI 证明不足是主要模式。',
      createdAt: '2026-05-21T08:05:00.000Z',
      kind: 'ai_insight',
    },
  ],
  threads: [],
  discussions: [],
  pinnedItems: [],
  canvases: [],
  canvasBlocks: [],
  lists: [],
  listItems: [],
  huddleNotes: [],
  smartLinks: [],
  relatedTopics: [
    {
      id: 'topic-roi',
      title: 'ROI 证明',
      status: 'Active',
      heat: 82,
      channelIds: ['channel-sales'],
      change: 'Rising',
    },
  ],
  relatedDiffs: [
    {
      id: 'diff-1',
      title: '预算审批从价格异议转向 ROI 证明不足',
      type: 'Shifted',
      channelId: 'channel-sales',
      evidenceCount: 3,
      confidence: 0.81,
      suggestedAction: '生成行业化 ROI 证明材料候选。',
    },
  ],
  relatedActions: [],
  contextMetrics: {
    participants: 2,
    topics: 1,
    diffs: 1,
    actions: 0,
  },
};

const summary: ChannelSummarySnapshot = {
  channelId: 'channel-sales',
  updatedAt: '2026-05-21T08:30:00.000Z',
  primaryTheme: '预算审批链条',
  consensus: ['客户 champion 缺少预算委员会可复述材料'],
  relationships: ['champion -> 预算委员会 -> 价值证明'],
  tacitPatterns: ['采购推进受内部复述能力影响'],
  scenarios: ['预算会前准备行业化 ROI 证明材料'],
  openQuestions: ['先选择哪个行业试点？'],
  knowledgeCandidates: ['预算审批链条模式'],
  relatedIdeas: ['行业化 ROI 证明材料'],
  evidenceTrailCount: 5,
};

const candidate: ChannelIdeaCandidate = {
  id: 'cic-channel-sales-2026-05-21',
  sourceChannelId: 'channel-sales',
  sourceChannelName: '中型客户转化',
  sourceKnowledgePacketId: 'ckp-channel-sales-2026-05-21',
  reviewStatus: 'suggested',
  title: '预算委员会价值转译助手',
  rationale: ['关系结构：champion -> 预算委员会 -> 价值证明'],
  researchQuestions: ['哪些证据能证明这个助手值得进入下一轮调研？'],
  nextAction: '频道管理员确认后，进入 Idea 池并启动 AI 辅助调研论证。',
  confidence: 0.68,
  createdAt: '2026-05-21T08:30:00.000Z',
  idea: {
    id: 'idea-channel-sales-2026-05-21',
    title: '预算委员会价值转译助手',
    status: 'Enriched Idea',
    summary: '帮助 champion 把 ROI 证明转译成预算委员会可复述材料。',
    sourceChannelId: 'channel-sales',
    relatedTopicIds: ['topic-roi'],
    evidence: [{ id: 'evidence-1', label: '频道讨论 2 条消息形成共识', strength: 0.7 }],
    assumptions: [{ id: 'assumption-1', label: '转译材料能提升内部推动能力', status: 'supported' }],
    successMetrics: ['预算审批阶段推进率'],
    risks: ['ROI 模板假设不被客户信任'],
    knowledgeLinks: ['knowledge-budget-approval'],
    productType: '运营实验型',
  },
};

describe('channel daily insight', () => {
  it('aggregates channel context, external signals, changes, candidate ideas, and actions', () => {
    const externalSignals: ChannelDailyInsightExternalSignal[] = [
      {
        id: 'external-budget',
        source: '行业报告',
        title: 'B2B 采购委员会收紧预算审批',
        summary: '外部报告显示预算委员会需要更明确的 ROI 证明。',
        confidence: 0.77,
      },
    ];

    const insight = buildChannelDailyInsight({
      candidate,
      externalSignals,
      now: '2026-05-21T09:00:00.000Z',
      summary,
      workspace,
    });

    expect(insight).toMatchObject({
      channelId: 'channel-sales',
      generatedAt: '2026-05-21T09:00:00.000Z',
      internalSummary: [
        '主主题：预算审批链条',
        '频道讨论 2 条，AI 参与 1 条，证据轨迹 5 条。',
        '共识：客户 champion 缺少预算委员会可复述材料',
      ],
      externalSignals,
      changes: [
        {
          id: 'diff-1',
          title: '预算审批从价格异议转向 ROI 证明不足',
          type: 'Shifted',
          evidenceCount: 3,
          confidence: 0.81,
        },
      ],
      candidateIdeas: [
        {
          id: 'cic-channel-sales-2026-05-21',
          title: '预算委员会价值转译助手',
          confidence: 0.68,
          feedbackPriority: 'medium',
        },
      ],
      recommendedActions: [
        '生成行业化 ROI 证明材料候选。',
        '频道管理员确认后，进入 Idea 池并启动 AI 辅助调研论证。',
      ],
    });
  });
});

describe('channel daily insight retrospective learnings', () => {
  it('is byte-identical when retrospectiveLearnings is omitted versus an empty array', () => {
    const omitted = buildChannelDailyInsight({
      candidate,
      now: '2026-05-21T09:00:00.000Z',
      summary,
      workspace,
    });
    const emptyArray = buildChannelDailyInsight({
      candidate,
      now: '2026-05-21T09:00:00.000Z',
      retrospectiveLearnings: [],
      summary,
      workspace,
    });

    expect(emptyArray).toEqual(omitted);
    expect('learningSignals' in omitted).toBe(false);
    expect(Object.keys(omitted)).toEqual(Object.keys(emptyArray));
  });

  it('folds provided learnings into learningSignals and recommendedActions', () => {
    const insight = buildChannelDailyInsight({
      candidate,
      now: '2026-05-21T09:00:00.000Z',
      retrospectiveLearnings: [
        {
          projectId: 'project-owned-cars',
          title: '自营收车 · 学习归档',
          summary: '价格锚点先行能显著提升转化。',
        },
      ],
      summary,
      workspace,
    });

    expect(insight.learningSignals).toEqual([
      {
        projectId: 'project-owned-cars',
        title: '自营收车 · 学习归档',
        summary: '价格锚点先行能显著提升转化。',
      },
    ]);
    expect(insight.recommendedActions.some((action) => action.includes('自营收车 · 学习归档'))).toBe(true);
    // existing recommended actions are preserved alongside the learning-derived ones
    expect(insight.recommendedActions).toEqual(
      expect.arrayContaining([
        '生成行业化 ROI 证明材料候选。',
        '频道管理员确认后，进入 Idea 池并启动 AI 辅助调研论证。',
      ]),
    );
  });
});

describe('idea candidate feedback', () => {
  it('turns reaction counts into labels, adjusted confidence, and priority', () => {
    const counts: IdeaCandidateFeedbackCounts = {
      downvote: 1,
      evidence: 2,
      question: 1,
      request_research: 1,
      upvote: 2,
    };

    const summary = summarizeIdeaCandidateFeedback(counts, 0.68);

    expect(ideaCandidateFeedbackOptions.map((option) => option.label)).toEqual([
      '赞',
      '踩',
      '疑问',
      '补充证据',
      '请求调研',
    ]);
    expect(summary.adjustedConfidence).toBe(0.78);
    expect(summary.priority).toBe('high');
    expect(summary.priorityLabel).toBe('高优先级');
    expect(summary.reactions.map((reaction) => `${reaction.label}:${reaction.count}`)).toEqual([
      '赞:2',
      '踩:1',
      '疑问:1',
      '补充证据:2',
      '请求调研:1',
    ]);
  });
});

describe('external information scanner', () => {
  const sources: ExternalInformationSource[] = [
    {
      id: 'source-budget-report',
      channelId: 'channel-sales',
      name: 'B2B 预算审批周报',
      type: 'newsletter',
      url: 'https://example.com/budget-report',
      ownerRole: '频道管理员',
      cadence: 'daily',
      trustLevel: 'verified',
      enabled: true,
      tags: ['预算审批', 'ROI 证明'],
      lastScannedAt: '2026-05-20T09:00:00.000Z',
    },
    {
      id: 'source-competitor-blog',
      channelId: 'channel-sales',
      name: '竞品增长博客',
      type: 'web',
      url: 'https://example.com/competitor',
      ownerRole: 'AI 信息源维护员',
      cadence: 'weekly',
      trustLevel: 'curated',
      enabled: false,
      tags: ['销售材料'],
    },
  ];

  it('creates an external scanner job contract instead of running crawling inside the app', () => {
    const job = buildExternalScannerJob(sources[0], 'channel-admin', '2026-05-21T09:00:00.000Z');

    expect(job).toMatchObject({
      id: 'external-scan-job-source-budget-report-2026-05-21T09-00-00-000Z',
      sourceId: 'source-budget-report',
      channelId: 'channel-sales',
      status: 'queued',
      requestedBy: 'channel-admin',
      idempotencyKey: 'external-scan:source-budget-report:2026-05-21',
      dispatchEndpoint: '/external-scanner/jobs',
      callbackUrl: '/api/external-scanner/webhooks/results',
      payload: {
        sourceUrl: 'https://example.com/budget-report',
        cadence: 'daily',
        tags: ['预算审批', 'ROI 证明'],
      },
    });
  });

  it('accepts an external scanner result packet through the gateway contract', () => {
    const packet = buildMockExternalScannerResultPacket(sources[0], '2026-05-21T09:00:00.000Z');
    const run = acceptExternalScannerResultPacket(sources[0], packet, '2026-05-21T09:01:00.000Z');

    expect(packet).toMatchObject({
      externalRunId: 'scanner-run-source-budget-report-2026-05-21T09-00-00-000Z',
      idempotencyKey: 'external-scan-result:source-budget-report:2026-05-21',
      sourceId: 'source-budget-report',
      channelId: 'channel-sales',
    });
    expect(run).toMatchObject({
      id: 'scan-source-budget-report-2026-05-21T09-00-00-000Z',
      externalRunId: 'scanner-run-source-budget-report-2026-05-21T09-00-00-000Z',
      receivedAt: '2026-05-21T09:01:00.000Z',
      createdBy: 'external_scanner_service',
      sourceId: 'source-budget-report',
      channelId: 'channel-sales',
      status: 'succeeded',
      signalCount: 2,
      completedAt: '2026-05-21T09:00:00.000Z',
    });
    expect(run.signals[0]).toMatchObject({
      id: 'signal-source-budget-report-1-2026-05-21T09-00-00-000Z',
      title: '预算审批：B2B 预算审批周报',
      url: 'https://example.com/budget-report#预算审批',
      confidence: 0.84,
      candidateIdeaTitle: '预算审批 机会验证',
    });
  });

  it('summarizes channel sources, scan health, candidate ideas, and daily insight coverage', () => {
    const run = buildExternalInformationScanRun(sources[0], '2026-05-21T09:00:00.000Z');

    const digest = buildExternalScanDigest({
      channelId: 'channel-sales',
      sources,
      scanRuns: [run],
    });
    const insight = buildChannelDailyInsight({
      candidate,
      externalDigest: digest,
      externalSignals: digest.signals,
      now: '2026-05-21T09:05:00.000Z',
      summary,
      workspace,
    });

    expect(digest).toMatchObject({
      channelId: 'channel-sales',
      sourceCount: 2,
      enabledSourceCount: 1,
      healthySourceCount: 1,
      latestRunAt: '2026-05-21T09:00:00.000Z',
    });
    expect(digest.candidateIdeas.map((idea) => idea.title)).toEqual([
      '预算审批 机会验证',
      'ROI 证明 机会验证',
    ]);
    expect(digest.recommendedActions).toContain('频道管理员确认 2 条外部信号是否进入每日洞察。');
    expect(insight.externalSourceCoverage).toMatchObject({
      sourceCount: 2,
      enabledSourceCount: 1,
      healthySourceCount: 1,
    });
    expect(insight.recommendedActions).toContain('频道管理员确认 2 条外部信号是否进入每日洞察。');
  });
});
