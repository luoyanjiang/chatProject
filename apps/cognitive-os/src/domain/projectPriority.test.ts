import { describe, expect, it } from 'vitest';
import {
  applyProjectInitiationAiRevision,
  buildProjectInitiationBrief,
  buildProjectManagementScenarioModel,
  calculateProjectPriorityScore,
  createDemoProjectPriorityItems,
  defaultProjectPriorityWeights,
  deriveProjectPriorityMatrixPoints,
  getProjectPriorityModel,
  groupProjectManagementScenarioTabs,
  orderProjectPriorityEntriesForFocus,
  projectManagementScenarioGroups,
  projectManagementScenarioTabs,
  projectPriorityModels,
  rankProjectPriorityItems,
  reviewProjectInitiationBrief,
  reviewProjectPriorityItem,
  shouldShowProjectLifecycleSpineForScenario,
  updateProjectPriorityItem,
  type ProjectManagementScenarioGroupKey,
  type ProjectPriorityItem,
} from './projectPriority';

describe('project priority model', () => {
  it('ranks demo projects by deterministic model score', () => {
    const rankedItems = rankProjectPriorityItems(createDemoProjectPriorityItems('channel-sales'));

    expect(rankedItems.map((entry) => entry.item.title)).toEqual(
      expect.arrayContaining(['自营收车', '品类动效', 'DCN', '门店销售', '加盟商专项', '经销模式专项', 'C2C专项']),
    );
    expect(rankedItems).toHaveLength(7);
    expect(rankedItems.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('recalculates rank with the channel-selected priority model', () => {
    const demoItems = createDemoProjectPriorityItems('channel-sales');
    const updatedItems = [
      updateProjectPriorityItem(demoItems[0], {
        inputs: { effort: 40 },
      }),
      ...demoItems.slice(1),
    ];

    expect(rankProjectPriorityItems(updatedItems, 'rice')[0].item.id).not.toBe(demoItems[0].id);
    expect(rankProjectPriorityItems(demoItems, 'wsjf')[0].score.breakdown.map((part) => part.label)).toEqual([
      'Business value',
      'Time criticality',
      'Risk reduction',
      'Job size',
    ]);
  });

  it('flags weak charter content with local AI-style review findings', () => {
    const weakItem: ProjectPriorityItem = {
      ...createDemoProjectPriorityItems('channel-sales')[0],
      id: 'project-priority-weak',
      title: 'Weak draft',
      problem: '',
      goal: 'Improve onboarding',
      assumptions: [],
      implementationStrategy: 'Build it',
      completionCriteria: 'Done',
      evidenceRefs: [],
      inputs: {
        reach: 1200,
        impact: 3,
        confidence: 0.35,
        effort: 8,
      },
    };

    const review = reviewProjectPriorityItem(weakItem);

    expect(review.status).toBe('blocked');
    expect(review.findings.map((finding) => finding.field)).toEqual(
      expect.arrayContaining(['problem', 'assumptions', 'implementationStrategy', 'completionCriteria', 'evidenceRefs']),
    );
  });

  it('derives labeled matrix points for each project', () => {
    const points = deriveProjectPriorityMatrixPoints(createDemoProjectPriorityItems('channel-sales'), 'wsjf');

    expect(points).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'project-priority-owned-car-purchase',
          label: '自营收车',
          modelId: 'wsjf',
        }),
      ]),
    );
    expect(points.every((point) => point.xPercent >= 0 && point.xPercent <= 100)).toBe(true);
    expect(points.every((point) => point.yPercent >= 0 && point.yPercent <= 100)).toBe(true);
  });

  it('builds scenario-first project management summaries and AI recommendations', () => {
    const model = buildProjectManagementScenarioModel(createDemoProjectPriorityItems('channel-project-management'), 'rice');

    expect(model.summary.total).toBe(7);
    expect(model.summary.readyForReview).toBeGreaterThan(0);
    expect(model.summary.blockedOrNeedsRevision).toBeGreaterThan(0);
    expect(model.summary.resourcePressureLabel).toMatch(/投入|资源/);
    expect(model.aiInsights.map((insight) => insight.stage)).toEqual(
      expect.arrayContaining(['portfolio', 'intake', 'decision', 'handoff', 'learning']),
    );
    expect(model.intakeQueue[0]).toEqual(
      expect.objectContaining({
        recommendedAction: expect.any(String),
      }),
    );
    expect(model.decisionQueue[0]).toEqual(
      expect.objectContaining({
        decisionBrief: expect.any(String),
        reviewerQuestion: expect.any(String),
      }),
    );
    expect(model.handoffReadiness[0]).toEqual(
      expect.objectContaining({
        packageStatus: expect.any(String),
        blockers: expect.any(Array),
      }),
    );
    expect(model.outcomeLearning[0]).toEqual(
      expect.objectContaining({
        expectedMetric: expect.any(String),
        aiRetrospectiveDraft: expect.any(String),
      }),
    );
  });

  it('builds AI intake precheck signals for strategic support, evidence, risk, goals, and milestones', () => {
    const model = buildProjectManagementScenarioModel(createDemoProjectPriorityItems('channel-project-management'), 'rice');
    const categoryMotion = model.intakeQueue.find((item) => item.title === '品类动效');

    expect(categoryMotion).toBeTruthy();
    expect(categoryMotion?.precheck).toEqual(
      expect.objectContaining({
        projectTypeLabels: expect.arrayContaining(['UE', '规模']),
        decisionSummary: expect.stringContaining('AI 判断'),
        riskFlags: expect.arrayContaining(['假设弱']),
        benefit: expect.objectContaining({
          levelLabel: expect.stringMatching(/高|中/),
          timeframeLabel: expect.any(String),
        }),
        strategicSupport: expect.objectContaining({
          levelLabel: expect.any(String),
          summary: expect.stringContaining('战略'),
        }),
        evidenceSupport: expect.objectContaining({
          levelLabel: expect.any(String),
          dataAnalysisLabel: expect.any(String),
          userInterviewLabel: expect.any(String),
          competitorResearchLabel: expect.any(String),
        }),
      }),
    );
    expect(categoryMotion?.precheck.processGoals.map((goal) => goal.stage)).toEqual(
      expect.arrayContaining(['第1阶段', '第2阶段', '第3阶段']),
    );
    expect(categoryMotion?.precheck.milestones.map((milestone) => milestone.timeframe)).toEqual(
      expect.arrayContaining(['W1', 'W2', 'W3-W4']),
    );
  });

  it('builds an AI-assisted business requirements document before review pool submission', () => {
    const draftItem: ProjectPriorityItem = {
      ...createDemoProjectPriorityItems('channel-project-management')[1],
      status: 'draft',
      marketOpportunity: '',
      userResearch: '',
      currentDataAnalysis: '',
      evidenceRefs: [],
    };

    const initialReview = reviewProjectInitiationBrief(draftItem);

    expect(initialReview.status).toBe('blocked');
    expect(initialReview.findings.map((finding) => finding.field)).toEqual(
      expect.arrayContaining(['marketOpportunity', 'userResearch', 'currentDataAnalysis']),
    );

    const revisedItem = applyProjectInitiationAiRevision(draftItem);
    const revisedReview = reviewProjectInitiationBrief(revisedItem);
    const brief = buildProjectInitiationBrief(revisedItem);

    expect(revisedItem.marketOpportunity).toContain(draftItem.title);
    expect(revisedItem.userResearch).toContain('访谈');
    expect(revisedItem.currentDataAnalysis).toContain('当前');
    expect(revisedReview.status).toBe('ready');
    expect(brief.sections.map((section) => section.key)).toEqual(
      expect.arrayContaining(['marketOpportunity', 'userResearch', 'currentDataAnalysis', 'businessGoal']),
    );
    expect(brief.markdown).toContain('## 市场机会');
    expect(brief.markdown).toContain('## 用户调研');
    expect(brief.markdown).toContain('## 当前数据分析');
  });
});

describe('Focus ordering (④⑤⑧)', () => {
  const readinessOrder = { ready: 0, needs_review: 1, blocked: 2 } as const;

  it('floats review-ready entries first while preserving each entry authoritative rank', () => {
    const ranked = rankProjectPriorityItems(createDemoProjectPriorityItems('channel-sales'));
    const focus = orderProjectPriorityEntriesForFocus(ranked);

    // 同一批条目，数量不变，rank 集合（权威名次）原样保留、不被 Focus 改写。
    expect(focus.length).toBe(ranked.length);
    expect(new Set(focus.map((entry) => entry.rank))).toEqual(new Set(ranked.map((entry) => entry.rank)));

    // 就绪度非递减：ready → needs_review → blocked。
    for (let index = 1; index < focus.length; index += 1) {
      expect(readinessOrder[focus[index].review.status]).toBeGreaterThanOrEqual(
        readinessOrder[focus[index - 1].review.status],
      );
    }

    // 同一就绪度内保持权威名次升序（不打乱委员会排序）。
    const readyRanks = focus.filter((entry) => entry.review.status === 'ready').map((entry) => entry.rank);
    expect(readyRanks).toEqual([...readyRanks].sort((first, second) => first - second));
  });

  it('does not mutate the input array', () => {
    const ranked = rankProjectPriorityItems(createDemoProjectPriorityItems('channel-sales'));
    const before = ranked.map((entry) => entry.item.id);
    orderProjectPriorityEntriesForFocus(ranked);
    expect(ranked.map((entry) => entry.item.id)).toEqual(before);
  });
});

describe('configurable prioritization frameworks (ICE + weighted)', () => {
  const base = createDemoProjectPriorityItems('channel-sales')[0];
  const make = (
    modelId: ProjectPriorityItem['modelId'],
    inputs: ProjectPriorityItem['inputs'],
    id = 'framework-test',
    title = 'Framework test',
  ): ProjectPriorityItem => ({ ...base, id, title, modelId, inputs });

  it('exposes five frameworks including ICE and weighted, each with its own fields', () => {
    expect(projectPriorityModels.map((model) => model.id)).toEqual(['rice', 'ice', 'wsjf', 'cost_benefit', 'weighted']);
    expect(getProjectPriorityModel('ice').fields.map((field) => field.key)).toEqual(['impact', 'confidence', 'ease']);
    expect(getProjectPriorityModel('weighted').fields.map((field) => field.key)).toEqual([
      'businessValue',
      'strategicAlignment',
      'timeCriticality',
      'riskReduction',
      'effort',
    ]);
  });

  it('scores ICE as impact x confidence x ease with an inverted-ease effort axis', () => {
    const score = calculateProjectPriorityScore(make('ice', { impact: 8, confidence: 0.5, ease: 6 }), 'ice');

    expect(score.valueAxis).toBeCloseTo(4); // 8 * 0.5
    expect(score.score).toBeCloseTo(24); // 8 * 0.5 * 6
    expect(score.effortAxis).toBe(5); // 11 - 6 (easier => lower effort)
  });

  it('weighted defaults to equal weights = plain value sum divided by effort', () => {
    const score = calculateProjectPriorityScore(
      make('weighted', { businessValue: 5, strategicAlignment: 3, timeCriticality: 2, riskReduction: 0, effort: 2 }),
      'weighted',
    );

    expect(score.valueAxis).toBe(10); // 5 + 3 + 2 + 0, all weights default to 1
    expect(score.score).toBe(5); // 10 / 2
  });

  it('weighted re-ranks additively when weights change (business value emphasized)', () => {
    const highBv = make('weighted', { businessValue: 10, strategicAlignment: 0, timeCriticality: 0, riskReduction: 0, effort: 1 }, 'high-bv', 'HighBV');
    const highStrat = make('weighted', { businessValue: 0, strategicAlignment: 10, timeCriticality: 0, riskReduction: 0, effort: 1 }, 'high-strat', 'HighStrat');

    // Equal weights: both score 10 — tie. Emphasize business value 3x: HighBV must win.
    const ranked = rankProjectPriorityItems([highStrat, highBv], 'weighted', {
      businessValue: 3,
      strategicAlignment: 1,
      timeCriticality: 1,
      riskReduction: 1,
    });

    expect(ranked[0].item.id).toBe('high-bv');
    expect(ranked[0].score.score).toBe(30); // 3 * 10 / 1
  });

  it('defaultProjectPriorityWeights returns unit weights for weighted and empty for others', () => {
    expect(defaultProjectPriorityWeights('weighted')).toEqual({
      businessValue: 1,
      strategicAlignment: 1,
      timeCriticality: 1,
      riskReduction: 1,
    });
    expect(defaultProjectPriorityWeights('rice')).toEqual({});
    expect(defaultProjectPriorityWeights('ice')).toEqual({});
  });

  it('leaves multiplicative models (RICE) unaffected by weights — order is identical', () => {
    const a = make('rice', { reach: 100, impact: 2, confidence: 1, effort: 1 }, 'a', 'A');
    const b = make('rice', { reach: 50, impact: 2, confidence: 1, effort: 1 }, 'b', 'B');

    const withoutWeights = rankProjectPriorityItems([a, b], 'rice').map((entry) => entry.item.id);
    const withWeights = rankProjectPriorityItems([a, b], 'rice', { reach: 5, impact: 9 }).map((entry) => entry.item.id);

    expect(withWeights).toEqual(withoutWeights);
  });

  it('keeps the matrix points in sync with the weighted rank score', () => {
    const items = [
      make('weighted', { businessValue: 9, strategicAlignment: 0, timeCriticality: 0, riskReduction: 0, effort: 1 }, 'p1', 'P1'),
      make('weighted', { businessValue: 1, strategicAlignment: 0, timeCriticality: 0, riskReduction: 0, effort: 1 }, 'p2', 'P2'),
    ];
    const weights = { businessValue: 2, strategicAlignment: 1, timeCriticality: 1, riskReduction: 1 };

    const ranked = rankProjectPriorityItems(items, 'weighted', weights);
    const points = deriveProjectPriorityMatrixPoints(items, 'weighted', weights);
    const rankedP1 = ranked.find((entry) => entry.item.id === 'p1');
    const pointP1 = points.find((point) => point.id === 'p1');

    expect(pointP1?.score).toBeCloseTo(rankedP1?.score.score ?? -1);
    expect(pointP1?.score).toBeCloseTo(18); // 2 * 9 / 1 — same score drives both list and matrix
  });
});

describe('project management scenario grouping', () => {
  it('exposes the four flywheel phases in order with their labels', () => {
    expect(projectManagementScenarioGroups.map((group) => group.key)).toEqual([
      'strategy',
      'portfolio',
      'execution',
      'retrospective',
    ]);
    expect(projectManagementScenarioGroups.map((group) => group.label)).toEqual(['战略', '组合', '执行', '复盘']);
  });

  it('assigns every scenario tab to exactly one known group', () => {
    const groupKeys = new Set<ProjectManagementScenarioGroupKey>(
      projectManagementScenarioGroups.map((group) => group.key),
    );

    for (const tab of projectManagementScenarioTabs) {
      expect(groupKeys.has(tab.group)).toBe(true);
    }

    // UI-8：执行监控已并入项目跟进（handoff），execution 组只剩一个 tab。
    expect(projectManagementScenarioTabs.map((tab) => tab.group)).toEqual([
      'strategy',
      'strategy',
      'strategy',
      'portfolio',
      'portfolio',
      'portfolio',
      'execution',
      'retrospective',
    ]);
  });

  it('shows the project lifecycle spine only on portfolio-overview and execution-handoff scenarios', () => {
    // 战略三页无具体项目；优先级/立项/复盘各有更聚焦的头部（UI-5/6/9 去动线）——
    // 这条动线在这些页是噪音，被 gate 掉；只有项目总览与项目跟进真正需要生命周期动线。
    const spineScenarios = new Set(['overview', 'handoff']);
    for (const tab of projectManagementScenarioTabs) {
      expect(shouldShowProjectLifecycleSpineForScenario(tab.key)).toBe(spineScenarios.has(tab.key));
    }

    expect(shouldShowProjectLifecycleSpineForScenario('strategy')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('roadmap')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('feasibility')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('priority')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('intake')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('learning')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('overview')).toBe(true);
    expect(shouldShowProjectLifecycleSpineForScenario('handoff')).toBe(true);
  });

  it('groups the scenario tabs into ordered sections that preserve within-group order', () => {
    const grouped = groupProjectManagementScenarioTabs();

    expect(grouped.map((group) => group.key)).toEqual(['strategy', 'portfolio', 'execution', 'retrospective']);
    expect(grouped.map((group) => group.label)).toEqual(['战略', '组合', '执行', '复盘']);
    expect(grouped.map((group) => group.tabs.map((tab) => tab.key))).toEqual([
      ['strategy', 'roadmap', 'feasibility'],
      ['overview', 'priority', 'intake'],
      ['handoff'],
      ['learning'],
    ]);

    // Every scenario is covered exactly once, and the flattened order
    // equals the original flat tab order (grouping adds boundaries, it does not reorder).
    const flattenedKeys = grouped.flatMap((group) => group.tabs.map((tab) => tab.key));
    expect(flattenedKeys).toEqual(projectManagementScenarioTabs.map((tab) => tab.key));
    expect(new Set(flattenedKeys).size).toBe(projectManagementScenarioTabs.length);
    expect(flattenedKeys).toHaveLength(projectManagementScenarioTabs.length);
  });
});
