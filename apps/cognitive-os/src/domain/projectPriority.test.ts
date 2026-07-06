import { describe, expect, it } from 'vitest';
import {
  applyProjectInitiationAiRevision,
  buildProjectInitiationBrief,
  buildProjectManagementScenarioModel,
  createDemoProjectPriorityItems,
  deriveProjectPriorityMatrixPoints,
  groupProjectManagementScenarioTabs,
  projectManagementScenarioGroups,
  projectManagementScenarioTabs,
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

    expect(projectManagementScenarioTabs.map((tab) => tab.group)).toEqual([
      'strategy',
      'strategy',
      'strategy',
      'portfolio',
      'portfolio',
      'portfolio',
      'execution',
      'execution',
      'execution',
      'execution',
      'retrospective',
    ]);
  });

  it('hides the project lifecycle spine on strategy scenarios and shows it elsewhere', () => {
    // 战略层三页（战略拆解/路线图/可行性）谈的是「战略→战役→可行性」，还没有具体项目，
    // 「讨论·BRD / 申请立项 …」这条项目生命周期动线在这里没有对象，属于噪音，应被 gate 掉。
    for (const tab of projectManagementScenarioTabs) {
      expect(shouldShowProjectLifecycleSpineForScenario(tab.key)).toBe(tab.group !== 'strategy');
    }

    expect(shouldShowProjectLifecycleSpineForScenario('strategy')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('roadmap')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('feasibility')).toBe(false);
    expect(shouldShowProjectLifecycleSpineForScenario('overview')).toBe(true);
    expect(shouldShowProjectLifecycleSpineForScenario('handoff')).toBe(true);
    expect(shouldShowProjectLifecycleSpineForScenario('learning')).toBe(true);
  });

  it('groups the scenario tabs into ordered sections that preserve within-group order', () => {
    const grouped = groupProjectManagementScenarioTabs();

    expect(grouped.map((group) => group.key)).toEqual(['strategy', 'portfolio', 'execution', 'retrospective']);
    expect(grouped.map((group) => group.label)).toEqual(['战略', '组合', '执行', '复盘']);
    expect(grouped.map((group) => group.tabs.map((tab) => tab.key))).toEqual([
      ['strategy', 'roadmap', 'feasibility'],
      ['overview', 'priority', 'intake'],
      ['handoff', 'monitoring', 'analysis', 'iteration'],
      ['learning'],
    ]);

    // Every one of the 11 scenarios is covered exactly once, and the flattened order
    // equals the original flat tab order (grouping adds boundaries, it does not reorder).
    const flattenedKeys = grouped.flatMap((group) => group.tabs.map((tab) => tab.key));
    expect(flattenedKeys).toEqual(projectManagementScenarioTabs.map((tab) => tab.key));
    expect(new Set(flattenedKeys).size).toBe(projectManagementScenarioTabs.length);
    expect(flattenedKeys).toHaveLength(11);
  });
});
